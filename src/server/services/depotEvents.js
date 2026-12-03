/**
 * XENO Depot's event feed, received here (xeno-depot/docs/decisions/0001-depot-foundation.md §7).
 *
 * Depot POSTs each event to /api/depot/events, signed the way XENO Tasks signs its own webhooks, so one verifier shape
 * serves the ecosystem:
 *   X-Xeno-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256(secret, "<t>.<raw body>")>
 *   X-Xeno-Delivery:  <the event's id>            (optional; the envelope's own `id` is what de-duplicates)
 * The secret is DEPOT_EVENTS_SECRET, shared with Depot. It may hold several secrets separated by commas, so the secret
 * can be rotated without dropping events: add the new one here, switch Depot, then remove the old one. Unset → every
 * delivery is refused (fail closed).
 *
 * The signature is checked over the RAW bytes before anything is parsed. A verified envelope goes to the consumers
 * this platform hosts — today the Index release record (recordDepotEvent, vendored from xeno-index) — and nothing in
 * the envelope is trusted beyond its shape. An envelope version this build does not know answers 422 (§7: a breaking
 * change ships as v: 2 beside v: 1).
 */
import crypto from 'node:crypto';
import { recordDepotEvent } from './releaseRecord.js';
import { withTransaction } from './chatProjectAuthority.js';
import { depotOrigin } from './depotAuthority.js';
import { UUID_RE } from '../utils/workspaceContext.js';

export const SIGNATURE_TOLERANCE_SECONDS = 300;
const REVIEW_EVENT_TYPES = new Set([
  'depot.review.opened',
  'depot.review.updated',
  'depot.review.merged',
  'depot.review.closed',
]);
const TASK_KEY_RE = /(?<![A-Za-z0-9])T-(\d+)(?![0-9])/gi;
const AUTO_REVIEW_FROM = new Set(['raised', 'todo', 'in_progress']);
const TERMINAL_TASK_STATUSES = new Set(['done', 'wont_do']);

export function extractTaskNumbers(...texts) {
  const nums = new Set();
  for (const text of texts) {
    if (typeof text !== 'string' || !text) continue;
    for (const m of text.matchAll(TASK_KEY_RE)) {
      const n = Number(m[1]);
      if (Number.isSafeInteger(n) && n > 0) nums.add(n);
    }
  }
  return [...nums];
}

function escapeLike(s) {
  return String(s || '').replace(/[\\%_]/g, '\\$&');
}

function cleanText(s, max = 300) {
  return String(s || '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, max);
}

/**
 * XENO Tasks consumer for Depot review lifecycle events (phase3-tasks-review-links).
 * Matches `T-<n>` references in review title/body/source_branch within the event's workspace
 * plus any tasks already linked to the same `(repo_id, review_id)`. Strict idempotency by `evt.id`.
 */
export async function recordDepotTaskEvent(db, evt, { env = process.env } = {}) {
  const type = typeof evt?.type === 'string' ? evt.type : '';
  if (!REVIEW_EVENT_TYPES.has(type)) return { ignored: true, type };
  const data = evt.data && typeof evt.data === 'object' ? evt.data : {};
  const repoId = typeof evt.repo_id === 'string' && evt.repo_id.trim() ? evt.repo_id.trim() : null;
  const reviewId = typeof data.review_id === 'string' && data.review_id.trim() ? data.review_id.trim() : null;
  const workspaceId = typeof evt.workspace_id === 'string' && UUID_RE.test(evt.workspace_id) ? evt.workspace_id : null;
  const evtId = typeof evt.id === 'string' && evt.id.trim() ? evt.id.trim() : null;
  if (!repoId || !reviewId || !workspaceId) {
    return { ignored: false, matched: 0, updated: [], skipped: 0 };
  }

  const reviewTag = `[depot-review:${repoId}:${reviewId}]`;
  const evtTag = evtId ? `[depot-event:${evtId}]` : null;
  const numbers = extractTaskNumbers(data.title, data.body, data.source_branch);

  // Resolve tasks inside this workspace: either referenced by T-<n> in this payload or previously linked to this review.
  const reviewPattern = `%${escapeLike(reviewTag)}%`;
  const candidateRows = (await db.query(
    `SELECT DISTINCT t.id, t.number, t.status
       FROM tasks t
       LEFT JOIN chat_projects p ON p.id = t.project_id
       LEFT JOIN workspaces w ON w.id::text = $1
      WHERE (
              (t.project_id IS NOT NULL AND p.workspace_id::text = $1)
              OR (t.project_id IS NULL AND w.owner_user_id IS NOT NULL AND t.owner_user_id = w.owner_user_id)
            )
        AND (
              (cardinality($2::bigint[]) > 0 AND t.number = ANY($2::bigint[]))
              OR EXISTS (
                SELECT 1 FROM task_events te
                 WHERE te.task_id = t.id AND te.note LIKE $3 ESCAPE '\\'
              )
            )
      ORDER BY t.number ASC`,
    [workspaceId, numbers, reviewPattern],
  )).rows;

  if (!candidateRows.length) return { ignored: false, matched: 0, updated: [], skipped: 0 };

  let origin = 'https://depot.xenosystem.ai';
  try { origin = depotOrigin(env); } catch { /* default */ }
  const reviewUrl = `${origin}/w/${workspaceId}/repos/${encodeURIComponent(repoId)}/reviews/${encodeURIComponent(reviewId)}`;
  const reviewNum = Number.isInteger(Number(data.number)) && Number(data.number) > 0 ? `#${Number(data.number)}` : reviewId;
  const title = cleanText(data.title, 200);
  const rev = cleanText(data.rev || data.head_rev, 80);
  const tags = evtTag ? `${reviewTag} ${evtTag}` : reviewTag;

  const updated = [];
  let skipped = 0;

  for (const cand of candidateRows) {
    const res = await withTransaction(db, async (tx) => {
      const task = (await tx.query('SELECT id, number, status FROM tasks WHERE id = $1 FOR UPDATE', [cand.id])).rows[0];
      if (!task) return { skipped: true };

      if (evtTag) {
        const dup = (await tx.query(
          `SELECT 1 FROM task_events WHERE task_id = $1 AND note LIKE $2 ESCAPE '\\' LIMIT 1`,
          [task.id, `%${escapeLike(evtTag)}%`],
        )).rows.length > 0;
        if (dup) return { skipped: true };
      }

      let commentLine;
      let nextStatus = null;
      if (type === 'depot.review.opened') {
        commentLine = `Depot review ${reviewNum} opened (${repoId})${title ? `: ${title}` : ''}`;
        if (AUTO_REVIEW_FROM.has(task.status)) nextStatus = 'in_review';
      } else if (type === 'depot.review.updated') {
        commentLine = `Depot review ${reviewNum} updated (${repoId})${rev ? ` (${rev})` : ''}${title ? `: ${title}` : ''}`;
      } else if (type === 'depot.review.merged') {
        commentLine = `Depot review ${reviewNum} merged (${repoId})${rev ? ` at ${rev}` : ''}${title ? `: ${title}` : ''}`;
        if (!TERMINAL_TASK_STATUSES.has(task.status)) nextStatus = 'done';
      } else {
        commentLine = `Depot review ${reviewNum} closed (${repoId})${title ? `: ${title}` : ''}`;
      }

      const commentNote = `${commentLine}\n${reviewUrl}\n${tags}`.slice(0, 20000);
      await tx.query(
        `INSERT INTO task_events (task_id, actor_id, actor_kind, kind, note)
         VALUES ($1, NULL, 'service', 'comment', $2)`,
        [task.id, commentNote],
      );

      if (nextStatus && nextStatus !== task.status) {
        if (nextStatus === 'done') {
          await tx.query(
            `UPDATE tasks SET status = 'done', updated_at = now(), closed_at = COALESCE(closed_at, now()) WHERE id = $1`,
            [task.id],
          );
        } else {
          await tx.query(
            `UPDATE tasks SET status = $2, updated_at = now() WHERE id = $1`,
            [task.id, nextStatus],
          );
        }
        const statusNote = `Depot review ${reviewNum} (${repoId}) moved task from ${task.status} to ${nextStatus}\n${tags}`.slice(0, 20000);
        await tx.query(
          `INSERT INTO task_events (task_id, actor_id, actor_kind, kind, from_value, to_value, note)
           VALUES ($1, NULL, 'service', 'status', $2, $3, $4)`,
          [task.id, task.status, nextStatus, statusNote],
        );
      }

      return { skipped: false, key: `T-${task.number}`, taskId: String(task.id), from: task.status, to: nextStatus || task.status };
    });

    if (res.skipped) skipped += 1;
    else updated.push({ key: res.key, taskId: res.taskId, from: res.from, to: res.to });
  }

  return { ignored: false, matched: candidateRows.length, updated, skipped };
}

export class DepotEventError extends Error {
  constructor(code, status, message) { super(message || code); this.code = code; this.status = status; }
}

export function eventSecrets(env = process.env) {
  return String(env.DEPOT_EVENTS_SECRET || '').split(',').map((s) => s.trim()).filter((s) => s.length >= 32);
}

/** What Depot sends. Exported for Depot's own tests and for ours. */
export function signDepotEvent(secret, raw, t = Math.floor(Date.now() / 1000)) {
  const body = Buffer.isBuffer(raw) ? raw : Buffer.from(String(raw), 'utf8');
  return `t=${t},v1=${crypto.createHmac('sha256', secret).update(`${t}.`).update(body).digest('hex')}`;
}

/** True when `header` is a valid signature of `raw` by one of `secrets`, made within the tolerance window. */
export function verifyDepotSignature({ header, raw, secrets, now = Date.now() }) {
  const parts = Object.fromEntries(String(header || '').split(',').map((p) => p.trim().split('=')).filter((kv) => kv.length === 2));
  const t = Number(parts.t);
  if (!Number.isInteger(t) || !/^[0-9a-f]{64}$/.test(String(parts.v1 || ''))) return false;
  if (Math.abs(now / 1000 - t) > SIGNATURE_TOLERANCE_SECONDS) return false;
  const got = Buffer.from(parts.v1, 'hex');
  return secrets.some((s) => {
    const want = Buffer.from(signDepotEvent(s, raw, t).split('v1=')[1], 'hex');
    return want.length === got.length && crypto.timingSafeEqual(want, got);
  });
}

/** Verify, parse, and hand the envelope to the consumers. Returns what each consumer did. */
export async function receiveDepotEvent(db, { raw, signature, env = process.env, now = Date.now() }) {
  const secrets = eventSecrets(env);
  if (!secrets.length) throw new DepotEventError('events_not_configured', 503, 'Depot events are not configured on this platform');
  const body = Buffer.isBuffer(raw) ? raw : Buffer.from(String(raw ?? ''), 'utf8');
  if (!verifyDepotSignature({ header: signature, raw: body, secrets, now })) throw new DepotEventError('bad_signature', 401, 'Signature does not verify');
  let evt;
  try { evt = JSON.parse(body.toString('utf8')); } catch { throw new DepotEventError('invalid_event', 400, 'The body is not JSON'); }
  if (!evt || typeof evt !== 'object' || Array.isArray(evt)) throw new DepotEventError('invalid_event', 400, 'An event is a JSON object');
  if (evt.v !== 1) throw new DepotEventError('unsupported_event_version', 422, `Depot event version ${evt.v} is not supported`);
  const index = await recordDepotEvent(db, evt);
  const tasks = await recordDepotTaskEvent(db, evt, { env });
  return { id: typeof evt.id === 'string' ? evt.id : null, type: evt.type, consumers: { index, tasks } };
}
