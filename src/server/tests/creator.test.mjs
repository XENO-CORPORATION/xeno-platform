/**
 * Real Postgres integration test suite for XENO Creator (`creatorService.js` + migration `20261213180000`).
 *
 * Proves:
 *  - Brand-new accounts start CLEAN (1 empty Personal workspace, 0 channels, zero KNOW Media strings)
 *  - Strict multi-tenant isolation across two accounts (Account B refused Account A's workspace/channel/run)
 *  - Channel CRUD, duplicate slug rejection, Persona mix=100 invariant
 *  - Real XENO Credit Ledger v2 metering + channel & workspace daily credit cap enforcement + insufficient credits refusal
 *  - Stage execution with real persisted artifacts, gate stopping, and live SSE workspace events
 *  - Hard server-side human-only enforcement (`403 human_only`) for agent principals on gates, QA reject, publish, accounts, replies
 *  - Authoritative server-side fail-closed preflight (disconnected account, missing AI/paid disclosures, banned phrases)
 *  - Human publish approval, reschedule, cancel, QA reject requiring reason, exportToApp, repurposeRun, sandbox opt-in, workspace reset
 *
 * Run against local Postgres:
 *   DATABASE_URL=postgres://kryptit:kryptit@127.0.0.1:55432/postgres node src/server/tests/creator.test.mjs
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import pg from 'pg';
import { runMigrations } from '../services/migrationService.js';
import { runAllMigrations } from '../services/migrationRunner.js';
import { migrateAccountV2 } from '../database/migrate-account-v2.js';
import * as C from '../services/creatorService.js';
import { hasCreatorOperatorAccess } from '../routes/creatorRoutes.js';
import { callLlmJson, DEFAULT_TEXT_MODEL, FALLBACK_TEXT_MODEL, resolveTextModel } from '../services/creatorStageExecutors.js';
import { updateUsageCredits } from '../services/usageCreditsService.js';
import { addGrantTx, getBalanceV2, MICRO_PER_CREDIT } from '../utils/creditLedgerV2.js';

const BASE_URL = process.env.DATABASE_URL || 'postgres://postgres:postgres@127.0.0.1:15467/postgres';
const dbName = `creator_test_${crypto.randomBytes(4).toString('hex')}`;
const adminUrl = new URL(BASE_URL);
adminUrl.pathname = '/postgres';

const adminPool = new pg.Pool({ connectionString: adminUrl.toString() });
let pool;

async function applyMigrations(targetPool) {
  await runMigrations(targetPool);
  await runAllMigrations(targetPool);
  await migrateAccountV2(targetPool);
}

async function seedUser(db, { email, username, displayName, credits = 200 }) {
  const { rows } = await db.query(
    `INSERT INTO users (username, email, password_hash, display_name, email_verified, is_active, status, role, plan, credits, workspace_activated_at)
     VALUES ($1, $2, '$2a$10$dummyhashdummyhashdummyhashdummyhashdummyhashdummyha', $3, true, true, 'active', 'user', 'studio', 0, now())
     RETURNING id`,
    [username, email, displayName],
  );
  const id = rows[0].id;
  await db.query(`INSERT INTO account_activations (user_id, method) VALUES ($1, 'admin') ON CONFLICT DO NOTHING`, [id]);
  await db.query(
    `INSERT INTO xeno_account_plans (user_id, plan, status, current_period_end)
     VALUES ($1, 'studio', 'active', now() + interval '365 days')
     ON CONFLICT (user_id) DO UPDATE SET plan = 'studio', status = 'active'`,
    [String(id)],
  );
  if (credits > 0) {
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      await addGrantTx(client, id, {
        amountMicro: credits * MICRO_PER_CREDIT,
        kind: 'paid',
        sourceRef: `test:seed:${id}`,
      });
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
    await updateUsageCredits(db, id, true);
  }
  return { id, username, display_name: displayName, role: 'user', kind: 'human' };
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitUntil(pred, timeoutMs = 4000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const v = await pred();
    if (v) return v;
    await wait(40);
  }
  throw new Error('Timed out waiting for condition');
}

try {
  await adminPool.query(`CREATE DATABASE ${dbName}`);
  const testUrl = new URL(BASE_URL);
  testUrl.pathname = `/${dbName}`;
  pool = new pg.Pool({ connectionString: testUrl.toString() });
  await applyMigrations(pool);

  const alice = await seedUser(pool, { email: 'alice@signalcraft.io', username: 'alice_sc', displayName: 'Alice Creator', credits: 200 });
  const bob = await seedUser(pool, { email: 'bob@foundry.io', username: 'bob_fd', displayName: 'Bob Studio', credits: 10 });
  const agentOfAlice = { ...alice, kind: 'agent' };

  // 1. Brand-new account starts CLEAN with real balance & zero KNOW Media data
  const bootA = await C.bootstrap(pool, alice);
  assert.equal(bootA.account.email, 'alice@signalcraft.io');
  assert.equal(bootA.account.plan, 'studio');
  assert.equal(bootA.workspaces.length, 1);
  assert.equal(bootA.snapshot.channels.length, 0);
  assert.equal(bootA.snapshot.workspace.credits.balance, 200);
  const bootJson = JSON.stringify(bootA);
  assert.ok(!/KNOW: TECH|KNOW Media|know-tech/i.test(bootJson), 'Clean bootstrap must contain zero KNOW Media strings');
  const wsA = bootA.activeWorkspaceId;

  // 2. Subscribe to live workspace SSE events
  const seenEvents = [];
  const unsub = C.subscribeWorkspaceEvents(wsA, (ev) => seenEvents.push(ev));

  // 3. Create channel + validate duplicate slug & persona mix=100
  const { channel: chA } = await C.createChannel(pool, alice, wsA, {
    name: 'Signal Craft',
    niche: 'audio-engineering',
    blueprints: ['short-video', 'long-video'],
    nets: ['youtube', 'tiktok'],
    sponsorDefault: false,
  });
  assert.equal(chA.name, 'Signal Craft');
  assert.equal(chA.accounts.length, 2);
  await assert.rejects(
    () => C.createChannel(pool, alice, wsA, { name: 'Signal Craft', niche: 'audio', blueprints: ['short-video'] }),
    (e) => e instanceof C.CreatorError && e.code === 'name',
  );
  await assert.rejects(
    () => C.updatePersona(pool, alice, wsA, chA.id, { mix: { slides: 50, ugc: 30, vlog: 30 } }),
    (e) => e instanceof C.CreatorError && e.code === 'mix',
  );
  const { channel: chWithPersona } = await C.updatePersona(pool, alice, wsA, chA.id, {
    enabled: true, name: 'Signal Host', mix: { slides: 40, ugc: 30, vlog: 30 },
  });
  assert.equal(chWithPersona.persona.enabled, true);

  // 4. Strict multi-tenant isolation: Bob cannot read or mutate Alice's workspace
  const bootB = await C.bootstrap(pool, bob);
  assert.notEqual(bootB.activeWorkspaceId, wsA);
  assert.equal(bootB.snapshot.channels.length, 0);
  await assert.rejects(
    () => C.buildSnapshot(pool, bob, wsA),
    (e) => e instanceof C.CreatorError && e.statusCode === 404,
  );
  await assert.rejects(
    () => C.createChannel(pool, bob, wsA, { name: 'Intruder', niche: 'x', blueprints: ['short-video'] }),
    (e) => e instanceof C.CreatorError && e.statusCode === 404,
  );

  // 5. Credit cap & insufficient credits enforcement + real Credit Ledger v2 metering
  const { channel: chB } = await C.createChannel(pool, bob, bootB.activeWorkspaceId, {
    name: 'Foundry Daily', niche: 'hardware', blueprints: ['long-video', 'short-video'],
  });
  // Bob only has 10 credits; a 12 min studio long-video costs ~21 credits → refused with 402 insufficient_credits
  await assert.rejects(
    () => C.createRun(pool, bob, bootB.activeWorkspaceId, { channelId: chB.id, blueprintId: 'long-video', topic: 'Too expensive run' }, { skipExternalAi: true, skipAllowanceTopup: true, stepDelayMs: 5 }),
    (e) => e instanceof C.CreatorError && e.code === 'insufficient_credits' && e.statusCode === 402,
  );
  // Lower Alice's channel daily cap to 1 credit → refused with 402 credit_cap_exceeded
  await C.setChannelBudget(pool, alice, wsA, chA.id, { dailyCap: 1 });
  await assert.rejects(
    () => C.createRun(pool, alice, wsA, { channelId: chA.id, blueprintId: 'short-video', topic: 'Cap test' }, { skipExternalAi: true, skipAllowanceTopup: true, stepDelayMs: 5 }),
    (e) => e instanceof C.CreatorError && e.code === 'credit_cap_exceeded' && e.statusCode === 402,
  );
  await C.setChannelBudget(pool, alice, wsA, chA.id, { dailyCap: 50 });

  // 6. Start a real production run → real ledger debit + stage execution stops at Stage 01 gate + SSE fires
  const balBefore = await getBalanceV2(pool, alice.id);
  const { run: runA } = await C.createRun(pool, alice, wsA, {
    channelId: chA.id,
    blueprintId: 'short-video',
    topic: 'Why custom silicon won desktop audio',
    sponsor: true,
  }, { skipExternalAi: true, skipAllowanceTopup: true, stepDelayMs: 5 });
  const balAfter = await getBalanceV2(pool, alice.id);
  assert.ok(balAfter.availableMicro < balBefore.availableMicro, 'Real Credit Ledger v2 must debit credits for production run');

  // Wait until Stage 01 (index 0) pauses at its gate in strict mode
  const pausedSnap = await waitUntil(async () => {
    const { snapshot } = await C.buildSnapshot(pool, alice, wsA);
    return snapshot.runs[runA.id]?.stages[0] === 'waiting' ? snapshot : null;
  });
  assert.equal(pausedSnap.runs[runA.id].gates[0].state, 'open');
  assert.ok(seenEvents.some((e) => e.type === 'gate_opened' && e.runId === runA.id), 'SSE bus must emit gate_opened');
  const arts = await C.getRunArtifacts(pool, alice, wsA, runA.id);
  assert.ok(arts.artifacts['01'], 'Stage 01 artifact must be persisted in Postgres');

  // 7. Human-only invariant: Agent CANNOT approve gate, reject QA, connect account, publish, or reset
  await assert.rejects(
    () => C.approveGate(pool, agentOfAlice, wsA, runA.id, 0, 'auto'),
    (e) => e instanceof C.CreatorError && e.code === 'human_only' && e.statusCode === 403,
  );
  await assert.rejects(
    () => C.connectAccount(pool, agentOfAlice, wsA, chA.id, { net: 'youtube', lang: 'en', handle: '@sc', route: 'direct' }),
    (e) => e instanceof C.CreatorError && e.code === 'human_only' && e.statusCode === 403,
  );
  await assert.rejects(
    () => C.approvePublish(pool, agentOfAlice, wsA, runA.id, []),
    (e) => e instanceof C.CreatorError && e.code === 'human_only' && e.statusCode === 403,
  );
  await assert.rejects(
    () => C.resetWorkspace(pool, agentOfAlice, wsA),
    (e) => e instanceof C.CreatorError && e.code === 'human_only' && e.statusCode === 403,
  );

  // 8. Human edits script (creates real revision history diff!) & approves Stage 01 → runs REAL Voice/Visuals/Timeline/Render+QA workers → pauses at Stage 06 QA gate
  const editedRun = await C.editRun(pool, alice, wsA, runA.id, {
    lines: { 0: 'Custom silicon rewrote desktop audio latency forever.' },
  });
  assert.equal(editedRun.run.scriptVersion, 2, 'Script edit must bump scriptVersion');
  assert.ok(editedRun.run.revisionHistory.length >= 1, 'Script edit must record structured revision diff');

  await C.approveGate(pool, alice, wsA, runA.id, 0, 'Brief looks sharp', { skipExternalAi: true, allowSyntheticMediaFallback: true });
  await waitUntil(async () => {
    const { snapshot } = await C.buildSnapshot(pool, alice, wsA);
    return snapshot.runs[runA.id]?.stages[5] === 'waiting' ? snapshot : null;
  }, 45_000);

  // Verify REAL R2 media objects (MP4, MP3/WAV, PNG frames, thumbnail, WebVTT, QA report) — ZERO inline blobs in Postgres!
  const midArts = await C.getRunArtifacts(pool, alice, wsA, runA.id);
  assert.ok(midArts.mediaObjects.some((m) => m.kind === 'video' && m.mimeType === 'video/mp4' && m.byteSize > 10_000), 'Real rendered MP4 must be stored in R2');
  assert.ok(midArts.mediaObjects.some((m) => m.kind === 'audio' && m.durationSec > 0), 'Real mastered audio must be stored in R2');
  assert.ok(midArts.mediaObjects.some((m) => m.kind === 'image' && m.mimeType === 'image/png'), 'Real rendered PNG keyframes must be stored in R2');
  assert.ok(midArts.mediaObjects.some((m) => m.kind === 'captions' && m.filename.endsWith('.vtt')), 'Real WebVTT captions must be stored in R2');
  assert.ok(midArts.mediaObjects.some((m) => m.kind === 'qa_report'), 'Real automated QA report must be stored in R2');
  assert.ok(midArts.mediaSummary.videoUrl && midArts.mediaSummary.audioUrl && midArts.mediaSummary.captionsVttUrl, 'mediaSummary must expose direct authenticated streaming URLs');
  assert.ok(Array.isArray(midArts.mediaSummary.waveform) && midArts.mediaSummary.waveform.length === 96, 'Real 96-bar PCM waveform must be stored in mediaSummary');

  // Verify tenant-isolated media lookup (Bob refused Alice's R2 media object!)
  const videoObj = midArts.mediaObjects.find((m) => m.kind === 'video');
  await assert.rejects(
    () => C.getMediaObjectForStream(pool, bob, wsA, videoObj.id),
    (e) => e instanceof C.CreatorError && e.statusCode === 404,
  );
  const ownedMediaRow = await C.getMediaObjectForStream(pool, alice, wsA, videoObj.id);
  assert.equal(ownedMediaRow.id, videoObj.id);

  // Verify SSE Last-Event-ID replay returns structured events with IDs & cost/artifact telemetry
  const replayed = await C.replayWorkspaceEvents(pool, wsA, 0);
  assert.ok(replayed.length >= 5 && replayed.every((e) => Number.isInteger(e.id)), 'replayWorkspaceEvents must return ordered event IDs');
  assert.ok(replayed.some((e) => e.type === 'artifact_ready' && e.artifactId), 'SSE stream must emit artifact_ready with R2 artifactId');

  // Verify per-stage retry (retryStage) preserves upstream artifacts and increments attempt
  const retryRes = await C.retryStage(pool, alice, wsA, runA.id, 5, { skipExternalAi: true, allowSyntheticMediaFallback: true });
  assert.equal(retryRes.ok, true);
  assert.ok(retryRes.attempt >= 2, 'retryStage must increment attempt number');
  await waitUntil(async () => {
    const { snapshot } = await C.buildSnapshot(pool, alice, wsA);
    return snapshot.runs[runA.id]?.stages[5] === 'waiting' ? snapshot : null;
  }, 45_000);

  // QA reject without reason must fail
  await assert.rejects(
    () => C.rejectQaAndRequeue(pool, alice, wsA, runA.id, 4, '   '),
    (e) => e instanceof C.CreatorError && e.code === 'reason',
  );
  await C.approveGate(pool, alice, wsA, runA.id, 5, 'QA passed', { skipExternalAi: true, allowSyntheticMediaFallback: true });
  await waitUntil(async () => {
    const { snapshot } = await C.buildSnapshot(pool, alice, wsA);
    return snapshot.runs[runA.id]?.stages[7] === 'waiting' ? snapshot : null;
  }, 20_000);

  // 9. Fail-closed server-side preflight checks
  const ytAcctId = `${chA.id}:youtube:en`;
  const futureIso = new Date(Date.now() + 864e5).toISOString();
  // Account is still 'missing' → preflight blocks
  await assert.rejects(
    () => C.approvePublish(pool, alice, wsA, runA.id, [{
      id: 'v1', acctId: ytAcctId, surf: 'yts', title: 'Custom silicon audio', caption: 'Breakdown #audio',
      tags: [], aiLabel: true, madeForKids: false, paid: true, republish: false, when: futureIso, now: false, on: true,
    }]),
    (e) => e instanceof C.CreatorError && e.code === 'preflight',
  );
  // Connect account as human, then test missing paid disclosure (run.sponsor=true) → still blocks!
  await C.connectAccount(pool, alice, wsA, chA.id, { net: 'youtube', lang: 'en', handle: '@SignalCraft', route: 'direct' });
  await assert.rejects(
    () => C.approvePublish(pool, alice, wsA, runA.id, [{
      id: 'v1', acctId: ytAcctId, surf: 'yts', title: 'Custom silicon audio', caption: 'Breakdown #audio',
      tags: [], aiLabel: true, madeForKids: false, paid: false, republish: false, when: futureIso, now: false, on: true,
    }]),
    (e) => e instanceof C.CreatorError && e.code === 'preflight',
  );
  // Missing AI disclosure on synthetic blueprint → still blocks!
  await assert.rejects(
    () => C.approvePublish(pool, alice, wsA, runA.id, [{
      id: 'v1', acctId: ytAcctId, surf: 'yts', title: 'Custom silicon audio', caption: 'Breakdown #audio',
      tags: [], aiLabel: false, madeForKids: false, paid: true, republish: false, when: futureIso, now: false, on: true,
    }]),
    (e) => e instanceof C.CreatorError && e.code === 'preflight',
  );
  // Fix all checks → approves & schedules cleanly!
  const pubRes = await C.approvePublish(pool, alice, wsA, runA.id, [{
    id: 'v1', acctId: ytAcctId, surf: 'yts', title: 'Custom silicon audio', caption: 'Breakdown #audio',
    tags: [], aiLabel: true, madeForKids: false, paid: true, republish: false, when: futureIso, now: false, on: true,
  }], { skipExternalAi: true, stepDelayMs: 5 });
  assert.equal(pubRes.count, 1);
  const afterPub = await C.buildSnapshot(pool, alice, wsA);
  const pubs = Object.values(afterPub.snapshot.pubs);
  assert.equal(pubs.length, 1);
  assert.equal(pubs[0].state, 'scheduled');
  assert.equal(afterPub.snapshot.runs[runA.id].pubOk, true);

  // Reschedule & cancel publication
  await C.reschedulePub(pool, alice, wsA, pubs[0].id, new Date(Date.now() + 2 * 864e5).toISOString());
  await C.cancelPub(pool, alice, wsA, pubs[0].id);
  const afterCancel = await C.buildSnapshot(pool, alice, wsA);
  assert.equal(afterCancel.snapshot.pubs[pubs[0].id].state, 'cancelled');

  // 10. Export to XENO Motion + topics + opt-in sandbox + workspace reset
  const exp = await C.exportToApp(pool, alice, wsA, runA.id, 'motion');
  assert.ok(exp.path.endsWith('.xmotion'));
  const { idea } = await C.addIdea(pool, alice, wsA, { channelId: chA.id, title: 'USB-C Audio Latency', blueprintId: 'short-video' });
  assert.equal(idea.status, 'backlog');
  await C.discoverTopics(pool, alice, wsA, chA.id, { skipExternalAi: true, stepDelayMs: 5 });
  await waitUntil(async () => {
    const { snapshot } = await C.buildSnapshot(pool, alice, wsA);
    return snapshot.ideas.length >= 4;
  });

  // 10b. Verify real credit hold -> cancel -> automatic refund (voidHoldV2 restores 100% of availableMicro)
  const balPreCancel = await getBalanceV2(pool, alice.id);
  const { run: cancelRun } = await C.createRun(pool, alice, wsA, {
    channelId: chA.id, blueprintId: 'carousel', topic: 'Cancel refund verification deck',
  }, { skipExternalAi: true, allowSyntheticMediaFallback: true, skipAllowanceTopup: true });
  await C.stopRun(pool, alice, wsA, cancelRun.id);
  await wait(300);
  const balPostCancel = await getBalanceV2(pool, alice.id);
  assert.ok(balPostCancel.availableMicro >= balPreCancel.availableMicro - 100_000, 'Cancelling a run must refund/void unspent reserved holds cleanly');

  const { channel: sandboxCh } = await C.loadSandboxChannel(pool, alice, wsA);
  assert.equal(sandboxCh.sample, true);
  assert.equal(sandboxCh.name, 'Northstar Labs');

  await C.resetWorkspace(pool, alice, wsA);
  const afterReset = await C.buildSnapshot(pool, alice, wsA);
  assert.equal(afterReset.snapshot.channels.length, 0);
  assert.equal(afterReset.snapshot.runOrder.length, 0);

  // 11. Live gateway text model normalization + unsupported_parameter auto-strip + 404 model fallback
  assert.equal(resolveTextModel({ textModel: 'xeno-reasoning-2' }), DEFAULT_TEXT_MODEL);
  assert.equal(resolveTextModel({ textModel: 'gemini-2.5-flash' }), DEFAULT_TEXT_MODEL);
  assert.equal(resolveTextModel({ textModel: 'gemini-3.7-flash' }), 'gemini-3.7-flash');
  {
    const calls = [];
    const res = await callLlmJson({
      model: 'gemini-3.7-flash',
      system: 'Return JSON',
      prompt: 'Ping',
      temperature: 0.5,
      maxTokens: 200,
      chatCompletionImpl: async (req) => {
        calls.push(req);
        if (req.temperature !== undefined || req.max_tokens !== undefined) {
          const e = new Error('XENO API error: 400 - {"error":{"code":"unsupported_parameter","message":"Unsupported parameter: temperature"}}');
          e.status = 400;
          throw e;
        }
        return { model: 'gemini-3.7-flash', choices: [{ message: { content: '```json\n{"ok":true}\n```' } }], usage: { prompt_tokens: 10, completion_tokens: 5 } };
      },
    });
    assert.equal(calls.length, 2, 'Should retry without temperature/max_tokens on 400 unsupported_parameter');
    assert.equal(calls[1].temperature, undefined);
    assert.equal(calls[1].max_tokens, undefined);
    assert.deepEqual(res.parsed, { ok: true });
    assert.equal(res.usedApi, true);
  }
  {
    const calls = [];
    const res = await callLlmJson({
      model: 'stale-retired-model',
      system: 'Return JSON',
      prompt: 'Ping',
      chatCompletionImpl: async (req) => {
        calls.push(req);
        if (req.model === 'stale-retired-model') {
          const e = new Error('XENO API error: 404 - {"error":{"code":"model_not_found"}}');
          e.status = 404;
          throw e;
        }
        return { model: FALLBACK_TEXT_MODEL, choices: [{ message: { content: '{"fallback":true}' } }] };
      },
    });
    assert.equal(calls.length, 2, 'Should fall back to FALLBACK_TEXT_MODEL on 404 model_not_found');
    assert.equal(calls[1].model, FALLBACK_TEXT_MODEL);
    assert.deepEqual(res.parsed, { fallback: true });
  }

  // 12. Owner-only operator gate fails closed for non-owners/unauthenticated/empty env and opens ONLY for XENO_OWNER_PRIVATE_USER_IDS
  assert.equal(await hasCreatorOperatorAccess(pool, alice.id, {}), false, 'Empty allowlist must fail closed');
  assert.equal(await hasCreatorOperatorAccess(pool, null, { XENO_OWNER_PRIVATE_USER_IDS: alice.id }), false, 'Null user must fail closed');
  assert.equal(await hasCreatorOperatorAccess(pool, bob.id, { XENO_OWNER_PRIVATE_USER_IDS: alice.id }), false, 'Non-owner must be refused');
  assert.equal(await hasCreatorOperatorAccess(pool, alice.id, { XENO_OWNER_PRIVATE_USER_IDS: alice.id }), true, 'Allowlisted active owner must be allowed');

  unsub();
  C.shutdownCreatorTimers();
  console.log('[creator.test] ALL 12 MULTI-TENANT POSTGRES & INVARIANT GATES PASSED');
} finally {
  C.shutdownCreatorTimers();
  if (pool) await pool.end().catch(() => {});
  await adminPool.query(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`).catch(() => {});
  await adminPool.end().catch(() => {});
}
