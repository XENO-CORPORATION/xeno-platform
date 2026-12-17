/**
 * animaSupervisor.js — Erlang/OTP Supervision Trees, Sliding-Window MaxR/MaxT Circuit Breakers,
 * Independent Acceptance Verification (INV-7), and xeno-orchestrator DAG Bridge for XENO ANIMA v4.
 *
 * Implements:
 *   - Erlang/OTP supervisor strategies:
 *       * `one_for_one`  — restart ONLY the failed member wake.
 *       * `rest_for_one` — cancel all downstream stages (`swarm_stage > failedStage`) and restart the failed stage.
 *       * `one_for_all`  — cancel all sibling wakes in `swarm_run_id` and restart the swarm cleanly.
 *   - Sliding-window `MaxR / MaxT` circuit breaker: when failures within `restart_window_sec` exceed
 *     `max_restarts`, flips `anima_swarms.circuit_state = 'open'`, cancels remaining wakes (zero post-open burn),
 *     and pushes a `P0` Overview card via `commandCenter.js` + `inbox.js`.
 *   - Independent Acceptance (`INV-7`): mechanically forbids the executing Mind from accepting its own artifact
 *     (`403 self_acceptance_forbidden`), mirroring `xeno-orchestrator`'s independent verification law.
 */
import crypto from 'node:crypto';
import { emitWorkspaceEvent } from './commandCenter.js';
import { appendSessionEvent } from './animaJournal.js';

export const SUPERVISION_STRATEGIES = Object.freeze(['one_for_one', 'rest_for_one', 'one_for_all']);

/**
 * Compile a Swarm definition into a canonical `xeno-orchestrator`-compatible DAG plan.
 */
export function buildOrchestratorDagPlan(swarm, orderedMembers = [], taskText = '') {
  const planId = `plan_${crypto.randomBytes(8).toString('hex')}`;
  const mode = swarm.mode || 'handoff';
  const steps = [];

  if (mode === 'handoff') {
    orderedMembers.forEach((m, idx) => {
      steps.push({
        id: `step_${idx + 1}`,
        stage: idx + 1,
        animaId: String(m.id),
        animaName: m.name || '',
        dependsOn: idx === 0 ? [] : [`step_${idx}`],
        state: idx === 0 ? 'queued' : 'pending',
      });
    });
  } else if (mode === 'orchestrate' && orderedMembers.length >= 2) {
    const [lead, ...delegates] = orderedMembers;
    const delegateStepIds = [];
    delegates.forEach((m, idx) => {
      const sid = `delegate_${idx + 1}`;
      delegateStepIds.push(sid);
      steps.push({
        id: sid,
        stage: idx + 1,
        animaId: String(m.id),
        animaName: m.name || '',
        role: 'delegate',
        dependsOn: [],
        state: 'queued',
      });
    });
    steps.push({
      id: 'lead_synthesis',
      stage: delegates.length + 1,
      animaId: String(lead.id),
      animaName: lead.name || '',
      role: 'orchestrator',
      dependsOn: delegateStepIds,
      state: 'pending',
    });
  } else {
    orderedMembers.forEach((m, idx) => {
      steps.push({
        id: `broadcast_${idx + 1}`,
        stage: idx + 1,
        animaId: String(m.id),
        animaName: m.name || '',
        dependsOn: [],
        state: 'queued',
      });
    });
  }

  return {
    planId,
    swarmId: String(swarm.id),
    mode,
    strategy: swarm.supervision_strategy || 'rest_for_one',
    requireIndependentAcceptance: swarm.require_independent_acceptance !== false,
    acceptorAnimaId: swarm.acceptor_anima_id ? String(swarm.acceptor_anima_id) : null,
    taskSummary: String(taskText || '').slice(0, 240),
    steps,
  };
}

/**
 * Evaluate a failed Swarm member wake under Erlang/OTP supervision rules (`one_for_one`,
 * `rest_for_one`, `one_for_all`) and enforce the sliding-window `MaxR / MaxT` circuit breaker.
 */
export async function evaluateSupervisionFailure(db, swarm, failedWake, {
  errorMessage = 'Wake failed',
  enqueueWakeFn,
  notifyFn = null,
  now = new Date(),
} = {}) {
  const swarmId = String(swarm.id);
  const ownerUserId = String(swarm.owner_user_id);
  const strategy = SUPERVISION_STRATEGIES.includes(swarm.supervision_strategy)
    ? swarm.supervision_strategy
    : 'rest_for_one';
  const maxRestarts = Math.max(0, Math.min(10, Number(swarm.max_restarts ?? 3)));
  const windowSec = Math.max(30, Math.min(86400, Number(swarm.restart_window_sec ?? 300)));
  const nowIso = new Date(now).toISOString();

  // Already open -> zero post-open burn!
  if (swarm.circuit_state === 'open') {
    return {
      action: 'circuit_already_open',
      strategy,
      circuitState: 'open',
      restarted: [],
      cancelledCount: 0,
    };
  }

  const swarmRunId = failedWake.swarm_run_id || failedWake.payload_json?.swarmRunId || null;
  const failedStage = Number(failedWake.swarm_stage ?? failedWake.payload_json?.stage ?? 1);
  const payload = failedWake.payload_json && typeof failedWake.payload_json === 'object'
    ? failedWake.payload_json
    : {};

  // Count failures for this swarm within the sliding window [now - MaxT, now]
  const failCountRes = await db.query(
    `SELECT count(*)::int AS n
       FROM anima_wake_queue
      WHERE state = 'failed'
        AND COALESCE(ended_at, created_at) >= ($2::timestamptz - ($3 || ' seconds')::interval)
        AND (
          (payload_json->>'swarmId') = $1
          OR ($4::text IS NOT NULL AND swarm_run_id = $4::text)
        )`,
    [swarmId, nowIso, String(windowSec), swarmRunId],
  ).catch(() => ({ rows: [{ n: 1 }] }));

  const recentFailures = Math.max(1, Number(failCountRes.rows[0]?.n || 1));

  // Sliding-window MaxR/MaxT breaker tripped!
  if (recentFailures > maxRestarts) {
    await db.query(
      `UPDATE anima_swarms
          SET circuit_state = 'open', circuit_opened_at = $2::timestamptz, updated_at = now()
        WHERE id = $1`,
      [swarmId, nowIso],
    );

    let cancelledCount = 0;
    if (swarmRunId) {
      const cancelRes = await db.query(
        `UPDATE anima_wake_queue
            SET state = 'refused',
                error_message = $2,
                lease_owner = NULL,
                lease_until = NULL,
                ended_at = $3::timestamptz
          WHERE swarm_run_id = $1 AND state IN ('queued', 'waking')`,
        [swarmRunId, `Swarm "${swarm.name}" circuit breaker opened (${recentFailures} failures in ${windowSec}s > MaxR=${maxRestarts})`, nowIso],
      ).catch(() => ({ rowCount: 0 }));
      cancelledCount = Number(cancelRes.rowCount || 0);
    }

    if (typeof notifyFn === 'function') {
      await notifyFn(db, {
        userId: ownerUserId,
        source: 'anima',
        kind: 'circuit_opened',
        ref: `/workspace/anima`,
        title: `P0 · Swarm circuit breaker opened: ${swarm.name}`,
        detail: `${recentFailures} failures within ${windowSec}s exceeded MaxR=${maxRestarts}. Strategy=${strategy}. Remaining wakes halted (${cancelledCount} cancelled). Last error: ${String(errorMessage).slice(0, 180)}`,
        dedupeKey: `anima-circuit-open:${swarmId}:${swarmRunId || nowIso.slice(0, 13)}`,
      }).catch(() => {});
    }

    emitWorkspaceEvent(ownerUserId, { type: 'command_center_dirty', source: 'anima_circuit', ref: swarmId });

    return {
      action: 'circuit_opened',
      strategy,
      circuitState: 'open',
      recentFailures,
      maxRestarts,
      windowSec,
      cancelledCount,
      restarted: [],
    };
  }

  // Within MaxR/MaxT budget -> execute Erlang/OTP restart strategy
  let cancelledCount = 0;
  const restarted = [];
  const attemptNum = Number(payload.supervisorRestartAttempt || 0) + 1;

  if (strategy === 'rest_for_one' && swarmRunId) {
    const cancelRes = await db.query(
      `UPDATE anima_wake_queue
          SET state = 'refused',
              error_message = 'Cancelled by rest_for_one supervisor on upstream stage failure',
              lease_owner = NULL,
              lease_until = NULL,
              ended_at = $3::timestamptz
        WHERE swarm_run_id = $1 AND COALESCE(swarm_stage, 0) > $2 AND state IN ('queued', 'waking')`,
      [swarmRunId, failedStage, nowIso],
    ).catch(() => ({ rowCount: 0 }));
    cancelledCount = Number(cancelRes.rowCount || 0);
  } else if (strategy === 'one_for_all' && swarmRunId) {
    const cancelRes = await db.query(
      `UPDATE anima_wake_queue
          SET state = 'refused',
              error_message = 'Cancelled by one_for_all supervisor for full swarm restart',
              lease_owner = NULL,
              lease_until = NULL,
              ended_at = $3::timestamptz
        WHERE swarm_run_id = $1 AND id <> $2 AND state IN ('queued', 'waking')`,
      [swarmRunId, failedWake.id, nowIso],
    ).catch(() => ({ rowCount: 0 }));
    cancelledCount = Number(cancelRes.rowCount || 0);
  }

  if (typeof enqueueWakeFn === 'function') {
    if (strategy === 'one_for_all') {
      const memberIds = Array.isArray(payload.memberAnimaIds) && payload.memberAnimaIds.length
        ? payload.memberAnimaIds
        : (Array.isArray(swarm.member_anima_ids) ? swarm.member_anima_ids : [failedWake.anima_id]);

      const targets = swarm.mode === 'handoff' ? [memberIds[0]] : memberIds;
      for (let i = 0; i < targets.length; i += 1) {
        const targetId = targets[i];
        const stageNum = i + 1;
        const enq = await enqueueWakeFn(db, ownerUserId, targetId, {
          prompt: `[Supervisor one_for_all restart #${attemptNum} after error: ${String(errorMessage).slice(0, 160)}]\n\n${failedWake.prompt}`,
          sourceKind: failedWake.source_kind || 'swarm:restart',
          dedupeKey: `sup:${swarmRunId || failedWake.id}:all:${attemptNum}:${targetId}`,
          swarmRunId,
          swarmStage: stageNum,
          payload: {
            ...payload,
            swarmId,
            supervisorStrategy: strategy,
            supervisorRestartAttempt: attemptNum,
          },
          overlapPolicy: 'allow',
        }).catch(() => null);
        if (enq?.run) restarted.push(enq.run);
      }
    } else {
      // `one_for_one` and `rest_for_one` both restart the failed stage itself
      const enq = await enqueueWakeFn(db, ownerUserId, failedWake.anima_id, {
        prompt: `[Supervisor ${strategy} restart #${attemptNum} after error: ${String(errorMessage).slice(0, 160)}]\n\n${failedWake.prompt}`,
        sourceKind: failedWake.source_kind || 'swarm:restart',
        dedupeKey: `sup:${swarmRunId || failedWake.id}:${failedWake.anima_id}:${attemptNum}`,
        swarmRunId,
        swarmStage: failedStage,
        payload: {
          ...payload,
          swarmId,
          supervisorStrategy: strategy,
          supervisorRestartAttempt: attemptNum,
        },
        overlapPolicy: 'allow',
      }).catch(() => null);
      if (enq?.run) restarted.push(enq.run);
    }
  }

  return {
    action: `restarted_${strategy}`,
    strategy,
    circuitState: 'closed',
    recentFailures,
    maxRestarts,
    windowSec,
    cancelledCount,
    restarted,
  };
}

/** Reset an open Swarm circuit breaker back to `closed` so the owner can run the swarm again. */
export async function resetSwarmCircuit(db, ownerUserId, swarmId) {
  const row = (await db.query(
    `UPDATE anima_swarms
        SET circuit_state = 'closed', circuit_opened_at = NULL, updated_at = now()
      WHERE id = $1 AND owner_user_id = $2
      RETURNING *`,
    [swarmId, ownerUserId],
  )).rows[0];
  if (!row) {
    throw Object.assign(new Error('Swarm not found'), { code: 'swarm_not_found', status: 404 });
  }
  emitWorkspaceEvent(ownerUserId, { type: 'command_center_dirty', source: 'anima_circuit', ref: String(swarmId) });
  return row;
}

/**
 * INV-7 Independent Acceptance Gate:
 * A Swarm artifact produced by Mind A MUST be accepted by a distinct Mind B (or the human owner),
 * NEVER self-accepted by the executing Mind A!
 */
export async function acceptSwarmArtifact(db, ownerUserId, swarmId, {
  wakeId,
  acceptorAnimaId = null,
  acceptedByHuman = false,
  decision = 'accepted',
  notes = '',
  evidence = {},
} = {}) {
  const swarm = (await db.query(
    'SELECT * FROM anima_swarms WHERE id = $1 AND owner_user_id = $2',
    [swarmId, ownerUserId],
  )).rows[0];
  if (!swarm) {
    throw Object.assign(new Error('Swarm not found'), { code: 'swarm_not_found', status: 404 });
  }

  const wake = (await db.query(
    `SELECT q.*, a.owner_user_id
       FROM anima_wake_queue q
       JOIN anima_instances a ON a.id = q.anima_id
      WHERE q.id = $1 AND a.owner_user_id = $2`,
    [wakeId, ownerUserId],
  )).rows[0];
  if (!wake) {
    throw Object.assign(new Error('Swarm wake not found'), { code: 'wake_not_found', status: 404 });
  }

  const executingAnimaId = String(wake.anima_id);
  const requireIndependent = swarm.require_independent_acceptance !== false;

  if (!acceptedByHuman) {
    if (!acceptorAnimaId) {
      throw Object.assign(new Error('acceptorAnimaId or acceptedByHuman=true is required'), {
        code: 'missing_acceptor',
        status: 400,
      });
    }
    if (requireIndependent && String(acceptorAnimaId) === executingAnimaId) {
      throw Object.assign(
        new Error('Executing Mind cannot accept its own Swarm artifact (INV-7: independent verifier required)'),
        { code: 'self_acceptance_forbidden', status: 403 },
      );
    }
    if (swarm.acceptor_anima_id && String(swarm.acceptor_anima_id) !== String(acceptorAnimaId)) {
      throw Object.assign(
        new Error('Artifact must be accepted by the swarm designated acceptor Mind or the human owner'),
        { code: 'wrong_acceptor_mind', status: 403 },
      );
    }
  }

  const cleanDecision = decision === 'rejected' ? 'rejected' : 'accepted';
  const prevOut = wake.swarm_output && typeof wake.swarm_output === 'object' ? wake.swarm_output : {};
  const acceptanceRecord = {
    status: cleanDecision,
    executingAnimaId,
    acceptorAnimaId: acceptedByHuman ? null : String(acceptorAnimaId),
    acceptedBy: acceptedByHuman ? 'owner' : 'independent_mind',
    notes: String(notes || '').slice(0, 1000),
    evidence: evidence && typeof evidence === 'object' ? evidence : {},
    decidedAt: new Date().toISOString(),
  };

  const nextOut = { ...prevOut, acceptance: acceptanceRecord };
  await db.query(
    `UPDATE anima_wake_queue SET swarm_output = $2::jsonb WHERE id = $1`,
    [wake.id, JSON.stringify(nextOut)],
  );

  await appendSessionEvent(db, {
    animaId: executingAnimaId,
    wakeId: wake.id,
    eventType: 'verifier_decision',
    taintLevel: 0,
    operationId: `accept:${wake.id}:${cleanDecision}`,
    payload: acceptanceRecord,
  }).catch(() => {});

  emitWorkspaceEvent(ownerUserId, { type: 'command_center_dirty', source: 'anima_swarm_accept', ref: String(swarmId) });
  return { ok: true, swarmId: String(swarmId), wakeId: String(wake.id), acceptance: acceptanceRecord };
}
