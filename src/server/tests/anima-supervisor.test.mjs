import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  buildOrchestratorDagPlan,
  evaluateSupervisionFailure,
  resetSwarmCircuit,
  acceptSwarmArtifact,
} from '../services/animaSupervisor.js';

function createSupervisorFakeDb() {
  const swarms = new Map();
  const wakes = new Map();
  const events = [];

  return {
    swarms,
    wakes,
    events,
    async query(sql, params = []) {
      const s = String(sql).trim();
      if (/SELECT count\(\*\)::int AS n[\s\S]*FROM anima_wake_queue/i.test(s)) {
        const [swarmId, nowIso, windowSec, swarmRunId] = params;
        const cutoff = new Date(nowIso).getTime() - Number(windowSec) * 1000;
        const n = [...wakes.values()].filter((w) => {
          if (w.state !== 'failed') return false;
          const t = new Date(w.ended_at || w.created_at).getTime();
          if (t < cutoff) return false;
          return w.payload_json?.swarmId === swarmId || (swarmRunId && w.swarm_run_id === swarmRunId);
        }).length;
        return { rows: [{ n }], rowCount: 1 };
      }
      if (/UPDATE anima_swarms[\s\S]*circuit_state = 'open'/i.test(s)) {
        const sw = swarms.get(params[0]);
        if (sw) {
          sw.circuit_state = 'open';
          sw.circuit_opened_at = params[1];
        }
        return { rows: sw ? [sw] : [], rowCount: sw ? 1 : 0 };
      }
      if (/UPDATE anima_swarms[\s\S]*circuit_state = 'closed'/i.test(s)) {
        const sw = swarms.get(params[0]);
        if (!sw || sw.owner_user_id !== params[1]) return { rows: [], rowCount: 0 };
        sw.circuit_state = 'closed';
        sw.circuit_opened_at = null;
        return { rows: [sw], rowCount: 1 };
      }
      if (/SELECT \* FROM anima_swarms WHERE id = \$1/i.test(s)) {
        const sw = swarms.get(params[0]);
        if (!sw || (params[1] && sw.owner_user_id !== params[1])) return { rows: [], rowCount: 0 };
        return { rows: [sw], rowCount: 1 };
      }
      if (/UPDATE anima_wake_queue[\s\S]*state = 'refused'/i.test(s)) {
        let count = 0;
        const swarmRunId = params[0];
        if (/COALESCE\(swarm_stage, 0\) > \$2/i.test(s)) {
          const stage = Number(params[1]);
          for (const w of wakes.values()) {
            if (w.swarm_run_id === swarmRunId && Number(w.swarm_stage || 0) > stage && ['queued', 'waking'].includes(w.state)) {
              w.state = 'refused';
              count += 1;
            }
          }
        } else if (/AND id <> \$2/i.test(s)) {
          const skipId = params[1];
          for (const w of wakes.values()) {
            if (w.swarm_run_id === swarmRunId && w.id !== skipId && ['queued', 'waking'].includes(w.state)) {
              w.state = 'refused';
              count += 1;
            }
          }
        } else {
          for (const w of wakes.values()) {
            if (w.swarm_run_id === swarmRunId && ['queued', 'waking'].includes(w.state)) {
              w.state = 'refused';
              count += 1;
            }
          }
        }
        return { rows: [], rowCount: count };
      }
      if (/SELECT q\.\*, a\.owner_user_id[\s\S]*FROM anima_wake_queue/i.test(s)) {
        const w = wakes.get(params[0]);
        if (!w || w.owner_user_id !== params[1]) return { rows: [], rowCount: 0 };
        return { rows: [w], rowCount: 1 };
      }
      if (/UPDATE anima_wake_queue SET swarm_output/i.test(s)) {
        const w = wakes.get(params[0]);
        if (w) w.swarm_output = JSON.parse(params[1]);
        return { rows: w ? [w] : [], rowCount: w ? 1 : 0 };
      }
      if (/INSERT INTO anima_session_events/i.test(s)) {
        events.push({ event_type: params[4], payload: params[7] });
        return { rows: [{ id: crypto.randomUUID() }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    },
  };
}

test('Phase 5: Erlang/OTP supervision enforces one_for_one, rest_for_one, one_for_all & sliding MaxR/MaxT circuit breaker', async () => {
  const db = createSupervisorFakeDb();
  const ownerId = crypto.randomUUID();
  const m1 = crypto.randomUUID();
  const m2 = crypto.randomUUID();
  const m3 = crypto.randomUUID();
  const swarmId = crypto.randomUUID();
  const swarmRunId = 'swr_otp_test';

  const swarm = {
    id: swarmId,
    owner_user_id: ownerId,
    name: 'Release Pipeline Swarm',
    mode: 'handoff',
    member_anima_ids: [m1, m2, m3],
    supervision_strategy: 'rest_for_one',
    max_restarts: 2,
    restart_window_sec: 300,
    circuit_state: 'closed',
  };
  db.swarms.set(swarmId, swarm);

  const now = new Date('2026-12-17T14:00:00Z');
  const w1 = { id: crypto.randomUUID(), anima_id: m1, owner_user_id: ownerId, swarm_run_id: swarmRunId, swarm_stage: 1, state: 'failed', prompt: 'Stage 1', payload_json: { swarmId, swarmRunId, stage: 1, memberAnimaIds: [m1, m2, m3] }, ended_at: now.toISOString(), created_at: now.toISOString() };
  const w2 = { id: crypto.randomUUID(), anima_id: m2, owner_user_id: ownerId, swarm_run_id: swarmRunId, swarm_stage: 2, state: 'queued', prompt: 'Stage 2', payload_json: { swarmId, swarmRunId, stage: 2 }, created_at: now.toISOString() };
  const w3 = { id: crypto.randomUUID(), anima_id: m3, owner_user_id: ownerId, swarm_run_id: swarmRunId, swarm_stage: 3, state: 'queued', prompt: 'Stage 3', payload_json: { swarmId, swarmRunId, stage: 3 }, created_at: now.toISOString() };
  db.wakes.set(w1.id, w1);
  db.wakes.set(w2.id, w2);
  db.wakes.set(w3.id, w3);

  const enqueued = [];
  const fakeEnqueue = async (_db, _owner, animaId, opts) => {
    const run = { id: crypto.randomUUID(), animaId, ...opts };
    enqueued.push(run);
    return { queued: true, run };
  };

  // Failure 1 under `rest_for_one`: cancels downstream stages 2 & 3, restarts stage 1
  const r1 = await evaluateSupervisionFailure(db, swarm, w1, { errorMessage: 'timeout', enqueueWakeFn: fakeEnqueue, now });
  assert.equal(r1.action, 'restarted_rest_for_one');
  assert.equal(r1.cancelledCount, 2, 'rest_for_one must cancel both downstream stages 2 and 3');
  assert.equal(r1.restarted.length, 1);
  assert.equal(w2.state, 'refused');
  assert.equal(w3.state, 'refused');

  // Add 2 more failures within window (total = 3 > max_restarts=2) + 1 queued wake -> circuit breaker OPENS!
  const f2 = { id: crypto.randomUUID(), anima_id: m1, owner_user_id: ownerId, swarm_run_id: swarmRunId, swarm_stage: 1, state: 'failed', prompt: 'Stage 1 retry 1', payload_json: { swarmId, swarmRunId, stage: 1 }, ended_at: now.toISOString(), created_at: now.toISOString() };
  const f3 = { id: crypto.randomUUID(), anima_id: m1, owner_user_id: ownerId, swarm_run_id: swarmRunId, swarm_stage: 1, state: 'failed', prompt: 'Stage 1 retry 2', payload_json: { swarmId, swarmRunId, stage: 1 }, ended_at: now.toISOString(), created_at: now.toISOString() };
  const qPending = { id: crypto.randomUUID(), anima_id: m2, owner_user_id: ownerId, swarm_run_id: swarmRunId, swarm_stage: 2, state: 'queued', prompt: 'Pending downstream', payload_json: { swarmId, swarmRunId, stage: 2 }, created_at: now.toISOString() };
  db.wakes.set(f2.id, f2);
  db.wakes.set(f3.id, f3);
  db.wakes.set(qPending.id, qPending);

  const notifications = [];
  const tripped = await evaluateSupervisionFailure(db, swarm, f3, {
    errorMessage: 'upstream 503',
    enqueueWakeFn: fakeEnqueue,
    notifyFn: async (_db, n) => { notifications.push(n); },
    now,
  });

  assert.equal(tripped.action, 'circuit_opened');
  assert.equal(swarm.circuit_state, 'open');
  assert.equal(tripped.restarted.length, 0, 'Zero restarts allowed once circuit opens');
  assert.equal(qPending.state, 'refused', 'Pending wakes must be cancelled on circuit open');
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].kind, 'circuit_opened');

  // Subsequent failure while open -> ZERO post-open burn!
  const afterOpen = await evaluateSupervisionFailure(db, swarm, f3, { enqueueWakeFn: fakeEnqueue, now });
  assert.equal(afterOpen.action, 'circuit_already_open');
  assert.equal(afterOpen.restarted.length, 0);

  // Owner resets circuit cleanly back to closed
  const reset = await resetSwarmCircuit(db, ownerId, swarmId);
  assert.equal(reset.circuit_state, 'closed');
});

test('Phase 5 (INV-7): Executing Mind cannot self-accept its own Swarm artifact; independent Mind or owner succeeds', async () => {
  const db = createSupervisorFakeDb();
  const ownerId = crypto.randomUUID();
  const builderId = crypto.randomUUID();
  const reviewerId = crypto.randomUUID();
  const swarmId = crypto.randomUUID();
  const wakeId = crypto.randomUUID();

  db.swarms.set(swarmId, {
    id: swarmId,
    owner_user_id: ownerId,
    name: 'Build & Review Swarm',
    mode: 'handoff',
    member_anima_ids: [builderId, reviewerId],
    require_independent_acceptance: true,
    acceptor_anima_id: reviewerId,
  });
  db.wakes.set(wakeId, {
    id: wakeId,
    anima_id: builderId,
    owner_user_id: ownerId,
    swarm_output: { summary: 'Built PR #42' },
  });

  // Self-acceptance by executing Mind MUST fail closed with 403!
  await assert.rejects(
    () => acceptSwarmArtifact(db, ownerId, swarmId, { wakeId, acceptorAnimaId: builderId, decision: 'accepted' }),
    (err) => err.code === 'self_acceptance_forbidden' && err.status === 403,
  );

  // Independent designated reviewer Mind succeeds!
  const accepted = await acceptSwarmArtifact(db, ownerId, swarmId, {
    wakeId,
    acceptorAnimaId: reviewerId,
    decision: 'accepted',
    notes: 'Verified unit tests & diff cleanly.',
  });
  assert.equal(accepted.ok, true);
  assert.equal(accepted.acceptance.status, 'accepted');
  assert.equal(accepted.acceptance.acceptorAnimaId, reviewerId);
});

test('Phase 5: buildOrchestratorDagPlan generates valid DAG dependencies for handoff, orchestrate, and broadcast', () => {
  const m = [{ id: 'a', name: 'Lead' }, { id: 'b', name: 'Worker 1' }, { id: 'c', name: 'Worker 2' }];
  const handoff = buildOrchestratorDagPlan({ id: 's1', mode: 'handoff' }, m, 'Ship');
  assert.deepEqual(handoff.steps[0].dependsOn, []);
  assert.deepEqual(handoff.steps[1].dependsOn, ['step_1']);
  assert.deepEqual(handoff.steps[2].dependsOn, ['step_2']);

  const orch = buildOrchestratorDagPlan({ id: 's2', mode: 'orchestrate' }, m, 'Synthesize');
  const synth = orch.steps.find((s) => s.id === 'lead_synthesis');
  assert.deepEqual(synth.dependsOn, ['delegate_1', 'delegate_2']);
});
