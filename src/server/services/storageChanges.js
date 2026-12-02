/**
 * XENO Storage: "what changed since?" for the desktop drive (GET /api/library/changes). The rows are written by
 * triggers (migration 20261102120000-storage-changes.sql), so every write path is covered without remembering to.
 *
 * The cursor is the database's clock when the answer was read. A later read looks back an extra 5 seconds, so a
 * change committed a moment after its timestamp is not missed; the drive relisting a folder twice costs nothing.
 * A cursor older than the 7 days kept, or one that cannot be read, gets `rescan`: relist everything.
 */
import { check } from '../utils/authzReBAC.js';

const KEEP_DAYS = 7;
const OVERLAP_SECONDS = 5;
const MAX_FOLDERS = 500;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function storageChanges(db, userId, since, workspaceId = null) {
  if (workspaceId !== null && workspaceId !== undefined && workspaceId !== '') {
    if (!UUID.test(String(workspaceId))) throw Object.assign(new Error('Invalid workspace id'), { status: 400, code: 'bad_workspace' });
    const ws = (await db.query('SELECT id, workspace_type FROM workspaces WHERE id = $1', [workspaceId])).rows[0];
    if (!ws || ws.workspace_type === 'personal') throw Object.assign(new Error('Workspace not found'), { status: 404, code: 'not_found' });
    const verdict = await check(db, { object: `workspace:${workspaceId}`, relation: 'viewer', subject: `user:${userId}` });
    if (!verdict.allowed) throw Object.assign(new Error('Forbidden'), { status: 403, code: 'forbidden' });
  } else {
    workspaceId = null;
  }
  const now = (await db.query('SELECT clock_timestamp() AS now')).rows[0].now;
  const cursor = new Date(now).toISOString();
  if (since === null || since === undefined || since === '') return { cursor, folders: [], rescan: false };
  const at = new Date(String(since));
  if (Number.isNaN(at.getTime()) || at.getTime() > new Date(now).getTime() + 60_000 || at.getTime() < new Date(now).getTime() - KEEP_DAYS * 86_400_000) {
    return { cursor, folders: [], rescan: true };
  }
  const { rows } = workspaceId
    ? await db.query(
      `SELECT DISTINCT COALESCE(folder_id::text, 'root') AS folder FROM storage_changes
        WHERE workspace_id = $1 AND at > $2::timestamptz - make_interval(secs => $3) AND at <= $4::timestamptz LIMIT $5`,
      [workspaceId, at.toISOString(), OVERLAP_SECONDS, cursor, MAX_FOLDERS + 1])
    : await db.query(
      `SELECT DISTINCT COALESCE(folder_id::text, 'root') AS folder FROM storage_changes
        WHERE owner_user_id = $1 AND workspace_id IS NULL AND at > $2::timestamptz - make_interval(secs => $3) AND at <= $4::timestamptz LIMIT $5`,
      [userId, at.toISOString(), OVERLAP_SECONDS, cursor, MAX_FOLDERS + 1]);
  // Old rows go a few at a time on reads, so the log never grows without a separate job.
  await db.query(`DELETE FROM storage_changes WHERE id IN (SELECT id FROM storage_changes WHERE at < now() - make_interval(days => $1) LIMIT 1000)`, [KEEP_DAYS]);
  if (rows.length > MAX_FOLDERS) return { cursor, folders: [], rescan: true };
  return { cursor, folders: rows.map(r => r.folder), rescan: false };
}
