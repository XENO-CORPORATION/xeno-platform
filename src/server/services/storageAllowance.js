/**
 * XENO Storage (codename Arca), step 1: the METER and the ALLOWANCE.
 * Spec: `XENO STORAGE - SPEC.md` in the workspace root (§4 meter, §5 allowance).
 *
 * One account, one meter. Everything a person's account holds counts: uploads, chat attachments, generated
 * media and files in the trash (until they are purged), the way Google One and Dropbox count. A file that
 * belongs to a workspace counts toward that WORKSPACE's pool, is reported apart, and is enforced against the
 * workspace's plan (D-1, 2026-10-20: the workspace is the unit of ownership and billing). A file in a person's
 * PERSONAL workspace is the same pool as their workspace-less files (ownerScope.js).
 *
 * Over the allowance: new files are refused (507 storage_full). Nothing is ever deleted, and reading,
 * downloading, renaming, trashing and deleting always work, so a person can always get back under.
 *
 * A stopped XENO Compute machine's saved home folder counts too, in the pool of the workspace that owns the machine,
 * until the machine is deleted (xeno-compute SPEC §2a, owner 2026-10-26: "Storage holds what you KEEP"). It is
 * shown as its own `machine` kind. Saving a machine is never refused for a full pool (that would lose work); a full
 * pool refuses new files, as for anything else.
 *
 * The allowance comes from the plan (accountPlan.js `storageBytes`). The meter reads the rows themselves on
 * every call; there is no counter to drift.
 */
import { getEffectiveEntitlements, getWorkspacePlan } from './effectivePlan.js';
import { entitlementsFor } from './accountPlan.js';
import { ownerScopeOf } from './ownerScope.js';
import { check, ROLE_RANK } from '../utils/authzReBAC.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class StorageFullError extends Error {
  constructor(usedBytes, allowanceBytes, neededBytes) {
    super('Your storage is full. Free some space or upgrade your plan to add more files.');
    this.code = 'storage_full'; this.status = 507;
    this.usedBytes = usedBytes; this.allowanceBytes = allowanceBytes; this.neededBytes = neededBytes;
  }
}

// A file is held until it is purged: live, or soft-deleted but still restorable from the trash.
const HELD = `(f.deleted_at IS NULL OR EXISTS (SELECT 1 FROM library_trash lt WHERE lt.source = 'file' AND lt.source_id = f.id))`;
// D-1 contract (migration 20261020140000): every file names its workspace (NOT NULL), so the person's pool is
// exactly the files in their PERSONAL workspace. There is no workspace-less shape left to count.
const PERSONAL = `f.workspace_id IN (SELECT pw.id FROM workspaces pw WHERE pw.workspace_type = 'personal' AND pw.owner_user_id = $1)`;
const ACTIVE = new Set(['active', 'trialing', 'past_due']);

/** The saved home folders of a scope's machines that still exist: `{ bytes, machines }`. `scope` is SQL over `m`. */
async function machineBytes(db, scope, args) {
  const { rows } = await db.query(
    `SELECT COALESCE(SUM(m.home_bytes), 0)::bigint AS bytes, COUNT(m.home_bytes)::int AS machines
       FROM compute_machines m WHERE ${scope} AND m.state <> 'deleted' AND m.home_bytes IS NOT NULL`, args);
  return { bytes: Number(rows[0].bytes), machines: rows[0].machines };
}
const PERSONAL_MACHINES = PERSONAL.replace('f.workspace_id', 'm.workspace_id');

/**
 * XENO Depot's objects in a scope (`storage_depot_objects`, services/storageDepotObjects.js): `{ bytes, objects }`.
 * `scope` is SQL over `d`. They are the workspace's version-control content, so they count in its pool.
 */
// A workspace with its own Depot allowance (storage_depot_allowances, owner 2026-11-21) keeps its Depot content against
// that cap, so it is NOT in the plan pool; storageDepotObjects.js `assertDepotRoom` enforces it.
async function depotBytes(db, scope, args) {
  const { rows } = await db.query(
    `SELECT COALESCE(SUM(d.total_bytes), 0)::bigint AS bytes, COALESCE(SUM(d.object_count), 0)::int AS objects FROM storage_depot_usage d
      WHERE ${scope} AND NOT EXISTS (SELECT 1 FROM storage_depot_allowances a WHERE a.workspace_id = d.workspace_id)`, args);
  return { bytes: Number(rows[0].bytes), objects: rows[0].objects };
}
const PERSONAL_DEPOT = PERSONAL.replace('f.workspace_id', 'd.workspace_id');

async function personalBytes(db, userId) {
  const [{ rows }, machines, depot] = await Promise.all([db.query(
    `WITH held AS (
       SELECT f.file_size, f.deleted_at, f.content_sha256,
              (f.metadata->>'source' = 'project' AND COALESCE(f.metadata->>'path', '') LIKE '.xeno-store/packs/%' AND f.content_sha256 IS NOT NULL) AS is_pack
         FROM user_files f WHERE ${PERSONAL} AND ${HELD}
     ),
     ranked AS (
       SELECT file_size, deleted_at,
              CASE WHEN is_pack THEN ROW_NUMBER() OVER (PARTITION BY content_sha256 ORDER BY (deleted_at IS NULL) DESC) ELSE 1 END AS rn
         FROM held
     )
     SELECT COALESCE(SUM(file_size) FILTER (WHERE rn = 1), 0)::bigint AS bytes,
            COUNT(*)::int AS files,
            COALESCE(SUM(file_size) FILTER (WHERE rn = 1 AND deleted_at IS NOT NULL), 0)::bigint AS trash_bytes
       FROM ranked`, [userId]), machineBytes(db, PERSONAL_MACHINES, [userId]),
    depotBytes(db, PERSONAL_DEPOT, [userId])]);
  return {
    bytes: Number(rows[0].bytes) + machines.bytes + depot.bytes, files: rows[0].files, trashBytes: Number(rows[0].trash_bytes),
    machineBytes: machines.bytes, machines: machines.machines, depotBytes: depot.bytes, depotObjects: depot.objects,
  };
}

/** The storage a plan includes, in bytes. `null` = no limit (internal accounts). */
export async function storageAllowance(db, userId) {
  const { entitlements } = await getEffectiveEntitlements(db, userId);
  if (entitlements?.storageBytes === null) return null;
  // extra space on top of the plan: a purchase, or a grant by staff (storage_grants)
  const extra = (await db.query('SELECT COALESCE(SUM(bytes), 0)::bigint AS bytes FROM storage_grants WHERE user_id = $1 AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > now())', [userId])).rows[0];
  return (Number(entitlements?.storageBytes) || 0) + Number(extra.bytes);
}

/** What the account holds and what it may hold, plus every accessible team/company workspace pool. */
export async function storageUsage(db, userId) {
  if (!UUID.test(String(userId))) throw new Error('storage owner must be a UUID');
  const [mine, allowanceBytes, kinds, shared, memberWorkspaces] = await Promise.all([
    personalBytes(db, userId),
    storageAllowance(db, userId),
    db.query(
      `SELECT CASE WHEN f.mime_type LIKE 'image/%' THEN 'image' WHEN f.mime_type LIKE 'video/%' THEN 'video'
                   WHEN f.mime_type LIKE 'audio/%' THEN 'audio' WHEN f.mime_type LIKE 'model/%' THEN '3d' ELSE 'document' END AS kind,
              COALESCE(SUM(f.file_size), 0)::bigint AS bytes, COUNT(*)::int AS files
         FROM user_files f WHERE ${PERSONAL} AND ${HELD} GROUP BY 1 ORDER BY 2 DESC`, [userId]),
    db.query(
      `SELECT f.workspace_id AS id, COALESCE(SUM(f.file_size), 0)::bigint AS bytes, COUNT(*)::int AS files
         FROM user_files f WHERE f.workspace_id IS NOT NULL AND f.created_by_user_id = $1 AND ${HELD}
            AND NOT EXISTS (SELECT 1 FROM workspaces w WHERE w.id = f.workspace_id AND w.workspace_type = 'personal') GROUP BY 1`, [userId]),
    db.query(
      `SELECT w.id, w.name, rt.relation
         FROM workspaces w
         JOIN relationship_tuples rt
           ON rt.object_type = 'workspace' AND rt.object_id = w.id::text
          AND rt.subject_type = 'user' AND rt.subject_id = $1::text
          AND rt.relation IN ('owner', 'admin', 'editor', 'reviewer', 'viewer')
        WHERE w.workspace_type <> 'personal' AND (w.status IS NULL OR w.status = 'active')`, [userId]),
  ]);
  // Deduplicate to each workspace's highest role, then resolve its total pool usage and allowance.
  const byWs = new Map();
  for (const r of memberWorkspaces.rows) {
    const prev = byWs.get(r.id);
    if (!prev || (ROLE_RANK[r.relation] || 0) > (ROLE_RANK[prev.role] || 0)) {
      byWs.set(r.id, { id: r.id, name: r.name, role: r.relation });
    }
  }
  const pools = await Promise.all([...byWs.values()].sort((a, b) => a.name.localeCompare(b.name)).map(async (w) => {
    const [used, cap] = await Promise.all([workspaceUsedBytes(db, w.id), workspaceStorageAllowance(db, w.id)]);
    return {
      id: w.id,
      name: w.name,
      role: w.role,
      usedBytes: used,
      allowanceBytes: cap,
      remainingBytes: cap === null ? null : Math.max(0, cap - used),
      full: cap !== null && used >= cap,
    };
  }));
  return {
    usedBytes: mine.bytes, files: mine.files, trashBytes: mine.trashBytes,
    allowanceBytes, remainingBytes: allowanceBytes === null ? null : Math.max(0, allowanceBytes - mine.bytes),
    full: allowanceBytes !== null && mine.bytes >= allowanceBytes,
    byKind: [
      ...kinds.rows.map(r => ({ kind: r.kind, bytes: Number(r.bytes), files: r.files })),
      ...(mine.machineBytes > 0 ? [{ kind: 'machine', bytes: mine.machineBytes, files: mine.machines }] : []),
      ...(mine.depotBytes > 0 ? [{ kind: 'depot', bytes: mine.depotBytes, files: mine.depotObjects }] : []),
    ].sort((a, b) => b.bytes - a.bytes),
    // files this person put in workspaces: they count toward those workspaces, shown for information
    workspaces: shared.rows.map(r => ({ id: r.id, bytes: Number(r.bytes), files: r.files })),
    // mountable team/company storage pools the caller can access, with total pool usage and allowance
    pools,
  };
}

/** One shared workspace's storage usage & allowance, gated on viewer access (`GET /api/library/storage?workspace=<wid>`). */
export async function workspaceStorageUsage(db, userId, workspaceId) {
  if (!UUID.test(String(workspaceId))) throw Object.assign(new Error('Invalid workspace id'), { status: 400, code: 'bad_workspace' });
  const ws = (await db.query('SELECT id, name, workspace_type FROM workspaces WHERE id = $1', [workspaceId])).rows[0];
  if (!ws || ws.workspace_type === 'personal') throw Object.assign(new Error('Workspace not found'), { status: 404, code: 'not_found' });
  const verdict = await check(db, { object: `workspace:${workspaceId}`, relation: 'viewer', subject: `user:${userId}` });
  if (!verdict.allowed) throw Object.assign(new Error('Forbidden'), { status: 403, code: 'forbidden' });
  const [usedBytes, allowanceBytes] = await Promise.all([workspaceUsedBytes(db, workspaceId), workspaceStorageAllowance(db, workspaceId)]);
  return {
    workspaceId: ws.id,
    name: ws.name,
    usedBytes,
    allowanceBytes,
    remainingBytes: allowanceBytes === null ? null : Math.max(0, allowanceBytes - usedBytes),
    full: allowanceBytes !== null && usedBytes >= allowanceBytes,
  };
}

/**
 * Refuse a new personal file that would not fit. Call INSIDE the transaction that inserts the row: it takes
 * a per-account lock, so two uploads racing for the last free megabyte cannot both be admitted.
 */
export async function assertStorageRoom(tx, { userId, workspaceId = null, bytes }) {
  if (workspaceId) {
    const scope = await ownerScopeOf(tx, { workspaceId });
    if (!scope.personal) return assertWorkspaceRoom(tx, scope.workspaceId, bytes);
    userId = scope.accountableUserId; // a personal workspace IS the person's pool
  }
  const allowanceBytes = await storageAllowance(tx, userId);
  if (allowanceBytes === null) return;
  await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`storage:${userId}`]);
  const used = (await personalBytes(tx, userId)).bytes;
  if (used + Number(bytes) > allowanceBytes) throw new StorageFullError(used, allowanceBytes, Number(bytes));
}

/**
 * A shared workspace's pool (spec §5.4, enforced since 2026-10-20). The plan attaches to the WORKSPACE: an active
 * workspace subscription's plan, otherwise the owner's own plan (Studio includes a shared workspace). The plan
 * Team is PER SEAT, pooled (decided 2026-10-20, XENO PRICING ledger §6): the team plan's `storageBytes` times the
 * workspace's paid seats (`metadata.billing.seat_limit`, the one seat store, written by setWorkspacePlan). Unknown
 * seats count as one. Agents are never seats. Other plans are a flat pool. `null` = no limit (internal).
 * Fails CLOSED: an unreadable plan is Free.
 */
export async function workspaceStorageAllowance(db, workspaceId) {
  const w = (await db.query('SELECT owner_user_id, metadata FROM workspaces WHERE id = $1', [workspaceId])).rows[0];
  if (!w) return 0;
  const billing = w.metadata?.billing || {};
  const { plan } = await getWorkspacePlan(db, workspaceId); // D-1: the workspace's own plan (effectivePlan.js)
  const bytes = entitlementsFor(plan).storageBytes;
  if (bytes === null) return null;
  const perPlan = Number(bytes) || 0;
  if (plan !== 'team') return perPlan;
  const seats = Number(billing.seat_limit);
  return perPlan * (Number.isInteger(seats) && seats >= 1 ? seats : 1);
}

/** A shared workspace's saved machine disks, as a `byKind` row (`null` when there are none). */
export async function workspaceMachineKind(db, workspaceId) {
  const m = await machineBytes(db, 'm.workspace_id = $1', [workspaceId]);
  return m.bytes > 0 ? { kind: 'machine', bytes: m.bytes, files: m.machines } : null;
}

/** A shared workspace's Depot objects, as a `byKind` row (`null` when there are none). */
export async function workspaceDepotKind(db, workspaceId) {
  const d = await depotBytes(db, 'd.workspace_id = $1', [workspaceId]);
  return d.bytes > 0 ? { kind: 'depot', bytes: d.bytes, files: d.objects } : null;
}

export async function workspaceUsedBytes(db, workspaceId) {
  const [files, machines, depot] = await Promise.all([
    db.query(
      `WITH held AS (
         SELECT f.file_size, f.deleted_at, f.content_sha256,
                (f.metadata->>'source' = 'project' AND COALESCE(f.metadata->>'path', '') LIKE '.xeno-store/packs/%' AND f.content_sha256 IS NOT NULL) AS is_pack
           FROM user_files f WHERE f.workspace_id = $1 AND ${HELD}
       ),
       ranked AS (
         SELECT file_size,
                CASE WHEN is_pack THEN ROW_NUMBER() OVER (PARTITION BY content_sha256 ORDER BY (deleted_at IS NULL) DESC) ELSE 1 END AS rn
           FROM held
       )
       SELECT COALESCE(SUM(file_size) FILTER (WHERE rn = 1), 0)::bigint AS bytes FROM ranked`, [workspaceId]),
    machineBytes(db, 'm.workspace_id = $1', [workspaceId]),
    depotBytes(db, 'd.workspace_id = $1', [workspaceId]),
  ]);
  return Number(files.rows[0].bytes) + machines.bytes + depot.bytes;
}

async function assertWorkspaceRoom(tx, workspaceId, bytes) {
  const allowanceBytes = await workspaceStorageAllowance(tx, workspaceId);
  if (allowanceBytes === null) return;
  await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`storage:workspace:${workspaceId}`]);
  const used = await workspaceUsedBytes(tx, workspaceId);
  if (used + Number(bytes) > allowanceBytes) throw new StorageFullError(used, allowanceBytes, Number(bytes));
}
