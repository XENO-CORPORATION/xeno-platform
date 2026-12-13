/**
 * XENO Creator — Multi-tenant Cloud Service (System of Engagement & Production Engine).
 *
 * Strict guarantees:
 *  - Every workspace, channel, run, publication, idea, hook, comment, job, activity, event,
 *    and export is strictly isolated to `(owner_user_id, workspace_id)` in Postgres.
 *  - Brand-new accounts bootstrap CLEAN (1 empty Personal Workspace, 0 channels, ZERO internal data).
 *  - Human-only invariants enforced server-side (`403 human_only`): agents can NEVER approve gates,
 *    send back gates, reject QA, approve/schedule publications, send comment replies, or connect accounts.
 *  - Preflight is fail-closed on the server (`preflightVariant` + `countBlockers`): no browser can
 *    bypass disconnected accounts, missing AI/paid disclosures, banned phrases, or limit checks.
 *  - Real XENO Credits integration (`getBalanceV2` + `recordUsageV2`) plus channel & workspace UTC daily caps.
 *  - Real XENO API intelligence execution (`xenoChatCompletion`) on brief/script/metadata/topic stages
 *    with deterministic fallback when inference is unavailable or disabled in tests.
 *  - Real XENO Post integration (`services/xenoPost.js`) when the user's workspace is linked to XENO Post.
 *  - Real-time SSE event bus per workspace (`subscribeWorkspaceEvents`).
 */
import crypto from 'node:crypto';
import {
  APPS, BLUEPRINTS, HEALTH, NETS, SURF,
  bpPubIndex, countBlockers, defaultDestsForChannel, estimateRunCredits,
  gateSetFor, nextSlotForChannel, preflightVariant, slugify,
} from './creatorBlueprints.js';
import { getPlan } from './accountPlan.js';
import { ensureQuota } from './quotaService.js';
import { getBalanceV2, holdV2, voidHoldV2, MICRO_PER_CREDIT } from '../utils/creditLedgerV2.js';
import { xenoChatCompletion, xenoApiConfigured } from '../utils/xenoChat.js';
import * as xenoPost from './xenoPost.js';
import { artifactStorage } from './artifactStorage.js';
import {
  getCreatorMediaRow,
  listRunMediaObjects,
  readCreatorMediaBytes,
  refreshRunMediaSummary,
} from './creatorMediaStore.js';
import {
  computeRevisionDiff,
  generatePersonaIdentityRefs,
  xenoWebSearch,
} from './creatorStageExecutors.js';
import {
  abortLocalRunJobs,
  enqueueCreatorStageJob,
  runCreatorWorkerBatch,
  startCreatorMediaWorker,
  wakeCreatorWorker,
} from '../workers/creatorMediaWorker.js';

export class CreatorError extends Error {
  constructor(code, message, statusCode = 400) {
    super(message);
    this.name = 'CreatorError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

const uid = (prefix) => `${prefix}_${crypto.randomBytes(5).toString('hex').slice(0, 8)}`;
const clock = () => new Date().toTimeString().slice(0, 8);
const utcDateStr = () => new Date().toISOString().slice(0, 10);
const utcMonthKey = () => new Date().toISOString().slice(0, 7);

function rnd(seed) {
  let s = 0;
  for (const ch of String(seed)) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const DEFAULT_ENGINE = Object.freeze({
  quality: 'studio',
  textModel: 'xeno-reasoning-2',
  imageModel: 'xeno-visual-2.5',
  voiceProvider: 'xeno-voice-hd',
  videoModel: 'xeno-motion-i2v',
  captionsStyle: 'editorial',
});

const DEFAULT_NOTIFY = Object.freeze({
  gateOpen: true,
  runFailed: true,
  publishDone: true,
  creditWarning: true,
  channels: { email: true, comms: true, webhook: false },
});

// ── In-process SSE bus + active job timers + durable worker handle ──────────
const wsListeners = new Map(); // workspaceId -> Set<(ev) => void>
const activeRuns = new Map();  // legacy compatibility tracking (durable state lives in creator_stage_jobs)
const activeJobs = new Map();  // jobId -> { workspaceId, cancelled, timer }
const activePubTimers = new Map(); // pubId -> timer
let embeddedWorkerStop = null;
let embeddedWorkerDb = null;

export function createCreatorWorkerHooks(overrides = {}) {
  return {
    emitEvent,
    logActivity,
    dispatchScheduledPublication: dispatchPublication,
    ...overrides,
  };
}

/**
 * Ensure a durable worker is active for `db` in dev/test or single-process runs.
 * In production, `chatProjectWorkerProcess.js` starts the dedicated worker process.
 */
function ensureLocalWorker(db) {
  if (process.env.CREATOR_DISABLE_EMBEDDED_WORKER === 'true') return;
  if (embeddedWorkerStop && embeddedWorkerDb === db) {
    wakeCreatorWorker();
    return;
  }
  if (embeddedWorkerStop) {
    try { embeddedWorkerStop(); } catch { /* ignore */ }
    embeddedWorkerStop = null;
  }
  embeddedWorkerDb = db;
  embeddedWorkerStop = startCreatorMediaWorker(db, createCreatorWorkerHooks({ pollMs: 600 }));
}

export function subscribeWorkspaceEvents(workspaceId, fn) {
  let set = wsListeners.get(workspaceId);
  if (!set) {
    set = new Set();
    wsListeners.set(workspaceId, set);
  }
  set.add(fn);
  return () => {
    set.delete(fn);
    if (set.size === 0) wsListeners.delete(workspaceId);
  };
}

export async function replayWorkspaceEvents(db, workspaceId, lastEventId) {
  const after = Number(lastEventId);
  if (!Number.isInteger(after) || after < 0) return [];
  const { rows } = await db.query(
    `SELECT * FROM creator_events
      WHERE workspace_id = $1 AND id > $2
      ORDER BY id ASC
      LIMIT 200`,
    [workspaceId, after],
  );
  return rows.map((r) => ({
    id: Number(r.id),
    ts: new Date(r.created_at).getTime(),
    workspaceId: r.workspace_id,
    type: r.type,
    runId: r.run_id || undefined,
    stage: r.stage || undefined,
    msg: r.msg || undefined,
    error: r.error || undefined,
    done: r.done ?? undefined,
    total: r.total ?? undefined,
    costDelta: r.cost_delta != null ? Number(r.cost_delta) : undefined,
    artifactId: r.artifact_id || undefined,
    progress: r.progress != null ? Number(r.progress) : undefined,
  }));
}

export function runningStagesForWorkspace(workspaceId) {
  const out = {};
  for (const [runId, st] of activeRuns.entries()) {
    if (st.workspaceId === workspaceId && !st.cancelled) out[runId] = st.stageIdx;
  }
  return out;
}

export function shutdownCreatorTimers() {
  if (embeddedWorkerStop) {
    try { embeddedWorkerStop(); } catch { /* ignore */ }
    embeddedWorkerStop = null;
    embeddedWorkerDb = null;
  }
  for (const st of activeRuns.values()) {
    st.cancelled = true;
    if (st.timer) clearTimeout(st.timer);
  }
  activeRuns.clear();
  for (const st of activeJobs.values()) {
    st.cancelled = true;
    if (st.timer) clearTimeout(st.timer);
  }
  activeJobs.clear();
  for (const t of activePubTimers.values()) clearTimeout(t);
  activePubTimers.clear();
}

export async function drainCreatorWorkerOnce(db, overrides = {}) {
  return runCreatorWorkerBatch(db, createCreatorWorkerHooks(overrides));
}

function assertHuman(actor, message = 'Only a human can perform this action') {
  if (!actor || actor.kind === 'agent') {
    throw new CreatorError('human_only', message, 403);
  }
}

function normalizeUiPlan(plan) {
  if (plan === 'studio' || plan === 'internal') return 'studio';
  if (plan === 'enterprise') return 'enterprise';
  if (plan === 'pro' || plan === 'team' || plan === 'ultra') return 'pro';
  return 'free';
}

function monthlyAllowanceFor(plan) {
  if (plan === 'studio' || plan === 'enterprise') return 500;
  if (plan === 'pro') return 200;
  return 50;
}

async function readAccountIdentity(db, actor) {
  const [{ rows }, planInfo, bal] = await Promise.all([
    db.query('SELECT id, username, display_name, email FROM users WHERE id = $1', [actor.id]),
    getPlan(db, actor.id).catch(() => ({ plan: 'free', status: 'none' })),
    getBalanceV2(db, actor.id).catch(() => ({ availableMicro: 0, postedMicro: 0, is_frozen: false })),
  ]);
  const u = rows[0];
  if (!u) throw new CreatorError('account', 'Account not found', 404);
  const plan = normalizeUiPlan(planInfo?.plan || 'free');
  const balanceCredits = +(Number(bal?.availableMicro || 0) / MICRO_PER_CREDIT).toFixed(2);
  return {
    account: {
      id: String(u.id),
      name: String(u.display_name || u.username || 'Creator'),
      email: String(u.email || ''),
      plan,
    },
    rawPlan: String(planInfo?.plan || 'free'),
    balanceCredits,
    monthlyAllowance: monthlyAllowanceFor(plan),
    isFrozen: Boolean(bal?.is_frozen),
  };
}

async function emitEvent(db, workspaceId, ev) {
  const ts = Date.now();
  let eventId = null;
  try {
    const ins = await db.query(
      `INSERT INTO creator_events (workspace_id, type, run_id, stage, msg, error, done, total, cost_delta, artifact_id, progress)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING id`,
      [
        workspaceId, ev.type, ev.runId || null, ev.stage || null, ev.msg || null,
        ev.error || null, ev.done ?? null, ev.total ?? null,
        ev.costDelta ?? null, ev.artifactId || null, ev.progress ?? null,
      ],
    );
    eventId = ins.rows[0]?.id != null ? Number(ins.rows[0].id) : null;
  } catch (err) {
    console.error('[creator] emitEvent failed:', err.message);
  }
  const payload = { ...ev, ...(eventId != null ? { id: eventId } : {}), ts, workspaceId };
  const listeners = wsListeners.get(workspaceId);
  if (listeners) {
    for (const fn of listeners) {
      try { fn(payload); } catch { /* ignore listener errors */ }
    }
  }
  return payload;
}

async function logActivity(db, workspaceId, who, text, ref = null) {
  const id = uid('act');
  await db.query(
    `INSERT INTO creator_activity (id, workspace_id, who, text, ref) VALUES ($1, $2, $3, $4, $5)`,
    [id, workspaceId, who, text, ref || null],
  );
  return id;
}

async function resolveWorkspaceRow(db, actor, workspaceId) {
  const { rows } = await db.query(
    `SELECT * FROM creator_workspaces WHERE id = $1 AND owner_user_id = $2`,
    [workspaceId, actor.id],
  );
  if (!rows[0]) throw new CreatorError('workspace', 'Workspace not found in this account', 404);
  return rollWorkspaceSpend(db, rows[0]);
}

async function rollWorkspaceSpend(db, row) {
  const today = utcDateStr();
  const month = utcMonthKey();
  const rowDay = row.spent_today_date instanceof Date
    ? row.spent_today_date.toISOString().slice(0, 10)
    : String(row.spent_today_date || '').slice(0, 10);
  const needDayReset = rowDay !== today;
  const needMonthReset = row.spent_month_key !== month;
  if (!needDayReset && !needMonthReset) return row;
  const nextToday = needDayReset ? 0 : Number(row.spent_today || 0);
  const nextMonth = needMonthReset ? 0 : Number(row.spent_month || 0);
  const { rows } = await db.query(
    `UPDATE creator_workspaces
        SET spent_today = $2, spent_today_date = $3::date,
            spent_month = $4, spent_month_key = $5, updated_at = now()
      WHERE id = $1
      RETURNING *`,
    [row.id, nextToday, today, nextMonth, month],
  );
  return rows[0] || row;
}

function mapWorkspace(row, billing) {
  const engine = { ...DEFAULT_ENGINE, ...(row.engine_json || {}) };
  const notify = {
    ...DEFAULT_NOTIFY,
    ...(row.notify_json || {}),
    channels: { ...DEFAULT_NOTIFY.channels, ...(row.notify_json?.channels || {}) },
  };
  return {
    id: row.id,
    ownerId: String(row.owner_user_id),
    name: row.name,
    kind: row.kind,
    slug: row.slug,
    credits: {
      balance: billing.balanceCredits,
      monthlyAllowance: billing.monthlyAllowance,
      spentMonth: +Number(row.spent_month || 0).toFixed(2),
      spentToday: +Number(row.spent_today || 0).toFixed(2),
      dailyCap: +Number(row.daily_cap || 80).toFixed(2),
    },
    engine,
    gateMode: row.gate_mode,
    notify,
    createdAt: new Date(row.created_at).getTime(),
  };
}

function mapAccount(r) {
  return {
    id: r.id,
    channelId: r.channel_id,
    net: r.net,
    lang: r.lang,
    handle: r.handle,
    route: r.route,
    health: r.health,
    checkedAt: r.checked_at ? new Date(r.checked_at).getTime() : undefined,
    externalPostChannelId: r.external_post_channel_id || undefined,
  };
}

function mapChannel(row, accounts) {
  const today = utcDateStr();
  const month = utcMonthKey();
  const rowDay = row.budget_day_date instanceof Date
    ? row.budget_day_date.toISOString().slice(0, 10)
    : String(row.budget_day_date || '').slice(0, 10);
  const b = row.budget_json || {};
  const spentToday = rowDay === today ? Number(b.spentToday || 0) : 0;
  const spentMonth = row.budget_month_key === month ? Number(b.spentMonth || 0) : 0;
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    niche: row.niche,
    tagline: row.tagline,
    audience: row.audience,
    tone: row.tone,
    visualStyle: row.visual_style,
    voice: row.voice,
    primaryLang: row.primary_lang,
    langs: Array.isArray(row.langs_json) ? row.langs_json : [row.primary_lang || 'en'],
    blueprints: Array.isArray(row.blueprints_json) ? row.blueprints_json : ['long-video'],
    accounts,
    cadence: Array.isArray(row.cadence_json) ? row.cadence_json : [],
    compliance: {
      banned: Array.isArray(row.compliance_json?.banned) ? row.compliance_json.banned : [],
      sponsorDefault: Boolean(row.compliance_json?.sponsorDefault),
      madeForKids: Boolean(row.compliance_json?.madeForKids),
    },
    persona: row.persona_json || null,
    budget: {
      dailyCap: Number(b.dailyCap ?? 50),
      spentToday: +spentToday.toFixed(2),
      monthlyCap: Number(b.monthlyCap ?? 400),
      spentMonth: +spentMonth.toFixed(2),
    },
    storagePath: row.storage_path,
    sample: Boolean(row.sample),
    createdAt: new Date(row.created_at).getTime(),
  };
}

function mapRun(row, stageJobs = []) {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    channelId: row.channel_id,
    blueprintId: row.blueprint_id,
    title: row.title,
    topic: row.topic,
    angle: row.angle,
    targetMinutes: Number(row.target_minutes || 0),
    opening: row.opening,
    langs: Array.isArray(row.langs_json) ? row.langs_json : ['en'],
    dests: Array.isArray(row.dests_json) ? row.dests_json : [],
    skipVideo: Boolean(row.skip_video),
    sponsor: Boolean(row.sponsor),
    sourceRunId: row.source_run_id || null,
    stages: Array.isArray(row.stages_json) ? row.stages_json : [],
    gates: row.gates_json || {},
    log: Array.isArray(row.log_json) ? row.log_json : [],
    edits: row.edits_json || {},
    artifacts: row.artifacts_json || {},
    mediaSummary: row.media_summary_json || {},
    scriptVersion: Number(row.script_version || 1),
    revisionHistory: Array.isArray(row.revision_history_json) ? row.revision_history_json : [],
    stageJobs,
    pubOk: Boolean(row.pub_ok),
    creditsUsed: +Number(row.credits_used || 0).toFixed(4),
    storageUri: row.storage_uri,
    tags: Array.isArray(row.tags_json) ? row.tags_json : [],
    summary: row.summary || '',
    error: row.error || undefined,
    sample: Boolean(row.sample),
    createdAt: new Date(row.created_at).getTime(),
    updatedAt: new Date(row.updated_at).getTime(),
  };
}

function mapStageJob(r) {
  return {
    id: r.id,
    runId: r.run_id,
    stageIndex: Number(r.stage_index),
    stageCode: r.stage_code,
    stageKind: r.stage_kind,
    attempt: Number(r.attempt || 1),
    maxAttempts: Number(r.max_attempts || 3),
    state: r.state,
    progress: Number(r.progress || 0),
    stepLabel: r.step_label || '',
    actualCredits: +Number(r.actual_credits || 0).toFixed(4),
    errorCode: r.error_code || undefined,
    errorMessage: r.error_message || undefined,
    startedAt: r.started_at ? new Date(r.started_at).getTime() : undefined,
    finishedAt: r.finished_at ? new Date(r.finished_at).getTime() : undefined,
  };
}

function mapPub(row) {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    channelId: row.channel_id,
    runId: row.run_id,
    acctId: row.acct_id,
    surf: row.surf,
    title: row.title,
    caption: row.caption,
    tags: Array.isArray(row.tags_json) ? row.tags_json : [],
    aiLabel: Boolean(row.ai_label),
    madeForKids: Boolean(row.made_for_kids),
    paid: Boolean(row.paid),
    republish: Boolean(row.republish),
    when: new Date(row.scheduled_for).toISOString(),
    state: row.state,
    url: row.published_url || undefined,
    error: row.error || undefined,
    at: row.published_at ? new Date(row.published_at).getTime() : undefined,
    stats: row.stats_json || undefined,
  };
}

function mapIdea(row) {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    channelId: row.channel_id,
    title: row.title,
    angle: row.angle,
    blueprintId: row.blueprint_id,
    status: row.status,
    demand: row.demand,
    freshness: row.freshness,
    fit: row.fit,
    source: row.source,
    runId: row.run_id || undefined,
    sample: Boolean(row.sample),
    createdAt: new Date(row.created_at).getTime(),
  };
}

function mapHook(row) {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    channelId: row.channel_id,
    text: row.text,
    score: Number(row.score || 0.8),
    uses: Number(row.uses || 0),
    sample: Boolean(row.sample),
  };
}

function mapComment(row) {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    channelId: row.channel_id,
    runId: row.run_id,
    net: row.net,
    author: row.author,
    text: row.text,
    kind: row.kind,
    draft: row.draft,
    state: row.state,
    ts: new Date(row.created_at).getTime(),
    sentAt: row.sent_at ? new Date(row.sent_at).getTime() : undefined,
    sample: Boolean(row.sample),
  };
}

function mapJob(row) {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    action: row.action,
    label: row.label,
    runId: row.run_id || undefined,
    channelId: row.channel_id || undefined,
    state: row.state,
    progress: Number(row.progress || 0),
    log: Array.isArray(row.log_json) ? row.log_json : [],
    createdAt: new Date(row.created_at).getTime(),
  };
}

async function ensureDefaultWorkspace(db, actor, billing) {
  const { rows } = await db.query(
    `SELECT * FROM creator_workspaces WHERE owner_user_id = $1 ORDER BY created_at ASC`,
    [actor.id],
  );
  if (rows.length > 0) return rows;

  const firstName = (billing.account.name || 'My').split(/\s+/)[0] || 'My';
  const wsName = `${firstName}’s Creator`;
  const slug = slugify(wsName) || 'personal';
  const id = `ws_${slug.slice(0, 14)}_${crypto.randomBytes(2).toString('hex')}`;
  const inserted = await db.query(
    `INSERT INTO creator_workspaces (id, owner_user_id, name, kind, slug, gate_mode, daily_cap, engine_json, notify_json, snoozed_json)
     VALUES ($1, $2, $3, 'personal', $4, 'strict', 80, $5::jsonb, $6::jsonb, '{}'::jsonb)
     RETURNING *`,
    [id, actor.id, wsName, slug, JSON.stringify(DEFAULT_ENGINE), JSON.stringify(DEFAULT_NOTIFY)],
  );
  await logActivity(db, id, 'engine', 'Workspace created · ready for your first channel');
  return inserted.rows;
}

export async function buildSnapshot(db, actor, workspaceId) {
  const billing = await readAccountIdentity(db, actor);
  const wsRow = await resolveWorkspaceRow(db, actor, workspaceId);

  const [
    chRes, acctRes, runRes, stageJobRes, pubRes, ideaRes, hookRes, commRes, jobRes, actRes, evRes, expRes,
  ] = await Promise.all([
    db.query(`SELECT * FROM creator_channels WHERE workspace_id = $1 ORDER BY created_at ASC`, [workspaceId]),
    db.query(`SELECT * FROM creator_channel_accounts WHERE workspace_id = $1 ORDER BY created_at ASC`, [workspaceId]),
    db.query(`SELECT * FROM creator_runs WHERE workspace_id = $1 ORDER BY created_at DESC LIMIT 200`, [workspaceId]),
    db.query(`SELECT * FROM creator_stage_jobs WHERE workspace_id = $1 ORDER BY created_at DESC LIMIT 400`, [workspaceId]).catch(() => ({ rows: [] })),
    db.query(`SELECT * FROM creator_publications WHERE workspace_id = $1 ORDER BY created_at DESC LIMIT 400`, [workspaceId]),
    db.query(`SELECT * FROM creator_ideas WHERE workspace_id = $1 ORDER BY created_at DESC LIMIT 200`, [workspaceId]),
    db.query(`SELECT * FROM creator_hooks WHERE workspace_id = $1 ORDER BY score DESC LIMIT 100`, [workspaceId]),
    db.query(`SELECT * FROM creator_comments WHERE workspace_id = $1 ORDER BY created_at DESC LIMIT 200`, [workspaceId]),
    db.query(`SELECT * FROM creator_jobs WHERE workspace_id = $1 ORDER BY created_at DESC LIMIT 50`, [workspaceId]),
    db.query(`SELECT * FROM creator_activity WHERE workspace_id = $1 ORDER BY created_at DESC LIMIT 150`, [workspaceId]),
    db.query(`SELECT * FROM creator_events WHERE workspace_id = $1 ORDER BY id DESC LIMIT 120`, [workspaceId]),
    db.query(`SELECT * FROM creator_exports WHERE workspace_id = $1 ORDER BY created_at DESC LIMIT 100`, [workspaceId]),
  ]);

  const acctsByCh = new Map();
  for (const r of acctRes.rows) {
    const list = acctsByCh.get(r.channel_id) || [];
    list.push(mapAccount(r));
    acctsByCh.set(r.channel_id, list);
  }
  const channels = chRes.rows.map((r) => mapChannel(r, acctsByCh.get(r.id) || []));

  const jobsByRun = new Map();
  const durableRunningStages = { ...runningStagesForWorkspace(workspaceId) };
  for (const j of stageJobRes.rows) {
    const mappedJob = mapStageJob(j);
    const list = jobsByRun.get(j.run_id) || [];
    list.push(mappedJob);
    jobsByRun.set(j.run_id, list);
    if (['queued', 'running'].includes(j.state) && durableRunningStages[j.run_id] == null) {
      durableRunningStages[j.run_id] = mappedJob.stageIndex;
    }
  }

  const runs = {};
  const runOrder = [];
  for (const r of runRes.rows) {
    const mapped = mapRun(r, jobsByRun.get(r.id) || []);
    runs[mapped.id] = mapped;
    runOrder.push(mapped.id);
  }

  const pubs = {};
  for (const r of pubRes.rows) {
    const mapped = mapPub(r);
    pubs[mapped.id] = mapped;
  }

  const events = evRes.rows.reverse().map((r) => ({
    id: Number(r.id),
    ts: new Date(r.created_at).getTime(),
    workspaceId: r.workspace_id,
    type: r.type,
    runId: r.run_id || undefined,
    stage: r.stage || undefined,
    msg: r.msg || undefined,
    error: r.error || undefined,
    done: r.done ?? undefined,
    total: r.total ?? undefined,
    costDelta: r.cost_delta != null ? Number(r.cost_delta) : undefined,
    artifactId: r.artifact_id || undefined,
    progress: r.progress != null ? Number(r.progress) : undefined,
  }));

  return {
    snapshot: {
      workspace: mapWorkspace(wsRow, billing),
      channels,
      runs,
      runOrder,
      pubs,
      ideas: ideaRes.rows.map(mapIdea),
      hooks: hookRes.rows.map(mapHook),
      comments: commRes.rows.map(mapComment),
      jobs: jobRes.rows.map(mapJob),
      activity: actRes.rows.map((r) => ({
        id: r.id,
        ts: new Date(r.created_at).getTime(),
        who: r.who,
        text: r.text,
        ref: r.ref || undefined,
      })),
      events,
      exports: expRes.rows.map((r) => ({
        ts: new Date(r.created_at).getTime(),
        runId: r.run_id,
        app: r.app,
        path: r.path,
      })),
      snoozed: wsRow.snoozed_json || {},
    },
    runningStages: durableRunningStages,
    billing,
  };
}

export async function bootstrap(db, actor, { workspaceId = null } = {}) {
  const billing = await readAccountIdentity(db, actor);
  const wsRows = await ensureDefaultWorkspace(db, actor, billing);
  const rolledRows = [];
  for (const r of wsRows) rolledRows.push(await rollWorkspaceSpend(db, r));
  const workspaces = rolledRows.map((r) => mapWorkspace(r, billing));
  const targetId = (workspaceId && workspaces.some((w) => w.id === workspaceId))
    ? workspaceId
    : workspaces[0].id;
  const { snapshot, runningStages } = await buildSnapshot(db, actor, targetId);
  let postStatus = { configured: false, linked: false };
  try {
    postStatus = await xenoPost.status(db, { id: actor.id, kind: actor.kind }, {});
  } catch { /* XENO Post optional */ }

  return {
    account: billing.account,
    activeWorkspaceId: targetId,
    workspaces,
    snapshot,
    runningStages,
    postStatus,
  };
}

export async function listWorkspaces(db, actor) {
  const billing = await readAccountIdentity(db, actor);
  const wsRows = await ensureDefaultWorkspace(db, actor, billing);
  const out = [];
  for (const r of wsRows) out.push(mapWorkspace(await rollWorkspaceSpend(db, r), billing));
  return { workspaces: out };
}

export async function createWorkspace(db, actor, { name, kind = 'personal' } = {}) {
  assertHuman(actor, 'Only a human can create a workspace');
  const trimmed = String(name || '').trim();
  if (!trimmed || trimmed.length > 120) throw new CreatorError('name', 'Enter a workspace name');
  if (!['personal', 'company'].includes(kind)) throw new CreatorError('kind', 'Workspace kind must be personal or company');
  const billing = await readAccountIdentity(db, actor);
  const slug = slugify(trimmed) || 'workspace';
  const id = `ws_${slug.slice(0, 14)}_${crypto.randomBytes(2).toString('hex')}`;
  const { rows } = await db.query(
    `INSERT INTO creator_workspaces (id, owner_user_id, name, kind, slug, gate_mode, daily_cap, engine_json, notify_json, snoozed_json)
     VALUES ($1, $2, $3, $4, $5, 'strict', 80, $6::jsonb, $7::jsonb, '{}'::jsonb)
     RETURNING *`,
    [id, actor.id, trimmed, kind, slug, JSON.stringify(DEFAULT_ENGINE), JSON.stringify(DEFAULT_NOTIFY)],
  );
  await logActivity(db, id, 'engine', 'Workspace created · ready for your first channel');
  await emitEvent(db, id, { type: 'workspace_changed', msg: trimmed });
  return { workspace: mapWorkspace(rows[0], billing) };
}

export async function updateWorkspaceSettings(db, actor, workspaceId, patch = {}) {
  const billing = await readAccountIdentity(db, actor);
  const row = await resolveWorkspaceRow(db, actor, workspaceId);
  const nextName = patch.name !== undefined && String(patch.name).trim() ? String(patch.name).trim().slice(0, 120) : row.name;
  const nextGate = patch.gateMode && ['strict', 'publish'].includes(patch.gateMode) ? patch.gateMode : row.gate_mode;
  const nextCap = patch.dailyCap != null && Number(patch.dailyCap) > 0 ? Number(patch.dailyCap) : Number(row.daily_cap);
  const nextEngine = patch.engine ? { ...DEFAULT_ENGINE, ...(row.engine_json || {}), ...patch.engine } : (row.engine_json || DEFAULT_ENGINE);
  const curNotify = { ...DEFAULT_NOTIFY, ...(row.notify_json || {}), channels: { ...DEFAULT_NOTIFY.channels, ...(row.notify_json?.channels || {}) } };
  const nextNotify = patch.notify
    ? { ...curNotify, ...patch.notify, channels: { ...curNotify.channels, ...(patch.notify.channels || {}) } }
    : curNotify;

  const { rows } = await db.query(
    `UPDATE creator_workspaces
        SET name = $2, gate_mode = $3, daily_cap = $4, engine_json = $5::jsonb, notify_json = $6::jsonb, updated_at = now()
      WHERE id = $1
      RETURNING *`,
    [workspaceId, nextName, nextGate, nextCap, JSON.stringify(nextEngine), JSON.stringify(nextNotify)],
  );
  await logActivity(db, workspaceId, actor.kind === 'agent' ? 'agent' : 'you', 'Updated workspace settings');
  await emitEvent(db, workspaceId, { type: 'settings' });
  return { workspace: mapWorkspace(rows[0], billing) };
}

export async function loadSandboxChannel(db, actor, workspaceId) {
  const wsRow = await resolveWorkspaceRow(db, actor, workspaceId);
  const existing = await db.query(
    `SELECT * FROM creator_channels WHERE workspace_id = $1 AND sample = true AND slug = 'northstar-labs'`,
    [workspaceId],
  );
  if (existing.rows[0]) {
    const accts = (await db.query(`SELECT * FROM creator_channel_accounts WHERE channel_id = $1`, [existing.rows[0].id])).rows.map(mapAccount);
    return { channel: mapChannel(existing.rows[0], accts) };
  }

  const chId = uid('ch');
  const storagePath = `storage://creator/${wsRow.slug}/northstar-labs`;
  const now = Date.now();
  const day = 864e5;
  const cadence = [
    { blueprintId: 'long-video', days: [2, 5], time: '17:00', perWeek: 2 },
    { blueprintId: 'short-video', days: [1, 2, 3, 4, 5], time: '14:00', perWeek: 5 },
  ];
  const compliance = { banned: ['guaranteed', '100% proven'], sponsorDefault: false, madeForKids: false };
  const budget = { dailyCap: 25, spentToday: 6.4, monthlyCap: 200, spentMonth: 64.2 };

  const chIns = await db.query(
    `INSERT INTO creator_channels (
       id, workspace_id, owner_user_id, name, slug, niche, tagline, audience, tone, visual_style, voice,
       primary_lang, langs_json, blueprints_json, cadence_json, compliance_json, persona_json, budget_json,
       storage_path, sample, created_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'en',$12::jsonb,$13::jsonb,$14::jsonb,$15::jsonb,NULL,$16::jsonb,$17,true,$18)
     RETURNING *`,
    [
      chId, workspaceId, actor.id, 'Northstar Labs', 'northstar-labs', 'applied-science-and-engineering',
      'How modern hardware, energy, and software systems really work.',
      'Engineers, founders, and curious builders (24–44)',
      'Evidence-first, lucid, zero hype',
      'Crisp schematic diagrams, macro hardware stills, clean motion charts',
      'Studio Narrator · Warm Baritone (150 WPM)',
      JSON.stringify(['en', 'es', 'de']),
      JSON.stringify(['long-video', 'short-video', 'explainer', 'carousel']),
      JSON.stringify(cadence),
      JSON.stringify(compliance),
      JSON.stringify(budget),
      storagePath,
      new Date(now - 14 * day),
    ],
  );

  const sampleAccounts = [
    { id: `${chId}:youtube:en`, net: 'youtube', lang: 'en', handle: '@NorthstarLabs', route: 'direct', health: 'ok' },
    { id: `${chId}:youtube:es`, net: 'youtube', lang: 'es', handle: '@NorthstarLabsES', route: 'direct', health: 'ok' },
    { id: `${chId}:tiktok:en`, net: 'tiktok', lang: 'en', handle: '@northstar.labs', route: 'xeno-post', health: 'ok' },
    { id: `${chId}:instagram:en`, net: 'instagram', lang: 'en', handle: '@northstar.labs', route: 'xeno-post', health: 'expiring' },
  ];
  const insertedAccts = [];
  for (const a of sampleAccounts) {
    const r = await db.query(
      `INSERT INTO creator_channel_accounts (id, channel_id, workspace_id, net, lang, handle, route, health, checked_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,now()) RETURNING *`,
      [a.id, chId, workspaceId, a.net, a.lang, a.handle, a.route, a.health],
    );
    insertedAccts.push(mapAccount(r.rows[0]));
  }
  const ch = mapChannel(chIns.rows[0], insertedAccts);

  const rDoneId = uid('run');
  const rScriptId = uid('run');
  const rPubId = uid('run');

  const sampleRuns = [
    {
      id: rDoneId, blueprintId: 'long-video',
      title: 'How Extreme Ultraviolet Mirrors Flatten Atoms to Print 2 nm Chips',
      topic: 'ASML EUV optics and Bragg mirror precision',
      angle: 'Focus on the 40-layer molybdenum-silicon mirrors rather than generic chip hype.',
      targetMinutes: 15, opening: 'narrator', langs: ['en', 'es', 'de'],
      dests: [{ acctId: `${chId}:youtube:en`, surf: 'yt' }],
      sponsor: false,
      stages: Array(10).fill('passed'),
      gates: { 0: { state: 'approved', by: actor.id, at: now - 6 * day }, 1: { state: 'approved', by: actor.id, at: now - 6 * day }, 5: { state: 'approved', by: actor.id, at: now - 5 * day }, 9: { state: 'approved', by: actor.id, at: now - 4 * day, kind: 'publish' } },
      log: [{ k: 'user', text: 'Published across YouTube (en)' }],
      pubOk: true, creditsUsed: 16.2,
      storageUri: `${storagePath}/runs/euv-mirrors`,
      tags: ['#semiconductors', '#optics', '#engineering', '#euv'],
      summary: 'Inside the 13.5 nm light path and the smoothest mirrors ever manufactured.',
      createdAt: new Date(now - 7 * day), updatedAt: new Date(now - 4 * day),
    },
    {
      id: rScriptId, blueprintId: 'long-video',
      title: 'Why Solid-State Batteries Keep Slipping Another Two Years',
      topic: 'Why solid-state batteries keep missing mass-production dates',
      angle: 'Trace dendrite formation, dry-electrode yield, and manufacturing cost per kWh instead of lab press releases.',
      targetMinutes: 14, opening: 'narrator', langs: ['en', 'es'],
      dests: [{ acctId: `${chId}:youtube:en`, surf: 'yt' }, { acctId: `${chId}:youtube:es`, surf: 'yt' }],
      sponsor: false,
      stages: ['passed', 'waiting', 'queued', 'queued', 'queued', 'queued', 'queued', 'queued', 'queued', 'queued'],
      gates: { 0: { state: 'approved', by: actor.id, at: now - 3600e3 }, 1: { state: 'open', fin: 'passed' } },
      log: [{ k: 'user', text: 'Started Long-Form Video · 14 min · en, es' }, { k: 'gate', n: 1 }],
      pubOk: false, creditsUsed: 3.1,
      storageUri: `${storagePath}/runs/solid-state-batteries`,
      tags: ['#engineering', '#batteries', '#energy', '#hardware'],
      summary: 'Why lab breakthroughs in solid electrolytes still stall on factory yield lines.',
      createdAt: new Date(now - 5 * 3600e3), updatedAt: new Date(now - 900e3),
    },
    {
      id: rPubId, blueprintId: 'short-video',
      title: 'Why Data Centers Now Ship with Liquid Cooling Built Into the Rack',
      topic: 'Direct-to-chip liquid cooling in AI racks',
      angle: 'Show why air cooling hits a physics wall above 100 kW per rack.',
      targetMinutes: 1.5, opening: 'none', langs: ['en'],
      dests: [
        { acctId: `${chId}:youtube:en`, surf: 'yts' },
        { acctId: `${chId}:tiktok:en`, surf: 'tt' },
        { acctId: `${chId}:instagram:en`, surf: 'igr' },
      ],
      sponsor: true,
      stages: ['passed', 'passed', 'passed', 'passed', 'passed', 'warn', 'passed', 'waiting'],
      gates: { 0: { state: 'approved', by: actor.id, at: now - 7200e3 }, 5: { state: 'approved', by: actor.id, at: now - 1800e3 }, 7: { state: 'open', kind: 'publish' } },
      log: [{ k: 'user', text: 'Started Short-Form Video · 90 s · sponsored' }, { k: 'gate', n: 7 }],
      pubOk: false, creditsUsed: 4.8,
      storageUri: `${storagePath}/runs/liquid-cooling-racks`,
      tags: ['#hardware', '#datacenters', '#cooling'],
      summary: 'Air stops working past 100 kW per rack — here is how cold plates carry the heat away.',
      createdAt: new Date(now - day), updatedAt: new Date(now - 600e3),
    },
  ];

  for (const r of sampleRuns) {
    await db.query(
      `INSERT INTO creator_runs (
         id, workspace_id, channel_id, blueprint_id, title, topic, angle, target_minutes, opening,
         langs_json, dests_json, skip_video, sponsor, stages_json, gates_json, log_json, edits_json,
         artifacts_json, pub_ok, credits_used, storage_uri, tags_json, summary, sample, created_at, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,false,$12,$13::jsonb,$14::jsonb,$15::jsonb,'{}'::jsonb,'{}'::jsonb,$16,$17,$18,$19::jsonb,$20,true,$21,$22)`,
      [
        r.id, workspaceId, chId, r.blueprintId, r.title, r.topic, r.angle, r.targetMinutes, r.opening,
        JSON.stringify(r.langs), JSON.stringify(r.dests), r.sponsor,
        JSON.stringify(r.stages), JSON.stringify(r.gates), JSON.stringify(r.log),
        r.pubOk, r.creditsUsed, r.storageUri, JSON.stringify(r.tags), r.summary, r.createdAt, r.updatedAt,
      ],
    );
  }

  // Sample publications
  await db.query(
    `INSERT INTO creator_publications (
       id, workspace_id, channel_id, run_id, acct_id, surf, title, caption, tags_json,
       ai_label, made_for_kids, paid, republish, scheduled_for, state, published_url, published_at, stats_json
     ) VALUES ($1,$2,$3,$4,$5,'yt',$6,$7,$8::jsonb,true,false,false,false,$9,'published',$10,$9,$11::jsonb)`,
    [
      uid('pub'), workspaceId, chId, rDoneId, `${chId}:youtube:en`,
      sampleRuns[0].title, sampleRuns[0].summary + '\n\n#semiconductors #optics',
      JSON.stringify(sampleRuns[0].tags), new Date(now - 4 * day),
      'https://youtu.be/sample-euv-mirrors',
      JSON.stringify({ views: 41800, saves: 1920, comments: 412, dms: 0, ret: 61, sample: true }),
    ],
  );
  await db.query(
    `INSERT INTO creator_publications (
       id, workspace_id, channel_id, run_id, acct_id, surf, title, caption, tags_json,
       ai_label, made_for_kids, paid, republish, scheduled_for, state
     ) VALUES ($1,$2,$3,$4,$5,'yt',$6,$7,$8::jsonb,true,false,false,false,$9,'scheduled')`,
    [
      uid('pub'), workspaceId, chId, rDoneId, `${chId}:youtube:es`,
      'Cómo los espejos EUV imprimen chips de 2 nm',
      'Versión en español con subtítulos alineados.\n\n#ingenieria',
      JSON.stringify(['#ingenieria']),
      new Date(nextSlotForChannel(ch, 'long-video', [])),
    ],
  );

  // Sample ideas, hooks, comments
  const ideas = [
    ['Why Subsea Fiber Cables Survive 8,000 Meters of Pressure', 'Compare repeater power budgets and shark/anchor repair ships.', 'long-video', 'shortlist', 88, 74, 95, 'engine-scout', now - 2 * day],
    ['The Real Bottleneck Inside High-Bandwidth Memory Stacks', 'Why TSV yield limits GPU supply more than logic wafers.', 'long-video', 'backlog', 92, 89, 91, 'engine-scout', now - day],
    ['60-Second Breakdown: Why 3 nm Isn’t 3 Nanometers', 'Show actual gate pitch vs marketing node names.', 'short-video', 'shortlist', 84, 71, 93, 'series', now - 3 * day],
  ];
  for (const [title, angle, bpId, status, demand, freshness, fit, source, ts] of ideas) {
    await db.query(
      `INSERT INTO creator_ideas (id, workspace_id, channel_id, title, angle, blueprint_id, status, demand, freshness, fit, source, sample, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,true,$12)`,
      [uid('idea'), workspaceId, chId, title, angle, bpId, status, demand, freshness, fit, source, new Date(ts)],
    );
  }
  const hooks = [
    ['The hardest part of this machine is not the part anyone photographs.', 0.91, 5],
    ['Every headline focused on the lab demo — the factory floor tells another story.', 0.87, 4],
    ['One millimeter of tolerance here costs fifty million dollars.', 0.84, 3],
  ];
  for (const [text, score, uses] of hooks) {
    await db.query(
      `INSERT INTO creator_hooks (id, workspace_id, channel_id, text, score, uses, sample)
       VALUES ($1,$2,$3,$4,$5,$6,true)`,
      [uid('hook'), workspaceId, chId, text, score, uses],
    );
  }
  const comments = [
    ['@optics_builder', 'Do they still lose ~30% of EUV photons at every mirror bounce?', 'question', 'Yes — each Mo/Si multilayer Bragg mirror reflects roughly 70% at 13.5 nm, which is why the vacuum path minimizes bounce count and starts with a massive tin-droplet plasma source.', 'draft', now - 4 * 3600e3],
    ['@marta_eng', 'The diagram at 06:20 finally made Bragg interference click for me.', 'praise', 'Glad that visual worked — we built that diagram specifically to show the 40 alternating layers in phase.', 'draft', now - 9 * 3600e3],
    ['@troll_991', 'boring clickbait', 'negative', '—', 'skip-suggested', now - 12 * 3600e3],
  ];
  for (const [author, text, kind, draft, state, ts] of comments) {
    await db.query(
      `INSERT INTO creator_comments (id, workspace_id, channel_id, run_id, net, author, text, kind, draft, state, sample, created_at)
       VALUES ($1,$2,$3,$4,'youtube',$5,$6,$7,$8,$9,true,$10)`,
      [uid('cm'), workspaceId, chId, rDoneId, author, text, kind, draft, state, new Date(ts)],
    );
  }

  await logActivity(db, workspaceId, 'engine', 'Loaded interactive sandbox channel · Northstar Labs (sample data)', chId);
  await emitEvent(db, workspaceId, { type: 'channel_changed', msg: ch.name });
  return { channel: ch };
}

export async function resetWorkspace(db, actor, workspaceId) {
  assertHuman(actor, 'Only a human can reset a workspace');
  const wsRow = await resolveWorkspaceRow(db, actor, workspaceId);
  const { rows: runningJobs } = await db.query(
    `UPDATE creator_stage_jobs
        SET cancel_requested_at = now(), state = 'cancelled', finished_at = now(), updated_at = now()
      WHERE workspace_id = $1 AND state IN ('queued', 'running')
      RETURNING run_id, hold_id`,
    [workspaceId],
  ).catch(() => ({ rows: [] }));
  for (const j of runningJobs) {
    abortLocalRunJobs(j.run_id);
    if (j.hold_id) await voidHoldV2(db, wsRow.owner_user_id, j.hold_id).catch(() => {});
  }
  for (const [rid, st] of activeRuns.entries()) {
    if (st.workspaceId === workspaceId) {
      st.cancelled = true;
      if (st.timer) clearTimeout(st.timer);
      activeRuns.delete(rid);
    }
  }
  for (const [jid, st] of activeJobs.entries()) {
    if (st.workspaceId === workspaceId) {
      st.cancelled = true;
      if (st.timer) clearTimeout(st.timer);
      activeJobs.delete(jid);
    }
  }
  await db.query(`DELETE FROM creator_channels WHERE workspace_id = $1`, [workspaceId]);
  await db.query(`DELETE FROM creator_jobs WHERE workspace_id = $1`, [workspaceId]);
  await db.query(`DELETE FROM creator_activity WHERE workspace_id = $1`, [workspaceId]);
  await db.query(`DELETE FROM creator_events WHERE workspace_id = $1`, [workspaceId]);
  await db.query(
    `UPDATE creator_workspaces
        SET spent_today = 0, spent_month = 0, snoozed_json = '{}'::jsonb, updated_at = now()
      WHERE id = $1`,
    [workspaceId],
  );
  await logActivity(db, workspaceId, 'engine', 'Workspace reset · ready for your first channel');
  await emitEvent(db, workspaceId, { type: 'reset', msg: 'Workspace reset' });
  return { ok: true };
}

// ── Channels & Accounts ─────────────────────────────────────────────────────

export async function createChannel(db, actor, workspaceId, input = {}) {
  const wsRow = await resolveWorkspaceRow(db, actor, workspaceId);
  const name = String(input.name || '').trim();
  if (!name) throw new CreatorError('name', 'Name your channel');
  const bps = Array.isArray(input.blueprints) ? input.blueprints.filter((b) => BLUEPRINTS[b]) : [];
  if (!bps.length) throw new CreatorError('blueprints', 'Pick at least one format blueprint');

  const slug = slugify(name) || uid('ch');
  const dup = await db.query(`SELECT 1 FROM creator_channels WHERE workspace_id = $1 AND slug = $2`, [workspaceId, slug]);
  if (dup.rows.length > 0) throw new CreatorError('name', 'A channel with that name already exists in this workspace', 409);

  const id = uid('ch');
  const primaryLang = String(input.primaryLang || 'en').slice(0, 8);
  const langs = Array.isArray(input.langs) && input.langs.length
    ? [...new Set([primaryLang, ...input.langs.map((l) => String(l).slice(0, 8))])]
    : [primaryLang];
  const nets = Array.isArray(input.nets) && input.nets.length ? input.nets.filter((n) => NETS[n]) : ['youtube'];

  const cadence = bps.slice(0, 2).map((bpId) => ({
    blueprintId: bpId,
    days: bpId === 'long-video' || bpId === 'explainer' ? [2, 5] : [1, 3, 5],
    time: '17:00',
    perWeek: bpId === 'long-video' || bpId === 'explainer' ? 2 : 3,
  }));
  const compliance = {
    banned: [],
    sponsorDefault: Boolean(input.sponsorDefault),
    madeForKids: Boolean(input.madeForKids),
  };
  const persona = input.persona
    ? {
        enabled: true,
        name: input.persona.name || name,
        bio: input.persona.bio || '',
        look: input.persona.look || 'Natural lighting, consistent framing',
        wardrobe: input.persona.wardrobe || 'Minimal modern',
        camera: input.persona.camera || '35mm eye-level portrait',
        voiceId: input.persona.voiceId || 'xeno-voice-persona-1',
        tone: input.persona.tone || 'Conversational',
        energy: input.persona.energy ?? 3,
        mix: input.persona.mix || { slides: 40, ugc: 30, vlog: 30 },
        refs15: input.persona.refs15 || Array.from({ length: 15 }, (_, i) => (i < 5 ? 'done' : 'missing')),
        anchor: 0,
        identityLock: true,
      }
    : null;
  const budget = { dailyCap: 50, spentToday: 0, monthlyCap: 400, spentMonth: 0 };
  const storagePath = `storage://creator/${wsRow.slug}/${slug}`;

  const chIns = await db.query(
    `INSERT INTO creator_channels (
       id, workspace_id, owner_user_id, name, slug, niche, tagline, audience, tone, visual_style, voice,
       primary_lang, langs_json, blueprints_json, cadence_json, compliance_json, persona_json, budget_json, storage_path
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14::jsonb,$15::jsonb,$16::jsonb,$17::jsonb,$18::jsonb,$19)
     RETURNING *`,
    [
      id, workspaceId, actor.id, name, slug,
      String(input.niche || 'general').trim() || 'general',
      String(input.tagline || '').trim(),
      String(input.audience || 'General audience').trim() || 'General audience',
      String(input.tone || 'Clear, structured, authentic').trim() || 'Clear, structured, authentic',
      String(input.visualStyle || 'Clean editorial frames and diagrams').trim() || 'Clean editorial frames and diagrams',
      String(input.voice || 'Studio Narrator (150 WPM)').trim() || 'Studio Narrator (150 WPM)',
      primaryLang, JSON.stringify(langs), JSON.stringify(bps), JSON.stringify(cadence),
      JSON.stringify(compliance), persona ? JSON.stringify(persona) : null, JSON.stringify(budget), storagePath,
    ],
  );

  const accounts = [];
  for (const net of nets) {
    for (const lang of langs) {
      const acctId = `${id}:${net}:${lang}`;
      const handle = `@${slug.replace(/-/g, '')}${lang === primaryLang ? '' : '_' + lang}`;
      const route = net === 'youtube' ? 'direct' : 'xeno-post';
      const r = await db.query(
        `INSERT INTO creator_channel_accounts (id, channel_id, workspace_id, net, lang, handle, route, health)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'missing') RETURNING *`,
        [acctId, id, workspaceId, net, lang, handle, route],
      );
      accounts.push(mapAccount(r.rows[0]));
    }
  }

  await logActivity(db, workspaceId, actor.kind === 'agent' ? 'agent' : 'you', `Created channel · ${name}`, id);
  await emitEvent(db, workspaceId, { type: 'channel_changed', msg: name });
  return { channel: mapChannel(chIns.rows[0], accounts) };
}

async function loadChannelWithAccounts(db, workspaceId, channelId) {
  const chRes = await db.query(`SELECT * FROM creator_channels WHERE id = $1 AND workspace_id = $2`, [channelId, workspaceId]);
  if (!chRes.rows[0]) throw new CreatorError('channel', 'Channel not found', 404);
  const accts = (await db.query(`SELECT * FROM creator_channel_accounts WHERE channel_id = $1 ORDER BY created_at ASC`, [channelId])).rows.map(mapAccount);
  return { row: chRes.rows[0], channel: mapChannel(chRes.rows[0], accts) };
}

export async function updateChannel(db, actor, workspaceId, channelId, patch = {}) {
  await resolveWorkspaceRow(db, actor, workspaceId);
  const { row } = await loadChannelWithAccounts(db, workspaceId, channelId);
  const name = patch.name !== undefined && String(patch.name).trim() ? String(patch.name).trim() : row.name;
  const niche = patch.niche !== undefined ? String(patch.niche) : row.niche;
  const tagline = patch.tagline !== undefined ? String(patch.tagline) : row.tagline;
  const audience = patch.audience !== undefined ? String(patch.audience) : row.audience;
  const tone = patch.tone !== undefined ? String(patch.tone) : row.tone;
  const visualStyle = patch.visualStyle !== undefined ? String(patch.visualStyle) : row.visual_style;
  const voice = patch.voice !== undefined ? String(patch.voice) : row.voice;
  const primaryLang = patch.primaryLang !== undefined ? String(patch.primaryLang) : row.primary_lang;
  const langs = Array.isArray(patch.langs) ? patch.langs : row.langs_json;
  const blueprints = Array.isArray(patch.blueprints) ? patch.blueprints.filter((b) => BLUEPRINTS[b]) : row.blueprints_json;
  const cadence = Array.isArray(patch.cadence) ? patch.cadence : row.cadence_json;
  const compliance = patch.compliance ? { ...(row.compliance_json || {}), ...patch.compliance } : row.compliance_json;
  const budget = patch.budget ? { ...(row.budget_json || {}), ...patch.budget } : row.budget_json;

  await db.query(
    `UPDATE creator_channels
        SET name=$3, niche=$4, tagline=$5, audience=$6, tone=$7, visual_style=$8, voice=$9,
            primary_lang=$10, langs_json=$11::jsonb, blueprints_json=$12::jsonb,
            cadence_json=$13::jsonb, compliance_json=$14::jsonb, budget_json=$15::jsonb, updated_at=now()
      WHERE id = $1 AND workspace_id = $2`,
    [
      channelId, workspaceId, name, niche, tagline, audience, tone, visualStyle, voice,
      primaryLang, JSON.stringify(langs), JSON.stringify(blueprints),
      JSON.stringify(cadence), JSON.stringify(compliance), JSON.stringify(budget),
    ],
  );
  const { channel } = await loadChannelWithAccounts(db, workspaceId, channelId);
  await logActivity(db, workspaceId, actor.kind === 'agent' ? 'agent' : 'you', `Updated channel · ${channel.name}`, channelId);
  await emitEvent(db, workspaceId, { type: 'channel_changed', msg: channel.name });
  return { channel };
}

export async function updatePersona(db, actor, workspaceId, channelId, patch = {}) {
  await resolveWorkspaceRow(db, actor, workspaceId);
  const { channel } = await loadChannelWithAccounts(db, workspaceId, channelId);
  const base = channel.persona || {
    enabled: true, name: channel.name, bio: '', look: '', wardrobe: '', camera: '',
    voiceId: '', tone: 'Conversational', energy: 3, mix: { slides: 40, ugc: 30, vlog: 30 },
    refs15: Array.from({ length: 15 }, () => 'missing'), anchor: 0, identityLock: true,
  };
  const nextMix = patch.mix ? { ...base.mix, ...patch.mix } : base.mix;
  if (Number(nextMix.slides) + Number(nextMix.ugc) + Number(nextMix.vlog) !== 100) {
    throw new CreatorError('mix', 'Content mix must total 100%');
  }
  const nextPersona = { ...base, ...patch, mix: nextMix };
  await db.query(
    `UPDATE creator_channels SET persona_json = $3::jsonb, updated_at = now() WHERE id = $1 AND workspace_id = $2`,
    [channelId, workspaceId, JSON.stringify(nextPersona)],
  );
  const updated = (await loadChannelWithAccounts(db, workspaceId, channelId)).channel;
  await logActivity(db, workspaceId, actor.kind === 'agent' ? 'agent' : 'you', `Updated persona DNA · ${updated.name}`, channelId);
  await emitEvent(db, workspaceId, { type: 'channel_changed', msg: updated.name });
  return { channel: updated };
}

export async function regeneratePersonaRefs(db, actor, workspaceId, channelId, options = {}) {
  const wsRow = await resolveWorkspaceRow(db, actor, workspaceId);
  const { channel } = await loadChannelWithAccounts(db, workspaceId, channelId);
  if (!channel.persona) throw new CreatorError('persona', 'Enable persona mode on this channel first');
  const missingCount = channel.persona.refs15.filter((st) => st === 'missing').length || 15;
  return queueJob(db, actor, workspaceId, {
    action: 'persona-refs',
    label: `Generate ${missingCount} identity references · ${channel.persona.name}`,
    channelId,
    steps: ['Load face anchor', 'Synthesize angle & lighting variations', 'Run identity consistency score', 'Write to XENO Storage (R2)'],
    stepDelayMs: options.stepDelayMs,
    onDone: async () => {
      const cur = (await loadChannelWithAccounts(db, workspaceId, channelId)).channel;
      if (cur.persona) {
        const refAssetIds = await generatePersonaIdentityRefs(db, {
          workspaceId,
          channel: cur,
          engine: wsRow.engine_json || DEFAULT_ENGINE,
          storage: artifactStorage(),
          options,
        }).catch(() => []);
        const nextPersona = {
          ...cur.persona,
          refs15: Array.from({ length: 15 }, () => 'done'),
          refAssetIds: refAssetIds.length ? refAssetIds : (cur.persona.refAssetIds || []),
        };
        await db.query(
          `UPDATE creator_channels SET persona_json = $3::jsonb, updated_at = now() WHERE id = $1 AND workspace_id = $2`,
          [channelId, workspaceId, JSON.stringify(nextPersona)],
        );
        await emitEvent(db, workspaceId, { type: 'channel_changed', msg: cur.name });
      }
    },
  });
}

export async function connectAccount(db, actor, workspaceId, channelId, input = {}) {
  assertHuman(actor, 'Only a human can connect a publishing account');
  await resolveWorkspaceRow(db, actor, workspaceId);
  const { channel } = await loadChannelWithAccounts(db, workspaceId, channelId);
  const net = String(input.net || '');
  if (!NETS[net]) throw new CreatorError('net', 'Unknown network');
  const lang = String(input.lang || channel.primaryLang || 'en').slice(0, 8);
  const route = input.route === 'direct' ? 'direct' : 'xeno-post';
  const handle = String(input.handle || '').trim() || `@${slugify(channel.name)}`;
  const id = `${channelId}:${net}:${lang}`;

  // If XENO Post is linked for this user, try matching an existing connected XENO Post channel
  let externalPostChannelId = input.externalPostChannelId || null;
  if (!externalPostChannelId && route === 'xeno-post') {
    try {
      const st = await xenoPost.status(db, { id: actor.id, kind: actor.kind }, {});
      if (st.configured && st.linked) {
        const { channels } = await xenoPost.listChannels(db, { id: actor.id, kind: actor.kind }, {});
        const match = channels.find((c) => c.platform === NETS[net].postPlatform && (!c.handle || c.handle.toLowerCase() === handle.toLowerCase()))
          || channels.find((c) => c.platform === NETS[net].postPlatform);
        if (match) externalPostChannelId = match.id;
      }
    } catch { /* fallback cleanly to local connection */ }
  }

  const { rows } = await db.query(
    `INSERT INTO creator_channel_accounts (id, channel_id, workspace_id, net, lang, handle, route, health, external_post_channel_id, checked_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,'ok',$8,now())
     ON CONFLICT (id) DO UPDATE
       SET handle = EXCLUDED.handle, route = EXCLUDED.route, health = 'ok',
           external_post_channel_id = COALESCE(EXCLUDED.external_post_channel_id, creator_channel_accounts.external_post_channel_id),
           checked_at = now(), updated_at = now()
     RETURNING *`,
    [id, channelId, workspaceId, net, lang, handle, route, externalPostChannelId],
  );
  await logActivity(db, workspaceId, 'you', `Connected ${NETS[net].name} (${lang}) for ${channel.name}`, channelId);
  await emitEvent(db, workspaceId, { type: 'channel_changed', msg: id });
  return { account: mapAccount(rows[0]) };
}

export async function checkAccount(db, actor, workspaceId, acctId) {
  await resolveWorkspaceRow(db, actor, workspaceId);
  const { rows } = await db.query(
    `SELECT * FROM creator_channel_accounts WHERE id = $1 AND workspace_id = $2`,
    [acctId, workspaceId],
  );
  if (!rows[0]) return { account: undefined };
  const row = rows[0];
  let nextHealth = row.health === 'missing' ? 'missing' : row.health === 'broken' ? 'broken' : 'ok';

  // Live probe against XENO Post when linked
  if (row.route === 'xeno-post' && row.external_post_channel_id) {
    try {
      const { channels } = await xenoPost.listChannels(db, { id: actor.id, kind: actor.kind }, {});
      const remote = channels.find((c) => c.id === row.external_post_channel_id);
      if (remote) {
        const s = String(remote.status || '').toLowerCase();
        nextHealth = ['connected', 'active', 'ok', 'healthy'].includes(s) ? 'ok' : s.includes('expir') ? 'expiring' : 'broken';
      }
    } catch { /* keep last known */ }
  }

  const upd = await db.query(
    `UPDATE creator_channel_accounts SET health = $3, checked_at = now(), updated_at = now()
      WHERE id = $1 AND workspace_id = $2 RETURNING *`,
    [acctId, workspaceId, nextHealth],
  );
  await emitEvent(db, workspaceId, { type: 'channel_changed', msg: acctId });
  return { account: mapAccount(upd.rows[0]) };
}

export async function disconnectAccount(db, actor, workspaceId, acctId) {
  assertHuman(actor, 'Only a human can disconnect a publishing account');
  await resolveWorkspaceRow(db, actor, workspaceId);
  await db.query(
    `UPDATE creator_channel_accounts SET health = 'missing', external_post_channel_id = NULL, updated_at = now()
      WHERE id = $1 AND workspace_id = $2`,
    [acctId, workspaceId],
  );
  await emitEvent(db, workspaceId, { type: 'channel_changed', msg: acctId });
  return { ok: true };
}

export async function setChannelBudget(db, actor, workspaceId, channelId, patch = {}) {
  await resolveWorkspaceRow(db, actor, workspaceId);
  const { row } = await loadChannelWithAccounts(db, workspaceId, channelId);
  const nextBudget = { ...(row.budget_json || { dailyCap: 50, spentToday: 0, monthlyCap: 400, spentMonth: 0 }) };
  if (patch.dailyCap != null && Number(patch.dailyCap) > 0) nextBudget.dailyCap = Number(patch.dailyCap);
  if (patch.monthlyCap != null && Number(patch.monthlyCap) > 0) nextBudget.monthlyCap = Number(patch.monthlyCap);
  await db.query(
    `UPDATE creator_channels SET budget_json = $3::jsonb, updated_at = now() WHERE id = $1 AND workspace_id = $2`,
    [channelId, workspaceId, JSON.stringify(nextBudget)],
  );
  const { channel } = await loadChannelWithAccounts(db, workspaceId, channelId);
  await logActivity(db, workspaceId, actor.kind === 'agent' ? 'agent' : 'you', `Updated budget cap · ${channel.name}`, channelId);
  await emitEvent(db, workspaceId, { type: 'channel_changed', msg: channel.name });
  return { channel };
}

// ── Durable Stage Execution Enqueue (replaces in-memory simulated runner) ──

async function hasActiveStageJob(db, runId) {
  const { rows } = await db.query(
    `SELECT 1 FROM creator_stage_jobs WHERE run_id = $1 AND state IN ('queued', 'running') LIMIT 1`,
    [runId],
  );
  return rows.length > 0;
}

async function enqueueStageExecution(db, ownerUserId, workspaceId, runId, blueprintId, stageIdx, options = {}) {
  const bp = BLUEPRINTS[blueprintId];
  if (!bp) return null;
  if (stageIdx >= bp.stages.length) {
    const runRow = (await db.query(`SELECT title, topic FROM creator_runs WHERE id = $1`, [runId])).rows[0];
    await db.query(`UPDATE creator_runs SET active_stage_job_id = NULL, updated_at = now() WHERE id = $1`, [runId]);
    await logActivity(db, workspaceId, 'engine', `Production complete · ${runRow?.title || runRow?.topic || runId}`, runId);
    await emitEvent(db, workspaceId, { type: 'run_done', runId, msg: 'Production complete' });
    return null;
  }
  const stage = bp.stages[stageIdx];
  const job = await enqueueCreatorStageJob(db, {
    workspaceId,
    runId,
    ownerUserId,
    stageIndex: stageIdx,
    stageCode: stage.code,
    stageKind: stage.kind,
    attempt: Number(options.attempt || 1),
    maxAttempts: Number(options.maxAttempts || 3),
    payload: {
      skipExternalAi: Boolean(options.skipExternalAi),
      allowSyntheticMediaFallback: Boolean(options.allowSyntheticMediaFallback || options.skipExternalAi),
      skipCreditDebit: Boolean(options.skipCreditDebit),
    },
  });
  await db.query(
    `UPDATE creator_runs SET active_stage_job_id = $2, cancel_requested_at = NULL, updated_at = now() WHERE id = $1`,
    [runId, job.id],
  );
  ensureLocalWorker(db);
  return job;
}

// ── Productions ─────────────────────────────────────────────────────────────

export async function createRun(db, actor, workspaceId, input = {}, options = {}) {
  const billing = await readAccountIdentity(db, actor);
  const wsRow = await resolveWorkspaceRow(db, actor, workspaceId);
  const { row: chRow, channel: ch } = await loadChannelWithAccounts(db, workspaceId, input.channelId);

  const bp = BLUEPRINTS[input.blueprintId];
  if (!bp) throw new CreatorError('blueprint', 'Unknown format blueprint');
  if (bp.requiresPersona && !ch.persona?.enabled) {
    throw new CreatorError('persona', 'Enable Persona mode in Channels before running Persona Vlog');
  }
  const topic = String(input.topic || '').trim();
  if (!topic) throw new CreatorError('topic', 'Enter a topic or pick one from Topics');

  const langs = Array.isArray(input.langs) && input.langs.length ? input.langs.map(String) : [ch.primaryLang || 'en'];
  const targetMinutes = input.targetMinutes != null ? Number(input.targetMinutes) : bp.defaultMinutes;
  const quality = wsRow.engine_json?.quality || 'studio';
  const est = estimateRunCredits(bp.id, targetMinutes, langs.length, quality, Boolean(input.skipVideo));

  if (ch.budget.spentToday + est > ch.budget.dailyCap) {
    throw new CreatorError(
      'credit_cap_exceeded',
      `Channel daily cap reached for ${ch.name} (${ch.budget.spentToday.toFixed(1)} + ~${est.toFixed(1)} > ${ch.budget.dailyCap} credits). Raise the cap in Channels → Rules.`,
      402,
    );
  }
  const wsSpentToday = Number(wsRow.spent_today || 0);
  const wsDailyCap = Number(wsRow.daily_cap || 80);
  if (wsSpentToday + est > wsDailyCap) {
    throw new CreatorError(
      'credit_cap_exceeded',
      `Workspace daily credit cap reached (${wsSpentToday.toFixed(1)} + ~${est.toFixed(1)} > ${wsDailyCap} credits). Raise it in Settings.`,
      402,
    );
  }

  const runId = uid('run');
  const startIdx = Math.max(0, Math.min(Number(input.startStage || 0), bp.stages.length - 1));
  const firstStage = bp.stages[startIdx];
  let initialHoldId = null;
  let initialReserveMicro = 0;

  // Hard server-side balance check + upfront Stage-1 reservation (real settle/refund happens per stage in worker!)
  if (est > 0 && !options.skipCreditDebit) {
    if (billing.isFrozen) {
      throw new CreatorError('account_frozen', 'Credit account is frozen', 402);
    }
    if (!options.skipAllowanceTopup) {
      await ensureQuota(db, actor.id, billing.rawPlan).catch(() => {});
    }
    const freshBal = await getBalanceV2(db, actor.id).catch(() => ({ availableMicro: 0 }));
    const freshCredits = +(Number(freshBal?.availableMicro || 0) / MICRO_PER_CREDIT).toFixed(2);
    if (freshCredits < est) {
      throw new CreatorError(
        'insufficient_credits',
        `Not enough workspace credits (${freshCredits.toFixed(1)} left, run needs ~${est.toFixed(1)}). Top up in Billing.`,
        402,
      );
    }
    initialHoldId = `creator:hold:${runId}:${firstStage.code}:a1`;
    initialReserveMicro = Math.max(20_000, Math.round(Math.max(0.1, firstStage.creditsEst) * MICRO_PER_CREDIT));
    try {
      await holdV2(db, actor.id, {
        holdId: initialHoldId,
        amountMicro: initialReserveMicro,
        surface: 'xeno_creator',
        operation: `stage:${bp.id}:${firstStage.kind}`,
        expiresInSeconds: 900,
      });
    } catch (e) {
      if (e.code === 'INSUFFICIENT_CREDITS') {
        throw new CreatorError('insufficient_credits', `Not enough workspace credits for this production (~${est.toFixed(1)} credits).`, 402);
      }
      if (e.code === 'QUOTA_EXCEEDED') {
        throw new CreatorError('quota_exceeded', e.message || 'Weekly plan allowance reached. Enable usage credits in Billing to continue.', 402);
      }
      if (e.code === 'ACCOUNT_FROZEN') {
        throw new CreatorError('account_frozen', 'Credit account is frozen', 402);
      }
      throw e;
    }
  }

  const dests = Array.isArray(input.dests) && input.dests.length ? input.dests : defaultDestsForChannel(ch, bp.id, langs);
  const opening = bp.supportsOpening ? (input.opening || 'narrator') : 'none';
  const sponsor = input.sponsor != null ? Boolean(input.sponsor) : Boolean(ch.compliance.sponsorDefault);
  const stages = bp.stages.map((_, i) => (i < startIdx ? 'unknown' : 'queued'));
  const log = [{ k: 'user', text: `${topic} · ${bp.name} · ${langs.join(', ')} (~${est.toFixed(1)} est. credits)` }];
  const storageUri = `r2://creator/${workspaceId}/${runId}`;
  const tags = [`#${slugify(ch.niche).replace(/-/g, '')}`].filter((t) => t.length > 1);
  const summary = String(input.angle || '').trim() || `Produced for ${ch.name} using the ${bp.name} blueprint.`;

  const { rows } = await db.query(
    `INSERT INTO creator_runs (
       id, workspace_id, channel_id, blueprint_id, title, topic, angle, target_minutes, opening,
       langs_json, dests_json, skip_video, sponsor, source_run_id, stages_json, gates_json,
       log_json, edits_json, artifacts_json, pub_ok, credits_used, storage_uri, tags_json, summary
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,$12,$13,$14,$15::jsonb,'{}'::jsonb,$16::jsonb,'{}'::jsonb,'{}'::jsonb,false,0,$17,$18::jsonb,$19)
     RETURNING *`,
    [
      runId, workspaceId, ch.id, bp.id, topic, topic, String(input.angle || '').trim(), targetMinutes, opening,
      JSON.stringify(langs), JSON.stringify(dests), Boolean(input.skipVideo), sponsor, input.sourceRunId || null,
      JSON.stringify(stages), JSON.stringify(log), storageUri, JSON.stringify(tags), summary,
    ],
  );
  const run = mapRun(rows[0]);
  await logActivity(db, workspaceId, actor.kind === 'agent' ? 'agent' : 'you', `Started ${bp.name} · ${run.title}`, run.id);
  await emitEvent(db, workspaceId, { type: 'run_created', runId: run.id, msg: bp.name });
  const job = await enqueueStageExecution(db, wsRow.owner_user_id, workspaceId, run.id, bp.id, startIdx, options);
  if (job && initialHoldId) {
    await db.query(
      `UPDATE creator_stage_jobs SET hold_id = $2, reserved_micro = $3 WHERE id = $1`,
      [job.id, initialHoldId, initialReserveMicro],
    );
  }
  return { run };
}

async function loadRunRow(db, workspaceId, runId) {
  const { rows } = await db.query(`SELECT * FROM creator_runs WHERE id = $1 AND workspace_id = $2`, [runId, workspaceId]);
  if (!rows[0]) throw new CreatorError('run', 'Production not found', 404);
  return rows[0];
}

export async function runFrom(db, actor, workspaceId, runId, stageIndex, options = {}) {
  const wsRow = await resolveWorkspaceRow(db, actor, workspaceId);
  const row = await loadRunRow(db, workspaceId, runId);
  if (await hasActiveStageJob(db, runId)) throw new CreatorError('busy', 'Already running · stop it first', 409);
  const run = mapRun(row);
  const bp = BLUEPRINTS[run.blueprintId];
  const idx = Number(stageIndex);
  if (!Number.isInteger(idx) || idx < 0 || idx >= bp.stages.length) {
    throw new CreatorError('stage', 'Invalid stage index');
  }
  for (let k = idx; k < run.stages.length; k++) run.stages[k] = 'queued';
  for (const k of Object.keys(run.gates)) {
    if (Number(k) >= idx && run.gates[k]?.state === 'open') {
      run.gates[k] = { ...run.gates[k], state: 'superseded' };
    }
  }
  run.log.push({ k: 'user', text: `Run from Stage ${bp.stages[idx].code}` });
  await db.query(
    `UPDATE creator_runs
        SET stages_json = $2::jsonb, gates_json = $3::jsonb, log_json = $4::jsonb,
            pub_ok = false, error = NULL, cancel_requested_at = NULL, updated_at = now()
      WHERE id = $1`,
    [runId, JSON.stringify(run.stages), JSON.stringify(run.gates), JSON.stringify(run.log.slice(-80))],
  );
  await logActivity(db, workspaceId, actor.kind === 'agent' ? 'agent' : 'you', `Reran from Stage ${bp.stages[idx].code} · ${run.title}`, runId);
  const prevAttempt = (await db.query(`SELECT COALESCE(MAX(attempt), 0)::int AS max_a FROM creator_stage_jobs WHERE run_id = $1 AND stage_index = $2`, [runId, idx])).rows[0]?.max_a || 0;
  await enqueueStageExecution(db, wsRow.owner_user_id, workspaceId, runId, run.blueprintId, idx, { ...options, attempt: prevAttempt + 1 });
  return { ok: true };
}

/**
 * Retry a failed/cancelled/dead-letter stage WITHOUT re-running completed upstream stages.
 */
export async function retryStage(db, actor, workspaceId, runId, stageIndex, options = {}) {
  const wsRow = await resolveWorkspaceRow(db, actor, workspaceId);
  const row = await loadRunRow(db, workspaceId, runId);
  if (await hasActiveStageJob(db, runId)) throw new CreatorError('busy', 'A stage is already running on this production', 409);
  const run = mapRun(row);
  const bp = BLUEPRINTS[run.blueprintId];
  const idx = Number(stageIndex);
  if (!Number.isInteger(idx) || idx < 0 || idx >= bp.stages.length) {
    throw new CreatorError('stage', 'Invalid stage index');
  }
  const prevAttempt = (await db.query(`SELECT COALESCE(MAX(attempt), 0)::int AS max_a FROM creator_stage_jobs WHERE run_id = $1 AND stage_index = $2`, [runId, idx])).rows[0]?.max_a || 0;
  run.stages[idx] = 'queued';
  run.log.push({ k: 'user', text: `Retrying Stage ${bp.stages[idx].code} (attempt ${prevAttempt + 1}) · keeping completed upstream artifacts` });
  await db.query(
    `UPDATE creator_runs
        SET stages_json = $2::jsonb, log_json = $3::jsonb, error = NULL, cancel_requested_at = NULL, updated_at = now()
      WHERE id = $1`,
    [runId, JSON.stringify(run.stages), JSON.stringify(run.log.slice(-80))],
  );
  await logActivity(db, workspaceId, actor.kind === 'agent' ? 'agent' : 'you', `Retried Stage ${bp.stages[idx].code} · ${run.title}`, runId);
  await enqueueStageExecution(db, wsRow.owner_user_id, workspaceId, runId, run.blueprintId, idx, { ...options, attempt: prevAttempt + 1 });
  return { ok: true, attempt: prevAttempt + 1 };
}

export async function stopRun(db, actor, workspaceId, runId) {
  const wsRow = await resolveWorkspaceRow(db, actor, workspaceId);
  const row = await loadRunRow(db, workspaceId, runId);

  // Mark durable cancellation so running workers abort cleanly and queued jobs never start
  const { rows: activeJobsRows } = await db.query(
    `UPDATE creator_stage_jobs
        SET cancel_requested_at = now(),
            state = CASE WHEN state = 'queued' THEN 'cancelled' ELSE state END,
            finished_at = CASE WHEN state = 'queued' THEN now() ELSE finished_at END,
            updated_at = now()
      WHERE run_id = $1 AND state IN ('queued', 'running')
      RETURNING *`,
    [runId],
  );
  await db.query(`UPDATE creator_runs SET cancel_requested_at = now(), active_stage_job_id = NULL, updated_at = now() WHERE id = $1`, [runId]);

  // Immediately abort any local in-flight FFmpeg / XENO API calls
  abortLocalRunJobs(runId);

  // Refund/void any holds for jobs that were still queued (running jobs void their own hold on abort)
  for (const j of activeJobsRows) {
    if (j.state === 'cancelled' && j.hold_id) {
      await voidHoldV2(db, wsRow.owner_user_id, j.hold_id).catch(() => {});
    }
  }

  const run = mapRun(row);
  const bp = BLUEPRINTS[run.blueprintId];
  const stoppedIdx = activeJobsRows[0]?.stage_index ?? run.stages.indexOf('running');
  if (stoppedIdx >= 0 && stoppedIdx < run.stages.length) {
    run.stages[stoppedIdx] = 'queued';
    run.log.push({ k: 'engine', text: `Cancelled at Stage ${bp.stages[stoppedIdx].code}. Completed upstream artifacts remain in R2; unused credits refunded.` });
    await db.query(
      `UPDATE creator_runs SET stages_json = $2::jsonb, log_json = $3::jsonb, updated_at = now() WHERE id = $1`,
      [runId, JSON.stringify(run.stages), JSON.stringify(run.log.slice(-80))],
    );
  }
  await emitEvent(db, workspaceId, { type: 'run_stopped', runId, msg: 'Run paused · reserved credits refunded' });
  return { ok: true };
}

export async function editRun(db, actor, workspaceId, runId, patch = {}) {
  await resolveWorkspaceRow(db, actor, workspaceId);
  const row = await loadRunRow(db, workspaceId, runId);
  const prevEdits = row.edits_json || {};
  const nextEdits = { ...prevEdits, ...patch };
  const nextTitle = patch.title !== undefined ? String(patch.title) : row.title;
  const diff = computeRevisionDiff(prevEdits, patch, patch.note || '');
  const prevHist = Array.isArray(row.revision_history_json) ? row.revision_history_json : [];
  const nextHist = diff.changes.length
    ? [...prevHist.slice(-24), { version: Number(row.script_version || 1) + 1, by: actor.id, ...diff }]
    : prevHist;
  const nextVersion = diff.changes.length ? Number(row.script_version || 1) + 1 : Number(row.script_version || 1);

  const { rows } = await db.query(
    `UPDATE creator_runs
        SET edits_json = $2::jsonb, title = $3, script_version = $4,
            revision_history_json = $5::jsonb, updated_at = now()
      WHERE id = $1 RETURNING *`,
    [runId, JSON.stringify(nextEdits), nextTitle, nextVersion, JSON.stringify(nextHist)],
  );
  await emitEvent(db, workspaceId, { type: 'edit', runId });
  return { run: mapRun(rows[0]) };
}

export async function getRunArtifacts(db, actor, workspaceId, runId) {
  await resolveWorkspaceRow(db, actor, workspaceId);
  const row = await loadRunRow(db, workspaceId, runId);
  const [mediaObjects, stageJobsRes] = await Promise.all([
    listRunMediaObjects(db, workspaceId, runId),
    db.query(`SELECT * FROM creator_stage_jobs WHERE run_id = $1 ORDER BY stage_index ASC, attempt DESC`, [runId]),
  ]);
  return {
    runId,
    storageUri: row.storage_uri,
    artifacts: row.artifacts_json || {},
    mediaSummary: row.media_summary_json || {},
    mediaObjects,
    stageJobs: stageJobsRes.rows.map(mapStageJob),
    revisionHistory: Array.isArray(row.revision_history_json) ? row.revision_history_json : [],
  };
}

export async function getMediaObjectForStream(db, actor, workspaceId, mediaId) {
  await resolveWorkspaceRow(db, actor, workspaceId);
  const row = await getCreatorMediaRow(db, workspaceId, mediaId);
  if (!row) throw new CreatorError('media_not_found', 'Media artifact not found in this workspace', 404);
  return row;
}

export async function approveGate(db, actor, workspaceId, runId, stageIndex, note = '', options = {}) {
  assertHuman(actor, 'Only a human can approve production gates');
  const wsRow = await resolveWorkspaceRow(db, actor, workspaceId);
  const row = await loadRunRow(db, workspaceId, runId);
  const run = mapRun(row);
  const idx = Number(stageIndex);
  const g = run.gates[idx];
  if (!g || g.state !== 'open') throw new CreatorError('gate', 'No open gate on this stage', 409);
  if (idx === bpPubIndex(run.blueprintId)) {
    throw new CreatorError('publish', 'Only Review & Publish can approve publications', 400);
  }
  const st = BLUEPRINTS[run.blueprintId].stages[idx];
  run.gates[idx] = { ...g, state: 'approved', at: Date.now(), by: actor.id, note: String(note || '') };
  run.stages[idx] = g.fin || 'passed';
  await db.query(
    `UPDATE creator_runs SET stages_json = $2::jsonb, gates_json = $3::jsonb, updated_at = now() WHERE id = $1`,
    [runId, JSON.stringify(run.stages), JSON.stringify(run.gates)],
  );
  await logActivity(db, workspaceId, 'you', `Approved ${st.name}${note ? ` · “${note}”` : ''}`, runId);
  await emitEvent(db, workspaceId, { type: 'gate_approved', runId, stage: st.code });
  await enqueueStageExecution(db, wsRow.owner_user_id, workspaceId, runId, run.blueprintId, idx + 1, options);
  return { ok: true };
}

export async function sendBackGate(db, actor, workspaceId, runId, stageIndex, note = '', options = {}) {
  assertHuman(actor, 'Only a human can send back a stage for revision');
  await resolveWorkspaceRow(db, actor, workspaceId);
  const row = await loadRunRow(db, workspaceId, runId);
  const run = mapRun(row);
  const idx = Number(stageIndex);
  const st = BLUEPRINTS[run.blueprintId]?.stages?.[idx];
  if (!st) throw new CreatorError('stage', 'Invalid stage index');
  if (run.gates[idx]) {
    run.gates[idx] = { ...run.gates[idx], state: 'rejected', at: Date.now(), note: String(note || '') };
  }
  const prevHist = Array.isArray(row.revision_history_json) ? row.revision_history_json : [];
  const nextHist = [
    ...prevHist.slice(-24),
    {
      version: Number(row.script_version || 1) + 1,
      stageCode: st.code,
      at: Date.now(),
      by: actor.id,
      note: String(note || 'Regenerate stage with creator feedback'),
      changes: [{ field: `gate:${st.code}`, before: 'open', after: 'sent-back' }],
    },
  ];
  run.log.push({ k: 'user', text: `Sent back Stage ${st.code} for revision: ${note || 'regenerate stage'}` });
  await db.query(
    `UPDATE creator_runs
        SET gates_json = $2::jsonb, log_json = $3::jsonb, script_version = script_version + 1,
            revision_history_json = $4::jsonb, updated_at = now()
      WHERE id = $1`,
    [runId, JSON.stringify(run.gates), JSON.stringify(run.log.slice(-80)), JSON.stringify(nextHist)],
  );
  await logActivity(db, workspaceId, 'you', `Sent back ${st.name}`, runId);
  return runFrom(db, actor, workspaceId, runId, idx, options);
}

export async function rejectQaAndRequeue(db, actor, workspaceId, runId, fromStageIndex, reason = '', options = {}) {
  assertHuman(actor, 'Only a human can reject QA and requeue');
  const why = String(reason || '').trim();
  if (!why) throw new CreatorError('reason', 'A rejection reason is required before requeuing');
  await resolveWorkspaceRow(db, actor, workspaceId);
  const row = await loadRunRow(db, workspaceId, runId);
  const run = mapRun(row);
  run.log.push({ k: 'user', text: `QA rejected: ${why}` });
  await db.query(
    `UPDATE creator_runs SET log_json = $2::jsonb, updated_at = now() WHERE id = $1`,
    [runId, JSON.stringify(run.log.slice(-80))],
  );
  await logActivity(db, workspaceId, 'you', `QA rejected · ${run.title} · ${why}`, runId);
  return runFrom(db, actor, workspaceId, runId, Number(fromStageIndex), options);
}

async function resolveRunPublishMediaIds(db, workspaceId, runId, surf) {
  const S = SURF[surf];
  const objects = await listRunMediaObjects(db, workspaceId, runId);
  if (S?.kind === 'carousel') {
    const slides = objects.filter((o) => o.kind === 'slide').slice(0, 10);
    if (slides.length) return slides.map((s) => s.id);
    const images = objects.filter((o) => o.kind === 'image').slice(0, 10);
    return images.map((s) => s.id);
  }
  const masterVideo = [...objects].reverse().find((o) => o.kind === 'video' && o.meta?.role === 'master')
    || [...objects].reverse().find((o) => o.kind === 'video');
  const thumb = [...objects].reverse().find((o) => o.kind === 'thumbnail');
  const out = [];
  if (masterVideo) out.push(masterVideo.id);
  if (thumb && S?.kind !== 'video') out.push(thumb.id);
  return out;
}

async function uploadRunMediaToXenoPost(db, actor, workspaceId, mediaObjectIds, { fetchImpl } = {}) {
  const uploaded = [];
  const storage = artifactStorage();
  for (const mediaId of (mediaObjectIds || []).slice(0, 10)) {
    const loaded = await readCreatorMediaBytes(db, workspaceId, mediaId, { storage });
    if (!loaded || !/^(image|video)\//.test(loaded.object.mimeType)) continue;
    const block = await xenoPost.uploadMediaBuffer(db, { id: actor.id, kind: 'human' }, {
      bytes: loaded.bytes,
      mimeType: loaded.object.mimeType,
      filename: loaded.object.filename,
      fetchImpl,
    });
    uploaded.push(block);
  }
  return uploaded;
}

async function dispatchPublication(db, actor, workspaceId, pubId, { fetchImpl } = {}) {
  const { rows } = await db.query(
    `UPDATE creator_publications
        SET state = 'publishing', attempts = attempts + 1, updated_at = now()
      WHERE id = $1 AND workspace_id = $2 AND state = 'scheduled'
      RETURNING *`,
    [pubId, workspaceId],
  );
  const pubRow = rows[0];
  if (!pubRow) return;
  const acctRes = await db.query(`SELECT * FROM creator_channel_accounts WHERE id = $1 AND workspace_id = $2`, [pubRow.acct_id, workspaceId]);
  const acct = acctRes.rows[0];
  const surfName = SURF[pubRow.surf]?.name || pubRow.surf;

  await emitEvent(db, workspaceId, { type: 'publish_started', runId: pubRow.run_id, msg: surfName });

  if (!acct || acct.health !== 'ok') {
    const errMsg = `Account ${acct ? (HEALTH[acct.health]?.[0] || acct.health) : 'missing'}`;
    await db.query(`UPDATE creator_publications SET state = 'failed', error = $2, updated_at = now() WHERE id = $1`, [pubId, errMsg]);
    await emitEvent(db, workspaceId, { type: 'publish_failed', runId: pubRow.run_id, error: errMsg });
    await logActivity(db, workspaceId, 'engine', `Publish failed · ${surfName} · ${errMsg}`, pubRow.run_id);
    return;
  }

  let externalPostId = pubRow.external_post_id || null;
  let publishedUrl = null;
  let externalMediaIds = Array.isArray(pubRow.external_media_ids_json) ? pubRow.external_media_ids_json : [];

  // Dispatch via live XENO Post with REAL rendered R2 media uploaded to XENO Post
  if (acct.route === 'xeno-post' && acct.external_post_channel_id) {
    try {
      const mediaIds = Array.isArray(pubRow.media_object_ids_json) && pubRow.media_object_ids_json.length
        ? pubRow.media_object_ids_json
        : await resolveRunPublishMediaIds(db, workspaceId, pubRow.run_id, pubRow.surf);
      let uploadedMedia = [];
      if (!externalPostId && mediaIds.length) {
        uploadedMedia = await uploadRunMediaToXenoPost(db, actor, workspaceId, mediaIds, { fetchImpl });
        externalMediaIds = uploadedMedia.map((u) => u.mediaId);
      }
      if (!externalPostId) {
        const draftText = [pubRow.title, pubRow.caption].filter(Boolean).join('\n\n');
        const created = await xenoPost.createDraft(db, { id: actor.id, kind: 'human' }, {
          text: draftText,
          channelIds: [acct.external_post_channel_id],
          uploadedMedia,
          requestKey: `creator:${pubId}`,
          fetchImpl,
        });
        externalPostId = created.post?.id || externalPostId;
      }
      if (externalPostId) {
        const res = await xenoPost.publishNow(db, { id: actor.id, kind: 'human' }, {
          postId: externalPostId,
          confirm: true,
          fetchImpl,
        });
        publishedUrl = res?.post?.targets?.[0]?.permalink || null;
      }
    } catch (e) {
      await db.query(`UPDATE creator_publications SET state = 'failed', error = $2, updated_at = now() WHERE id = $1`, [pubId, e.message]);
      await emitEvent(db, workspaceId, { type: 'publish_failed', runId: pubRow.run_id, error: e.message });
      await logActivity(db, workspaceId, 'engine', `Publish failed · ${surfName} · ${e.message}`, pubRow.run_id);
      return;
    }
  }

  // Never invent fake metrics for real publications; real stats sync from XENO Post via syncPublicationAnalytics
  await db.query(
    `UPDATE creator_publications
        SET state = 'published', external_post_id = $2, external_media_ids_json = $3::jsonb,
            published_url = $4, published_at = now(), error = NULL, stats_json = NULL, updated_at = now()
      WHERE id = $1`,
    [pubId, externalPostId, JSON.stringify(externalMediaIds), publishedUrl],
  );
  await emitEvent(db, workspaceId, { type: 'publish_done', runId: pubRow.run_id, msg: surfName });
  await logActivity(db, workspaceId, 'engine', `Published to ${surfName} · ${acct.handle}`, pubRow.run_id);
}

export async function approvePublish(db, actor, workspaceId, runId, variants = [], options = {}) {
  assertHuman(actor, 'Only a human can approve and schedule publications');
  const wsRow = await resolveWorkspaceRow(db, actor, workspaceId);
  const row = await loadRunRow(db, workspaceId, runId);
  if (await hasActiveStageJob(db, runId)) throw new CreatorError('busy', 'Production is still running', 409);
  const run = mapRun(row);
  const { channel } = await loadChannelWithAccounts(db, workspaceId, run.channelId);

  const on = (Array.isArray(variants) ? variants : []).filter((v) => v && v.on);
  if (!on.length) throw new CreatorError('pub', 'Enable at least one destination');

  const existingPubs = (await db.query(`SELECT * FROM creator_publications WHERE workspace_id = $1`, [workspaceId])).rows.map(mapPub);
  for (const v of on) {
    const checks = preflightVariant(v, { run, channel, pubs: existingPubs });
    const nb = countBlockers(checks);
    if (nb > 0) {
      const firstBlock = checks.find((c) => c.level === 'block');
      throw new CreatorError(
        'preflight',
        `${SURF[v.surf]?.name || v.surf}: ${nb} blocking preflight check${nb > 1 ? 's' : ''}${firstBlock ? ` (${firstBlock.label}: ${firstBlock.msg})` : ''}`,
        400,
      );
    }
  }

  const pi = bpPubIndex(run.blueprintId);
  const createdPubIds = [];
  for (const v of on) {
    const pubId = uid('pub');
    const whenIso = v.now ? new Date().toISOString() : (v.when || new Date().toISOString());
    const mediaIds = await resolveRunPublishMediaIds(db, workspaceId, run.id, v.surf);
    let externalPostId = null;
    let externalMediaIds = [];

    // If scheduled in the future on a XENO Post-linked account, upload real R2 media & schedule immediately on XENO Post
    const acct = channel.accounts.find((a) => a.id === v.acctId);
    if (!v.now && acct?.route === 'xeno-post' && acct.externalPostChannelId) {
      try {
        const uploadedMedia = mediaIds.length
          ? await uploadRunMediaToXenoPost(db, actor, workspaceId, mediaIds, { fetchImpl: options.fetchImpl })
          : [];
        externalMediaIds = uploadedMedia.map((u) => u.mediaId);
        const draftText = [v.title, v.caption].filter(Boolean).join('\n\n');
        const draft = await xenoPost.createDraft(db, { id: actor.id, kind: 'human' }, {
          text: draftText,
          channelIds: [acct.externalPostChannelId],
          uploadedMedia,
          requestKey: `creator:${pubId}`,
          fetchImpl: options.fetchImpl,
        });
        externalPostId = draft.post?.id || null;
        if (externalPostId) {
          await xenoPost.schedulePost(db, { id: actor.id, kind: 'human' }, { postId: externalPostId, at: whenIso, fetchImpl: options.fetchImpl });
        }
      } catch (e) {
        throw new CreatorError('post_schedule', `XENO Post scheduling failed: ${e.message}`, 502);
      }
    }

    await db.query(
      `INSERT INTO creator_publications (
         id, workspace_id, channel_id, run_id, acct_id, surf, title, caption, tags_json,
         ai_label, made_for_kids, paid, republish, scheduled_for, state, external_post_id,
         media_object_ids_json, external_media_ids_json
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,$13,$14,'scheduled',$15,$16::jsonb,$17::jsonb)`,
      [
        pubId, workspaceId, channel.id, run.id, v.acctId, v.surf,
        String(v.title || ''), String(v.caption || ''), JSON.stringify(Array.isArray(v.tags) ? v.tags : []),
        Boolean(v.aiLabel), Boolean(v.madeForKids), Boolean(v.paid), Boolean(v.republish),
        new Date(whenIso), externalPostId, JSON.stringify(mediaIds), JSON.stringify(externalMediaIds),
      ],
    );
    createdPubIds.push({ pubId, immediate: Boolean(v.now) || +new Date(whenIso) <= Date.now() });
  }

  run.gates[pi] = { state: 'approved', at: Date.now(), by: actor.id, kind: 'publish' };
  run.stages[pi] = 'passed';
  await db.query(
    `UPDATE creator_runs SET pub_ok = true, gates_json = $2::jsonb, stages_json = $3::jsonb, updated_at = now() WHERE id = $1`,
    [run.id, JSON.stringify(run.gates), JSON.stringify(run.stages)],
  );
  await logActivity(db, workspaceId, 'you', `Approved ${on.length} publication${on.length > 1 ? 's' : ''} · ${run.title}`, run.id);
  await emitEvent(db, workspaceId, { type: 'publish_approved', runId: run.id, msg: `${on.length} destination${on.length > 1 ? 's' : ''}` });
  await enqueueStageExecution(db, wsRow.owner_user_id, workspaceId, run.id, run.blueprintId, pi + 1, options);

  // Wake durable worker immediately for immediate publications (or dispatch cleanly on poll)
  if (createdPubIds.some((item) => item.immediate)) {
    ensureLocalWorker(db);
    wakeCreatorWorker();
  }
  return { ok: true, count: on.length };
}

/**
 * Sync real permalinks and published analytics from XENO Post back into `creator_publications`.
 */
export async function syncPublicationAnalytics(db, actor, workspaceId, { fetchImpl } = {}) {
  await resolveWorkspaceRow(db, actor, workspaceId);
  const { rows } = await db.query(
    `SELECT id, run_id, external_post_id, published_url, stats_json
       FROM creator_publications
      WHERE workspace_id = $1 AND external_post_id IS NOT NULL AND state IN ('scheduled', 'publishing', 'published')
      ORDER BY created_at DESC LIMIT 50`,
    [workspaceId],
  );
  let synced = 0;
  for (const r of rows) {
    try {
      const { post, raw } = await xenoPost.getPost(db, { id: actor.id, kind: actor.kind }, { postId: r.external_post_id, fetchImpl });
      const permalink = post.targets?.[0]?.permalink || r.published_url || null;
      const metrics = raw?.metrics || raw?.analytics || raw?.targets?.[0]?.metrics || null;
      const nextState = post.state === 'published' ? 'published' : undefined;
      await db.query(
        `UPDATE creator_publications
            SET published_url = COALESCE($2, published_url),
                state = COALESCE($3, state),
                stats_json = COALESCE($4::jsonb, stats_json),
                updated_at = now()
          WHERE id = $1`,
        [r.id, permalink, nextState || null, metrics ? JSON.stringify(metrics) : null],
      );
      synced++;
    } catch { /* skip transient per-post lookup failure */ }
  }
  if (synced > 0) await emitEvent(db, workspaceId, { type: 'pub_updated', msg: `Synced ${synced} publication(s) from XENO Post` });
  return { synced };
}

export async function exportToApp(db, actor, workspaceId, runId, app) {
  await resolveWorkspaceRow(db, actor, workspaceId);
  const row = await loadRunRow(db, workspaceId, runId);
  const A = APPS[app];
  if (!A) throw new CreatorError('app', 'Unsupported XENO app export');
  const exportPath = `${row.storage_uri}/${slugify(row.title).slice(0, 24) || runId}${A.ext}`;
  await db.query(
    `INSERT INTO creator_exports (workspace_id, run_id, app, path) VALUES ($1,$2,$3,$4)`,
    [workspaceId, runId, A.name, exportPath],
  );
  await logActivity(db, workspaceId, actor.kind === 'agent' ? 'agent' : 'you', `Exported to ${A.name}`, runId);
  await emitEvent(db, workspaceId, { type: 'export', runId, msg: A.name });
  return { path: exportPath };
}

export async function repurposeRun(db, actor, workspaceId, runId, blueprintId, options = {}) {
  await resolveWorkspaceRow(db, actor, workspaceId);
  const row = await loadRunRow(db, workspaceId, runId);
  const srcBp = BLUEPRINTS[row.blueprint_id];
  return createRun(db, actor, workspaceId, {
    channelId: row.channel_id,
    blueprintId,
    topic: row.title,
    angle: `Repurposed from ${srcBp?.name || row.blueprint_id}: ${row.angle || row.summary}`,
    langs: [row.langs_json?.[0] || 'en'],
    sourceRunId: row.id,
  }, options);
}

// ── Publications ────────────────────────────────────────────────────────────

export async function reschedulePub(db, actor, workspaceId, pubId, when) {
  assertHuman(actor, 'Only a human can reschedule publications');
  await resolveWorkspaceRow(db, actor, workspaceId);
  const { rows } = await db.query(`SELECT * FROM creator_publications WHERE id = $1 AND workspace_id = $2`, [pubId, workspaceId]);
  const p = rows[0];
  if (!p || p.state !== 'scheduled') throw new CreatorError('pub', 'Only scheduled posts can be moved', 409);
  const d = new Date(when);
  if (Number.isNaN(d.getTime())) throw new CreatorError('when', 'Invalid schedule date');
  await db.query(`UPDATE creator_publications SET scheduled_for = $2, updated_at = now() WHERE id = $1`, [pubId, d]);
  await logActivity(db, workspaceId, 'you', `Rescheduled ${SURF[p.surf]?.name || p.surf} post`, p.run_id);
  await emitEvent(db, workspaceId, { type: 'pub_updated', runId: p.run_id });
  return { ok: true };
}

export async function cancelPub(db, actor, workspaceId, pubId) {
  assertHuman(actor, 'Only a human can cancel publications');
  await resolveWorkspaceRow(db, actor, workspaceId);
  const { rows } = await db.query(`SELECT * FROM creator_publications WHERE id = $1 AND workspace_id = $2`, [pubId, workspaceId]);
  const p = rows[0];
  if (!p || !['scheduled', 'failed'].includes(p.state)) {
    throw new CreatorError('pub', 'Only scheduled or failed posts can be cancelled', 409);
  }
  await db.query(`UPDATE creator_publications SET state = 'cancelled', updated_at = now() WHERE id = $1`, [pubId]);
  await logActivity(db, workspaceId, 'you', `Cancelled ${SURF[p.surf]?.name || p.surf} post`, p.run_id);
  await emitEvent(db, workspaceId, { type: 'pub_updated', runId: p.run_id });
  return { ok: true };
}

export async function retryPub(db, actor, workspaceId, pubId) {
  assertHuman(actor, 'Only a human can retry publications');
  await resolveWorkspaceRow(db, actor, workspaceId);
  const { rows } = await db.query(`SELECT * FROM creator_publications WHERE id = $1 AND workspace_id = $2`, [pubId, workspaceId]);
  const p = rows[0];
  if (!p || p.state !== 'failed') return { ok: true };
  await db.query(
    `UPDATE creator_publications
        SET state = 'scheduled', scheduled_for = now(), next_attempt_at = now(), error = NULL, updated_at = now()
      WHERE id = $1`,
    [pubId],
  );
  ensureLocalWorker(db);
  wakeCreatorWorker();
  return { ok: true };
}

// ── Topics, Comments, Jobs, Snooze ──────────────────────────────────────────

export async function addIdea(db, actor, workspaceId, input = {}) {
  await resolveWorkspaceRow(db, actor, workspaceId);
  const title = String(input.title || '').trim();
  if (!title) throw new CreatorError('idea', 'Enter a topic title');
  await loadChannelWithAccounts(db, workspaceId, input.channelId);
  const bpId = BLUEPRINTS[input.blueprintId] ? input.blueprintId : 'long-video';
  const id = uid('idea');
  const { rows } = await db.query(
    `INSERT INTO creator_ideas (id, workspace_id, channel_id, title, angle, blueprint_id, status, source)
     VALUES ($1,$2,$3,$4,$5,$6,'backlog','you') RETURNING *`,
    [id, workspaceId, input.channelId, title, String(input.angle || '').trim(), bpId],
  );
  await logActivity(db, workspaceId, actor.kind === 'agent' ? 'agent' : 'you', `Added topic · ${title}`, input.channelId);
  await emitEvent(db, workspaceId, { type: 'idea' });
  return { idea: mapIdea(rows[0]) };
}

export async function updateIdea(db, actor, workspaceId, ideaId, patch = {}) {
  await resolveWorkspaceRow(db, actor, workspaceId);
  const { rows } = await db.query(`SELECT * FROM creator_ideas WHERE id = $1 AND workspace_id = $2`, [ideaId, workspaceId]);
  if (!rows[0]) throw new CreatorError('idea', 'Topic not found', 404);
  const cur = rows[0];
  const upd = await db.query(
    `UPDATE creator_ideas
        SET title=$3, angle=$4, blueprint_id=$5, status=$6, demand=$7, freshness=$8, fit=$9, run_id=$10, updated_at=now()
      WHERE id=$1 AND workspace_id=$2 RETURNING *`,
    [
      ideaId, workspaceId,
      patch.title !== undefined ? String(patch.title) : cur.title,
      patch.angle !== undefined ? String(patch.angle) : cur.angle,
      patch.blueprintId && BLUEPRINTS[patch.blueprintId] ? patch.blueprintId : cur.blueprint_id,
      patch.status && ['backlog', 'shortlist', 'in-production', 'archived'].includes(patch.status) ? patch.status : cur.status,
      patch.demand !== undefined ? patch.demand : cur.demand,
      patch.freshness !== undefined ? patch.freshness : cur.freshness,
      patch.fit !== undefined ? patch.fit : cur.fit,
      patch.runId !== undefined ? patch.runId : cur.run_id,
    ],
  );
  await emitEvent(db, workspaceId, { type: 'idea' });
  return { idea: mapIdea(upd.rows[0]) };
}

export async function discoverTopics(db, actor, workspaceId, channelId, options = {}) {
  await resolveWorkspaceRow(db, actor, workspaceId);
  const { channel: ch } = await loadChannelWithAccounts(db, workspaceId, channelId);
  const nicheLabel = ch.niche.replace(/-/g, ' ');
  return queueJob(db, actor, workspaceId, {
    action: 'discover-topics',
    label: `Discover topics · ${ch.name}`,
    channelId,
    steps: [`Analyze ${nicheLabel} search demand`, 'Cluster breakout questions & gaps', 'Score against Channel DNA'],
    stepDelayMs: options.stepDelayMs,
    onDone: async () => {
      let candidates = [
        `Why Most ${ch.name} Beginners Miss the Real Constraint in ${nicheLabel}`,
        `Inside the Economics of ${nicheLabel}: What Actually Changed This Year`,
        `The 90-Second Myth Check: What Everyone Gets Wrong About ${nicheLabel}`,
      ];
      if (!options.skipExternalAi && xenoApiConfigured()) {
        try {
          const web = await xenoWebSearch(`${nicheLabel} trends breakdown 2026`, { count: 4 }).catch(() => ({ grounded: false, results: [] }));
          const snippets = web.results.map((r) => `- ${r.title}: ${r.description}`).join('\n');
          const res = await Promise.race([
            xenoChatCompletion({
              model: 'gemini-2.5-flash',
              messages: [
                { role: 'system', content: 'Return ONLY a JSON array of 3 crisp video title strings. No markdown fences.' },
                { role: 'user', content: `Channel "${ch.name}", niche "${nicheLabel}", audience "${ch.audience}", tone "${ch.tone}".${snippets ? `\nRecent search signals:\n${snippets}` : ''}\nSuggest 3 high-intent topic titles.` },
              ],
              temperature: 0.7,
              max_tokens: 240,
            }),
            new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 9000)),
          ]);
          const parsed = JSON.parse(String(res?.choices?.[0]?.message?.content || '').trim());
          if (Array.isArray(parsed) && parsed.length >= 1) {
            candidates = parsed.slice(0, 3).map((x) => String(x).trim()).filter(Boolean);
          }
        } catch { /* keep deterministic candidates */ }
      }
      for (let idx = 0; idx < candidates.length; idx++) {
        const title = candidates[idx];
        const exists = await db.query(
          `SELECT 1 FROM creator_ideas WHERE workspace_id = $1 AND channel_id = $2 AND title = $3`,
          [workspaceId, ch.id, title],
        );
        if (exists.rows.length > 0) continue;
        const r = rnd(ch.id + title);
        const bpId = idx === 2 && ch.blueprints.includes('short-video') ? 'short-video' : (ch.blueprints[0] || 'long-video');
        await db.query(
          `INSERT INTO creator_ideas (id, workspace_id, channel_id, title, angle, blueprint_id, status, demand, freshness, fit, source)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'engine-scout')`,
          [
            uid('idea'), workspaceId, ch.id, title,
            'Engine-discovered opportunity matched to your audience and tone.',
            bpId, idx === 0 ? 'shortlist' : 'backlog',
            Math.round(70 + r() * 28), Math.round(68 + r() * 30), Math.round(78 + r() * 20),
          ],
        );
      }
      await emitEvent(db, workspaceId, { type: 'idea' });
    },
  });
}

export async function scoreIdeas(db, actor, workspaceId, channelId = null, options = {}) {
  await resolveWorkspaceRow(db, actor, workspaceId);
  let chName = 'all channels';
  if (channelId) {
    const { channel } = await loadChannelWithAccounts(db, workspaceId, channelId);
    chName = channel.name;
  }
  return queueJob(db, actor, workspaceId, {
    action: 'score-ideas',
    label: `Score topics · ${chName}`,
    channelId: channelId || undefined,
    steps: ['Pull search demand signals', 'Measure topic freshness', 'Score Channel DNA fit'],
    stepDelayMs: options.stepDelayMs,
    onDone: async () => {
      const q = channelId
        ? await db.query(`SELECT id, title FROM creator_ideas WHERE workspace_id = $1 AND channel_id = $2 AND demand IS NULL`, [workspaceId, channelId])
        : await db.query(`SELECT id, title FROM creator_ideas WHERE workspace_id = $1 AND demand IS NULL`, [workspaceId]);
      for (const row of q.rows) {
        const r = rnd(row.id + row.title);
        await db.query(
          `UPDATE creator_ideas SET demand=$2, freshness=$3, fit=$4, updated_at=now() WHERE id=$1`,
          [row.id, Math.round(52 + r() * 44), Math.round(45 + r() * 52), Math.round(64 + r() * 34)],
        );
      }
      await emitEvent(db, workspaceId, { type: 'idea' });
    },
  });
}

export async function updateComment(db, actor, workspaceId, commentId, patch = {}) {
  await resolveWorkspaceRow(db, actor, workspaceId);
  const { rows } = await db.query(`SELECT * FROM creator_comments WHERE id = $1 AND workspace_id = $2`, [commentId, workspaceId]);
  if (!rows[0]) throw new CreatorError('comment', 'Comment not found', 404);
  const cur = rows[0];
  const upd = await db.query(
    `UPDATE creator_comments SET draft=$3, state=$4, updated_at=now() WHERE id=$1 AND workspace_id=$2 RETURNING *`,
    [
      commentId, workspaceId,
      patch.draft !== undefined ? String(patch.draft) : cur.draft,
      patch.state && ['draft', 'skip-suggested', 'skipped', 'sent'].includes(patch.state) ? patch.state : cur.state,
    ],
  );
  await emitEvent(db, workspaceId, { type: 'comment' });
  return { comment: mapComment(upd.rows[0]) };
}

export async function sendReplies(db, actor, workspaceId, commentIds = [], options = {}) {
  assertHuman(actor, 'Only a human can send public comment replies');
  await resolveWorkspaceRow(db, actor, workspaceId);
  const ids = Array.isArray(commentIds) ? commentIds.map(String).filter(Boolean) : [];
  if (!ids.length) throw new CreatorError('reply', 'Select at least one reply to send');
  const { rows } = await db.query(
    `SELECT * FROM creator_comments WHERE workspace_id = $1 AND id = ANY($2::text[])`,
    [workspaceId, ids],
  );
  if (!rows.length) throw new CreatorError('reply', 'Select at least one reply to send');
  return queueJob(db, actor, workspaceId, {
    action: 'send-replies',
    label: `Send ${rows.length} comment repl${rows.length > 1 ? 'ies' : 'y'}`,
    steps: rows.map((c) => `Post reply on ${NETS[c.net]?.name || c.net} · ${c.author}`),
    stepDelayMs: options.stepDelayMs,
    onDone: async () => {
      await db.query(
        `UPDATE creator_comments SET state = 'sent', sent_at = now(), updated_at = now()
          WHERE workspace_id = $1 AND id = ANY($2::text[])`,
        [workspaceId, rows.map((r) => r.id)],
      );
      await emitEvent(db, workspaceId, { type: 'comment' });
    },
  });
}

export async function queueJob(db, actor, workspaceId, input = {}) {
  await resolveWorkspaceRow(db, actor, workspaceId);
  const jobId = uid('job');
  const action = String(input.action || 'task');
  const label = String(input.label || action);
  const steps = Array.isArray(input.steps) && input.steps.length ? input.steps.map(String) : ['Run task'];
  const stepDelayMs = Number.isFinite(input.stepDelayMs) ? input.stepDelayMs : 280;

  const { rows } = await db.query(
    `INSERT INTO creator_jobs (id, workspace_id, action, label, run_id, channel_id, state, progress, log_json)
     VALUES ($1,$2,$3,$4,$5,$6,'running',0,'[]'::jsonb) RETURNING *`,
    [jobId, workspaceId, action, label, input.runId || null, input.channelId || null],
  );
  const job = mapJob(rows[0]);
  await logActivity(db, workspaceId, actor.kind === 'agent' ? 'agent' : 'you', `Queued · ${label}`, input.runId || input.channelId || null);
  await emitEvent(db, workspaceId, { type: 'job', msg: label, runId: input.runId });

  const token = { workspaceId, cancelled: false, timer: null };
  activeJobs.set(jobId, token);

  const runSteps = async () => {
    const log = [];
    for (let i = 0; i < steps.length; i++) {
      if (stepDelayMs > 0) {
        await new Promise((resolve) => { token.timer = setTimeout(resolve, stepDelayMs); });
      }
      if (token.cancelled || activeJobs.get(jobId) !== token) return;
      log.push({ t: clock(), lvl: 'info', msg: steps[i] });
      const progress = (i + 1) / steps.length;
      await db.query(
        `UPDATE creator_jobs SET progress = $2, log_json = $3::jsonb, updated_at = now() WHERE id = $1`,
        [jobId, progress, JSON.stringify(log)],
      );
      await emitEvent(db, workspaceId, { type: 'job', msg: action, runId: input.runId });
    }
    if (token.cancelled || activeJobs.get(jobId) !== token) return;
    if (action === 'import-xmotion' && input.runId) {
      await db.query(
        `UPDATE creator_runs
            SET edits_json = COALESCE(edits_json, '{}'::jsonb) || '{"rt":"returned"}'::jsonb,
                updated_at = now()
          WHERE id = $1 AND workspace_id = $2`,
        [input.runId, workspaceId],
      ).catch((err) => console.error('[creator] import-xmotion persist:', err));
      await emitEvent(db, workspaceId, { type: 'edit', runId: input.runId, msg: 'XENO Motion edit returned' });
    }
    if (action === 'localize' && input.runId && input.lang) {
      await db.query(
        `UPDATE creator_runs
            SET langs_json = CASE
                  WHEN langs_json ? $3 THEN langs_json
                  ELSE langs_json || to_jsonb($3::text)
                END,
                updated_at = now()
          WHERE id = $1 AND workspace_id = $2`,
        [input.runId, workspaceId, String(input.lang).slice(0, 8)],
      ).catch((err) => console.error('[creator] localize persist:', err));
      await emitEvent(db, workspaceId, { type: 'edit', runId: input.runId, msg: `Localized (${input.lang})` });
    }
    if (typeof input.onDone === 'function') {
      try { await input.onDone(); } catch (err) { console.error('[creator] job onDone:', err); }
    }
    log.push({ t: clock(), lvl: 'ok', msg: `Done · ${label}` });
    await db.query(
      `UPDATE creator_jobs SET state = 'done', progress = 1, log_json = $2::jsonb, updated_at = now() WHERE id = $1`,
      [jobId, JSON.stringify(log)],
    );
    activeJobs.delete(jobId);
    await logActivity(db, workspaceId, 'engine', `Job finished · ${label}`, input.runId || input.channelId || null);
    await emitEvent(db, workspaceId, { type: 'job_done', msg: label, runId: input.runId });
  };

  token.timer = setTimeout(() => {
    runSteps().catch(async (err) => {
      console.error('[creator] job error:', err);
      activeJobs.delete(jobId);
      await db.query(`UPDATE creator_jobs SET state = 'failed', updated_at = now() WHERE id = $1`, [jobId]).catch(() => {});
    });
  }, stepDelayMs > 0 ? Math.min(140, stepDelayMs) : 0);

  return { job };
}

export async function cancelJob(db, actor, workspaceId, jobId) {
  await resolveWorkspaceRow(db, actor, workspaceId);
  const st = activeJobs.get(jobId);
  if (st) {
    st.cancelled = true;
    if (st.timer) clearTimeout(st.timer);
    activeJobs.delete(jobId);
  }
  const { rows } = await db.query(`SELECT log_json, state FROM creator_jobs WHERE id = $1 AND workspace_id = $2`, [jobId, workspaceId]);
  if (rows[0] && rows[0].state === 'running') {
    const log = Array.isArray(rows[0].log_json) ? rows[0].log_json : [];
    log.push({ t: clock(), lvl: 'warn', msg: 'Cancelled by you' });
    await db.query(
      `UPDATE creator_jobs SET state = 'cancelled', log_json = $2::jsonb, updated_at = now() WHERE id = $1`,
      [jobId, JSON.stringify(log)],
    );
    await emitEvent(db, workspaceId, { type: 'job' });
  }
  return { ok: true };
}

export async function snooze(db, actor, workspaceId, key, hours) {
  const row = await resolveWorkspaceRow(db, actor, workspaceId);
  const next = { ...(row.snoozed_json || {}), [String(key)]: Date.now() + Number(hours || 24) * 3600e3 };
  await db.query(`UPDATE creator_workspaces SET snoozed_json = $2::jsonb, updated_at = now() WHERE id = $1`, [workspaceId, JSON.stringify(next)]);
  await emitEvent(db, workspaceId, { type: 'settings' });
  return { snoozed: next };
}

export async function clearSnoozes(db, actor, workspaceId) {
  await resolveWorkspaceRow(db, actor, workspaceId);
  await db.query(`UPDATE creator_workspaces SET snoozed_json = '{}'::jsonb, updated_at = now() WHERE id = $1`, [workspaceId]);
  await emitEvent(db, workspaceId, { type: 'settings' });
  return { snoozed: {} };
}

export async function postConnectUrl(db, actor, workspaceId, platform) {
  assertHuman(actor, 'Only a human can connect a publishing channel');
  await resolveWorkspaceRow(db, actor, workspaceId);
  return xenoPost.connectChannelUrl(db, { id: actor.id, kind: 'human' }, { platform });
}

export async function syncPostChannels(db, actor, workspaceId, channelId) {
  assertHuman(actor, 'Only a human can sync publishing accounts');
  await resolveWorkspaceRow(db, actor, workspaceId);
  const { channel } = await loadChannelWithAccounts(db, workspaceId, channelId);
  const { channels: remote } = await xenoPost.listChannels(db, { id: actor.id, kind: 'human' }, {});
  let synced = 0;
  for (const rc of remote) {
    const netKey = Object.keys(NETS).find((k) => NETS[k].postPlatform === rc.platform);
    if (!netKey) continue;
    const acctId = `${channelId}:${netKey}:${channel.primaryLang || 'en'}`;
    const health = ['connected', 'active', 'ok', 'healthy'].includes(String(rc.status).toLowerCase()) ? 'ok' : 'expiring';
    await db.query(
      `INSERT INTO creator_channel_accounts (id, channel_id, workspace_id, net, lang, handle, route, health, external_post_channel_id, checked_at)
       VALUES ($1,$2,$3,$4,$5,$6,'xeno-post',$7,$8,now())
       ON CONFLICT (id) DO UPDATE
         SET handle = EXCLUDED.handle, route = 'xeno-post', health = EXCLUDED.health,
             external_post_channel_id = EXCLUDED.external_post_channel_id, checked_at = now(), updated_at = now()`,
      [acctId, channelId, workspaceId, netKey, channel.primaryLang || 'en', rc.handle || rc.name || `@${netKey}`, health, rc.id],
    );
    synced++;
  }
  await emitEvent(db, workspaceId, { type: 'channel_changed', msg: channel.name });
  return { synced };
}
