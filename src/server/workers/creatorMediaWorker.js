/**
 * XENO Creator — Durable Postgres-Leased Media-Engine Worker.
 *
 * Replaces in-memory `setTimeout` stage simulation with a crash-safe, multi-replica-safe
 * durable queue over `creator_stage_jobs` + scheduled `creator_publications`:
 *   - Claims jobs atomically via `FOR UPDATE SKIP LOCKED` with a 300 s lease (renewed mid-stage).
 *   - Enforces real per-stage Credit Ledger v2 reserve (`holdV2`) -> heartbeat (`extendHoldV2`)
 *     -> actual usage settlement (`settleHoldV2`, automatically releasing unspent reserve)
 *     -> automatic refund (`voidHoldV2`) on failure or cancellation.
 *   - Supports real cancellation (`AbortController` aborts in-flight XENO API / FFmpeg child processes
 *     and calls `mediaGateway.cancel(provider_job_id)` if an upstream video job is active).
 *   - Supports automatic exponential backoff retries up to `max_attempts` before transitioning
 *     to `dead_letter` (with explicit error code/message surfaced to UI and 1-click per-stage retry).
 *   - Executes due scheduled publications (`creator_publications.state = 'scheduled' AND scheduled_for <= now()`).
 */
import crypto from 'node:crypto';
import { BLUEPRINTS, QUALITY_MULTIPLIER, bpPubIndex, gateSetFor } from '../services/creatorBlueprints.js';
import { executeCreatorStage } from '../services/creatorStageExecutors.js';
import { refreshRunMediaSummary } from '../services/creatorMediaStore.js';
import { artifactStorage } from '../services/artifactStorage.js';
import { mediaGateway } from '../utils/mediaGenerationGateway.js';
import {
  MICRO_PER_CREDIT,
  extendHoldV2,
  holdV2,
  settleHoldV2,
  voidHoldV2,
} from '../utils/creditLedgerV2.js';

const clock = () => new Date().toTimeString().slice(0, 8);
const utcDateStr = () => new Date().toISOString().slice(0, 10);
const utcMonthKey = () => new Date().toISOString().slice(0, 7);

// Active in-process AbortControllers for immediate cancellation of running stage jobs
const runningAbortControllers = new Map(); // jobId -> { runId, controller }
const runAbortMap = new Map();             // runId -> Set<AbortController>
const wakeListeners = new Set();

export function abortLocalRunJobs(runId) {
  const set = runAbortMap.get(runId);
  if (set) {
    for (const ctrl of set) {
      try { ctrl.abort(); } catch { /* ignore */ }
    }
  }
}

export function wakeCreatorWorker() {
  for (const fn of wakeListeners) {
    try { fn(); } catch { /* ignore */ }
  }
}

function registerAbort(jobId, runId, controller) {
  runningAbortControllers.set(jobId, { runId, controller });
  let set = runAbortMap.get(runId);
  if (!set) {
    set = new Set();
    runAbortMap.set(runId, set);
  }
  set.add(controller);
}

function unregisterAbort(jobId, runId, controller) {
  runningAbortControllers.delete(jobId);
  const set = runAbortMap.get(runId);
  if (set) {
    set.delete(controller);
    if (set.size === 0) runAbortMap.delete(runId);
  }
}

function estimateStageCredits(bp, stage, run, quality = 'studio') {
  const mult = QUALITY_MULTIPLIER[quality] || QUALITY_MULTIPLIER.studio;
  const durRatio = bp.defaultMinutes > 0
    ? Math.max(0.4, Number(run.targetMinutes || bp.defaultMinutes) / bp.defaultMinutes)
    : 1;
  let base = Number(stage.creditsEst || 0.2);
  if (run.skipVideo && stage.code === bp.optionalVideoCode) base *= 0.45;
  if (stage.kind === 'loc') base *= Math.max(0.5, (run.langs?.length || 1) - 1);
  return Math.max(0.05, +(base * durRatio * mult).toFixed(4));
}

function isRetryableError(err) {
  if (!err) return false;
  if (err.code === 'aborted') return false;
  if (['INSUFFICIENT_CREDITS', 'QUOTA_EXCEEDED', 'ACCOUNT_FROZEN', 'tts_not_configured', 'image_not_configured', 'video_not_configured'].includes(err.code)) return false;
  if ([400, 401, 402, 403, 404, 422].includes(Number(err.status))) return false;
  return true;
}

/**
 * Enqueue a single durable stage job in Postgres (idempotent per active `(run_id, stage_index)`).
 */
export async function enqueueCreatorStageJob(db, {
  workspaceId,
  runId,
  ownerUserId,
  stageIndex,
  stageCode,
  stageKind,
  attempt = 1,
  maxAttempts = 3,
  payload = {},
}) {
  const id = `csj_${crypto.randomBytes(6).toString('hex')}`;
  const { rows } = await db.query(
    `INSERT INTO creator_stage_jobs (
       id, workspace_id, run_id, owner_user_id, stage_index, stage_code, stage_kind,
       attempt, max_attempts, state, payload_json
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'queued',$10::jsonb)
     ON CONFLICT (run_id, stage_index) WHERE state IN ('queued', 'running')
     DO UPDATE SET updated_at = now()
     RETURNING *`,
    [id, workspaceId, runId, ownerUserId, stageIndex, stageCode, stageKind, attempt, maxAttempts, JSON.stringify(payload || {})],
  );
  wakeCreatorWorker();
  return rows[0];
}

/**
 * Execute one claimed `creator_stage_jobs` row with full credit reserve/settle/refund,
 * R2 artifact persistence, live SSE telemetry, cancellation, and retry/dead-letter handling.
 */
async function processClaimedStageJob(db, job, hooks = {}) {
  const {
    emitEvent,
    logActivity,
    storage = artifactStorage(),
  } = hooks;

  const controller = new AbortController();
  registerAbort(job.id, job.run_id, controller);

  let holdId = job.hold_id || null;
  let holdActive = false;
  let heartbeatTimer = null;
  const payloadOpts = job.payload_json || {};
  const skipCreditDebit = Boolean(payloadOpts.skipCreditDebit);

  const safeEmit = async (ev) => {
    if (typeof emitEvent === 'function') {
      await emitEvent(db, job.workspace_id, ev).catch(() => {});
    }
  };
  const safeActivity = async (who, text, ref) => {
    if (typeof logActivity === 'function') {
      await logActivity(db, job.workspace_id, who, text, ref).catch(() => {});
    }
  };

  try {
    // Load latest workspace, run, and channel
    const [wsRes, runRes] = await Promise.all([
      db.query(`SELECT * FROM creator_workspaces WHERE id = $1`, [job.workspace_id]),
      db.query(`SELECT * FROM creator_runs WHERE id = $1 AND workspace_id = $2`, [job.run_id, job.workspace_id]),
    ]);
    const wsRow = wsRes.rows[0];
    const runRow = runRes.rows[0];
    if (!wsRow || !runRow) {
      await db.query(`UPDATE creator_stage_jobs SET state = 'cancelled', finished_at = now(), updated_at = now() WHERE id = $1`, [job.id]);
      return;
    }

    const bp = BLUEPRINTS[runRow.blueprint_id];
    const stage = bp?.stages?.[job.stage_index];
    if (!bp || !stage) {
      await db.query(`UPDATE creator_stage_jobs SET state = 'dead_letter', error_code = 'invalid_stage', error_message = 'Unknown blueprint or stage', finished_at = now(), updated_at = now() WHERE id = $1`, [job.id]);
      return;
    }

    // Check cancellation before starting
    if (job.cancel_requested_at || runRow.cancel_requested_at) {
      await db.query(`UPDATE creator_stage_jobs SET state = 'cancelled', finished_at = now(), updated_at = now() WHERE id = $1`, [job.id]);
      return;
    }

    const pubIndex = bpPubIndex(runRow.blueprint_id);
    const stagesArr = Array.isArray(runRow.stages_json) ? [...runRow.stages_json] : bp.stages.map(() => 'queued');
    const gatesObj = { ...(runRow.gates_json || {}) };
    const logArr = Array.isArray(runRow.log_json) ? [...runRow.log_json] : [];

    // Publish stage always pauses at human-only Publish Gate until pub_ok=true
    if (job.stage_index === pubIndex && !runRow.pub_ok) {
      stagesArr[job.stage_index] = 'waiting';
      gatesObj[job.stage_index] = { state: 'open', kind: 'publish' };
      logArr.push({ k: 'gate', n: job.stage_index });
      await db.query(
        `UPDATE creator_runs
            SET stages_json = $2::jsonb, gates_json = $3::jsonb, log_json = $4::jsonb,
                active_stage_job_id = NULL, updated_at = now()
          WHERE id = $1`,
        [runRow.id, JSON.stringify(stagesArr), JSON.stringify(gatesObj), JSON.stringify(logArr.slice(-80))],
      );
      await db.query(
        `UPDATE creator_stage_jobs
            SET state = 'succeeded', progress = 1, step_label = 'Awaiting human publish approval',
                finished_at = now(), updated_at = now()
          WHERE id = $1`,
        [job.id],
      );
      await safeEmit({ type: 'gate_opened', runId: runRow.id, stage: stage.code, progress: 1, msg: 'Review & publish needs your approval' });
      return;
    }

    const chRes = await db.query(`SELECT * FROM creator_channels WHERE id = $1 AND workspace_id = $2`, [runRow.channel_id, job.workspace_id]);
    const chRow = chRes.rows[0];
    if (!chRow) throw Object.assign(new Error('Channel deleted'), { code: 'channel_missing', status: 404 });
    const channel = {
      id: chRow.id,
      workspaceId: chRow.workspace_id,
      name: chRow.name,
      niche: chRow.niche,
      tagline: chRow.tagline,
      audience: chRow.audience,
      tone: chRow.tone,
      visualStyle: chRow.visual_style,
      voice: chRow.voice,
      primaryLang: chRow.primary_lang,
      langs: Array.isArray(chRow.langs_json) ? chRow.langs_json : [chRow.primary_lang || 'en'],
      compliance: chRow.compliance_json || { banned: [] },
      persona: chRow.persona_json || null,
      budget: chRow.budget_json || { dailyCap: 50, spentToday: 0, monthlyCap: 400, spentMonth: 0 },
    };
    const run = {
      id: runRow.id,
      workspaceId: runRow.workspace_id,
      channelId: runRow.channel_id,
      blueprintId: runRow.blueprint_id,
      title: runRow.title,
      topic: runRow.topic,
      angle: runRow.angle,
      targetMinutes: Number(runRow.target_minutes || 0),
      opening: runRow.opening,
      langs: Array.isArray(runRow.langs_json) ? runRow.langs_json : ['en'],
      skipVideo: Boolean(runRow.skip_video),
      sponsor: Boolean(runRow.sponsor),
      edits: runRow.edits_json || {},
      revisionHistory: Array.isArray(runRow.revision_history_json) ? runRow.revision_history_json : [],
      tags: Array.isArray(runRow.tags_json) ? runRow.tags_json : [],
      summary: runRow.summary || '',
    };

    // Reserve per-stage credits atomically via Credit Ledger v2 hold (`holdV2`)
    const engine = wsRow.engine_json || {};
    const estCredits = estimateStageCredits(bp, stage, run, engine.quality || 'studio');
    const reserveMicro = Math.max(10_000, Math.round(estCredits * MICRO_PER_CREDIT));

    if (!skipCreditDebit) {
      holdId = holdId || `creator:hold:${run.id}:${stage.code}:a${job.attempt}`;
      try {
        await holdV2(db, job.owner_user_id, {
          holdId,
          amountMicro: reserveMicro,
          surface: 'xeno_creator',
          operation: `stage:${bp.id}:${stage.kind}`,
          expiresInSeconds: 900,
        });
        holdActive = true;
        await db.query(
          `UPDATE creator_stage_jobs SET hold_id = $2, reserved_micro = $3, updated_at = now() WHERE id = $1`,
          [job.id, holdId, reserveMicro],
        );
      } catch (e) {
        const err = new Error(
          e.code === 'INSUFFICIENT_CREDITS'
            ? `Not enough credits to run Stage ${stage.code} (${stage.name}, needs ~${estCredits.toFixed(2)} credits).`
            : e.message || 'Credit hold refused',
        );
        err.code = e.code || 'credit_hold_failed';
        err.status = 402;
        throw err;
      }
    }

    // Mark stage running in creator_runs + open log entry
    stagesArr[job.stage_index] = 'running';
    for (const entry of logArr) { if (entry.k === 'stage') entry.open = false; }
    const stageEntry = { k: 'stage', n: job.stage_index, steps: [], open: true };
    logArr.push(stageEntry);
    await db.query(
      `UPDATE creator_runs
          SET stages_json = $2::jsonb, log_json = $3::jsonb, active_stage_job_id = $4,
              error = NULL, updated_at = now()
        WHERE id = $1`,
      [run.id, JSON.stringify(stagesArr), JSON.stringify(logArr.slice(-80)), job.id],
    );
    await safeEmit({ type: 'stage_started', runId: run.id, stage: stage.code, progress: 0.02, msg: stage.name });

    // Lease & credit-hold heartbeat every 45 s during long stages (image/video/FFmpeg render)
    heartbeatTimer = setInterval(() => {
      void db.query(
        `SELECT cancel_requested_at FROM creator_stage_jobs WHERE id = $1`,
        [job.id],
      ).then(({ rows }) => {
        if (rows[0]?.cancel_requested_at) controller.abort();
      }).catch(() => {});
      void db.query(
        `UPDATE creator_stage_jobs SET lease_expires_at = now() + interval '300 seconds', updated_at = now() WHERE id = $1 AND state = 'running'`,
        [job.id],
      ).catch(() => {});
      if (holdActive && holdId) {
        void extendHoldV2(db, job.owner_user_id, holdId, 900).catch(() => {});
      }
    }, 45_000);

    const onStep = async (stepLabel, fraction = 0.5) => {
      // Check DB cancel flag at every progress tick
      const chk = await db.query(`SELECT cancel_requested_at FROM creator_stage_jobs WHERE id = $1`, [job.id]);
      if (chk.rows[0]?.cancel_requested_at) {
        controller.abort();
        const err = new Error('Stage cancelled by user');
        err.code = 'aborted';
        throw err;
      }
      const clamped = Math.max(0, Math.min(1, Number(fraction) || 0));
      stageEntry.steps.push({ t: String(stepLabel), time: clock() });
      await db.query(
        `UPDATE creator_stage_jobs SET progress = $2, step_label = $3, updated_at = now() WHERE id = $1`,
        [job.id, clamped, String(stepLabel).slice(0, 240)],
      );
      await db.query(
        `UPDATE creator_runs SET log_json = $2::jsonb, updated_at = now() WHERE id = $1`,
        [run.id, JSON.stringify(logArr.slice(-80))],
      );
      await safeEmit({
        type: 'progress',
        runId: run.id,
        stage: stage.code,
        done: Math.max(1, Math.round(clamped * 100)),
        total: 100,
        progress: clamped,
        msg: String(stepLabel),
      });
    };

    const onProviderJobId = async (providerJobId) => {
      await db.query(`UPDATE creator_stage_jobs SET provider_job_id = $2, updated_at = now() WHERE id = $1`, [job.id, String(providerJobId)]);
    };

    // Execute the REAL stage work!
    const result = await executeCreatorStage({
      db,
      workspaceId: job.workspace_id,
      run,
      channel,
      bp,
      stage,
      engine,
      attempt: job.attempt,
      signal: controller.signal,
      onStep,
      onProviderJobId,
      storage,
      options: payloadOpts,
    });

    // Re-check cancellation before committing results
    const postCheck = await db.query(`SELECT cancel_requested_at, provider_job_id FROM creator_stage_jobs WHERE id = $1`, [job.id]);
    if (controller.signal.aborted || postCheck.rows[0]?.cancel_requested_at) {
      const err = new Error('Stage cancelled by user');
      err.code = 'aborted';
      throw err;
    }

    // Settle actual credit usage (automatically releases unused reserve back to wallet!)
    const actualCredits = Math.max(0, +Number(result.usage?.credits ?? 0).toFixed(4));
    const actualMicro = Math.round(actualCredits * MICRO_PER_CREDIT);
    if (!skipCreditDebit && holdActive && holdId) {
      await settleHoldV2(db, job.owner_user_id, holdId, actualMicro, {
        model: result.usage?.model || engine.textModel || 'xeno-creator',
        provider: 'xeno',
        inputTokens: result.usage?.inputTokens || 0,
        outputTokens: result.usage?.outputTokens || 0,
        dimensions: {
          surface: 'xeno_creator',
          workspace_id: job.workspace_id,
          run_id: run.id,
          blueprint: bp.id,
          stage_code: stage.code,
          attempt: job.attempt,
        },
      });
      holdActive = false;
    }

    // Roll actual settled spend onto workspace, channel, and run
    if (actualCredits > 0) {
      await db.query(
        `UPDATE creator_workspaces
            SET spent_today = CASE WHEN spent_today_date = $3::date THEN spent_today + $2 ELSE $2 END,
                spent_today_date = $3::date,
                spent_month = CASE WHEN spent_month_key = $4 THEN spent_month + $2 ELSE $2 END,
                spent_month_key = $4,
                updated_at = now()
          WHERE id = $1`,
        [job.workspace_id, actualCredits, utcDateStr(), utcMonthKey()],
      );
      const nextChBudget = {
        dailyCap: Number(channel.budget.dailyCap ?? 50),
        monthlyCap: Number(channel.budget.monthlyCap ?? 400),
        spentToday: +(Number(channel.budget.spentToday || 0) + actualCredits).toFixed(4),
        spentMonth: +(Number(channel.budget.spentMonth || 0) + actualCredits).toFixed(4),
      };
      await db.query(
        `UPDATE creator_channels
            SET budget_json = $3::jsonb, budget_day_date = $4::date, budget_month_key = $5, updated_at = now()
          WHERE id = $1 AND workspace_id = $2`,
        [channel.id, job.workspace_id, JSON.stringify(nextChBudget), utcDateStr(), utcMonthKey()],
      );
    }

    // Refresh compact R2 media summary on creator_runs & emit artifact arrival events
    await refreshRunMediaSummary(db, job.workspace_id, run.id);
    const primaryArtifactId = result.mediaObjectIds?.[0] || null;
    if (primaryArtifactId) {
      await safeEmit({
        type: 'artifact_ready',
        runId: run.id,
        stage: stage.code,
        artifactId: primaryArtifactId,
        costDelta: actualCredits,
        msg: `${stage.name} artifacts saved to R2 (${result.mediaObjectIds.length})`,
      });
    }

    const fin = result.fin || (stage.code === bp.optionalVideoCode && run.skipVideo ? 'skipped' : 'passed');
    const latestRun = (await db.query(`SELECT artifacts_json, summary, tags_json FROM creator_runs WHERE id = $1`, [run.id])).rows[0];
    const nextArtifacts = { ...(latestRun?.artifacts_json || {}), [stage.code]: result.artifact };
    const nextSummary = result.runPatch?.summary ?? latestRun?.summary ?? run.summary;
    const nextTags = result.runPatch?.tags ?? latestRun?.tags_json ?? run.tags;

    const gates = gateSetFor(run.blueprintId, wsRow.gate_mode);
    const pausesAtGate = gates.has(job.stage_index) && job.stage_index !== pubIndex && fin !== 'failed';

    if (fin === 'failed') {
      stagesArr[job.stage_index] = 'failed';
      await db.query(
        `UPDATE creator_runs
            SET stages_json = $2::jsonb, log_json = $3::jsonb, artifacts_json = $4::jsonb,
                credits_used = credits_used + $5, summary = $6, tags_json = $7::jsonb,
                active_stage_job_id = NULL, error = $8, updated_at = now()
          WHERE id = $1`,
        [run.id, JSON.stringify(stagesArr), JSON.stringify(logArr.slice(-80)), JSON.stringify(nextArtifacts), actualCredits, nextSummary, JSON.stringify(nextTags), `Stage ${stage.code} QA failed`],
      );
      await db.query(
        `UPDATE creator_stage_jobs
            SET state = 'dead_letter', progress = 1, settled_micro = $2, actual_credits = $3,
                result_summary_json = $4::jsonb, error_code = 'qa_failed', error_message = $5,
                finished_at = now(), updated_at = now()
          WHERE id = $1`,
        [job.id, actualMicro, actualCredits, JSON.stringify(result.artifact || {}), result.artifact?.qa?.summary || 'Media QA gate failed'],
      );
      await safeEmit({ type: 'stage_failed', runId: run.id, stage: stage.code, costDelta: actualCredits, error: result.artifact?.qa?.summary || 'Media QA failed' });
      return;
    }

    if (pausesAtGate) {
      stagesArr[job.stage_index] = 'waiting';
      gatesObj[job.stage_index] = { state: 'open', fin };
      logArr.push({ k: 'gate', n: job.stage_index });
      await db.query(
        `UPDATE creator_runs
            SET stages_json = $2::jsonb, gates_json = $3::jsonb, log_json = $4::jsonb,
                artifacts_json = $5::jsonb, credits_used = credits_used + $6,
                summary = $7, tags_json = $8::jsonb, active_stage_job_id = NULL, updated_at = now()
          WHERE id = $1`,
        [run.id, JSON.stringify(stagesArr), JSON.stringify(gatesObj), JSON.stringify(logArr.slice(-80)), JSON.stringify(nextArtifacts), actualCredits, nextSummary, JSON.stringify(nextTags)],
      );
      await db.query(
        `UPDATE creator_stage_jobs
            SET state = 'succeeded', progress = 1, step_label = 'Waiting for human gate approval',
                settled_micro = $2, actual_credits = $3, result_summary_json = $4::jsonb,
                finished_at = now(), updated_at = now()
          WHERE id = $1`,
        [job.id, actualMicro, actualCredits, JSON.stringify(result.artifact || {})],
      );
      await safeEmit({ type: 'gate_opened', runId: run.id, stage: stage.code, progress: 1, costDelta: actualCredits, msg: `${stage.name} needs your approval` });
      return;
    }

    // Stage completed cleanly without pausing at a gate -> advance to next stage!
    stagesArr[job.stage_index] = fin;
    await db.query(
      `UPDATE creator_runs
          SET stages_json = $2::jsonb, log_json = $3::jsonb, artifacts_json = $4::jsonb,
              credits_used = credits_used + $5, summary = $6, tags_json = $7::jsonb,
              active_stage_job_id = NULL, updated_at = now()
        WHERE id = $1`,
      [run.id, JSON.stringify(stagesArr), JSON.stringify(logArr.slice(-80)), JSON.stringify(nextArtifacts), actualCredits, nextSummary, JSON.stringify(nextTags)],
    );
    await db.query(
      `UPDATE creator_stage_jobs
          SET state = 'succeeded', progress = 1, step_label = 'Completed',
              settled_micro = $2, actual_credits = $3, result_summary_json = $4::jsonb,
              finished_at = now(), updated_at = now()
        WHERE id = $1`,
      [job.id, actualMicro, actualCredits, JSON.stringify(result.artifact || {})],
    );
    await safeEmit({ type: 'stage_done', runId: run.id, stage: stage.code, progress: 1, costDelta: actualCredits, msg: `${stage.name} · ${fin}` });

    const nextIdx = job.stage_index + 1;
    if (nextIdx >= bp.stages.length) {
      await safeActivity('engine', `Production complete · ${run.title || run.topic}`, run.id);
      await safeEmit({ type: 'run_done', runId: run.id, msg: 'Production complete' });
    } else {
      const nextStage = bp.stages[nextIdx];
      await enqueueCreatorStageJob(db, {
        workspaceId: job.workspace_id,
        runId: run.id,
        ownerUserId: job.owner_user_id,
        stageIndex: nextIdx,
        stageCode: nextStage.code,
        stageKind: nextStage.kind,
        attempt: 1,
        payload: payloadOpts,
      });
    }
  } catch (err) {
    // Refund/void any active credit hold automatically on cancel or failure!
    if (holdActive && holdId) {
      await voidHoldV2(db, job.owner_user_id, holdId).catch((e) => console.error('[creator-worker] voidHoldV2:', e.message));
      holdActive = false;
    }

    // Cancel any live upstream gateway video job cleanly
    const curRow = (await db.query(`SELECT provider_job_id, cancel_requested_at FROM creator_stage_jobs WHERE id = $1`, [job.id])).rows[0];
    if (curRow?.provider_job_id && (err.code === 'aborted' || curRow.cancel_requested_at)) {
      await mediaGateway.cancel(curRow.provider_job_id).catch(() => {});
    }

    if (err.code === 'aborted' || curRow?.cancel_requested_at) {
      await db.query(
        `UPDATE creator_stage_jobs
            SET state = 'cancelled', step_label = 'Cancelled by user', error_code = 'cancelled',
                finished_at = now(), updated_at = now()
          WHERE id = $1`,
        [job.id],
      );
      await db.query(
        `UPDATE creator_runs SET active_stage_job_id = NULL, updated_at = now() WHERE id = $1`,
        [job.run_id],
      );
      await safeEmit({ type: 'run_stopped', runId: job.run_id, stage: job.stage_code, msg: 'Stage cancelled · reserved credits refunded' });
      return;
    }

    const canRetry = isRetryableError(err) && job.attempt < job.max_attempts;
    if (canRetry) {
      const backoffSec = Math.min(120, 5 * (3 ** (job.attempt - 1)));
      await db.query(
        `UPDATE creator_stage_jobs
            SET state = 'failed', error_code = $2, error_message = $3, finished_at = now(), updated_at = now()
          WHERE id = $1`,
        [job.id, String(err.code || 'stage_error').slice(0, 64), String(err.message || 'Stage failed').slice(0, 500)],
      );
      const nextId = `csj_${crypto.randomBytes(6).toString('hex')}`;
      await db.query(
        `INSERT INTO creator_stage_jobs (
           id, workspace_id, run_id, owner_user_id, stage_index, stage_code, stage_kind,
           attempt, max_attempts, state, payload_json, next_attempt_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'queued',$10::jsonb, now() + ($11 || ' seconds')::interval)
         ON CONFLICT (run_id, stage_index) WHERE state IN ('queued', 'running') DO NOTHING`,
        [nextId, job.workspace_id, job.run_id, job.owner_user_id, job.stage_index, job.stage_code, job.stage_kind, job.attempt + 1, job.max_attempts, JSON.stringify(payloadOpts), String(backoffSec)],
      );
      await safeEmit({
        type: 'stage_retrying',
        runId: job.run_id,
        stage: job.stage_code,
        msg: `Retry ${job.attempt + 1}/${job.max_attempts} scheduled in ${backoffSec}s (${err.message})`,
      });
    } else {
      await db.query(
        `UPDATE creator_stage_jobs
            SET state = 'dead_letter', error_code = $2, error_message = $3, finished_at = now(), updated_at = now()
          WHERE id = $1`,
        [job.id, String(err.code || 'dead_letter').slice(0, 64), String(err.message || 'Stage failed').slice(0, 500)],
      );
      // Mark run stage failed + surface actionable error
      const rRow = (await db.query(`SELECT stages_json, log_json FROM creator_runs WHERE id = $1`, [job.run_id])).rows[0];
      if (rRow) {
        const st = Array.isArray(rRow.stages_json) ? [...rRow.stages_json] : [];
        if (job.stage_index < st.length) st[job.stage_index] = 'failed';
        const lg = Array.isArray(rRow.log_json) ? [...rRow.log_json] : [];
        lg.push({ k: 'engine', text: `Stage ${job.stage_code} failed: ${err.message}. Reserved credits refunded. Click Retry Stage to resume.` });
        await db.query(
          `UPDATE creator_runs
              SET stages_json = $2::jsonb, log_json = $3::jsonb, active_stage_job_id = NULL,
                  error = $4, updated_at = now()
            WHERE id = $1`,
          [job.run_id, JSON.stringify(st), JSON.stringify(lg.slice(-80)), String(err.message || 'Stage failed').slice(0, 500)],
        );
      }
      await safeActivity('engine', `Stage ${job.stage_code} failed · ${err.message}`, job.run_id);
      await safeEmit({ type: 'stage_failed', runId: job.run_id, stage: job.stage_code, error: String(err.message || 'Stage failed') });
    }
  } finally {
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    unregisterAbort(job.id, job.run_id, controller);
  }
}

/**
 * Claim and execute up to `limit` queued or expired-lease stage jobs, plus due scheduled publications.
 * Exposed directly for deterministic test execution as well as the continuous worker loop.
 */
export async function runCreatorWorkerBatch(db, hooks = {}) {
  const limit = Math.max(1, Math.min(Number(hooks.limit || 2), 6));
  const leaseOwner = `cw_${process.pid}_${crypto.randomBytes(3).toString('hex')}`;

  // Claim queued stage jobs (or stale running jobs whose lease expired after a crash)
  const { rows: claimed } = await db.query(
    `UPDATE creator_stage_jobs
        SET state = 'running',
            lease_owner = $1,
            lease_expires_at = now() + interval '300 seconds',
            started_at = COALESCE(started_at, now()),
            updated_at = now()
      WHERE id IN (
        SELECT id FROM creator_stage_jobs
         WHERE (state = 'queued' AND next_attempt_at <= now())
            OR (state = 'running' AND lease_expires_at IS NOT NULL AND lease_expires_at < now())
         ORDER BY created_at ASC
         LIMIT $2
         FOR UPDATE SKIP LOCKED
      )
      RETURNING *`,
    [leaseOwner, limit],
  );

  for (const job of claimed) {
    await processClaimedStageJob(db, job, hooks);
  }

  // Execute due scheduled publications (survives restarts!)
  let pubsProcessed = 0;
  if (typeof hooks.dispatchScheduledPublication === 'function') {
    const { rows: duePubs } = await db.query(
      `SELECT p.id, p.workspace_id, w.owner_user_id
         FROM creator_publications p
         JOIN creator_workspaces w ON w.id = p.workspace_id
        WHERE p.state = 'scheduled'
          AND p.scheduled_for <= now()
          AND (p.next_attempt_at IS NULL OR p.next_attempt_at <= now())
        ORDER BY p.scheduled_for ASC
        LIMIT 4`,
    );
    for (const p of duePubs) {
      await hooks.dispatchScheduledPublication(db, { id: p.owner_user_id, kind: 'human' }, p.workspace_id, p.id)
        .catch((err) => console.error('[creator-worker] scheduled publication:', err.message));
      pubsProcessed++;
    }
  }

  return { jobsProcessed: claimed.length, pubsProcessed };
}

/**
 * Start the continuous durable background worker loop. Returns a `stop()` handle.
 */
export function startCreatorMediaWorker(db, hooks = {}) {
  const pollMs = Number(hooks.pollMs || process.env.CREATOR_WORKER_POLL_MS || 1200);
  let stopped = false;
  let timer = null;
  let running = false;

  const scheduleNext = (delay = pollMs) => {
    if (stopped) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(tick, delay);
  };

  const tick = async () => {
    if (stopped || running) return;
    running = true;
    try {
      const { jobsProcessed, pubsProcessed } = await runCreatorWorkerBatch(db, hooks);
      running = false;
      // Drain quickly when work was found; otherwise rest until pollMs or wakeCreatorWorker()
      scheduleNext(jobsProcessed > 0 || pubsProcessed > 0 ? 60 : pollMs);
    } catch (err) {
      running = false;
      if (!stopped) {
        // Table may not exist yet before startup migrations complete — back off calmly
        if (err?.code !== '42P01') console.error('[creator-worker] batch error:', err.message);
        scheduleNext(Math.max(pollMs, 3000));
      }
    }
  };

  const onWake = () => {
    if (!stopped && !running) scheduleNext(25);
  };
  wakeListeners.add(onWake);
  scheduleNext(150);

  return () => {
    stopped = true;
    wakeListeners.delete(onWake);
    if (timer) clearTimeout(timer);
    for (const { controller } of runningAbortControllers.values()) {
      try { controller.abort(); } catch { /* ignore */ }
    }
  };
}
