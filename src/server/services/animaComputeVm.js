/**
 * animaComputeVm.js — Dedicated Scale-to-Zero AWS XENO Compute VM lifecycle facade for Anima Minds.
 *
 * Security & cost invariants (fail-closed):
 *   1. `getAnimaVmStatus()` reads PostgreSQL ONLY (`anima_instances` + `compute_machines` + `compute_rates`).
 *      It NEVER probes `xeno-compute` and NEVER wakes a stopped VM.
 *   2. Every mutating lifecycle call (`provision`, `start`, `sleep`) serializes on a per-Anima
 *      PostgreSQL advisory lock (`pg_advisory_xact_lock` when transactional) and delegates 100%
 *      of machine provisioning, starting, stopping, idle-stop, and boot-log retrieval to `compute.js`.
 *   3. `sleepAnimaVm()` refuses with `409 anima_vm_busy` if any wake is `waking`/`running` unless `force: true`.
 *   4. `permissionProfileToCliMode()` translates the canonical 4-tier Mind permission posture into
 *      the exact validated `--permission-mode` flag accepted by `anima-wake.mjs`.
 */
import * as compute from './compute.js';
import { ensurePersonalWorkspace } from './personalWorkspace.js';
import { AnimaError } from './animaService.js';

export const PERMISSION_PROFILES = Object.freeze(['read-only', 'standard', 'trusted-workspace', 'full-access']);
export const HOST_MODES = Object.freeze(['pc', 'compute_vm', 'auto']);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_SIZE_RE = /^[a-z0-9._-]{1,32}$/i;
const SAFE_REGION_RE = /^[a-z0-9-]{2,32}$/i;

export function executionEngineToHostMode(engine) {
  const e = String(engine || 'auto').trim().toLowerCase();
  if (e === 'personal_acp') return 'pc';
  if (e === 'cloud_agent') return 'compute_vm';
  return 'auto';
}

export function hostModeToExecutionEngine(hostMode) {
  const m = String(hostMode || 'auto').trim().toLowerCase();
  if (m === 'pc') return 'personal_acp';
  if (m === 'compute_vm') return 'cloud_agent';
  return 'auto';
}

export function permissionProfileToCliMode(profile) {
  const p = String(profile || 'standard').trim().toLowerCase();
  if (p === 'read-only' || p === 'plan') return 'plan';
  if (p === 'trusted-workspace' || p === 'workspace') return 'acceptEdits';
  if (p === 'full-access' || p === 'unrestricted' || p === 'debug-bypass') return 'bypassPermissions';
  return 'default';
}

export function idleSecondsToStopMinutes(idleSleepSeconds) {
  const secs = Number(idleSleepSeconds);
  if (!Number.isFinite(secs) || secs <= 0) return 15;
  return Math.max(5, Math.min(1440, Math.round(secs / 60)));
}

function assertUuid(value, label, code = 'invalid_id') {
  const s = String(value || '').trim();
  if (!UUID_RE.test(s)) throw new AnimaError(`Invalid ${label}`, code, 400);
  return s;
}

async function loadOwnedAnima(db, ownerUserId, animaId) {
  const owner = assertUuid(ownerUserId, 'owner user id', 'not_signed_in');
  const id = assertUuid(animaId, 'anima id', 'invalid_anima_id');
  const row = (await db.query(
    'SELECT * FROM anima_instances WHERE id = $1 AND owner_user_id = $2',
    [id, owner],
  )).rows[0];
  if (!row) throw new AnimaError('Anima not found', 'anima_not_found', 404);
  return row;
}

/** Serialize concurrent VM lifecycle mutations per Anima using a PostgreSQL advisory lock when supported. */
async function withAnimaVmLock(db, animaId, fn) {
  if (typeof db.connect === 'function') {
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      await client.query(`SELECT pg_advisory_xact_lock(hashtext('anima-vm:' || $1))`, [String(animaId)]);
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }
  await db.query(`SELECT pg_advisory_xact_lock(hashtext('anima-vm:' || $1))`, [String(animaId)]).catch(() => {});
  return fn(db);
}

async function resolveWorkspaceId(db, ownerUserId, anima, ensureWorkspace = ensurePersonalWorkspace) {
  if (anima.workspace_id) return String(anima.workspace_id);
  const ws = await ensureWorkspace(db, ownerUserId);
  return String(ws.id);
}

/**
 * Pure PostgreSQL read of a Mind's VM posture & billing rate.
 * NEVER touches `xeno-compute` and NEVER wakes a stopped VM.
 */
export async function getAnimaVmStatus(db, ownerUserId, animaId) {
  const owner = assertUuid(ownerUserId, 'owner user id', 'not_signed_in');
  const id = assertUuid(animaId, 'anima id', 'invalid_anima_id');
  const row = (await db.query(
    `SELECT a.id, a.execution_engine, a.compute_machine_id, a.idle_sleep_seconds,
            a.vm_dedicated, a.vm_size, a.vm_region, a.last_vm_snapshot_id,
            m.state AS machine_state, m.size AS machine_size, m.region AS machine_region,
            m.idle_stop_minutes AS machine_idle_stop_minutes,
            m.last_active_at AS machine_last_active_at,
            m.updated_at AS machine_updated_at,
            r.credits_per_hour AS rate_credits_per_hour
       FROM anima_instances a
       LEFT JOIN compute_machines m ON m.id = a.compute_machine_id AND m.state <> 'deleted'
       LEFT JOIN compute_rates r ON r.size = COALESCE(m.size, a.vm_size, 'small')
      WHERE a.id = $1 AND a.owner_user_id = $2`,
    [id, owner],
  )).rows[0];
  if (!row) throw new AnimaError('Anima not found', 'anima_not_found', 404);

  const hasMachine = Boolean(row.compute_machine_id && row.machine_state);
  const state = hasMachine ? String(row.machine_state) : 'unprovisioned';
  const idleSleepSeconds = Number(row.idle_sleep_seconds ?? 900);
  const idleStopMinutes = row.machine_idle_stop_minutes != null
    ? Number(row.machine_idle_stop_minutes)
    : idleSecondsToStopMinutes(idleSleepSeconds);
  const running = state === 'running' || state === 'creating' || state === 'starting';
  const rate = row.rate_credits_per_hour != null ? Number(row.rate_credits_per_hour) : null;

  return {
    hostMode: executionEngineToHostMode(row.execution_engine),
    executionEngine: String(row.execution_engine || 'auto'),
    computeMachineId: hasMachine ? String(row.compute_machine_id) : null,
    dedicated: row.vm_dedicated !== false,
    state,
    size: String(row.machine_size || row.vm_size || 'small'),
    region: String(row.machine_region || row.vm_region || 'eu-central-1'),
    idleSleepSeconds,
    idleStopMinutes,
    lastSnapshotId: row.last_vm_snapshot_id || null,
    lastActiveAt: row.machine_last_active_at || row.machine_updated_at || null,
    estHourlyCredits: running ? rate : 0,
  };
}

export async function getAnimaVmBootLog(db, ownerUserId, animaId, {
  computeSvc = compute,
  ensureWorkspace = ensurePersonalWorkspace,
} = {}) {
  const anima = await loadOwnedAnima(db, ownerUserId, animaId);
  if (!anima.compute_machine_id) {
    return { machineId: null, status: 'unprovisioned', log: '' };
  }
  const actor = { id: String(ownerUserId), kind: 'human' };
  const workspace = await resolveWorkspaceId(db, ownerUserId, anima, ensureWorkspace);
  const out = await computeSvc.getMachineBootLog(db, actor, anima.compute_machine_id, { workspace });
  return {
    machineId: String(anima.compute_machine_id),
    status: String(out?.status || out?.state || 'unknown'),
    log: typeof out === 'string' ? out : String(out?.log ?? out?.bootLog ?? ''),
  };
}

export async function provisionAnimaVm(db, ownerUserId, animaId, {
  size,
  region,
  idleSleepSeconds,
  dedicated,
  computeSvc = compute,
  ensureWorkspace = ensurePersonalWorkspace,
} = {}) {
  return withAnimaVmLock(db, animaId, async (txDb) => {
    const anima = await loadOwnedAnima(txDb, ownerUserId, animaId);
    const nextSize = size !== undefined ? String(size).trim() : String(anima.vm_size || 'small');
    if (!SAFE_SIZE_RE.test(nextSize)) throw new AnimaError('Invalid VM size', 'invalid_vm_size', 400);
    const nextRegion = region !== undefined ? String(region).trim() : String(anima.vm_region || 'eu-central-1');
    if (!SAFE_REGION_RE.test(nextRegion)) throw new AnimaError('Invalid VM region', 'invalid_vm_region', 400);
    const nextIdleSec = idleSleepSeconds !== undefined ? Number(idleSleepSeconds) : Number(anima.idle_sleep_seconds ?? 900);
    if (!Number.isInteger(nextIdleSec) || nextIdleSec < 60 || nextIdleSec > 86400) {
      throw new AnimaError('idleSleepSeconds must be between 60 and 86400', 'invalid_idle_sleep', 400);
    }
    const nextDedicated = dedicated !== undefined ? Boolean(dedicated) : (anima.vm_dedicated !== false);
    const idleStopMinutes = idleSecondsToStopMinutes(nextIdleSec);
    const actor = { id: String(ownerUserId), kind: 'human' };
    const workspace = await resolveWorkspaceId(txDb, ownerUserId, anima, ensureWorkspace);

    let machineId = anima.compute_machine_id || null;
    if (machineId) {
      const alive = (await txDb.query(
        `SELECT id, state FROM compute_machines WHERE id = $1 AND state NOT IN ('deleted', 'failed')`,
        [machineId],
      )).rows[0];
      if (!alive) machineId = null;
    }

    if (!machineId) {
      const created = await computeSvc.createMachine(txDb, actor, {
        workspace,
        name: `Anima: ${String(anima.name || 'Mind').slice(0, 60)}`,
        size: nextSize,
        purpose: 'cloud-agent',
        ...(anima.agent_identity_id ? { agentId: String(anima.agent_identity_id) } : {}),
        idempotencyKey: `anima-${anima.id}`,
        idleStopMinutes,
      });
      machineId = String(created.id);
    } else if (typeof computeSvc.setIdleStop === 'function') {
      await computeSvc.setIdleStop(txDb, actor, machineId, { idleStopMinutes, workspace }).catch(() => {});
    }

    await txDb.query(
      `UPDATE anima_instances
          SET compute_machine_id = $3,
              vm_dedicated = $4,
              vm_size = $5,
              vm_region = $6,
              idle_sleep_seconds = $7,
              updated_at = now()
        WHERE id = $1 AND owner_user_id = $2`,
      [anima.id, ownerUserId, machineId, nextDedicated, nextSize, nextRegion, nextIdleSec],
    );

    return getAnimaVmStatus(txDb, ownerUserId, anima.id);
  });
}

export async function startAnimaVm(db, ownerUserId, animaId, {
  computeSvc = compute,
  ensureWorkspace = ensurePersonalWorkspace,
} = {}) {
  return withAnimaVmLock(db, animaId, async (txDb) => {
    let anima = await loadOwnedAnima(txDb, ownerUserId, animaId);
    const actor = { id: String(ownerUserId), kind: 'human' };
    const workspace = await resolveWorkspaceId(txDb, ownerUserId, anima, ensureWorkspace);
    const idleStopMinutes = idleSecondsToStopMinutes(anima.idle_sleep_seconds ?? 900);

    let machineId = anima.compute_machine_id || null;
    let machineState = null;
    if (machineId) {
      const alive = (await txDb.query(
        `SELECT id, state FROM compute_machines WHERE id = $1 AND state NOT IN ('deleted', 'failed')`,
        [machineId],
      )).rows[0];
      if (alive) {
        machineState = String(alive.state);
      } else {
        machineId = null;
      }
    }

    if (!machineId) {
      const created = await computeSvc.createMachine(txDb, actor, {
        workspace,
        name: `Anima: ${String(anima.name || 'Mind').slice(0, 60)}`,
        size: String(anima.vm_size || 'small'),
        purpose: 'cloud-agent',
        ...(anima.agent_identity_id ? { agentId: String(anima.agent_identity_id) } : {}),
        idempotencyKey: `anima-${anima.id}`,
        idleStopMinutes,
      });
      machineId = String(created.id);
      machineState = String(created.state || 'creating');
      await txDb.query(
        `UPDATE anima_instances SET compute_machine_id = $3, updated_at = now() WHERE id = $1 AND owner_user_id = $2`,
        [anima.id, ownerUserId, machineId],
      );
    }

    if (machineState !== 'running') {
      await computeSvc.startMachine(txDb, actor, machineId, { workspace, injectSecrets: true });
    }
    return getAnimaVmStatus(txDb, ownerUserId, anima.id);
  });
}

export async function sleepAnimaVm(db, ownerUserId, animaId, {
  force = false,
  computeSvc = compute,
  ensureWorkspace = ensurePersonalWorkspace,
} = {}) {
  return withAnimaVmLock(db, animaId, async (txDb) => {
    const anima = await loadOwnedAnima(txDb, ownerUserId, animaId);
    if (!force) {
      const busy = (await txDb.query(
        `SELECT count(*)::int AS active_count
           FROM anima_wake_queue
          WHERE anima_id = $1 AND state IN ('waking', 'running')`,
        [anima.id],
      )).rows[0];
      if (Number(busy?.active_count || 0) > 0) {
        throw new AnimaError(
          'Anima is actively running a wake on this VM. Wait for it to finish or pass force: true.',
          'anima_vm_busy',
          409,
        );
      }
    }

    if (anima.compute_machine_id) {
      const actor = { id: String(ownerUserId), kind: 'human' };
      const workspace = await resolveWorkspaceId(txDb, ownerUserId, anima, ensureWorkspace);
      const stopRes = await computeSvc.stopMachine(txDb, actor, anima.compute_machine_id, { workspace });
      const snapId = stopRes?.snapshotId || stopRes?.lastSnapshotId || null;
      await txDb.query(
        `UPDATE anima_instances
            SET state = CASE WHEN state IN ('paused', 'archived') THEN state ELSE 'asleep' END,
                last_vm_snapshot_id = COALESCE($3, last_vm_snapshot_id),
                updated_at = now()
          WHERE id = $1 AND owner_user_id = $2`,
        [anima.id, ownerUserId, snapId],
      );
    } else {
      await txDb.query(
        `UPDATE anima_instances
            SET state = CASE WHEN state IN ('paused', 'archived') THEN state ELSE 'asleep' END,
                updated_at = now()
          WHERE id = $1 AND owner_user_id = $2`,
        [anima.id, ownerUserId],
      );
    }

    return getAnimaVmStatus(txDb, ownerUserId, anima.id);
  });
}

export async function syncAnimaVmIdleStop(db, ownerUserId, anima, {
  computeSvc = compute,
  ensureWorkspace = ensurePersonalWorkspace,
} = {}) {
  if (!anima?.compute_machine_id || typeof computeSvc.setIdleStop !== 'function') return;
  const actor = { id: String(ownerUserId), kind: 'human' };
  const workspace = await resolveWorkspaceId(db, ownerUserId, anima, ensureWorkspace);
  const idleStopMinutes = idleSecondsToStopMinutes(anima.idle_sleep_seconds ?? 900);
  await computeSvc.setIdleStop(db, actor, anima.compute_machine_id, { idleStopMinutes, workspace }).catch(() => {});
}
