/**
 * Real Postgres integration test suite for XENO Clip & XENO Cinema cloud control planes
 * (migration `20261213220000-clip-cinema-cloud.sql`, `clipService.js`, `cinemaService.js`,
 * `HOST_SIGNIN_CLIENTS`, `migrate-oidc-clients.js`, `oidcAuthorityPolicy.js`).
 *
 * Run with: DATABASE_URL=... node src/server/tests/clip-cinema.test.mjs
 */
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import pg from 'pg';
import { runAllMigrations } from '../services/migrationRunner.js';
import { migrateAccountV2 } from '../database/migrate-account-v2.js';
import { migrateOidcClients } from '../database/migrate-oidc-clients.js';
import { HOST_SIGNIN_CLIENTS } from '../routes/authRoutes.js';
import { scopesForClient } from '../config/oidcAuthorityPolicy.js';
import * as Clip from '../services/clipService.js';
import * as Cinema from '../services/cinemaService.js';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const tag = `cc${Date.now().toString(36)}`;
let passed = 0;

async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`  ok  ${name}`);
}

async function createUser(suffix) {
  const { rows } = await pool.query(
    `INSERT INTO users (username, email, display_name, email_verified, is_active, password_hash, workspace_activated_at)
     VALUES ($1,$2,$3,true,true,'x',NOW()) RETURNING id, username, display_name`,
    [`${tag}_${suffix}`, `${tag}_${suffix}@xeno.test`, `User ${suffix}`],
  );
  return { id: rows[0].id, username: rows[0].username, display_name: rows[0].display_name, kind: 'human', role: 'user' };
}

try {
  await runAllMigrations(pool);
  await migrateAccountV2(pool);
  await migrateOidcClients(pool);

  const userA = await createUser('a');
  const userB = await createUser('b');
  const agentA = { ...userA, kind: 'agent', role: 'agent' };

  await test('Host sign-in, OIDC clients, and authority policies registered for clip & cinema', async () => {
    assert.equal(HOST_SIGNIN_CLIENTS['clip.xenosystem.ai'], 'xeno-clip-web');
    assert.equal(HOST_SIGNIN_CLIENTS['cinema.xenosystem.ai'], 'xeno-cinema-web');
    assert.ok(scopesForClient('xeno-clip-web').includes('openid'));
    assert.ok(scopesForClient('xeno-cinema-web').includes('openid'));
    const { rows } = await pool.query(
      `SELECT client_id, redirect_uris FROM oauth_clients WHERE client_id IN ('xeno-clip-web','xeno-cinema-web','xeno-clip','xeno-cinema')`,
    );
    assert.equal(rows.length, 4);
  });

  await test('Clip: refuses local filesystem paths and private SSRF URLs', async () => {
    await assert.rejects(
      () => Clip.startIngestProject(pool, userA, { name: 'Bad', sourcePath: 'X:/game-dev/secret.mp4' }),
      (e) => e instanceof Clip.ClipError && e.code === 'local_path_forbidden' && e.statusCode === 400,
    );
    await assert.rejects(
      () => Clip.startIngestProject(pool, userA, { name: 'SSRF', sourcePath: 'http://127.0.0.1:8080/video.mp4' }),
      (e) => e instanceof Clip.ClipError && e.code === 'ssrf_blocked' && e.statusCode === 400,
    );
  });

  await test('Clip: streams upload to scoped storage, enforces strict tenant isolation, and starts ingest job', async () => {
    const fakeMp4 = Buffer.concat([Buffer.from('00000018667479706d703432', 'hex'), Buffer.alloc(4096, 0x41)]);
    const fakeReq = Readable.from([fakeMp4]);
    fakeReq.headers = { 'content-length': String(fakeMp4.length) };
    const up = await Clip.saveUploadedVideoStream(pool, userA, fakeReq, 'clip-test.mp4');
    assert.ok(up.mediaId.startsWith('clm_'));
    assert.equal(up.sizeBytes, fakeMp4.length);

    // Tenant B cannot access Tenant A's uploaded video
    await assert.rejects(
      () => Clip.getClipMediaRow(pool, userB, up.mediaId),
      (e) => e instanceof Clip.ClipError && e.statusCode === 404,
    );

    // Start ingest project referencing uploaded R2 media
    const started = await Clip.startIngestProject(pool, userA, {
      name: 'Gameplay Highlights',
      sourcePath: up.path,
      mode: 'montage',
      preset: 'kinetic-pro',
    });
    assert.ok(started.jobId.startsWith('cjob_'));
    assert.equal(started.project.sample, false);

    // Tenant B sees 0 projects
    const stateB = await Clip.getWorkspaceState(pool, userB);
    assert.equal(stateB.state.projects.length, 0);

    // AutoFlip solver preserves userHint keyframes (INV-32)
    const solved = Clip.solveAutoFlipKeyframes({
      beats: [
        { outStart: 0, outEnd: 10, srcStart: 0, srcEnd: 10, enabled: true },
        { outStart: 10, outEnd: 20, srcStart: 15, srcEnd: 25, enabled: true },
      ],
      reframeMode: 'track',
      existingKeyframes: [{ id: 'u1', t: 5.0, fx: 0.72, fy: 0.45, zoom: 1.25, interp: 'smooth', userHint: true }],
    });
    assert.ok(solved.some((k) => k.id === 'u1' && k.userHint === true && k.fx === 0.72));

    // Delete project cleanly
    await Clip.deleteProject(pool, userA, started.project.id);
    const stateA = await Clip.getWorkspaceState(pool, userA);
    assert.equal(stateA.state.projects.length, 0);
  });

  await test('Cinema: creates film with 9 canonical gates, enforces person-only G3/LOCK/PUB and zero video spend before LOCK', async () => {
    const detail = await Cinema.createFilm(pool, userA, {
      title: 'Signal in the Fog',
      premise: 'A lighthouse technician decodes an impossible radio beacon from 1974.',
      genre: 'sci-fi',
      format: 'short',
      target_minutes: 3,
      budget_cap_credits: 40,
      autoStart: false,
    });
    assert.ok(detail.id.startsWith('film_'));
    assert.equal(detail.gates.length, 9);
    assert.equal(detail.gates.find((g) => g.id === 'LOCK')?.fixed, true);
    assert.equal(detail.gates.find((g) => g.id === 'LOCK')?.mode, 'person');

    // Tenant B cannot read Tenant A's film
    await assert.rejects(
      () => Cinema.getFilmDetail(pool, userB, detail.id),
      (e) => e instanceof Cinema.CinemaError && e.statusCode === 404,
    );

    // Fixed gate LOCK cannot be switched to auto
    await assert.rejects(
      () => Cinema.updateGatePolicy(pool, userA, detail.id, 'LOCK', 'auto'),
      (e) => e instanceof Cinema.CinemaError && e.statusCode === 403,
    );

    // Agent token is REFUSED on person gate LOCK (403 gate_person_only)
    await assert.rejects(
      () => Cinema.decideGate(pool, agentA, detail.id, 'LOCK', { decision: 'pass' }),
      (e) => e instanceof Cinema.CinemaError && e.code === 'gate_person_only' && e.statusCode === 403,
    );

    // Cannot jump to 05_production before upstream depts + LOCK
    await assert.rejects(
      () => Cinema.startRun(pool, userA, detail.id, { mode: 'start_from', dept: '05_production' }),
      (e) => e instanceof Cinema.CinemaError && e.statusCode === 412,
    );

    // Simulate upstream completed up to 04b_storyboard, still blocked at 423 until LOCK passed
    await pool.query(
      `UPDATE cinema_films SET checkpoint_json = $2::jsonb WHERE id = $1`,
      [detail.id, JSON.stringify({ completed: ['01_development', '02_previsualization', '03_production_design', '04_cinematography', '04b_storyboard'], current: null, failed: [] })],
    );
    await assert.rejects(
      () => Cinema.startRun(pool, userA, detail.id, { mode: 'start_from', dept: '05_production' }),
      (e) => e instanceof Cinema.CinemaError && e.code === 'gate_waiting' && e.statusCode === 423,
    );

    // Human approves LOCK -> board_lock.json written, audit logged, SSE event emitted
    const locked = await Cinema.decideGate(pool, userA, detail.id, 'LOCK', { decision: 'pass', note: 'Frames look sharp', autoContinue: false });
    assert.equal(locked.state, 'passed');
    const after = await Cinema.getFilmDetail(pool, userA, detail.id);
    assert.ok(after.files.some((f) => f.path === 'board_lock.json'));
    assert.ok(after.audit.some((a) => a.action === 'gate.pass' && a.target === 'LOCK'));
    const replay = await Cinema.replayFilmEvents(pool, userA.id, detail.id, 0);
    assert.ok(replay.some((ev) => ev.type === 'gate.passed'));

    await Cinema.deleteFilm(pool, userA, detail.id);
  });

  console.log(`\nALL ${passed} CLIP + CINEMA INTEGRATION TESTS PASSED`);
} finally {
  await pool.end();
}
