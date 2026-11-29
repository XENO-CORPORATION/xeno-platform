/**
 * animaWakeWorker.js — 24/7 leader worker for XENO Anima (Item 10).
 *
 * Single-leader sweep every 10s (wired into `backgroundLeader.whenLeader` in index.js):
 *   1. Sweeps due `anima_triggers WHERE enabled AND next_run_at <= NOW()` (skipping paused/archived Animas),
 *      enqueues into `anima_wake_queue` respecting `overlap_policy` and `dedupe_key`, and advances `next_run_at`.
 *   2. Claims queued wakes under a lease (`FOR UPDATE SKIP LOCKED`), wakes the owner's Cloud Agent compute
 *      machine (`cloudAgent.ensureModelKey` + `compute.execMachine` running `xeno run --json` with the Anima's
 *      Mind + kept Soul context), records completion or fail-closed error, updates `last_wake_at` /
 *      `last_heartbeat_at`, and sends an inbox notification (`inbox.tell`).
 */
import crypto from 'node:crypto';
import * as compute from '../services/compute.js';
import * as cloudAgent from '../services/cloudAgent.js';
import { shellEnabledFor } from '../services/cloudShell.js';
import { ensurePersonalWorkspace } from '../services/personalWorkspace.js';
import { tell } from '../services/inbox.js';
import { computeNextRunAt } from '../services/animaService.js';

const LEASE_SECONDS = 300;
const WAKE_EXEC_TIMEOUT_MS = 10 * 60_000;
const ANIMA_PROMPT_DIR = '/home/xeno/.xeno-anima/wakes';

async function withTx(db, fn) {
  if (typeof db.connect !== 'function') return fn(db);
  const client = await db.connect();
  try {
    await client.query('BEGIN');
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

/**
 * Assemble the complete wake prompt from the Anima's Mind, kept & enabled Soul entries,
 * and the wake's own trigger/user prompt.
 */
export function buildAnimaWakePrompt(anima, soulEntries, wakePrompt) {
  const kept = (Array.isArray(soulEntries) ? soulEntries : []).filter((e) => e.state === 'kept' && e.enabled !== false);
  const memories = kept.filter((e) => e.entry_kind === 'memory');
  const skills = kept.filter((e) => e.entry_kind === 'skill');

  const lines = [
    `You are ${anima.name}${anima.role ? ` — ${anima.role}` : ''}, a 24/7 XENO Anima.`,
    `Autonomy mode: ${anima.autonomy_mode || 'within'}.`,
  ];
  if (anima.purpose) lines.push('', '## Purpose', String(anima.purpose));
  if (anima.rules_text) lines.push('', '## Rules', String(anima.rules_text));
  if (memories.length) {
    lines.push('', '## Soul Memories');
    for (const m of memories.slice(0, 40)) {
      lines.push(`- ${m.pinned ? '[PINNED] ' : ''}${m.title}${m.body ? `: ${m.body}` : ''}`);
    }
  }
  if (skills.length) {
    lines.push('', '## Earned Skills');
    for (const s of skills.slice(0, 25)) {
      lines.push(`- ${s.title}${s.body ? `: ${s.body}` : ''}`);
    }
  }
  lines.push('', '## Wake Task', String(wakePrompt || '').trim());
  return lines.join('\n').slice(0, 28_000);
}

/**
 * Sweep due triggers (`enabled = true AND next_run_at <= now`) for non-paused/non-archived Animas,
 * enqueue wakes respecting `overlap_policy` & `dedupe_key`, and advance `next_run_at`.
 */
export async function sweepDueTriggers(db, { now = new Date(), limit = 25 } = {}) {
  const nowDate = new Date(now);
  const nowIso = nowDate.toISOString();
  const capped = Math.min(Math.max(Number(limit) || 25, 1), 100);

  return withTx(db, async (tx) => {
    const { rows: due } = await tx.query(
      `SELECT t.*, a.name AS anima_name, a.state AS anima_state
         FROM anima_triggers t
         JOIN anima_instances a ON a.id = t.anima_id
        WHERE t.enabled = true
          AND t.next_run_at IS NOT NULL
          AND t.next_run_at <= $1::timestamptz
          AND a.state NOT IN ('paused', 'archived')
        ORDER BY t.next_run_at ASC, t.id ASC
        LIMIT $2
        FOR UPDATE OF t SKIP LOCKED`,
      [nowIso, capped],
    );

    let enqueued = 0;
    let skipped = 0;

    for (const t of due) {
      const dueIso = new Date(t.next_run_at).toISOString();
      const dedupeKey = `trigger:${t.id}:${dueIso}`;
      const activeCount = Number((await tx.query(
        `SELECT count(*)::int AS n FROM anima_wake_queue
          WHERE anima_id = $1 AND state IN ('queued', 'waking', 'running')`,
        [t.anima_id],
      )).rows[0]?.n || 0);

      const shouldSkip = (t.overlap_policy === 'skip' && activeCount > 0)
        || (t.overlap_policy === 'queue_one' && activeCount >= 2);

      if (shouldSkip) {
        skipped += 1;
      } else {
        const promptText = String(t.prompt_template || '').trim()
          || (t.kind === 'heartbeat'
            ? `Heartbeat check for ${t.anima_name}: review pending goals, inbox, and active work.`
            : `Scheduled trigger "${t.label || t.kind}" fired at ${dueIso}.`);
        const inserted = await tx.query(
          `INSERT INTO anima_wake_queue (anima_id, trigger_id, dedupe_key, source_kind, prompt, payload_json, state)
           VALUES ($1,$2,$3,$4,$5,$6::jsonb,'queued')
           ON CONFLICT (anima_id, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING
           RETURNING id`,
          [
            t.anima_id,
            t.id,
            dedupeKey,
            t.kind,
            promptText,
            JSON.stringify({ scheduledFor: dueIso, triggerLabel: t.label || t.kind }),
          ],
        );
        if (inserted.rows[0]) enqueued += 1;
        else skipped += 1;
      }

      let nextAt = null;
      try {
        nextAt = computeNextRunAt(t, nowDate);
      } catch (e) {
        console.error(`[AnimaWake] trigger ${t.id} schedule advance failed:`, e.message);
      }
      await tx.query(
        `UPDATE anima_triggers
            SET last_run_at = $2::timestamptz,
                next_run_at = $3::timestamptz,
                updated_at = now()
          WHERE id = $1`,
        [t.id, nowIso, nextAt ? nextAt.toISOString() : null],
      );
    }

    return { triggersProcessed: due.length, enqueued, skipped };
  });
}

/**
 * Reclaim expired leases (fail-closed, never double-running paid compute) and claim the next queued wake.
 */
export async function claimNextWake(db, { workerId = `anima:${process.pid}`, leaseSeconds = LEASE_SECONDS, now = new Date() } = {}) {
  const nowIso = new Date(now).toISOString();
  await db.query(
    `UPDATE anima_wake_queue
        SET state = 'failed',
            error_message = 'Worker lease expired before completion',
            lease_owner = NULL,
            lease_until = NULL,
            ended_at = $1::timestamptz
      WHERE state IN ('waking', 'running')
        AND lease_until IS NOT NULL
        AND lease_until < $1::timestamptz`,
    [nowIso],
  );

  const claimed = (await db.query(
    `UPDATE anima_wake_queue
        SET state = 'waking',
            lease_owner = $1,
            lease_until = $2::timestamptz + make_interval(secs => $3),
            started_at = COALESCE(started_at, $2::timestamptz)
      WHERE id = (
        SELECT q.id
          FROM anima_wake_queue q
          JOIN anima_instances a ON a.id = q.anima_id
         WHERE q.state = 'queued'
           AND a.state NOT IN ('paused', 'archived')
           AND NOT EXISTS (
             SELECT 1 FROM anima_wake_queue o
              WHERE o.anima_id = q.anima_id
                AND o.state IN ('waking', 'running')
           )
         ORDER BY q.created_at ASC
         LIMIT 1
         FOR UPDATE OF q SKIP LOCKED
      )
      RETURNING *`,
    [workerId, nowIso, Math.max(30, Number(leaseSeconds) || LEASE_SECONDS)],
  )).rows[0];

  return claimed || null;
}

async function resolveOwnerCloudMachine(db, actor, anima, { computeSvc, shellCheck, ensureWorkspace }) {
  if (!(await shellCheck(db, actor.id))) {
    throw Object.assign(new Error('Cloud Agent compute is not enabled for this account'), { code: 'cloud_agent_not_enabled' });
  }
  const ws = String((await ensureWorkspace(db, actor.id)).id);
  let machineId = anima.compute_machine_id || null;
  let machineState = null;

  if (machineId) {
    const existing = (await db.query(
      `SELECT id, state, workspace_id FROM compute_machines WHERE id = $1 AND state NOT IN ('deleted', 'failed')`,
      [machineId],
    )).rows[0];
    if (existing) {
      machineState = existing.state;
    } else {
      machineId = null;
    }
  }

  if (!machineId) {
    const cloud = (await db.query(
      `SELECT id, state FROM compute_machines
        WHERE created_by_user_id = $1 AND purpose = 'cloud-agent' AND workspace_id = $2
          AND state NOT IN ('deleted', 'failed')
        ORDER BY created_at LIMIT 1`,
      [actor.id, ws],
    )).rows[0];
    if (cloud) {
      machineId = cloud.id;
      machineState = cloud.state;
    } else {
      const created = await computeSvc.createMachine(db, actor, {
        workspace: ws,
        name: 'Cloud Agent',
        size: 'small',
        purpose: 'cloud-agent',
        idempotencyKey: 'xeno-cloud-agent',
      });
      machineId = created.id;
      machineState = created.state;
    }
  }

  if (machineState !== 'running') {
    await computeSvc.startMachine(db, actor, machineId, { workspace: ws });
  }
  return { machineId, workspaceId: ws };
}

/**
 * Execute one claimed wake on the owner's Cloud Agent compute machine, fail-closed on unavailability.
 */
export async function executeClaimedWake(db, wake, {
  computeSvc = compute,
  cloudAgentSvc = cloudAgent,
  shellCheck = shellEnabledFor,
  ensureWorkspace = ensurePersonalWorkspace,
  notifyFn = tell,
  now = new Date(),
} = {}) {
  const anima = (await db.query('SELECT * FROM anima_instances WHERE id = $1', [wake.anima_id])).rows[0];
  if (!anima || anima.state === 'paused' || anima.state === 'archived') {
    await db.query(
      `UPDATE anima_wake_queue
          SET state = 'refused', error_message = 'Anima is paused or archived',
              lease_owner = NULL, lease_until = NULL, ended_at = now()
        WHERE id = $1`,
      [wake.id],
    );
    return { ok: false, state: 'refused' };
  }

  const actor = { id: String(anima.owner_user_id), kind: 'human' };
  const soulEntries = (await db.query(
    `SELECT id, entry_kind, title, body, tags, state, pinned, enabled
       FROM anima_soul_entries WHERE anima_id = $1 AND state = 'kept' AND enabled = true
       ORDER BY pinned DESC, created_at DESC`,
    [anima.id],
  )).rows;

  const fullPrompt = buildAnimaWakePrompt(anima, soulEntries, wake.prompt);
  const promptFile = `${ANIMA_PROMPT_DIR}/${wake.id}.txt`;

  await db.query(
    `UPDATE anima_instances SET state = 'waking', updated_at = now()
      WHERE id = $1 AND state NOT IN ('paused', 'archived')`,
    [anima.id],
  );

  let machineId = anima.compute_machine_id || null;
  let workspaceId = null;

  try {
    const resolved = await resolveOwnerCloudMachine(db, actor, anima, { computeSvc, shellCheck, ensureWorkspace });
    machineId = resolved.machineId;
    workspaceId = resolved.workspaceId;

    await cloudAgentSvc.ensureModelKey(db, actor, machineId, workspaceId);

    await db.query(
      `UPDATE anima_wake_queue SET state = 'running' WHERE id = $1`,
      [wake.id],
    );
    await db.query(
      `UPDATE anima_instances SET state = 'awake', compute_machine_id = $2, updated_at = now()
        WHERE id = $1 AND state NOT IN ('paused', 'archived')`,
      [anima.id, machineId],
    );

    const modelArg = anima.model_pref && anima.model_pref !== 'auto' && /^[A-Za-z0-9._:/-]{1,100}$/.test(anima.model_pref)
      ? ['--model', anima.model_pref]
      : [];
    const argv = ['xeno', 'run', '--json', ...modelArg, '--prompt-file', promptFile];

    await computeSvc.execMachine(db, actor, machineId, {
      argv: ['mkdir', '-p', ANIMA_PROMPT_DIR],
      timeoutMs: 10_000,
      workspace: workspaceId,
    });
    await computeSvc.writeMachineFile(db, actor, machineId, {
      path: promptFile,
      content: fullPrompt,
      workspace: workspaceId,
    });

    let execRes;
    try {
      execRes = await computeSvc.execMachine(db, actor, machineId, {
        argv,
        timeoutMs: WAKE_EXEC_TIMEOUT_MS,
        workspace: workspaceId,
        env: { XENO_AGENT_HOME: '/home/xeno/.xeno-cloud-agent/.xeno' },
      });
    } finally {
      await computeSvc.execMachine(db, actor, machineId, {
        argv: ['rm', '-f', promptFile],
        timeoutMs: 10_000,
        workspace: workspaceId,
      }).catch(() => {});
    }

    let parsed = null;
    for (const line of String(execRes?.stdout || '').trim().split('\n').reverse()) {
      try { parsed = JSON.parse(line); break; } catch { /* scan backwards for JSON summary */ }
    }

    if (execRes?.timedOut || (execRes?.exitCode ?? 1) !== 0) {
      const errMsg = parsed?.error || (execRes?.timedOut ? 'Wake execution timed out' : String(execRes?.stderr || execRes?.stdout || 'Anima run exited with error').slice(-600));
      throw Object.assign(new Error(errMsg), { code: execRes?.timedOut ? 'wake_timeout' : 'wake_exec_failed' });
    }

    const summary = String(parsed?.answer || parsed?.summary || execRes?.stdout || 'Completed').trim().slice(0, 4000);
    const runRef = parsed?.session_id ? String(parsed.session_id).slice(0, 120) : `mch:${machineId}`;
    const endedIso = new Date(now).toISOString();

    await db.query(
      `UPDATE anima_wake_queue
          SET state = 'completed',
              run_ref = $2,
              result_summary = $3,
              error_message = NULL,
              lease_owner = NULL,
              lease_until = NULL,
              ended_at = $4::timestamptz
        WHERE id = $1`,
      [wake.id, runRef, summary, endedIso],
    );
    await db.query(
      `UPDATE anima_instances
          SET state = CASE WHEN state IN ('waking', 'awake') THEN 'asleep' ELSE state END,
              last_wake_at = $2::timestamptz,
              last_heartbeat_at = CASE WHEN $3 = 'heartbeat' THEN $2::timestamptz ELSE last_heartbeat_at END,
              compute_machine_id = COALESCE(compute_machine_id, $4),
              updated_at = now()
        WHERE id = $1`,
      [anima.id, endedIso, String(wake.source_kind || ''), machineId],
    );

    await notifyFn(db, {
      userId: anima.owner_user_id,
      source: 'anima',
      kind: 'run_finished',
      ref: `/workspace/anima/${anima.id}`,
      title: `${anima.name} finished its wake`,
      detail: summary.slice(0, 300),
      dedupeKey: `anima-wake-ok:${wake.id}`,
    });

    return { ok: true, state: 'completed', summary, runRef };
  } catch (error) {
    const safeError = String(error?.message || 'Anima wake failed').slice(0, 600);
    const endedIso = new Date(now).toISOString();

    await db.query(
      `UPDATE anima_wake_queue
          SET state = 'failed',
              error_message = $2,
              lease_owner = NULL,
              lease_until = NULL,
              ended_at = $3::timestamptz
        WHERE id = $1`,
      [wake.id, safeError, endedIso],
    );
    await db.query(
      `UPDATE anima_instances
          SET state = CASE WHEN state IN ('waking', 'awake') THEN 'asleep' ELSE state END,
              updated_at = now()
        WHERE id = $1`,
      [anima.id],
    );

    await notifyFn(db, {
      userId: anima.owner_user_id,
      source: 'anima',
      kind: 'run_failed',
      ref: `/workspace/anima/${anima.id}`,
      title: `${anima.name} could not complete its wake`,
      detail: safeError.slice(0, 300),
      dedupeKey: `anima-wake-fail:${wake.id}`,
    });

    return { ok: false, state: 'failed', error: safeError };
  }
}

/** One full worker pass: sweep due triggers, then claim & run up to `limit` queued wakes. */
export async function runAnimaWakeSweep(db, { limit = 5, workerId = `anima:${process.pid}`, ...deps } = {}) {
  const scheduled = await sweepDueTriggers(db, { now: deps.now });
  let executed = 0;
  let failed = 0;
  for (let i = 0; i < limit; i += 1) {
    const wake = await claimNextWake(db, { workerId, now: deps.now });
    if (!wake) break;
    const outcome = await executeClaimedWake(db, wake, deps);
    if (outcome.ok) executed += 1;
    else failed += 1;
  }
  return { ...scheduled, executed, failed };
}

/**
 * Start the 24/7 XENO Anima leader worker (10s interval by default).
 * Must be called inside `backgroundLeader.whenLeader(...)` in src/server/index.js.
 */
export function startAnimaWakeWorker(db, { intervalMs = 10_000 } = {}) {
  let busy = false;
  const workerId = `anima:${process.pid}:${crypto.randomBytes(4).toString('hex')}`;
  const tick = async () => {
    if (busy) return;
    busy = true;
    try {
      const r = await runAnimaWakeSweep(db, { workerId });
      if (r.enqueued || r.executed || r.failed) {
        console.log(`[AnimaWake] triggers=${r.triggersProcessed} enqueued=${r.enqueued} executed=${r.executed} failed=${r.failed}`);
      }
    } catch (e) {
      console.error('[AnimaWake] sweep failed:', e.message);
    } finally {
      busy = false;
    }
  };
  const timer = setInterval(tick, intervalMs);
  timer.unref?.();
  console.log(`[AnimaWake] 24/7 worker started (every ${Math.round(intervalMs / 1000)}s)`);
  return () => clearInterval(timer);
}
