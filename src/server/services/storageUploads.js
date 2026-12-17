/**
 * XENO Storage upload sessions: a file sent in parts straight to object storage, then registered once.
 *
 * Why (measured 2026-11-21): the web interface sent each file as ONE POST to /api/upload. Cloudflare refuses a request
 * body above 100 MB (413 after 1.1 MB, before the platform sees it), so no file over 100 MB could be uploaded at all,
 * and fetch() reports no upload progress, so a 50 MB file sat at "Uploading" for a minute with nothing to show. Every
 * byte also crossed the platform box's office line. The leaders split this the same way: Google Drive's resumable
 * uploads, Dropbox and Box upload sessions, S3/R2 multipart.
 *
 * The split:
 *   control plane (here, behind the account's sign-in): open a session (type, size cap, room in the pool, disk guard),
 *   report its parts (resume), complete it, abort it;
 *   data plane: each part goes to the object store directly. In production that is the objects host
 *   (xeno-storage workers/objects, objects.xenosystem.ai) with a session token signed here; where no objects host is
 *   configured (CI, local development, a deployment without R2) the same parts go to PUT .../parts/:n on this server.
 *
 * Completing is asynchronous, because the bytes must come to this machine once: Storage's rules have the security scan
 * and the content hash read the disk copy (SPEC rules 2 and 11). So complete answers at once (state `processing`), and
 * the work runs here: finish the multipart into `uploads/<id>`, stream it down while hashing, copy it inside the bucket
 * to `files/<aa>/<sha256>` (no bytes leave this machine), register it through registerManagedLibraryFile (the one
 * registration path: allowance, scan, rows), record its object, remove the staging object. The page polls the session.
 * Every step is idempotent, so a restart mid-way is finished by the sweep.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileStorage } from './artifactStorage.js';
import { assertStorageRoom } from './storageAllowance.js';
import { registerManagedLibraryFile } from './libraryAssets.js';
import { fileObjectKey } from './storageObjects.js';
import { check } from '../utils/authzReBAC.js';
import { ALLOWED_UPLOAD_MIMES } from '../utils/uploadPolicy.js';
import { folderAccess, moveItemToFolder } from './storageFolders.js';
import { addVersion, canAddVersion, latestFor, revisionFor } from './storageVersions.js';

/**
 * The current (newest-version, not deleted) file with this name in a place, or null. Case-insensitive: the XENO Storage
 * drive mounts on Windows, where `A.txt` and `a.txt` cannot sit side by side. The place is a folder, or the top of the
 * person's own files, or the top of a team's.
 */
export async function sameNameFile(db, { userId, workspaceId = null, folderId = null, name }) {
  const current = `f.deleted_at IS NULL AND lower(f.original_name) = lower($1)
    AND NOT EXISTS (SELECT 1 FROM user_files n WHERE n.replaces_asset_id = f.id)`;
  let rows;
  if (folderId) {
    ({ rows } = await db.query(`SELECT f.id, f.original_name FROM user_files f JOIN storage_item_folders i ON i.source = 'file' AND i.source_id = f.id
      WHERE ${current} AND i.folder_id = $2 LIMIT 1`, [name, folderId]));
  } else {
    const team = workspaceId ? (await db.query("SELECT workspace_type FROM workspaces WHERE id = $1", [workspaceId])).rows[0] : null;
    const place = team && team.workspace_type !== 'personal'
      ? 'f.workspace_id = $2'
      : "f.owner_user_id = $2 AND (f.workspace_id IS NULL OR f.workspace_id IN (SELECT id FROM workspaces WHERE owner_user_id = $2 AND workspace_type = 'personal'))";
    ({ rows } = await db.query(`SELECT f.id, f.original_name FROM user_files f
      WHERE ${current} AND ${place} AND NOT EXISTS (SELECT 1 FROM storage_item_folders i WHERE i.source = 'file' AND i.source_id = f.id) LIMIT 1`,
      [name, team && team.workspace_type !== 'personal' ? workspaceId : userId]));
  }
  return rows[0] || null;
}

/** `name (1).ext`, `name (2).ext`, … : the first that no current file in the place has. */
export async function freeName(db, place, name) {
  const dot = name.lastIndexOf('.');
  const [base, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
  for (let n = 1; n < 1000; n += 1) {
    const candidate = `${base} (${n})${ext}`;
    if (!(await sameNameFile(db, { ...place, name: candidate }))) return candidate;
  }
  return `${base} (${crypto.randomUUID().slice(0, 8)})${ext}`;
}
const ON_CONFLICT = new Set(['ask', 'version', 'keep-both']);

export const PART_SIZE = 16 * 1024 * 1024;          // R2/S3: parts >= 5 MiB except the last, all the same size
export const MAX_PART_BYTES = PART_SIZE;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN_HOURS = 24;

const fail = (code, message, status) => Object.assign(new Error(message), { code, status });
const num = (v, d) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);
/** The largest file a session accepts (STORAGE_MAX_UPLOAD_BYTES, default 5 GiB: R2's single CopyObject limit). */
export const maxUploadBytes = (env = process.env) => Math.min(num(env.STORAGE_MAX_UPLOAD_BYTES, 5 * 1024 ** 3), 5 * 1024 ** 3);
/** Free disk this machine keeps after a file lands on it (STORAGE_MIN_FREE_BYTES, default 10 GiB). */
const minFreeBytes = (env = process.env) => num(env.STORAGE_MIN_FREE_BYTES, 10 * 1024 ** 3);

export const uploadSignedString = (sessionId, key, multipartId, partCount, partSize, expiry) =>
  `upload:v1\n${sessionId}\n${key}\n${multipartId}\n${partCount}\n${partSize}\n${expiry}`;

/** Where parts are sent: the objects host (production) or this server. */
export function transportFor(session, { env = process.env, store = fileStorage(), now = Date.now() } = {}) {
  const key = (env.DEPOT_OBJECT_URL_KEY || '').trim();
  if (key && store.kind === 'r2') {
    const base = (env.DEPOT_OBJECT_URL_BASE || 'https://objects.xenosystem.ai').replace(/\/+$/, '');
    const expiry = Math.floor(now / 1000) + TOKEN_HOURS * 3600;
    const s = crypto.createHmac('sha256', key).update(uploadSignedString(session.id, session.object_key, session.multipart_id, session.part_count, session.part_size, expiry)).digest('hex');
    const q = new URLSearchParams({ k: session.object_key, u: session.multipart_id, c: String(session.part_count), z: String(session.part_size), e: String(expiry), s });
    return { kind: 'objects', partUrl: `${base}/up/${session.id}/{n}?${q}`, expiresAt: new Date(expiry * 1000).toISOString() };
  }
  return { kind: 'platform', partUrl: `/api/library/uploads/${session.id}/parts/{n}` };
}

const describe = (row) => ({
  id: row.id, name: row.name, mimeType: row.mime_type, size: Number(row.size_bytes), partSize: row.part_size,
  partCount: row.part_count, state: row.state, error: row.error || null, errorCode: row.error_code || null, file: row.result || null,
  workspace: row.workspace_id || null, folder: row.folder_id || null, replaces: row.replace_file_id || null, createdAt: row.created_at,
});

async function sessionFor(db, { userId, id }) {
  if (!UUID.test(String(id))) throw fail('not_found', 'No such upload', 404);
  const row = (await db.query('SELECT * FROM storage_upload_sessions WHERE id = $1 AND user_id = $2', [id, userId])).rows[0];
  if (!row) throw fail('not_found', 'No such upload', 404);
  return row;
}

async function freeDiskBytes(dir) {
  try { const s = await fs.promises.statfs(dir); return Number(s.bavail) * Number(s.bsize); } catch { return null; }
}

/** Open a session. Checks everything that can refuse the file before a byte is sent. */
/** The session opened earlier with this Idempotency-Key, as `open` returns it, or null. Refuses a different request. */
const TERMINAL_WITHOUT_FILE = new Set(['failed', 'aborted', 'expired']);
async function replayed(db, { userId, idempotencyKey, size, fileId, name }, { store, env }) {
  const row = (await db.query('SELECT * FROM storage_upload_sessions WHERE user_id = $1 AND idempotency_key = $2', [userId, idempotencyKey])).rows[0];
  if (!row) return null;
  // the name the client ASKED for: keep-both may have stored `name (1).ext`
  const sameFile = fileId ? Boolean(row.replace_file_id) : (!name || path.basename(String(name)).trim() === (row.requested_name || row.name) || Boolean(row.replace_file_id));
  if (Number(row.size_bytes) !== Number(size) || !sameFile) throw fail('idempotency_mismatch', 'This Idempotency-Key was used for a different upload', 409);
  // a session that ended without a file gives its key back, so the retry opens a fresh session (a version that lost
  // its race is refused again at open by the revision check) instead of replaying the same failure forever
  if (TERMINAL_WITHOUT_FILE.has(row.state)) {
    await db.query('UPDATE storage_upload_sessions SET idempotency_key = NULL WHERE id = $1', [row.id]);
    return null;
  }
  const parts = row.state === 'uploading' ? ((await store.listParts(row.object_key, row.multipart_id)) || []) : [];
  return { ...describe(row), parts: parts.map((p) => ({ n: p.partNumber, size: p.size })), transport: row.state === 'uploading' ? transportFor(row, { env, store }) : null, replayed: true };
}

export async function openUploadSession(db, { userId, workspaceId = null, folderId = null, onConflict = 'ask', fileId = null, ifMatch = null, idempotencyKey = null, name, mimeType, size, area = null }, { store = fileStorage(), env = process.env, uploadsDir } = {}) {
  if (idempotencyKey) { const again = await replayed(db, { userId, idempotencyKey, size, fileId, name }, { store, env }); if (again) return again; }
  // a sync client replacing ONE file (the drive): the session becomes that file's newest version, on top of `ifMatch`
  let versionOf = null;
  if (fileId !== null) {
    if (!UUID.test(String(fileId))) throw fail('bad_file', 'Not a file', 400);
    const revision = String(await revisionFor(db, fileId));   // the file id, or any version's id, names its newest row
    if (!(await canAddVersion(db, userId, revision))) throw fail('not_found', 'File not found', 404);
    const current = String(await latestFor(db, revision));
    if (ifMatch && String(ifMatch) !== current) throw Object.assign(fail('version_conflict', 'The file has a newer version than the one this change was made on', 412), { current });
    versionOf = { id: revision, expected: ifMatch ? String(ifMatch) : null };
    const named = (await db.query('SELECT original_name, filename FROM user_files WHERE id = $1', [versionOf.id])).rows[0];
    if (!name && named) name = named.original_name || named.filename;
  }
  let clean = path.basename(String(name || '')).trim();
  if (!ON_CONFLICT.has(onConflict)) throw fail('bad_conflict_choice', 'onConflict is ask, version or keep-both', 400);
  if (folderId !== null && !UUID.test(String(folderId))) throw fail('bad_folder', 'Not a folder', 400);
  if (!clean || clean.length > 255) throw fail('bad_name', 'A file needs a name of at most 255 characters', 400);
  const requested = clean;
  const type = String(mimeType || '').trim() || 'application/octet-stream';
  if (!ALLOWED_UPLOAD_MIMES.has(type)) throw fail('type_not_allowed', `Files of type '${type}' can’t be added yet`, 400);
  const bytes = Number(size);
  if (!Number.isInteger(bytes) || bytes < 1) throw fail('bad_size', 'The file is empty', 400);
  const cap = maxUploadBytes(env);
  if (bytes > cap) throw fail('too_large', `A file can be at most ${Math.round(cap / 1024 ** 3)} GB`, 413);
  if (workspaceId && !UUID.test(String(workspaceId))) throw fail('bad_workspace', 'Not a workspace', 400);
  if (workspaceId) {
    const ws = (await db.query('SELECT workspace_type, owner_user_id FROM workspaces WHERE id = $1', [workspaceId])).rows[0];
    if (!ws) throw fail('bad_workspace', 'No such workspace', 404);
    if (ws.workspace_type === 'personal') {
      if (String(ws.owner_user_id) !== String(userId)) throw fail('forbidden', 'You can’t add files to this workspace', 403);
    } else {
      const allowed = await check(db, { object: `workspace:${workspaceId}`, relation: 'editor', subject: `user:${userId}` });
      if (!allowed.allowed) throw fail('forbidden', 'You can’t add files to this workspace', 403);
    }
  }
  // the room is checked now (no reservation) and again when the file is registered
  const client = await db.connect();
  try { await client.query('BEGIN'); await assertStorageRoom(client, { userId, workspaceId, bytes }); }
  finally { await client.query('ROLLBACK').catch(() => {}); client.release(); }
  if (uploadsDir) {
    const free = await freeDiskBytes(uploadsDir);
    if (free !== null && free - bytes < minFreeBytes(env)) throw fail('busy', 'XENO Storage can’t take a file this size right now. Try again later.', 503);
  }
  // where it lands, and what happens to a file of the same name already there: decided now, before a byte is sent
  if (folderId) {
    const folder = await folderAccess(db, userId, folderId, 'edit');
    if (!folder) throw fail('bad_folder', 'You can’t add files to this folder', 404);
    workspaceId = folder.workspace_id || workspaceId;
  }
  const place = { userId, workspaceId, folderId };
  let replaceFileId = versionOf?.id || null;
  const existing = versionOf ? null : await sameNameFile(db, { ...place, name: clean });   // a version has its file already
  if (existing) {
    if (onConflict === 'ask') throw Object.assign(fail('name_conflict', `“${existing.original_name}” is already here`, 409), { existing: { id: existing.id, name: existing.original_name } });
    if (onConflict === 'keep-both') clean = await freeName(db, place, clean);
    else replaceFileId = existing.id;
  }
  const id = crypto.randomUUID();
  const key = `uploads/${id}`;
  const partCount = Math.max(1, Math.ceil(bytes / PART_SIZE));
  const multipartId = await store.createMultipart(key);
  let rows;
  try {
    ({ rows } = await db.query(
      `INSERT INTO storage_upload_sessions (id, user_id, workspace_id, name, mime_type, size_bytes, part_size, part_count, object_key, multipart_id, backend, area, folder_id, replace_file_id, expected_revision, idempotency_key, requested_name)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17) RETURNING *`,
      [id, userId, workspaceId, clean, type, bytes, PART_SIZE, partCount, key, multipartId, store.kind, area, folderId, replaceFileId, versionOf?.expected || null, idempotencyKey, requested]));
  } catch (error) {
    // the same key opened concurrently: the first one wins and this one answers with it
    await store.abortMultipart(key, multipartId).catch(() => {});
    if (error?.code === '23505' && idempotencyKey) { const again = await replayed(db, { userId, idempotencyKey, size, fileId, name }, { store, env }); if (again) return again; }
    throw error;
  }
  return { ...describe(rows[0]), parts: [], transport: transportFor(rows[0], { env, store }) };
}

/** The session, the parts the store already holds (resume), and a fresh token. */
export async function getUploadSession(db, { userId, id }, { store = fileStorage(), env = process.env } = {}) {
  const row = await sessionFor(db, { userId, id });
  const parts = row.state === 'uploading' ? ((await store.listParts(row.object_key, row.multipart_id)) || []) : [];
  return { ...describe(row), parts: parts.map((p) => ({ n: p.partNumber, size: p.size })), transport: row.state === 'uploading' ? transportFor(row, { env, store }) : null };
}

/** One part through this server (deployments without an objects host). */
export async function putUploadPart(db, { userId, id, partNumber, bytes }, { store = fileStorage() } = {}) {
  const row = await sessionFor(db, { userId, id });
  if (row.state !== 'uploading') throw fail('not_open', 'This upload is no longer open', 409);
  const n = Number(partNumber);
  if (!Number.isInteger(n) || n < 1 || n > row.part_count) throw fail('bad_part', 'No such part', 400);
  const expected = n < row.part_count ? row.part_size : Number(row.size_bytes) - (row.part_count - 1) * row.part_size;
  if (!Buffer.isBuffer(bytes) || bytes.length !== expected) throw fail('bad_part_size', `Part ${n} must be ${expected} bytes`, 400);
  return store.uploadPart(row.object_key, row.multipart_id, n, bytes);
}

/** Close the upload and start the work that turns it into a file. Answers at once; poll getUploadSession. */
export async function completeUploadSession(db, { userId, id }, { store = fileStorage(), uploadsDir, log = console } = {}) {
  const row = await sessionFor(db, { userId, id });
  if (row.state === 'done' || row.state === 'processing') return describe(row);
  if (row.state !== 'uploading') throw fail('not_open', 'This upload is no longer open', 409);
  const parts = (await store.listParts(row.object_key, row.multipart_id)) || [];
  const missing = [];
  for (let n = 1; n <= row.part_count; n += 1) if (!parts.find((p) => p.partNumber === n)) missing.push(n);
  if (missing.length) throw Object.assign(fail('incomplete', `${missing.length} part(s) have not arrived`, 409), { missing });
  const total = parts.reduce((s, p) => s + p.size, 0);
  if (total !== Number(row.size_bytes)) throw fail('size_mismatch', 'The parts don’t add up to the file’s size', 409);
  const claimed = await db.query("UPDATE storage_upload_sessions SET state = 'processing', updated_at = now() WHERE id = $1 AND state = 'uploading' RETURNING *", [id]);
  if (!claimed.rowCount) return describe(await sessionFor(db, { userId, id }));
  setImmediate(() => finishUpload(db, claimed.rows[0].id, { store, uploadsDir, log }).catch((e) => log.warn?.('[storage/uploads] finish:', e.message)));
  return describe(claimed.rows[0]);
}

/**
 * Turn a completed upload into a file. Idempotent: each step checks whether it already happened, so the sweep can run
 * it again after a restart. Marks the session `done` (with the same `file` shape POST /api/upload answers) or `failed`.
 */
export async function finishUpload(db, id, { store = fileStorage(), uploadsDir, log = console } = {}) {
  const row = (await db.query('SELECT * FROM storage_upload_sessions WHERE id = $1', [id])).rows[0];
  if (!row || row.state !== 'processing') return;
  let local = null;
  try {
    if (!(await store.head(row.object_key))) {
      const parts = (await store.listParts(row.object_key, row.multipart_id)) || [];
      await store.completeMultipart(row.object_key, row.multipart_id, parts.map((p) => ({ partNumber: p.partNumber, etag: p.etag })));
    }
    const safe = row.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    local = path.join(uploadsDir, `${crypto.randomUUID()}-${safe}`);
    const got = await store.getToFile(row.object_key, local);
    if (!got || got.size !== Number(row.size_bytes)) throw new Error('the assembled file is not the size that was announced');
    const objectKey = fileObjectKey(got.sha256);
    if (!(await store.head(objectKey))) await store.copy(row.object_key, objectKey);   // inside the bucket
    let stored;
    if (row.replace_file_id) {
      // a sync client's change must still sit on the revision it was made on (the If-Match of /versions, checked again)
      if (row.expected_revision && String(await latestFor(db, row.replace_file_id)) !== row.expected_revision) {
        throw Object.assign(new Error('the file changed elsewhere while this was uploading'), { code: 'version_conflict' });
      }
      // "Replace": the upload becomes the existing file's newest version (folder, stars and shares move with it)
      const v = await addVersion(db, row.user_id, row.replace_file_id, { filename: path.basename(local), mimeType: row.mime_type, fileSize: got.size, storagePath: local }, registerManagedLibraryFile);
      if (!v.ok) throw new Error('the file it replaces is no longer there');
      stored = { id: v.file.id, file_id: v.file.fileId };
    } else {
      stored = await registerManagedLibraryFile(db, {
        userId: row.user_id, workspaceId: row.workspace_id, enforceAllowance: true,
        filename: path.basename(local), originalName: row.name, mimeType: row.mime_type, fileSize: got.size,
        storagePath: local, metadata: { source: 'upload', via: 'upload-session' }, area: row.area ?? null,
      });
      if (row.folder_id) {
        const placed = await moveItemToFolder(db, { type: 'user', id: row.user_id }, 'file', stored.id, row.folder_id);
        if (!placed.ok) {
          log.warn?.('[storage/uploads] session', id, 'could not be placed in its folder:', JSON.stringify(placed));
          throw Object.assign(new Error('Could not place file in target folder'), { code: 'folder_placement_failed' });
        }
      }
    }
    const head = await store.head(objectKey);
    if (head && head.sizeBytes === got.size) {
      await db.query(
        `INSERT INTO storage_objects (file_id, sha256, object_key, size_bytes, backend) VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (file_id) DO NOTHING`, [stored.id, got.sha256, objectKey, got.size, store.kind]);
    }
    const result = { id: stored.id, fileId: stored.file_id ? String(stored.file_id) : null, name: row.name, size: got.size, type: row.mime_type, folder: row.folder_id || null };
    await db.query("UPDATE storage_upload_sessions SET state = 'done', result = $2, error = NULL, updated_at = now() WHERE id = $1", [id, result]);
    await store.delete(row.object_key).catch(() => {});
    local = null;   // the file is the Library's now
  } catch (error) {
    if (local) await fs.promises.unlink(local).catch(() => {});
    const code = ['storage_full', 'version_conflict'].includes(error?.code) ? error.code : 'failed';
    const message = code === 'storage_full' ? 'Your storage is full' : code === 'version_conflict' ? 'The file changed elsewhere while this was uploading' : 'The file couldn’t be added';
    log.warn?.('[storage/uploads] session', id, 'failed:', error.message);
    await db.query("UPDATE storage_upload_sessions SET state = 'failed', error = $2, error_code = $3, updated_at = now() WHERE id = $1", [id, message, code]);
  }
}

/** Abort an open session and free its parts. Idempotent. */
export async function abortUploadSession(db, { userId, id }, { store = fileStorage() } = {}) {
  const row = await sessionFor(db, { userId, id });
  if (row.state !== 'uploading' && row.state !== 'failed') return describe(row);
  await store.abortMultipart(row.object_key, row.multipart_id).catch(() => {});
  await store.delete(row.object_key).catch(() => {});
  const { rows } = await db.query("UPDATE storage_upload_sessions SET state = 'aborted', updated_at = now() WHERE id = $1 RETURNING *", [id]);
  return describe(rows[0]);
}

/**
 * The sweeps: a `processing` session nobody touched for 15 minutes (its server restarted) is finished again, claimed
 * atomically so two replicas never run it together; an `uploading` session opened more than two days ago is aborted
 * (parts sent to the objects host never touch this server, so the age runs from creation; 5 GB at 1 Mbit/s is ~11 h).
 */
export async function sweepUploadSessions(db, { store = fileStorage(), uploadsDir, log = console } = {}) {
  const stuck = await db.query(
    `UPDATE storage_upload_sessions SET updated_at = now() WHERE id IN (
       SELECT id FROM storage_upload_sessions WHERE state = 'processing' AND updated_at < now() - interval '15 minutes' LIMIT 5
     ) RETURNING id`);
  for (const r of stuck.rows) await finishUpload(db, r.id, { store, uploadsDir, log });
  const idle = await db.query("SELECT id, user_id FROM storage_upload_sessions WHERE state = 'uploading' AND created_at < now() - interval '48 hours' LIMIT 50");
  for (const r of idle.rows) await abortUploadSession(db, { userId: r.user_id, id: r.id }, { store }).catch(() => {});
  return { resumed: stuck.rowCount, aborted: idle.rowCount };
}

export function startUploadSessionSweeps(db, { uploadsDir, everyMs = 5 * 60 * 1000, log = console } = {}) {
  const timer = setInterval(() => sweepUploadSessions(db, { uploadsDir, log }).catch((e) => log.warn?.('[storage/uploads] sweep:', e.message)), everyMs);
  timer.unref?.();
  return timer;
}
