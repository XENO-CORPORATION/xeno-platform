/**
 * XENO Compute (codename Machina) — the platform half. One service: the Compute screens, /api/compute and the agent
 * tools (computeMcp.js) all call these functions. Spec: xeno-compute/SPEC.md §2a and §6.
 *
 * Owner, 2026-10-26: "yes we'll lock this in" (XENO Compute, unit = machine) and "Two pools (Recommended)": credits pay
 * for what you USE — AI and machine time — from the SAME weekly allowance lot and wallet (quotaService.js, pricing
 * ledger §8b). There is no third compute balance.
 *
 * WHO MAY DO WHAT, in the machine's workspace:
 *   viewer   reads machines, their cost and the usage breakdown
 *   editor   creates, starts, stops and deletes machines
 *   admin    (a PERSON) sets caps. Rates are set by platform staff (the owner's prices; pricing ledger §6).
 * An agent acts for its owner and never above them: it may run machines in its owner's workspace, attributed to itself,
 * and it can never set a cap or a price (§8b D7: caps are user-set).
 *
 * MONEY:
 *   * a size with no rate cannot start — prices are the owner's decision and ship unset (refuses `no_price`)
 *   * running time is billed in SEGMENTS: an hour is held on the payer's account when a segment opens and settled for
 *     the seconds actually used when it closes (stop, or the hourly roll in meterRunningMachines). The rate is pinned
 *     per session, so a price change never re-prices time already running.
 *   * the payer is resolveBillingAccountId: a pooled workspace's wallet, else the person (an agent's owner) who started it
 *   * caps (workspace / division / agent) refuse a new start or a bigger size; they never stop running work silently.
 *     A running machine whose next hour cannot be funded (cap reached or wallet empty) keeps running, is flagged
 *     `unfunded`, and after UNFUNDED_GRACE_SECONDS is stopped with the reason on its timeline. Its home folder is kept.
 */
import crypto from 'node:crypto';
import { check } from '../utils/authzReBAC.js';
import { ensurePersonalWorkspace } from './personalWorkspace.js';
import { resolveBillingAccountId } from './walletService.js';
import { holdV2, settleHoldV2, voidHoldV2, addGrantTx, MICRO_PER_CREDIT } from '../utils/creditLedgerV2.js';
import { ensureQuota } from './quotaService.js';
import { getEffectivePlan } from './effectivePlan.js';
import { computeBackend, resolveWorkspaceComputeBackend } from './computeBackend.js';
import { decryptWorkspaceSecretsMap, resolveGitAuthor, resolveLaunchBlueprintContext } from './computeBlueprints.js';
import { registerComputeWorker, qualifyComputeWorker } from './contributedCompute.js';
import { createSessionKey, revokeSessionKey } from './inferenceSessionKeys.js';
import { recordSecurityEventTransactional, EVENTS } from './securityEvents.js';

export class ComputeError extends Error {
  constructor(message, code, status = 400) { super(message); this.name = 'ComputeError'; this.code = code; this.statusCode = status; }
}

export const SURFACE = 'xeno_compute';
export const SEGMENT_SECONDS = 3600;
export const UNFUNDED_GRACE_SECONDS = 900;
export const IDLE_DEFAULT_MINUTES = 30;
/**
 * A machine whose work can go on with nobody connected says so itself, and is asked before an idle stop. By purpose:
 * the command on the machine that answers one JSON line, `{"busy": true | false | null}`. Only `true` keeps it awake:
 * "could not be told" stops it as before, so a machine that cannot answer does not bill forever.
 */
export const BUSY_CHECKS = { 'cloud-agent': ['node', '/machine/agenthost/busy.mjs'] };
/** How long past its idle limit a machine that keeps answering "busy" may run with nobody connected. */
export const UNATTENDED_MAX_MINUTES = 720;
const BUSY_CHECK_TIMEOUT_MS = 30_000;

/** Whether the machine says its work is still going on. Never throws; anything but a clear yes is a no. */
async function stillWorking(m, purpose) {
  const argv = BUSY_CHECKS[purpose];
  if (!argv) return false;
  try {
    // Asked of the machine directly, not through execMachine: this is the platform's own question, and it must not
    // count as use of the machine (that is the very thing being decided).
    const r = await readExec(await computeBackend().exec({ id: m.id, ref: m.backend_ref }, execRequest({ argv, timeoutMs: BUSY_CHECK_TIMEOUT_MS })));
    if (r.exitCode !== 0) return false;
    const line = r.stdout.trim().split('\n').pop() || '';
    return JSON.parse(line).busy === true;
  } catch { return false; }
}
function idleMinutes(v) {
  if (v === null || v === 'never' || v === 0) return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 5 || n > 1440) throw new ComputeError('idleStopMinutes must be 5..1440, or null to never stop for idleness', 'invalid_idle');
  return n;
}
/** Mark a machine as in use until at least `untilMs` (a running command keeps it busy until its deadline). */
async function touch(db, machineId, untilMs = Date.now()) {
  await db.query('UPDATE compute_machines SET last_active_at = GREATEST(COALESCE(last_active_at, to_timestamp(0)), to_timestamp($2 / 1000.0)) WHERE id = $1', [machineId, untilMs]);
}
export const STATES = ['creating', 'running', 'stopped', 'deleted', 'failed'];
export const OS_KINDS = ['linux', 'windows'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MACHINE_ID = /^mch_[0-9a-f]{32}$/;
const NODE_ID = /^nd_[0-9a-f]{32}$/;
const isAgent = (a) => a && a.kind === 'agent';
const newMachineId = () => `mch_${crypto.randomBytes(16).toString('hex')}`;
const newNodeId = () => `nd_${crypto.randomBytes(16).toString('hex')}`;
const credits = (micro) => Math.round(Number(micro || 0) / 10_000) / 100; // micro → credits, 2 decimals

/** Cost of `seconds` of running time at `ratePerHour` micro-credits, rounded UP to the micro-credit. */
export function costMicro(ratePerHour, seconds) {
  if (seconds <= 0) return 0;
  return Math.ceil((Number(ratePerHour) * seconds) / 3600);
}

// ─────────────────────────────────────────── who may do what, in which workspace
async function personOf(db, actor) {
  if (!actor || !actor.id) throw new ComputeError('Sign in first', 'not_signed_in', 401);
  if (actor.kind === 'service') throw new ComputeError('A service account cannot run machines', 'not_allowed', 403);
  if (!isAgent(actor)) return { userId: String(actor.id), agentId: null };
  const r = (await db.query('SELECT owner_user_id FROM agent_identities WHERE user_id = $1', [actor.id])).rows[0];
  if (!r || !r.owner_user_id) throw new ComputeError('This agent has no owner', 'no_owner', 403);
  return { userId: String(r.owner_user_id), agentId: String(actor.id) };
}

/** Resolve the workspace (default: the person's Personal one) and check the person holds `need` there. */
export async function workspaceFor(db, actor, workspaceId, need = 'viewer') {
  const who = await personOf(db, actor);
  if (need === 'admin' && who.agentId) throw new ComputeError('Only a person can do that', 'human_only', 403);
  let ws = workspaceId ? String(workspaceId) : null;
  if (ws && !UUID.test(ws)) throw new ComputeError('Invalid workspace id', 'invalid_workspace');
  if (!ws) ws = String((await ensurePersonalWorkspace(db, who.userId)).id);
  const r = await check(db, { object: `workspace:${ws}`, relation: need, subject: `user:${who.userId}` });
  if (!r.allowed) {
    const member = need === 'viewer' ? false : (await check(db, { object: `workspace:${ws}`, relation: 'viewer', subject: `user:${who.userId}` })).allowed;
    if (!member) throw new ComputeError('You are not a member of that workspace', 'not_a_member', 403);
    throw new ComputeError(need === 'admin' ? 'Only a workspace admin can do that' : 'Only editors and admins can do that', need === 'admin' ? 'admin_required' : 'editor_required', 403);
  }
  return { ...who, workspaceId: ws };
}

/** The agent a machine works for: the calling agent itself, or an agent the person names that their workspace owns. */
async function agentFor(db, ctx, agentId) {
  if (ctx.agentId) return ctx.agentId;
  if (!agentId) return null;
  const r = (await db.query(`SELECT ai.user_id, ai.owner_user_id, r.owner_workspace_id FROM agent_identities ai
      LEFT JOIN workforce_resources r ON r.id = ai.workforce_resource_id
     WHERE (ai.public_id = $1 OR ai.user_id::text = $1) AND ai.status <> 'retired'`, [String(agentId)])).rows[0];
  if (!r) throw new ComputeError('Agent not found', 'agent_not_found', 404);
  const ownsIt = String(r.owner_user_id) === ctx.userId || (r.owner_workspace_id && String(r.owner_workspace_id) === ctx.workspaceId);
  if (!ownsIt) throw new ComputeError('That agent does not belong to you or this workspace', 'agent_not_found', 404);
  return String(r.user_id);
}

async function divisionOf(db, agentUserId) {
  if (!agentUserId) return null;
  const r = (await db.query(`SELECT o.division_id FROM agent_identities ai
      JOIN workforce_division_ownership o ON o.resource_id = ai.workforce_resource_id WHERE ai.user_id = $1`, [agentUserId])).rows[0];
  return r ? String(r.division_id) : null;
}

// ─────────────────────────────────────────── shapes
async function rates(db) {
  return (await db.query('SELECT size, rank, vcpus, memory_gb, disk_gb, rate_micro_per_hour, billing_mode, gpu_model, gpu_vram_gb, driver FROM compute_rates ORDER BY rank')).rows;
}
const shapeSize = (r) => ({
  size: r.size, vcpus: r.vcpus, memoryGb: r.memory_gb, diskGb: r.disk_gb,
  billingMode: r.billing_mode || 'metered', gpuModel: r.gpu_model || null, gpuVramGb: r.gpu_vram_gb ?? null, driver: r.driver || 'cloudflare',
  priced: r.rate_micro_per_hour != null, creditsPerHour: r.rate_micro_per_hour != null ? credits(r.rate_micro_per_hour) : null,
});

async function shapeMachine(db, m) {
  const s = (await db.query(`SELECT COALESCE(SUM(settled_micro),0)::bigint AS settled,
      MAX(CASE WHEN ended_at IS NULL THEN rate_micro_per_hour END) AS open_rate,
      MAX(CASE WHEN ended_at IS NULL THEN EXTRACT(EPOCH FROM (now() - segment_started_at)) END) AS open_seconds
      FROM compute_sessions WHERE machine_id = $1`, [m.id])).rows[0];
  const running = s.open_rate ? costMicro(s.open_rate, Math.floor(Number(s.open_seconds))) : 0;
  const agent = m.agent_user_id ? (await db.query('SELECT ai.public_id, COALESCE(u.display_name, u.username) AS name FROM agent_identities ai JOIN users u ON u.id = ai.user_id WHERE ai.user_id = $1', [m.agent_user_id])).rows[0] : null;
  return {
    id: m.id, workspaceId: String(m.workspace_id), name: m.name, size: m.size, purpose: m.purpose, image: m.image,
    snapshotId: m.snapshot_id || null, blueprintId: m.blueprint_id ? String(m.blueprint_id) : null,
    nodeId: m.node_id || null, os: m.os || null, escalatedFrom: m.escalated_from || null,
    volume: m.volume || null, volumePackUrl: m.volume_pack_url || null,
    poolListingId: m.pool_listing_id ? String(m.pool_listing_id) : null,
    isRental: Boolean(m.pool_listing_id),
    state: m.state, failure: m.failure || null, unfundedSince: m.unfunded_since || null,
    idleStopMinutes: m.idle_stop_minutes ?? null, lastActiveAt: m.last_active_at || null,
    homeBytes: m.home_bytes == null ? null : Number(m.home_bytes), homeSavedAt: m.home_saved_at || null,
    agent: agent ? { id: agent.public_id, name: agent.name } : null,
    costSoFarCredits: credits(Number(s.settled) + running),
    createdAt: m.created_at, updatedAt: m.updated_at, deletedAt: m.deleted_at,
    url: `/workspace/dev/spaces/compute/machines/${m.id}`,   // Dev › Compute: id-based, parent in path
  };
}

async function event(db, machineId, kind, actorUserId, detail = {}) {
  await db.query('INSERT INTO compute_events (machine_id, kind, actor_user_id, detail) VALUES ($1,$2,$3,$4::jsonb)',
    [machineId, kind, actorUserId || null, JSON.stringify(detail)]);
}

async function machineRow(db, ctx, machineId) {
  if (!MACHINE_ID.test(String(machineId || ''))) throw new ComputeError('Invalid machine id', 'invalid_machine');
  const m = (await db.query('SELECT * FROM compute_machines WHERE id = $1 AND workspace_id = $2', [machineId, ctx.workspaceId])).rows[0];
  if (!m) throw new ComputeError('Machine not found', 'machine_not_found', 404);
  return m;
}

/** Find the machine's workspace first, so a caller can address a machine by id alone. */
async function ctxForMachine(db, actor, machineId, need, workspace) {
  if (!workspace && MACHINE_ID.test(String(machineId || ''))) {
    const r = (await db.query('SELECT workspace_id FROM compute_machines WHERE id = $1', [machineId])).rows[0];
    if (r) workspace = String(r.workspace_id);
  }
  if (!workspace) throw new ComputeError('Machine not found', 'machine_not_found', 404);
  const ctx = await workspaceFor(db, actor, workspace, need);
  return { ctx, m: await machineRow(db, ctx, machineId) };
}

// ─────────────────────────────────────────── caps
async function capsFor(db, workspaceId, agentUserId) {
  const division = await divisionOf(db, agentUserId);
  const rows = (await db.query(`SELECT * FROM compute_caps WHERE workspace_id = $1 AND (
      (scope_kind = 'workspace') OR (scope_kind = 'division' AND scope_id = $2) OR (scope_kind = 'agent' AND scope_id = $3))`,
  [workspaceId, division || '', agentUserId || ''])).rows;
  return { rows, division };
}

/** Machines that are not deleted, in a cap's scope. */
async function machinesInScope(db, cap, workspaceId) {
  if (cap.scope_kind === 'workspace') return Number((await db.query("SELECT count(*) FROM compute_machines WHERE workspace_id = $1 AND state <> 'deleted'", [workspaceId])).rows[0].count);
  if (cap.scope_kind === 'agent') return Number((await db.query("SELECT count(*) FROM compute_machines WHERE workspace_id = $1 AND agent_user_id = $2 AND state <> 'deleted'", [workspaceId, cap.scope_id])).rows[0].count);
  return Number((await db.query(`SELECT count(*) FROM compute_machines m JOIN agent_identities ai ON ai.user_id = m.agent_user_id
      JOIN workforce_division_ownership o ON o.resource_id = ai.workforce_resource_id
     WHERE m.workspace_id = $1 AND o.division_id::text = $2 AND m.state <> 'deleted'`, [workspaceId, cap.scope_id])).rows[0].count);
}

/** Credits committed this calendar month (UTC) in a cap's scope: settled time + the open hours still held. */
async function monthSpendInScope(db, cap, workspaceId) {
  const scope = cap.scope_kind === 'workspace' ? 'TRUE'
    : cap.scope_kind === 'agent' ? 'm.agent_user_id::text = $2'
      : `EXISTS (SELECT 1 FROM agent_identities ai JOIN workforce_division_ownership o ON o.resource_id = ai.workforce_resource_id
                 WHERE ai.user_id = m.agent_user_id AND o.division_id::text = $2)`;
  const r = (await db.query(`SELECT COALESCE(SUM(s.settled_micro + CASE WHEN s.ended_at IS NULL AND s.hold_id IS NOT NULL
        THEN s.rate_micro_per_hour * ${SEGMENT_SECONDS} / 3600 ELSE 0 END), 0)::bigint AS micro
      FROM compute_sessions s JOIN compute_machines m ON m.id = s.machine_id
     WHERE m.workspace_id = $1 AND ${scope} AND s.started_at >= date_trunc('month', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
       ${cap.scope_kind === 'workspace' ? 'AND $2::text IS NOT NULL' : ''}`, [workspaceId, cap.scope_id])).rows[0];
  return BigInt(r.micro);
}

const scopeLabel = (cap) => (cap.scope_kind === 'workspace' ? 'this workspace' : cap.scope_kind === 'division' ? 'this division' : 'this agent');

async function assertCaps(db, { workspaceId, agentUserId, size, sizeRank, newMachine, newMachinesCount = null, addMicro }) {
  const { rows } = await capsFor(db, workspaceId, agentUserId);
  const ranks = Object.fromEntries((await rates(db)).map((r) => [r.size, r.rank]));
  const addCount = newMachinesCount != null ? newMachinesCount : (newMachine ? 1 : 0);
  for (const cap of rows) {
    if (addCount > 0 && cap.max_machines != null && (await machinesInScope(db, cap, workspaceId)) + addCount > cap.max_machines) {
      throw new ComputeError(`The machine limit for ${scopeLabel(cap)} is ${cap.max_machines}`, 'cap_max_machines', 409);
    }
    if (cap.max_size && sizeRank > ranks[cap.max_size]) {
      throw new ComputeError(`The largest size allowed for ${scopeLabel(cap)} is ${cap.max_size}, not ${size}`, 'cap_max_size', 409);
    }
    if (addMicro != null && cap.monthly_credit_cap_micro != null
      && (await monthSpendInScope(db, cap, workspaceId)) + BigInt(addMicro) > BigInt(cap.monthly_credit_cap_micro)) {
      throw new ComputeError(`The monthly machine budget for ${scopeLabel(cap)} is used up`, 'cap_monthly_credits', 409);
    }
  }
}

// ─────────────────────────────────────────── reads
export async function sizes(db, actor) {
  await personOf(db, actor);
  return (await rates(db)).map(shapeSize);
}

export async function listMachines(db, actor, { workspace, state, agentId, includeDeleted = false } = {}) {
  const ctx = await workspaceFor(db, actor, workspace, 'viewer');
  const args = [ctx.workspaceId], where = ['workspace_id = $1'];
  if (!includeDeleted) where.push("state <> 'deleted'");
  if (state) { if (!STATES.includes(state)) throw new ComputeError('Unknown state', 'invalid_state'); args.push(state); where.push(`state = $${args.length}`); }
  if (agentId) { const a = await agentFor(db, { ...ctx, agentId: null }, agentId); args.push(a); where.push(`agent_user_id = $${args.length}`); }
  const rows = (await db.query(`SELECT * FROM compute_machines WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT 500`, args)).rows;
  return Promise.all(rows.map((m) => shapeMachine(db, m)));
}

export async function getMachine(db, actor, machineId, { workspace } = {}) {
  const { m } = await ctxForMachine(db, actor, machineId, 'viewer', workspace);
  const machine = await shapeMachine(db, m);
  machine.events = (await db.query('SELECT kind, detail, created_at, actor_user_id FROM compute_events WHERE machine_id = $1 ORDER BY created_at DESC, id DESC LIMIT 100', [m.id])).rows
    .map((e) => ({ kind: e.kind, detail: e.detail, at: e.created_at }));
  return machine;
}

// ─────────────────────────────────────────── create / start / stop / delete
async function requireActiveNode(db, workspaceId, nodeId) {
  if (!nodeId) throw new ComputeError('nodeId is required for a BYO machine', 'node_required');
  const id = String(nodeId);
  if (!NODE_ID.test(id)) throw new ComputeError('nodeId must be nd_<32 hex>', 'invalid_node_id');
  const node = (await db.query('SELECT * FROM compute_nodes WHERE id = $1 AND workspace_id = $2', [id, workspaceId])).rows[0];
  if (!node) throw new ComputeError('Node not found in this workspace', 'node_not_found', 404);
  if (node.revoked_at) throw new ComputeError('That BYO node has been revoked', 'node_revoked', 409);
  return node;
}

function cleanVolume(v) {
  if (v == null || v === '') return null;
  const s = String(v).trim();
  if (!s) return null;
  if (s.length > 120) throw new ComputeError('volume must be at most 120 characters', 'invalid_volume');
  return s;
}

function cleanVolumePackUrl(v) {
  if (v == null || v === '') return null;
  const s = String(v).trim();
  if (!s) return null;
  if (s.length > 2000) throw new ComputeError('volumePackUrl must be at most 2000 characters', 'invalid_volume_pack_url');
  let parsed;
  try { parsed = new URL(s); } catch { throw new ComputeError('volumePackUrl must be a valid https:// URL', 'invalid_volume_pack_url'); }
  if (parsed.protocol !== 'https:') throw new ComputeError('volumePackUrl must use https://', 'invalid_volume_pack_url');
  return parsed.toString();
}

function cleanIdleShutdownMinutes(v, fallback = null) {
  if (v === undefined || v === null || v === '') return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 5 || n > 1440) {
    throw new ComputeError('idleShutdownMinutes must be an integer between 5 and 1440', 'invalid_idle');
  }
  return n;
}

export async function createMachine(db, actor, { workspace, name, size, purpose, image, snapshotId, blueprintId, knowledge, gitAuthor, agentId, idempotencyKey, idleStopMinutes, idleShutdownMinutes, nodeId, os, volume, volumePackUrl } = {}) {
  const idle = idleStopMinutes === undefined
    ? (idleShutdownMinutes === undefined ? IDLE_DEFAULT_MINUTES : cleanIdleShutdownMinutes(idleShutdownMinutes, IDLE_DEFAULT_MINUTES))
    : idleMinutes(idleStopMinutes);
  const ctx = await workspaceFor(db, actor, workspace, 'editor');
  const bpCtx = await resolveLaunchBlueprintContext(db, ctx.workspaceId, { snapshotId, blueprintId, image, knowledge });
  const effectiveSize = size || bpCtx.size || '';
  const label = String(name ?? '').trim().slice(0, 80) || 'Machine';
  const r = (await db.query('SELECT * FROM compute_rates WHERE size = $1', [String(effectiveSize)])).rows[0];
  if (!r) throw new ComputeError(`Unknown size "${effectiveSize}"`, 'invalid_size');
  const cleanOs = os == null || os === '' ? (bpCtx.os || (r.size === 'win-cpu' ? 'windows' : null)) : String(os);
  if (cleanOs && !OS_KINDS.includes(cleanOs)) throw new ComputeError('os must be "linux" or "windows"', 'invalid_os');
  const vol = cleanVolume(volume);
  const volPackUrl = cleanVolumePackUrl(volumePackUrl);
  const effectiveIdleShutdown = cleanIdleShutdownMinutes(idleShutdownMinutes, idle);
  const resolvedGitAuthor = (gitAuthor && gitAuthor.name && gitAuthor.email)
    ? { name: String(gitAuthor.name).trim().slice(0, 120), email: String(gitAuthor.email).trim().slice(0, 160) }
    : await resolveGitAuthor(db, ctx.userId);
  let cleanNodeId = null;
  if (r.billing_mode === 'byo_free') {
    cleanNodeId = (await requireActiveNode(db, ctx.workspaceId, nodeId)).id;
  } else if (nodeId != null && nodeId !== '') {
    throw new ComputeError('nodeId is only valid for the byo size', 'node_not_allowed');
  }
  if (idempotencyKey) {
    // A deleted machine no longer holds its key: the key means "this machine, while it exists".
    const prior = (await db.query("SELECT * FROM compute_machines WHERE workspace_id = $1 AND idempotency_key = $2 AND state <> 'deleted'", [ctx.workspaceId, String(idempotencyKey)])).rows[0];
    if (prior) return shapeMachine(db, prior);
  }
  const agentUserId = await agentFor(db, ctx, agentId);
  await assertCaps(db, { workspaceId: ctx.workspaceId, agentUserId, size: r.size, sizeRank: r.rank, newMachine: true, addMicro: null });
  const id = newMachineId();
  const m = (await db.query(`INSERT INTO compute_machines (id, workspace_id, created_by_user_id, agent_user_id, name, size, purpose, image, snapshot_id, blueprint_id, idempotency_key, idle_stop_minutes, node_id, os, volume, volume_pack_url)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING *`,
  [id, ctx.workspaceId, ctx.userId, agentUserId, label, r.size, purpose ? String(purpose).slice(0, 500) : null, bpCtx.image, bpCtx.snapshotId, bpCtx.blueprintId, idempotencyKey ? String(idempotencyKey) : null, idle, cleanNodeId, cleanOs, vol, volPackUrl])).rows[0];
  await event(db, id, 'created', ctx.userId, { size: r.size, agent: !!agentUserId, ...(cleanNodeId ? { nodeId: cleanNodeId } : {}), ...(cleanOs ? { os: cleanOs } : {}), ...(vol ? { volume: vol } : {}), ...(bpCtx.snapshotId ? { snapshotId: bpCtx.snapshotId } : {}), ...(bpCtx.blueprintId ? { blueprintId: bpCtx.blueprintId } : {}) });
  try {
    const backend = await resolveWorkspaceComputeBackend(db, ctx.workspaceId);
    const out = await backend.create({
      id, workspaceId: ctx.workspaceId, size: r.size, image: m.image,
      ...(bpCtx.snapshotId ? { snapshotId: bpCtx.snapshotId } : {}),
      ...(bpCtx.blueprintId ? { blueprintId: bpCtx.blueprintId } : {}),
      ...(cleanNodeId ? { nodeId: cleanNodeId } : {}),
      ...(cleanOs ? { os: cleanOs } : {}),
      ...(vol ? { volume: vol } : {}),
      ...(volPackUrl ? { volumePackUrl: volPackUrl } : {}),
      ...(effectiveIdleShutdown != null ? { idleShutdownMinutes: effectiveIdleShutdown } : {}),
      ...(bpCtx.knowledge?.length ? { knowledge: bpCtx.knowledge } : {}),
      ...(resolvedGitAuthor ? { gitAuthor: resolvedGitAuthor } : {}),
    });
    const done = (await db.query("UPDATE compute_machines SET state = 'stopped', backend_ref = $2 WHERE id = $1 RETURNING *", [id, out?.ref || id])).rows[0];
    return shapeMachine(db, done);
  } catch (e) {
    const failed = (await db.query("UPDATE compute_machines SET state = 'failed', failure = $2 WHERE id = $1 RETURNING *", [id, String(e.message).slice(0, 300)])).rows[0];
    await event(db, id, 'failed', ctx.userId, { stage: 'create', code: e.code || null, reason: String(e.message).slice(0, 300) });
    if (e.code === 'compute_unavailable') throw new ComputeError(e.message, 'compute_unavailable', 503);
    return shapeMachine(db, failed);
  }
}

/** Reserve the next hour of running time on the payer's account. Throws a ComputeError when it cannot be funded. */
async function holdSegment(db, payerId, session, machineId) {
  const holdId = `cmp:${machineId}:${session.id}:${session.segment_seq}`;
  try {
    await holdV2(db, payerId, { holdId, surface: SURFACE, operation: 'machine.run', amountMicro: costMicro(session.rate_micro_per_hour, SEGMENT_SECONDS), expiresInSeconds: SEGMENT_SECONDS * 2 });
    return holdId;
  } catch (e) {
    if (e.code === 'INSUFFICIENT_CREDITS') throw new ComputeError('Not enough credits to run this machine for the next hour', 'insufficient_credits', 402);
    if (e.code === 'SPEND_CAP_EXCEEDED') throw new ComputeError('Your spend limit does not leave room for the next hour', 'spend_cap', 402);
    if (e.code === 'QUOTA_EXCEEDED') throw new ComputeError('The weekly allowance is used up and paying with credits is not switched on', 'allowance_used', 402);
    throw e;
  }
}

/** Close the session's current hold for the seconds actually used. Returns the micro-credits charged. */
async function settleSegment(db, session, machine, untilMs = Date.now()) {
  if (!session.hold_id) return 0;
  const seconds = Math.max(0, Math.floor((untilMs - new Date(session.segment_started_at).getTime()) / 1000));
  const billedSeconds = Math.min(seconds, SEGMENT_SECONDS * 2);
  const charge = costMicro(session.rate_micro_per_hour, billedSeconds);
  if (charge > 0) {
    await settleHoldV2(db, session.payer_id, session.hold_id, charge, {
      model: machine.size, provider: 'xeno-compute',
      dimensions: {
        machine_id: machine.id,
        workspace_id: String(machine.workspace_id),
        ...(machine.pool_listing_id ? { pool_listing_id: String(machine.pool_listing_id) } : {}),
        ...(machine.agent_user_id ? { agent_user_id: String(machine.agent_user_id) } : {}),
        seconds: billedSeconds,
      },
    });
  } else {
    await voidHoldV2(db, session.payer_id, session.hold_id);
  }
  await db.query('UPDATE compute_sessions SET settled_micro = settled_micro + $2, hold_id = NULL WHERE id = $1', [session.id, charge]);
  if (charge > 0 && machine.pool_listing_id) {
    await settlePoolHostEarnings(db, {
      listingId: String(machine.pool_listing_id),
      machineId: machine.id,
      renterUserId: String(session.started_by_user_id || machine.created_by_user_id),
      billedSeconds: Math.max(1, billedSeconds),
      grossMicro: charge,
      holdId: session.hold_id,
    });
  }
  return charge;
}

/**
 * Split a settled marketplace rental charge between host and platform and credit the host's XENO Credits ledger.
 * Runs inside one transaction with an idempotent ledger source_ref (`pool:<holdId>`), so retries never double-credit.
 */
async function settlePoolHostEarnings(db, { listingId, machineId, renterUserId, billedSeconds, grossMicro, holdId }) {
  return inTx(db, async (tx) => {
    const listing = (await tx.query('SELECT * FROM compute_pool_listings WHERE id = $1 FOR UPDATE', [listingId])).rows[0];
    if (!listing) return null;
    const feeBps = Number(listing.platform_fee_bps);
    const hostNetMicro = Math.floor((grossMicro * (10_000 - feeBps)) / 10_000);
    const platformFeeMicro = grossMicro - hostNetMicro;
    let grantId = null;
    if (hostNetMicro > 0 && listing.payout_mode === 'credits') {
      const granted = await addGrantTx(tx, String(listing.host_user_id), {
        amountMicro: hostNetMicro,
        kind: 'paid',
        sourceRef: `pool:${holdId}`,
      });
      grantId = granted.grantId || null;
    }
    const earning = (await tx.query(
      `INSERT INTO compute_pool_earnings
         (listing_id, machine_id, host_user_id, renter_user_id, billed_seconds, gross_micro, platform_fee_micro, host_net_micro, payout_mode, credit_grant_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [listing.id, machineId, listing.host_user_id, renterUserId, billedSeconds, grossMicro, platformFeeMicro, hostNetMicro, listing.payout_mode, grantId],
    )).rows[0];
    await tx.query(
      `UPDATE compute_pool_listings
         SET total_rental_seconds = total_rental_seconds + $2,
             total_earned_micro = total_earned_micro + $3,
             updated_at = now()
       WHERE id = $1`,
      [listing.id, billedSeconds, hostNetMicro],
    );
    await event(tx, machineId, 'pool_settled', null, {
      listingId: String(listing.id),
      billedSeconds,
      grossCredits: credits(grossMicro),
      platformFeeBps: feeBps,
      hostNetCredits: credits(hostNetMicro),
      payoutMode: listing.payout_mode,
      creditGrantId: grantId,
    });
    return earning;
  });
}

async function requireRentableListing(db, listingId) {
  if (!UUID.test(String(listingId || ''))) throw new ComputeError('Invalid listing id', 'invalid_listing_id');
  const row = (await db.query(
    `SELECT l.*, n.label AS node_label, n.capabilities AS node_capabilities, n.revoked_at AS node_revoked_at,
            w.trust AS worker_trust, w.isolation_class AS worker_isolation_class,
            w.egress_policy AS worker_egress_policy, w.device_access AS worker_device_access
       FROM compute_pool_listings l
       JOIN compute_nodes n ON n.id = l.node_id
       LEFT JOIN compute_workers w ON w.id = l.worker_id
      WHERE l.id = $1`,
    [String(listingId)],
  )).rows[0];
  if (!row) throw new ComputeError('Pool listing not found', 'listing_not_found', 404);
  if (row.node_revoked_at) throw new ComputeError('That GPU node has been revoked', 'node_revoked', 409);
  if (row.pool_mode === 'draining') throw new ComputeError('This GPU node is draining and not accepting new rentals', 'node_draining', 409);
  if (row.pool_mode !== 'listed') throw new ComputeError('This GPU node is not currently listed on the rental pool', 'node_not_listed', 403);
  if (row.worker_trust !== 'qualified' || row.worker_isolation_class !== 'strong' || row.worker_device_access !== 'none' || row.worker_egress_policy === 'open') {
    throw new ComputeError('Node lacks verified Linux KVM+VFIO isolation for public rentals', 'strong_isolation_required', 403);
  }
  return row;
}

export async function startMachine(db, actor, machineId, { workspace, os, image, snapshotId, knowledge, gitAuthor, volume, volumePackUrl, idleShutdownMinutes, injectSecrets = true } = {}) {
  const { ctx, m } = await ctxForMachine(db, actor, machineId, 'editor', workspace);
  if (ctx.agentId && m.agent_user_id && String(m.agent_user_id) !== ctx.agentId) throw new ComputeError('That machine works for another agent', 'not_your_machine', 403);
  if (m.state === 'running') return shapeMachine(db, m); // idempotent
  if (m.state !== 'stopped') throw new ComputeError(`A ${m.state} machine cannot start`, 'invalid_state', 409);
  const bpCtx = await resolveLaunchBlueprintContext(db, m.workspace_id, {
    snapshotId: snapshotId || null,
    blueprintId: m.blueprint_id || null,
    image: image || m.image || null,
    knowledge,
  });
  const startOs = os == null || os === '' ? (m.os || bpCtx.os || null) : String(os);
  if (startOs && !OS_KINDS.includes(startOs)) throw new ComputeError('os must be "linux" or "windows"', 'invalid_os');
  const startVol = volume !== undefined ? cleanVolume(volume) : (m.volume || null);
  const startVolPackUrl = volumePackUrl !== undefined ? cleanVolumePackUrl(volumePackUrl) : (m.volume_pack_url || null);
  const startIdleShutdown = cleanIdleShutdownMinutes(idleShutdownMinutes, m.idle_stop_minutes ?? null);
  const r = (await db.query('SELECT * FROM compute_rates WHERE size = $1', [m.size])).rows[0];
  let poolListing = null;
  if (m.pool_listing_id) {
    poolListing = await requireRentableListing(db, m.pool_listing_id);
  } else {
    if (r.rate_micro_per_hour == null) throw new ComputeError(`XENO Compute has no price for the ${m.size} size yet, so it cannot run`, 'no_price', 409);
    if (m.node_id) await requireActiveNode(db, m.workspace_id, m.node_id);
  }
  const isRental = Boolean(poolListing);
  const isByoFree = !isRental && r.billing_mode === 'byo_free';
  const effectiveRateMicro = isRental ? Number(poolListing.rate_micro_per_hour) : (isByoFree ? 0 : Number(r.rate_micro_per_hour));
  const firstHour = isByoFree ? 0 : costMicro(effectiveRateMicro, SEGMENT_SECONDS);
  await assertCaps(db, { workspaceId: m.workspace_id, agentUserId: m.agent_user_id, size: m.size, sizeRank: r.rank, newMachine: false, addMicro: isByoFree ? null : firstHour });

  // Inject decrypted workspace secrets + owner-only gitAuthor server-side on managed Cloud AWS starts (never persisted or returned).
  const isAwsPool = r.driver === 'gpu-pool' && !isRental;
  const startSecrets = (isAwsPool && injectSecrets !== false)
    ? await decryptWorkspaceSecretsMap(db, m.workspace_id)
    : {};
  const resolvedGitAuthor = (gitAuthor && gitAuthor.name && gitAuthor.email)
    ? { name: String(gitAuthor.name).trim().slice(0, 120), email: String(gitAuthor.email).trim().slice(0, 160) }
    : (isAwsPool ? await resolveGitAuthor(db, ctx.userId) : null);

  const payer = await resolveBillingAccountId(db, ctx.userId, String(m.workspace_id));
  if (!isByoFree && payer.kind === 'user') await ensureQuota(db, ctx.userId, (await getEffectivePlan(db, ctx.userId)).plan);
  const session = (await db.query(`INSERT INTO compute_sessions (machine_id, payer_id, started_by_user_id, rate_micro_per_hour)
      VALUES ($1,$2,$3,$4) RETURNING *`, [m.id, payer.id, ctx.userId, effectiveRateMicro])).rows[0];
  let holdId = null;
  if (!isByoFree) {
    try {
      holdId = await holdSegment(db, payer.id, session, m.id);
    } catch (e) {
      await db.query('DELETE FROM compute_sessions WHERE id = $1', [session.id]);
      throw e;
    }
    await db.query('UPDATE compute_sessions SET hold_id = $2, segment_started_at = now() WHERE id = $1', [session.id, holdId]);
  }
  let started;
  try {
    const backend = await resolveWorkspaceComputeBackend(db, m.workspace_id);
    started = await backend.start({
      id: m.id,
      ref: m.backend_ref,
      ...(bpCtx.image ? { image: bpCtx.image } : {}),
      ...(startOs ? { os: startOs } : {}),
      ...(startVol ? { volume: startVol } : {}),
      ...(startVolPackUrl ? { volumePackUrl: startVolPackUrl } : {}),
      ...(startIdleShutdown != null ? { idleShutdownMinutes: startIdleShutdown } : {}),
      ...(Object.keys(startSecrets).length ? { secrets: startSecrets } : {}),
      ...(bpCtx.knowledge?.length ? { knowledge: bpCtx.knowledge } : {}),
      ...(resolvedGitAuthor ? { gitAuthor: resolvedGitAuthor } : {}),
    });
  } catch (e) {
    if (holdId) await voidHoldV2(db, payer.id, holdId).catch(() => {});
    await db.query('DELETE FROM compute_sessions WHERE id = $1', [session.id]);
    await event(db, m.id, 'failed', ctx.userId, { stage: 'start', code: e.code || null, reason: String(e.message).slice(0, 300) });
    const status = e.code === 'compute_unavailable' ? 503 : (e.statusCode && [400, 403, 404, 409].includes(e.statusCode) ? e.statusCode : 502);
    throw new ComputeError(e.message, e.code || 'start_failed', status);
  }
  const running = (await db.query("UPDATE compute_machines SET state = 'running', unfunded_since = NULL, last_active_at = now() WHERE id = $1 RETURNING *", [m.id])).rows[0];
  await event(db, m.id, 'started', ctx.userId, {
    payer: payer.kind, billingMode: isRental ? 'pool_rental' : (r.billing_mode || 'metered'),
    creditsPerHour: isByoFree ? 0 : credits(effectiveRateMicro),
    ...(isRental ? { poolListingId: String(poolListing.id) } : {}),
    restoredBytes: started?.restored?.bytes ?? null,
  });
  return shapeMachine(db, running);
}

/** Stop a running machine: settle the time used, then tell xeno-compute. Shared by people, agents and the meter. */
async function stopRow(db, m, actorUserId, reason) {
  const session = (await db.query('SELECT * FROM compute_sessions WHERE machine_id = $1 AND ended_at IS NULL FOR UPDATE', [m.id])).rows[0];
  // xeno-compute saves the home folder (/home/xeno) before the machine goes; say on the timeline whether it did
  const backend = await resolveWorkspaceComputeBackend(db, m.workspace_id);
  const out = await backend.stop({ id: m.id, ref: m.backend_ref });
  let charged = 0;
  if (session) {
    charged = await settleSegment(db, session, m);
    await db.query('UPDATE compute_sessions SET ended_at = now() WHERE id = $1', [session.id]);
  }
  // the saved size is what XENO Storage counts; a failed save keeps the previous copy, so the previous size stands
  const savedBytes = Number.isFinite(Number(out?.saved?.bytes)) && out?.saved ? Number(out.saved.bytes) : null;
  const stopped = (await db.query(`UPDATE compute_machines SET state = 'stopped', unfunded_since = NULL,
      home_bytes = COALESCE($2, home_bytes), home_saved_at = CASE WHEN $2::bigint IS NULL THEN home_saved_at ELSE now() END
      WHERE id = $1 RETURNING *`, [m.id, savedBytes])).rows[0];
  await event(db, m.id, 'stopped', actorUserId, { reason, charged: credits(charged),
    savedBytes: out?.saved?.bytes ?? null, saveError: out?.saveError ? String(out.saveError).slice(0, 300) : null });
  return stopped;
}

export async function stopMachine(db, actor, machineId, { workspace } = {}) {
  const { ctx, m } = await ctxForMachine(db, actor, machineId, 'editor', workspace);
  if (ctx.agentId && m.agent_user_id && String(m.agent_user_id) !== ctx.agentId) throw new ComputeError('That machine works for another agent', 'not_your_machine', 403);
  if (m.state === 'stopped') return shapeMachine(db, m);
  if (m.state !== 'running') throw new ComputeError(`A ${m.state} machine cannot stop`, 'invalid_state', 409);
  try {
    return shapeMachine(db, await stopRow(db, m, ctx.userId, 'requested'));
  } catch (e) {
    if (e.code === 'compute_unavailable') throw new ComputeError(e.message, 'compute_unavailable', 503);
    throw e;
  }
}

/** Change how long a machine may sit unused before it stops itself (null = never). Anyone who may stop it may set it. */
export async function setIdleStop(db, actor, machineId, { idleStopMinutes, workspace } = {}) {
  const { ctx, m } = await ctxForMachine(db, actor, machineId, 'editor', workspace);
  if (ctx.agentId && m.agent_user_id && String(m.agent_user_id) !== ctx.agentId) throw new ComputeError('That machine works for another agent', 'not_your_machine', 403);
  if (m.state === 'deleted') throw new ComputeError('A deleted machine cannot change', 'invalid_state', 409);
  if (idleStopMinutes === undefined) throw new ComputeError('idleStopMinutes is required (5..1440, or null for never)', 'invalid_idle');
  const idle = idleMinutes(idleStopMinutes);
  const out = (await db.query('UPDATE compute_machines SET idle_stop_minutes = $2 WHERE id = $1 RETURNING *', [m.id, idle])).rows[0];
  await event(db, m.id, 'idle_stop_set', ctx.userId, { minutes: idle });
  return shapeMachine(db, out);
}

export async function deleteMachine(db, actor, machineId, { workspace } = {}) {
  const { ctx, m } = await ctxForMachine(db, actor, machineId, 'editor', workspace);
  if (ctx.agentId && m.agent_user_id && String(m.agent_user_id) !== ctx.agentId) throw new ComputeError('That machine works for another agent', 'not_your_machine', 403);
  if (m.state === 'deleted') return shapeMachine(db, m);
  if (m.state === 'running') throw new ComputeError('Stop the machine before deleting it', 'still_running', 409);
  if (m.state === 'creating') throw new ComputeError('The machine is still being created', 'invalid_state', 409);
  if (m.state !== 'failed' || m.backend_ref) {
    try {
      const backend = await resolveWorkspaceComputeBackend(db, m.workspace_id);
      await backend.remove({ id: m.id, ref: m.backend_ref });
    } catch (e) {
      if (e.code === 'compute_unavailable') throw new ComputeError(e.message, 'compute_unavailable', 503);
      throw e;
    }
  }
  const done = (await db.query("UPDATE compute_machines SET state = 'deleted', deleted_at = now() WHERE id = $1 RETURNING *", [m.id])).rows[0];
  await event(db, m.id, 'deleted', ctx.userId, {});
  return shapeMachine(db, done);
}

// ─────────────────────────────────────────── the meter (worker)
/**
 * Roll every running machine's billing forward. Called on an interval by workers/computeMeter.js (leader only).
 * A segment older than an hour is settled and the next hour is reserved. If the next hour cannot be reserved (a cap,
 * an empty wallet, an allowance with paid credits off) the machine KEEPS RUNNING, is flagged unfunded with an event,
 * and is stopped only after UNFUNDED_GRACE_SECONDS — with that reason on its timeline. Its home folder is kept.
 */
export async function meterRunningMachines(db, { now = Date.now() } = {}) {
  const open = (await db.query(`SELECT s.*, m.size, m.workspace_id, m.agent_user_id, m.created_by_user_id, m.pool_listing_id,
      m.backend_ref, m.unfunded_since, m.state, m.idle_stop_minutes, m.last_active_at, m.purpose, r.billing_mode
      FROM compute_sessions s
      JOIN compute_machines m ON m.id = s.machine_id
      JOIN compute_rates r ON r.size = m.size
      WHERE s.ended_at IS NULL AND m.state = 'running'`)).rows;
  const out = { rolled: 0, unfunded: 0, stopped: 0, idle: 0, working: 0 };
  for (const s of open) {
    const m = {
      id: s.machine_id, size: s.size, workspace_id: s.workspace_id, agent_user_id: s.agent_user_id,
      created_by_user_id: s.created_by_user_id, pool_listing_id: s.pool_listing_id, backend_ref: s.backend_ref,
    };
    const age = (now - new Date(s.segment_started_at).getTime()) / 1000;
    // Nobody used it for its idle limit: stop it, so a forgotten machine does not keep billing.
    const lastUse = new Date(s.last_active_at || s.started_at).getTime();
    if (s.idle_stop_minutes != null && now - lastUse >= s.idle_stop_minutes * 60_000) {
      // ...unless its own work is still going on: a turn somebody started and walked away from is allowed to finish,
      // for a bounded time. It keeps being billed like any running machine, and stops on the pass after it finishes.
      const mayRunOn = now - lastUse < (s.idle_stop_minutes + UNATTENDED_MAX_MINUTES) * 60_000;
      if (mayRunOn && await stillWorking(m, s.purpose)) out.working++;
      else {
        await stopRow(db, { ...m, workspace_id: s.workspace_id }, null, 'idle');
        out.idle++;
        continue;
      }
    }
    // Private workspace BYO nodes run at 0 compute credits/hr: never reserve holds or mark unfunded.
    // Rented marketplace pool machines carry pool_listing_id + a positive rate and ARE metered normally.
    if ((s.billing_mode === 'byo_free' && !s.pool_listing_id) || Number(s.rate_micro_per_hour) === 0) continue;
    if (s.unfunded_since && (now - new Date(s.unfunded_since).getTime()) / 1000 >= UNFUNDED_GRACE_SECONDS) {
      await stopRow(db, { ...m, workspace_id: s.workspace_id }, null, 'unfunded');
      out.stopped++;
      continue;
    }
    if (s.hold_id && age < SEGMENT_SECONDS) continue;
    if (s.hold_id) {
      await settleSegment(db, s, m, now);
      out.rolled++;
    }
    const next = { ...s, segment_seq: s.segment_seq + 1 };
    try {
      const r = (await db.query('SELECT rank FROM compute_rates WHERE size = $1', [s.size])).rows[0];
      await assertCaps(db, { workspaceId: s.workspace_id, agentUserId: s.agent_user_id, size: s.size, sizeRank: r.rank, newMachine: false, addMicro: costMicro(s.rate_micro_per_hour, SEGMENT_SECONDS) });
      const holdId = await holdSegment(db, s.payer_id, next, s.machine_id);
      await db.query('UPDATE compute_sessions SET hold_id = $2, segment_seq = $3, segment_started_at = to_timestamp($4 / 1000.0) WHERE id = $1', [s.id, holdId, next.segment_seq, now]);
      if (s.unfunded_since) {
        await db.query('UPDATE compute_machines SET unfunded_since = NULL WHERE id = $1', [s.machine_id]);
        await event(db, s.machine_id, 'funded', null, {});
      }
    } catch (e) {
      if (!(e instanceof ComputeError)) throw e;
      // Keep running; say so. The time while unfunded is not billed (there is nothing reserved to bill it against).
      await db.query('UPDATE compute_sessions SET segment_started_at = to_timestamp($2 / 1000.0), segment_seq = $3 WHERE id = $1', [s.id, now, next.segment_seq]);
      if (!s.unfunded_since) {
        await db.query('UPDATE compute_machines SET unfunded_since = to_timestamp($2 / 1000.0) WHERE id = $1', [s.machine_id, now]);
        await event(db, s.machine_id, e.code.startsWith('cap_') ? 'capped' : 'unfunded', null, { code: e.code, reason: e.message, stopsInSeconds: UNFUNDED_GRACE_SECONDS });
        out.unfunded++;
      }
    }
  }
  return out;
}

// ─────────────────────────────────────────── usage + caps
/** Machine time in a workspace for a period: totals, by machine and by agent; and the AI-vs-machines split. */
// ─────────────────────────────────────────── saving while running
export const SAVE_EVERY_MINUTES = 15;
/**
 * Save the home folder of running machines whose last save is older than SAVE_EVERY_MINUTES (leader only, from the
 * saver in workers/computeMeter.js), so a crash loses at most that much work. A machine xeno-compute says is not
 * running has stopped without being asked (it crashed or Cloudflare removed it): it is stopped here with reason
 * "lost", so billing ends, and its last saved copy is what the next start puts back.
 */
export async function saveRunningMachines(db, { now = Date.now(), limit = 5 } = {}) {
  const due = (await db.query(`SELECT m.* FROM compute_machines m JOIN compute_sessions s ON s.machine_id = m.id AND s.ended_at IS NULL
      WHERE m.state = 'running' AND COALESCE(GREATEST(m.home_saved_at, s.started_at), s.started_at) < to_timestamp($1 / 1000.0) - make_interval(mins => $2)
      ORDER BY COALESCE(m.home_saved_at, s.started_at) LIMIT $3`, [now, SAVE_EVERY_MINUTES, limit])).rows;
  const out = { saved: 0, lost: 0, failed: 0 };
  for (const m of due) {
    try {
      const backend = await resolveWorkspaceComputeBackend(db, m.workspace_id);
      const r = await backend.save({ id: m.id, ref: m.backend_ref });
      const bytes = Number(r?.saved?.bytes);
      if (Number.isFinite(bytes)) await db.query('UPDATE compute_machines SET home_bytes = $2, home_saved_at = now() WHERE id = $1', [m.id, bytes]);
      out.saved++;
    } catch (e) {
      if (e.code === 'machine_not_running') {
        const fresh = (await db.query("SELECT * FROM compute_machines WHERE id = $1 AND state = 'running'", [m.id])).rows[0];
        if (fresh) { await stopRow(db, fresh, null, 'lost'); out.lost++; }
      } else {
        out.failed++; // a failed save keeps the previous copy; it is tried again on the next pass
        console.error(`[Compute] save ${m.id} failed: ${e.code || ''} ${String(e.message).slice(0, 200)}`);
      }
    }
  }
  return out;
}

export async function usage(db, actor, { workspace, from, to } = {}) {
  const ctx = await workspaceFor(db, actor, workspace, 'viewer');
  const start = from ? new Date(from) : new Date(new Date().toISOString().slice(0, 7) + '-01T00:00:00Z');
  const end = to ? new Date(to) : new Date();
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) throw new ComputeError('Invalid period', 'invalid_period');
  const byMachine = (await db.query(`SELECT m.id, m.name, m.size, m.agent_user_id, COALESCE(SUM(s.settled_micro),0)::bigint AS micro,
        COALESCE(SUM(EXTRACT(EPOCH FROM (COALESCE(s.ended_at, now()) - s.started_at))),0) AS seconds
      FROM compute_machines m JOIN compute_sessions s ON s.machine_id = m.id
     WHERE m.workspace_id = $1 AND s.started_at < $3 AND COALESCE(s.ended_at, now()) >= $2
     GROUP BY m.id ORDER BY micro DESC`, [ctx.workspaceId, start, end])).rows;
  const byAgent = {};
  for (const r of byMachine) {
    const k = r.agent_user_id ? String(r.agent_user_id) : 'people';
    byAgent[k] = (byAgent[k] || 0) + Number(r.micro);
  }
  const agentNames = Object.keys(byAgent).filter((k) => k !== 'people');
  const names = agentNames.length ? Object.fromEntries((await db.query('SELECT ai.user_id, ai.public_id, COALESCE(u.display_name, u.username) AS name FROM agent_identities ai JOIN users u ON u.id = ai.user_id WHERE ai.user_id = ANY($1::uuid[])', [agentNames])).rows.map((r) => [String(r.user_id), r])) : {};
  return {
    workspaceId: ctx.workspaceId, from: start.toISOString(), to: end.toISOString(),
    machineCredits: credits(byMachine.reduce((a, r) => a + Number(r.micro), 0)),
    byMachine: byMachine.map((r) => ({ id: r.id, name: r.name, size: r.size, credits: credits(r.micro), hours: Math.round(Number(r.seconds) / 36) / 100 })),
    byAgent: Object.entries(byAgent).map(([k, v]) => ({ agent: k === 'people' ? null : { id: names[k]?.public_id || null, name: names[k]?.name || 'Agent' }, credits: credits(v) })),
  };
}

/**
 * The two halves of what a person USED, from the one ledger: AI requests and machine time. Read from api_usage_logs
 * by surface, so it is the same number the wallet was charged — never a second meter. Feeds the quota view.
 */
export async function aiVsMachines(db, userId, { from } = {}) {
  const start = from ? new Date(from) : new Date(Date.now() - 7 * 86400_000);
  const r = (await db.query(`SELECT (surface = $3) AS machines, COALESCE(SUM(actual_cost_micro),0)::bigint AS micro
      FROM api_usage_logs WHERE user_id = $1 AND created_at >= $2 GROUP BY 1`, [userId, start, SURFACE])).rows;
  const get = (b) => credits((r.find((x) => x.machines === b) || {}).micro || 0);
  return { from: start.toISOString(), aiCredits: get(false), machineCredits: get(true) };
}

export async function listCaps(db, actor, { workspace } = {}) {
  const ctx = await workspaceFor(db, actor, workspace, 'viewer');
  return (await db.query('SELECT * FROM compute_caps WHERE workspace_id = $1 ORDER BY scope_kind, scope_id', [ctx.workspaceId])).rows.map((c) => ({
    scope: c.scope_kind, scopeId: c.scope_id, maxMachines: c.max_machines, maxSize: c.max_size,
    monthlyCredits: c.monthly_credit_cap_micro != null ? credits(c.monthly_credit_cap_micro) : null, updatedAt: c.updated_at,
  }));
}

/** budget.set — a PERSON who is a workspace admin sets a cap. `null` removes a limit; all three null removes the cap. */
export async function setCap(db, actor, { workspace, scope = 'workspace', scopeId, maxMachines = null, maxSize = null, monthlyCredits = null } = {}) {
  const ctx = await workspaceFor(db, actor, workspace, 'admin');
  if (!['workspace', 'division', 'agent'].includes(scope)) throw new ComputeError('scope is workspace, division or agent', 'invalid_scope');
  let id = ctx.workspaceId;
  if (scope === 'agent') id = await agentFor(db, { ...ctx, agentId: null }, scopeId);
  if (scope === 'division') {
    const d = (await db.query('SELECT id FROM workforce_divisions WHERE id::text = $1 AND workspace_id = $2', [String(scopeId || ''), ctx.workspaceId])).rows[0];
    if (!d) throw new ComputeError('Division not found in this workspace', 'division_not_found', 404);
    id = String(d.id);
  }
  if (maxMachines != null && !(Number.isInteger(maxMachines) && maxMachines >= 0)) throw new ComputeError('maxMachines is a whole number', 'invalid_cap');
  if (maxSize != null && !(await db.query('SELECT 1 FROM compute_rates WHERE size = $1', [maxSize])).rows[0]) throw new ComputeError(`Unknown size "${maxSize}"`, 'invalid_size');
  if (monthlyCredits != null && !(Number(monthlyCredits) >= 0)) throw new ComputeError('monthlyCredits is a number of credits, 0 or more', 'invalid_cap');
  if (maxMachines == null && maxSize == null && monthlyCredits == null) {
    await db.query('DELETE FROM compute_caps WHERE workspace_id = $1 AND scope_kind = $2 AND scope_id = $3', [ctx.workspaceId, scope, id]);
    return listCaps(db, actor, { workspace: ctx.workspaceId });
  }
  await db.query(`INSERT INTO compute_caps (workspace_id, scope_kind, scope_id, max_machines, max_size, monthly_credit_cap_micro, updated_by)
      VALUES ($1,$2,$3,$4,$5,$6,$7)
      ON CONFLICT (workspace_id, scope_kind, scope_id) DO UPDATE SET max_machines = EXCLUDED.max_machines, max_size = EXCLUDED.max_size,
        monthly_credit_cap_micro = EXCLUDED.monthly_credit_cap_micro, updated_by = EXCLUDED.updated_by, updated_at = now()`,
  [ctx.workspaceId, scope, id, maxMachines, maxSize, monthlyCredits == null ? null : Math.round(Number(monthlyCredits) * MICRO_PER_CREDIT), ctx.userId]);
  return listCaps(db, actor, { workspace: ctx.workspaceId });
}

/** Platform staff (a human admin) set a size's price — the owner's decision, entered as data. `null` unprices it. */
// ─────────────────────────────────────────── commands and files on a running machine
// The machine is the wall between customers (owner, 2026-10-27), so a command runs directly on it; XENO Box is added
// on the machine only when a workload needs it. Who may reach a machine is decided here: an editor of its workspace,
// and an agent only on a machine that works for it. The machine must be RUNNING, i.e. billed.
const EXEC_MAX_TIMEOUT_MS = 30 * 60_000;
const EXEC_MAX_OUTPUT = 1024 * 1024;     // per stream, for the buffered call
const FILE_MAX_BYTES = 25 * 1024 * 1024; // through the platform; bigger files belong in XENO Storage

async function runningMachineFor(db, actor, machineId, workspace, minRelation = 'editor') {
  const { ctx, m } = await ctxForMachine(db, actor, machineId, minRelation, workspace);
  if (ctx.agentId && m.agent_user_id && String(m.agent_user_id) !== ctx.agentId) throw new ComputeError('That machine works for another agent', 'not_your_machine', 403);
  if (m.state !== 'running') throw new ComputeError('Start the machine first', 'machine_not_running', 409);
  return { ctx, m };
}

/**
 * Who may reach a server on a RUNNING machine through a named port (services/computePorts.js), and as what. By default
 * same gate as a command (an editor, or the agent the machine works for); ports with `allowViewer: true` (e.g. live
 * display stream) also admit workspace viewers with `role: 'viewer'`. A workspace admin is `owner`, an editor (or agent)
 * is `editor`, a viewer is `viewer`. Reaching it counts as use for idle stop, so a machine someone is connected to is
 * never stopped for idleness.
 */
export async function portAccess(db, actor, machineId, { workspace, allowViewer = false } = {}) {
  const { ctx, m } = await runningMachineFor(db, actor, machineId, workspace, allowViewer ? 'viewer' : 'editor');
  const has = async (relation) => (await check(db, { object: `workspace:${ctx.workspaceId}`, relation, subject: `user:${ctx.userId}` })).allowed;
  const role = !ctx.agentId && await has('admin')
    ? 'owner'
    : !allowViewer || await has('editor')
      ? 'editor'
      : 'viewer';
  await touch(db, m.id);
  return { ctx, m, role };
}

/**
 * A person's (or agent's) role on a machine, for things shared through it that are not a live connection to it, e.g.
 * a XENO Multiplayer ticket for its Spawn canvas (services/liveTickets.js). Any workspace member may hold one; the
 * machine need not be running. Workspace admin = owner, editor = editor, viewer = viewer; an agent never above editor.
 */
export async function machineRole(db, actor, machineId, { workspace } = {}) {
  const { ctx, m } = await ctxForMachine(db, actor, machineId, 'viewer', workspace);
  if (ctx.agentId && m.agent_user_id && String(m.agent_user_id) !== ctx.agentId) throw new ComputeError('That machine works for another agent', 'not_your_machine', 403);
  const has = async (relation) => (await check(db, { object: `workspace:${ctx.workspaceId}`, relation, subject: `user:${ctx.userId}` })).allowed;
  const role = !ctx.agentId && await has('admin') ? 'owner' : await has('editor') ? 'editor' : 'viewer';
  return { ctx, m, role };
}

/** Record on the machine's timeline that someone connected to one of its named ports. */
export async function recordPortOpened(db, machineId, ctx, port) {
  await event(db, machineId, 'port_opened', ctx.userId, { port, agent: ctx.agentId || null });
}

export function execRequest({ argv, cwd, stdin, env, timeoutMs } = {}) {
  if (!Array.isArray(argv) || !argv.length || argv.some((a) => typeof a !== 'string')) throw new ComputeError('argv must be a non-empty list of strings (a program and its arguments, not a shell line)', 'invalid_argv');
  const t = Number(timeoutMs ?? 60_000);
  if (!(t > 0 && t <= EXEC_MAX_TIMEOUT_MS)) throw new ComputeError(`timeoutMs must be 1..${EXEC_MAX_TIMEOUT_MS}`, 'invalid_timeout');
  if (env != null && (typeof env !== 'object' || Object.values(env).some((v) => typeof v !== 'string'))) throw new ComputeError('env must map names to strings', 'invalid_env');
  return { argv, cwd: cwd ? String(cwd) : undefined, env: env || undefined, timeoutMs: t,
    stdin: stdin == null ? undefined : Buffer.from(String(stdin), 'utf8').toString('base64') };
}

/** Run a command and return the machine's NDJSON stream (for the streaming route). */
export async function execMachineStream(db, actor, machineId, input = {}) {
  const req = execRequest(input);
  const { m } = await runningMachineFor(db, actor, machineId, input.workspace);
  await touch(db, m.id, Date.now() + req.timeoutMs); // busy until the command's deadline at the latest
  try {
    const backend = await resolveWorkspaceComputeBackend(db, m.workspace_id);
    return await backend.exec({ id: m.id, ref: m.backend_ref }, req);
  }
  catch (e) { throw new ComputeError(e.message, e.code === 'compute_unavailable' ? 'compute_unavailable' : (e.code || 'exec_failed'), e.statusCode || 502); }
}

/** Run a command to completion: exit code plus stdout/stderr as text (each capped at 1 MB). */
export async function execMachine(db, actor, machineId, input = {}) {
  return readExec(await execMachineStream(db, actor, machineId, input));
}

/** Read a machine's NDJSON command stream to its end. */
async function readExec(res) {
  const out = { stdout: [], stderr: [] }; const size = { stdout: 0, stderr: 0 };
  let truncated = false; let done = null; let rest = '';
  const take = (line) => {
    if (!line.trim()) return;
    const o = JSON.parse(line);
    if (o.done) { done = o; return; }
    const b = Buffer.from(o.data, 'base64');
    if (size[o.stream] + b.length > EXEC_MAX_OUTPUT) { truncated = true; return; }
    out[o.stream].push(b); size[o.stream] += b.length;
  };
  for await (const chunk of res.body) {
    rest += Buffer.from(chunk).toString('utf8');
    const lines = rest.split('\n'); rest = lines.pop();
    lines.forEach(take);
  }
  take(rest);
  if (!done) throw new ComputeError('The machine stopped answering before the command finished', 'exec_interrupted', 502);
  // Decode once at the end: a UTF-8 character can be split across two chunks.
  return { exitCode: done.exitCode, signal: done.signal || null, timedOut: !!done.timedOut, truncated,
    stdout: Buffer.concat(out.stdout).toString('utf8'), stderr: Buffer.concat(out.stderr).toString('utf8'),
    ...(done.error ? { error: done.error } : {}) };
}

export async function readMachineFile(db, actor, machineId, { path, workspace } = {}) {
  if (!path || typeof path !== 'string') throw new ComputeError('path is required', 'invalid_path');
  const { m } = await runningMachineFor(db, actor, machineId, workspace);
  await touch(db, m.id);
  const backend = await resolveWorkspaceComputeBackend(db, m.workspace_id);
  const buf = await backend.readFile({ id: m.id, ref: m.backend_ref }, path).catch((e) => { throw new ComputeError(e.message, e.code || 'read_failed', e.statusCode || 502); });
  if (buf.length > FILE_MAX_BYTES) throw new ComputeError('File too large to read through XENO; move it with XENO Storage', 'too_large', 413);
  return buf;
}

export async function writeMachineFile(db, actor, machineId, { path, content, workspace } = {}) {
  if (!path || typeof path !== 'string') throw new ComputeError('path is required', 'invalid_path');
  const buf = Buffer.isBuffer(content) ? content : Buffer.from(String(content ?? ''), 'utf8');
  if (buf.length > FILE_MAX_BYTES) throw new ComputeError('File too large to write through XENO; move it with XENO Storage', 'too_large', 413);
  const { m } = await runningMachineFor(db, actor, machineId, workspace);
  await touch(db, m.id);
  const backend = await resolveWorkspaceComputeBackend(db, m.workspace_id);
  const r = await backend.writeFile({ id: m.id, ref: m.backend_ref }, path, buf).catch((e) => { throw new ComputeError(e.message, e.code || 'write_failed', e.statusCode || 502); });
  return { path: r.path || path, bytes: buf.length };
}

// ─────────────────────────────────────────── the XENO Agent on a machine
// One task, run to completion by the CLI baked into the machine image (`xeno run`). Two ways to run, chosen per task
// (owner, 2026-10-27: "full scale with full access mode and permission based listed commands"):
//   listed (default) — the agent may read and edit files and run only the listed commands (patterns like `python3 *`);
//                      the CLI refuses anything else, and a listed command chained to another (; && | $( …) too.
//                      Needs CLI >= 0.5.145 in the machine image (image 0.5.0).
//   full             — no permission checks at all. The machine is the person's own and nothing else lives on it; every
//                      use is on the machine's timeline.
// The model key is minted for THIS task (a session key on the person's credits, attributed to the agent when an agent
// asked), handed to the one process through its environment, and revoked when the task ends, whatever happens.
export const AGENT_ACCESS = ['listed', 'full'];
const AGENT_PROMPT_MAX = 20_000;
const AGENT_STATE_DIR = '/home/xeno/.xeno-agent';

async function inTx(db, fn) {
  const client = typeof db.connect === 'function' ? await db.connect() : db;
  try { await client.query('BEGIN'); const out = await fn(client); await client.query('COMMIT'); return out; }
  catch (e) { await client.query('ROLLBACK').catch(() => {}); throw e; }
  finally { if (client !== db) client.release(); }
}

/** What a listed-access task may run when the caller names nothing: common build and inspection tools. */
export const DEFAULT_AGENT_COMMANDS = ['python3 *', 'pip install *', 'node *', 'npm *', 'npx *', 'git *', 'ls *', 'cat *', 'mkdir *', 'pytest *'];
const LISTED_TOOLS = ['Read', 'Write', 'Edit', 'LS', 'Glob', 'Grep'];

/** Check the commands a listed task may run: patterns, not shell; never "everything" (that is full access). */
export function readAgentCommands(commands) {
  if (commands == null) return DEFAULT_AGENT_COMMANDS;
  if (!Array.isArray(commands) || commands.length > 50) throw new ComputeError('commands must be a list of at most 50 patterns', 'invalid_commands');
  return commands.map((c) => {
    const p = String(c ?? '').trim();
    if (!p || p.length > 200 || /[()\n\r,`$;&|<>]/.test(p)) throw new ComputeError(`"${p.slice(0, 40)}" is not a command pattern (no shell symbols, commas or brackets)`, 'invalid_commands');
    if (/^[*\s]+$/.test(p)) throw new ComputeError('Allowing every command is full access; choose access "full" instead', 'invalid_commands');
    return p;
  });
}

/**
 * The CLI's argv for one task. The prompt is read from a file the platform writes for the task and removes after,
 * never put on the command line.
 */
export function agentTaskArgv({ access = 'listed', model, promptFile, commands } = {}) {
  if (!AGENT_ACCESS.includes(access)) throw new ComputeError('access must be "listed" or "full"', 'invalid_access');
  if (model != null && !/^[A-Za-z0-9._:/-]{1,100}$/.test(String(model))) throw new ComputeError('Unknown model name', 'invalid_model');
  return ['xeno', 'run', '--json', ...(model ? ['--model', String(model)] : []),
    ...(access === 'full' ? ['--bypass-permissions']
      : ['--permission-mode', 'acceptEdits', '--allowed-tools', [...LISTED_TOOLS, ...readAgentCommands(commands).map((c) => `Bash(command:${c})`)].join(',')]),
    '--prompt-file', String(promptFile)];
}

export async function runAgentTask(db, actor, machineId, { prompt, access = 'listed', model, folder, commands, timeoutMinutes = 15, maxCredits, workspace } = {}) {
  const text = String(prompt ?? '').trim();
  if (!text) throw new ComputeError('Say what the agent should do', 'invalid_prompt');
  if (text.length > AGENT_PROMPT_MAX) throw new ComputeError(`The task is too long (at most ${AGENT_PROMPT_MAX} characters)`, 'invalid_prompt');
  const minutes = Number(timeoutMinutes);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 30) throw new ComputeError('timeoutMinutes must be 1..30', 'invalid_timeout');
  const dir = folder == null || folder === '' ? 'work' : String(folder);
  if (!/^[A-Za-z0-9._/-]{1,200}$/.test(dir) || dir.split('/').includes('..') || dir.startsWith('/')) throw new ComputeError('folder must be a path inside the home folder', 'invalid_folder');
  const cap = maxCredits == null ? undefined : Math.round(Number(maxCredits) * MICRO_PER_CREDIT);
  if (cap !== undefined && !(cap > 0)) throw new ComputeError('maxCredits must be more than 0', 'invalid_cap');
  const promptFile = `${AGENT_STATE_DIR}/tasks/${crypto.randomBytes(8).toString('hex')}.txt`;
  const argv = agentTaskArgv({ access, model, promptFile, commands });
  const { ctx, m } = await runningMachineFor(db, actor, machineId, workspace);

  const person = (await db.query('SELECT id, email FROM users WHERE id = $1', [ctx.userId])).rows[0];
  const agent = ctx.agentId ? (await db.query('SELECT public_id FROM agent_identities WHERE user_id = $1', [ctx.agentId])).rows[0] : null;
  const key = await inTx(db, async (c) => {
    const out = await createSessionKey(c, person, { ttlMinutes: Math.max(5, minutes + 5), label: `XENO Compute ${m.id}`, clientId: 'xeno-compute',
      agent: agent ? { id: agent.public_id, userId: ctx.agentId } : null, maxSpendMicro: cap });
    await recordSecurityEventTransactional(c, EVENTS.SESSION_KEY_ISSUED, { userId: ctx.userId, metadata: { ...out.audit, machineId: m.id } });
    return out.key;
  });
  const startedAt = Date.now();
  let res;
  try {
    await execMachine(db, actor, machineId, { argv: ['mkdir', '-p', dir], timeoutMs: 10_000, workspace });
    await writeMachineFile(db, actor, machineId, { path: promptFile, content: text, workspace });
    res = await execMachine(db, actor, machineId, { argv, cwd: dir, timeoutMs: minutes * 60_000, workspace,
      env: { XENO_API_KEY: key.token, XENO_AGENT_HOME: AGENT_STATE_DIR, ...(access === 'full' ? { XENO_ALLOW_UNSAFE_BYPASS: '1' } : {}) } });
  } finally {
    await execMachine(db, actor, machineId, { argv: ['rm', '-f', promptFile], timeoutMs: 10_000, workspace }).catch(() => {});
    await inTx(db, async (c) => {
      await revokeSessionKey(c, person, key.id).catch((e) => { if (e.code !== 'NOT_FOUND') throw e; });
      await recordSecurityEventTransactional(c, EVENTS.SESSION_KEY_REVOKED, { userId: ctx.userId, metadata: { keyId: key.id, machineId: m.id } });
    });
  }
  let out = null;
  for (const line of res.stdout.trim().split('\n').reverse()) { try { out = JSON.parse(line); break; } catch { /* not the result line */ } }
  const status = res.timedOut ? 'timed_out' : out?.status || (res.exitCode === 0 ? 'ok' : 'error');
  const result = {
    status, access, folder: dir, exitCode: res.exitCode, timedOut: res.timedOut, seconds: Math.round((Date.now() - startedAt) / 1000),
    answer: out?.answer ?? null, error: out?.error ?? (out ? null : (res.stderr || res.stdout).slice(-2000) || null),
    tokens: out?.token_usage?.total ?? null, tools: out?.tool_summary || null, sessionId: out?.session_id || null,
  };
  // the timeline says THAT a task ran and how; the task text and the answer stay with the caller
  await event(db, m.id, 'agent_task', ctx.userId, { access, status, folder: dir, tokens: result.tokens, seconds: result.seconds,
    agent: agent ? agent.public_id : null, permissionDenied: out?.tool_summary?.permission_denied ?? null });
  return result;
}

export async function setRate(db, actor, { size, creditsPerHour }) {
  if (!actor || actor.kind === 'agent' || actor.kind === 'service' || actor.role !== 'admin') throw new ComputeError('Only XENO staff set prices', 'staff_only', 403);
  const existing = (await db.query('SELECT * FROM compute_rates WHERE size = $1', [String(size || '')])).rows[0];
  if (!existing) throw new ComputeError(`Unknown size "${size}"`, 'invalid_size');
  if (existing.billing_mode === 'byo_free') throw new ComputeError('BYO sizes are always 0 credits/hour and cannot be metered', 'invalid_rate');
  const micro = creditsPerHour == null ? null : Math.round(Number(creditsPerHour) * MICRO_PER_CREDIT);
  if (micro != null && !(micro > 0)) throw new ComputeError('creditsPerHour must be more than 0', 'invalid_rate');
  const r = (await db.query('UPDATE compute_rates SET rate_micro_per_hour = $2, updated_by = $3, updated_at = now() WHERE size = $1 RETURNING *', [existing.size, micro, actor.id])).rows[0];
  return shapeSize(r);
}

// ─────────────────────────────────────────── mid-session CPU → GPU / BYO escalation
/**
 * Promote a running machine onto a GPU or BYO target: verifies caps and billing BEFORE touching the source,
 * calls xeno-compute /v1/machines/:id/escalate, rolls back the target (and its credit hold) keeping the source
 * running on any fault, and stops + settles the source once the target is verified healthy.
 */
export async function escalateMachine(db, actor, machineId, { workspace, targetSize, targetNodeId, os, name, idempotencyKey, preserveRunningSource = false } = {}) {
  const { ctx, m } = await ctxForMachine(db, actor, machineId, 'editor', workspace);
  if (ctx.agentId && m.agent_user_id && String(m.agent_user_id) !== ctx.agentId) throw new ComputeError('That machine works for another agent', 'not_your_machine', 403);

  // Idempotent retry works even after the source has already been stopped by the first escalation call.
  if (idempotencyKey) {
    const prior = (await db.query(
      "SELECT * FROM compute_machines WHERE workspace_id = $1 AND idempotency_key = $2 AND escalated_from = $3 AND state <> 'deleted'",
      [m.workspace_id, String(idempotencyKey), m.id],
    )).rows[0];
    if (prior) {
      return { source: await shapeMachine(db, m), target: await shapeMachine(db, prior), homeBytes: prior.home_bytes == null ? null : Number(prior.home_bytes), escalatedAt: prior.created_at };
    }
  }

  if (m.state !== 'running') throw new ComputeError('Only a running machine can be escalated', 'source_not_running', 409);

  const tr = (await db.query('SELECT * FROM compute_rates WHERE size = $1', [String(targetSize || '')])).rows[0];
  if (!tr) throw new ComputeError(`Unknown target size "${targetSize}"`, 'invalid_size');
  if (tr.rate_micro_per_hour == null) throw new ComputeError(`XENO Compute has no price for the ${tr.size} size yet, so it cannot run`, 'no_price', 409);

  const cleanOs = os == null || os === '' ? (m.os || null) : String(os);
  if (cleanOs && !OS_KINDS.includes(cleanOs)) throw new ComputeError('os must be "linux" or "windows"', 'invalid_os');
  let cleanNodeId = null;
  if (tr.billing_mode === 'byo_free') {
    cleanNodeId = (await requireActiveNode(db, m.workspace_id, targetNodeId)).id;
  } else if (targetNodeId != null && targetNodeId !== '') {
    throw new ComputeError('targetNodeId is only valid when targetSize is "byo"', 'node_not_allowed');
  }

  const isByoFree = tr.billing_mode === 'byo_free';
  const firstHour = isByoFree ? 0 : costMicro(tr.rate_micro_per_hour, SEGMENT_SECONDS);
  await assertCaps(db, { workspaceId: m.workspace_id, agentUserId: m.agent_user_id, size: tr.size, sizeRank: tr.rank, newMachine: true, addMicro: isByoFree ? null : firstHour });

  const payer = await resolveBillingAccountId(db, ctx.userId, String(m.workspace_id));
  if (!isByoFree && payer.kind === 'user') await ensureQuota(db, ctx.userId, (await getEffectivePlan(db, ctx.userId)).plan);

  const targetId = newMachineId();
  const targetName = String(name ?? `${m.name} (${tr.size})`).trim().slice(0, 80) || 'Machine';
  const idem = idempotencyKey ? String(idempotencyKey).slice(0, 100) : `${m.id}:${targetId}`;
  await db.query(`INSERT INTO compute_machines
      (id, workspace_id, created_by_user_id, agent_user_id, name, size, purpose, image, idempotency_key, idle_stop_minutes, node_id, os, escalated_from)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
  [targetId, m.workspace_id, ctx.userId, m.agent_user_id, targetName, tr.size, m.purpose, m.image, idempotencyKey ? String(idempotencyKey).slice(0, 100) : null, m.idle_stop_minutes, cleanNodeId, cleanOs, m.id]);

  const targetSession = (await db.query(`INSERT INTO compute_sessions (machine_id, payer_id, started_by_user_id, rate_micro_per_hour)
      VALUES ($1,$2,$3,$4) RETURNING *`, [targetId, payer.id, ctx.userId, isByoFree ? 0 : tr.rate_micro_per_hour])).rows[0];
  let holdId = null;
  if (!isByoFree) {
    try {
      holdId = await holdSegment(db, payer.id, targetSession, targetId);
    } catch (e) {
      await db.query('DELETE FROM compute_sessions WHERE id = $1', [targetSession.id]);
      await db.query("UPDATE compute_machines SET state = 'failed', failure = $2 WHERE id = $1", [targetId, String(e.message).slice(0, 300)]);
      throw e;
    }
    await db.query('UPDATE compute_sessions SET hold_id = $2, segment_started_at = now() WHERE id = $1', [targetSession.id, holdId]);
  }

  let out;
  try {
    out = await computeBackend().escalate({ id: m.id, ref: m.backend_ref }, {
      targetMachineId: targetId,
      targetSize: tr.size,
      ...(cleanNodeId ? { targetNodeId: cleanNodeId } : {}),
      ...(cleanOs ? { os: cleanOs } : {}),
      idempotencyKey: idem,
      preserveRunningSource: !!preserveRunningSource,
    });
  } catch (e) {
    if (holdId) await voidHoldV2(db, payer.id, holdId).catch(() => {});
    await db.query('DELETE FROM compute_sessions WHERE id = $1', [targetSession.id]);
    await db.query("UPDATE compute_machines SET state = 'failed', failure = $2 WHERE id = $1", [targetId, String(e.message).slice(0, 300)]);
    await event(db, targetId, 'failed', ctx.userId, { stage: 'escalate', fromMachineId: m.id, code: e.code || null, reason: String(e.message).slice(0, 300) });
    throw new ComputeError(e.message, e.code || 'escalate_failed', e.statusCode || (e.code === 'compute_unavailable' ? 503 : 502));
  }

  const homeBytes = Number.isFinite(Number(out?.homeBytes)) ? Number(out.homeBytes) : m.home_bytes;
  const runningTarget = (await db.query(
    `UPDATE compute_machines SET state = 'running', backend_ref = $2, unfunded_since = NULL, last_active_at = now(),
        home_bytes = $3, home_saved_at = CASE WHEN $3::bigint IS NULL THEN home_saved_at ELSE now() END
      WHERE id = $1 RETURNING *`,
    [targetId, out?.targetRef || targetId, homeBytes],
  )).rows[0];
  await event(db, targetId, 'created', ctx.userId, { size: tr.size, escalatedFrom: m.id, ...(cleanNodeId ? { nodeId: cleanNodeId } : {}) });
  await event(db, targetId, 'started', ctx.userId, { payer: payer.kind, billingMode: tr.billing_mode || 'metered', creditsPerHour: isByoFree ? 0 : credits(tr.rate_micro_per_hour), restoredBytes: homeBytes ?? null });
  await event(db, targetId, 'escalated', ctx.userId, { fromMachineId: m.id, targetSize: tr.size, targetNodeId: cleanNodeId });

  let updatedSource = m;
  if (!preserveRunningSource) {
    const srcSession = (await db.query('SELECT * FROM compute_sessions WHERE machine_id = $1 AND ended_at IS NULL FOR UPDATE', [m.id])).rows[0];
    let charged = 0;
    if (srcSession) {
      charged = await settleSegment(db, srcSession, m);
      await db.query('UPDATE compute_sessions SET ended_at = now() WHERE id = $1', [srcSession.id]);
    }
    updatedSource = (await db.query(
      `UPDATE compute_machines SET state = 'stopped', unfunded_since = NULL,
          home_bytes = COALESCE($2, home_bytes), home_saved_at = CASE WHEN $2::bigint IS NULL THEN home_saved_at ELSE now() END
        WHERE id = $1 RETURNING *`,
      [m.id, homeBytes],
    )).rows[0];
    await event(db, m.id, 'escalated', ctx.userId, { targetMachineId: targetId, targetSize: tr.size, targetNodeId: cleanNodeId });
    await event(db, m.id, 'stopped', ctx.userId, { reason: 'escalated', targetMachineId: targetId, charged: credits(charged), savedBytes: homeBytes ?? null });
  } else {
    await event(db, m.id, 'escalated', ctx.userId, { targetMachineId: targetId, targetSize: tr.size, targetNodeId: cleanNodeId, preserveRunningSource: true });
  }

  return {
    source: await shapeMachine(db, updatedSource),
    target: await shapeMachine(db, runningTarget),
    homeBytes: homeBytes == null ? null : Number(homeBytes),
    escalatedAt: out?.escalatedAt || new Date().toISOString(),
  };
}

// ─────────────────────────────────────────── workspace BYO GPU nodes (private; strictly separate from RES-03 contributedCompute)
function validateEd25519PublicJwk(jwk) {
  if (!jwk || typeof jwk !== 'object' || Array.isArray(jwk)) throw new ComputeError('publicKeyJwk must be an Ed25519 public JWK object', 'invalid_key');
  if ('d' in jwk && jwk.d != null) throw new ComputeError('Never send a private key (JWK contains "d")', 'private_key_not_allowed');
  if (jwk.kty !== 'OKP' || jwk.crv !== 'Ed25519' || typeof jwk.x !== 'string' || !/^[A-Za-z0-9_-]{40,50}$/.test(jwk.x)) {
    throw new ComputeError('publicKeyJwk must have kty="OKP", crv="Ed25519", and a base64url x coordinate', 'invalid_key');
  }
  return { kty: 'OKP', crv: 'Ed25519', x: jwk.x };
}

function shapeNode(row, live = null) {
  return {
    nodeId: row.id,
    workspaceId: String(row.workspace_id),
    enrolledByUserId: String(row.enrolled_by_user_id),
    label: row.label,
    publicKeyJwk: row.public_key_jwk,
    capabilities: live?.capabilities ?? row.capabilities ?? {},
    state: row.revoked_at ? 'revoked' : (live?.state || 'enrolled'),
    lastSeenAt: live?.lastSeenAt || null,
    activeMachineId: live?.activeMachineId || null,
    revokedAt: row.revoked_at || null,
    createdAt: row.created_at,
  };
}

export async function enrollNode(db, actor, { workspace, nodeId, label, publicKeyJwk, capabilities = {} } = {}) {
  const ctx = await workspaceFor(db, actor, workspace, 'editor');
  if (ctx.agentId) throw new ComputeError('Only a person can enroll a BYO node', 'human_only', 403);
  const id = nodeId ? String(nodeId) : newNodeId();
  if (!NODE_ID.test(id)) throw new ComputeError('nodeId must be nd_<32 hex>', 'invalid_node_id');
  const cleanLabel = String(label ?? '').trim().slice(0, 80) || 'BYO Node';
  const pub = validateEd25519PublicJwk(publicKeyJwk);
  const caps = capabilities && typeof capabilities === 'object' && !Array.isArray(capabilities) ? capabilities : {};

  let backendOut;
  try {
    backendOut = await computeBackend().enrollNode({ nodeId: id, workspaceId: ctx.workspaceId, label: cleanLabel, publicKeyJwk: pub, capabilities: caps });
  } catch (e) {
    throw new ComputeError(e.message, e.code || 'enroll_failed', e.statusCode || (e.code === 'compute_unavailable' ? 503 : 502));
  }

  let row;
  try {
    row = (await db.query(
      `INSERT INTO compute_nodes (id, workspace_id, enrolled_by_user_id, label, public_key_jwk, capabilities)
       VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb) RETURNING *`,
      [id, ctx.workspaceId, ctx.userId, cleanLabel, JSON.stringify(pub), JSON.stringify(caps)],
    )).rows[0];
  } catch (e) {
    if (e.code === '23505') throw new ComputeError('That node id is already enrolled', 'node_exists', 409);
    throw e;
  }
  return { ...shapeNode(row, backendOut), connectUrl: backendOut?.connectUrl || null };
}

export async function listNodes(db, actor, { workspace, includeRevoked = false } = {}) {
  const ctx = await workspaceFor(db, actor, workspace, 'viewer');
  const rows = (await db.query(
    `SELECT * FROM compute_nodes WHERE workspace_id = $1 ${includeRevoked ? '' : 'AND revoked_at IS NULL'} ORDER BY created_at DESC LIMIT 200`,
    [ctx.workspaceId],
  )).rows;
  let liveById = new Map();
  try {
    const live = await computeBackend().listNodes(ctx.workspaceId);
    for (const n of (live?.nodes || [])) if (n?.nodeId) liveById.set(n.nodeId, n);
  } catch { /* backend offline: return DB records without failing reads */ }
  return rows.map((r) => shapeNode(r, liveById.get(r.id) || null));
}

async function ctxForNode(db, actor, nodeId, need, workspace) {
  const id = String(nodeId || '');
  if (!NODE_ID.test(id)) throw new ComputeError('nodeId must be nd_<32 hex>', 'invalid_node_id');
  if (!workspace) {
    const r = (await db.query('SELECT workspace_id FROM compute_nodes WHERE id = $1', [id])).rows[0];
    if (r) workspace = String(r.workspace_id);
  }
  if (!workspace) throw new ComputeError('Node not found', 'node_not_found', 404);
  const ctx = await workspaceFor(db, actor, workspace, need);
  const row = (await db.query('SELECT * FROM compute_nodes WHERE id = $1 AND workspace_id = $2', [id, ctx.workspaceId])).rows[0];
  if (!row) throw new ComputeError('Node not found', 'node_not_found', 404);
  return { ctx, row };
}

export async function getNode(db, actor, nodeId, { workspace } = {}) {
  const { row } = await ctxForNode(db, actor, nodeId, 'viewer', workspace);
  let live = null;
  try { live = await computeBackend().getNode(row.id); } catch { /* best effort */ }
  return shapeNode(row, live);
}

export async function revokeNode(db, actor, nodeId, { workspace } = {}) {
  const { ctx, row } = await ctxForNode(db, actor, nodeId, 'editor', workspace);
  if (ctx.agentId) throw new ComputeError('Only a person can revoke a BYO node', 'human_only', 403);
  if (row.revoked_at) return shapeNode(row);
  try {
    await computeBackend().revokeNode(row.id);
  } catch (e) {
    if (e.code !== 'node_not_found') {
      throw new ComputeError(e.message, e.code || 'revoke_failed', e.statusCode || (e.code === 'compute_unavailable' ? 503 : 502));
    }
  }
  const updated = (await db.query('UPDATE compute_nodes SET revoked_at = now() WHERE id = $1 RETURNING *', [row.id])).rows[0];
  await db.query("UPDATE compute_pool_listings SET pool_mode = 'private', updated_at = now() WHERE node_id = $1", [row.id]).catch(() => {});
  return shapeNode(updated);
}

// ─────────────────────────────────────────── GPU Rental Marketplace Pool (RES-03 qualified strong-isolation hosts)
export const POOL_MODES = ['private', 'listed', 'draining', 'paused'];
export const DEFAULT_PLATFORM_FEE_BPS = Number(process.env.XENO_COMPUTE_POOL_FEE_BPS || 1500);
export const MIN_POOL_CREDITS_PER_HOUR = Number(process.env.XENO_COMPUTE_POOL_MIN_CREDITS_HR || 1);
export const MAX_POOL_CREDITS_PER_HOUR = Number(process.env.XENO_COMPUTE_POOL_MAX_CREDITS_HR || 5000);
const REPORT_HASH_RE = /^[0-9a-f]{64}$/i;

function summarizeHardware(capabilities = {}) {
  const rawGpus = Array.isArray(capabilities?.gpus) ? capabilities.gpus : [];
  const gpus = rawGpus.map((g) => ({
    name: String(g?.name || g?.model || 'GPU').slice(0, 100),
    vramGb: Number.isFinite(Number(g?.vramGb ?? g?.memoryGb))
      ? Number(g?.vramGb ?? g?.memoryGb)
      : (Number.isFinite(Number(g?.vramMb ?? g?.memoryTotalMb)) ? Math.round(Number(g?.vramMb ?? g?.memoryTotalMb) / 1024) : null),
  }));
  const totalVramGb = gpus.reduce((sum, g) => sum + (Number.isFinite(g.vramGb) ? g.vramGb : 0), 0);
  const nvencCodecs = Array.isArray(capabilities?.nvencCodecs) ? capabilities.nvencCodecs.map((c) => String(c).slice(0, 32)) : [];
  const captureModes = Array.isArray(capabilities?.captureModes) ? capabilities.captureModes.map((c) => String(c).slice(0, 32)) : [];
  const iso = capabilities?.isolation || {};
  const isolationClass = iso.isolationClass === 'strong' ? 'strong' : (iso.isolationClass === 'weak' ? 'weak' : 'none');
  const reportHash = typeof iso.reportHash === 'string' && REPORT_HASH_RE.test(iso.reportHash) ? iso.reportHash.toLowerCase() : null;
  const strongIsolation = isolationClass === 'strong' && iso.kvm === true && iso.iommu === true && iso.vfio === true && Boolean(reportHash);
  const rentalPoolEligible = strongIsolation && gpus.length > 0;
  const reasons = Array.isArray(iso.reasons) ? iso.reasons.map((r) => String(r).slice(0, 200)) : [];
  if (strongIsolation && gpus.length === 0 && !reasons.some((r) => /gpu|nvidia/i.test(r))) {
    reasons.push('No GPU detected (install NVIDIA driver / nvidia-smi inside the VM before listing)');
  }
  return {
    os: capabilities?.os ? String(capabilities.os).slice(0, 32) : null,
    gpus,
    totalVramGb,
    nvencCodecs,
    captureModes,
    isolation: {
      method: typeof iso.method === 'string' && iso.method.trim() ? iso.method.trim().slice(0, 80) : 'xeno-compute-node-probe-v1',
      kvm: Boolean(iso.kvm),
      iommu: Boolean(iso.iommu),
      vfio: Boolean(iso.vfio),
      isolationClass,
      rentalPoolEligible,
      reportHash,
      reasons,
    },
  };
}

/** Public (authenticated) browse of online, qualified, listed community GPUs — never leaks host PII or private paths. */
export async function listPoolListings(db, actor, { gpu, minVramGb, maxCreditsPerHour, region } = {}) {
  await personOf(db, actor);
  const rows = (await db.query(
    `SELECT l.id, l.node_id, l.pool_mode, l.rate_micro_per_hour, l.platform_fee_bps,
            l.max_session_hours, l.region, l.total_rental_seconds, l.created_at, l.updated_at,
            n.label AS node_label, n.capabilities AS node_capabilities,
            w.trust AS worker_trust, w.isolation_class AS worker_isolation_class
       FROM compute_pool_listings l
       JOIN compute_nodes n ON n.id = l.node_id
       JOIN compute_workers w ON w.id = l.worker_id
      WHERE l.pool_mode = 'listed'
        AND n.revoked_at IS NULL
        AND w.trust = 'qualified'
        AND w.isolation_class = 'strong'
        AND w.egress_policy IN ('none', 'restricted')
        AND w.device_access = 'none'
      ORDER BY l.rate_micro_per_hour ASC, l.total_rental_seconds DESC
      LIMIT 200`,
  )).rows;

  const livePairs = await Promise.all(rows.map(async (r) => {
    try {
      const live = await computeBackend().getNode(r.node_id);
      return [r.node_id, live];
    } catch {
      return [r.node_id, null];
    }
  }));
  const liveByNode = new Map(livePairs);

  const gpuNeedle = gpu ? String(gpu).trim().toLowerCase() : '';
  const minVram = minVramGb != null && minVramGb !== '' ? Number(minVramGb) : null;
  const maxRate = maxCreditsPerHour != null && maxCreditsPerHour !== '' ? Number(maxCreditsPerHour) : null;
  const regionNeedle = region ? String(region).trim().toLowerCase() : '';

  const listings = [];
  for (const r of rows) {
    const live = liveByNode.get(r.node_id);
    // Only show nodes that are online and actually listed at the edge (fail-closed if edge offline/draining/paused).
    if (!live || live.state !== 'online') continue;
    if (live.poolMode && live.poolMode !== 'listed') continue;
    const hw = summarizeHardware(live.capabilities && Object.keys(live.capabilities).length ? live.capabilities : r.node_capabilities);
    const rateCreditsPerHour = credits(r.rate_micro_per_hour);
    if (gpuNeedle && !hw.gpus.some((g) => g.name.toLowerCase().includes(gpuNeedle))) continue;
    if (minVram != null && Number.isFinite(minVram) && hw.totalVramGb < minVram) continue;
    if (maxRate != null && Number.isFinite(maxRate) && rateCreditsPerHour > maxRate) continue;
    if (regionNeedle && !String(r.region || '').toLowerCase().includes(regionNeedle)) continue;

    listings.push({
      listingId: String(r.id),
      label: r.node_label,
      gpus: hw.gpus,
      totalVramGb: hw.totalVramGb,
      nvencCodecs: hw.nvencCodecs,
      captureModes: hw.captureModes,
      region: r.region || null,
      rateCreditsPerHour,
      rateMicroPerHour: Number(r.rate_micro_per_hour),
      maxSessionHours: Number(r.max_session_hours),
      platformFeeBps: Number(r.platform_fee_bps),
      isolationVerified: true,
      isolationClass: 'strong',
      totalRentalHours: Math.round((Number(r.total_rental_seconds || 0) / 3600) * 100) / 100,
      online: true,
      busy: Boolean(live.activeMachineId),
      available: !live.activeMachineId,
    });
  }
  return listings;
}

/** Host's enrolled nodes + listing state, qualification status, anonymized active renter indicator, and aggregate earnings. */
export async function getMyPoolListings(db, actor, { workspace } = {}) {
  const who = await personOf(db, actor);
  let rows;
  if (workspace) {
    const ctx = await workspaceFor(db, actor, workspace, 'viewer');
    rows = (await db.query(
      `SELECT n.*, l.id AS listing_id, l.worker_id, l.pool_mode, l.rate_micro_per_hour, l.platform_fee_bps,
              l.max_session_hours, l.schedule_json, l.payout_mode, l.region, l.total_rental_seconds, l.total_earned_micro,
              l.updated_at AS listing_updated_at,
              w.trust AS worker_trust, w.isolation_class AS worker_isolation_class, w.qualified_at AS worker_qualified_at
         FROM compute_nodes n
         LEFT JOIN compute_pool_listings l ON l.node_id = n.id
         LEFT JOIN compute_workers w ON w.id = l.worker_id
        WHERE n.workspace_id = $1 AND n.revoked_at IS NULL
        ORDER BY n.created_at DESC LIMIT 200`,
      [ctx.workspaceId],
    )).rows;
  } else {
    rows = (await db.query(
      `SELECT n.*, l.id AS listing_id, l.worker_id, l.pool_mode, l.rate_micro_per_hour, l.platform_fee_bps,
              l.max_session_hours, l.schedule_json, l.payout_mode, l.region, l.total_rental_seconds, l.total_earned_micro,
              l.updated_at AS listing_updated_at,
              w.trust AS worker_trust, w.isolation_class AS worker_isolation_class, w.qualified_at AS worker_qualified_at
         FROM compute_nodes n
         LEFT JOIN compute_pool_listings l ON l.node_id = n.id
         LEFT JOIN compute_workers w ON w.id = l.worker_id
        WHERE (n.enrolled_by_user_id = $1 OR l.host_user_id = $1) AND n.revoked_at IS NULL
        ORDER BY n.created_at DESC LIMIT 200`,
      [who.userId],
    )).rows;
  }

  const livePairs = await Promise.all(rows.map(async (r) => {
    try { return [r.id, await computeBackend().getNode(r.id)]; }
    catch { return [r.id, null]; }
  }));
  const liveByNode = new Map(livePairs);

  let listedCount = 0;
  let activeRentals = 0;
  let totalRentalSeconds = 0;
  let totalEarnedMicro = 0;

  const listings = rows.map((r) => {
    const live = liveByNode.get(r.id);
    const caps = live?.capabilities && Object.keys(live.capabilities).length ? live.capabilities : (r.capabilities || {});
    const hw = summarizeHardware(caps);
    const poolMode = r.pool_mode || 'private';
    const activeRental = Boolean(live?.activeRentalWorkspaceId);
    if (poolMode === 'listed') listedCount++;
    if (activeRental) activeRentals++;
    totalRentalSeconds += Number(r.total_rental_seconds || 0);
    totalEarnedMicro += Number(r.total_earned_micro || 0);
    return {
      listingId: r.listing_id ? String(r.listing_id) : null,
      nodeId: r.id,
      workspaceId: String(r.workspace_id),
      label: r.label,
      state: live?.state || 'enrolled',
      online: live?.state === 'online',
      lastSeenAt: live?.lastSeenAt || null,
      activeRental,
      busy: Boolean(live?.activeMachineId),
      poolMode,
      rateMicroPerHour: r.rate_micro_per_hour != null ? Number(r.rate_micro_per_hour) : null,
      rateCreditsPerHour: r.rate_micro_per_hour != null ? credits(r.rate_micro_per_hour) : null,
      platformFeeBps: r.platform_fee_bps != null ? Number(r.platform_fee_bps) : DEFAULT_PLATFORM_FEE_BPS,
      maxSessionHours: r.max_session_hours != null ? Number(r.max_session_hours) : 12,
      region: r.region || null,
      schedule: r.schedule_json || {},
      payoutMode: r.payout_mode || 'credits',
      workerId: r.worker_id ? String(r.worker_id) : null,
      workerTrust: r.worker_trust || 'untrusted',
      qualified: r.worker_trust === 'qualified' && r.worker_isolation_class === 'strong',
      qualifiedAt: r.worker_qualified_at || null,
      hardware: hw,
      totalRentalSeconds: Number(r.total_rental_seconds || 0),
      totalRentalHours: Math.round((Number(r.total_rental_seconds || 0) / 3600) * 100) / 100,
      totalEarnedMicro: Number(r.total_earned_micro || 0),
      totalEarnedCredits: credits(r.total_earned_micro || 0),
      updatedAt: r.listing_updated_at || r.created_at,
    };
  });

  return {
    listings,
    summary: {
      totalNodes: listings.length,
      listedCount,
      activeRentals,
      totalRentalSeconds,
      totalRentalHours: Math.round((totalRentalSeconds / 3600) * 100) / 100,
      totalEarnedMicro,
      totalEarnedCredits: credits(totalEarnedMicro),
      platformFeeBps: DEFAULT_PLATFORM_FEE_BPS,
      payoutMode: 'credits',
      stripeConnectAvailable: false,
    },
  };
}

/** Host creates/updates a node's public pool listing: enforces RES-03 strong KVM+VFIO isolation + qualifies worker + syncs edge DO. */
export async function upsertNodePoolListing(db, actor, nodeId, {
  workspace, poolMode, creditsPerHour, rateMicroPerHour, maxSessionHours, region, schedule, payoutMode,
} = {}) {
  const { ctx, row } = await ctxForNode(db, actor, nodeId, 'editor', workspace);
  if (ctx.agentId) throw new ComputeError('Only a person can manage GPU pool listings', 'human_only', 403);
  if (row.revoked_at) throw new ComputeError('A revoked node cannot be configured for the rental pool', 'node_revoked', 409);

  const nextMode = String(poolMode || '');
  if (!POOL_MODES.includes(nextMode)) {
    throw new ComputeError('poolMode must be private, listed, draining, or paused', 'invalid_pool_mode', 400);
  }

  const nextPayout = payoutMode == null || payoutMode === '' ? 'credits' : String(payoutMode);
  if (nextPayout === 'stripe_connect') {
    throw new ComputeError('Cash payouts via Stripe Connect are not enabled yet; XENO Credits payout is active now.', 'payout_mode_not_enabled', 400);
  }
  if (nextPayout !== 'credits') {
    throw new ComputeError('payoutMode must be "credits" or "stripe_connect"', 'invalid_payout_mode', 400);
  }

  const existing = (await db.query('SELECT * FROM compute_pool_listings WHERE node_id = $1', [row.id])).rows[0] || null;

  let nextRateMicro = existing ? Number(existing.rate_micro_per_hour) : null;
  if (rateMicroPerHour !== undefined && rateMicroPerHour !== null) {
    const parsed = Math.trunc(Number(rateMicroPerHour));
    if (!Number.isFinite(parsed) || parsed <= 0) throw new ComputeError('rateMicroPerHour must be a positive integer', 'invalid_rate', 400);
    nextRateMicro = parsed;
  } else if (creditsPerHour !== undefined && creditsPerHour !== null && creditsPerHour !== '') {
    const c = Number(creditsPerHour);
    if (!Number.isFinite(c) || c < MIN_POOL_CREDITS_PER_HOUR || c > MAX_POOL_CREDITS_PER_HOUR) {
      throw new ComputeError(`creditsPerHour must be between ${MIN_POOL_CREDITS_PER_HOUR} and ${MAX_POOL_CREDITS_PER_HOUR}`, 'invalid_rate', 400);
    }
    nextRateMicro = Math.round(c * MICRO_PER_CREDIT);
  }
  if (nextMode === 'listed') {
    if (nextRateMicro == null) {
      throw new ComputeError(`Set an hourly rate between ${MIN_POOL_CREDITS_PER_HOUR} and ${MAX_POOL_CREDITS_PER_HOUR} credits/hr before listing`, 'rate_required', 400);
    }
    const minMicro = Math.round(MIN_POOL_CREDITS_PER_HOUR * MICRO_PER_CREDIT);
    const maxMicro = Math.round(MAX_POOL_CREDITS_PER_HOUR * MICRO_PER_CREDIT);
    if (nextRateMicro < minMicro || nextRateMicro > maxMicro) {
      throw new ComputeError(`Hourly rate must be between ${MIN_POOL_CREDITS_PER_HOUR} and ${MAX_POOL_CREDITS_PER_HOUR} credits/hr`, 'invalid_rate', 400);
    }
  } else if (nextRateMicro == null) {
    // Keep a valid positive placeholder rate on non-listed rows if the host unlists/pauses before ever pricing
    nextRateMicro = Math.round(MIN_POOL_CREDITS_PER_HOUR * MICRO_PER_CREDIT);
  }

  let nextMaxHours = existing ? Number(existing.max_session_hours) : 12;
  if (maxSessionHours !== undefined && maxSessionHours !== null && maxSessionHours !== '') {
    const h = Number(maxSessionHours);
    if (!Number.isInteger(h) || h < 1 || h > 168) throw new ComputeError('maxSessionHours must be an integer between 1 and 168', 'invalid_max_hours', 400);
    nextMaxHours = h;
  }

  const nextRegion = region !== undefined ? (region ? String(region).trim().slice(0, 64) : null) : (existing?.region || null);
  const nextSchedule = schedule !== undefined
    ? (schedule && typeof schedule === 'object' && !Array.isArray(schedule) ? schedule : {})
    : (existing?.schedule_json || {});

  // Read live capabilities from edge if reachable so fresh qualification probes are picked up immediately
  let live = null;
  try { live = await computeBackend().getNode(row.id); } catch { /* fall back to stored capabilities */ }
  const mergedCaps = (live?.capabilities && Object.keys(live.capabilities).length) ? live.capabilities : (row.capabilities || {});
  if (live?.capabilities && Object.keys(live.capabilities).length) {
    await db.query('UPDATE compute_nodes SET capabilities = $2::jsonb WHERE id = $1', [row.id, JSON.stringify(mergedCaps)]).catch(() => {});
  }
  const hw = summarizeHardware(mergedCaps);

  let workerId = existing?.worker_id ? String(existing.worker_id) : null;
  if (nextMode === 'listed') {
    const strongIso = hw.isolation.isolationClass === 'strong'
      && hw.isolation.kvm
      && hw.isolation.iommu
      && hw.isolation.vfio
      && Boolean(hw.isolation.reportHash);
    if (!strongIso) {
      const detail = hw.isolation.reasons.length ? ` (${hw.isolation.reasons.join('; ')})` : '';
      throw new ComputeError(
        `Public rental pool requires verified Linux KVM + IOMMU + VFIO VM isolation (RES-03)${detail}. Keep this node in private workspace mode (0 credits/hr).`,
        'strong_isolation_required',
        403,
      );
    }
    if (!Array.isArray(hw.gpus) || hw.gpus.length === 0) {
      throw new ComputeError(
        'Public rental pool requires at least one detected GPU (nvidia-smi). Install the NVIDIA driver inside your VM and restart the node daemon.',
        'gpu_required',
        403,
      );
    }
    // Ensure a qualified RES-03 compute_workers row exists with the current probe reportHash
    let reuseWorker = false;
    if (workerId) {
      const w = (await db.query('SELECT id, trust, isolation_class, qualification_evidence FROM compute_workers WHERE id = $1', [workerId])).rows[0];
      if (w && w.trust === 'qualified' && w.isolation_class === 'strong' && w.qualification_evidence?.reportHash === hw.isolation.reportHash) {
        reuseWorker = true;
      }
    }
    if (!reuseWorker) {
      const reg = await registerComputeWorker(db, {
        actorUserId: ctx.userId,
        isolation: 'strong',
        egress: 'restricted',
        devices: 'none',
      });
      await qualifyComputeWorker(db, {
        actorUserId: ctx.userId,
        workerId: reg.workerId,
        evidence: { method: hw.isolation.method, reportHash: hw.isolation.reportHash },
      });
      workerId = reg.workerId;
    }
  }

  // Sync to Cloudflare edge DO BEFORE persisting DB state (defense-in-depth: edge also checks strong isolation)
  try {
    await computeBackend().setNodePool(row.id, {
      poolMode: nextMode,
      rateMicroPerHour: nextMode === 'private' ? null : nextRateMicro,
    });
  } catch (e) {
    const status = e.code === 'compute_unavailable' ? 503 : (e.statusCode && [400, 403, 404, 409].includes(e.statusCode) ? e.statusCode : 502);
    throw new ComputeError(e.message, e.code || 'pool_sync_failed', status);
  }

  const saved = (await db.query(
    `INSERT INTO compute_pool_listings
       (node_id, worker_id, host_user_id, host_workspace_id, pool_mode, rate_micro_per_hour, platform_fee_bps, max_session_hours, schedule_json, payout_mode, region)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11)
     ON CONFLICT (node_id) DO UPDATE SET
       worker_id = COALESCE(EXCLUDED.worker_id, compute_pool_listings.worker_id),
       pool_mode = EXCLUDED.pool_mode,
       rate_micro_per_hour = EXCLUDED.rate_micro_per_hour,
       max_session_hours = EXCLUDED.max_session_hours,
       schedule_json = EXCLUDED.schedule_json,
       payout_mode = EXCLUDED.payout_mode,
       region = EXCLUDED.region,
       updated_at = now()
     RETURNING *`,
    [
      row.id, workerId, ctx.userId, row.workspace_id, nextMode, nextRateMicro,
      existing ? Number(existing.platform_fee_bps) : DEFAULT_PLATFORM_FEE_BPS,
      nextMaxHours, JSON.stringify(nextSchedule), nextPayout, nextRegion,
    ],
  )).rows[0];

  return {
    listingId: String(saved.id),
    nodeId: saved.node_id,
    workspaceId: String(saved.host_workspace_id),
    workerId: saved.worker_id ? String(saved.worker_id) : null,
    poolMode: saved.pool_mode,
    rateMicroPerHour: Number(saved.rate_micro_per_hour),
    rateCreditsPerHour: credits(saved.rate_micro_per_hour),
    platformFeeBps: Number(saved.platform_fee_bps),
    maxSessionHours: Number(saved.max_session_hours),
    region: saved.region || null,
    schedule: saved.schedule_json || {},
    payoutMode: saved.payout_mode,
    qualified: Boolean(saved.worker_id),
    hardware: hw,
    updatedAt: saved.updated_at,
  };
}

/** Renter creates & starts an isolated cross-workspace machine on a qualified listed community GPU. */
export async function rentPoolListing(db, actor, listingId, { workspace, name, purpose, image, idleStopMinutes, idempotencyKey } = {}) {
  const idle = idleStopMinutes === undefined ? IDLE_DEFAULT_MINUTES : idleMinutes(idleStopMinutes);
  const ctx = await workspaceFor(db, actor, workspace, 'editor');
  const listing = await requireRentableListing(db, listingId);

  if (String(listing.host_workspace_id) === ctx.workspaceId) {
    throw new ComputeError('This GPU already belongs to your workspace — create a free BYO machine on it at 0 credits/hr.', 'own_workspace_node', 409);
  }

  // Verify live edge availability before touching DB
  let live;
  try { live = await computeBackend().getNode(listing.node_id); }
  catch (e) {
    throw new ComputeError(e.message, e.code === 'compute_unavailable' ? 'compute_unavailable' : 'node_unreachable', e.code === 'compute_unavailable' ? 503 : 502);
  }
  if (!live || live.state !== 'online') throw new ComputeError('This GPU node is currently offline', 'node_offline', 409);
  if (live.activeMachineId) throw new ComputeError('This GPU node is currently busy with another session', 'node_busy', 409);
  if (live.poolMode === 'draining') throw new ComputeError('This GPU node is draining and not accepting new rentals', 'node_draining', 409);
  if (live.poolMode && live.poolMode !== 'listed') throw new ComputeError('This GPU node is not listed on the rental pool', 'node_not_listed', 403);

  if (idempotencyKey) {
    const prior = (await db.query(
      "SELECT * FROM compute_machines WHERE workspace_id = $1 AND idempotency_key = $2 AND state <> 'deleted'",
      [ctx.workspaceId, String(idempotencyKey)],
    )).rows[0];
    if (prior) return { machine: await shapeMachine(db, prior), listingId: String(listing.id), rateCreditsPerHour: credits(listing.rate_micro_per_hour) };
  }

  const byoRate = (await db.query("SELECT * FROM compute_rates WHERE size = 'byo'")).rows[0];
  if (!byoRate) throw new ComputeError('BYO compute rate row is missing', 'invalid_size', 500);
  const firstHour = costMicro(listing.rate_micro_per_hour, SEGMENT_SECONDS);
  await assertCaps(db, { workspaceId: ctx.workspaceId, agentUserId: ctx.agentId, size: 'byo', sizeRank: byoRate.rank, newMachine: true, addMicro: firstHour });

  const id = newMachineId();
  const label = String(name ?? `Pool GPU · ${listing.node_label}`).trim().slice(0, 80) || 'Pool GPU';
  const m = (await db.query(
    `INSERT INTO compute_machines
       (id, workspace_id, created_by_user_id, agent_user_id, name, size, purpose, image, idempotency_key, idle_stop_minutes, node_id, os, pool_listing_id)
     VALUES ($1,$2,$3,$4,$5,'byo',$6,$7,$8,$9,$10,'linux',$11) RETURNING *`,
    [
      id, ctx.workspaceId, ctx.userId, ctx.agentId, label,
      purpose ? String(purpose).slice(0, 500) : 'Community GPU pool rental',
      image ? String(image).slice(0, 200) : null,
      idempotencyKey ? String(idempotencyKey).slice(0, 100) : null,
      idle, listing.node_id, listing.id,
    ],
  )).rows[0];
  await event(db, id, 'pool_rented', ctx.userId, {
    listingId: String(listing.id),
    rateCreditsPerHour: credits(listing.rate_micro_per_hour),
    maxSessionHours: Number(listing.max_session_hours),
  });

  try {
    const backend = await resolveWorkspaceComputeBackend(db, ctx.workspaceId);
    const out = await backend.create({
      id,
      workspaceId: ctx.workspaceId,
      size: 'byo',
      image: m.image,
      nodeId: listing.node_id,
      os: 'linux',
      rental: true,
    });
    await db.query("UPDATE compute_machines SET state = 'stopped', backend_ref = $2 WHERE id = $1", [id, out?.ref || id]);
  } catch (e) {
    await db.query("UPDATE compute_machines SET state = 'failed', failure = $2 WHERE id = $1", [id, String(e.message).slice(0, 300)]);
    await event(db, id, 'failed', ctx.userId, { stage: 'pool_create', code: e.code || null, reason: String(e.message).slice(0, 300) });
    const status = e.code === 'compute_unavailable' ? 503 : (e.statusCode && [400, 403, 404, 409].includes(e.statusCode) ? e.statusCode : 502);
    throw new ComputeError(e.message, e.code || 'pool_rent_failed', status);
  }

  try {
    const running = await startMachine(db, actor, id, { workspace: ctx.workspaceId });
    return {
      machine: running,
      listingId: String(listing.id),
      rateCreditsPerHour: credits(listing.rate_micro_per_hour),
    };
  } catch (e) {
    // Clean up failed initial rental creation so insolvent/unreachable starts don't leave ghost machines
    await computeBackend().remove({ id, ref: id }).catch(() => {});
    await db.query("UPDATE compute_machines SET state = 'failed', failure = $2 WHERE id = $1", [id, String(e.message).slice(0, 300)]);
    throw e;
  }
}

/** Host's itemized settlement history + aggregate XENO Credits earned + payout_mode status (never leaks renter PII). */
export async function getPoolEarnings(db, actor, { limit = 50 } = {}) {
  const who = await personOf(db, actor);
  const lim = Math.max(1, Math.min(200, Number(limit) || 50));
  const rows = (await db.query(
    `SELECT e.id, e.listing_id, e.machine_id, e.billed_seconds, e.gross_micro, e.platform_fee_micro,
            e.host_net_micro, e.payout_mode, e.credit_grant_id, e.settled_at,
            n.id AS node_id, n.label AS node_label
       FROM compute_pool_earnings e
       JOIN compute_pool_listings l ON l.id = e.listing_id
       JOIN compute_nodes n ON n.id = l.node_id
      WHERE e.host_user_id = $1
      ORDER BY e.settled_at DESC
      LIMIT $2`,
    [who.userId, lim],
  )).rows;

  const totals = (await db.query(
    `SELECT COALESCE(SUM(billed_seconds), 0)::bigint AS seconds,
            COALESCE(SUM(gross_micro), 0)::bigint AS gross_micro,
            COALESCE(SUM(platform_fee_micro), 0)::bigint AS fee_micro,
            COALESCE(SUM(host_net_micro), 0)::bigint AS net_micro,
            COUNT(*)::int AS settlements
       FROM compute_pool_earnings
      WHERE host_user_id = $1`,
    [who.userId],
  )).rows[0];

  return {
    earnings: rows.map((r) => ({
      id: String(r.id),
      listingId: String(r.listing_id),
      nodeId: r.node_id,
      nodeLabel: r.node_label,
      machineId: r.machine_id,
      billedSeconds: Number(r.billed_seconds),
      billedMinutes: Math.round((Number(r.billed_seconds) / 60) * 10) / 10,
      grossMicro: Number(r.gross_micro),
      grossCredits: credits(r.gross_micro),
      platformFeeMicro: Number(r.platform_fee_micro),
      platformFeeCredits: credits(r.platform_fee_micro),
      hostNetMicro: Number(r.host_net_micro),
      hostNetCredits: credits(r.host_net_micro),
      payoutMode: r.payout_mode,
      creditGrantId: r.credit_grant_id ? String(r.credit_grant_id) : null,
      settledAt: r.settled_at,
    })),
    summary: {
      settlementCount: Number(totals.settlements || 0),
      totalBilledSeconds: Number(totals.seconds || 0),
      totalBilledHours: Math.round((Number(totals.seconds || 0) / 3600) * 100) / 100,
      totalGrossMicro: Number(totals.gross_micro || 0),
      totalGrossCredits: credits(totals.gross_micro || 0),
      totalPlatformFeeMicro: Number(totals.fee_micro || 0),
      totalPlatformFeeCredits: credits(totals.fee_micro || 0),
      totalEarnedMicro: Number(totals.net_micro || 0),
      totalEarnedCredits: credits(totals.net_micro || 0),
      platformFeeBps: DEFAULT_PLATFORM_FEE_BPS,
      payoutMode: 'credits',
      stripeConnectAvailable: false,
    },
  };
}

// ─────────────────────────────────────────── Cloud AWS Waves (1..12 isolated VMs) & Boot Logs
export const MAX_WAVE_SIZE = 12;

/**
 * Batch-launch 1..12 isolated managed Cloud AWS VMs in parallel.
 * Enforces workspace membership, pricing, caps across the WHOLE wave, and per-machine credit holds BEFORE
 * touching AWS. Voids holds cleanly for any machine in the wave that fails to launch.
 */
export async function launchWave(db, actor, { workspace, machines, idleStopMinutes, idleShutdownMinutes, snapshotId = null, blueprintId = null, knowledge = null, gitAuthor = null, injectSecrets = true, agentId } = {}) {
  const ctx = await workspaceFor(db, actor, workspace, 'editor');
  if (!Array.isArray(machines) || machines.length === 0) {
    throw new ComputeError('machines[] array with 1..12 entries is required', 'invalid_wave', 400);
  }
  if (machines.length > MAX_WAVE_SIZE) {
    throw new ComputeError(`At most ${MAX_WAVE_SIZE} machines may be launched per wave`, 'wave_cap_exceeded', 400);
  }
  const agentUserId = await agentFor(db, ctx, agentId);
  const waveIdle = idleStopMinutes !== undefined
    ? idleMinutes(idleStopMinutes)
    : cleanIdleShutdownMinutes(idleShutdownMinutes, 15);
  const waveBpCtx = (snapshotId || blueprintId || knowledge)
    ? await resolveLaunchBlueprintContext(db, ctx.workspaceId, { snapshotId, blueprintId, knowledge })
    : { image: null, snapshotId: null, blueprintId: null, os: null, size: null, knowledge: null };
  const waveSecrets = injectSecrets !== false ? await decryptWorkspaceSecretsMap(db, ctx.workspaceId) : {};
  const waveGitAuthor = (gitAuthor && gitAuthor.name && gitAuthor.email)
    ? { name: String(gitAuthor.name).trim().slice(0, 120), email: String(gitAuthor.email).trim().slice(0, 160) }
    : await resolveGitAuthor(db, ctx.userId);

  const allRates = await rates(db);
  const rateBySize = new Map(allRates.map((r) => [r.size, r]));

  const specs = [];
  let maxRank = 0;
  let maxRankSize = null;
  let totalFirstHourMicro = 0;

  for (let i = 0; i < machines.length; i += 1) {
    const raw = machines[i] || {};
    const itemBpCtx = (raw.snapshotId || raw.blueprintId || raw.image || raw.knowledge)
      ? await resolveLaunchBlueprintContext(db, ctx.workspaceId, {
        snapshotId: raw.snapshotId || waveBpCtx.snapshotId,
        blueprintId: raw.blueprintId || waveBpCtx.blueprintId,
        image: raw.image || waveBpCtx.image,
        knowledge: raw.knowledge || waveBpCtx.knowledge,
      })
      : waveBpCtx;
    const sizeKey = String(raw.size || itemBpCtx.size || '');
    const r = rateBySize.get(sizeKey);
    if (!r) throw new ComputeError(`Unknown size "${sizeKey}" at machines[${i}]`, 'invalid_size', 400);
    if (r.driver !== 'gpu-pool') {
      throw new ComputeError(`Size "${r.size}" is not eligible for Cloud AWS waves (requires a gpu-pool size such as win-cpu, gpu-t4, gpu-l4, or gpu-l40s)`, 'size_not_wave_eligible', 400);
    }
    if (r.rate_micro_per_hour == null) {
      throw new ComputeError(`XENO Compute has no price for the ${r.size} size yet, so it cannot launch`, 'no_price', 409);
    }
    const cleanOs = raw.os == null || raw.os === '' ? (itemBpCtx.os || (r.size === 'win-cpu' ? 'windows' : 'linux')) : String(raw.os);
    if (!OS_KINDS.includes(cleanOs)) throw new ComputeError('os must be "linux" or "windows"', 'invalid_os', 400);
    const vol = cleanVolume(raw.volume);
    const volPackUrl = cleanVolumePackUrl(raw.volumePackUrl);
    const itemIdle = raw.idleStopMinutes !== undefined
      ? idleMinutes(raw.idleStopMinutes)
      : cleanIdleShutdownMinutes(raw.idleShutdownMinutes, waveIdle);
    const label = String(raw.name ?? (vol ? `${vol} · ${r.size}` : `Wave ${i + 1} · ${r.size}`)).trim().slice(0, 80) || `Wave ${i + 1}`;
    const purpose = raw.purpose ? String(raw.purpose).slice(0, 500) : (vol ? `Cloud wave (${vol})` : 'Cloud AWS wave');
    const image = itemBpCtx.image;
    const rateMicro = Number(r.rate_micro_per_hour);
    const firstHour = costMicro(rateMicro, SEGMENT_SECONDS);
    totalFirstHourMicro += firstHour;
    if (r.rank >= maxRank) {
      maxRank = r.rank;
      maxRankSize = r.size;
    }
    specs.push({
      id: newMachineId(),
      rate: r,
      rateMicro,
      name: label,
      size: r.size,
      os: cleanOs,
      purpose,
      image,
      snapshotId: itemBpCtx.snapshotId,
      blueprintId: itemBpCtx.blueprintId,
      knowledge: itemBpCtx.knowledge,
      volume: vol,
      volumePackUrl: volPackUrl,
      idleStopMinutes: itemIdle,
    });
  }

  // Enforce workspace / division / agent caps across the ENTIRE wave atomically before reserving holds.
  await assertCaps(db, {
    workspaceId: ctx.workspaceId,
    agentUserId,
    size: maxRankSize,
    sizeRank: maxRank,
    newMachinesCount: specs.length,
    addMicro: totalFirstHourMicro,
  });

  const payer = await resolveBillingAccountId(db, ctx.userId, ctx.workspaceId);
  if (payer.kind === 'user') await ensureQuota(db, ctx.userId, (await getEffectivePlan(db, ctx.userId)).plan);

  // Create machine rows + open billing sessions + reserve holds. If any hold fails, roll back EVERY prior hold/row cleanly.
  const prepared = [];
  try {
    for (const s of specs) {
      const mRow = (await db.query(
        `INSERT INTO compute_machines
           (id, workspace_id, created_by_user_id, agent_user_id, name, size, purpose, image, snapshot_id, blueprint_id, idle_stop_minutes, os, volume, volume_pack_url)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
        [s.id, ctx.workspaceId, ctx.userId, agentUserId, s.name, s.size, s.purpose, s.image, s.snapshotId, s.blueprintId, s.idleStopMinutes, s.os, s.volume, s.volumePackUrl],
      )).rows[0];
      const session = (await db.query(
        `INSERT INTO compute_sessions (machine_id, payer_id, started_by_user_id, rate_micro_per_hour)
         VALUES ($1,$2,$3,$4) RETURNING *`,
        [s.id, payer.id, ctx.userId, s.rateMicro],
      )).rows[0];
      const holdId = await holdSegment(db, payer.id, session, s.id);
      await db.query('UPDATE compute_sessions SET hold_id = $2, segment_started_at = now() WHERE id = $1', [session.id, holdId]);
      prepared.push({ spec: s, row: mRow, session, holdId });
    }
  } catch (e) {
    for (const p of prepared) {
      if (p.holdId) await voidHoldV2(db, payer.id, p.holdId).catch(() => {});
      await db.query('DELETE FROM compute_sessions WHERE id = $1', [p.session.id]).catch(() => {});
      await db.query('DELETE FROM compute_machines WHERE id = $1', [p.spec.id]).catch(() => {});
    }
    // Also clean up any current spec whose machine/session row was inserted before holdSegment failed
    for (const s of specs) {
      if (prepared.some((p) => p.spec.id === s.id)) continue;
      await db.query('DELETE FROM compute_sessions WHERE machine_id = $1', [s.id]).catch(() => {});
      await db.query('DELETE FROM compute_machines WHERE id = $1', [s.id]).catch(() => {});
    }
    throw e;
  }

  for (const p of prepared) {
    await event(db, p.spec.id, 'created', ctx.userId, {
      size: p.spec.size,
      agent: !!agentUserId,
      os: p.spec.os,
      ...(p.spec.volume ? { volume: p.spec.volume } : {}),
      ...(p.spec.snapshotId ? { snapshotId: p.spec.snapshotId } : {}),
      ...(p.spec.blueprintId ? { blueprintId: p.spec.blueprintId } : {}),
      wave: true,
    });
  }

  let waveOut;
  try {
    waveOut = await computeBackend().launchWave({
      workspaceId: ctx.workspaceId,
      idleShutdownMinutes: waveIdle ?? 15,
      ...(Object.keys(waveSecrets).length ? { secrets: waveSecrets } : {}),
      ...(waveGitAuthor ? { gitAuthor: waveGitAuthor } : {}),
      machines: prepared.map(({ spec }) => ({
        machineId: spec.id,
        workspaceId: ctx.workspaceId,
        size: spec.size,
        os: spec.os,
        ...(spec.image ? { image: spec.image } : {}),
        ...(spec.snapshotId ? { snapshotId: spec.snapshotId } : {}),
        ...(spec.blueprintId ? { blueprintId: spec.blueprintId } : {}),
        ...(spec.volume ? { volume: spec.volume } : {}),
        ...(spec.volumePackUrl ? { volumePackUrl: spec.volumePackUrl } : {}),
        ...(spec.knowledge?.length ? { knowledge: spec.knowledge } : {}),
        ...(waveGitAuthor ? { gitAuthor: waveGitAuthor } : {}),
        ...(Object.keys(waveSecrets).length ? { secrets: waveSecrets } : {}),
        idleShutdownMinutes: spec.idleStopMinutes ?? 15,
      })),
    });
  } catch (e) {
    const reason = String(e.message || 'Wave launch failed').slice(0, 300);
    for (const p of prepared) {
      if (p.holdId) await voidHoldV2(db, payer.id, p.holdId).catch(() => {});
      await db.query('DELETE FROM compute_sessions WHERE id = $1', [p.session.id]).catch(() => {});
      await db.query("UPDATE compute_machines SET state = 'failed', failure = $2 WHERE id = $1", [p.spec.id, reason]).catch(() => {});
      await event(db, p.spec.id, 'failed', ctx.userId, { stage: 'wave_launch', code: e.code || null, reason }).catch(() => {});
    }
    const status = e.code === 'compute_unavailable' ? 503 : (e.statusCode && [400, 403, 404, 409, 503].includes(e.statusCode) ? e.statusCode : 502);
    throw new ComputeError(e.message, e.code || 'wave_launch_failed', status);
  }

  const byId = new Map((Array.isArray(waveOut?.results) ? waveOut.results : []).map((r) => [r.machineId, r]));
  const shapedMachines = [];
  const results = [];
  let launchedCount = 0;
  let failedCount = 0;
  let launchedCreditsPerHour = 0;

  for (const p of prepared) {
    const res = byId.get(p.spec.id) || { ok: false, machineId: p.spec.id, volume: p.spec.volume, code: 'wave_no_result', error: 'Orchestrator omitted this machine from wave results' };
    if (res.ok) {
      launchedCount += 1;
      launchedCreditsPerHour += credits(p.spec.rateMicro);
      const runningRow = (await db.query(
        "UPDATE compute_machines SET state = 'running', backend_ref = $2, unfunded_since = NULL, last_active_at = now() WHERE id = $1 RETURNING *",
        [p.spec.id, res.vm?.instanceId || p.spec.id],
      )).rows[0];
      await event(db, p.spec.id, 'wave_launched', ctx.userId, {
        size: p.spec.size,
        os: p.spec.os,
        volume: p.spec.volume,
        instanceId: res.vm?.instanceId || null,
        instanceType: res.vm?.instanceType || null,
        market: res.vm?.market || null,
      });
      await event(db, p.spec.id, 'started', ctx.userId, {
        payer: payer.kind,
        billingMode: p.spec.rate.billing_mode || 'metered',
        creditsPerHour: credits(p.spec.rateMicro),
        wave: true,
        instanceId: res.vm?.instanceId || null,
      });
      const shaped = await shapeMachine(db, runningRow);
      shapedMachines.push(shaped);
      results.push({ ok: true, machineId: p.spec.id, volume: p.spec.volume, machine: shaped, vm: res.vm || null });
    } else {
      failedCount += 1;
      const reason = String(res.error || 'Launch failed').slice(0, 300);
      if (p.holdId) await voidHoldV2(db, payer.id, p.holdId).catch(() => {});
      await db.query('DELETE FROM compute_sessions WHERE id = $1', [p.session.id]).catch(() => {});
      const failedRow = (await db.query("UPDATE compute_machines SET state = 'failed', failure = $2 WHERE id = $1 RETURNING *", [p.spec.id, reason])).rows[0];
      await event(db, p.spec.id, 'failed', ctx.userId, { stage: 'wave_launch', code: res.code || 'launch_failed', reason });
      const shaped = await shapeMachine(db, failedRow);
      shapedMachines.push(shaped);
      results.push({ ok: false, machineId: p.spec.id, volume: p.spec.volume, machine: shaped, code: res.code || 'launch_failed', error: reason });
    }
  }

  return {
    requested: prepared.length,
    launchedCount,
    failedCount,
    estimatedWaveUsdPerHour: Number(waveOut?.estimatedWaveUsdPerHour || 0),
    estimatedWaveCreditsPerHour: Math.round(launchedCreditsPerHour * 100) / 100,
    machines: shapedMachines,
    results,
  };
}

/** Platform staff trigger for the managed AWS Spot orphan VM reaper. */
export async function reapWave(db, actor, { graceMs } = {}) {
  if (!actor || actor.kind === 'agent' || actor.kind === 'service' || actor.role !== 'admin') {
    throw new ComputeError('Only XENO staff can run the managed cloud wave reaper', 'staff_only', 403);
  }
  const cleanGrace = graceMs == null || graceMs === '' ? undefined : Number(graceMs);
  if (cleanGrace !== undefined && (!Number.isFinite(cleanGrace) || cleanGrace < 0 || cleanGrace > 86_400_000)) {
    throw new ComputeError('graceMs must be between 0 and 86400000', 'invalid_grace_ms', 400);
  }
  try {
    return await computeBackend().reapWave(cleanGrace !== undefined ? { graceMs: cleanGrace } : {});
  } catch (e) {
    const status = e.code === 'compute_unavailable' ? 503 : (e.statusCode && [400, 403, 404, 409, 503].includes(e.statusCode) ? e.statusCode : 502);
    throw new ComputeError(e.message, e.code || 'reap_failed', status);
  }
}

/** Fetch a machine's latest Cloud AWS boot transcript log (proxied from Worker R2 storage). */
export async function getMachineBootLog(db, actor, machineId, { workspace } = {}) {
  const { m } = await ctxForMachine(db, actor, machineId, 'viewer', workspace);
  try {
    const out = await computeBackend().getBootLog({ id: m.id, ref: m.backend_ref });
    return {
      machineId: m.id,
      available: Boolean(out?.available),
      log: typeof out?.log === 'string' ? out.log : '',
      bytes: out?.bytes ?? (typeof out?.log === 'string' ? Buffer.byteLength(out.log, 'utf8') : 0),
      updatedAt: out?.updatedAt || null,
    };
  } catch (e) {
    const status = e.code === 'compute_unavailable' ? 503 : (e.statusCode && [400, 403, 404, 409].includes(e.statusCode) ? e.statusCode : 502);
    throw new ComputeError(e.message, e.code || 'boot_log_failed', status);
  }
}
