import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  getAnimaVmStatus,
  getAnimaVmBootLog,
  provisionAnimaVm,
  startAnimaVm,
  sleepAnimaVm,
  permissionProfileToCliMode,
  idleSecondsToStopMinutes,
} from '../services/animaComputeVm.js';
import { executeClaimedWake } from '../workers/animaWakeWorker.js';

const OWNER_ID = '11111111-1111-4111-8111-111111111111';
const WS_ID = '22222222-2222-4222-8222-222222222222';
const ANIMA_ID = '55555555-5555-4555-8555-555555555555';

function makeVmFakeDb({ permissionProfile = 'standard', idleSleepSeconds = 900, activeWakes = 0 } = {}) {
  const anima = {
    id: ANIMA_ID,
    owner_user_id: OWNER_ID,
    workspace_id: WS_ID,
    agent_identity_id: null,
    compute_machine_id: null,
    name: 'Atlas',
    role: '24/7 Ops Mind',
    purpose: 'Keep production healthy',
    state: 'asleep',
    autonomy_mode: 'within',
    execution_engine: 'cloud_agent',
    permission_profile: permissionProfile,
    vm_dedicated: true,
    vm_size: 'small',
    vm_region: 'eu-central-1',
    last_vm_snapshot_id: null,
    idle_sleep_seconds: idleSleepSeconds,
    daily_credit_cap: 500,
    daily_credits_used: 0,
    daily_credits_date: null,
    allowed_tools: { web: true, files: true },
    model_pref: 'claude-haiku-5-5',
    rules_text: '',
    last_session_id: null,
  };
  const machines = new Map();
  const rates = new Map([['small', 12], ['medium', 24]]);
  const locks = [];
  let runningWakeCount = activeWakes;

  const db = {
    anima,
    machines,
    locks,
    setRunningWakes(n) { runningWakeCount = n; },
    async query(sql, params = []) {
      const s = String(sql).trim();
      if (/pg_advisory_xact_lock/i.test(s)) {
        locks.push(params[0]);
        return { rows: [{ pg_advisory_xact_lock: '' }], rowCount: 1 };
      }
      if (/LEFT JOIN compute_machines/i.test(s)) {
        if (params[0] !== anima.id || params[1] !== anima.owner_user_id) return { rows: [], rowCount: 0 };
        const m = anima.compute_machine_id ? machines.get(anima.compute_machine_id) : null;
        const size = m?.size || anima.vm_size || 'small';
        return {
          rows: [{
            id: anima.id,
            execution_engine: anima.execution_engine,
            compute_machine_id: anima.compute_machine_id,
            idle_sleep_seconds: anima.idle_sleep_seconds,
            vm_dedicated: anima.vm_dedicated,
            vm_size: anima.vm_size,
            vm_region: anima.vm_region,
            last_vm_snapshot_id: anima.last_vm_snapshot_id,
            machine_state: m && m.state !== 'deleted' ? m.state : null,
            machine_size: m?.size || null,
            machine_region: m?.region || null,
            machine_idle_stop_minutes: m?.idle_stop_minutes ?? null,
            machine_last_active_at: m?.last_active_at || null,
            machine_updated_at: m?.updated_at || null,
            rate_credits_per_hour: rates.get(size) ?? null,
          }],
          rowCount: 1,
        };
      }
      if (/SELECT \* FROM anima_instances WHERE id = \$1/i.test(s)) {
        if (params[0] !== anima.id) return { rows: [], rowCount: 0 };
        if (params[1] && params[1] !== anima.owner_user_id) return { rows: [], rowCount: 0 };
        return { rows: [{ ...anima }], rowCount: 1 };
      }
      if (/SELECT id, state(?:, workspace_id)? FROM compute_machines WHERE id = \$1/i.test(s)) {
        const m = machines.get(params[0]);
        return { rows: m && !['deleted', 'failed'].includes(m.state) ? [m] : [], rowCount: m ? 1 : 0 };
      }
      if (/SELECT count\(\*\)::int AS active_count\s+FROM anima_wake_queue/i.test(s)) {
        return { rows: [{ active_count: runningWakeCount }], rowCount: 1 };
      }
      if (/UPDATE anima_instances\s+SET compute_machine_id = \$3,\s+vm_dedicated/i.test(s)) {
        anima.compute_machine_id = params[2];
        anima.vm_dedicated = params[3];
        anima.vm_size = params[4];
        anima.vm_region = params[5];
        anima.idle_sleep_seconds = params[6];
        return { rows: [{ ...anima }], rowCount: 1 };
      }
      if (/UPDATE anima_instances SET compute_machine_id = \$3/i.test(s)) {
        anima.compute_machine_id = params[2];
        return { rows: [{ ...anima }], rowCount: 1 };
      }
      if (/UPDATE anima_instances\s+SET state = CASE WHEN state/i.test(s)) {
        anima.state = 'asleep';
        if (params[2]) anima.last_vm_snapshot_id = params[2];
        return { rows: [{ ...anima }], rowCount: 1 };
      }
      if (/UPDATE anima_instances SET state = 'awake', compute_machine_id = \$2/i.test(s)) {
        anima.state = 'awake';
        anima.compute_machine_id = params[1];
        return { rows: [{ ...anima }], rowCount: 1 };
      }
      if (/UPDATE anima_instances SET state =/i.test(s)) {
        return { rows: [{ ...anima }], rowCount: 1 };
      }
      if (/FROM anima_soul_entries|FROM anima_memory_blocks|UPDATE anima_wake_queue|INSERT INTO anima_soul_entries|SELECT \* FROM anima_channels|SELECT \* FROM anima_swarms/i.test(s)) {
        return { rows: [], rowCount: 0 };
      }
      return { rows: [], rowCount: 0 };
    },
  };
  return db;
}

test('P5: getAnimaVmStatus reads Postgres only without probing or waking a stopped VM', async () => {
  const db = makeVmFakeDb({ idleSleepSeconds: 900 });
  const initial = await getAnimaVmStatus(db, OWNER_ID, ANIMA_ID);
  assert.equal(initial.state, 'unprovisioned');
  assert.equal(initial.computeMachineId, null);
  assert.equal(initial.estHourlyCredits, 0);
  assert.equal(initial.idleStopMinutes, 15);
  assert.equal(initial.hostMode, 'compute_vm');

  // Seed a stopped machine and confirm read reports $0/hr without touching any remote compute service
  db.anima.compute_machine_id = 'mch_0123456789abcdef0123456789abcdef';
  db.machines.set(db.anima.compute_machine_id, {
    id: db.anima.compute_machine_id,
    state: 'stopped',
    size: 'small',
    region: 'eu-central-1',
    idle_stop_minutes: 15,
    last_active_at: '2026-12-18T00:00:00Z',
  });
  const stopped = await getAnimaVmStatus(db, OWNER_ID, ANIMA_ID);
  assert.equal(stopped.state, 'stopped');
  assert.equal(stopped.estHourlyCredits, 0);
  assert.equal(stopped.dedicated, true);
});

test('P5: dedicated VM provision -> start -> refuse sleep while busy -> sleep to $0/hr with snapshot', async () => {
  const db = makeVmFakeDb({ idleSleepSeconds: 600 });
  const calls = [];
  const computeSvc = {
    async createMachine(_db, _actor, opts) {
      calls.push({ op: 'create', opts });
      const id = 'mch_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
      db.machines.set(id, {
        id,
        state: 'stopped',
        size: opts.size,
        region: 'eu-central-1',
        idle_stop_minutes: opts.idleStopMinutes,
      });
      return { id, state: 'stopped' };
    },
    async startMachine(_db, _actor, id, opts) {
      calls.push({ op: 'start', id, opts });
      const m = db.machines.get(id);
      m.state = 'running';
      return m;
    },
    async stopMachine(_db, _actor, id, opts) {
      calls.push({ op: 'stop', id, opts });
      const m = db.machines.get(id);
      m.state = 'stopped';
      return { ...m, snapshotId: 'snap_anima_001' };
    },
    async getMachineBootLog(_db, _actor, id) {
      calls.push({ op: 'bootLog', id });
      return { status: 'running', log: 'cloud-init ready\nanima-agenthost ok' };
    },
  };
  const ensureWorkspace = async () => ({ id: WS_ID });

  const provisioned = await provisionAnimaVm(db, OWNER_ID, ANIMA_ID, {
    size: 'small',
    region: 'eu-central-1',
    idleSleepSeconds: 600,
    computeSvc,
    ensureWorkspace,
  });
  assert.equal(provisioned.computeMachineId, 'mch_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
  assert.equal(calls[0].op, 'create');
  assert.equal(calls[0].opts.idempotencyKey, `anima-${ANIMA_ID}`);
  assert.equal(calls[0].opts.idleStopMinutes, 10);
  assert.ok(db.locks.includes(ANIMA_ID), 'advisory lock must serialize VM mutations');

  const started = await startAnimaVm(db, OWNER_ID, ANIMA_ID, { computeSvc, ensureWorkspace });
  assert.equal(started.state, 'running');
  assert.equal(started.estHourlyCredits, 12);
  assert.equal(calls[1].opts.injectSecrets, true);

  const boot = await getAnimaVmBootLog(db, OWNER_ID, ANIMA_ID, { computeSvc, ensureWorkspace });
  assert.match(boot.log, /cloud-init ready/);

  // Active wake blocks sleep unless force: true
  db.setRunningWakes(1);
  await assert.rejects(
    () => sleepAnimaVm(db, OWNER_ID, ANIMA_ID, { computeSvc, ensureWorkspace }),
    (err) => err.status === 409 && err.code === 'anima_vm_busy',
  );

  // Once idle, sleep stops VM cleanly to $0/hr and stores snapshot ID
  db.setRunningWakes(0);
  const slept = await sleepAnimaVm(db, OWNER_ID, ANIMA_ID, { computeSvc, ensureWorkspace });
  assert.equal(slept.state, 'stopped');
  assert.equal(slept.estHourlyCredits, 0);
  assert.equal(slept.lastSnapshotId, 'snap_anima_001');
  assert.equal(db.anima.state, 'asleep');
});

test('P10: executeClaimedWake provisions dedicated anima-<id> VM and forwards all 4 permission modes in manifest', async () => {
  assert.equal(permissionProfileToCliMode('read-only'), 'plan');
  assert.equal(permissionProfileToCliMode('standard'), 'default');
  assert.equal(permissionProfileToCliMode('trusted-workspace'), 'acceptEdits');
  assert.equal(permissionProfileToCliMode('full-access'), 'bypassPermissions');
  assert.equal(idleSecondsToStopMinutes(900), 15);
  assert.equal(idleSecondsToStopMinutes(120), 5);

  for (const [profile, expectedMode] of [
    ['read-only', 'plan'],
    ['standard', 'default'],
    ['trusted-workspace', 'acceptEdits'],
    ['full-access', 'bypassPermissions'],
  ]) {
    const db = makeVmFakeDb({ permissionProfile: profile, idleSleepSeconds: 900 });
    let createdOpts = null;
    let writtenManifest = null;
    const computeSvc = {
      async createMachine(_db, _actor, opts) {
        createdOpts = opts;
        const id = 'mch_bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
        db.machines.set(id, { id, state: 'stopped', size: opts.size });
        return { id, state: 'stopped' };
      },
      async startMachine(_db, _actor, id) {
        db.machines.get(id).state = 'running';
        return db.machines.get(id);
      },
      async writeMachineFile(_db, _actor, _id, { path, content }) {
        if (String(path).endsWith('.manifest.json')) {
          writtenManifest = JSON.parse(content);
        }
      },
      async execMachine(_db, _actor, _id, { argv }) {
        if (argv[0] === 'mkdir') return { exitCode: 0, stdout: '', stderr: '' };
        return {
          exitCode: 0,
          stdout: JSON.stringify({
            ok: true,
            session_id: 'sess_vm_1',
            result: 'Done',
            structured_output: { summary: 'Done', proposedMemories: [], proposedSkills: [] },
            estimated_cost_usd: 0.001,
          }),
          stderr: '',
        };
      },
    };
    const res = await executeClaimedWake(db, {
      id: crypto.randomUUID(),
      anima_id: ANIMA_ID,
      prompt: 'Check status',
      source_kind: 'manual',
      payload_json: {},
    }, {
      computeSvc,
      cloudAgentSvc: { async ensureModelKey() {} },
      shellCheck: async () => true,
      ensureWorkspace: async () => ({ id: WS_ID }),
      notifyFn: async () => {},
    });

    assert.equal(res.ok, true);
    assert.equal(createdOpts.idempotencyKey, `anima-${ANIMA_ID}`);
    assert.equal(createdOpts.idleStopMinutes, 15);
    assert.equal(writtenManifest.permissionMode, expectedMode, `profile ${profile} must forward ${expectedMode}`);
  }
});
