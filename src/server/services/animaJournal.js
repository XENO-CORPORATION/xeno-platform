/**
 * animaJournal.js — Event-Sourced Durable Execution Journal & Replay Engine for XENO ANIMA v4.
 *
 * Implements Anthropic Managed Agents' append-only Session Log (`getEvents()` positional slicing)
 * fused with Temporal's event-sourced deterministic Activity replay & idempotent `operation_id`
 * side-effect deduplication on Postgres.
 *
 * Guarantees:
 *   1. Crash-safe replay: Completed LLM responses and tool results stored in `anima_session_events`
 *      are replayed verbatim on worker restart or approval resume — zero duplicate LLM calls or sends.
 *   2. Monotonic IFC taint propagation: `taint_level` (0..3) is recorded per event and reconstructed
 *      deterministically during replay.
 *   3. Exact-once outbox operations: `claimIdempotentOperation` enforces `UNIQUE (anima_id, operation_id)`.
 */
import crypto from 'node:crypto';

export const TAINT_LEVELS = Object.freeze({
  OWNER_TRUSTED: 0,
  CORPUS_VERIFIED: 1,
  TOOL_INTERNAL: 2,
  EXTERNAL_UNTRUSTED: 3,
});

export const TAINT_LABELS = Object.freeze({
  0: 'T0 · Owner Trusted',
  1: 'T1 · Corpus Verified',
  2: 'T2 · Workspace Internal',
  3: 'T3 · External Untrusted',
});

export const DEFAULT_WORKSTREAMS = Object.freeze([
  { slug: 'general', title: 'General', kind: 'general' },
  { slug: 'briefings', title: 'Executive Briefs', kind: 'briefings' },
  { slug: 'approvals', title: 'Approvals & Gates', kind: 'approvals' },
]);

/** Deterministic operation ID so retries/replays never double-execute external side-effects. */
export function computeOperationId(wakeId, seq, kind, discriminator = '') {
  const raw = `${String(wakeId || '')}|${Number(seq || 0)}|${String(kind || '')}|${typeof discriminator === 'string' ? discriminator : JSON.stringify(discriminator || {})}`;
  return `op_${crypto.createHash('sha256').update(raw).digest('hex').slice(0, 32)}`;
}

/** Seed default workstream channels (`general`, `briefings`, `approvals`) for a Mind idempotently. */
export async function ensureDefaultWorkstreams(db, animaId, ownerUserId) {
  const out = [];
  for (const ws of DEFAULT_WORKSTREAMS) {
    const r = await db.query(
      `INSERT INTO anima_workstreams (anima_id, owner_user_id, slug, title, kind)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (anima_id, slug) DO UPDATE SET title = EXCLUDED.title
       RETURNING *`,
      [animaId, ownerUserId, ws.slug, ws.title, ws.kind],
    );
    if (r.rows[0]) out.push(r.rows[0]);
  }
  return out;
}

/**
 * Append a durable event to `anima_session_events`.
 * If `operationId` already exists for this Mind, returns `{ duplicate: true, row }` without inserting twice.
 */
export async function appendSessionEvent(db, {
  animaId,
  workstreamId = null,
  wakeId = null,
  seq,
  eventType,
  taintLevel = TAINT_LEVELS.OWNER_TRUSTED,
  operationId = null,
  payload = {},
  tokensIn = 0,
  tokensOut = 0,
  creditsDelta = 0,
}) {
  const cleanTaint = Math.max(0, Math.min(3, Number(taintLevel) || 0));
  let cleanSeq = Number.isFinite(Number(seq)) && Number(seq) >= 1 ? Math.trunc(Number(seq)) : null;
  if (cleanSeq == null) {
    if (wakeId) {
      const m = await db.query(
        'SELECT COALESCE(MAX(seq), 0)::int AS max_seq FROM anima_session_events WHERE wake_id = $1',
        [wakeId],
      ).catch(() => ({ rows: [{ max_seq: 0 }] }));
      cleanSeq = Number(m.rows[0]?.max_seq || 0) + 1;
    } else {
      cleanSeq = 1;
    }
  }

  if (operationId) {
    const existing = await db.query(
      'SELECT * FROM anima_session_events WHERE anima_id = $1 AND operation_id = $2 LIMIT 1',
      [animaId, String(operationId)],
    );
    if (existing.rows[0]) {
      return { duplicate: true, event: shapeSessionEvent(existing.rows[0]) };
    }
  }

  const r = await db.query(
    `INSERT INTO anima_session_events (
       anima_id, workstream_id, wake_id, seq, event_type, taint_level,
       operation_id, payload_json, tokens_in, tokens_out, credits_delta
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11)
     ON CONFLICT (wake_id, seq) WHERE wake_id IS NOT NULL DO NOTHING
     RETURNING *`,
    [
      animaId,
      workstreamId,
      wakeId,
      cleanSeq,
      String(eventType),
      cleanTaint,
      operationId ? String(operationId) : null,
      JSON.stringify(payload || {}),
      Math.max(0, Number(tokensIn) || 0),
      Math.max(0, Number(tokensOut) || 0),
      Number(creditsDelta) || 0,
    ],
  );

  if (!r.rows[0] && wakeId) {
    const fallback = await db.query(
      'SELECT * FROM anima_session_events WHERE wake_id = $1 AND seq = $2 LIMIT 1',
      [wakeId, cleanSeq],
    );
    return { duplicate: true, event: fallback.rows[0] ? shapeSessionEvent(fallback.rows[0]) : null };
  }

  if (wakeId) {
    await db.query(
      `UPDATE anima_wake_queue
          SET checkpoint_seq = GREATEST(COALESCE(checkpoint_seq, 0), $2),
              taint_level = GREATEST(COALESCE(taint_level, 0), $3)
        WHERE id = $1`,
      [wakeId, cleanSeq, cleanTaint],
    ).catch(() => {});
  }
  if (workstreamId) {
    await db.query(
      'UPDATE anima_workstreams SET last_event_at = now() WHERE id = $1',
      [workstreamId],
    ).catch(() => {});
  }

  return { duplicate: false, event: shapeSessionEvent(r.rows[0]) };
}

/**
 * Positional slice over `anima_session_events` (Anthropic Managed Agents `getEvents()` contract).
 * Allows harnesses, Sleep-Time Dreamers, and the Replay Timeline UI to interrogate history cleanly.
 */
export async function getSessionEvents(db, animaId, {
  wakeId = null,
  workstreamId = null,
  afterSeq = 0,
  limit = 100,
} = {}) {
  const safeLimit = Math.max(1, Math.min(500, Number(limit) || 100));
  const params = [animaId];
  const where = ['anima_id = $1'];
  if (wakeId) {
    params.push(wakeId);
    where.push(`wake_id = $${params.length}`);
  }
  if (workstreamId) {
    params.push(workstreamId);
    where.push(`workstream_id = $${params.length}`);
  }
  if (Number(afterSeq) > 0) {
    params.push(Number(afterSeq));
    where.push(`seq > $${params.length}`);
  }
  params.push(safeLimit);

  const rows = (await db.query(
    `SELECT * FROM anima_session_events
      WHERE ${where.join(' AND ')}
      ORDER BY created_at ASC, seq ASC
      LIMIT $${params.length}`,
    params,
  )).rows;
  return rows.map(shapeSessionEvent);
}

/**
 * Reconstruct exact execution state for a wake from its durable `anima_session_events` log.
 * Replayed LLM calls and completed tool results are indexed by round & operation_id so
 * neither crash retries nor multi-day approval resumes repeat already-completed work.
 */
export async function replayWakeState(db, wakeId) {
  const rows = (await db.query(
    `SELECT * FROM anima_session_events
      WHERE wake_id = $1
      ORDER BY seq ASC`,
    [wakeId],
  )).rows;

  const events = rows.map(shapeSessionEvent);
  const llmByRound = new Map();
  const toolResultsByOpId = new Map();
  const toolResultsByCallId = new Map();
  const approvedTools = new Set();
  const approvedOpIds = new Set();
  const rejectedOpIds = new Set();
  let lastSeq = 0;
  let taintLevel = TAINT_LEVELS.OWNER_TRUSTED;
  let totalTokensIn = 0;
  let totalTokensOut = 0;
  let creditsUsed = 0;
  let pausedApproval = null;
  let completedSummary = null;

  for (const ev of events) {
    if (ev.seq > lastSeq) lastSeq = ev.seq;
    if (ev.taintLevel > taintLevel) taintLevel = ev.taintLevel;
    totalTokensIn += ev.tokensIn;
    totalTokensOut += ev.tokensOut;
    creditsUsed += ev.creditsDelta;

    const p = ev.payload || {};
    if (ev.eventType === 'llm_response' && Number.isInteger(p.round)) {
      llmByRound.set(p.round, p);
    } else if (ev.eventType === 'tool_result') {
      if (ev.operationId) toolResultsByOpId.set(ev.operationId, p);
      if (p.toolCallId) toolResultsByCallId.set(String(p.toolCallId), p);
    } else if (ev.eventType === 'approval_paused') {
      pausedApproval = { approvalId: p.approvalId || null, toolName: p.toolName || '', operationId: ev.operationId || p.operationId || null, seq: ev.seq };
    } else if (ev.eventType === 'approval_resolved') {
      if (p.decision === 'approved') {
        if (p.toolName) approvedTools.add(String(p.toolName));
        if (p.operationId) approvedOpIds.add(String(p.operationId));
        if (pausedApproval && (!p.approvalId || pausedApproval.approvalId === p.approvalId)) {
          pausedApproval = null;
        }
      } else if (p.decision === 'rejected') {
        if (p.operationId) rejectedOpIds.add(String(p.operationId));
        pausedApproval = null;
      }
    } else if (ev.eventType === 'wake_completed') {
      completedSummary = p.summary || '';
    }
  }

  return {
    wakeId,
    eventCount: events.length,
    lastSeq,
    nextSeq: () => { lastSeq += 1; return lastSeq; },
    taintLevel,
    totalTokensIn,
    totalTokensOut,
    creditsUsed: Number(creditsUsed.toFixed(6)),
    llmByRound,
    toolResultsByOpId,
    toolResultsByCallId,
    approvedTools,
    approvedOpIds,
    rejectedOpIds,
    pausedApproval,
    completedSummary,
    events,
  };
}

/**
 * Idempotently register an outbox delivery/action operation (`UNIQUE (anima_id, operation_id)`).
 * Returns `{ inserted: true, operation }` on first claim or `{ inserted: false, operation }` on replay.
 */
export async function claimIdempotentOperation(db, {
  animaId,
  ownerUserId,
  workstreamId = null,
  wakeId = null,
  operationId,
  priority = 2,
  dedupeTopic = null,
  channelId = null,
  title = '',
  body = '',
  actionCards = [],
  state = 'queued',
}) {
  const cleanPriority = Math.max(0, Math.min(4, Number(priority) ?? 2));
  const r = await db.query(
    `INSERT INTO anima_outbox_operations (
       anima_id, owner_user_id, workstream_id, wake_id, operation_id,
       priority, dedupe_topic, channel_id, title, body, action_cards_json, state
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12)
     ON CONFLICT (anima_id, operation_id) DO NOTHING
     RETURNING *`,
    [
      animaId,
      ownerUserId,
      workstreamId,
      wakeId,
      String(operationId),
      cleanPriority,
      dedupeTopic ? String(dedupeTopic).slice(0, 200) : null,
      channelId,
      String(title || '').slice(0, 300),
      String(body || '').slice(0, 16000),
      JSON.stringify(Array.isArray(actionCards) ? actionCards : []),
      state,
    ],
  );
  if (r.rows[0]) {
    return { inserted: true, operation: shapeOutboxOperation(r.rows[0]) };
  }
  const existing = await db.query(
    'SELECT * FROM anima_outbox_operations WHERE anima_id = $1 AND operation_id = $2 LIMIT 1',
    [animaId, String(operationId)],
  );
  return { inserted: false, operation: existing.rows[0] ? shapeOutboxOperation(existing.rows[0]) : null };
}

export function shapeSessionEvent(row) {
  if (!row) return null;
  return {
    id: String(row.id),
    animaId: String(row.anima_id),
    workstreamId: row.workstream_id ? String(row.workstream_id) : null,
    wakeId: row.wake_id ? String(row.wake_id) : null,
    seq: Number(row.seq),
    eventType: row.event_type,
    taintLevel: Number(row.taint_level || 0),
    taintLabel: TAINT_LABELS[Number(row.taint_level || 0)] || TAINT_LABELS[0],
    operationId: row.operation_id || null,
    payload: row.payload_json && typeof row.payload_json === 'object' ? row.payload_json : {},
    tokensIn: Number(row.tokens_in || 0),
    tokensOut: Number(row.tokens_out || 0),
    creditsDelta: Number(row.credits_delta || 0),
    createdAt: row.created_at,
  };
}

export function shapeOutboxOperation(row) {
  if (!row) return null;
  return {
    id: String(row.id),
    animaId: String(row.anima_id),
    ownerUserId: String(row.owner_user_id),
    workstreamId: row.workstream_id ? String(row.workstream_id) : null,
    wakeId: row.wake_id ? String(row.wake_id) : null,
    operationId: row.operation_id,
    priority: Number(row.priority),
    dedupeTopic: row.dedupe_topic || null,
    channelId: row.channel_id ? String(row.channel_id) : null,
    title: row.title || '',
    body: row.body || '',
    actionCards: Array.isArray(row.action_cards_json) ? row.action_cards_json : [],
    state: row.state,
    attempts: Number(row.attempts || 0),
    nextAttemptAt: row.next_attempt_at || null,
    deliveredAt: row.delivered_at || null,
    createdAt: row.created_at,
  };
}
