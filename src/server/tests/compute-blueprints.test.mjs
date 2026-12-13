/**
 * XENO Compute Layer 2 integration tests against real Postgres + mock Worker backend:
 *   - Fail-closed AES-256-GCM Workspace Secrets (write-only API, ciphertext-only in DB, human-only)
 *   - Account-level Git Author (default + custom override, auto-injected on Cloud create/start/wave)
 *   - Environment Blueprints CRUD + YAML parsing + starter templates
 *   - Snapshot Builds (server-side secret injection, live status sync -> blueprint latest_ami_id,
 *     secret-scrubbed log proxy, cancel, and launching single machines + 1..12 waves from a Snapshot)
 *
 * Run: DATABASE_URL=postgresql://... node src/server/tests/compute-blueprints.test.mjs
 */
import crypto from 'node:crypto';
import pg from 'pg';
import { runAllMigrations } from '../services/migrationRunner.js';
import { migrateAccountV2 } from '../database/migrate-account-v2.js';
import { writeTuples } from '../utils/authzReBAC.js';
import * as compute from '../services/compute.js';
import * as bp from '../services/computeBlueprints.js';
import { setComputeBackend } from '../services/computeBackend.js';
import { addGrant, MICRO_PER_CREDIT } from '../utils/creditLedgerV2.js';
import { updateUsageCredits } from '../services/usageCreditsService.js';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
let passed = 0;
const check = (ok, label) => { if (!ok) throw new Error(`FAIL: ${label}`); passed += 1; console.log(`  ok  ${label}`); };
const code = async (fn) => { try { await fn(); return null; } catch (e) { return e.code || e.message; } };

const calls = [];
const remoteSnapshots = new Map();
const remoteLogs = new Map();

const fake = {
  name: 'fake-layer2',
  create: async (m) => { calls.push(['create', m]); return { ref: `fake-${m.id}` }; },
  start: async (m) => { calls.push(['start', m]); return { state: 'running' }; },
  stop: async (m) => { calls.push(['stop', m]); return { state: 'stopped' }; },
  remove: async (m) => { calls.push(['remove', m]); },
  launchWave: async (body) => {
    calls.push(['launchWave', body]);
    const results = body.machines.map((s, idx) => ({
      ok: true,
      machineId: s.machineId,
      volume: s.volume || null,
      vm: { instanceId: `i-snap${idx}`, instanceType: 'g6.2xlarge', market: 'spot', estimatedUsdPerHour: 0.45 },
    }));
    return { requested: results.length, launchedCount: results.length, failedCount: 0, estimatedWaveUsdPerHour: 0.9, results };
  },
  buildSnapshot: async (body) => {
    calls.push(['buildSnapshot', body]);
    const snapshotId = `snp_${crypto.randomBytes(16).toString('hex')}`;
    const rec = {
      snapshotId,
      workspaceId: body.workspaceId,
      blueprintName: 'Unreal Engine 5.8 Studio',
      blueprintSlug: 'unreal-engine-5-8-studio',
      os: 'windows',
      size: 'gpu-l4',
      state: 'building',
      stage: 'launching',
      amiId: null,
      amiName: null,
      manifest: null,
      secretKeys: Object.keys(body.secrets || {}),
      estimatedBuildUsd: 0,
      startedAt: new Date().toISOString(),
      finishedAt: null,
    };
    remoteSnapshots.set(snapshotId, rec);
    remoteLogs.set(snapshotId, {
      snapshotId,
      available: true,
      log: '[xeno-snap] building...\n[xeno-snap] GH_PAT=[REDACTED_SECRET]\n',
      bytes: 60,
      updatedAt: new Date().toISOString(),
      manifest: { ok: true, freeGiB: 84.5 },
    });
    return rec;
  },
  listSnapshots: async (wsId) => ({ snapshots: [...remoteSnapshots.values()].filter((s) => s.workspaceId === wsId) }),
  getSnapshot: async (id) => {
    const rec = remoteSnapshots.get(id);
    if (!rec) throw Object.assign(new Error('No such snapshot'), { code: 'snapshot_not_found', statusCode: 404 });
    return rec;
  },
  getSnapshotLog: async (id) => remoteLogs.get(id) || { snapshotId: id, available: false, log: '', bytes: 0, updatedAt: null, manifest: null },
  cancelSnapshot: async (id) => {
    const rec = remoteSnapshots.get(id);
    if (!rec) throw Object.assign(new Error('No such snapshot'), { code: 'snapshot_not_found', statusCode: 404 });
    rec.state = 'cancelled';
    rec.stage = 'cancelled';
    rec.finishedAt = new Date().toISOString();
    return rec;
  },
};

async function main() {
  await runAllMigrations(pool);
  await migrateAccountV2(pool);
  setComputeBackend(fake);

  const tag = `l2${Date.now().toString(36)}`;
  const mkUser = async (s, role = 'user') => (await pool.query(
    `INSERT INTO users (username, email, display_name, email_verified, is_active, password_hash, workspace_activated_at, role)
     VALUES ($1,$2,$3,true,true,'x',NOW(),$4) RETURNING id`,
    [`${tag}_${s}`, `${tag}_${s}@xeno.test`, `User ${s}`, role],
  )).rows[0].id;

  const owner = await mkUser('owner');
  const editor = await mkUser('editor');
  const viewer = await mkUser('viewer');
  const stranger = await mkUser('stranger');
  const staff = await mkUser('staff', 'admin');
  const agentU = await mkUser('agent');
  await pool.query('INSERT INTO agent_identities (user_id, owner_user_id) VALUES ($1,$2)', [agentU, owner]);

  const ws = (await pool.query(
    `INSERT INTO workspaces (owner_user_id, workspace_type, name, slug) VALUES ($1,'team','Studio',$2) RETURNING id`,
    [owner, `${tag}-studio`],
  )).rows[0].id;
  await writeTuples(pool, {
    writes: [['owner', owner], ['admin', owner], ['editor', editor], ['viewer', viewer]]
      .map(([relation, u]) => ({ object: `workspace:${ws}`, subject: `user:${u}`, relation })),
  });

  const O = { id: owner, kind: 'human' };
  const E = { id: editor, kind: 'human' };
  const V = { id: viewer, kind: 'human' };
  const S = { id: stranger, kind: 'human' };
  const A = { id: agentU, kind: 'agent' };
  const STAFF = { id: staff, kind: 'human', role: 'admin' };
  const w = { workspace: ws };

  // Price gpu-l4 and fund owner for launch tests
  await compute.setRate(pool, STAFF, { size: 'gpu-l4', creditsPerHour: 12 });
  await addGrant(pool, owner, { amountMicro: 100 * MICRO_PER_CREDIT, kind: 'paid', sourceRef: `test:${tag}` });
  await updateUsageCredits(pool, owner, true);

  // 1. Fail-closed Workspace Secrets (AES-256-GCM)
  delete process.env.SECRET_BOX_KEY;
  check(
    await code(() => bp.upsertWorkspaceSecret(pool, O, { ...w, name: 'GH_PAT', value: 'ghp_super_secret_123' })) === 'secret_encryption_unavailable',
    'upsertWorkspaceSecret fails closed when SECRET_BOX_KEY is unset',
  );
  process.env.SECRET_BOX_KEY = crypto.randomBytes(32).toString('base64');

  check(await code(() => bp.upsertWorkspaceSecret(pool, V, { ...w, name: 'GH_PAT', value: 'x' })) === 'editor_required', 'viewer cannot write secrets');
  check(await code(() => bp.upsertWorkspaceSecret(pool, A, { ...w, name: 'GH_PAT', value: 'x' })) === 'human_only', 'agent cannot write secrets');
  check(await code(() => bp.listWorkspaceSecrets(pool, A, w)) === 'human_only', 'agent cannot list secrets');
  check(await code(() => bp.upsertWorkspaceSecret(pool, O, { ...w, name: 'bad-name', value: 'x' })) === 'invalid_secret_name', 'invalid secret key rejected');

  const savedSec = await bp.upsertWorkspaceSecret(pool, O, { ...w, name: 'GH_PAT', value: 'ghp_super_secret_123', description: 'GitHub PAT' });
  check(savedSec.name === 'GH_PAT' && savedSec.value === undefined && savedSec.encryptedValue === undefined, 'upsert returns metadata ONLY (write-only)');
  await bp.upsertWorkspaceSecret(pool, E, { ...w, name: 'R2_TOKEN', value: 'r2_tok_xyz_999' });

  const dbSec = (await pool.query('SELECT encrypted_value FROM compute_workspace_secrets WHERE workspace_id=$1 AND name=$2', [ws, 'GH_PAT'])).rows[0];
  check(dbSec.encrypted_value.startsWith('v1.') && !dbSec.encrypted_value.includes('ghp_super_secret_123'), 'Postgres holds AES-256-GCM v1 ciphertext, never plaintext');

  const listedSec = await bp.listWorkspaceSecrets(pool, V, w);
  check(listedSec.length === 2 && listedSec.every((s) => s.value === undefined && s.encrypted_value === undefined), 'GET /secrets returns names + updatedAt ONLY');
  check(await code(() => bp.listWorkspaceSecrets(pool, S, w)) === 'not_a_member', 'stranger refused secrets');

  // 2. Account-Level Git Author
  const defAuthor = await bp.getGitAuthor(pool, O);
  check(defAuthor.name === 'User owner' && defAuthor.email === `${tag}_owner@xeno.test` && !defAuthor.custom, 'default gitAuthor falls back to user display_name + email');
  check(await code(() => bp.setGitAuthor(pool, A, { name: 'Bot', email: 'bot@x.com' })) === 'human_only', 'agent cannot overwrite gitAuthor');
  const custAuthor = await bp.setGitAuthor(pool, O, { name: 'Emilian Cristea', email: 'emilian@bnkrsys.com' });
  check(custAuthor.name === 'Emilian Cristea' && custAuthor.email === 'emilian@bnkrsys.com' && custAuthor.custom === true, 'custom owner-only gitAuthor persisted');

  // 3. Environment Blueprints CRUD + Templates
  const initBps = await bp.listBlueprints(pool, V, w);
  check(initBps.templates.length === 3 && initBps.templates.some((t) => t.id === 'unreal-engine-5-8-studio'), '3 starter templates returned including UE 5.8 Studio');

  const ueTemplate = initBps.templates.find((t) => t.id === 'unreal-engine-5-8-studio');
  const savedBp = await bp.saveBlueprint(pool, O, { ...w, yaml: ueTemplate.yaml });
  check(
    savedBp.slug === 'unreal-engine-5-8-studio' && savedBp.os === 'windows' && savedBp.size === 'gpu-l4'
      && savedBp.minFreeGiB === 50 && savedBp.knowledge.length === 1,
    'blueprint YAML parsed, validated, and persisted with knowledge docs',
  );

  // 4. Build Snapshot (server-side secret injection, live status sync, log proxy)
  const built = await bp.buildSnapshot(pool, O, { ...w, blueprintId: savedBp.id });
  const buildCall = calls.find((c) => c[0] === 'buildSnapshot')?.[1];
  check(buildCall?.secrets?.GH_PAT === 'ghp_super_secret_123' && buildCall?.secrets?.R2_TOKEN === 'r2_tok_xyz_999', 'server-side decrypted workspace secrets injected into Worker /v1/snapshots/build');
  check(built.state === 'building' && built.secretKeys.includes('GH_PAT') && !JSON.stringify(built).includes('ghp_super_secret_123'), 'snapshot API response exposes secretKeys ONLY, never secret values');

  // Simulate Worker completing snapshot capture -> sync updates compute_snapshots AND compute_blueprints.latest_ami_id
  const remoteRec = remoteSnapshots.get(built.snapshotId);
  remoteRec.state = 'ready';
  remoteRec.stage = 'ready';
  remoteRec.amiId = 'ami-0deadbeef12345678';
  remoteRec.amiName = 'xeno-snp-unreal-engine-5-8-studio';
  remoteRec.manifest = { ok: true, freeGiB: 84.5 };
  remoteRec.estimatedBuildUsd = 0.21;
  remoteRec.finishedAt = new Date().toISOString();

  const synced = await bp.getSnapshot(pool, V, built.snapshotId, w);
  check(synced.state === 'ready' && synced.amiId === 'ami-0deadbeef12345678' && synced.freeGiB === 84.5, 'getSnapshot syncs ready state, AMI ID, and manifest freeGiB');
  const bpAfter = (await bp.listBlueprints(pool, V, w)).blueprints[0];
  check(bpAfter.latestSnapshotId === built.snapshotId && bpAfter.latestAmiId === 'ami-0deadbeef12345678', 'ready snapshot updates blueprint latest_snapshot_id & latest_ami_id');

  const logRes = await bp.getSnapshotLog(pool, V, built.snapshotId, w);
  check(logRes.available && logRes.log.includes('[REDACTED_SECRET]') && logRes.manifest?.freeGiB === 84.5, 'getSnapshotLog returns secret-scrubbed R2 log + manifest');

  // Cancel snapshot test
  const built2 = await bp.buildSnapshot(pool, O, { ...w, blueprintId: savedBp.id });
  const cancelled = await bp.cancelSnapshot(pool, O, built2.snapshotId, w);
  check(cancelled.state === 'cancelled', 'cancelSnapshot marks build cancelled');

  // 5. Launch single machine from Snapshot -> inherits AMI, knowledge, secrets on start, and owner gitAuthor
  const m = await compute.createMachine(pool, O, { ...w, name: 'UE Studio 1', snapshotId: built.snapshotId });
  check(m.image === 'ami-0deadbeef12345678' && m.snapshotId === built.snapshotId && m.blueprintId === savedBp.id && m.size === 'gpu-l4' && m.os === 'windows', 'createMachine from snapshotId inherits AMI, size, os, blueprintId');
  const createCall = calls.find((c) => c[0] === 'create' && c[1].id === m.id)?.[1];
  check(createCall?.gitAuthor?.name === 'Emilian Cristea' && createCall?.knowledge?.length === 1, 'createMachine forwards owner gitAuthor + blueprint knowledge');

  await compute.startMachine(pool, O, m.id, w);
  const startCall = calls.find((c) => c[0] === 'start' && c[1].id === m.id)?.[1];
  check(
    startCall?.image === 'ami-0deadbeef12345678'
      && startCall?.secrets?.GH_PAT === 'ghp_super_secret_123'
      && startCall?.gitAuthor?.email === 'emilian@bnkrsys.com'
      && startCall?.knowledge?.length === 1,
    'startMachine injects snapshot AMI, decrypted secrets, knowledge, and gitAuthor server-side',
  );

  // 6. Launch 2-VM Wave from Snapshot
  const wave = await compute.launchWave(pool, O, {
    ...w,
    snapshotId: built.snapshotId,
    machines: [
      { size: 'gpu-l4', os: 'windows', volume: 'Vol-A' },
      { size: 'gpu-l4', os: 'windows', volume: 'Vol-B' },
    ],
  });
  check(wave.launchedCount === 2 && wave.machines.every((x) => x.image === 'ami-0deadbeef12345678' && x.snapshotId === built.snapshotId), 'launchWave launches 2 VMs from snapshot AMI');
  const waveCall = calls.find((c) => c[0] === 'launchWave')?.[1];
  check(
    waveCall?.secrets?.GH_PAT === 'ghp_super_secret_123'
      && waveCall?.gitAuthor?.name === 'Emilian Cristea'
      && waveCall?.machines?.every((x) => x.image === 'ami-0deadbeef12345678' && x.knowledge?.length === 1 && x.secrets?.R2_TOKEN === 'r2_tok_xyz_999'),
    'launchWave injects decrypted workspace secrets, knowledge, and owner gitAuthor per VM',
  );

  // 7. Secret deletion + blueprint deletion
  await bp.deleteWorkspaceSecret(pool, O, 'R2_TOKEN', w);
  check((await bp.listWorkspaceSecrets(pool, O, w)).length === 1, 'deleteWorkspaceSecret removes secret cleanly');
  await bp.deleteBlueprint(pool, O, savedBp.id, w);
  check((await bp.listBlueprints(pool, O, w)).blueprints.length === 0, 'deleteBlueprint removes blueprint cleanly');

  console.log(`\n✅ compute-blueprints: ${passed} passed, 0 failed`);
  await pool.end();
}

main().catch((e) => { console.error(e); process.exit(1); });
