/**
 * XENO Creator pipelines: a workspace's own production pipeline, run on the owner's machine and supervised here.
 *
 * Two callers, never mixed:
 *  - a person, through their signed-in session (start, continue, approve, send back, stop, change mode);
 *  - a runner on their machine, through a workspace-scoped key (claim a stage, report progress, report the result).
 * A runner can never approve, start a run or change a mode. The moves themselves are in creatorPipelineRules.js.
 */
import crypto from 'node:crypto';
import { artifactStorage } from './artifactStorage.js';
import { buildCreatorStorageKey, mapMediaObject, safeFilename } from './creatorMediaStore.js';
import { CreatorError, assertHuman, emitEvent, logActivity, resolveWorkspaceRow } from './creatorService.js';
import {
  MODES, PipelineRuleError, approveStage, finishStage, freshStages, isExternalKey, mergeReported,
  nextOpenStage, normalizeDefinition, normalizeOptions, sendBack, stageIndex, startFrom, statusFor,
} from './creatorPipelineRules.js';

export const RUNNER_ONLINE_MS = 60_000;      // a live runner is heard from at least every 20 s
const LOG_LINES = 200;
const PART_BYTES = 16 * 1024 * 1024;
const MAX_MEDIA_BYTES = 8 * 1024 ** 3;
const MEDIA_KINDS = new Set(['video', 'audio', 'image', 'thumbnail', 'captions', 'script', 'json']);
const MIME = /^(video\/mp4|audio\/(mpeg|wav|mp4)|image\/(png|jpeg|webp)|text\/(plain|markdown|vtt)|application\/(json|x-subrip))$/;

const uid = (prefix) => `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const iso = (v) => (v ? new Date(v).toISOString() : null);
const clip = (v, n) => (v == null ? null : String(v).slice(0, n));

/** Rule errors reach the route as the API's own error type. */
function ruled(fn) {
  try {
    return fn();
  } catch (e) {
    if (e instanceof PipelineRuleError) throw new CreatorError(e.code, e.message, e.statusCode);
    throw e;
  }
}

async function tx(db, fn) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

// ── shapes sent to the browser ──────────────────────────────────────────────
const mapPipeline = (r) => ({ id: r.id, slug: r.slug, name: r.name, version: r.version, channelId: r.channel_id, definition: r.definition_json, updatedAt: iso(r.updated_at) });

const mapRunner = (r) => ({
  id: r.id,
  name: r.name,
  keyHint: r.key_hint,
  info: r.info_json || {},
  lastSeenAt: iso(r.last_seen_at),
  online: !r.revoked_at && r.last_seen_at != null && Date.now() - new Date(r.last_seen_at).getTime() < RUNNER_ONLINE_MS,
  createdAt: iso(r.created_at),
});

const mapJob = (j, { log = false } = {}) => (j ? {
  id: j.id,
  stageId: j.stage_id,
  attempt: j.attempt,
  state: j.state,
  step: j.step_label,
  note: j.note,
  stopping: Boolean(j.cancel_requested_at) && j.state === 'running',
  heartbeatAt: iso(j.heartbeat_at),
  startedAt: iso(j.started_at),
  finishedAt: iso(j.finished_at),
  ...(log ? { log: j.log_json || [] } : {}),
} : null);

const mapRun = (r, job = null) => ({
  id: r.id,
  pipelineId: r.pipeline_id,
  externalKey: r.external_key,
  title: r.title,
  topic: r.topic,
  mode: r.mode,
  status: r.status,
  options: r.options_json || {},
  stages: r.stages_json,
  shots: r.shots_json || [],
  engineMix: r.engine_mix_json,
  result: r.result_json || {},
  job: mapJob(job),
  createdAt: iso(r.created_at),
  updatedAt: iso(r.updated_at),
});

// ── inside a transaction: one run, locked ───────────────────────────────────
async function lockRun(client, workspaceId, runId) {
  const { rows } = await client.query(`SELECT * FROM creator_pipeline_runs WHERE id = $1 AND workspace_id = $2 FOR UPDATE`, [runId, workspaceId]);
  if (!rows[0]) throw new CreatorError('run', 'Run not found', 404);
  const { rows: jobs } = await client.query(`SELECT * FROM creator_pipeline_jobs WHERE run_id = $1 AND state IN ('queued', 'running') FOR UPDATE`, [runId]);
  return { run: rows[0], job: jobs[0] || null };
}

async function remember(client, runId, kind, actor, { stageId = null, note = null } = {}) {
  await client.query(`INSERT INTO creator_pipeline_history (run_id, stage_id, kind, actor, note) VALUES ($1, $2, $3, $4, $5)`, [runId, stageId, kind, actor, clip(note, 1000)]);
}

/** Store the stages a rule returned and queue the stage it starts. */
async function apply(client, run, { stages, start }, { params = {} } = {}) {
  let job = null;
  if (start != null) {
    const stage = run.definition_json.stages[start];
    const { rows } = await client.query(
      `INSERT INTO creator_pipeline_jobs (id, workspace_id, run_id, stage_id, attempt, params_json) VALUES ($1, $2, $3, $4, $5, $6::jsonb) RETURNING *`,
      [uid('cpj'), run.workspace_id, run.id, stage.id, stages[start].attempt, JSON.stringify(params)],
    );
    job = rows[0];
  }
  const { rows } = await client.query(
    `UPDATE creator_pipeline_runs SET stages_json = $2::jsonb, status = $3, updated_at = now() WHERE id = $1 RETURNING *`,
    [run.id, JSON.stringify(stages), statusFor(stages, job)],
  );
  return { run: rows[0], job };
}

function tell(db, run, { stageId = null, msg = null, error = null } = {}) {
  return emitEvent(db, run.workspace_id, { type: 'pipeline', runId: run.id, stage: stageId, msg, error });
}

function idle(job) {
  if (job) throw new CreatorError('busy', 'A stage of this run is already queued or running', 409);
}

// ── a person, signed in ─────────────────────────────────────────────────────
export async function overview(db, actor, workspaceId) {
  await resolveWorkspaceRow(db, actor, workspaceId);
  const [pipelines, runners, runs, jobs] = await Promise.all([
    db.query(`SELECT * FROM creator_pipelines WHERE workspace_id = $1 ORDER BY created_at`, [workspaceId]),
    db.query(`SELECT * FROM creator_runners WHERE workspace_id = $1 AND revoked_at IS NULL ORDER BY created_at`, [workspaceId]),
    db.query(`SELECT * FROM creator_pipeline_runs WHERE workspace_id = $1 ORDER BY updated_at DESC LIMIT 200`, [workspaceId]),
    db.query(`SELECT * FROM creator_pipeline_jobs WHERE workspace_id = $1 AND state IN ('queued', 'running')`, [workspaceId]),
  ]);
  const active = new Map(jobs.rows.map((j) => [j.run_id, j]));
  return {
    pipelines: pipelines.rows.map(mapPipeline),
    runners: runners.rows.map(mapRunner),
    runs: runs.rows.map((r) => mapRun(r, active.get(r.id))),
  };
}

export async function getRun(db, actor, workspaceId, runId) {
  await resolveWorkspaceRow(db, actor, workspaceId);
  const { rows } = await db.query(`SELECT * FROM creator_pipeline_runs WHERE id = $1 AND workspace_id = $2`, [runId, workspaceId]);
  if (!rows[0]) throw new CreatorError('run', 'Run not found', 404);
  const [jobs, history, media] = await Promise.all([
    db.query(
      `SELECT DISTINCT ON (stage_id) * FROM creator_pipeline_jobs WHERE run_id = $1 ORDER BY stage_id, created_at DESC`, [runId]),
    db.query(`SELECT * FROM creator_pipeline_history WHERE run_id = $1 ORDER BY id DESC LIMIT 100`, [runId]),
    db.query(`SELECT * FROM creator_media_objects WHERE pipeline_run_id = $1 AND byte_size > 0 ORDER BY created_at`, [runId]),
  ]);
  const active = jobs.rows.find((j) => j.state === 'queued' || j.state === 'running');
  return {
    run: { ...mapRun(rows[0], active), definition: rows[0].definition_json },
    jobs: jobs.rows.map((j) => mapJob(j, { log: true })),
    history: history.rows.map((h) => ({ id: Number(h.id), stageId: h.stage_id, kind: h.kind, actor: h.actor, note: h.note, at: iso(h.created_at) })),
    media: media.rows.map((m) => ({ ...mapMediaObject(m), meta: m.meta_json || {}, stageId: m.stage_code })),
  };
}

function slugify(title) {
  return String(title).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40).replace(/_+$/, '') || 'episode';
}

export async function createRun(db, actor, workspaceId, pipelineId, input = {}) {
  assertHuman(actor, 'Only a person can start a pipeline run');
  await resolveWorkspaceRow(db, actor, workspaceId);
  const topic = String(input.topic || '').trim();
  if (topic.length < 5 || topic.length > 1000) throw new CreatorError('topic', 'Write the topic in 5 to 1,000 characters');
  if (!MODES.includes(input.mode)) throw new CreatorError('mode', 'Pick autonomous or stage by stage');
  const title = clip(String(input.title || '').trim() || topic, 200);
  const done = await tx(db, async (client) => {
    const { rows } = await client.query(`SELECT * FROM creator_pipelines WHERE id = $1 AND workspace_id = $2`, [pipelineId, workspaceId]);
    if (!rows[0]) throw new CreatorError('pipeline', 'Pipeline not found', 404);
    const def = rows[0].definition_json;
    const options = ruled(() => normalizeOptions(def, input.options));
    const key = `${slugify(input.title || topic)}_${crypto.randomBytes(3).toString('hex')}`;
    const { rows: made } = await client.query(
      `INSERT INTO creator_pipeline_runs (id, workspace_id, pipeline_id, external_key, title, topic, mode, options_json, definition_json, stages_json)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10::jsonb) RETURNING *`,
      [uid('cpr'), workspaceId, pipelineId, key, title, topic, input.mode, JSON.stringify(options), JSON.stringify(def), JSON.stringify(freshStages(def))],
    );
    await remember(client, made[0].id, 'started', 'you', { note: input.mode === 'auto' ? 'Autonomous' : 'Stage by stage' });
    return apply(client, made[0], ruled(() => startFrom(def, made[0].stages_json)));
  });
  await logActivity(db, workspaceId, 'you', `Started "${title}" on your pipeline`, done.run.id);
  await tell(db, done.run, { stageId: done.job?.stage_id });
  return { run: mapRun(done.run, done.job) };
}

/** Continue a paused, failed or imported run; with `stageId`, run again from that stage. */
export async function continueRun(db, actor, workspaceId, runId, { stageId = null } = {}) {
  assertHuman(actor, 'Only a person can continue a run');
  await resolveWorkspaceRow(db, actor, workspaceId);
  const done = await tx(db, async (client) => {
    const { run, job } = await lockRun(client, workspaceId, runId);
    idle(job);
    const move = ruled(() => startFrom(run.definition_json, run.stages_json, stageId));
    await remember(client, runId, stageId ? 'rerun' : 'continued', 'you', { stageId: stageId || run.definition_json.stages[move.start ?? nextOpenStage(move.stages)]?.id });
    return apply(client, run, move);
  });
  await tell(db, done.run, { stageId: done.job?.stage_id });
  return { run: mapRun(done.run, done.job) };
}

export async function setMode(db, actor, workspaceId, runId, mode) {
  assertHuman(actor, 'Only a person can change how a run continues');
  await resolveWorkspaceRow(db, actor, workspaceId);
  if (!MODES.includes(mode)) throw new CreatorError('mode', 'Pick autonomous or stage by stage');
  const out = await tx(db, async (client) => {
    const { run, job } = await lockRun(client, workspaceId, runId);
    if (run.mode === mode) return { run, job };
    const { rows } = await client.query(`UPDATE creator_pipeline_runs SET mode = $2, updated_at = now() WHERE id = $1 RETURNING *`, [runId, mode]);
    await remember(client, runId, 'mode', 'you', { note: mode === 'auto' ? 'Autonomous' : 'Stage by stage' });
    return { run: rows[0], job };
  });
  await tell(db, out.run);
  return { run: mapRun(out.run, out.job) };
}

export async function stopRun(db, actor, workspaceId, runId) {
  assertHuman(actor, 'Only a person can stop a run');
  await resolveWorkspaceRow(db, actor, workspaceId);
  const out = await tx(db, async (client) => {
    const { run, job } = await lockRun(client, workspaceId, runId);
    if (!job) throw new CreatorError('idle', 'Nothing is running', 409);
    await remember(client, runId, 'stopped', 'you', { stageId: job.stage_id });
    if (job.state === 'queued') {
      await client.query(`UPDATE creator_pipeline_jobs SET state = 'cancelled', finished_at = now() WHERE id = $1`, [job.id]);
      return apply(client, run, { stages: run.stages_json, start: null });
    }
    const { rows } = await client.query(`UPDATE creator_pipeline_jobs SET cancel_requested_at = COALESCE(cancel_requested_at, now()) WHERE id = $1 RETURNING *`, [job.id]);
    const { rows: runs } = await client.query(`UPDATE creator_pipeline_runs SET status = 'stopping', updated_at = now() WHERE id = $1 RETURNING *`, [runId]);
    return { run: runs[0], job: rows[0] };
  });
  await tell(db, out.run);
  return { run: mapRun(out.run, out.job) };
}

export async function approve(db, actor, workspaceId, runId, stageId, { note = '', url = '' } = {}) {
  assertHuman(actor, 'Only a person can approve a stage');
  await resolveWorkspaceRow(db, actor, workspaceId);
  const link = String(url || '').trim();
  if (link && !/^https:\/\/[^\s]{4,300}$/.test(link)) throw new CreatorError('url', 'Use a full https:// link');
  const done = await tx(db, async (client) => {
    const { run, job } = await lockRun(client, workspaceId, runId);
    idle(job);
    const def = run.definition_json;
    const move = ruled(() => approveStage(def, run.stages_json, stageId, { at: new Date().toISOString() }));
    const person = def.stages[stageIndex(def, stageId)].runs === 'person';
    await remember(client, runId, person ? 'done' : 'approved', 'you', { stageId, note: [note, link].filter(Boolean).join(' ') || null });
    if (link) await client.query(`UPDATE creator_pipeline_runs SET result_json = result_json || $2::jsonb WHERE id = $1`, [runId, JSON.stringify({ url: link })]);
    return apply(client, run, move);
  });
  await tell(db, done.run, { stageId: done.job?.stage_id });
  return { run: mapRun(done.run, done.job) };
}

export async function sendStageBack(db, actor, workspaceId, runId, stageId, { toStageId, note = '' } = {}) {
  assertHuman(actor, 'Only a person can send a stage back');
  await resolveWorkspaceRow(db, actor, workspaceId);
  const why = String(note || '').trim();
  if (why.length < 3) throw new CreatorError('note', 'Say what should change');
  const done = await tx(db, async (client) => {
    const { run, job } = await lockRun(client, workspaceId, runId);
    idle(job);
    const move = ruled(() => sendBack(run.definition_json, run.stages_json, stageId, toStageId || stageId));
    await remember(client, runId, 'sent_back', 'you', { stageId: toStageId || stageId, note: why });
    return apply(client, run, move, { params: { note: clip(why, 1000) } });
  });
  await tell(db, done.run, { stageId: done.job?.stage_id });
  return { run: mapRun(done.run, done.job) };
}

/** The machine died mid-stage: free the run so it can be started again. Refused while the runner is still heard from. */
export async function releaseJob(db, actor, workspaceId, runId) {
  assertHuman(actor, 'Only a person can release a stage');
  await resolveWorkspaceRow(db, actor, workspaceId);
  const out = await tx(db, async (client) => {
    const { run, job } = await lockRun(client, workspaceId, runId);
    if (!job || job.state !== 'running') throw new CreatorError('idle', 'No stage is running', 409);
    if (Date.now() - new Date(job.heartbeat_at || job.started_at).getTime() < RUNNER_ONLINE_MS * 2) {
      throw new CreatorError('alive', 'Your machine is still reporting on this stage. Use Stop instead', 409);
    }
    await client.query(`UPDATE creator_pipeline_jobs SET state = 'failed', lease_hash = NULL, note = 'Released: the machine stopped reporting', finished_at = now() WHERE id = $1`, [job.id]);
    await remember(client, runId, 'released', 'you', { stageId: job.stage_id });
    return apply(client, run, ruled(() => finishStage(run.definition_json, run.mode, run.stages_json, job.stage_id, 'failed', { note: 'Your machine stopped reporting during this stage', at: new Date().toISOString() })));
  });
  await tell(db, out.run);
  return { run: mapRun(out.run, out.job) };
}

// ── runner keys ─────────────────────────────────────────────────────────────
export async function createRunner(db, actor, workspaceId, { name } = {}) {
  assertHuman(actor, 'Only a person can connect a machine');
  await resolveWorkspaceRow(db, actor, workspaceId);
  const label = String(name || '').trim();
  if (label.length < 2 || label.length > 60) throw new CreatorError('name', 'Name this machine in 2 to 60 characters');
  const key = `xcr_${crypto.randomBytes(32).toString('base64url')}`;
  const { rows } = await db.query(
    `INSERT INTO creator_runners (id, workspace_id, name, key_hash, key_hint, created_by) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [uid('crn'), workspaceId, label, sha(key), key.slice(-4), actor.id],
  );
  await logActivity(db, workspaceId, 'you', `Connected the machine "${label}"`);
  return { runner: mapRunner(rows[0]), key };
}

export async function revokeRunner(db, actor, workspaceId, runnerId) {
  assertHuman(actor, 'Only a person can disconnect a machine');
  await resolveWorkspaceRow(db, actor, workspaceId);
  const { rowCount } = await db.query(`UPDATE creator_runners SET revoked_at = now() WHERE id = $1 AND workspace_id = $2 AND revoked_at IS NULL`, [runnerId, workspaceId]);
  if (!rowCount) throw new CreatorError('runner', 'Machine not found', 404);
  return {};
}

/** The runner behind a key, or null. Touches last_seen_at. */
export async function runnerForKey(db, key) {
  if (!/^xcr_[A-Za-z0-9_-]{43}$/.test(String(key || ''))) return null;
  const { rows } = await db.query(`UPDATE creator_runners SET last_seen_at = now() WHERE key_hash = $1 AND revoked_at IS NULL RETURNING *`, [sha(key)]);
  return rows[0] || null;
}

// ── a runner, with its key ──────────────────────────────────────────────────
export async function register(db, runner, { pipeline, channelId = null, info = {} } = {}) {
  const def = ruled(() => normalizeDefinition(pipeline));
  if (channelId) {
    const { rows } = await db.query(`SELECT 1 FROM creator_channels WHERE id = $1 AND workspace_id = $2`, [channelId, runner.workspace_id]);
    if (!rows[0]) throw new CreatorError('channel', 'Channel not found in this workspace', 404);
  }
  const { rows } = await db.query(
    `INSERT INTO creator_pipelines (id, workspace_id, channel_id, slug, name, version, definition_json)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
     ON CONFLICT (workspace_id, slug) DO UPDATE
       SET channel_id = EXCLUDED.channel_id, name = EXCLUDED.name, version = EXCLUDED.version, definition_json = EXCLUDED.definition_json, updated_at = now()
     RETURNING *`,
    [uid('cpl'), runner.workspace_id, channelId, def.slug, def.name, def.version, JSON.stringify(def)],
  );
  const safe = { host: clip(info.host, 60), version: clip(info.version, 40), gpu: clip(info.gpu, 60) };
  await db.query(`UPDATE creator_runners SET info_json = $2::jsonb WHERE id = $1`, [runner.id, JSON.stringify(safe)]);
  await emitEvent(db, runner.workspace_id, { type: 'pipeline', msg: 'registered' });
  return { pipelineId: rows[0].id, workspaceId: runner.workspace_id };
}

/** Create or refresh a run from what is on the machine. Never touches a run while one of its stages is active. */
export async function syncRun(db, runner, slug, externalKey, body = {}) {
  if (!isExternalKey(externalKey)) throw new CreatorError('key', 'The run key may hold only letters, digits, _ and -');
  const shots = ruled(() => {
    if (body.shots != null && (!Array.isArray(body.shots) || body.shots.length > 600)) throw new PipelineRuleError('shots', 'shots must be a list of at most 600');
    return (body.shots || []).map((s) => ({
      id: clip(s.id, 120), engine: clip(s.engine, 40), title: clip(s.title, 160), status: clip(s.status, 20),
      review: clip(s.review, 40), note: clip(s.note, 400), sha256: /^[0-9a-f]{64}$/.test(s.sha256 || '') ? s.sha256 : null,
    }));
  });
  const out = await tx(db, async (client) => {
    const { rows: pl } = await client.query(`SELECT * FROM creator_pipelines WHERE workspace_id = $1 AND slug = $2`, [runner.workspace_id, slug]);
    if (!pl[0]) throw new CreatorError('pipeline', 'Register the pipeline first', 404);
    const def = pl[0].definition_json;
    await client.query(
      `INSERT INTO creator_pipeline_runs (id, workspace_id, pipeline_id, external_key, title, topic, definition_json, stages_json, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, COALESCE($9::timestamptz, now())) ON CONFLICT (pipeline_id, external_key) DO NOTHING`,
      [uid('cpr'), runner.workspace_id, pl[0].id, externalKey, clip(body.title, 200) || externalKey, clip(body.topic, 1000) || '', JSON.stringify(def), JSON.stringify(freshStages(def)), body.createdAt || null],
    );
    const { rows } = await client.query(`SELECT id FROM creator_pipeline_runs WHERE pipeline_id = $1 AND external_key = $2`, [pl[0].id, externalKey]);
    const { run, job } = await lockRun(client, runner.workspace_id, rows[0].id);
    const stages = job ? run.stages_json : ruled(() => mergeReported(run.definition_json, run.stages_json, body.stages || []));
    const url = /^https:\/\/[^\s]{4,300}$/.test(String(body.url || '')) ? { url: body.url } : {};
    const { rows: saved } = await client.query(
      `UPDATE creator_pipeline_runs
          SET title = COALESCE($2, title), topic = COALESCE($3, topic), stages_json = $4::jsonb, status = $5, shots_json = $6::jsonb,
              engine_mix_json = $7::jsonb, result_json = result_json || $8::jsonb, updated_at = COALESCE($9::timestamptz, now())
        WHERE id = $1 RETURNING *`,
      [run.id, clip(body.title, 200), clip(body.topic, 1000), JSON.stringify(stages), job ? run.status : statusFor(stages, null),
        JSON.stringify(body.shots ? shots : run.shots_json), body.engineMix ? JSON.stringify(body.engineMix) : (run.engine_mix_json ? JSON.stringify(run.engine_mix_json) : null),
        JSON.stringify(url), body.updatedAt || null],
    );
    return saved[0];
  });
  await tell(db, out);
  return { runId: out.id, status: out.status };
}

/** Claim the oldest queued stage of this workspace. One stage at a time per machine. */
export async function claim(db, runner, { waitMs = 0, signal = null } = {}) {
  const until = Date.now() + Math.min(Math.max(Number(waitMs) || 0, 0), 25_000);
  for (;;) {
    const got = await tx(db, async (client) => {
      const { rows: mine } = await client.query(`SELECT id FROM creator_pipeline_jobs WHERE runner_id = $1 AND state = 'running'`, [runner.id]);
      if (mine[0]) throw new CreatorError('busy', `This machine already holds ${mine[0].id}`, 409);
      // Run first, then job: the order every other writer locks in, so a Stop pressed at this moment cannot deadlock.
      const { rows } = await client.query(
        `SELECT r.id AS run_id FROM creator_pipeline_runs r
           JOIN creator_pipeline_jobs j ON j.run_id = r.id AND j.state = 'queued'
          WHERE j.workspace_id = $1 ORDER BY j.created_at LIMIT 1 FOR UPDATE OF r SKIP LOCKED`, [runner.workspace_id]);
      if (!rows[0]) return null;
      const lease = crypto.randomBytes(24).toString('base64url');
      const { rows: jobs } = await client.query(
        `UPDATE creator_pipeline_jobs SET state = 'running', runner_id = $2, lease_hash = $3, started_at = now(), heartbeat_at = now()
          WHERE run_id = $1 AND state = 'queued' RETURNING *`,
        [rows[0].run_id, runner.id, sha(lease)]);
      const job = jobs[0];
      if (!job) return null;
      const { rows: runs } = await client.query(`SELECT * FROM creator_pipeline_runs WHERE id = $1`, [job.run_id]);
      const stages = runs[0].stages_json.map((s) => (s.id === job.stage_id ? { ...s, status: 'running', startedAt: new Date().toISOString() } : s));
      const { rows: saved } = await client.query(`UPDATE creator_pipeline_runs SET stages_json = $2::jsonb, status = 'running', updated_at = now() WHERE id = $1 RETURNING *`, [job.run_id, JSON.stringify(stages)]);
      return { job, lease, run: saved[0] };
    });
    if (got) {
      await tell(db, got.run, { stageId: got.job.stage_id });
      return { job: { id: got.job.id, lease: got.lease, stageId: got.job.stage_id, attempt: got.job.attempt, params: got.job.params_json,
        run: { id: got.run.id, externalKey: got.run.external_key, title: got.run.title, topic: got.run.topic, options: got.run.options_json } } };
    }
    if (Date.now() >= until || signal?.aborted) return { job: null };
    await new Promise((r) => setTimeout(r, 1000));
  }
}

async function leased(client, runner, jobId, lease) {
  const { rows } = await client.query(`SELECT * FROM creator_pipeline_jobs WHERE id = $1 AND workspace_id = $2 AND runner_id = $3 FOR UPDATE`, [jobId, runner.workspace_id, runner.id]);
  if (!rows[0]) throw new CreatorError('job', 'Job not found', 404);
  if (!rows[0].lease_hash || rows[0].lease_hash !== sha(lease || '')) throw new CreatorError('lease', 'This stage was released or given to another claim', 409);
  return rows[0];
}

export async function heartbeat(db, runner, jobId, { lease, step = '', lines = [] } = {}) {
  const out = await tx(db, async (client) => {
    const job = await leased(client, runner, jobId, lease);
    if (job.state !== 'running') throw new CreatorError('lease', 'This stage is already finished', 409);
    const fresh = (Array.isArray(lines) ? lines : []).slice(-LOG_LINES).map((l) => String(l).slice(0, 400));
    const log = [...(job.log_json || []), ...fresh].slice(-LOG_LINES);
    const changed = fresh.length > 0 || String(step) !== job.step_label;
    await client.query(`UPDATE creator_pipeline_jobs SET heartbeat_at = now(), step_label = $2, log_json = $3::jsonb WHERE id = $1`, [jobId, clip(step, 200) || '', JSON.stringify(log)]);
    return { stop: Boolean(job.cancel_requested_at), changed, runId: job.run_id, stageId: job.stage_id };
  });
  if (out.changed) await emitEvent(db, runner.workspace_id, { type: 'pipeline_progress', runId: out.runId, stage: out.stageId, msg: clip(step, 200) });
  return { stop: out.stop };
}

export async function complete(db, runner, jobId, { lease, outcome, note = null, lines = [] } = {}) {
  if (!['passed', 'warn', 'failed', 'cancelled'].includes(outcome)) throw new CreatorError('outcome', 'outcome must be passed, warn, failed or cancelled');
  const out = await tx(db, async (client) => {
    const { rows: ref } = await client.query(`SELECT run_id FROM creator_pipeline_jobs WHERE id = $1 AND workspace_id = $2`, [jobId, runner.workspace_id]);
    if (!ref[0]) throw new CreatorError('job', 'Job not found', 404);
    const { run } = await lockRun(client, runner.workspace_id, ref[0].run_id);      // run first, as every other writer does
    const job = await leased(client, runner, jobId, lease);
    if (job.state !== 'running') return { run, job: null, repeat: true };           // the same result sent twice
    const log = [...(job.log_json || []), ...(Array.isArray(lines) ? lines : []).map((l) => String(l).slice(0, 400))].slice(-LOG_LINES);
    await client.query(`UPDATE creator_pipeline_jobs SET state = $2, note = $3, log_json = $4::jsonb, heartbeat_at = now(), finished_at = now() WHERE id = $1`,
      [jobId, { passed: 'succeeded', warn: 'succeeded', failed: 'failed', cancelled: 'cancelled' }[outcome], clip(note, 1000), JSON.stringify(log)]);
    await remember(client, run.id, outcome, 'pipeline', { stageId: job.stage_id, note });
    let move = ruled(() => finishStage(run.definition_json, run.mode, run.stages_json, job.stage_id, outcome, { note: clip(note, 500), at: new Date().toISOString() }));
    // A stop pressed while the stage was finishing still stops the run: nothing new starts.
    if (job.cancel_requested_at && move.start != null) {
      const k = move.start;
      move = { start: null, stages: move.stages.map((s, i) => (i === k ? { ...s, attempt: s.attempt - 1 } : s)) };
    }
    return { ...(await apply(client, run, move)), stageId: job.stage_id };
  });
  if (!out.repeat) await tell(db, out.run, { stageId: out.stageId, msg: outcome, error: outcome === 'failed' ? clip(note, 300) : null });
  return { status: out.run.status };
}

// ── media, in parts, straight into storage ──────────────────────────────────
export async function beginMedia(db, runner, { runId, stageId, kind, filename, mimeType, bytes, sha256, meta = {} } = {}, { storage = artifactStorage() } = {}) {
  const size = Number(bytes);
  if (!MEDIA_KINDS.has(kind)) throw new CreatorError('kind', 'Unknown media kind');
  if (!MIME.test(String(mimeType || ''))) throw new CreatorError('mime', 'This file type is not accepted');
  if (!/^[0-9a-f]{64}$/.test(String(sha256 || ''))) throw new CreatorError('sha256', 'sha256 is required');
  if (!Number.isInteger(size) || size < 1 || size > MAX_MEDIA_BYTES) throw new CreatorError('size', 'The file is empty or over 8 GB');
  const { rows: run } = await db.query(`SELECT * FROM creator_pipeline_runs WHERE id = $1 AND workspace_id = $2`, [runId, runner.workspace_id]);
  if (!run[0]) throw new CreatorError('run', 'Run not found', 404);
  ruled(() => stageIndex(run[0].definition_json, stageId));
  const { rows: same } = await db.query(`SELECT * FROM creator_media_objects WHERE pipeline_run_id = $1 AND sha256 = $2 AND byte_size > 0 LIMIT 1`, [runId, sha256]);
  if (same[0]) return { mediaId: same[0].id, stored: true };
  const id = uid('cmo');
  const name = safeFilename(filename);
  const storageKey = buildCreatorStorageKey({ workspaceId: runner.workspace_id, scopeId: runId, stageCode: stageId, objectId: id, filename: name });
  const uploadId = await storage.createMultipart(storageKey, mimeType);
  const keep = { title: clip(meta.title, 160), role: clip(meta.role, 40), shotId: clip(meta.shotId, 120) };
  await db.query(
    `INSERT INTO creator_media_objects (id, workspace_id, pipeline_run_id, stage_code, kind, filename, mime_type, storage_key, byte_size, sha256, meta_json)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0, $9, $10::jsonb)`,
    [id, runner.workspace_id, runId, stageId, kind, name, mimeType, storageKey, sha256, JSON.stringify({ ...keep, upload: { id: uploadId, bytes: size } })],
  );
  return { mediaId: id, stored: false, partBytes: PART_BYTES, parts: Math.ceil(size / PART_BYTES) };
}

async function pendingMedia(db, runner, mediaId) {
  const { rows } = await db.query(`SELECT * FROM creator_media_objects WHERE id = $1 AND workspace_id = $2 AND pipeline_run_id IS NOT NULL`, [mediaId, runner.workspace_id]);
  if (!rows[0]?.meta_json?.upload) throw new CreatorError('media', 'No upload in progress for this file', 404);
  return rows[0];
}

export async function putMediaPart(db, runner, mediaId, partNumber, body, { storage = artifactStorage() } = {}) {
  const row = await pendingMedia(db, runner, mediaId);
  const { id, bytes } = row.meta_json.upload;
  const total = Math.ceil(bytes / PART_BYTES);
  const n = Number(partNumber);
  if (!Number.isInteger(n) || n < 1 || n > total) throw new CreatorError('part', 'Part number out of range');
  const want = n === total ? bytes - PART_BYTES * (total - 1) : PART_BYTES;
  if (!Buffer.isBuffer(body) || body.length !== want) throw new CreatorError('part', `Part ${n} must be ${want} bytes`);
  await storage.uploadPart(row.storage_key, id, n, body);
  return {};
}

export async function finishMedia(db, runner, mediaId, { storage = artifactStorage() } = {}) {
  const row = await pendingMedia(db, runner, mediaId);
  const { id, bytes } = row.meta_json.upload;
  const total = Math.ceil(bytes / PART_BYTES);
  const parts = (await storage.listParts(row.storage_key, id)) || [];
  if (parts.length !== total) throw new CreatorError('part', `${parts.length} of ${total} parts arrived`, 409);
  await storage.completeMultipart(row.storage_key, id, parts.map(({ partNumber, etag }) => ({ partNumber, etag })));
  const { upload, ...meta } = row.meta_json;
  await db.query(`UPDATE creator_media_objects SET byte_size = $2, meta_json = $3::jsonb WHERE id = $1`, [mediaId, bytes, JSON.stringify(meta)]);
  await emitEvent(db, runner.workspace_id, { type: 'pipeline', runId: row.pipeline_run_id, stage: row.stage_code, msg: 'media' });
  return { mediaId };
}
