/**
 * commandCenter.js — Live Overview Command Center aggregator, SSE event bus, and Project Activity feed.
 *
 * Unifies the Full Platform Loop into one concurrent, ReBAC-safe server read (`getCommandCenterSnapshot`):
 *   - animaPulse     always-on Anima Minds status, latest executive briefs, pending Soul proposals, Personal ACP bridges
 *   - needsYou       actionable human-in-the-loop blockers across Tasks, Anima, ACP, Handoffs, Automate, Media & Schedules
 *   - runningNow     live execution across Anima wakes, Personal ACP turns, Cloud Agents, Media renders, Automate & Compute
 *   - divisions      live Division command cards (objectives %, active runs, open/blocked tasks, budget meter, handoffs)
 *   - projects       real Postgres task/milestone/health/division rollups (replacing 0/0 hardcoded placeholders)
 *   - modeKpis       real 7-day mode-native metrics across all 7 modes (studio, dev, office, social, corpo, research, tools)
 *   - recentWork     unified cross-mode recent work across Canvases, Tasks, Anima Minds, Projects, Chats, Media & Files
 *
 * Security invariants (fail-closed):
 *   - Every read is scoped to the authenticated human `userId` and checked via ReBAC (`project:<id>#viewer`,
 *     `workspace:<id>#viewer`, `conversation:<id>#viewer`) or strict `owner_user_id = $1`.
 *   - Every domain section runs concurrently in `Promise.allSettled` so one degraded subsystem never blanks Overview.
 */
import { check } from '../utils/authzReBAC.js';
import { EFFECTIVE_CONVERSATION_AREA } from '../utils/resourceArea.js';
import { listTasks } from './xenoTasks.js';
import { listLibraryItems } from './libraryAssets.js';
import * as divisionsSvc from './workforceDivisions.js';
import * as divisionBudget from './divisionAgentBudget.js';
import * as workforceEvents from './workforceEvents.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WEEK_DAYS = 7;
const ALL_MODES = ['studio', 'dev', 'office', 'social', 'corpo', 'research', 'tools'];

// ─────────────────────────────────────────────────────────────────────────────
// Lightweight In-Process Workspace Event Bus (feeds GET /api/workspace/events)
// ─────────────────────────────────────────────────────────────────────────────
const userListeners = new Map(); // userId -> Set<(event) => void>

/** Notify active Overview SSE clients for a user that live platform state changed. */
export function emitWorkspaceEvent(userId, event = {}) {
  if (!userId) return;
  const key = String(userId);
  const set = userListeners.get(key);
  if (!set || set.size === 0) return;
  const payload = {
    type: String(event.type || 'command_center_dirty'),
    source: String(event.source || 'platform'),
    ref: event.ref || null,
    at: new Date().toISOString(),
  };
  for (const fn of set) {
    try { fn(payload); } catch { /* never let one SSE listener break emitters */ }
  }
}

/** Subscribe to real-time Overview events for one user. Returns an unsubscribe callback. */
export function subscribeWorkspaceEvents(userId, listener) {
  const key = String(userId);
  let set = userListeners.get(key);
  if (!set) { set = new Set(); userListeners.set(key, set); }
  set.add(listener);
  return () => {
    const cur = userListeners.get(key);
    if (!cur) return;
    cur.delete(listener);
    if (cur.size === 0) userListeners.delete(key);
  };
}

/**
 * Compact cross-replica change fingerprint for SSE polling fallback (~1ms single query).
 * Detects writes landed on other backend replicas (e.g., background leader animaWakeWorker).
 */
export async function getCommandCenterFingerprint(db, userId) {
  const uid = String(userId || '').trim();
  if (!UUID_RE.test(uid)) return '0';
  const [animaQ, acpQ, taskQ, runQ, handoffQ, notifQ, canvasQ] = await Promise.allSettled([
    db.query(
      `SELECT count(*) FILTER (WHERE q.state IN ('queued','waking','running'))::int AS live,
              max(GREATEST(q.created_at, COALESCE(q.ended_at, q.created_at))) AS latest,
              (SELECT count(*)::int FROM anima_soul_entries se
                 JOIN anima_instances ai ON ai.id = se.anima_id
                WHERE ai.owner_user_id = $1 AND se.state = 'new') AS proposals
         FROM anima_wake_queue q
         JOIN anima_instances a ON a.id = q.anima_id
        WHERE a.owner_user_id = $1`,
      [uid],
    ),
    db.query(
      `SELECT count(*) FILTER (WHERE state IN ('queued','sent','running','waiting_permission') AND deadline > now())::int AS live,
              max(updated_at) AS latest
         FROM acp_turns WHERE user_id = $1`,
      [uid],
    ),
    db.query(
      `SELECT count(*) FILTER (WHERE status = 'in_review' AND reviewer_id = $1)::int AS review,
              max(updated_at) AS latest
         FROM tasks WHERE deleted_at IS NULL AND (owner_user_id = $1 OR assignee_id = $1 OR reviewer_id = $1)`,
      [uid],
    ),
    db.query(
      `SELECT count(*) FILTER (WHERE state IN ('starting','queued','running'))::int AS live,
              max(COALESCE(ended_at, created_at)) AS latest
         FROM agent_cloud_runs WHERE owner_user_id = $1`,
      [uid],
    ),
    db.query(
      `SELECT count(*) FILTER (WHERE state = 'offered')::int AS pending,
              max(updated_at) AS latest
         FROM workforce_handoffs
        WHERE target_principal_id = $1 OR source_principal_id = $1
           OR target_principal_id IN (SELECT user_id FROM agent_identities WHERE owner_user_id = $1)`,
      [uid],
    ),
    db.query(
      `SELECT count(*) FILTER (WHERE read_at IS NULL AND archived_at IS NULL AND (snoozed_until IS NULL OR snoozed_until <= now()))::int AS unread,
              max(GREATEST(created_at, COALESCE(read_at, created_at), COALESCE(archived_at, created_at))) AS latest
         FROM user_notifications WHERE user_id = $1`,
      [uid],
    ),
    db.query(
      `SELECT max(updated_at) AS latest
         FROM canvases WHERE deleted_at IS NULL AND owner_user_id = $1`,
      [uid],
    ),
  ]);

  const row = (res) => (res.status === 'fulfilled' && res.value?.rows?.[0] ? res.value.rows[0] : {});
  const a = row(animaQ);
  const p = row(acpQ);
  const t = row(taskQ);
  const r = row(runQ);
  const h = row(handoffQ);
  const n = row(notifQ);
  const c = row(canvasQ);
  const ts = (v) => (v ? new Date(v).getTime() : 0);
  return [
    a.live || 0, a.proposals || 0, ts(a.latest),
    p.live || 0, ts(p.latest),
    t.review || 0, ts(t.latest),
    r.live || 0, ts(r.latest),
    h.pending || 0, ts(h.latest),
    n.unread || 0, ts(n.latest),
    ts(c.latest),
  ].join(':');
}

// ─────────────────────────────────────────────────────────────────────────────
// Pure Domain Helpers (exported for deterministic unit tests)
// ─────────────────────────────────────────────────────────────────────────────

/** Honest project health computed purely from live task counts and overdue state. */
export function computeProjectHealth({ total = 0, done = 0, blocked = 0, overdue = 0 } = {}) {
  const tot = Number(total) || 0;
  if (tot <= 0) return null;
  if (Number(blocked) > 0) return 'blocked';
  if (Number(overdue) > 0) return 'at_risk';
  return 'on_track';
}

function emptyWeekSeries() {
  return Array(WEEK_DAYS).fill(0);
}

function addDayBucket(series, agoDays, count) {
  const idx = WEEK_DAYS - 1 - Number(agoDays);
  if (idx >= 0 && idx < WEEK_DAYS) {
    series[idx] += Number(count) || 0;
  }
}

/** Build mode-native 7-day KPI cards from raw per-mode activity buckets. */
export function buildModeKpis(buckets = {}) {
  const out = {};
  const specs = {
    studio: [
      ['media', 'Generations', 'generate'],
      ['canvases', 'Canvases updated', 'create'],
      ['chats', 'Chats', ''],
    ],
    dev: [
      ['agentRuns', 'Agent & ACP runs', 'agents'],
      ['animaWakes', 'Anima wakes', 'agents'],
      ['automateRuns', 'Automations', 'automate'],
      ['chats', 'Chats', ''],
    ],
    office: [
      ['docs', 'Docs & files', 'write'],
      ['chats', 'Chats', ''],
      ['messages', 'Messages', ''],
    ],
    social: [
      ['chats', 'Chats', ''],
      ['messages', 'Messages', ''],
      ['tasksDone', 'Tasks completed', ''],
    ],
    corpo: [
      ['tasksDone', 'Tasks completed', 'company'],
      ['chats', 'Chats', ''],
      ['messages', 'Messages', ''],
    ],
    research: [
      ['chats', 'Research chats', 'notebooks'],
      ['messages', 'Messages', ''],
      ['tasksDone', 'Claims & tasks', ''],
    ],
    tools: [
      ['media', 'Outputs & transforms', 'image'],
      ['docs', 'Files processed', 'documents'],
      ['chats', 'Chats', ''],
    ],
  };

  for (const mode of ALL_MODES) {
    const b = buckets[mode] || {};
    const cards = [];
    for (const [key, label, zone] of specs[mode] || []) {
      const series = Array.isArray(b[key]) && b[key].length === WEEK_DAYS ? b[key] : emptyWeekSeries();
      const value = series.reduce((sum, n) => sum + (Number(n) || 0), 0);
      if (value > 0 || cards.length === 0) {
        cards.push({ id: key, label, value, unit: '', series: series.slice(), area: zone });
      }
    }
    const nonZero = cards.filter((c) => c.value > 0);
    if (nonZero.length > 0) {
      out[mode] = nonZero.slice(0, 3);
    }
  }
  return out;
}

// ─────────────────────────────────────────────────────────────────────────────
// Section Loaders (all strictly scoped & fail-isolated)
// ─────────────────────────────────────────────────────────────────────────────

async function loadAnimaPulse(db, userId) {
  const [mindsRes, proposalsRes, briefsRes, acpRes] = await Promise.allSettled([
    db.query(
      `SELECT a.id, a.name, a.role, a.state, a.autonomy_mode, a.model_pref,
              a.daily_credits_used, a.daily_credit_cap, a.daily_credits_date,
              a.last_wake_at, a.last_heartbeat_at, a.updated_at,
              (SELECT count(*)::int FROM anima_triggers t WHERE t.anima_id = a.id AND t.enabled = true) AS active_triggers,
              (SELECT count(*)::int FROM anima_soul_entries se WHERE se.anima_id = a.id AND se.state = 'new') AS pending_proposals,
              (SELECT count(*)::int FROM anima_soul_entries se WHERE se.anima_id = a.id AND se.state = 'kept') AS soul_count
         FROM anima_instances a
        WHERE a.owner_user_id = $1 AND a.state <> 'archived'
        ORDER BY (a.state IN ('awake', 'waking')) DESC, COALESCE(a.last_wake_at, a.updated_at) DESC
        LIMIT 8`,
      [userId],
    ),
    db.query(
      `SELECT count(*)::int AS n
         FROM anima_soul_entries se
         JOIN anima_instances a ON a.id = se.anima_id
        WHERE a.owner_user_id = $1 AND a.state <> 'archived' AND se.state = 'new'`,
      [userId],
    ),
    db.query(
      `SELECT q.id, q.anima_id, a.name AS anima_name, a.role AS anima_role,
              q.source_kind, q.result_summary, q.soul_proposals_count, q.credits_used, q.ended_at
         FROM anima_wake_queue q
         JOIN anima_instances a ON a.id = q.anima_id
        WHERE a.owner_user_id = $1 AND q.state = 'completed' AND q.result_summary IS NOT NULL
        ORDER BY q.ended_at DESC NULLS LAST
        LIMIT 4`,
      [userId],
    ),
    db.query(
      `SELECT id, label, acp_providers, last_seen_at
         FROM browser_installations
        WHERE user_id = $1 AND surface = 'acp' AND revoked_at IS NULL AND enabled = true
          AND last_seen_at > now() - interval '90 seconds'
        ORDER BY last_seen_at DESC`,
      [userId],
    ),
  ]);

  const minds = (mindsRes.status === 'fulfilled' ? mindsRes.value.rows : []).map((m) => ({
    id: String(m.id),
    name: m.name,
    role: m.role || '',
    state: m.state,
    autonomyMode: m.autonomy_mode,
    modelPref: m.model_pref,
    activeTriggers: Number(m.active_triggers || 0),
    pendingProposals: Number(m.pending_proposals || 0),
    soulCount: Number(m.soul_count || 0),
    dailyCreditsUsed: Number(m.daily_credits_used || 0),
    dailyCreditCap: Number(m.daily_credit_cap || 0),
    lastWakeAt: m.last_wake_at || null,
  }));

  const pendingProposals = proposalsRes.status === 'fulfilled'
    ? Number(proposalsRes.value.rows[0]?.n || 0)
    : minds.reduce((sum, m) => sum + m.pendingProposals, 0);

  const latestBriefs = (briefsRes.status === 'fulfilled' ? briefsRes.value.rows : []).map((b) => ({
    wakeId: String(b.id),
    animaId: String(b.anima_id),
    animaName: b.anima_name,
    animaRole: b.anima_role || '',
    sourceKind: b.source_kind,
    summary: String(b.result_summary || '').slice(0, 420),
    soulProposalsCount: Number(b.soul_proposals_count || 0),
    creditsUsed: Number(b.credits_used || 0),
    at: b.ended_at,
  }));

  const acpRows = acpRes.status === 'fulfilled' ? acpRes.value.rows : [];
  const acpProviders = [];
  for (const b of acpRows) {
    const provs = Array.isArray(b.acp_providers) ? b.acp_providers : [];
    for (const p of provs) {
      const id = typeof p === 'string' ? p : (p?.id || p?.providerId);
      if (id && !acpProviders.includes(id)) acpProviders.push(id);
    }
  }

  return {
    totalMinds: minds.length,
    awakeMinds: minds.filter((m) => m.state === 'awake' || m.state === 'waking').length,
    asleepMinds: minds.filter((m) => m.state === 'asleep' || m.state === 'provisioned').length,
    pausedMinds: minds.filter((m) => m.state === 'paused').length,
    pendingProposals,
    minds,
    latestBriefs,
    acpBridgesOnline: acpRows.length,
    acpProviders,
  };
}

export async function loadUnifiedNeedsYou(db, userId, { area = null } = {}) {
  const items = [];
  const actor = { id: String(userId), kind: 'human' };

  const [
    reviewTasksRes,
    blockedTasksRes,
    animaApprovalsRes,
    soulProposalsRes,
    animaFailuresRes,
    acpPermRes,
    handoffsRes,
    automateFailRes,
    mediaApprovalRes,
    schedFailRes,
    openCircuitsRes,
  ] = await Promise.allSettled([
    listTasks(db, actor, { status: 'in_review', limit: 30, ...(area ? { area } : {}) }),
    listTasks(db, actor, { status: 'blocked', limit: 20, ...(area ? { area } : {}) }),
    db.query(
      `SELECT ap.id, ap.anima_id, ap.tool_name, ap.title, ap.detail, ap.risk_level, ap.created_at, a.name AS anima_name
         FROM anima_approvals ap
         JOIN anima_instances a ON a.id = ap.anima_id
        WHERE ap.owner_user_id = $1 AND ap.state = 'pending' AND ap.expires_at > now()
        ORDER BY ap.created_at DESC LIMIT 12`,
      [userId],
    ),
    db.query(
      `SELECT se.id, se.anima_id, se.entry_kind, se.title, se.body, se.created_at, a.name AS anima_name
         FROM anima_soul_entries se
         JOIN anima_instances a ON a.id = se.anima_id
        WHERE a.owner_user_id = $1 AND a.state <> 'archived' AND se.state = 'new'
        ORDER BY se.created_at DESC LIMIT 12`,
      [userId],
    ),
    db.query(
      `SELECT q.id, q.anima_id, a.name AS anima_name, q.state, q.source_kind, q.error_message, q.ended_at, q.created_at
         FROM anima_wake_queue q
         JOIN anima_instances a ON a.id = q.anima_id
        WHERE a.owner_user_id = $1 AND q.state IN ('failed', 'refused')
          AND COALESCE(q.ended_at, q.created_at) >= now() - interval '72 hours'
        ORDER BY COALESCE(q.ended_at, q.created_at) DESC LIMIT 8`,
      [userId],
    ),
    db.query(
      `SELECT turn_id, provider_id, model_id, conversation_id, surface, prompt, updated_at
         FROM acp_turns
        WHERE user_id = $1 AND state = 'waiting_permission' AND deadline > now()
        ORDER BY updated_at DESC LIMIT 6`,
      [userId],
    ),
    db.query(
      `SELECT h.id, h.work_ref_type, h.work_ref_id, h.source_division_id, h.target_division_id, h.expires_at,
              COALESCE(su.display_name, su.username) AS source_name,
              td.name AS target_division_name
         FROM workforce_handoffs h
         LEFT JOIN users su ON su.id = h.source_principal_id
         LEFT JOIN workforce_divisions td ON td.id = h.target_division_id
        WHERE h.state = 'offered'
          AND (h.target_principal_id = $1 OR h.target_principal_id IN (SELECT user_id FROM agent_identities WHERE owner_user_id = $1))
        ORDER BY h.id DESC LIMIT 10`,
      [userId],
    ),
    db.query(
      `SELECT r.id, r.workflow_id, w.name AS workflow_name, r.state, r.error, r.finished_at, r.created_at
         FROM workspace_workflow_runs r
         JOIN workspace_workflows w ON w.id = r.workflow_id
         JOIN workspaces ws ON ws.id = r.workspace_id
        WHERE w.deleted_at IS NULL AND r.state IN ('failed', 'dead')
          AND COALESCE(r.finished_at, r.created_at) >= now() - interval '48 hours'
          AND (ws.owner_user_id = $1 OR EXISTS (
            SELECT 1 FROM relationship_tuples rt
             WHERE rt.object_type = 'workspace' AND rt.object_id = ws.id::text
               AND rt.subject_type = 'user' AND rt.subject_id = $1::text
          ))
        ORDER BY COALESCE(r.finished_at, r.created_at) DESC LIMIT 8`,
      [userId],
    ),
    db.query(
      `SELECT id, request, area, created_at
         FROM media_generations
        WHERE owner_user_id = $1 AND state = 'awaiting_approval' AND removed_at IS NULL
        ORDER BY created_at DESC LIMIT 8`,
      [userId],
    ),
    db.query(
      `SELECT t.id, t.title, t.last_run_error, t.last_run_at, t.conversation_id,
              CASE WHEN t.project_id IS NOT NULL THEN (SELECT ap.area FROM chat_projects ap WHERE ap.id = t.project_id) ELSE t.area END AS area
         FROM chat_scheduled_tasks t
        WHERE t.run_as_user_id = $1 AND t.last_run_status = 'failed'
        ORDER BY t.last_run_at DESC NULLS LAST LIMIT 10`,
      [userId],
    ),
    db.query(
      `SELECT id, name, supervision_strategy, circuit_opened_at, updated_at
         FROM anima_swarms
        WHERE owner_user_id = $1 AND circuit_state = 'open'
        ORDER BY COALESCE(circuit_opened_at, updated_at) DESC LIMIT 6`,
      [userId],
    ),
  ]);

  // 1. Tasks in review (caller is reviewer)
  if (reviewTasksRes.status === 'fulfilled') {
    for (const t of reviewTasksRes.value || []) {
      if (t.reviewer && String(t.reviewer.id) === String(userId)) {
        items.push({
          id: `task-review:${t.key}`,
          kind: 'task_review',
          priority: 1,
          title: `${t.key} · ${t.title}`,
          detail: t.assignee ? `${t.assignee.name} submitted for your review` : 'Waiting for your review',
          area: t.area || 'dev',
          product: 'tasks',
          ref: t.key,
          actionLabel: 'Review',
          at: t.updatedAt,
          meta: { taskKey: t.key, projectId: t.projectId || null },
        });
      }
    }
  }

  // 2. Blocked tasks assigned to caller
  if (blockedTasksRes.status === 'fulfilled') {
    for (const t of blockedTasksRes.value || []) {
      if (t.assignee && String(t.assignee.id) === String(userId)) {
        items.push({
          id: `task-blocked:${t.key}`,
          kind: 'task_blocked',
          priority: 2,
          title: `${t.key} · ${t.title}`,
          detail: 'Task is marked blocked and needs unblocking',
          area: t.area || 'dev',
          product: 'tasks',
          ref: t.key,
          actionLabel: 'Open task',
          at: t.updatedAt,
          meta: { taskKey: t.key, projectId: t.projectId || null },
        });
      }
    }
  }

  // 3. ACP permission prompts (highest urgency — live turn paused)
  if (acpPermRes.status === 'fulfilled' && (!area || area === 'dev')) {
    for (const p of acpPermRes.value.rows || []) {
      items.push({
        id: `acp-perm:${p.turn_id}`,
        kind: 'acp_permission',
        priority: 0,
        title: `Personal ACP (${p.provider_id}) waiting for permission`,
        detail: String(p.prompt || 'Approve or reject tool permission to continue turn').slice(0, 200),
        area: 'dev',
        product: 'chat',
        ref: p.conversation_id || String(p.turn_id),
        actionLabel: 'Respond',
        at: p.updated_at,
        meta: { turnId: String(p.turn_id), conversationId: p.conversation_id || null, surface: p.surface },
      });
    }
  }

  // 3b. Anima mechanical action approvals (Claude Duet / Dots pause-for-consent gate)
  if (openCircuitsRes.status === 'fulfilled' && (!area || area === 'dev')) {
    for (const sw of openCircuitsRes.value.rows || []) {
      items.push({
        id: `anima-circuit:${sw.id}`,
        kind: 'anima_circuit_open',
        priority: 0,
        title: `P0 · Swarm circuit breaker OPEN: ${sw.name}`,
        detail: `Supervision (${sw.supervision_strategy || 'rest_for_one'}) halted retries after exceeding MaxR/MaxT. Inspect & reset circuit.`,
        area: 'dev',
        product: 'anima',
        ref: String(sw.id),
        actionLabel: 'Inspect swarm',
        inline: true,
        at: sw.circuit_opened_at || sw.updated_at,
        meta: { swarmId: String(sw.id), strategy: sw.supervision_strategy || 'rest_for_one' },
      });
    }
  }

  if (animaApprovalsRes.status === 'fulfilled' && (!area || area === 'dev')) {
    for (const ap of animaApprovalsRes.value.rows || []) {
      items.push({
        id: `anima-approval:${ap.id}`,
        kind: 'anima_approval',
        priority: 0,
        title: ap.title || `${ap.anima_name} wants to run ${ap.tool_name}`,
        detail: String(ap.detail || 'Approve or reject this action to resume the Mind').slice(0, 240),
        area: 'dev',
        product: 'anima',
        ref: String(ap.anima_id),
        actionLabel: 'Approve',
        inline: true,
        at: ap.created_at,
        meta: { approvalId: String(ap.id), animaId: String(ap.anima_id), toolName: ap.tool_name, riskLevel: ap.risk_level },
      });
    }
  }

  // 4. Anima Soul proposals (inline Keep / Discard)
  if (soulProposalsRes.status === 'fulfilled' && (!area || area === 'dev')) {
    for (const se of soulProposalsRes.value.rows || []) {
      const kindLabel = se.entry_kind === 'skill' ? 'Skill' : 'Memory';
      items.push({
        id: `anima-soul:${se.id}`,
        kind: 'anima_soul_proposal',
        priority: 2,
        title: `${se.anima_name} earned a new ${kindLabel}: ${se.title}`,
        detail: String(se.body || 'Review to keep in this Mind’s signed Soul or discard.').slice(0, 220),
        area: 'dev',
        product: 'anima',
        ref: String(se.anima_id),
        actionLabel: 'Keep',
        inline: true,
        at: se.created_at,
        meta: { animaId: String(se.anima_id), entryId: String(se.id), entryKind: se.entry_kind },
      });
    }
  }

  // 5. Anima failed / cap-refused wakes
  if (animaFailuresRes.status === 'fulfilled' && (!area || area === 'dev')) {
    for (const w of animaFailuresRes.value.rows || []) {
      items.push({
        id: `anima-fail:${w.id}`,
        kind: 'anima_wake_failed',
        priority: 2,
        title: `${w.anima_name} wake ${w.state === 'refused' ? 'paused (cap)' : 'failed'}`,
        detail: String(w.error_message || 'Inspect wake history or retry').slice(0, 220),
        area: 'dev',
        product: 'anima',
        ref: String(w.anima_id),
        actionLabel: 'Open Mind',
        at: w.ended_at || w.created_at,
        meta: { animaId: String(w.anima_id), wakeId: String(w.id) },
      });
    }
  }

  // 6. Cross-division handoffs waiting for acceptance (inline Accept / Decline)
  if (handoffsRes.status === 'fulfilled' && (!area || area === 'corpo')) {
    for (const h of handoffsRes.value.rows || []) {
      items.push({
        id: `handoff:${h.id}`,
        kind: 'handoff_offered',
        priority: 1,
        title: `Handoff from ${h.source_name || 'teammate'}${h.target_division_name ? ` → ${h.target_division_name}` : ''}`,
        detail: `${h.work_ref_type || 'work'} ${String(h.work_ref_id || '').slice(0, 12)} waiting for acceptance`,
        area: 'corpo',
        product: 'divisions',
        ref: h.target_division_id ? String(h.target_division_id) : '',
        actionLabel: 'Accept',
        inline: true,
        at: h.expires_at || new Date().toISOString(),
        meta: {
          handoffId: String(h.id),
          divisionId: h.target_division_id ? String(h.target_division_id) : null,
          sourceDivisionId: h.source_division_id ? String(h.source_division_id) : null,
          targetDivisionId: h.target_division_id ? String(h.target_division_id) : null,
        },
      });
    }
  }

  // 7. Failed Automate workflow runs
  if (automateFailRes.status === 'fulfilled' && (!area || area === 'dev')) {
    for (const r of automateFailRes.value.rows || []) {
      items.push({
        id: `automate-fail:${r.id}`,
        kind: 'automate_failed',
        priority: 2,
        title: `Automation failed: ${r.workflow_name}`,
        detail: String(r.error || 'Workflow run exited with error').slice(0, 220),
        area: 'dev',
        product: 'automate',
        ref: String(r.workflow_id),
        actionLabel: 'Inspect',
        at: r.finished_at || r.created_at,
        meta: { workflowId: String(r.workflow_id), runId: String(r.id) },
      });
    }
  }

  // 8. Media generations awaiting spend approval
  if (mediaApprovalRes.status === 'fulfilled') {
    for (const g of mediaApprovalRes.value.rows || []) {
      const gArea = g.area || 'studio';
      if (area && gArea !== area) continue;
      const req = g.request && typeof g.request === 'object' ? g.request : {};
      items.push({
        id: `media-approval:${g.id}`,
        kind: 'media_approval',
        priority: 1,
        title: `Approve ${req.type || 'media'} generation`,
        detail: String(req.prompt || 'Agent requested a paid generation').slice(0, 200),
        area: gArea,
        product: 'generate',
        ref: String(g.id),
        actionLabel: 'Review',
        at: g.created_at,
        meta: { generationId: String(g.id), type: req.type || 'image' },
      });
    }
  }

  // 9. Failed scheduled chats
  if (schedFailRes.status === 'fulfilled') {
    for (const s of schedFailRes.value.rows || []) {
      const sArea = s.area || null;
      if (area && sArea !== area) continue;
      items.push({
        id: String(s.id),
        kind: 'schedule_failed',
        priority: 3,
        title: String(s.title || 'Scheduled chat'),
        detail: String(s.last_run_error || 'Last scheduled run failed').slice(0, 220),
        area: sArea,
        product: 'chat',
        ref: s.conversation_id ? String(s.conversation_id) : String(s.id),
        actionLabel: 'Open',
        at: s.last_run_at,
        meta: { conversationId: s.conversation_id || null },
      });
    }
  }

  items.sort((a, b) => {
    if ((a.priority ?? 5) !== (b.priority ?? 5)) return (a.priority ?? 5) - (b.priority ?? 5);
    return (Date.parse(b.at || 0) || 0) - (Date.parse(a.at || 0) || 0);
  });

  return items.slice(0, 30);
}

async function loadRunningNow(db, userId, { area = null } = {}) {
  const [animaRes, acpRes, cloudAgentRes, mediaRes, autoRes, computeRes] = await Promise.allSettled([
    db.query(
      `SELECT q.id, q.anima_id, a.name AS anima_name, q.state, q.source_kind, q.prompt, q.started_at, q.created_at
         FROM anima_wake_queue q
         JOIN anima_instances a ON a.id = q.anima_id
        WHERE a.owner_user_id = $1 AND q.state IN ('queued', 'waking', 'running')
        ORDER BY q.created_at DESC LIMIT 10`,
      [userId],
    ),
    db.query(
      `SELECT turn_id, provider_id, model_id, surface, state, conversation_id, prompt, created_at
         FROM acp_turns
        WHERE user_id = $1 AND state IN ('queued', 'sent', 'running', 'waiting_permission') AND deadline > now()
        ORDER BY created_at DESC LIMIT 8`,
      [userId],
    ),
    db.query(
      `SELECT r.id, r.state, r.execution_backend, r.created_at,
              COALESCE(u.display_name, u.username, 'Agent') AS agent_name,
              t.number AS task_number, t.title AS task_title, t.area AS task_area
         FROM agent_cloud_runs r
         LEFT JOIN users u ON u.id = r.agent_user_id
         LEFT JOIN tasks t ON t.id = r.task_id
        WHERE r.owner_user_id = $1 AND r.state IN ('starting', 'queued', 'running')
        ORDER BY r.created_at DESC LIMIT 10`,
      [userId],
    ),
    db.query(
      `SELECT id, state, request, area, created_at
         FROM media_generations
        WHERE owner_user_id = $1 AND state IN ('queued', 'running', 'processing') AND removed_at IS NULL
        ORDER BY created_at DESC LIMIT 10`,
      [userId],
    ),
    db.query(
      `SELECT r.id, r.workflow_id, w.name AS workflow_name, r.state, r.started_at, r.created_at
         FROM workspace_workflow_runs r
         JOIN workspace_workflows w ON w.id = r.workflow_id
         JOIN workspaces ws ON ws.id = r.workspace_id
        WHERE w.deleted_at IS NULL AND r.state IN ('queued', 'running')
          AND (ws.owner_user_id = $1 OR EXISTS (
            SELECT 1 FROM relationship_tuples rt
             WHERE rt.object_type = 'workspace' AND rt.object_id = ws.id::text
               AND rt.subject_type = 'user' AND rt.subject_id = $1::text
          ))
        ORDER BY r.created_at DESC LIMIT 8`,
      [userId],
    ),
    db.query(
      `SELECT id, name, purpose, size, state, updated_at
         FROM compute_machines
        WHERE created_by_user_id = $1 AND state IN ('starting', 'running')
        ORDER BY updated_at DESC LIMIT 6`,
      [userId],
    ),
  ]);

  const rows = [];

  if (animaRes.status === 'fulfilled') {
    for (const r of animaRes.value.rows || []) {
      rows.push({
        id: `anima:${r.id}`,
        kind: 'anima_wake',
        title: `${r.anima_name} — ${r.source_kind || 'wake'}`,
        detail: String(r.prompt || '').slice(0, 140),
        state: r.state,
        area: 'dev',
        engine: 'XENO Anima',
        ref: String(r.anima_id),
        startedAt: r.started_at || r.created_at,
      });
    }
  }
  if (acpRes.status === 'fulfilled') {
    for (const r of acpRes.value.rows || []) {
      rows.push({
        id: `acp:${r.turn_id}`,
        kind: 'acp_turn',
        title: `Personal ACP · ${r.provider_id}${r.model_id ? ` (${r.model_id})` : ''}`,
        detail: String(r.prompt || '').slice(0, 140),
        state: r.state,
        area: 'dev',
        engine: 'Personal ACP',
        ref: r.conversation_id || String(r.turn_id),
        startedAt: r.created_at,
      });
    }
  }
  if (cloudAgentRes.status === 'fulfilled') {
    for (const r of cloudAgentRes.value.rows || []) {
      const tKey = r.task_number ? `T-${r.task_number}` : '';
      rows.push({
        id: `agent:${r.id}`,
        kind: 'agent_run',
        title: `${r.agent_name}${tKey ? ` on ${tKey}` : ''}`,
        detail: r.task_title ? String(r.task_title).slice(0, 140) : `${r.execution_backend || 'cloud'} run`,
        state: r.state,
        area: r.task_area || 'dev',
        engine: r.execution_backend === 'personal_acp' ? 'Personal ACP Agent' : 'Cloud Agent',
        ref: tKey || String(r.id),
        startedAt: r.created_at,
      });
    }
  }
  if (mediaRes.status === 'fulfilled') {
    for (const r of mediaRes.value.rows || []) {
      const req = r.request && typeof r.request === 'object' ? r.request : {};
      rows.push({
        id: `media:${r.id}`,
        kind: 'media_gen',
        title: `${(req.type || 'Media').toUpperCase()} · ${req.model || 'XENO'}`,
        detail: String(req.prompt || 'Generating media…').slice(0, 140),
        state: r.state,
        area: r.area || 'studio',
        engine: 'Studio Media',
        ref: String(r.id),
        startedAt: r.created_at,
      });
    }
  }
  if (autoRes.status === 'fulfilled') {
    for (const r of autoRes.value.rows || []) {
      rows.push({
        id: `auto:${r.id}`,
        kind: 'automate_run',
        title: r.workflow_name,
        detail: `Workflow ${r.state}`,
        state: r.state,
        area: 'dev',
        engine: 'Automate',
        ref: String(r.workflow_id),
        startedAt: r.started_at || r.created_at,
      });
    }
  }
  if (computeRes.status === 'fulfilled') {
    for (const r of computeRes.value.rows || []) {
      rows.push({
        id: `vm:${r.id}`,
        kind: 'compute_vm',
        title: `${r.name || 'Compute machine'} (${r.size || 'small'})`,
        detail: r.purpose === 'cloud-agent' ? 'Cloud Agent runtime active' : `Machine ${r.state}`,
        state: r.state,
        area: 'dev',
        engine: 'Compute',
        ref: String(r.id),
        startedAt: r.updated_at,
      });
    }
  }

  const filtered = area ? rows.filter((r) => r.area === area) : rows;
  filtered.sort((a, b) => (Date.parse(b.startedAt || 0) || 0) - (Date.parse(a.startedAt || 0) || 0));
  return filtered.slice(0, 20);
}

async function loadDivisionsStrip(db, userId, { workspaceId = null } = {}) {
  const me = { id: String(userId), kind: 'human' };
  let targetWsIds = [];
  if (workspaceId && UUID_RE.test(workspaceId)) {
    targetWsIds = [workspaceId];
  } else {
    const wsRows = (await db.query(
      `SELECT DISTINCT w.id
         FROM workspaces w
        WHERE w.status = 'active'
          AND (w.owner_user_id = $1 OR EXISTS (
            SELECT 1 FROM relationship_tuples rt
             WHERE rt.object_type = 'workspace' AND rt.object_id = w.id::text
               AND rt.subject_type = 'user' AND rt.subject_id = $1::text
          ))
        ORDER BY w.id LIMIT 6`,
      [userId],
    ).catch(() => ({ rows: [] }))).rows;
    targetWsIds = wsRows.map((r) => String(r.id));
  }

  const allDivs = [];
  for (const wsId of targetWsIds) {
    try {
      const listed = await divisionsSvc.list(db, me, { workspaceId: wsId, archived: false });
      for (const d of listed.divisions || []) {
        allDivs.push({ ...d, workspaceId: wsId });
      }
    } catch { /* viewer may not have access to a workspace — skip cleanly */ }
  }

  const enriched = await Promise.all(allDivs.slice(0, 12).map(async (d) => {
    const [objRes, taskRes, runRes, hoRes, budgetRes] = await Promise.allSettled([
      db.query(
        `SELECT count(*)::int AS total,
                count(*) FILTER (WHERE status = 'completed')::int AS done,
                COALESCE(sum((SELECT count(*)::int FROM project_goals g WHERE g.objective_id = o.id)), 0)::int AS goals_total,
                COALESCE(sum((SELECT count(*)::int FROM project_goals g WHERE g.objective_id = o.id AND g.status = 'completed')), 0)::int AS goals_done
           FROM project_objectives o WHERE o.division_id = $1`,
        [d.id],
      ),
      db.query(
        `SELECT count(*) FILTER (WHERE t.status NOT IN ('done', 'wont_do'))::int AS open_tasks,
                count(*) FILTER (WHERE t.status = 'blocked')::int AS blocked_tasks,
                count(*) FILTER (WHERE t.status = 'in_review')::int AS review_tasks
           FROM tasks t
           JOIN workforce_project_divisions pd ON pd.project_id = t.project_id
          WHERE pd.division_id = $1 AND t.deleted_at IS NULL`,
        [d.id],
      ),
      db.query(
        `SELECT count(*)::int AS active_runs
           FROM workforce_run_admissions a
          WHERE NOT EXISTS (SELECT 1 FROM workforce_run_revocations v WHERE v.admission_id = a.id)
            AND (a.agent_resource_id IN (SELECT resource_id FROM workforce_division_ownership WHERE division_id = $1 AND resource_kind = 'agent')
              OR a.project_id IN (SELECT project_id FROM workforce_project_divisions WHERE division_id = $1))`,
        [d.id],
      ),
      db.query(
        `SELECT count(*)::int AS open_handoffs
           FROM workforce_handoffs
          WHERE state = 'offered' AND (source_division_id = $1 OR target_division_id = $1)`,
        [d.id],
      ),
      divisionBudget.budgetOf(db, d.id),
    ]);

    const obj = objRes.status === 'fulfilled' ? objRes.value.rows[0] || {} : {};
    const tsk = taskRes.status === 'fulfilled' ? taskRes.value.rows[0] || {} : {};
    const run = runRes.status === 'fulfilled' ? runRes.value.rows[0] || {} : {};
    const ho = hoRes.status === 'fulfilled' ? hoRes.value.rows[0] || {} : {};
    const bud = budgetRes.status === 'fulfilled' && budgetRes.value?.view ? budgetRes.value.view : null;

    const goalsTotal = Number(obj.goals_total || 0);
    const goalsDone = Number(obj.goals_done || 0);
    const objTotal = Number(obj.total || 0);
    const objDone = Number(obj.done || 0);
    const progress = goalsTotal > 0
      ? Math.round((goalsDone / goalsTotal) * 100)
      : (objTotal > 0 ? Math.round((objDone / objTotal) * 100) : null);

    return {
      id: String(d.id),
      workspaceId: d.workspaceId,
      name: d.name,
      key: d.key || '',
      headName: d.head?.name || null,
      projectCount: Number(d.projects ?? d.projectCount ?? 0),
      agentCount: Number(d.agents ?? d.agentCount ?? 0),
      objectivesTotal: objTotal,
      objectivesDone: objDone,
      objectivesProgress: progress,
      openTasks: Number(tsk.open_tasks || 0),
      blockedTasks: Number(tsk.blocked_tasks || 0),
      reviewTasks: Number(tsk.review_tasks || 0),
      activeRuns: Number(run.active_runs || 0),
      openHandoffs: Number(ho.open_handoffs || 0),
      budgetCapCredits: bud?.capCredits ?? null,
      budgetSpentCredits: bud?.spentCredits ?? null,
    };
  }));

  return enriched;
}

async function loadProjectsRollup(db, userId, { workspaceId = null, area = null } = {}) {
  const params = [userId];
  let wsWhere = '';
  if (workspaceId && UUID_RE.test(workspaceId)) {
    params.push(workspaceId);
    wsWhere = ` AND p.workspace_id = $${params.length}`;
  }
  let areaWhere = '';
  if (area) {
    params.push(area);
    areaWhere = ` AND p.area = $${params.length}`;
  }

  const { rows } = await db.query(
    `SELECT p.id, p.name, p.description, p.area, p.workspace_id, p.owner_user_id, p.updated_at, p.created_at,
            d.id AS division_id, d.name AS division_name,
            (SELECT count(*)::int FROM tasks t WHERE t.project_id = p.id AND t.deleted_at IS NULL AND t.status <> 'wont_do') AS tasks_total,
            (SELECT count(*)::int FROM tasks t WHERE t.project_id = p.id AND t.deleted_at IS NULL AND t.status = 'done') AS tasks_done,
            (SELECT count(*)::int FROM tasks t WHERE t.project_id = p.id AND t.deleted_at IS NULL AND t.status = 'in_progress') AS tasks_in_progress,
            (SELECT count(*)::int FROM tasks t WHERE t.project_id = p.id AND t.deleted_at IS NULL AND t.status = 'in_review') AS tasks_in_review,
            (SELECT count(*)::int FROM tasks t WHERE t.project_id = p.id AND t.deleted_at IS NULL AND t.status = 'blocked') AS tasks_blocked,
            (SELECT count(*)::int FROM tasks t WHERE t.project_id = p.id AND t.deleted_at IS NULL AND t.status NOT IN ('done','wont_do') AND t.due_at IS NOT NULL AND t.due_at < now()) AS tasks_overdue,
            (SELECT count(*)::int FROM tasks t WHERE t.project_id = p.id AND t.deleted_at IS NULL AND t.status = 'in_review' AND t.reviewer_id = $1) AS my_reviews,
            (SELECT t.title FROM tasks t WHERE t.project_id = p.id AND t.deleted_at IS NULL AND t.status NOT IN ('done','wont_do') ORDER BY (t.due_at IS NULL), t.due_at ASC, t.updated_at DESC LIMIT 1) AS next_task_title,
            (SELECT t.due_at FROM tasks t WHERE t.project_id = p.id AND t.deleted_at IS NULL AND t.status NOT IN ('done','wont_do') AND t.due_at IS NOT NULL ORDER BY t.due_at ASC LIMIT 1) AS next_due_at,
            (SELECT count(*)::int FROM canvases cv WHERE cv.project_id = p.id AND cv.deleted_at IS NULL) AS canvas_count,
            (SELECT count(*)::int FROM chat_conversations c WHERE c.project_id = p.id AND c.deleted_at IS NULL AND c.is_archived = false) AS chat_count,
            (SELECT count(*)::int FROM agent_cloud_runs acr JOIN tasks t ON t.id = acr.task_id WHERE t.project_id = p.id AND acr.state IN ('starting','queued','running')) AS active_runs
       FROM chat_projects p
       LEFT JOIN workforce_project_divisions pd ON pd.project_id = p.id
       LEFT JOIN workforce_divisions d ON d.id = pd.division_id
      WHERE p.is_archived = false
        AND (p.owner_user_id = $1
             OR (p.workspace_id IS NOT NULL AND EXISTS (
               SELECT 1 FROM workspaces w
                WHERE w.id = p.workspace_id
                  AND (w.owner_user_id = $1 OR EXISTS (
                    SELECT 1 FROM relationship_tuples rt
                     WHERE rt.object_type = 'workspace' AND rt.object_id = w.id::text
                       AND rt.subject_type = 'user' AND rt.subject_id = $1::text
                  ))
             ))
             OR EXISTS (
               SELECT 1 FROM relationship_tuples rt
                WHERE rt.object_type = 'project' AND rt.object_id = p.id::text
                  AND rt.subject_type = 'user' AND rt.subject_id = $1::text
             ))
        ${wsWhere} ${areaWhere}
      ORDER BY p.updated_at DESC NULLS LAST
      LIMIT 40`,
    params,
  );

  const visible = [];
  for (const r of rows) {
    const ok = String(r.owner_user_id) === String(userId)
      || (await check(db, { object: `project:${r.id}`, relation: 'viewer', subject: `user:${userId}` })).allowed;
    if (!ok) continue;

    const tasksTotal = Number(r.tasks_total || 0);
    const tasksDone = Number(r.tasks_done || 0);
    const tasksBlocked = Number(r.tasks_blocked || 0);
    const tasksOverdue = Number(r.tasks_overdue || 0);
    const health = computeProjectHealth({
      total: tasksTotal,
      done: tasksDone,
      blocked: tasksBlocked,
      overdue: tasksOverdue,
    });
    const milestoneTitle = r.next_task_title
      ? String(r.next_task_title).slice(0, 72)
      : (tasksTotal > 0 && tasksDone === tasksTotal ? 'All tasks complete' : 'No open tasks');

    visible.push({
      id: String(r.id),
      name: r.name || 'Untitled project',
      goal: r.description || '',
      area: r.area || null,
      workspaceId: r.workspace_id ? String(r.workspace_id) : null,
      divisionId: r.division_id ? String(r.division_id) : null,
      divisionName: r.division_name || null,
      tasks: {
        total: tasksTotal,
        done: tasksDone,
        inProgress: Number(r.tasks_in_progress || 0),
        inReview: Number(r.tasks_in_review || 0),
        blocked: tasksBlocked,
        overdue: tasksOverdue,
      },
      health,
      milestone: {
        title: milestoneTitle,
        due: r.next_due_at || null,
      },
      needsYou: Number(r.my_reviews || 0) + tasksBlocked,
      activeRuns: Number(r.active_runs || 0),
      canvasCount: Number(r.canvas_count || 0),
      chatCount: Number(r.chat_count || 0),
      updatedAt: r.updated_at || r.created_at,
    });
  }
  return visible;
}

async function loadModeKpis(db, userId) {
  const agoUtc = (col) => `floor(extract(epoch FROM ((now() AT TIME ZONE 'UTC') - ${col})) / 86400)::int`;
  const agoTz = (col) => `floor(extract(epoch FROM (now() - ${col})) / 86400)::int`;

  const buckets = {};
  const bump = (mode, metric, ago, n) => {
    const m = ALL_MODES.includes(mode) ? mode : 'dev';
    if (!buckets[m]) buckets[m] = {};
    if (!buckets[m][metric]) buckets[m][metric] = emptyWeekSeries();
    addDayBucket(buckets[m][metric], ago, n);
  };

  const [chatsQ, msgsQ, mediaQ, canvasQ, tasksDoneQ, animaQ, acpQ, agentQ, autoQ, filesQ] = await Promise.allSettled([
    db.query(
      `SELECT ${EFFECTIVE_CONVERSATION_AREA} AS area, ${agoUtc('c.created_at')} AS ago, count(*)::int AS n
         FROM chat_conversations c
        WHERE c.user_id = $1 AND c.deleted_at IS NULL AND c.created_at >= (now() AT TIME ZONE 'UTC') - interval '7 days'
        GROUP BY 1, 2`,
      [userId],
    ),
    db.query(
      `SELECT ${EFFECTIVE_CONVERSATION_AREA} AS area, ${agoUtc('m.created_at')} AS ago, count(*)::int AS n
         FROM chat_messages m JOIN chat_conversations c ON c.id = m.conversation_id
        WHERE m.user_id = $1 AND m.role = 'user' AND c.deleted_at IS NULL
          AND m.created_at >= (now() AT TIME ZONE 'UTC') - interval '7 days'
        GROUP BY 1, 2`,
      [userId],
    ),
    db.query(
      `SELECT COALESCE(area, 'studio') AS area, ${agoTz('created_at')} AS ago, count(*)::int AS n
         FROM media_generations
        WHERE owner_user_id = $1 AND removed_at IS NULL AND created_at >= now() - interval '7 days'
        GROUP BY 1, 2`,
      [userId],
    ),
    db.query(
      `SELECT COALESCE(area, 'studio') AS area, ${agoTz('updated_at')} AS ago, count(*)::int AS n
         FROM canvases
        WHERE owner_user_id = $1 AND deleted_at IS NULL AND updated_at >= now() - interval '7 days'
        GROUP BY 1, 2`,
      [userId],
    ),
    db.query(
      `SELECT COALESCE(t.area, (SELECT p.area FROM chat_projects p WHERE p.id = t.project_id), 'corpo') AS area,
              ${agoTz('t.updated_at')} AS ago, count(*)::int AS n
         FROM tasks t
        WHERE t.deleted_at IS NULL AND t.status = 'done'
          AND (t.owner_user_id = $1 OR t.assignee_id = $1 OR t.reviewer_id = $1)
          AND t.updated_at >= now() - interval '7 days'
        GROUP BY 1, 2`,
      [userId],
    ),
    db.query(
      `SELECT ${agoTz('q.created_at')} AS ago, count(*)::int AS n
         FROM anima_wake_queue q JOIN anima_instances a ON a.id = q.anima_id
        WHERE a.owner_user_id = $1 AND q.created_at >= now() - interval '7 days'
        GROUP BY 1`,
      [userId],
    ),
    db.query(
      `SELECT ${agoTz('created_at')} AS ago, count(*)::int AS n
         FROM acp_turns WHERE user_id = $1 AND created_at >= now() - interval '7 days'
        GROUP BY 1`,
      [userId],
    ),
    db.query(
      `SELECT ${agoTz('created_at')} AS ago, count(*)::int AS n
         FROM agent_cloud_runs WHERE owner_user_id = $1 AND created_at >= now() - interval '7 days'
        GROUP BY 1`,
      [userId],
    ),
    db.query(
      `SELECT ${agoTz('r.created_at')} AS ago, count(*)::int AS n
         FROM workspace_workflow_runs r
         JOIN workspaces ws ON ws.id = r.workspace_id
        WHERE r.created_at >= now() - interval '7 days'
          AND (ws.owner_user_id = $1 OR EXISTS (
            SELECT 1 FROM relationship_tuples rt
             WHERE rt.object_type = 'workspace' AND rt.object_id = ws.id::text
               AND rt.subject_type = 'user' AND rt.subject_id = $1::text
          ))
        GROUP BY 1`,
      [userId],
    ),
    db.query(
      `SELECT COALESCE(lia.area, 'office') AS area, ${agoTz('f.created_at')} AS ago, count(*)::int AS n
         FROM user_files f
         LEFT JOIN library_item_areas lia ON lia.source = 'file' AND lia.source_id = f.id
        WHERE (f.owner_user_id = $1 OR f.user_id = $1) AND f.deleted_at IS NULL AND f.created_at >= now() - interval '7 days'
        GROUP BY 1, 2`,
      [userId],
    ),
  ]);

  if (chatsQ.status === 'fulfilled') for (const r of chatsQ.value.rows) if (r.area) bump(r.area, 'chats', r.ago, r.n);
  if (msgsQ.status === 'fulfilled') for (const r of msgsQ.value.rows) if (r.area) bump(r.area, 'messages', r.ago, r.n);
  if (mediaQ.status === 'fulfilled') for (const r of mediaQ.value.rows) bump(r.area || 'studio', 'media', r.ago, r.n);
  if (canvasQ.status === 'fulfilled') for (const r of canvasQ.value.rows) bump(r.area || 'studio', 'canvases', r.ago, r.n);
  if (tasksDoneQ.status === 'fulfilled') for (const r of tasksDoneQ.value.rows) bump(r.area || 'corpo', 'tasksDone', r.ago, r.n);
  if (animaQ.status === 'fulfilled') for (const r of animaQ.value.rows) bump('dev', 'animaWakes', r.ago, r.n);
  if (acpQ.status === 'fulfilled') for (const r of acpQ.value.rows) bump('dev', 'agentRuns', r.ago, r.n);
  if (agentQ.status === 'fulfilled') for (const r of agentQ.value.rows) bump('dev', 'agentRuns', r.ago, r.n);
  if (autoQ.status === 'fulfilled') for (const r of autoQ.value.rows) bump('dev', 'automateRuns', r.ago, r.n);
  if (filesQ.status === 'fulfilled') for (const r of filesQ.value.rows) bump(r.area || 'office', 'docs', r.ago, r.n);

  return buildModeKpis(buckets);
}

async function loadRecentWork(db, userId, { area = null } = {}) {
  const actor = { id: String(userId), kind: 'human' };
  const [canvasQ, tasksQ, animaQ, chatsQ, mediaQ, libQ] = await Promise.allSettled([
    db.query(
      `SELECT id, name, area, project_id, updated_at
         FROM canvases
        WHERE owner_user_id = $1 AND deleted_at IS NULL ${area ? 'AND area = $2' : ''}
        ORDER BY updated_at DESC LIMIT 8`,
      area ? [userId, area] : [userId],
    ),
    listTasks(db, actor, { limit: 10, ...(area ? { area } : {}) }),
    area && area !== 'dev'
      ? Promise.resolve({ rows: [] })
      : db.query(
        `SELECT id, name, role, state, COALESCE(last_wake_at, updated_at) AS at
           FROM anima_instances
          WHERE owner_user_id = $1 AND state <> 'archived'
          ORDER BY COALESCE(last_wake_at, updated_at) DESC LIMIT 6`,
        [userId],
      ),
    db.query(
      `SELECT c.id, c.title, ${EFFECTIVE_CONVERSATION_AREA} AS area, COALESCE(c.last_message_at, c.updated_at) AS at
         FROM chat_conversations c
        WHERE c.user_id = $1 AND c.deleted_at IS NULL AND c.is_archived = false
          ${area ? `AND (${EFFECTIVE_CONVERSATION_AREA}) = $2` : ''}
        ORDER BY COALESCE(c.last_message_at, c.updated_at) DESC NULLS LAST LIMIT 8`,
      area ? [userId, area] : [userId],
    ),
    db.query(
      `SELECT id, request, state, COALESCE(area, 'studio') AS area, updated_at
         FROM media_generations
        WHERE owner_user_id = $1 AND removed_at IS NULL ${area ? `AND COALESCE(area, 'studio') = $2` : ''}
        ORDER BY updated_at DESC LIMIT 6`,
      area ? [userId, area] : [userId],
    ),
    listLibraryItems(db, userId, { limit: 8, view: 'active', ...(area ? { area } : {}) }),
  ]);

  const out = [];
  if (canvasQ.status === 'fulfilled') {
    for (const c of canvasQ.value.rows || []) {
      out.push({ kind: 'canvas', id: String(c.id), title: c.name || 'Untitled canvas', area: c.area || 'studio', sub: 'Canvas', at: c.updated_at });
    }
  }
  if (tasksQ.status === 'fulfilled') {
    for (const t of (tasksQ.value || []).slice(0, 8)) {
      out.push({ kind: 'task', id: t.key, title: `${t.key} · ${t.title}`, area: t.area || 'dev', sub: `Task · ${t.status.replace(/_/g, ' ')}`, at: t.updatedAt });
    }
  }
  if (animaQ.status === 'fulfilled') {
    for (const a of animaQ.value.rows || []) {
      out.push({ kind: 'anima', id: String(a.id), title: a.name, area: 'dev', sub: `Anima · ${a.state}`, at: a.at });
    }
  }
  if (chatsQ.status === 'fulfilled') {
    for (const c of chatsQ.value.rows || []) {
      out.push({ kind: 'chat', id: String(c.id), title: String(c.title || '').trim() || 'New chat', area: c.area || null, sub: 'Chat', at: c.at });
    }
  }
  if (mediaQ.status === 'fulfilled') {
    for (const g of mediaQ.value.rows || []) {
      const req = g.request && typeof g.request === 'object' ? g.request : {};
      out.push({ kind: 'media', id: String(g.id), title: String(req.prompt || `${req.type || 'Media'} generation`).slice(0, 72), area: g.area || 'studio', sub: `${req.type || 'Media'} · ${g.state}`, at: g.updated_at });
    }
  }
  if (libQ.status === 'fulfilled') {
    for (const f of (libQ.value?.items || []).slice(0, 8)) {
      const isDoc = /\.xdoc$/i.test(String(f.name || '')) || String(f.mime_type || '').includes('xeno-doc');
      out.push({ kind: isDoc ? 'doc' : 'file', id: String(f.id), title: String(f.name || 'Untitled'), area: f.area || 'office', sub: isDoc ? 'Doc' : 'File', at: f.updated_at || f.created_at });
    }
  }

  out.sort((a, b) => (Date.parse(b.at || 0) || 0) - (Date.parse(a.at || 0) || 0));
  return out.slice(0, 16);
}

/**
 * Full concurrent Command Center read for Overview or a Mode Home.
 */
export async function getCommandCenterSnapshot(db, userId, { workspaceId = null, area = null } = {}) {
  const uid = String(userId || '').trim();
  if (!UUID_RE.test(uid)) {
    throw Object.assign(new Error('Authentication required'), { status: 401, code: 'not_signed_in' });
  }
  const cleanArea = area && ALL_MODES.includes(String(area)) ? String(area) : null;
  const cleanWs = workspaceId && UUID_RE.test(String(workspaceId)) ? String(workspaceId) : null;

  const [animaPulse, needsYou, runningNow, divisions, projects, modeKpis, recentWork] = await Promise.all([
    loadAnimaPulse(db, uid).catch(() => ({ totalMinds: 0, awakeMinds: 0, asleepMinds: 0, pausedMinds: 0, pendingProposals: 0, minds: [], latestBriefs: [], acpBridgesOnline: 0, acpProviders: [] })),
    loadUnifiedNeedsYou(db, uid, { area: cleanArea }).catch(() => []),
    loadRunningNow(db, uid, { area: cleanArea }).catch(() => []),
    loadDivisionsStrip(db, uid, { workspaceId: cleanWs }).catch(() => []),
    loadProjectsRollup(db, uid, { workspaceId: cleanWs, area: cleanArea }).catch(() => []),
    loadModeKpis(db, uid).catch(() => ({})),
    loadRecentWork(db, uid, { area: cleanArea }).catch(() => []),
  ]);

  return {
    generatedAt: new Date().toISOString(),
    area: cleanArea,
    workspaceId: cleanWs,
    animaPulse,
    needsYou,
    runningNow,
    divisions,
    projects,
    modeKpis,
    recentWork,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Real Project Activity Feed (replaces "Activity isn't available yet")
// ─────────────────────────────────────────────────────────────────────────────

export async function getProjectActivity(db, userId, projectId, { limit = 40 } = {}) {
  const uid = String(userId || '').trim();
  const pid = String(projectId || '').trim();
  if (!UUID_RE.test(uid) || !UUID_RE.test(pid)) {
    throw Object.assign(new Error('Invalid project id'), { status: 400, code: 'invalid_project_id' });
  }
  const allowed = (await check(db, { object: `project:${pid}`, relation: 'viewer', subject: `user:${uid}` })).allowed;
  if (!allowed) {
    throw Object.assign(new Error('Project not found'), { status: 404, code: 'not_found' });
  }

  const capped = Math.min(Math.max(Number(limit) || 40, 1), 100);
  const [wfRes, taskEvRes, canvasRes, convRes, agentRunRes] = await Promise.allSettled([
    workforceEvents.listEvents(db, { id: uid, kind: 'human' }, { scope: `project:${pid}`, limit: capped }),
    db.query(
      `SELECT te.id, te.kind, te.field, te.from_value, te.to_value, te.note, te.actor_kind, te.created_at,
              COALESCE(u.display_name, u.username, 'Someone') AS actor_name,
              t.number AS task_number, t.title AS task_title
         FROM task_events te
         JOIN tasks t ON t.id = te.task_id
         LEFT JOIN users u ON u.id = te.actor_id
        WHERE t.project_id = $1 AND t.deleted_at IS NULL
        ORDER BY te.created_at DESC LIMIT $2`,
      [pid, capped],
    ),
    db.query(
      `SELECT c.id, c.name, c.updated_at, c.created_at, COALESCE(u.display_name, u.username, 'Someone') AS actor_name
         FROM canvases c LEFT JOIN users u ON u.id = c.owner_user_id
        WHERE c.project_id = $1 AND c.deleted_at IS NULL
        ORDER BY c.updated_at DESC LIMIT 15`,
      [pid],
    ),
    db.query(
      `SELECT c.id, c.title, COALESCE(c.last_message_at, c.updated_at) AS at, COALESCE(u.display_name, u.username, 'Someone') AS actor_name
         FROM chat_conversations c LEFT JOIN users u ON u.id = c.user_id
        WHERE c.project_id = $1 AND c.deleted_at IS NULL
        ORDER BY COALESCE(c.last_message_at, c.updated_at) DESC NULLS LAST LIMIT 15`,
      [pid],
    ),
    db.query(
      `SELECT r.id, r.state, r.reason, r.execution_backend, r.created_at, r.ended_at,
              COALESCE(u.display_name, u.username, 'Agent') AS agent_name,
              t.number AS task_number, t.title AS task_title
         FROM agent_cloud_runs r
         JOIN tasks t ON t.id = r.task_id
         LEFT JOIN users u ON u.id = r.agent_user_id
        WHERE t.project_id = $1
        ORDER BY COALESCE(r.ended_at, r.created_at) DESC LIMIT 15`,
      [pid],
    ),
  ]);

  const events = [];

  if (wfRes.status === 'fulfilled') {
    for (const e of wfRes.value?.events || []) {
      events.push({
        id: `wf:${e.id}`,
        kind: e.type,
        actor: e.actorUserId ? 'Member' : 'System',
        actorKind: 'system',
        title: String(e.type || 'event').replace(/[._]/g, ' '),
        detail: e.data?.rationale || e.data?.reason || '',
        refKind: e.subject?.kind || null,
        refId: e.subject?.id || null,
        at: e.at,
      });
    }
  }

  if (taskEvRes.status === 'fulfilled') {
    for (const r of taskEvRes.value.rows || []) {
      const key = `T-${r.task_number}`;
      const desc = r.kind === 'comment'
        ? (r.note || 'commented')
        : r.to_value
          ? `${r.field || r.kind}: ${r.from_value ? `${r.from_value} → ` : ''}${r.to_value}`
          : (r.note || r.kind.replace(/_/g, ' '));
      events.push({
        id: `task:${r.id}`,
        kind: `task.${r.kind}`,
        actor: r.actor_name,
        actorKind: r.actor_kind || 'human',
        title: `${key} · ${r.task_title}`,
        detail: String(desc).slice(0, 220),
        refKind: 'task',
        refId: key,
        at: r.created_at,
      });
    }
  }

  if (canvasRes.status === 'fulfilled') {
    for (const c of canvasRes.value.rows || []) {
      events.push({
        id: `canvas:${c.id}`,
        kind: 'canvas.updated',
        actor: c.actor_name,
        actorKind: 'human',
        title: `Canvas · ${c.name}`,
        detail: 'Board updated',
        refKind: 'canvas',
        refId: String(c.id),
        at: c.updated_at || c.created_at,
      });
    }
  }

  if (convRes.status === 'fulfilled') {
    for (const c of convRes.value.rows || []) {
      events.push({
        id: `chat:${c.id}`,
        kind: 'chat.active',
        actor: c.actor_name,
        actorKind: 'human',
        title: String(c.title || '').trim() || 'Conversation',
        detail: 'Conversation activity',
        refKind: 'chat',
        refId: String(c.id),
        at: c.at,
      });
    }
  }

  if (agentRunRes.status === 'fulfilled') {
    for (const r of agentRunRes.value.rows || []) {
      const key = `T-${r.task_number}`;
      events.push({
        id: `run:${r.id}`,
        kind: `agent_run.${r.state}`,
        actor: r.agent_name,
        actorKind: 'agent',
        title: `${r.agent_name} ${r.state} on ${key}`,
        detail: r.reason || r.task_title || (r.execution_backend === 'personal_acp' ? 'Personal ACP' : 'Cloud Agent'),
        refKind: 'task',
        refId: key,
        at: r.ended_at || r.created_at,
      });
    }
  }

  events.sort((a, b) => (Date.parse(b.at || 0) || 0) - (Date.parse(a.at || 0) || 0));
  return { projectId: pid, events: events.slice(0, capped) };
}
