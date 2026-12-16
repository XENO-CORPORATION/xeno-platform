/**
 * XENO Creator pipelines on a real Postgres, over real HTTP: the person's routes and the machine's routes.
 *
 * Proves: the two modes; approvals and send-back in both; a stage only a person does; failure never retries by itself;
 * stop (queued, running, and pressed while the stage finishes); a dead machine; leases; key hashing and revocation;
 * isolation between accounts; agents refused; reports from the machine cannot approve; uploads in parts; no credit and
 * no cloud job is ever touched.
 *
 *   DATABASE_URL=postgres://postgres@127.0.0.1:15467/postgres node src/server/tests/creator-pipelines.test.mjs
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import pg from 'pg';
import { runMigrations } from '../services/migrationService.js';
import { runAllMigrations } from '../services/migrationRunner.js';
import { migrateAccountV2 } from '../database/migrate-account-v2.js';
import * as C from '../services/creatorService.js';
import * as P from '../services/creatorPipelineService.js';
import { personRoutes, runnerRouter } from '../routes/creatorPipelineRoutes.js';

process.env.CREATOR_DISABLE_EMBEDDED_WORKER = 'true';
const BASE_URL = process.env.DATABASE_URL || 'postgres://postgres:postgres@127.0.0.1:15467/postgres';
const dbName = `creator_pipe_${crypto.randomBytes(4).toString('hex')}`;
const url = (name) => { const u = new URL(BASE_URL); u.pathname = `/${name}`; return u.toString(); };
const admin = new pg.Pool({ connectionString: url('postgres') });
const store = await fs.mkdtemp(path.join(os.tmpdir(), 'creator-pipe-'));
let pool;
let server;
let passed = 0;
const ok = (name) => { passed += 1; console.log(`  ok ${passed} ${name}`); };

const DEF = {
  slug: 'test-pipe', name: 'Test pipeline', version: '1',
  stages: [
    { id: 'research', name: 'Research' },
    { id: 'script', name: 'Script', typicalMinutes: 10 },
    { id: 'render', name: 'Render', approval: true, approvalAsk: 'Watch it' },
    { id: 'publish', name: 'Publish', runs: 'person' },
    { id: 'shorts', name: 'Shorts' },
  ],
  engines: [{ id: 'tabletop', name: 'Tabletop' }],
  options: [{ id: 'minutes', label: 'Length', type: 'number', min: 5, max: 30, default: 10 }],
};

async function user(name) {
  const { rows } = await pool.query(
    `INSERT INTO users (username, email, password_hash, display_name, email_verified, is_active, status, role, plan, credits, workspace_activated_at)
     VALUES ($1, $2, 'x', $1, true, true, 'active', 'user', 'studio', 0, now()) RETURNING id`, [name, `${name}@example.test`]);
  const actor = { id: rows[0].id, username: name, kind: 'human' };
  return { actor, wid: (await C.bootstrap(pool, actor)).activeWorkspaceId };
}

try {
  await admin.query(`CREATE DATABASE ${dbName}`);
  pool = new pg.Pool({ connectionString: url(dbName) });
  await runMigrations(pool);
  await runAllMigrations(pool);
  await migrateAccountV2(pool);
  const ann = await user('ann');
  const ben = await user('ben');

  // the real routers; only the signed-in person is stood in for (header x-test-user), as the session middleware does
  const app = express();
  app.use(express.json());
  app.use(express.raw({ limit: '100mb' }));
  app.use((req, _res, next) => { req.db = pool; next(); });
  const run = (fn) => async (req, res) => {
    try { res.json({ success: true, ...(await fn(req)) }); } catch (e) {
      if (!e.statusCode && !e.status) console.error(e);
      res.status(e.statusCode || e.status || 500).json({ success: false, code: e.code, error: e.message });
    }
  };
  app.use('/runner', runnerRouter(run));
  const people = express.Router();
  people.use((req, _res, next) => {
    const t = req.headers['x-test-user'];
    req.actor = t === 'ben' ? ben.actor : t === 'agent' ? { ...ann.actor, kind: 'agent' } : ann.actor;
    next();
  });
  personRoutes(people, run, async (req) => String(req.actor.id) === String(ann.actor.id));
  app.use(people);
  server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, p, body, headers = {}) => {
    const raw = Buffer.isBuffer(body);
    const res = await fetch(base + p, { method, headers: { 'content-type': raw ? 'application/octet-stream' : 'application/json', ...headers }, body: body == null ? undefined : raw ? body : JSON.stringify(body) });
    return { status: res.status, ...(await res.json()) };
  };
  const me = (method, p, body, as = 'ann') => call(method, `/w/${ann.wid}${p}`, body, { 'x-test-user': as });
  let key;
  const pc = (method, p, body, k = key) => call(method, `/runner${p}`, body, { authorization: `Bearer ${k}` });
  const refused = (r, status, code) => assert.deepEqual([r.status, r.code], [status, code], JSON.stringify(r));

  // ── connecting a machine ──
  let r = await me('GET', '/pipelines');
  assert.deepEqual([r.pipelines, r.runners, r.runs, r.canConnect], [[], [], [], true]);
  refused(await me('POST', '/runners', { name: 'PC' }, 'agent'), 403, 'human_only');
  refused(await call('POST', `/w/${ben.wid}/runners`, { name: 'PC' }, { 'x-test-user': 'ben' }), 403, 'not_available');
  r = await me('POST', '/runners', { name: 'Workstation' });
  key = r.key;
  assert.match(key, /^xcr_/);
  const { rows: stored } = await pool.query('SELECT * FROM creator_runners');
  assert.ok(!JSON.stringify(stored).includes(key), 'the key itself is never stored');
  refused(await pc('POST', '/claim', {}, 'xcr_' + 'a'.repeat(43)), 401, 'runner_key');
  ok('a machine key is shown once, stored hashed, and only a permitted person can make one');

  // ── registering ──
  refused(await pc('PUT', '/pipeline', { pipeline: { ...DEF, stages: [DEF.stages[0], DEF.stages[0]] } }), 400, 'invalid_definition');
  refused(await pc('PUT', '/pipeline', { pipeline: DEF, channelId: 'ch_other' }), 404, 'channel');
  const pid = (await pc('PUT', '/pipeline', { pipeline: DEF, info: { host: 'PC' } })).pipelineId;
  assert.equal((await pc('PUT', '/pipeline', { pipeline: { ...DEF, version: '2' } })).pipelineId, pid);
  r = await me('GET', '/pipelines');
  assert.deepEqual([r.pipelines.length, r.pipelines[0].version, r.runners[0].online], [1, '2', true]);
  ok('a pipeline is validated, registered once and updated in place');

  const start = async (mode, extra = {}) => (await me('POST', `/pipelines/${pid}/runs`, { topic: 'Why lattices matter', mode, ...extra })).run;
  const claim = async () => (await pc('POST', '/claim', {})).job;
  const finish = (job, outcome, note) => pc('POST', `/jobs/${job.id}/complete`, { lease: job.lease, outcome, note });
  const see = async (id) => (await me('GET', `/pipeline-runs/${id}`)).run;
  const states = (x) => x.stages.map((s) => s.status).join(' ');

  // ── stage by stage ──
  refused(await me('POST', `/pipelines/${pid}/runs`, { topic: 'Why lattices matter', mode: 'fast' }), 400, 'mode');
  refused(await me('POST', `/pipelines/${pid}/runs`, { topic: 'Why lattices matter', mode: 'step', options: { minutes: 90 } }), 400, 'option');
  refused(await me('POST', `/pipelines/${pid}/runs`, { topic: 'Why lattices matter', mode: 'step', options: { rm: 1 } }), 400, 'option');
  let a = await start('step');
  assert.deepEqual([a.status, a.options.minutes], ['queued', 10]);
  let job = await claim();
  assert.deepEqual([job.stageId, job.run.externalKey, job.run.options.minutes], ['research', a.externalKey, 10]);
  refused(await pc('POST', '/claim', {}), 409, 'busy');
  refused(await me('POST', `/pipeline-runs/${a.id}/continue`, {}), 409, 'busy');
  assert.equal((await finish(job, 'passed')).status, 'paused');
  assert.equal(await claim(), null);
  assert.equal(states(await see(a.id)), 'passed queued queued queued queued');
  ok('stage by stage: nothing starts until a person continues');

  await me('POST', `/pipeline-runs/${a.id}/continue`, {});
  job = await claim();
  assert.equal(job.stageId, 'script');
  await finish(job, 'failed', 'No sources');
  a = await see(a.id);
  assert.deepEqual([a.status, a.stages[1].note, await claim()], ['failed', 'No sources', null]);
  ok('a failed stage stops the run and is never retried by itself');

  // ── autonomous, with the approval and the person's own stage ──
  await me('POST', `/pipeline-runs/${a.id}/mode`, { mode: 'auto' });
  assert.equal(await claim(), null, 'changing the mode alone starts nothing');
  await me('POST', `/pipeline-runs/${a.id}/continue`, {});
  job = await claim();
  assert.equal(job.attempt, 2);
  await finish(job, 'warn', 'Two claims are weak');
  job = await claim();
  assert.equal(job.stageId, 'render', 'the next stage started by itself');
  assert.equal((await finish(job, 'passed')).status, 'waiting');
  assert.equal(await claim(), null);
  refused(await me('POST', `/pipeline-runs/${a.id}/stages/render/approve`, {}, 'agent'), 403, 'human_only');
  refused(await me('POST', `/pipeline-runs/${a.id}/stages/script/approve`, {}), 409, 'not_waiting');
  refused(await me('POST', `/pipeline-runs/${a.id}/continue`, {}), 400, 'waiting');
  ok('autonomous: stages follow each other and stop at the approval, which only a person can give');

  refused(await me('POST', `/pipeline-runs/${a.id}/stages/render/send-back`, { toStageId: 'script', note: '' }), 400, 'note');
  refused(await me('POST', `/pipeline-runs/${a.id}/stages/render/send-back`, { toStageId: 'shorts', note: 'redo' }), 400, 'order');
  await me('POST', `/pipeline-runs/${a.id}/stages/render/send-back`, { toStageId: 'script', note: 'The opening is slow' });
  job = await claim();
  assert.deepEqual([job.stageId, job.params.note], ['script', 'The opening is slow']);
  await finish(job, 'passed');
  await finish(await claim(), 'passed');
  ok('send back reruns from the chosen stage and carries the note');

  await me('POST', `/pipeline-runs/${a.id}/stages/render/approve`, {});
  a = await see(a.id);
  assert.deepEqual([a.status, states(a)], ['waiting', 'passed passed passed waiting queued']);
  assert.equal(await claim(), null, 'publishing is never handed to the machine');
  refused(await me('POST', `/pipeline-runs/${a.id}/stages/publish/approve`, { url: 'javascript:alert(1)' }), 400, 'url');
  await me('POST', `/pipeline-runs/${a.id}/stages/publish/approve`, { url: 'https://youtu.be/abc' });
  await finish(await claim(), 'passed');
  a = await see(a.id);
  assert.deepEqual([a.status, a.result.url], ['done', 'https://youtu.be/abc']);
  refused(await me('POST', `/pipeline-runs/${a.id}/continue`, {}), 400, 'finished');
  ok('the person does the publish stage, then the run finishes');

  // ── stop ──
  let b = await start('auto');
  await me('POST', `/pipeline-runs/${b.id}/stop`);
  assert.deepEqual([(await see(b.id)).status, await claim()], ['ready', null]);
  await me('POST', `/pipeline-runs/${b.id}/continue`, {});
  job = await claim();
  let beat = await pc('POST', `/jobs/${job.id}/heartbeat`, { lease: job.lease, step: 'Reading sources', lines: ['one', 'two'] });
  assert.equal(beat.stop, false);
  assert.equal((await me('POST', `/pipeline-runs/${b.id}/stop`)).run.status, 'stopping');
  beat = await pc('POST', `/jobs/${job.id}/heartbeat`, { lease: job.lease });
  assert.equal(beat.stop, true);
  assert.equal((await finish(job, 'passed')).status, 'paused');
  assert.equal(await claim(), null, 'a stop pressed while the stage finished still stops the run');
  const full = await me('GET', `/pipeline-runs/${b.id}`);
  assert.deepEqual(full.jobs.find((j) => j.stageId === 'research').log, ['one', 'two']);
  assert.ok(full.history.some((h) => h.kind === 'stopped' && h.actor === 'you'));
  ok('stop works while queued, while running and while finishing; the log and history are kept');

  // ── a dead machine, and leases ──
  await me('POST', `/pipeline-runs/${b.id}/continue`, {});
  job = await claim();
  refused(await me('POST', `/pipeline-runs/${b.id}/release`), 409, 'alive');
  refused(await pc('POST', `/jobs/${job.id}/complete`, { lease: 'wrong', outcome: 'passed' }), 409, 'lease');
  await pool.query(`UPDATE creator_pipeline_jobs SET heartbeat_at = now() - interval '10 minutes' WHERE id = $1`, [job.id]);
  assert.equal((await me('POST', `/pipeline-runs/${b.id}/release`)).run.status, 'failed');
  refused(await finish(job, 'passed'), 409, 'lease');
  assert.equal((await see(b.id)).status, 'failed', 'a late result from a released stage changes nothing');
  ok('a silent machine can be released, and its late result is refused');

  // ── stop and claim pressed together, many times ──
  for (let i = 0; i < 12; i++) {
    await me('POST', `/pipeline-runs/${b.id}/continue`, { stageId: 'script' });
    const [, c] = await Promise.all([me('POST', `/pipeline-runs/${b.id}/stop`), pc('POST', '/claim', {})]);
    assert.equal(c.status, 200, JSON.stringify(c));
    if (c.job) await finish(c.job, 'cancelled');
    assert.ok(['paused', 'stopping'].includes((await see(b.id)).status));
  }
  ok('stop and claim at the same moment never deadlock (12 rounds)');

  // ── reports from the machine ──
  const report = { title: 'An older episode', topic: 't', stages: DEF.stages.map((s, i) => ({ id: s.id, status: i < 3 ? 'passed' : 'queued' })), shots: [{ id: 's1', engine: 'tabletop', title: 'Card', status: 'passed' }] };
  r = await pc('PUT', '/pipelines/test-pipe/runs/old_episode', report);
  assert.ok(r.success, JSON.stringify(r));
  const again = await pc('PUT', '/pipelines/test-pipe/runs/old_episode', report);
  assert.equal(again.runId, r.runId);
  let old = await see(r.runId);
  assert.deepEqual([old.status, old.shots.length, old.mode], ['paused', 1, 'step']);
  const d = await start('auto');
  await finish(await claim(), 'passed');
  await finish(await claim(), 'passed');
  await finish(await claim(), 'passed');
  await pc('PUT', `/pipelines/test-pipe/runs/${d.externalKey}`, { title: 'x', stages: DEF.stages.map((s) => ({ id: s.id, status: 'passed' })) });
  const waiting = await see(d.id);
  assert.deepEqual([waiting.status, waiting.stages[2].status], ['waiting', 'waiting']);
  ok('episodes on the machine are reported once each, and a report can never approve a waiting stage');

  // ── media in parts ──
  Object.assign(process.env, { ARTIFACTS_DIR: store, STORAGE_BACKEND: 'local' });
  const bytes = crypto.randomBytes(16 * 1024 * 1024 + 5000);
  const hash = crypto.createHash('sha256').update(bytes).digest('hex');
  const file = { runId: r.runId, stageId: 'render', kind: 'video', filename: '../../final.mp4', mimeType: 'video/mp4', bytes: bytes.length, sha256: hash, meta: { role: 'final' } };
  refused(await pc('POST', '/media', { ...file, mimeType: 'text/html' }), 400, 'mime');
  const up = await pc('POST', '/media', file);
  assert.equal(up.parts, 2);
  refused(await pc('PUT', `/media/${up.mediaId}/parts/1`, bytes.subarray(0, 100)), 400, 'part');
  assert.equal((await pc('PUT', `/media/${up.mediaId}/parts/1`, bytes.subarray(0, up.partBytes))).status, 200);
  refused(await pc('POST', `/media/${up.mediaId}/finish`), 409, 'part');
  assert.equal((await me('GET', `/pipeline-runs/${r.runId}`)).media.length, 0, 'a half upload is not shown');
  await pc('PUT', `/media/${up.mediaId}/parts/2`, bytes.subarray(up.partBytes));
  assert.equal((await pc('POST', `/media/${up.mediaId}/finish`)).status, 200);
  const media = (await me('GET', `/pipeline-runs/${r.runId}`)).media;
  assert.deepEqual([media.length, media[0].filename.includes('/'), media[0].meta.role], [1, false, 'final']);
  const back = await (await import('../services/creatorMediaStore.js')).readCreatorMediaBytes(pool, ann.wid, up.mediaId);
  assert.equal(crypto.createHash('sha256').update(back.bytes).digest('hex'), hash);
  assert.equal((await pc('POST', '/media', file)).stored, true);
  ok('a file goes up in parts, comes back byte for byte, and is not uploaded twice');

  // ── isolation ──
  for (const [m, p, body] of [['GET', '/pipelines'], ['GET', `/pipeline-runs/${a.id}`], ['POST', `/pipeline-runs/${a.id}/continue`, {}], ['POST', `/pipelines/${pid}/runs`, { topic: 'Mine now', mode: 'auto' }]]) {
    refused(await me(m, p, body, 'ben'), 404, 'workspace');
  }
  const benKey = (await P.createRunner(pool, ben.actor, ben.wid, { name: 'Ben PC' })).key;
  await me('POST', `/pipeline-runs/${b.id}/continue`, {});
  assert.equal((await pc('POST', '/claim', {}, benKey)).job, null, 'a machine sees only its own workspace');
  refused(await pc('POST', '/media', file, benKey), 404, 'run');
  job = await claim();
  refused(await pc('POST', `/jobs/${job.id}/complete`, { lease: job.lease, outcome: 'passed' }, benKey), 404, 'job');
  ok('another account and another machine reach nothing');

  const rid = (await me('GET', '/pipelines')).runners[0].id;
  await me('DELETE', `/runners/${rid}`);
  refused(await pc('POST', '/claim', {}), 401, 'runner_key');
  ok('a disconnected machine is refused at once');

  const { rows: cloud } = await pool.query(`SELECT (SELECT count(*) FROM creator_runs)::int AS runs, (SELECT count(*) FROM creator_stage_jobs)::int AS jobs`);
  assert.deepEqual(cloud[0], { runs: 0, jobs: 0 });
  const { rows: spent } = await pool.query(`SELECT coalesce(sum(spent_today), 0)::float AS s FROM creator_workspaces`);
  assert.equal(spent[0].s, 0);
  ok('no cloud run, cloud job or credit was touched');

  // ── the undo script, on this filled database, then forward again ──
  const sql = (await fs.readFile(new URL('../database/migrations/20261216120000-creator-pipelines.sql', import.meta.url), 'utf8')).split(/^-- DOWN$/m);
  assert.equal(sql.length, 2);
  const { rows: [before] } = await pool.query('SELECT count(*)::int AS n FROM creator_workspaces');
  await pool.query(sql[1]);
  const { rows: [gone] } = await pool.query(`SELECT to_regclass('creator_pipelines') AS t, (SELECT count(*)::int FROM creator_workspaces) AS n`);
  assert.deepEqual(gone, { t: null, n: before.n });
  await pool.query(sql[0]);
  assert.equal((await me('GET', '/pipelines')).pipelines.length, 0);
  ok('the migration undoes itself on a filled database and applies again');

  console.log(`creator-pipelines: ${passed} passed`);
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  server?.closeAllConnections?.();
  server?.close();
  C.shutdownCreatorTimers();
  await pool?.end().catch(() => {});
  await admin.query(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`).catch(() => {});
  await admin.end();
  await fs.rm(store, { recursive: true, force: true });
}
process.exit(process.exitCode || 0);
