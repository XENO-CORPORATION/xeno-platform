/**
 * XENO Tasks (codename Telos) — the shared work tracker for people and agents. Product spec: xeno-tasks/SPEC.md.
 *
 * WHO SEES A TASK
 *   in a project → whoever the project's relationship rows let view the project (the same check the project uses);
 *   with no project → its owner, its reporter and its assignee.
 *   Anyone else is told it does not exist (404).
 *
 * WHO MOVES IT (SPEC §3) — one state machine for everyone:
 *   raised → todo | in_progress | wont_do          triage: project editor (personal: the owner)
 *   todo ↔ in_progress ↔ blocked, → in_review      the assignee or an editor
 *   in_progress → done                             the assignee or an editor, only when no review is required
 *   in_review → done                               the reviewer or a project admin — never the assignee
 *   in_review → in_progress                        the reviewer or an editor (changes asked)
 *   done → todo, wont_do → raised (reopen)         an editor or the reporter
 *
 * Every change is a row in task_events. Agents are principals like people (actor_kind 'agent'): they may raise,
 * claim, move and comment, never accept their own work.
 */
import crypto from 'node:crypto';
import * as inbox from './inbox.js';
import { assertAvailableOrOverridden, workspaceOfProject, AwayError } from './workforceAvailability.js';
import { check, writeTuples } from '../utils/authzReBAC.js';
import { createAgent, DEFAULT_AGENT_CAP } from './agentIdentity.js';
import * as agentAccess from './agentAccess.js';
import { readinessOf, closesLoop } from './orchestratorEngine.js';
// agent-identity errors carry statusCode; Tasks errors carry status
const asTaskError = (e) => (e && e.code && (e.status || e.statusCode) ? new TaskError(e.message, e.code, e.status || e.statusCode) : e);
// MCP sign-in agents (one per app name, reused) may go past the general cap by this much, so a person who
// already runs several agents can still connect an agent CLI
const MCP_AGENT_HEADROOM = 5;
import { assertSafeEndpointUrl, safeRequest } from '../utils/safeEndpoint.js';

// Lazy-cached workspace SSE emitter (avoids circular static import with commandCenter.js).
let _emitWorkspaceEvent = null;
async function emitTaskDirty(taskRow, actorId, source) {
  try {
    if (!_emitWorkspaceEvent) {
      const mod = await import('./commandCenter.js');
      _emitWorkspaceEvent = mod.emitWorkspaceEvent;
    }
    const recipients = new Set(
      [actorId, taskRow?.owner_user_id, taskRow?.assignee_id, taskRow?.reviewer_id, taskRow?.delegate_id]
        .filter(Boolean)
        .map(String),
    );
    const ref = taskRow?.number ? `T-${taskRow.number}` : null;
    for (const uid of recipients) {
      _emitWorkspaceEvent(uid, { type: 'command_center_dirty', source, ref });
    }
  } catch { /* non-blocking real-time hint */ }
}

export class TaskError extends Error {
  constructor(message, code, status = 400) { super(message); this.code = code; this.status = status; }
}
export const STATUSES = ['raised', 'todo', 'in_progress', 'blocked', 'in_review', 'done', 'wont_do'];
export const KINDS = ['task', 'bug', 'feature', 'question'];
export const PRIORITIES = ['none', 'low', 'medium', 'high', 'urgent'];
const SOURCES = ['manual', 'chat', 'forum_ticket', 'forum_thread', 'agent', 'mail'];
const AREA = /^[a-z][a-z0-9_-]{0,39}$/, UUID = /^[0-9a-f-]{36}$/i;
const MOVES = {
  raised: ['todo', 'in_progress', 'wont_do'],
  todo: ['in_progress', 'blocked', 'wont_do', 'raised'],
  in_progress: ['blocked', 'in_review', 'todo', 'done', 'wont_do'],
  blocked: ['in_progress', 'todo', 'wont_do'],
  in_review: ['done', 'in_progress'],
  done: ['todo'],
  wont_do: ['raised'],
};
export const allowedMoves = (status) => MOVES[status] || [];
const kindOf = (p) => (p.kind === 'agent' ? 'agent' : p.kind === 'service' ? 'service' : 'human');
const text = (v, field, max, required = true) => { const s = String(v ?? '').trim(); if (required && !s) throw new TaskError(`${field} is required`, `${field}_required`); if (s.length > max) throw new TaskError(`${field} is longer than ${max} characters`, `${field}_too_long`); return s; };
const oneOf = (v, list, field, d) => { if (v == null || v === '') return d; if (!list.includes(v)) throw new TaskError(`Unknown ${field}`, `invalid_${field}`); return v; };
const keyToNumber = (key) => { const m = /^T-(\d{1,15})$/i.exec(String(key || '').trim()); return m ? m[1] : null; };

const rel = async (db, userId, projectId, relation) => (await check(db, { object: `project:${projectId}`, relation, subject: `user:${userId}` })).allowed;
/** Who RAISED this task, as the person accountable for it: the reporter, or — when an agent raised it — the agent's
 *  human owner (an agent acts for a person and is never the owner of record). */
async function creatorOf(db, t) {
  if (t.reporter_kind !== 'agent') return t.reporter_id ? String(t.reporter_id) : null;
  const o = (await db.query('SELECT owner_user_id FROM agent_identities WHERE user_id = $1', [t.reporter_id])).rows[0];
  return o ? String(o.owner_user_id) : null;
}
/**
 * What this caller may do to this task.
 *   view    see it
 *   edit    a project editor — TRIAGE only (accepting a raised task into the project's To do)
 *   admin   a project admin
 *   creator raised it (or owns the agent that did)
 *   manage  THE TASK IS ITS CREATOR'S (owner, 2026-10-14): only the creator edits it, assigns it, accepts it, closes it,
 *           reopens it or deletes it. Everyone else on the project can claim it, work it and send it back for review.
 *           A project admin may stand in — a task must not be stranded when its creator leaves — and every act is
 *           recorded in the task's history with who did it.
 */
async function standing(db, me, t) {
  const creator = (await creatorOf(db, t)) === String(me.id);
  if (t.project_id) {
    const view = await rel(db, me.id, t.project_id, 'viewer');
    if (!view) return String(t.delegate_id || '') === String(me.id) ? { view: true, edit: false, admin: false, creator: false, manage: false } : { view: false };
    const edit = await rel(db, me.id, t.project_id, 'editor'), admin = edit && await rel(db, me.id, t.project_id, 'admin');
    return { view, edit, admin, creator, manage: creator || admin };
  }
  const own = String(t.owner_user_id) === String(me.id) || creator;
  const involved = own || String(t.assignee_id) === String(me.id) || String(t.reviewer_id) === String(me.id) || String(t.delegate_id || '') === String(me.id);
  return { view: involved, edit: own, admin: own, creator: own, manage: own };
}

/**
 * WHO MAY INTERACT WITH A TASK (owner, 2026-10-23): "when somebody enters a task he should be able to interact with
 * it — comment, copy for agent and what not — only when he took the task or it was assigned to him; otherwise he
 * should not be able to interact with the task."
 *   read     anyone who can see it (standing().view)
 *   take     anyone who can see it, while it is open and nobody holds it (claimTask)
 *   work     the assignee (taking it makes you the assignee), the agent it is delegated to (acting for that
 *            assignee), and whoever manages it — its creator, or a project admin standing in so a task is never
 *            orphaned. Comment, images, sub-tasks, links, folders, working moves, copy for agent / hand to an agent.
 *   review   the named reviewer: the review moves (accept / ask for changes, movesFor) and review comments
 * Everyone else reads it and may take it, or ask to be assigned (requestAssignment). The same check answers REST,
 * MCP and the screens, and `can` tells a screen exactly what the server will accept.
 */
export const NOT_YOURS = 'Take this task or ask to be assigned to work on it.';
const isMe = (me, id) => !!id && String(id) === String(me.id);
const worksOn = (me, t) => isMe(me, t.assignee_id) || isMe(me, t.delegate_id);
const mayWork = (me, t, s) => !!(s && (s.manage || worksOn(me, t)));
const mayComment = (me, t, s) => mayWork(me, t, s) || isMe(me, t.reviewer_id);
const mayTake = (me, t) => !['done', 'wont_do'].includes(t.status) && (kindOf(me) === 'agent' ? !t.delegate_id : !t.assignee_id);
const canFor = (me, t, s) => ({ ...s, moves: movesFor(me, t, s), attach: mayAttach(me, t, s), del: mayDelete(me, t, s), work: mayWork(me, t, s), comment: mayComment(me, t, s), take: mayTake(me, t), review: isMe(me, t.reviewer_id) && t.status === 'in_review' });

const SELECT = `SELECT t.*, COALESCE(t.area, (SELECT p.area FROM chat_projects p WHERE p.id = t.project_id)) AS effective_area,
  (SELECT p.name FROM chat_projects p WHERE p.id = t.project_id) AS project_name,
  COALESCE(ru.display_name, ru.username) AS reporter_name, COALESCE(au.display_name, au.username) AS assignee_name, COALESCE(vu.display_name, vu.username) AS reviewer_name,
  EXISTS (SELECT 1 FROM agent_identities ai WHERE ai.user_id = t.assignee_id) AS assignee_is_agent,
  COALESCE(du.display_name, du.username) AS delegate_name,
  (SELECT row_to_json(x) FROM (SELECT s.state, s.last_note, s.updated_at FROM task_agent_sessions s WHERE s.task_id = t.id AND s.agent_user_id = t.delegate_id) x) AS session_row,
  (SELECT row_to_json(x) FROM (SELECT l.agent_user_id, l.run_id, l.expires_at, l.heartbeat_at FROM task_claim_leases l WHERE l.task_id = t.id) x) AS lease_row,
  (SELECT 'T-' || p.number FROM tasks p WHERE p.id = t.parent_id AND p.deleted_at IS NULL) AS parent_key,
  (SELECT p.title FROM tasks p WHERE p.id = t.parent_id AND p.deleted_at IS NULL) AS parent_title,
  (SELECT count(*)::int FROM tasks c WHERE c.parent_id = t.id AND c.deleted_at IS NULL) AS child_count,
  (SELECT count(*)::int FROM tasks c WHERE c.parent_id = t.id AND c.deleted_at IS NULL AND c.status IN ('done', 'wont_do')) AS child_done
  FROM tasks t LEFT JOIN users ru ON ru.id = t.reporter_id LEFT JOIN users au ON au.id = t.assignee_id LEFT JOIN users vu ON vu.id = t.reviewer_id
  LEFT JOIN users du ON du.id = t.delegate_id`;
const person = (id, name, agent = false) => (id ? { id: String(id), name: name || 'Someone', kind: agent ? 'agent' : 'human' } : null);
function shape(t, s, events, files, extra) {
  return {
    key: `T-${t.number}`, id: t.id, number: Number(t.number), title: t.title, body: t.body, kind: t.kind, status: t.status, priority: t.priority,
    project: t.project_id ? { id: t.project_id, name: t.project_name || 'Project' } : null, milestoneId: t.milestone_id || null, area: t.effective_area || null,
    reporter: person(t.reporter_id, t.reporter_name, t.reporter_kind === 'agent'), assignee: person(t.assignee_id, t.assignee_name, t.assignee_is_agent), reviewer: person(t.reviewer_id, t.reviewer_name),
    delegate: person(t.delegate_id, t.delegate_name, true),
    lease: t.lease_row ? { agentId: String(t.lease_row.agent_user_id), runId: t.lease_row.run_id, expiresAt: t.lease_row.expires_at, heartbeatAt: t.lease_row.heartbeat_at } : null, session: t.session_row ? { state: t.session_row.state, note: t.session_row.last_note, updatedAt: t.session_row.updated_at } : null,
    reviewRequired: t.review_required, labels: t.labels || [], dueAt: t.due_at, source: t.source, sourceRef: t.source_ref, conversationId: t.conversation_id,
    createdAt: t.created_at, updatedAt: t.updated_at, closedAt: t.closed_at,
    parent: t.parent_key ? { key: t.parent_key, title: t.parent_title } : null, subtasks: { total: Number(t.child_count || 0), done: Number(t.child_done || 0) },
    ...(extra || {}),
    ...(s ? { can: { edit: !!s.manage, creator: !!s.creator, triage: !!s.edit, moves: s.moves || [], attach: !!s.attach, delete: !!s.del, work: !!s.work, comment: !!s.comment, take: !!s.take, review: !!s.review } } : {}),
    ...(files ? { attachments: files.map((a) => ({ id: a.id, filename: a.filename, mime: a.mime, size: a.size_bytes, at: a.created_at, uploader: person(a.uploader_id, a.uploader_name) })) } : {}),
    ...(events ? { events: events.map((e) => ({ id: e.id, kind: e.kind, field: e.field || null, from: e.from_value, to: e.to_value, fromName: e.from_name || null, toName: e.to_name || null, note: e.removed_at ? null : e.note, ...(e.data ? { data: e.data } : {}), at: e.created_at, editedAt: e.edited_at || null, removed: !!e.removed_at, actor: person(e.actor_id, e.actor_name, e.actor_kind === 'agent') })) } : {}),
  };
}
async function loadByKey(db, key) { const n = keyToNumber(key); if (!n) return null; return (await db.query(`${SELECT} WHERE t.number = $1 AND t.deleted_at IS NULL`, [n])).rows[0] || null; }
/** Task folders (taskFolders.js) grant access to whoever works a task; after anything that changes who that is or
 *  whether the task is open, their access is reconciled. Loaded lazily: taskFolders imports this module. */
async function folderAccess(db, taskId) {
  const has = (await db.query('SELECT 1 FROM task_folders WHERE task_id = $1 LIMIT 1', [taskId]).catch(() => ({ rows: [] }))).rows.length;
  if (!has) return;
  const { reconcileTask } = await import('./taskFolders.js');
  await reconcileTask(db, taskId);
}
async function readable(db, me, key) { const t = await loadByKey(db, key), s = t ? await standing(db, me, t) : null; if (!s || !s.view) throw new TaskError('Task not found', 'task_not_found', 404); return { t, s }; }
const event = (db, t, me, kind, from, to, note, field = null, data = null) => db.query('INSERT INTO task_events (task_id, actor_id, actor_kind, kind, from_value, to_value, note, field, data) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id', [t.id, me.id, kindOf(me), kind, from ?? null, to ?? null, note ?? null, field, data]);
/**
 * The moves this caller may make from the task's current status (the creator owns the task — see standing()).
 *   triage (raised → to do)           a project editor; the creator may also withdraw it (→ won't do)
 *   working moves, send for review    whoever is working on it, or the creator / an admin
 *   accept (→ done)                   the creator. Never the person who did the work, unless the creator did it
 *                                     themselves; an explicitly named reviewer accepts when review is required.
 *   ask for changes                   the reviewer or the creator (or the worker taking it back)
 *   won't do, reopen                  the creator (or an admin)
 */
function movesFor(me, t, s) {
  const worker = String(t.assignee_id) === String(me.id) || String(t.delegate_id || '') === String(me.id), reviewer = String(t.reviewer_id) === String(me.id);
  const accept = t.review_required && t.reviewer_id ? (reviewer || s.admin) && !worker : s.creator || ((reviewer || s.admin) && !worker);
  return allowedMoves(t.status).filter((to) => {
    if (t.status === 'raised') return to === 'wont_do' ? s.edit || s.manage : s.edit;
    if (to === 'wont_do' || t.status === 'done' || t.status === 'wont_do') return s.manage;
    if (to === 'done') return t.status === 'in_review' ? accept : !t.review_required && (s.creator || (s.admin && !worker));
    if (t.status === 'in_review') return reviewer || s.manage || worker;
    return worker || s.manage;
  });
}

async function assertAssignable(db, userId, projectId) {
  if (!UUID.test(String(userId))) throw new TaskError('That person was not found', 'assignee_not_found', 404);
  const u = (await db.query('SELECT id FROM users WHERE id = $1', [userId])).rows[0];
  if (!u) throw new TaskError('That person was not found', 'assignee_not_found', 404);
  if (projectId && !(await rel(db, userId, projectId, 'viewer'))) throw new TaskError('They cannot see this project. Share it with them first.', 'assignee_without_access', 409);
}

/** Time off (People): assigning or delegating to someone away needs a PERSON's explicit overrideAway. Yourself: never asked. */
async function assertNotAway(db, me, userId, projectId, override) {
  if (!userId || String(userId) === String(me.id)) return;
  try { await assertAvailableOrOverridden(db, { workspaceId: await workspaceOfProject(db, projectId), principalId: userId, actorKind: kindOf(me), override: override === true }); }
  catch (e) { if (e instanceof AwayError) throw new TaskError(e.message, e.code, e.status); throw e; }
}

/** Called after a task moves to done, in registration order (a service registers once at load). */
const TASK_DONE_HOOKS = [];
export function onTaskDone(fn) { if (typeof fn === 'function' && !TASK_DONE_HOOKS.includes(fn)) TASK_DONE_HOOKS.push(fn); }
const TASK_TRANSITION_HOOKS = [];
export function onTaskTransition(fn) { if (typeof fn === 'function' && !TASK_TRANSITION_HOOKS.includes(fn)) TASK_TRANSITION_HOOKS.push(fn); }

export async function createTask(db, me, input = {}) {
  let projectId = input.projectId || null, parent = null;
  if (input.parentId || input.parentKey) {
    parent = await parentFor(db, me, input.parentKey || input.parentId);
    if (projectId && String(parent.project_id || '') !== String(projectId)) throw new TaskError('A sub-task lives in the same project as its parent', 'parent_elsewhere', 409);
    projectId = parent.project_id || null;
  }
  if (projectId) { if (!UUID.test(String(projectId)) || !(await rel(db, me.id, projectId, 'viewer'))) throw new TaskError('Project not found', 'project_not_found', 404); }
  const area = projectId ? null : parent ? (parent.area || null) : (input.area == null || input.area === '' ? null : String(input.area));
  if (area && !AREA.test(area)) throw new TaskError('Unknown area', 'invalid_area');
  let delegateAfter = input.delegateId || null;
  if (input.assigneeId && await isAgent(db, input.assigneeId)) { delegateAfter = input.assigneeId; input = { ...input, assigneeId: kindOf(me) === 'human' ? me.id : null }; }
  if (input.assigneeId) await assertAssignable(db, input.assigneeId, projectId);
  await assertNotAway(db, me, input.assigneeId, projectId, input.overrideAway);
  await assertNotAway(db, me, delegateAfter, projectId, input.overrideAway);
  if (input.reviewerId) await assertAssignable(db, input.reviewerId, projectId);
  const review = !!input.reviewRequired;
  if (review && !input.reviewerId) throw new TaskError('Name a reviewer when review is required', 'reviewer_required');
  const labels = Array.isArray(input.labels) ? input.labels.map((l) => String(l).trim().toLowerCase()).filter(Boolean).slice(0, 20).map((l) => l.slice(0, 40)) : [];
  const due = input.dueAt ? new Date(input.dueAt) : null; if (due && Number.isNaN(due.getTime())) throw new TaskError('dueAt must be a date', 'invalid_due');
  const row = (await db.query(
    `INSERT INTO tasks (title, body, kind, priority, project_id, area, owner_user_id, reporter_id, reporter_kind, assignee_id, reviewer_id, review_required, labels, due_at, source, source_ref, conversation_id, parent_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) RETURNING *`,
    [text(input.title, 'title', 300), text(input.body, 'body', 50000, false), oneOf(input.kind, KINDS, 'kind', 'task'), oneOf(input.priority, PRIORITIES, 'priority', 'none'), projectId, area,
     projectId ? null : (parent && parent.owner_user_id ? parent.owner_user_id : me.id), me.id, kindOf(me), input.assigneeId || null, input.reviewerId || null, review, labels, due, oneOf(input.source, SOURCES, 'source', kindOf(me) === 'agent' ? 'agent' : 'manual'),
     input.sourceRef ? String(input.sourceRef).slice(0, 200) : null, input.conversationId && UUID.test(String(input.conversationId)) ? input.conversationId : null, parent ? parent.id : null])).rows[0];
  // a personal sub-task belongs to the parent's owner (set at insert: D-5, a task's owner never changes afterwards)
  await event(db, row, me, 'created', null, 'raised', null);
  if (input.assigneeId) await event(db, row, me, 'assigned', null, String(input.assigneeId), null);
  if (parent) await event(db, parent, me, 'parent', null, `T-${row.number}`, row.title);
  const full = await loadByKey(db, `T-${row.number}`);
  await watch(db, row.id, me.id);
  if (input.assigneeId) { await watch(db, row.id, input.assigneeId); await notifyUsers(db, full, me, [input.assigneeId], 'assigned', `${actorName(me)} assigned it to you`); }
  if (input.reviewerId) await watch(db, row.id, input.reviewerId);
  await mentionPass(db, full, me, '', row.body);
  if (delegateAfter) await applyDelegate(db, me, full, await standing(db, me, full), delegateAfter);
  // Dev › Automate & Overview live SSE: workspace workflows listening for task.created hear it (never throws)
  await (await import('./xenoWorkflow.js')).onTaskCreated(db, { task: row, actorId: me.id });
  await emitTaskDirty(row, me.id, 'task_created');
  return getTask(db, me, `T-${row.number}`);
}

export async function getTask(db, me, key) {
  const { t, s } = await readable(db, me, key);
  const events = (await db.query(`SELECT e.*, COALESCE(u.display_name, u.username) AS actor_name,
      CASE WHEN e.kind IN ('assigned', 'delegated') OR e.field = 'reviewer' THEN (SELECT COALESCE(x.display_name, x.username) FROM users x WHERE x.id::text = e.from_value) END AS from_name,
      CASE WHEN e.kind IN ('assigned', 'delegated') OR e.field = 'reviewer' THEN (SELECT COALESCE(x.display_name, x.username) FROM users x WHERE x.id::text = e.to_value) END AS to_name
    FROM task_events e LEFT JOIN users u ON u.id = e.actor_id WHERE e.task_id = $1 ORDER BY e.created_at, e.id`, [t.id])).rows;
  const files = (await db.query(`SELECT a.id, a.filename, a.mime, a.size_bytes, a.created_at, a.uploader_id, COALESCE(u.display_name, u.username) AS uploader_name FROM task_attachments a LEFT JOIN users u ON u.id = a.uploader_id WHERE a.task_id = $1 ORDER BY a.created_at, a.id`, [t.id])).rows;
  // the Storage folders its work lives in (taskFolders.js): name, path and the address to open; the reader's own
  // access to them is Storage's check, which the link grants to whoever works the task
  const folders = (await db.query(`SELECT tf.folder_id, tf.role, f.name FROM task_folders tf JOIN storage_folders f ON f.id = tf.folder_id WHERE tf.task_id = $1 ORDER BY tf.created_at`, [t.id]).catch(() => ({ rows: [] }))).rows
    .map((r) => ({ id: String(r.folder_id), name: r.name, role: r.role, url: `/workspace/storage/f/${r.folder_id}` }));
  return { ...shape(t, canFor(me, t, s), events, files, await extrasFor(db, me, t, s)), folders };
}

/** Tasks the caller can see. Filters: area (id | 'none'), projectId, status (one or a comma list), assignee ('me' | 'none' | id), q. */
export async function listTasks(db, me, f = {}) {
  const params = [me.id], where = [];
  // visible: in a project the caller can view, or personal and involving the caller
  where.push('t.deleted_at IS NULL');
  where.push(`(
    (t.project_id IS NULL AND (t.owner_user_id = $1 OR t.reporter_id = $1 OR t.assignee_id = $1 OR t.reviewer_id = $1))
    OR (t.project_id IS NOT NULL AND t.project_id::text IN (SELECT object_id FROM relationship_tuples WHERE object_type = 'project' AND subject_type = 'user' AND subject_id = $1::text)) OR t.delegate_id = $1)`);
  const EFF = `COALESCE(t.area, (SELECT p.area FROM chat_projects p WHERE p.id = t.project_id))`;
  if (f.area === 'none') where.push(`${EFF} IS NULL`); else if (f.area) { if (!AREA.test(String(f.area))) throw new TaskError('Unknown area', 'invalid_area'); params.push(String(f.area)); where.push(`${EFF} = $${params.length}`); }
  if (f.projectId) { if (!UUID.test(String(f.projectId))) throw new TaskError('Project not found', 'project_not_found', 404); params.push(f.projectId); where.push(`t.project_id = $${params.length}`); }
  if (f.status) { const st = String(f.status).split(',').filter(Boolean); if (st.some((x) => !STATUSES.includes(x))) throw new TaskError('Unknown status', 'invalid_status'); params.push(st); where.push(`t.status = ANY($${params.length}::text[])`); }
  if (f.delegate === 'me') where.push('t.delegate_id = $1');
  // an agent is never the assignee: its "assigned to me" is the work delegated to it
  if (f.assignee === 'me') where.push(kindOf(me) === 'agent' ? 't.delegate_id = $1' : 't.assignee_id = $1'); else if (f.assignee === 'none') where.push('t.assignee_id IS NULL'); else if (f.assignee) { if (!UUID.test(String(f.assignee))) throw new TaskError('Unknown assignee', 'invalid_assignee'); params.push(f.assignee); where.push(`t.assignee_id = $${params.length}`); }
  if (f.q && String(f.q).trim()) { params.push(`%${String(f.q).trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`); where.push(`(t.title ILIKE $${params.length} ESCAPE '\\' OR t.body ILIKE $${params.length} ESCAPE '\\')`); }
  const limit = Math.min(Math.max(parseInt(f.limit, 10) || 200, 1), 500);
  const rows = (await db.query(`${SELECT} WHERE ${where.join(' AND ')} ORDER BY CASE t.priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 WHEN 'low' THEN 3 ELSE 4 END, t.updated_at DESC LIMIT ${limit}`, params)).rows;
  // a project row being present does not prove the caller may VIEW it (a relation like 'blocked' could exist): re-check
  // each row carries what the caller may do with it (moves, attach, delete), so a board's right-click menu offers
  // exactly what the server will accept; standing is computed once per project, not once per task
  const out = [], byProject = new Map();
  for (const t of rows) {
    let s;
    if (t.project_id && String(t.delegate_id || '') !== String(me.id)) { if (!byProject.has(t.project_id)) byProject.set(t.project_id, await standing(db, me, t)); const p = byProject.get(t.project_id); if (!p.view) continue;
      // the project's part is shared; who CREATED this task is not (a cached creator made every row of a project carry
      // the first row's edit rights)
      const creator = (await creatorOf(db, t)) === String(me.id); s = { ...p, creator, manage: creator || p.admin }; }
    else s = await standing(db, me, t);
    out.push(shape(t, canFor(me, t, s)));
  }
  return out;
}

export async function updateTask(db, me, key, input = {}) { // eslint-disable-line no-param-reassign
  const { t, s } = await readable(db, me, key);
  const mine = String(t.assignee_id) === String(me.id) || String(t.delegate_id || '') === String(me.id);
  // the worker may hand it back (unassign themselves) and nothing else; every other change is the creator's
  const handBack = mine && Object.keys(input).every((k) => k === 'assigneeId') && input.assigneeId === null;
  if (!s.manage && !handBack) throw mine ? new TaskError('Only the person who created this task can change it. You can comment, or work on it and send it for review.', 'not_allowed', 403) : new TaskError(NOT_YOURS, 'not_your_task', 403);
  const set = [], vals = [], changes = [];
  const put = (col, val, label, from) => { vals.push(val); set.push(`${col} = $${vals.length}`); changes.push([label, from, val]); };
  if (input.title !== undefined) put('title', text(input.title, 'title', 300), 'title', t.title);
  if (input.body !== undefined) put('body', text(input.body, 'body', 50000, false), 'body', null);
  if (input.kind !== undefined) put('kind', oneOf(input.kind, KINDS, 'kind', t.kind), 'kind', t.kind);
  if (input.priority !== undefined) put('priority', oneOf(input.priority, PRIORITIES, 'priority', t.priority), 'priority', t.priority);
  if (input.labels !== undefined) put('labels', (Array.isArray(input.labels) ? input.labels : []).map((l) => String(l).trim().toLowerCase()).filter(Boolean).slice(0, 20), 'labels', null);
  if (input.dueAt !== undefined) { const d = input.dueAt ? new Date(input.dueAt) : null; if (d && Number.isNaN(d.getTime())) throw new TaskError('dueAt must be a date', 'invalid_due'); put('due_at', d, 'due', null); }
  if (input.parentKey !== undefined || input.parentId !== undefined) { if (!s.manage) throw new TaskError('Only the person who created this task can change its parent', 'not_allowed', 403);
    const want = input.parentKey ?? input.parentId; const p = want ? await parentFor(db, me, want) : null;
    if (p) { if (String(p.project_id || '') !== String(t.project_id || '') || (!t.project_id && String(p.owner_user_id) !== String(t.owner_user_id))) throw new TaskError('A sub-task lives in the same place as its parent', 'parent_elsewhere', 409);
      for (let up = p, i = 0; up; i++) { if (String(up.id) === String(t.id) || i > 50) throw new TaskError('That would make the task its own ancestor', 'parent_cycle', 409); up = up.parent_id ? (await db.query('SELECT id, parent_id FROM tasks WHERE id = $1', [up.parent_id])).rows[0] : null; } }
    put('parent_id', p ? p.id : null, 'parent', t.parent_id); }
  if (input.area !== undefined) { if (t.project_id) throw new TaskError('A task in a project lives where its project lives', 'area_follows_project', 409); const a = input.area || null; if (a && !AREA.test(a)) throw new TaskError('Unknown area', 'invalid_area'); put('area', a, 'area', t.area); }
  // an agent is never the assignee: choosing one makes it the DELEGATE, and the person stays accountable (Linear)
  if (input.delegateId !== undefined || (input.assigneeId && await isAgent(db, input.assigneeId))) {
    if (!s.manage) throw new TaskError('Only the person who created this task can delegate it', 'not_allowed', 403);
    await assertNotAway(db, me, input.delegateId !== undefined ? input.delegateId : input.assigneeId, t.project_id, input.overrideAway);
    await applyDelegate(db, me, t, s, input.delegateId !== undefined ? input.delegateId : input.assigneeId);
    input = { ...input }; delete input.delegateId; if (input.assigneeId && await isAgent(db, input.assigneeId)) delete input.assigneeId;
  }
  // assigning someone else, and choosing the reviewer, are management acts
  if (input.assigneeId !== undefined) { if (!s.manage && !(input.assigneeId === null && mine)) throw new TaskError('Only the person who created this task can assign it. Claim it to work on it yourself.', 'not_allowed', 403);
    if (input.assigneeId) { await assertAssignable(db, input.assigneeId, t.project_id); await assertNotAway(db, me, input.assigneeId, t.project_id, input.overrideAway); } put('assignee_id', input.assigneeId || null, 'assignee', t.assignee_id); }
  if (input.reviewerId !== undefined || input.reviewRequired !== undefined) { if (!s.manage) throw new TaskError('Only the person who created this task can set its review', 'not_allowed', 403);
    const reviewer = input.reviewerId !== undefined ? input.reviewerId : t.reviewer_id, required = input.reviewRequired !== undefined ? !!input.reviewRequired : t.review_required;
    if (reviewer) await assertAssignable(db, reviewer, t.project_id); if (required && !reviewer) throw new TaskError('Name a reviewer when review is required', 'reviewer_required');
    put('reviewer_id', reviewer || null, 'reviewer', t.reviewer_id); put('review_required', required, 'review', String(t.review_required)); }
  for (let i = changes.length - 1; i >= 0; i--) { const [label, from, to] = changes[i]; if (label !== 'body' && label !== 'labels' && String(from ?? '') === String(to ?? '')) { changes.splice(i, 1); } }
  if (!set.length) return getTask(db, me, key);
  vals.push(t.id);
  await db.query(`UPDATE tasks SET ${set.join(', ')}, updated_at = now() WHERE id = $${vals.length}`, vals);
  const fresh = await loadByKey(db, key);
  for (const [label, from, to] of changes) {
    if (label === 'review') continue;                                    // shown with the reviewer it belongs to
    const asText = (v) => (v == null ? null : v instanceof Date ? v.toISOString() : Array.isArray(v) ? v.join(', ') : String(v));
    if (label === 'assignee') await event(db, t, me, 'assigned', asText(from), asText(to), null);
    else if (label === 'body') await event(db, t, me, 'edited', null, null, null, 'description');
    else if (label === 'parent') await event(db, t, me, 'edited', from ? await keyOf(db, from) : null, to ? await keyOf(db, to) : null, null, 'parent');
    else await event(db, t, me, 'edited', asText(from), asText(to), null, label === 'due' ? 'due' : label);
    if (label === 'assignee' && to) { await watch(db, t.id, to); await notifyUsers(db, fresh, me, [to], 'assigned', `${actorName(me)} assigned it to you`); }
    if (label === 'reviewer' && to) { await watch(db, t.id, to); await notifyUsers(db, fresh, me, [to], 'review_assigned', `${actorName(me)} made you the reviewer`); }
  }
  if (input.body !== undefined) await mentionPass(db, fresh, me, t.body, fresh.body);
  await folderAccess(db, t.id);   // who works it may have changed: task folders follow (taskFolders.js)
  await emitTaskDirty(fresh, me.id, 'task_updated');
  return getTask(db, me, key);
}

export async function transitionTask(db, me, key, { to, note, from } = {}) {
  const { t, s } = await readable(db, me, key);
  // `from` is the status the caller's screen showed. If the task has moved since, the move is refused rather than
  // applied to a state the person never saw (optimistic concurrency, as Linear and Jira do with a version).
  if (from !== undefined && from !== null && from !== t.status) throw new TaskError('Someone moved this task first. Reload it and try again.', 'conflict', 409);
  if (!STATUSES.includes(to)) throw new TaskError('Unknown status', 'invalid_status');
  if (!allowedMoves(t.status).includes(to)) throw new TaskError(`A task cannot go from ${t.status} to ${to}`, 'invalid_transition', 409);
  if (!movesFor(me, t, s).includes(to)) {
    const worker = String(t.assignee_id) === String(me.id) || String(t.delegate_id || '') === String(me.id);
    const why = !worker && !s.manage && !s.edit && !isMe(me, t.reviewer_id) ? NOT_YOURS
      : to === 'done' && worker && !s.creator ? 'Send it for review: the person who created this task accepts it.'
      : to === 'done' && t.review_required ? 'This task needs review: move it to In review.'
      : (to === 'wont_do' || t.status === 'done' || t.status === 'wont_do') && !s.manage ? 'Only the person who created this task can close or reopen it.'
      : 'You are not allowed to make that move on this task.';
    throw new TaskError(why, 'not_allowed', 403);
  }
  // the move only happens if nobody moved it first: a stale screen cannot overwrite a newer state
  // work sent for review with no reviewer named goes back to the person who asked for it
  const backTo = to === 'in_review' && !t.reviewer_id ? await creatorOf(db, t) : null;
  const done = (await db.query(`UPDATE tasks SET status = $2, updated_at = now(), closed_at = CASE WHEN $2 IN ('done', 'wont_do') THEN now() ELSE NULL END, reviewer_id = COALESCE(reviewer_id, $4::uuid) WHERE id = $1 AND status = $3 RETURNING id`, [t.id, to, t.status, backTo])).rowCount;
  if (!done) throw new TaskError('Someone moved this task first. Reload it and try again.', 'conflict', 409);
  const moved = (await event(db, t, me, 'status', t.status, to, note ? text(note, 'note', 20000, false) : null)).rows[0];
  // Dev › Automate: workspace workflows listening for task moves hear it (idempotent by this event's id; never throws)
  await (await import('./xenoWorkflow.js')).onTaskStatus(db, { task: t, from: t.status, to, eventId: moved && moved.id, actorId: me.id });
  if (backTo) await event(db, t, me, 'edited', null, backTo, null, 'reviewer');
  const fresh = await loadByKey(db, key), label = { raised: 'Triage', todo: 'To do', in_progress: 'In progress', blocked: 'Blocked', in_review: 'In review', done: 'Done', wont_do: 'Won’t do' };
  const told = new Set();
  if (to === 'in_review' && fresh.reviewer_id) { await notifyUsers(db, fresh, me, [fresh.reviewer_id], 'review_requested', `${actorName(me)} asked you to review it`); told.add(String(fresh.reviewer_id)); }
  if (t.status === 'in_review' && to === 'in_progress' && fresh.assignee_id) { await notifyUsers(db, fresh, me, [fresh.assignee_id], 'changes_requested', `${actorName(me)} asked for changes${note ? ': ' + String(note).slice(0, 200) : ''}`); told.add(String(fresh.assignee_id)); }
  await notifyUsers(db, fresh, me, (await watchersOf(db, t.id)).filter((id) => !told.has(id)), 'status', `${actorName(me)} moved it to ${label[to]}`);
  if (fresh.delegate_id && String(fresh.delegate_id) !== String(me.id)) {
    if (t.status === 'in_review' && to === 'in_progress') { await agentEvent(db, fresh.delegate_id, fresh, 'changes_requested', { from: actorName(me), note: note ? String(note).slice(0, 2000) : '' }, me); await session(db, fresh, fresh.delegate_id, 'pending', 'Changes requested'); }
    else if (to === 'done') await agentEvent(db, fresh.delegate_id, fresh, 'accepted', { from: actorName(me) }, me);
    else await agentEvent(db, fresh.delegate_id, fresh, 'status_changed', { by: actorName(me), from: t.status, to, note: note ? String(note).slice(0, 2000) : '' }, me);
  }
  // an agent named as the reviewer hears that the work is waiting for it
  if (to === 'in_review' && fresh.reviewer_id && String(fresh.reviewer_id) !== String(me.id) && await isAgent(db, fresh.reviewer_id)) await agentEvent(db, fresh.reviewer_id, fresh, 'review_requested', { by: actorName(me) }, me);
  // work handed in or closed ends the claim: there is nothing left to hold
  if (['in_review', 'done', 'wont_do'].includes(to)) await db.query('DELETE FROM task_claim_leases WHERE task_id = $1', [t.id]);
  if (fresh.delegate_id && String(fresh.delegate_id) === String(me.id) && (to === 'in_review' || to === 'done')) await session(db, fresh, me.id, 'done', to === 'in_review' ? 'Sent for review' : 'Done');
  await folderAccess(db, t.id);   // who works it may have changed: task folders follow (taskFolders.js)
  // the fix written back: whoever registered onTaskDone (supportTickets.js tells a support request's requester). A hook,
  // not an import: Tasks must not load support mail for every caller (the workforce NFR-09 gate walks this graph).
  if (to === 'done') for (const hook of TASK_DONE_HOOKS) await hook(db, t.id, me);
  for (const hook of TASK_TRANSITION_HOOKS) {
    try { await hook(db, fresh, { from: t.status, to, actor: me, note }); } catch { /* non-blocking platform event */ }
  }
  await emitTaskDirty(fresh, me.id, 'task_transitioned');
  return getTask(db, me, key);
}

/** Take an unassigned task. Atomic: if someone already holds it, nothing changes and the caller is told.
 *  An agent may pass a `runId` (its run's own opaque id): the claim then holds a LEASE for that one run, renewed by
 *  heartbeatTask and ended by releaseTask or by expiry (LEASE_MS without a heartbeat), when the task goes back to the
 *  queue. While a lease is live every other claim — another agent, or another run of the same agent — is refused. */
export async function claimTask(db, me, key, { runId } = {}) {
  let { t } = await readable(db, me, key);
  if (['done', 'wont_do'].includes(t.status)) throw new TaskError('This task is closed', 'task_closed', 409);
  if (kindOf(me) === 'agent') {
    const run = runIdOf(runId, false);
    if (await expireLeaseIfDue(db, t.id)) t = await loadByKey(db, key);   // a lapsed lease the sweep has not reached yet does not block anyone
    const held = (await db.query('SELECT agent_user_id, run_id FROM task_claim_leases WHERE task_id = $1', [t.id])).rows[0];
    if (held) {
      if (run && String(held.agent_user_id) === String(me.id) && held.run_id === run) { await renewLease(db, t.id, me.id, run); return getTask(db, me, key); }   // the same run again: idempotent
      throw new TaskError(String(held.agent_user_id) === String(me.id) ? 'Another run of yours is already working on this task' : 'Another agent is already working on this task', 'already_claimed', 409);
    }
    if (run) {
      const got = (await db.query(`INSERT INTO task_claim_leases (task_id, agent_user_id, run_id, status_before, delegate_before, expires_at)
        SELECT id, $2, $3, status, delegate_id, now() + ($4 || ' milliseconds')::interval FROM tasks WHERE id = $1 AND (delegate_id IS NULL OR delegate_id = $2)
        ON CONFLICT (task_id) DO NOTHING RETURNING task_id`, [t.id, me.id, run, String(LEASE_MS)])).rowCount;
      if (!got) throw new TaskError('Another agent is already working on this task', 'already_claimed', 409);
    }
    const got = (await db.query('UPDATE tasks SET delegate_id = $2, updated_at = now() WHERE id = $1 AND (delegate_id IS NULL OR delegate_id = $2) RETURNING id', [t.id, me.id])).rowCount;
    if (!got) { if (run) await db.query('DELETE FROM task_claim_leases WHERE task_id = $1 AND run_id = $2', [t.id, run]); throw new TaskError('Another agent is already working on this task', 'already_claimed', 409); }
    await event(db, t, me, 'claimed', null, String(me.id), run ? `run ${run}` : null);
    // an agent claims work to do it: To do becomes In progress (an expired lease puts it back, from status_before)
    if (t.status === 'todo' && (await db.query(`UPDATE tasks SET status = 'in_progress', updated_at = now() WHERE id = $1 AND status = 'todo' RETURNING id`, [t.id])).rowCount) await event(db, t, me, 'status', 'todo', 'in_progress', null);
    await session(db, t, me.id, 'working', 'Picked it up'); await watch(db, t.id, me.id);
  await folderAccess(db, t.id);   // who works it may have changed: task folders follow (taskFolders.js)
    await emitTaskDirty(t, me.id, 'task_claimed');
    return getTask(db, me, key);
  }
  if (t.project_id && !(await rel(db, me.id, t.project_id, 'viewer'))) throw new TaskError('Task not found', 'task_not_found', 404);
  const ok = (await db.query('UPDATE tasks SET assignee_id = $2, updated_at = now() WHERE id = $1 AND assignee_id IS NULL RETURNING id', [t.id, me.id])).rowCount;
  if (!ok) throw new TaskError(String(t.assignee_id) === String(me.id) ? 'You already hold this task' : 'Someone already holds this task', 'already_claimed', 409);
  await event(db, t, me, 'claimed', null, String(me.id), null);
  await watch(db, t.id, me.id);
  await folderAccess(db, t.id);   // who works it may have changed: task folders follow (taskFolders.js)
  await emitTaskDirty({ ...t, assignee_id: me.id }, me.id, 'task_claimed');
  return getTask(db, me, key);
}

/** "Ask to be assigned": someone who can see a task another person holds tells whoever may assign it (its creator;
 *  failing that, the project's admins). Asking again within a day tells nobody twice. Nothing on the task changes. */
export async function requestAssignment(db, me, key) {
  const { t, s } = await readable(db, me, key);
  if (kindOf(me) !== 'human') throw new TaskError('Only a person asks to be assigned', 'not_allowed', 403);
  if (['done', 'wont_do'].includes(t.status)) throw new TaskError('This task is closed', 'task_closed', 409);
  if (worksOn(me, t)) throw new TaskError('You already hold this task', 'already_yours', 409);
  if (!t.assignee_id) throw new TaskError('Nobody holds this task: take it', 'take_it', 409);
  const to = [await creatorOf(db, t)].filter((id) => id && !isMe(me, id));
  if (t.project_id && !to.length) {
    const admins = (await db.query(`SELECT DISTINCT subject_id FROM relationship_tuples WHERE object_type = 'project' AND object_id = $1 AND relation = 'admin' AND subject_type = 'user'`, [String(t.project_id)])).rows;
    for (const a of admins) if (!isMe(me, a.subject_id)) to.push(String(a.subject_id));
  }
  const asked = (await db.query(`SELECT 1 FROM user_notifications WHERE source = 'tasks' AND kind = 'assignment_requested' AND ref = $1 AND actor_id = $2 AND created_at > now() - interval '1 day' LIMIT 1`, [`T-${t.number}`, me.id])).rows.length > 0;
  if (!asked) await notifyUsers(db, t, me, to, 'assignment_requested', `${actorName(me)} asks to be assigned`);
  return { asked: true, repeated: asked, task: shape(t, canFor(me, t, s)) };
}

export async function commentTask(db, me, key, { body } = {}) {
  const { t, s } = await readable(db, me, key);
  if (!mayComment(me, t, s)) throw new TaskError(NOT_YOURS, 'not_your_task', 403);
  const note = text(body, 'body', 20000);
  await event(db, t, me, 'comment', null, null, note);
  await db.query('UPDATE tasks SET updated_at = now() WHERE id = $1', [t.id]);
  await watch(db, t.id, me.id);
  const mentioned = await mentionPass(db, t, me, '', note);
  if (t.delegate_id && String(t.delegate_id) !== String(me.id) && !mentioned.includes(String(t.delegate_id))) await agentEvent(db, t.delegate_id, t, 'reply', { from: actorName(me), comment: note.slice(0, 2000) }, me);
  await notifyUsers(db, t, me, (await watchersOf(db, t.id)).filter((id) => !mentioned.includes(id)), 'commented', `${actorName(me)}: ${note.slice(0, 160)}`);
  await emitTaskDirty(t, me.id, 'task_commented');
  return getTask(db, me, key);
}

// ───────────────────────────── images, deleting, who can be assigned

/** Whoever works the task may add images to it: whoever manages it, the assignee, the delegate (owner, 2026-10-23). */
const mayAttach = (me, t, s) => mayWork(me, t, s);
/** Deleting is for whoever owns the place the task lives (project admin, or the owner of a personal task), and for the
 *  reporter while it is still waiting in triage — a task raised by mistake can be withdrawn, accepted work cannot. */
const mayDelete = (me, t, s) => !!s.manage;   // the creator's (or an admin's); a delete is restorable for 30 days
export const ATTACH_MAX_BYTES = 8 * 1024 * 1024, ATTACH_MAX_PER_TASK = 20;
/** The image type from the file's own first bytes. Anything else is refused: no SVG (it can carry script), no HTML. */
export function sniffImage(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 && buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a) return 'image/png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  const head6 = buf.subarray(0, 6).toString('latin1');
  if (head6 === 'GIF87a' || head6 === 'GIF89a') return 'image/gif';
  if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
}
const BAD_NAME_CHARS = new Set('/\\:*?"<>|');
function cleanName(name, mime) {
  let s = '';
  for (const ch of String(name || '')) { const c = ch.codePointAt(0); s += c < 32 || c === 127 || BAD_NAME_CHARS.has(ch) ? ' ' : ch; }
  s = s.split(' ').filter(Boolean).join(' ').slice(0, 200);
  return s || 'image.' + mime.split('/')[1];
}

export async function addAttachment(db, me, key, { filename, data } = {}) {
  const { t, s } = await readable(db, me, key);
  if (!mayAttach(me, t, s)) throw new TaskError(NOT_YOURS, 'not_your_task', 403);
  if (!Buffer.isBuffer(data) || !data.length) throw new TaskError('Send the image as the request body', 'image_required');
  if (data.length > ATTACH_MAX_BYTES) throw new TaskError('Images can be at most 8 MB', 'image_too_large', 413);
  const mime = sniffImage(data);
  if (!mime) throw new TaskError('Only PNG, JPEG, GIF and WebP images can be added', 'unsupported_image', 415);
  const name = cleanName(filename, mime);
  const ins = (await db.query(
    `INSERT INTO task_attachments (task_id, uploader_id, filename, mime, size_bytes, data)
     SELECT $1, $2, $3, $4, $5, $6 WHERE (SELECT count(*) FROM task_attachments WHERE task_id = $1) < $7 RETURNING id`,
    [t.id, me.id, name, mime, data.length, data, ATTACH_MAX_PER_TASK])).rows[0];
  if (!ins) throw new TaskError(`A task can hold at most ${ATTACH_MAX_PER_TASK} images`, 'too_many_images', 409);
  await event(db, t, me, 'attached', null, ins.id, name);
  await db.query('UPDATE tasks SET updated_at = now() WHERE id = $1', [t.id]);
  return getTask(db, me, key);
}
export async function getAttachment(db, me, key, id) {
  const { t } = await readable(db, me, key);
  if (!UUID.test(String(id))) throw new TaskError('Image not found', 'image_not_found', 404);
  const a = (await db.query('SELECT filename, mime, size_bytes, data FROM task_attachments WHERE id = $1 AND task_id = $2', [id, t.id])).rows[0];
  if (!a) throw new TaskError('Image not found', 'image_not_found', 404);
  return a;
}
export async function removeAttachment(db, me, key, id) {
  const { t, s } = await readable(db, me, key);
  if (!UUID.test(String(id))) throw new TaskError('Image not found', 'image_not_found', 404);
  const a = (await db.query('SELECT id, uploader_id, filename FROM task_attachments WHERE id = $1 AND task_id = $2', [id, t.id])).rows[0];
  if (!a) throw new TaskError('Image not found', 'image_not_found', 404);
  if (!s.manage && String(a.uploader_id) !== String(me.id)) throw new TaskError('Only whoever added it, or the person who created this task, can remove this image', 'not_allowed', 403);
  await db.query('DELETE FROM task_attachments WHERE id = $1', [a.id]);
  await event(db, t, me, 'detached', a.id, null, a.filename);
  await db.query('UPDATE tasks SET updated_at = now() WHERE id = $1', [t.id]);
  return getTask(db, me, key);
}
export async function deleteTask(db, me, key) {
  const { t, s } = await readable(db, me, key);
  if (!mayDelete(me, t, s)) throw new TaskError('Only the person who created this task can delete it', 'not_allowed', 403);
  const ok = (await db.query('UPDATE tasks SET deleted_at = now(), updated_at = now() WHERE id = $1 AND deleted_at IS NULL RETURNING id', [t.id])).rowCount;
  if (!ok) throw new TaskError('Task not found', 'task_not_found', 404);
  await event(db, t, me, 'deleted', t.status, null, null);
  await emitTaskDirty(t, me.id, 'task_deleted');
  return { key: `T-${t.number}`, deleted: true };
}
/** Who a task here can be assigned to: everyone the project is shared with (people and agents), or, for a personal
 *  task, the caller. The caller's own agents are always listed; one not yet on the project is marked needsShare. */
export async function listAssignees(db, me, { projectId } = {}) {
  const out = new Map();
  const add = (r, extra = {}) => { if (r && !out.has(String(r.id))) out.set(String(r.id), { id: String(r.id), name: r.name || 'Someone', username: r.username || null, kind: r.is_agent ? 'agent' : 'human', ...extra }); };
  const PERSON = `u.id, u.username, COALESCE(u.display_name, u.username) AS name, EXISTS (SELECT 1 FROM agent_identities ai WHERE ai.user_id = u.id) AS is_agent`;
  if (projectId) {
    if (!UUID.test(String(projectId)) || !(await rel(db, me.id, projectId, 'viewer'))) throw new TaskError('Project not found', 'project_not_found', 404);
    const rows = (await db.query(`SELECT DISTINCT ${PERSON} FROM relationship_tuples r JOIN users u ON u.id::text = r.subject_id
      WHERE r.object_type = 'project' AND r.object_id = $1 AND r.subject_type = 'user' ORDER BY 2`, [String(projectId)])).rows;
    for (const r of rows) if (await rel(db, r.id, projectId, 'viewer')) add(r);
  } else add((await db.query(`SELECT ${PERSON} FROM users u WHERE u.id = $1`, [me.id])).rows[0]);
  const agents = (await db.query(`SELECT ${PERSON} FROM agent_identities ai JOIN users u ON u.id = ai.user_id WHERE ai.owner_user_id = $1 ORDER BY 2`, [me.id])).rows;
  for (const a of agents) add(a, projectId && !out.has(String(a.id)) ? { needsShare: true } : {});
  return [...out.values()].map((p) => ({ ...p, me: p.id === String(me.id) }));
}

// ───────────────────────────── collaboration: watchers, notifications, mentions, sub-tasks, links, comments, views

const actorName = (me) => me.name || 'Someone';
const keyOf = async (db, id) => { const r = (await db.query('SELECT number FROM tasks WHERE id = $1', [id])).rows[0]; return r ? `T-${r.number}` : null; };
/** The parent a new or moved sub-task hangs under: readable by the caller, not deleted, given as T-12 or an id. */
async function parentFor(db, me, ref) {
  const s = String(ref || '').trim();
  const row = /^T-\d+$/i.test(s) ? await loadByKey(db, s) : UUID.test(s) ? (await db.query(`${SELECT} WHERE t.id = $1 AND t.deleted_at IS NULL`, [s])).rows[0] : null;
  const st = row ? await standing(db, me, row) : null;
  if (!st || !st.view) throw new TaskError('Parent task not found', 'parent_not_found', 404);
  // adding a sub-task (or moving one under it) is working on the parent (owner, 2026-10-23)
  if (!mayWork(me, row, st)) throw new TaskError(NOT_YOURS, 'not_your_task', 403);
  return row;
}

export async function watch(db, taskId, userId) {
  if (!userId) return;
  await db.query('INSERT INTO task_watchers (task_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [taskId, userId]);
}
async function watchersOf(db, taskId) {
  return (await db.query('SELECT user_id FROM task_watchers WHERE task_id = $1 AND NOT muted', [taskId])).rows.map((r) => String(r.user_id));
}
/** Watch or stop watching. Stopping is remembered (muted), so an automatic watch does not bring the person back. */
export async function setWatching(db, me, key, on) {
  const { t } = await readable(db, me, key);
  await db.query(`INSERT INTO task_watchers (task_id, user_id, muted) VALUES ($1, $2, $3)
    ON CONFLICT (task_id, user_id) DO UPDATE SET muted = EXCLUDED.muted`, [t.id, me.id, !on]);
  return getTask(db, me, key);
}

/** One row per person in their inbox. Never to the person who acted; never to anyone who cannot see the task now. */
async function notifyUsers(db, t, me, userIds, kind, detail) {
  const ids = [...new Set((userIds || []).filter(Boolean).map(String))].filter((id) => id !== String(me && me.id));
  const title = `T-${t.number} · ${t.title}`.slice(0, 400), area = t.effective_area || t.area || null;
  for (const id of ids) {
    const s = await standing(db, { id }, t);
    if (!s.view) continue;
    await inbox.notify(db, { userId: id, source: 'tasks', kind, ref: `T-${t.number}`, title, detail, area, actorId: me && me.id ? me.id : null, actorKind: me && me.id ? kindOf(me) : null });
  }
}
const MENTION = /(^|[^\w@.-])@([A-Za-z0-9][A-Za-z0-9_.-]{0,48}[A-Za-z0-9_])/g;
export const mentionsIn = (s) => { const out = new Set(); for (const m of String(s || '').matchAll(MENTION)) out.add(m[2].toLowerCase()); return out; };
/** @username names someone on the task: they are told, and they start watching. Only names new in `after` count. */
async function mentionPass(db, t, me, before, after) {
  const was = mentionsIn(before), now = [...mentionsIn(after)].filter((u) => !was.has(u));
  if (!now.length) return [];
  const rows = (await db.query('SELECT id FROM users WHERE lower(username) = ANY($1::text[])', [now])).rows;
  const ids = [];
  for (const r of rows) { const s = await standing(db, { id: r.id }, t); if (s.view && String(r.id) !== String(me.id)) { ids.push(String(r.id)); await watch(db, t.id, r.id); if (await isAgent(db, r.id)) await agentEvent(db, r.id, t, 'mentioned', { from: actorName(me), text: String(after || '').slice(0, 2000) }, me); } }
  await notifyUsers(db, t, me, ids, 'mentioned', `${actorName(me)} mentioned you`);
  return ids;
}

/** What getTask adds: sub-tasks, links, whether the caller watches, and who watches. */
async function extrasFor(db, me, t, s) {
  const kids = (await db.query(`${SELECT} WHERE t.parent_id = $1 AND t.deleted_at IS NULL ORDER BY t.number`, [t.id])).rows;
  const children = kids.map((c) => ({ key: `T-${c.number}`, title: c.title, status: c.status, priority: c.priority, assignee: person(c.assignee_id, c.assignee_name, c.assignee_is_agent) }));
  const lr = (await db.query(`SELECT l.id, l.kind, l.from_task, l.to_task, o.id AS other_id FROM task_links l
    JOIN tasks o ON o.id = CASE WHEN l.from_task = $1 THEN l.to_task ELSE l.from_task END
    WHERE (l.from_task = $1 OR l.to_task = $1) AND o.deleted_at IS NULL ORDER BY l.created_at`, [t.id])).rows;
  const links = [];
  for (const l of lr) {
    const o = (await db.query(`${SELECT} WHERE t.id = $1`, [l.other_id])).rows[0]; if (!o) continue;
    const os = await standing(db, me, o); if (!os.view) continue;   // a link never reveals a task the caller cannot see
    const out = String(l.from_task) === String(t.id);
    const label = l.kind === 'relates' ? 'relates to' : l.kind === 'blocks' ? (out ? 'blocks' : 'blocked by') : (out ? 'duplicates' : 'duplicated by');
    links.push({ id: l.id, kind: l.kind, label, task: { key: `T-${o.number}`, title: o.title, status: o.status } });
  }
  const w = (await db.query(`SELECT w.user_id, w.muted, COALESCE(u.display_name, u.username) AS name FROM task_watchers w JOIN users u ON u.id = w.user_id WHERE w.task_id = $1`, [t.id])).rows;
  const me_ = w.find((x) => String(x.user_id) === String(me.id));
  // readiness is the Orchestrator ENGINE's decision (orchestratorEngine.readinessOf): Tasks only reads its blockers' done
  // flags. Over ALL blockers, including ones the caller cannot see — the count reveals no task, only that something is
  // unfinished.
  const blockers = (await db.query(`SELECT f.status IN ('done','wont_do') AS done FROM task_links l JOIN tasks f ON f.id = l.from_task WHERE l.to_task = $1 AND l.kind = 'blocks'
      UNION ALL SELECT COALESCE(g.status, o.status, 'completed') = 'completed' FROM orchestrator_edges e LEFT JOIN project_goals g ON e.from_kind = 'goal' AND g.id = e.from_id
        LEFT JOIN project_objectives o ON e.from_kind = 'objective' AND o.id = e.from_id WHERE e.to_kind = 'task' AND e.to_id = $1`, [t.id]).catch(() => ({ rows: [] }))).rows;
  const readiness = readinessOf({ done: ['done', 'wont_do'].includes(t.status), blockers });
  return { children, links, watching: !!(me_ && !me_.muted), watchers: w.filter((x) => !x.muted).map((x) => ({ id: String(x.user_id), name: x.name })), canLink: mayWork(me, t, s),
    readiness };
}

export async function editComment(db, me, key, eventId, { body } = {}) {
  const { t } = await readable(db, me, key);
  if (!UUID.test(String(eventId))) throw new TaskError('Comment not found', 'comment_not_found', 404);
  const c = (await db.query(`SELECT id, actor_id, note, removed_at FROM task_events WHERE id = $1 AND task_id = $2 AND kind = 'comment'`, [eventId, t.id])).rows[0];
  if (!c || c.removed_at) throw new TaskError('Comment not found', 'comment_not_found', 404);
  if (String(c.actor_id) !== String(me.id)) throw new TaskError('Only the person who wrote a comment can edit it', 'not_allowed', 403);
  const note = text(body, 'body', 20000);
  await db.query('UPDATE task_events SET note = $2, edited_at = now() WHERE id = $1', [c.id, note]);
  await mentionPass(db, t, me, c.note, note);
  return getTask(db, me, key);
}
export async function removeComment(db, me, key, eventId) {
  const { t, s } = await readable(db, me, key);
  if (!UUID.test(String(eventId))) throw new TaskError('Comment not found', 'comment_not_found', 404);
  const c = (await db.query(`SELECT id, actor_id, removed_at FROM task_events WHERE id = $1 AND task_id = $2 AND kind = 'comment'`, [eventId, t.id])).rows[0];
  if (!c || c.removed_at) throw new TaskError('Comment not found', 'comment_not_found', 404);
  if (String(c.actor_id) !== String(me.id) && !s.admin) throw new TaskError('Only the person who wrote a comment, or a project admin, can remove it', 'not_allowed', 403);
  await db.query(`UPDATE task_events SET note = '', removed_at = now() WHERE id = $1`, [c.id]);   // the words go; the place in the thread stays
  return getTask(db, me, key);
}

const LINK_KINDS = { blocks: ['blocks', false], blocked_by: ['blocks', true], relates: ['relates', false], duplicates: ['duplicates', false], duplicated_by: ['duplicates', true] };
export async function addLink(db, me, key, { kind, to } = {}) {
  const { t, s } = await readable(db, me, key);
  if (!mayWork(me, t, s)) throw new TaskError(NOT_YOURS, 'not_your_task', 403);
  const k = LINK_KINDS[kind]; if (!k) throw new TaskError('Unknown link type', 'invalid_link');
  const { t: o } = await readable(db, me, to).catch(() => { throw new TaskError('That task was not found', 'link_target_not_found', 404); });
  if (String(o.id) === String(t.id)) throw new TaskError('A task cannot link to itself', 'link_self', 409);
  const [from, dest] = k[1] ? [o, t] : [t, o];
  // a `blocks` link is a dependency edge of the Orchestrator graph: the ENGINE refuses one that closes a loop, and the
  // database refuses it again under a lock (a concurrent writer)
  if (k[0] === 'blocks' && await closesLoop(db, { kind: 'task', id: from.id }, { kind: 'task', id: dest.id })) {
    throw new TaskError(`That would make a loop: T-${dest.number} already blocks T-${from.number}, directly or through other tasks`, 'link_cycle', 409);
  }
  const ins = await db.query('INSERT INTO task_links (from_task, to_task, kind, created_by) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING RETURNING id', [from.id, dest.id, k[0], me.id])
    .catch((e) => { if (e && e.code === '23514' && /orchestrator_cycle/.test(String(e.message))) throw new TaskError(`That would make a loop: T-${dest.number} already blocks T-${from.number}, directly or through other tasks`, 'link_cycle', 409); throw e; });
  if (ins.rowCount) { await event(db, t, me, 'linked', kind, `T-${o.number}`, null); await db.query('UPDATE tasks SET updated_at = now() WHERE id = ANY($1::uuid[])', [[t.id, o.id]]); }
  return getTask(db, me, key);
}
export async function removeLink(db, me, key, linkId) {
  const { t, s } = await readable(db, me, key);
  if (!mayWork(me, t, s)) throw new TaskError(NOT_YOURS, 'not_your_task', 403);
  if (!UUID.test(String(linkId))) throw new TaskError('Link not found', 'link_not_found', 404);
  const l = (await db.query('DELETE FROM task_links WHERE id = $1 AND (from_task = $2 OR to_task = $2) RETURNING kind, from_task, to_task', [linkId, t.id])).rows[0];
  if (!l) throw new TaskError('Link not found', 'link_not_found', 404);
  await event(db, t, me, 'unlinked', l.kind, await keyOf(db, String(l.from_task) === String(t.id) ? l.to_task : l.from_task), null);
  return getTask(db, me, key);
}

/** Undo a delete: whoever could delete it may bring it back within 30 days. */
export async function restoreTask(db, me, key) {
  const n = keyToNumber(key); if (!n) throw new TaskError('Task not found', 'task_not_found', 404);
  const t = (await db.query(`${SELECT} WHERE t.number = $1 AND t.deleted_at IS NOT NULL AND t.deleted_at > now() - interval '30 days'`, [n])).rows[0];
  const s = t ? await standing(db, me, t) : null;
  if (!s || !s.view) throw new TaskError('Task not found', 'task_not_found', 404);
  if (!mayDelete(me, t, s)) throw new TaskError('Only someone who could delete this task can restore it', 'not_allowed', 403);
  await db.query('UPDATE tasks SET deleted_at = NULL, updated_at = now() WHERE id = $1', [t.id]);
  await event(db, t, me, 'restored', null, null, null);
  await emitTaskDirty(t, me.id, 'task_restored');
  return getTask(db, me, key);
}

// saved views: the person's own named filters for the board
const VIEW_KEYS = ['q', 'assignee', 'priority', 'label', 'project', 'kind', 'due', 'sort', 'layout', 'status'];
function cleanFilters(f) {
  const out = {};
  for (const k of VIEW_KEYS) { const v = f && f[k]; if (v == null || v === '') continue; out[k] = Array.isArray(v) ? v.slice(0, 20).map((x) => String(x).slice(0, 80)) : String(v).slice(0, 200); }
  return out;
}
export async function listViews(db, me) {
  return (await db.query('SELECT id, name, area, filters, created_at, updated_at FROM task_views WHERE user_id = $1 ORDER BY created_at', [me.id])).rows
    .map((v) => ({ id: v.id, name: v.name, area: v.area, filters: v.filters, createdAt: v.created_at, updatedAt: v.updated_at }));
}
export async function saveView(db, me, { id, name, area, filters } = {}) {
  const nm = text(name, 'name', 80), a = area ? String(area) : null; if (a && !AREA.test(a)) throw new TaskError('Unknown area', 'invalid_area');
  const fl = cleanFilters(filters);
  if (id) {
    if (!UUID.test(String(id))) throw new TaskError('View not found', 'view_not_found', 404);
    const r = await db.query('UPDATE task_views SET name = $3, area = $4, filters = $5, updated_at = now() WHERE id = $1 AND user_id = $2 RETURNING id', [id, me.id, nm, a, fl]);
    if (!r.rowCount) throw new TaskError('View not found', 'view_not_found', 404);
  } else {
    const n = (await db.query('SELECT count(*)::int AS n FROM task_views WHERE user_id = $1', [me.id])).rows[0].n;
    if (n >= 50) throw new TaskError('You can keep at most 50 saved views', 'too_many_views', 409);
    await db.query('INSERT INTO task_views (user_id, name, area, filters) VALUES ($1, $2, $3, $4)', [me.id, nm, a, fl]);
  }
  return listViews(db, me);
}
export async function deleteView(db, me, id) {
  if (!UUID.test(String(id))) throw new TaskError('View not found', 'view_not_found', 404);
  const r = await db.query('DELETE FROM task_views WHERE id = $1 AND user_id = $2', [id, me.id]);
  if (!r.rowCount) throw new TaskError('View not found', 'view_not_found', 404);
  return listViews(db, me);
}

// the inbox moved to inbox.js; these names stay for the callers that import them from here
export { listNotifications, markNotificationsRead } from './inbox.js';

/** Due reminders, once per due date: a day before to the assignee (or owner), and once overdue to them and the reporter. */
export async function sweepDueReminders(db) {
  const soon = (await db.query(`UPDATE tasks SET due_soon_sent_for = due_at WHERE deleted_at IS NULL AND status NOT IN ('done', 'wont_do')
      AND due_at IS NOT NULL AND due_at > now() AND due_at <= now() + interval '24 hours' AND due_soon_sent_for IS DISTINCT FROM due_at RETURNING id`)).rows;
  const late = (await db.query(`UPDATE tasks SET overdue_sent_for = due_at WHERE deleted_at IS NULL AND status NOT IN ('done', 'wont_do')
      AND due_at IS NOT NULL AND due_at <= now() AND overdue_sent_for IS DISTINCT FROM due_at RETURNING id`)).rows;
  const system = { id: null, kind: 'service' };
  for (const { id } of soon) { const t = (await db.query(`${SELECT} WHERE t.id = $1`, [id])).rows[0]; await notifyUsers(db, t, system, [t.assignee_id || t.owner_user_id || t.reporter_id], 'due_soon', 'Due within a day'); }
  for (const { id } of late) { const t = (await db.query(`${SELECT} WHERE t.id = $1`, [id])).rows[0]; await notifyUsers(db, t, system, [t.assignee_id || t.owner_user_id, t.reporter_id], 'overdue', 'Past its due date'); }
  return { dueSoon: soon.length, overdue: late.length };
}

// ───────────────────────────── agents: delegation, sessions, credentials, events, hand-off
// The Linear-for-Agents model: a task keeps a HUMAN assignee (accountable) and gets an AGENT delegate (does the work).

const isAgent = async (db, userId) => !!userId && (await db.query('SELECT 1 FROM agent_identities WHERE user_id = $1', [userId])).rowCount > 0;
const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
/** queue something the agent must hear about (delivered by webhook if it has one; always pullable) */
async function agentEvent(db, agentUserId, t, kind, payload = {}, actor = null) {
  if (!agentUserId) return;
  // One agent's events are written one at a time (a transaction-scoped advisory lock taken in the same statement), so
  // ids commit in the order they are assigned: a reader paging by `id > cursor` can never step past an id that
  // commits later. Without it two concurrent writes could commit 8 before 7 and a reader at 8 would never see 7.
  await db.query(`WITH l AS (SELECT pg_advisory_xact_lock(hashtextextended('task_agent_events:' || $1::text, 0)))
    INSERT INTO task_agent_events (agent_user_id, task_id, kind, payload)
    SELECT $1::uuid, $2::uuid, $3::text, $4::jsonb || CASE WHEN $5::uuid IS NULL THEN '{}'::jsonb ELSE jsonb_strip_nulls(jsonb_build_object(
      'byId', $5::text,
      'byKind', CASE WHEN ai.user_id IS NOT NULL THEN 'agent' WHEN u.role = 'service' THEN 'service' ELSE 'human' END,
      'byAgentId', ai.public_id)) END
    FROM l LEFT JOIN users u ON u.id = $5::uuid LEFT JOIN agent_identities ai ON ai.user_id = $5::uuid`,
    // who caused it, by stable id (2026-10-18): a display name is not an identity — two agents can share one, so an
    // agent filtering out its own events needs byId / byAgentId, not `by`
    [agentUserId, t.id, kind, { key: `T-${t.number}`, title: t.title, status: t.status, ...payload }, actor && actor.id ? actor.id : null]);
}
async function session(db, t, agentUserId, state, note) {
  await db.query(`INSERT INTO task_agent_sessions (task_id, agent_user_id, state, last_note) VALUES ($1, $2, $3, $4)
    ON CONFLICT (task_id, agent_user_id) DO UPDATE SET state = EXCLUDED.state, last_note = CASE WHEN EXCLUDED.last_note = '' THEN task_agent_sessions.last_note ELSE EXCLUDED.last_note END, updated_at = now()`,
    [t.id, agentUserId, state, String(note || '').slice(0, 500)]);
}
/** put an agent on a task as its delegate: checks, history, session, the agent told */
async function applyDelegate(db, me, t, s, agentId) { // eslint-disable-line no-param-reassign
  if (agentId != null && agentId !== '' && !UUID.test(String(agentId))) throw new TaskError('That agent was not found', 'delegate_not_found', 404);
  const to = agentId || null, from = t.delegate_id || null;
  if (String(to || '') === String(from || '')) return false;
  if (to) {
    if (!(await isAgent(db, to))) throw new TaskError('Only an agent can be the delegate. Assign people as the assignee.', 'delegate_not_agent', 409);
    // the agent must be able to see where the task lives: on the project, or (personal task) owned by the task's owner
    if (t.project_id) { if (!(await rel(db, to, t.project_id, 'viewer'))) throw new TaskError('That agent can’t see this project. Share the project with it first.', 'delegate_without_access', 409); }
    else { const own = (await db.query('SELECT owner_user_id FROM agent_identities WHERE user_id = $1', [to])).rows[0]; if (!own || String(own.owner_user_id) !== String(t.owner_user_id)) throw new TaskError('A personal task can only be delegated to its owner’s own agents', 'delegate_not_yours', 409); }
  }
  await db.query('UPDATE tasks SET delegate_id = $2, assignee_id = COALESCE(assignee_id, $3), updated_at = now() WHERE id = $1', [t.id, to, to ? (kindOf(me) === 'human' ? me.id : null) : null]);
  // delegating raised work, by someone who may triage it, IS accepting it (2026-10-18): it moves to To do, because an
  // agent can never triage and would otherwise hold work it can never move. Someone who may not triage leaves it raised.
  if (to && t.status === 'raised' && s && s.edit && kindOf(me) === 'human') {
    const moved = (await db.query(`UPDATE tasks SET status = 'todo', updated_at = now() WHERE id = $1 AND status = 'raised' RETURNING id`, [t.id])).rowCount;
    if (moved) { await event(db, t, me, 'status', 'raised', 'todo', 'Accepted by delegating it to an agent'); t = { ...t, status: 'todo' }; }
  }
  await event(db, t, me, 'delegated', from ? String(from) : null, to ? String(to) : null, null);
  await db.query('DELETE FROM task_claim_leases WHERE task_id = $1 AND agent_user_id IS DISTINCT FROM $2', [t.id, to]);   // a claim belongs to the delegate it was made by
  if (from) { await agentEvent(db, from, t, 'undelegated', {}, me); }
  if (to) { await session(db, t, to, 'pending', 'Waiting for the agent to pick it up'); await watch(db, t.id, to); await agentEvent(db, to, t, 'delegated', { by: actorName(me) }, me); }
  await folderAccess(db, t.id);
  return true;
}
export async function delegateTask(db, me, key, { agentId, overrideAway } = {}) {
  const { t, s } = await readable(db, me, key);
  if (!s.manage) throw new TaskError('Only the person who created this task can delegate it', 'not_allowed', 403);
  await assertNotAway(db, me, agentId, t.project_id, overrideAway);
  await applyDelegate(db, me, t, s, agentId);
  await emitTaskDirty({ ...t, delegate_id: agentId }, me.id, 'task_delegated');
  return getTask(db, me, key);
}

const ACTIVITY = { thought: 'working', action: 'working', ask: 'awaiting_input', result: 'done', error: 'error' };
// Typed activity (2026-10-18): `kind` plus structured fields, validated strictly and kept with the event, so another
// run can continue from a handover and a screen can draw a plan as a plan. The old free-text `type` still works.
export const ACTIVITY_KINDS = ['plan', 'action', 'question', 'handover', 'done'];
const KIND_STATE = { plan: 'working', action: 'working', question: 'awaiting_input', handover: 'pending', done: 'done' };
const str = (v, field, max, required = true) => {
  if (v == null || v === '') { if (required) throw new TaskError(`${field} is required`, 'invalid_activity'); return undefined; }
  if (typeof v !== 'string') throw new TaskError(`${field} must be text`, 'invalid_activity');
  const x = v.trim();
  if (required && !x) throw new TaskError(`${field} is required`, 'invalid_activity');
  if (x.length > max) throw new TaskError(`${field} is longer than ${max} characters`, 'invalid_activity');
  return x;
};
const strs = (v, field, maxItems, maxLen, min = 0) => {
  const list = v == null ? [] : v;
  if (!Array.isArray(list)) throw new TaskError(`${field} must be a list`, 'invalid_activity');
  if (list.length < min || list.length > maxItems) throw new TaskError(`${field} takes ${min ? `${min} to ` : 'at most '}${maxItems} items`, 'invalid_activity');
  return list.map((x, i) => str(x, `${field}[${i}]`, maxLen));
};
const ACTIVITY_FIELDS = {
  plan: (d) => ({ steps: strs(d.steps, 'steps', 50, 500, 1) }),
  action: (d) => { const sm = str(d.summary, 'summary', 2000, false); return sm ? { summary: sm } : {}; },
  question: (d) => ({ question: str(d.question, 'question', 2000), ...(d.options != null ? { options: strs(d.options, 'options', 10, 200, 1) } : {}) }),
  handover: (d) => ({ state: str(d.state, 'state', 10000), nextStep: str(d.nextStep, 'nextStep', 2000), openQuestions: strs(d.openQuestions, 'openQuestions', 20, 1000) }),
  done: (d) => ({ summary: str(d.summary, 'summary', 10000), verification: str(d.verification, 'verification', 10000) }),
};
const ALLOWED_FIELDS = { plan: ['steps'], action: ['summary'], question: ['question', 'options'], handover: ['state', 'nextStep', 'openQuestions'], done: ['summary', 'verification'] };
/** the structured fields for a typed activity: exactly the kind's fields, each bounded; anything else is refused */
export function activityData(kind, data) {
  if (!ACTIVITY_KINDS.includes(kind)) throw new TaskError('kind must be plan, action, question, handover or done', 'invalid_activity');
  const d = data == null ? {} : data;
  if (typeof d !== 'object' || Array.isArray(d)) throw new TaskError('data must be an object', 'invalid_activity');
  const extra = Object.keys(d).filter((k) => !ALLOWED_FIELDS[kind].includes(k));
  if (extra.length) throw new TaskError(`${kind} does not take ${extra.join(', ')}`, 'invalid_activity');
  return ACTIVITY_FIELDS[kind](d);
}
const activityText = (kind, d) => (kind === 'plan' ? d.steps.map((x, i) => `${i + 1}. ${x}`).join('\n')
  : kind === 'question' ? d.question : kind === 'handover' ? `${d.state}\n\nNext: ${d.nextStep}` : kind === 'done' ? d.summary : (d.summary || ''));
/** the delegate reports what it is doing; the people on the task see it, and a question reaches the assignee */
export async function reportActivity(db, me, key, { type, kind, body, data } = {}) {
  const { t } = await readable(db, me, key);
  if (String(t.delegate_id) !== String(me.id)) throw new TaskError('Only the agent this task is delegated to can report on it', 'not_delegate', 403);
  if (kind != null) {
    const d = activityData(kind, data);
    const note = text(body, 'body', 20000, false) || activityText(kind, d);
    if (!note) throw new TaskError('body is required', 'body_required');
    await event(db, t, me, 'activity', kind, null, note, null, d);
    await session(db, t, me.id, KIND_STATE[kind], activityText(kind, d) || note);
    await db.query('UPDATE tasks SET updated_at = now() WHERE id = $1', [t.id]);
    if (kind === 'question') await notifyUsers(db, t, me, [t.assignee_id, t.reviewer_id], 'agent_question', `${actorName(me)} asks: ${d.question.slice(0, 200)}`);
    // a handover is for the NEXT run: it lands in the agent's own feed, so whichever run picks the task up next reads it
    if (kind === 'handover') await agentEvent(db, me.id, t, 'handover', { by: actorName(me), handover: d }, me);
    return getTask(db, me, key);
  }
  if (!ACTIVITY[type]) throw new TaskError('Pass kind (plan, action, question, handover, done) or type (thought, action, ask, result, error)', 'invalid_activity');
  const note = text(body, 'body', 20000);
  await event(db, t, me, 'activity', type, null, note);
  await session(db, t, me.id, ACTIVITY[type], note);
  await db.query('UPDATE tasks SET updated_at = now() WHERE id = $1', [t.id]);
  if (type === 'ask') await notifyUsers(db, t, me, [t.assignee_id, t.reviewer_id], 'agent_question', `${actorName(me)} asks: ${note.slice(0, 200)}`);
  if (type === 'error') await notifyUsers(db, t, me, [t.assignee_id], 'agent_error', `${actorName(me)} hit a problem: ${note.slice(0, 200)}`);
  await emitTaskDirty(t, me.id, 'task_activity');
  return getTask(db, me, key);
}

// ───────────────────────────── claim leases (2026-10-18)
/** How long a claim lasts without a heartbeat. Server-side; a run heartbeats well inside it. */
export const LEASE_MS = 10 * 60 * 1000;
const RUN_ID = /^[A-Za-z0-9._:-]{1,128}$/;
function runIdOf(v, required = true) {
  if (v == null || v === '') { if (required) throw new TaskError('runId is required', 'run_id_required'); return null; }
  if (typeof v !== 'string' || !RUN_ID.test(v)) throw new TaskError('runId is 1 to 128 letters, digits or . _ : -', 'invalid_run_id');
  return v;
}
const renewLease = (db, taskId, agentId, run) => db.query(`UPDATE task_claim_leases SET expires_at = now() + ($4 || ' milliseconds')::interval, heartbeat_at = now()
  WHERE task_id = $1 AND agent_user_id = $2 AND run_id = $3 AND expires_at > now() RETURNING run_id, expires_at, heartbeat_at`, [taskId, agentId, run, String(LEASE_MS)]);
/**
 * End a lease and put the task back where it was before the claim. The DELETE is the gate: whichever caller removes
 * the row (the sweep on either replica, a claim that found it lapsed, or the run releasing it) does the rest, and
 * nobody else does. Back in the queue means: the delegate the claim set is cleared (a person's delegation stays), and
 * a task the run moved on (in progress, blocked) returns to its earlier status when the state machine allows it.
 */
async function endLease(db, where, params, reason) {
  const l = (await db.query(`DELETE FROM task_claim_leases WHERE ${where} RETURNING *`, params)).rows[0];
  if (!l) return null;
  const t = (await db.query(`${SELECT} WHERE t.id = $1`, [l.task_id])).rows[0];
  if (!t) return l;
  const agent = { id: l.agent_user_id, kind: 'agent', name: null };
  const expired = reason === 'lease_expired';
  const clearDelegate = String(t.delegate_id || '') === String(l.agent_user_id) && !l.delegate_before;
  const back = t.status !== l.status_before && ['in_progress', 'blocked'].includes(t.status) && allowedMoves(t.status).includes(l.status_before) ? l.status_before : null;
  if (clearDelegate || back) await db.query('UPDATE tasks SET delegate_id = CASE WHEN $2 THEN NULL ELSE delegate_id END, status = COALESCE($3, status), updated_at = now() WHERE id = $1', [t.id, clearDelegate, back]);
  await event(db, t, agent, reason, null, null, `run ${l.run_id}`);
  if (back) await event(db, t, agent, 'status', t.status, back, expired ? 'The run stopped answering; back in the queue' : 'Released; back in the queue');
  if (clearDelegate) await event(db, t, agent, 'delegated', String(l.agent_user_id), null, expired ? 'lease expired' : 'released');
  await session(db, t, l.agent_user_id, 'pending', expired ? 'The run stopped answering; waiting for a new run' : 'Released; waiting for a new run');
  if (expired) {
    const fresh = (await db.query(`${SELECT} WHERE t.id = $1`, [t.id])).rows[0];
    await agentEvent(db, l.agent_user_id, fresh, 'lease_expired', { runId: l.run_id, expiredAt: l.expires_at, statusBefore: t.status, statusNow: fresh.status, stillDelegated: !clearDelegate }, agent);
  }
  await folderAccess(db, t.id);
  return l;
}
const expireLeaseIfDue = (db, taskId, now = null) => endLease(db, 'task_id = $1 AND expires_at <= COALESCE($2::timestamptz, now())', [taskId, now], 'lease_expired');
/** keep a claim alive: the same agent and run, before it lapses */
export async function heartbeatTask(db, me, key, { runId } = {}) {
  const { t } = await readable(db, me, key); const run = runIdOf(runId);
  const r = (await renewLease(db, t.id, me.id, run)).rows[0];
  if (r) return { key: `T-${t.number}`, lease: { runId: r.run_id, expiresAt: r.expires_at, heartbeatAt: r.heartbeat_at, ttlMs: LEASE_MS } };
  await expireLeaseIfDue(db, t.id);
  const held = (await db.query('SELECT agent_user_id, run_id FROM task_claim_leases WHERE task_id = $1', [t.id])).rows[0];
  if (held) throw new TaskError('Another run holds this task', 'already_claimed', 409);
  throw new TaskError('This run does not hold the task (its lease ended). Read the task and its handover, then claim it again.', 'lease_lost', 409);
}
/** end a claim on purpose: the task goes back to the queue (post a handover first so the next run can continue) */
export async function releaseTask(db, me, key, { runId } = {}) {
  const { t } = await readable(db, me, key); const run = runIdOf(runId);
  const l = await endLease(db, 'task_id = $1 AND agent_user_id = $2 AND run_id = $3', [t.id, me.id, run], 'released');
  return { released: !!l, task: await getTask(db, me, key) };
}
/** the sweep (leader replica, every minute): every lapsed lease ends, and its task goes back to the queue. `now` is
 *  injectable for tests. Safe on two replicas even without the leader lock: endLease's DELETE has one winner. */
export async function sweepExpiredLeases(db, { now = new Date(), batch = 200 } = {}) {
  const due = (await db.query('SELECT task_id FROM task_claim_leases WHERE expires_at <= $1 ORDER BY expires_at LIMIT $2', [now, batch])).rows;
  let expired = 0;
  for (const r of due) if (await expireLeaseIfDue(db, r.task_id, now)) expired++;
  return { expired };
}

// credentials: xtk_<prefix>_<secret>; the prefix finds the row, the SHA-256 of the whole token proves it
const TOKEN_RE = /^xtk_([a-z0-9]{12})_([A-Za-z0-9_-]{32,64})$/;
export async function resolveTaskToken(db, raw) {
  const m = TOKEN_RE.exec(String(raw || '')); if (!m) return null;
  const row = (await db.query('SELECT id, token_hash, agent_user_id, task_id, scopes, expires_at, revoked_at FROM task_agent_tokens WHERE token_prefix = $1', [m[1]])).rows[0];
  if (!row || row.revoked_at || new Date(row.expires_at) <= new Date()) return null;
  const a = Buffer.from(row.token_hash, 'hex'), b = Buffer.from(sha256(raw), 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  db.query('UPDATE task_agent_tokens SET last_used_at = now() WHERE id = $1', [row.id]).catch(() => {});
  return { tokenId: row.id, agentUserId: String(row.agent_user_id), taskId: row.task_id ? String(row.task_id) : null, scopes: row.scopes, expiresAt: row.expires_at };
}
/** One of the caller's agents, by the same rights rule as everywhere (agentAccess.js): the accountable human and,
 *  for a company agent, its workspace admins hold every right; members hold what they were granted. */
async function ownAgent(db, me, agentId, need = 'manage') {
  if (kindOf(me) !== 'human') throw new TaskError('Only a person manages agents', 'not_allowed', 403);
  if (!UUID.test(String(agentId))) throw new TaskError('Agent not found', 'agent_not_found', 404);
  const a = (await db.query(`SELECT u.id, COALESCE(u.display_name, u.username) AS name, u.username FROM agent_identities ai JOIN users u ON u.id = ai.user_id WHERE ai.user_id = $1 AND ai.status <> 'retired'`, [agentId])).rows[0];
  if (!a) throw new TaskError('Agent not found', 'agent_not_found', 404);
  const ok = need === 'manage' ? (await agentAccess.rightsOf(db, me.id, a.id)).manage : await agentAccess.holds(db, me.id, a.id, need);
  if (!ok) throw new TaskError('Agent not found', 'agent_not_found', 404);
  return a;
}
async function mint(db, owner, agentUserId, { scopes, label, days, taskId }) {
  const sc = [...new Set(Array.isArray(scopes) && scopes.length ? scopes : ['tasks:read', 'tasks:write'])];
  if (sc.some((x) => !['tasks:read', 'tasks:write'].includes(x))) throw new TaskError('scopes are tasks:read and tasks:write', 'invalid_scope');
  const d = Math.min(Math.max(parseInt(days, 10) || 90, 1), 365);
  const prefix = crypto.randomBytes(9).toString('base64').replace(/[^a-z0-9]/gi, '').toLowerCase().padEnd(12, '0').slice(0, 12);
  const token = `xtk_${prefix}_${crypto.randomBytes(32).toString('base64url')}`;
  const row = (await db.query(`INSERT INTO task_agent_tokens (token_prefix, token_hash, agent_user_id, owner_user_id, task_id, scopes, label, expires_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7, now() + ($8 || ' days')::interval) RETURNING id, expires_at`, [prefix, sha256(token), agentUserId, owner.id, taskId || null, sc, String(label || '').slice(0, 80), String(d)])).rows[0];
  return { id: row.id, token, scopes: sc, expiresAt: row.expires_at, taskId: taskId || null };
}
/** a scoped Tasks credential for one of the caller's agents; the secret is shown once */
export async function mintAgentToken(db, me, { agentId, scopes, label, days } = {}) {
  const a = await ownAgent(db, me, agentId, 'runner');
  return { ...(await mint(db, me, a.id, { scopes, label, days })), agent: { id: String(a.id), name: a.name, username: a.username } };
}
export async function revokeAgentToken(db, me, tokenId) {
  if (!UUID.test(String(tokenId))) throw new TaskError('Token not found', 'token_not_found', 404);
  const r = await db.query('UPDATE task_agent_tokens SET revoked_at = now() WHERE id = $1 AND owner_user_id = $2 AND revoked_at IS NULL', [tokenId, me.id]);
  if (!r.rowCount) throw new TaskError('Token not found', 'token_not_found', 404);
  return { revoked: true };
}
/** the caller's agents, with their credentials (never the secrets), webhook, and the tasks delegated to them */
export async function listMyAgents(db, me) {
  if (kindOf(me) !== 'human') return [];
  const agents = (await db.query(`SELECT u.id, u.username, COALESCE(u.display_name, u.username) AS name, ai.agent_role, ai.agent_origin, ai.created_at,
      (SELECT url FROM task_agent_webhooks w WHERE w.agent_user_id = u.id) AS webhook,
      (SELECT count(*)::int FROM tasks t WHERE t.delegate_id = u.id AND t.deleted_at IS NULL AND t.status NOT IN ('done', 'wont_do')) AS open_tasks
    FROM agent_identities ai JOIN users u ON u.id = ai.user_id WHERE ai.owner_user_id = $1 ORDER BY ai.created_at`, [me.id])).rows;
  const toks = (await db.query(`SELECT k.id, k.agent_user_id, k.token_prefix, k.scopes, k.label, k.expires_at, k.last_used_at, k.created_at, k.task_id, t.number
    FROM task_agent_tokens k LEFT JOIN tasks t ON t.id = k.task_id WHERE k.owner_user_id = $1 AND k.revoked_at IS NULL AND k.expires_at > now() ORDER BY k.created_at DESC`, [me.id])).rows;
  const list = agents.map((a) => ({ id: String(a.id), username: a.username, name: a.name, role: a.agent_role, origin: a.agent_origin, webhook: a.webhook || null, openTasks: a.open_tasks,
    tokens: toks.filter((k) => String(k.agent_user_id) === String(a.id)).map((k) => ({ id: k.id, hint: `xtk_${k.token_prefix}_…`, scopes: k.scopes, label: k.label, expiresAt: k.expires_at, lastUsedAt: k.last_used_at, createdAt: k.created_at, task: k.number ? `T-${k.number}` : null })) }));
  // the projects each agent may work in (what an MCP sign-in can see)
  for (const a of list) a.projects = (await listTaskProjects(db, { id: a.id })).map((p) => ({ id: p.id, name: p.name, canEdit: p.canEdit }));
  return list;
}
/** where the agent is told; the signing secret is shown once */
export async function setAgentWebhook(db, me, { agentId, url } = {}) {
  const a = await ownAgent(db, me, agentId);
  if (!url) { await db.query('DELETE FROM task_agent_webhooks WHERE agent_user_id = $1', [a.id]); return { removed: true }; }
  try { assertSafeEndpointUrl(String(url)); } catch (e) { throw new TaskError(e.message || 'That address can’t be used', 'unsafe_url'); }
  const secret = crypto.randomBytes(32).toString('base64url');
  await db.query(`INSERT INTO task_agent_webhooks (agent_user_id, owner_user_id, url, secret) VALUES ($1, $2, $3, $4)
    ON CONFLICT (agent_user_id) DO UPDATE SET url = EXCLUDED.url, secret = EXCLUDED.secret, updated_at = now()`, [a.id, me.id, String(url).slice(0, 2000), secret]);
  return { url: String(url), secret };
}
/** what the agent has been told, after a cursor (pull) */
export async function agentEvents(db, me, { after, limit } = {}) {
  if (kindOf(me) !== 'agent') throw new TaskError('Only an agent has an event feed', 'not_agent', 403);
  const n = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 200), cur = /^\d{1,18}$/.test(String(after || '')) ? String(after) : '0';
  const rows = (await db.query(`SELECT id, kind, payload, created_at FROM task_agent_events WHERE agent_user_id = $1 AND id > $2 ORDER BY id LIMIT ${n}`, [me.id, cur])).rows;
  return { events: rows.map((r) => ({ id: String(r.id), kind: r.kind, task: r.payload, at: r.created_at })), cursor: rows.length ? String(rows.at(-1).id) : cur };
}
/** push: POST each due event to its agent's webhook, signed (X-Xeno-Signature: t=<unix>,v1=<hmac-sha256(t.body)>) */
export async function deliverAgentEvents(db, { send = safeRequest, batch = 50 } = {}) {
  const rows = (await db.query(`SELECT e.id, e.agent_user_id, e.kind, e.payload, e.created_at, e.attempts, w.url, w.secret FROM task_agent_events e
    JOIN task_agent_webhooks w ON w.agent_user_id = e.agent_user_id WHERE e.delivered_at IS NULL AND e.next_attempt_at <= now() AND e.attempts < 8 ORDER BY e.id LIMIT ${batch}`)).rows;
  let sent = 0, failed = 0;
  for (const r of rows) {
    const body = JSON.stringify({ id: String(r.id), kind: r.kind, task: r.payload, at: r.created_at });
    const ts = Math.floor(Date.now() / 1000), sig = crypto.createHmac('sha256', r.secret).update(`${ts}.${body}`).digest('hex');
    let ok = false, err = '';
    try { const res = await send(r.url, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'XENO-Tasks/1', 'x-xeno-event': r.kind, 'x-xeno-delivery': String(r.id), 'x-xeno-signature': `t=${ts},v1=${sig}` }, body, timeoutMs: 8000, maxBytes: 64 * 1024 }); ok = res && res.status >= 200 && res.status < 300; if (!ok) err = `HTTP ${res && res.status}`; }
    catch (e) { err = String(e.message || e).slice(0, 300); }
    if (ok) { await db.query('UPDATE task_agent_events SET delivered_at = now(), attempts = attempts + 1, last_error = NULL WHERE id = $1', [r.id]); sent++; }
    else { await db.query(`UPDATE task_agent_events SET attempts = attempts + 1, last_error = $2, next_attempt_at = now() + (power(2, attempts) * interval '30 seconds') WHERE id = $1`, [r.id, err]); failed++; }
  }
  return { sent, failed };
}

/** "Copy for agent", two-way: the caller's hand-off agent becomes the delegate, with a credential for THIS task only */
export async function handoffTask(db, me, key) {
  const { t, s } = await readable(db, me, key);
  if (kindOf(me) !== 'human') throw new TaskError('Only a person hands a task off', 'not_allowed', 403);
  if (!mayWork(me, t, s)) throw new TaskError(NOT_YOURS, 'not_your_task', 403);
  let agent = (await db.query(`SELECT u.id, u.username, COALESCE(u.display_name, u.username) AS name FROM agent_identities ai JOIN users u ON u.id = ai.user_id
    WHERE ai.owner_user_id = $1 AND ai.agent_origin = 'handoff' ORDER BY ai.created_at LIMIT 1`, [me.id])).rows[0];
  if (!agent) {
    const owner = (await db.query('SELECT id, username FROM users WHERE id = $1', [me.id])).rows[0];
    const made = await createAgent(db, { id: owner.id, kind: 'human', handle: owner.username }, { name: 'agent', displayName: `${me.name || owner.username}'s agent`, agentRole: 'personal', agentOrigin: 'handoff' });
    const row = (await db.query('SELECT id, username FROM users WHERE username = $1', [made.agent.handle])).rows[0];
    // createAgent also mints a general API key nobody will ever see; a hand-off agent works only through its
    // task-scoped credential, so that key is switched off (least privilege)
    await db.query('UPDATE api_keys SET is_active = false WHERE user_id = $1', [row.id]);
    agent = { id: row.id, username: row.username, name: `${me.name || owner.username}'s agent` };
  }
  // a hand-off agent works the task it is handed: task-level access, not the whole project
  if (String(t.delegate_id || '') !== String(agent.id)) {
    await db.query('UPDATE tasks SET delegate_id = $2, assignee_id = COALESCE(assignee_id, $3), updated_at = now() WHERE id = $1', [t.id, agent.id, me.id]);
    await event(db, t, me, 'delegated', t.delegate_id ? String(t.delegate_id) : null, String(agent.id), 'handed off');
    await db.query('DELETE FROM task_claim_leases WHERE task_id = $1 AND agent_user_id <> $2', [t.id, agent.id]);
    if (t.delegate_id) await agentEvent(db, t.delegate_id, t, 'undelegated', {}, me);
    await agentEvent(db, agent.id, t, 'delegated', { by: actorName(me), handoff: true }, me);
    await session(db, t, agent.id, 'pending', 'Handed off. Waiting for the agent to connect.');
    await watch(db, t.id, agent.id);
  }
  const tok = await mint(db, me, agent.id, { scopes: ['tasks:read', 'tasks:write'], label: `Hand-off T-${t.number}`, days: 7, taskId: t.id });
  await emitTaskDirty({ ...t, delegate_id: agent.id }, me.id, 'task_handoff');
  return { token: tok.token, expiresAt: tok.expiresAt, agent: { id: String(agent.id), name: agent.name }, task: await getTask(db, me, key) };
}

/** a new agent for Tasks: the platform's agent identity, with its general API key switched off — it works only through
 *  the scoped Tasks credentials minted for it (least privilege) */
export async function createTaskAgent(db, me, { name } = {}) {
  if (kindOf(me) !== 'human') throw new TaskError('Only a person creates agents', 'not_allowed', 403);
  const label = String(name || '').trim().slice(0, 60);
  if (!label) throw new TaskError('Give the agent a name', 'name_required');
  const owner = (await db.query('SELECT id, username FROM users WHERE id = $1', [me.id])).rows[0];
  let made;
  try { made = await createAgent(db, { id: owner.id, kind: 'human', handle: owner.username }, { name: label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'agent', displayName: label, agentRole: 'worker', agentOrigin: 'tasks' }); }
  catch (e) { throw asTaskError(e); }
  const row = (await db.query('SELECT id, username FROM users WHERE username = $1', [made.agent.handle])).rows[0];
  await db.query('UPDATE api_keys SET is_active = false WHERE user_id = $1', [row.id]);
  return { agent: { id: String(row.id), username: row.username, name: label } };
}

// ───────────────────────────── MCP sign-in: the person's agent, and the projects it works in

/** The agent a person's MCP sign-in acts as. Signing in an agent CLI never lets it act as the person:
 *  it gets the person's own agent for that app (one per app name), owned by them, with its general
 *  API key switched off. Reused on every later sign-in from the same app. */
/** The agent a person bound this app to ("Act as" on the consent screen), when it is still theirs and usable. */
export async function boundAgentFor(db, ownerId, clientId) {
  const r = (await db.query(`SELECT b.agent_user_id FROM mcp_client_agent_bindings b JOIN agent_identities ai ON ai.user_id = b.agent_user_id
    WHERE b.owner_user_id = $1 AND b.client_id = $2 AND ai.owner_user_id = $1 AND ai.status = 'active'`, [ownerId, clientId])).rows[0];
  return r ? String(r.agent_user_id) : null;
}
/** Bind (or, with null, unbind) an app to one of the person's own agents. */
export async function bindClientAgent(db, ownerId, clientId, agentUserId) {
  if (!agentUserId) { await db.query('DELETE FROM mcp_client_agent_bindings WHERE owner_user_id = $1 AND client_id = $2', [ownerId, clientId]); return null; }
  await db.query(`INSERT INTO mcp_client_agent_bindings (owner_user_id, client_id, agent_user_id) VALUES ($1, $2, $3)
    ON CONFLICT (owner_user_id, client_id) DO UPDATE SET agent_user_id = EXCLUDED.agent_user_id`, [ownerId, clientId, agentUserId]);
  return String(agentUserId);
}
export async function mcpAgentFor(db, ownerId, appName) {
  const label = String(appName || 'MCP app').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 60) || 'MCP app';
  const pick = async (byName) => (await db.query(`SELECT u.id FROM agent_identities ai JOIN users u ON u.id = ai.user_id
    WHERE ai.owner_user_id = $1 AND ai.agent_origin = 'mcp' ${byName ? 'AND COALESCE(u.display_name, u.username) = $2' : ''} ORDER BY ai.created_at LIMIT 1`,
    byName ? [ownerId, label] : [ownerId])).rows[0];
  const hit = await pick(true); if (hit) return String(hit.id);
  const owner = (await db.query('SELECT id, username FROM users WHERE id = $1', [ownerId])).rows[0];
  if (!owner) throw new TaskError('Account not found', 'account_not_found', 401);
  try {
    const made = await createAgent(db, { id: owner.id, kind: 'human', handle: owner.username }, { name: label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mcp', displayName: label, agentRole: 'worker', agentOrigin: 'mcp', cap: DEFAULT_AGENT_CAP + MCP_AGENT_HEADROOM });
    const row = (await db.query('SELECT id FROM users WHERE username = $1', [made.agent.handle])).rows[0];
    await db.query('UPDATE api_keys SET is_active = false WHERE user_id = $1', [row.id]);
    return String(row.id);
  } catch (e) {
    // at the agent cap, share the person's existing MCP agent rather than refusing the sign-in
    const any = await pick(false); if (any) return String(any.id);
    throw asTaskError(e);
  }
}

/** Projects the caller can see tasks in (people: their projects; agents: the ones shared with them). */
export async function listTaskProjects(db, me) {
  // a workspace's project has no tuple of its own: its people reach it through the workspace
  const rows = (await db.query(`SELECT DISTINCT p.id, p.name, p.area FROM relationship_tuples r JOIN chat_projects p
      ON (r.object_type = 'project' AND p.id::text = r.object_id) OR (r.object_type = 'workspace' AND p.workspace_id::text = r.object_id)
    WHERE r.subject_type = 'user' AND r.subject_id = $1 AND NOT p.is_archived ORDER BY p.name`, [String(me.id)])).rows;
  const out = [];
  for (const p of rows) { if (!(await rel(db, me.id, p.id, 'viewer'))) continue; out.push({ id: String(p.id), name: p.name, area: p.area || null, canEdit: await rel(db, me.id, p.id, 'editor') }); }
  return out;
}

/** Which projects one of the caller's agents may work in. */
export async function agentProjects(db, me, agentId) {
  const a = await ownAgent(db, me, agentId);
  return { agent: { id: String(a.id), name: a.name }, projects: await listTaskProjects(db, { id: a.id }) };
}
/** Let one of the caller's agents work in a project (editor: take tasks, comment, report, send for review;
 *  it can still never accept its own work). Same tuple a project share writes; needs project admin. */
export async function addAgentProject(db, me, agentId, projectId, relation = 'editor') {
  const a = await ownAgent(db, me, agentId);
  if (!UUID.test(String(projectId))) throw new TaskError('Project not found', 'project_not_found', 404);
  if (!['viewer', 'editor'].includes(relation)) throw new TaskError('relation is viewer or editor', 'invalid_relation');
  if (!(await rel(db, me.id, projectId, 'viewer'))) throw new TaskError('Project not found', 'project_not_found', 404);
  if (!(await rel(db, me.id, projectId, 'admin'))) throw new TaskError('Only a project admin can add an agent to it', 'not_allowed', 403);
  await db.query(`DELETE FROM relationship_tuples WHERE object_type = 'project' AND object_id = $1 AND subject_type = 'user' AND subject_id = $2 AND relation IN ('viewer','reviewer','editor','admin')`, [String(projectId), String(a.id)]);
  await writeTuples(db, { writes: [{ object: `project:${projectId}`, relation, subject: `user:${a.id}` }] });
  return agentProjects(db, me, agentId);
}
export async function removeAgentProject(db, me, agentId, projectId) {
  const a = await ownAgent(db, me, agentId);
  if (!UUID.test(String(projectId))) throw new TaskError('Project not found', 'project_not_found', 404);
  await db.query(`DELETE FROM relationship_tuples WHERE object_type = 'project' AND object_id = $1 AND subject_type = 'user' AND subject_id = $2 AND relation IN ('viewer','reviewer','editor','admin')`, [String(projectId), String(a.id)]);
  return agentProjects(db, me, agentId);
}

/**
 * Keep the owner's built-in `XENO Personal ACP` chat agent in sync with the owner's non-archived projects
 * so sandboxed Personal ACP Chat can read/work across the owner's XENO Workspace without manual sharing.
 *
 * Security invariants:
 *   - Strict 1:1: acts only for `ownerUserId`'s own `XENO Personal ACP` MCP agent identity.
 *   - Zero privilege escalation: owner-admin projects grant `editor` (never `admin`; agent can never accept
 *     its own work); owner-viewer/editor projects grant read-only `viewer`.
 *   - Projects the owner loses access to (or archives) are pruned on sync.
 */
export async function syncPersonalAcpOwnerProjects(db, ownerUserId, agentUserId = null) {
  if (!ownerUserId) return { agentUserId: null, syncedCount: 0 };
  const aid = String(agentUserId || await mcpAgentFor(db, ownerUserId, 'XENO Personal ACP'));
  const visible = await listTaskProjects(db, { id: ownerUserId });
  const ownedDirect = (await db.query(
    `SELECT id FROM chat_projects WHERE owner_user_id = $1 AND NOT is_archived`,
    [ownerUserId],
  )).rows;

  const desired = new Map();
  for (const p of visible) {
    const isAdmin = await rel(db, ownerUserId, p.id, 'admin');
    desired.set(String(p.id), isAdmin ? 'editor' : 'viewer');
  }
  for (const row of ownedDirect) {
    const pid = String(row.id);
    if (!desired.has(pid)) desired.set(pid, 'editor');
  }

  const existingRows = (await db.query(
    `SELECT object_id, relation FROM relationship_tuples
      WHERE object_type = 'project' AND subject_type = 'user' AND subject_id = $1
        AND relation IN ('viewer', 'reviewer', 'editor', 'admin')`,
    [aid],
  )).rows;

  const writes = [];
  const deletes = [];
  const seenCorrect = new Set();
  for (const row of existingRows) {
    const pid = String(row.object_id);
    const want = desired.get(pid);
    if (!want || row.relation !== want) {
      deletes.push({ object: `project:${pid}`, relation: row.relation, subject: `user:${aid}` });
    } else {
      seenCorrect.add(pid);
    }
  }
  for (const [pid, want] of desired.entries()) {
    if (!seenCorrect.has(pid)) {
      writes.push({ object: `project:${pid}`, relation: want, subject: `user:${aid}` });
    }
  }
  if (deletes.length || writes.length) {
    await writeTuples(db, { deletes, writes });
  }
  return { agentUserId: aid, syncedCount: desired.size };
}
