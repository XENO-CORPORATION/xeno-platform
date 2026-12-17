/**
 * animaGateway.js — Apollo Priority Display & Bidirectional Verified Messaging Gateway for XENO ANIMA v4.
 *
 * Implements:
 *   - Apollo 11 AGC Priority Display Discipline (`P0`–`P4`) with hourly `interrupt_budget_per_hour`
 *     and `quiet_hours_json` load-shedding so low-priority chatter never overwhelms the owner (`C5`).
 *   - Causal Delta Morning Briefs (`buildCausalDeltaBrief`): groups shed events since
 *     `last_brief_cursor_event_id` while excluding any `dedupe_topic` already delivered as `P0/P1`.
 *   - Fail-closed cryptographically verified bidirectional inbound webhooks for Telegram, Slack,
 *     Discord (Ed25519), and Email — supporting both conversational replies and signed 1-tap
 *     Approve / Reject callbacks.
 */
import crypto from 'node:crypto';
import { TAINT_LEVELS } from './animaJournal.js';

export const PRIORITY_LEVELS = Object.freeze({
  P0_CRITICAL: 0,
  P1_HIGH: 1,
  P2_ACTIONABLE: 2,
  P3_DIGEST: 3,
  P4_SILENT: 4,
});

export const PRIORITY_LABELS = Object.freeze({
  0: 'P0 · Critical',
  1: 'P1 · High',
  2: 'P2 · Actionable',
  3: 'P3 · Digest',
  4: 'P4 · Silent',
});

const P0_RE = /\b(?:circuit.?breaker|security.?alert|taint.?escalat|compromis|exfiltrat|service.?down|outage|critical.?fail|emergency|hard.?block|cap.?reached)\b/i;
const P1_RE = /\b(?:approval.?needed|awaiting.?approval|blocker|blocked|failed|urgent|action.?required|escalat)\b/i;
const P3_RE = /\b(?:heartbeat|patrol|status.?check|routine|healthy|no.?changes|idle|telemetry)\b/i;

/** Classify any Anima event/wake into Apollo Priority 0..4 (`P0` highest .. `P4` silent). */
export function classifyPriority({
  eventKind = '',
  sourceKind = '',
  title = '',
  summary = '',
  explicitPriority = null,
  isCritical = false,
  isNoOp = false,
} = {}) {
  if (explicitPriority != null && Number.isInteger(Number(explicitPriority))) {
    return Math.max(0, Math.min(4, Number(explicitPriority)));
  }
  if (isCritical) return PRIORITY_LEVELS.P0_CRITICAL;
  const text = `${eventKind} ${sourceKind} ${title} ${summary}`;
  if (P0_RE.test(text) || eventKind === 'circuit_opened' || eventKind === 'security_alert') {
    return PRIORITY_LEVELS.P0_CRITICAL;
  }
  if (isNoOp) return PRIORITY_LEVELS.P4_SILENT;
  if (eventKind === 'approval_needed' || P1_RE.test(text)) {
    return PRIORITY_LEVELS.P1_HIGH;
  }
  if (sourceKind === 'heartbeat' || P3_RE.test(text)) {
    return PRIORITY_LEVELS.P3_DIGEST;
  }
  if (sourceKind === 'manual' || sourceKind === 'channel_message' || sourceKind === 'cron' || eventKind === 'brief') {
    return PRIORITY_LEVELS.P2_ACTIONABLE;
  }
  return PRIORITY_LEVELS.P3_DIGEST;
}

function parseHmMinutes(hm) {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(hm || '').trim());
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/** Check whether `now` (UTC or provided local hour/min) falls inside configured quiet hours. */
export function isWithinQuietHours(now = new Date(), quietHours = null) {
  if (!quietHours || !quietHours.enabled) return false;
  const start = parseHmMinutes(quietHours.start || '22:00');
  const end = parseHmMinutes(quietHours.end || '07:30');
  if (start == null || end == null || start === end) return false;
  const d = new Date(now);
  const mins = d.getUTCHours() * 60 + d.getUTCMinutes();
  if (start < end) return mins >= start && mins < end;
  // Wraps across midnight (e.g., 22:00 -> 07:30)
  return mins >= start || mins < end;
}

/**
 * Apollo Attention Budget & Load-Shedding Gate (`C5`).
 * Decides whether an outbound notification should `deliver` immediately, `shed_to_brief`,
 * or be marked `superseded` (already alerted on the same topic).
 */
export function evaluateAttentionBudget({
  priority = PRIORITY_LEVELS.P2_ACTIONABLE,
  sourceKind = '',
  dedupeTopic = null,
  interruptBudgetPerHour = 4,
  quietHours = null,
  deliveredLastHour = 0,
  deliveredTopicsWindow = new Set(),
  now = new Date(),
} = {}) {
  const p = Math.max(0, Math.min(4, Number(priority)));
  const budget = Math.max(0, Number(interruptBudgetPerHour ?? 4));
  const topic = dedupeTopic ? String(dedupeTopic).trim().toLowerCase() : null;

  // Duplicate topic suppression for non-P0 notifications
  if (topic && p > 0 && deliveredTopicsWindow instanceof Set && deliveredTopicsWindow.has(topic)) {
    return { action: 'superseded', state: 'superseded', reason: 'duplicate_topic_already_delivered', priority: p };
  }

  // P0 Critical ALWAYS cuts through quiet hours & exhausted hourly budget (Apollo alarm invariant)
  if (p === PRIORITY_LEVELS.P0_CRITICAL) {
    const allowP0 = quietHours?.allowP0 !== false;
    if (!allowP0 && isWithinQuietHours(now, quietHours)) {
      return { action: 'shed_to_brief', state: 'shed_to_brief', reason: 'quiet_hours_p0_disabled', priority: p };
    }
    return { action: 'deliver', state: 'queued', reason: 'p0_critical_cut_through', priority: p };
  }

  // P4 Silent & P3 Digest ALWAYS shed to brief (never buzz the human in real time)
  if (p === PRIORITY_LEVELS.P4_SILENT) {
    return { action: 'shed_to_brief', state: 'shed_to_brief', reason: 'p4_silent_suppressed', priority: p };
  }
  if (p === PRIORITY_LEVELS.P3_DIGEST) {
    return { action: 'shed_to_brief', state: 'shed_to_brief', reason: 'p3_digest_batched', priority: p };
  }

  // Quiet hours shed P1 & P2 into Morning Brief
  if (isWithinQuietHours(now, quietHours)) {
    return { action: 'shed_to_brief', state: 'shed_to_brief', reason: 'quiet_hours_active', priority: p };
  }

  // Direct human-initiated reply (`manual` / `channel_message`) always replies when budget > 0
  const isDirectReply = sourceKind === 'manual' || sourceKind === 'channel_message';
  if (isDirectReply && deliveredLastHour < Math.max(budget, 1)) {
    return { action: 'deliver', state: 'queued', reason: 'direct_reply', priority: p };
  }

  // Enforce hourly interrupt budget strictly
  if (deliveredLastHour >= budget) {
    return { action: 'shed_to_brief', state: 'shed_to_brief', reason: 'hourly_budget_exhausted', priority: p };
  }

  // Proactive P2 items yield once half the hourly budget is reserved for P1 urgent interrupts
  if (p === PRIORITY_LEVELS.P2_ACTIONABLE && !isDirectReply && deliveredLastHour >= Math.max(1, Math.floor(budget / 2))) {
    return { action: 'shed_to_brief', state: 'shed_to_brief', reason: 'p2_reserved_for_brief', priority: p };
  }

  return { action: 'deliver', state: 'queued', reason: 'within_attention_budget', priority: p };
}

/**
 * Record an outbound candidate into `anima_outbox_operations` using Apollo load-shedding rules.
 */
export async function routeOutboundWithAttentionBudget(db, anima, {
  operationId,
  workstreamId = null,
  wakeId = null,
  channelId = null,
  priority = PRIORITY_LEVELS.P2_ACTIONABLE,
  sourceKind = '',
  dedupeTopic = null,
  title = '',
  body = '',
  actionCards = [],
  now = new Date(),
} = {}) {
  const animaId = String(anima.id);
  const ownerId = String(anima.owner_user_id);
  const nowIso = new Date(now).toISOString();

  const recentRes = await db.query(
    `SELECT priority, dedupe_topic, state
       FROM anima_outbox_operations
      WHERE anima_id = $1
        AND created_at >= ($2::timestamptz - interval '1 hour')
        AND state IN ('queued', 'delivered', 'acknowledged')`,
    [animaId, nowIso],
  ).catch(() => ({ rows: [] }));

  const recentRows = recentRes.rows || [];
  const deliveredLastHour = recentRows.filter((r) => Number(r.priority) > 0).length;
  const deliveredTopicsWindow = new Set(
    recentRows.map((r) => String(r.dedupe_topic || '').trim().toLowerCase()).filter(Boolean),
  );

  const decision = evaluateAttentionBudget({
    priority,
    sourceKind,
    dedupeTopic,
    interruptBudgetPerHour: anima.interrupt_budget_per_hour ?? 4,
    quietHours: anima.quiet_hours_json || null,
    deliveredLastHour,
    deliveredTopicsWindow,
    now,
  });

  const opId = String(operationId || `out_${crypto.randomBytes(12).toString('hex')}`).slice(0, 200);
  const inserted = (await db.query(
    `INSERT INTO anima_outbox_operations (
       anima_id, owner_user_id, workstream_id, wake_id, operation_id,
       priority, dedupe_topic, channel_id, title, body, action_cards_json, state
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12)
     ON CONFLICT (anima_id, operation_id) DO NOTHING
     RETURNING *`,
    [
      animaId,
      ownerId,
      workstreamId,
      wakeId,
      opId,
      decision.priority,
      dedupeTopic ? String(dedupeTopic).slice(0, 120) : null,
      channelId,
      String(title || '').slice(0, 300),
      String(body || '').slice(0, 16000),
      JSON.stringify(Array.isArray(actionCards) ? actionCards : []),
      decision.state,
    ],
  ).catch(() => ({ rows: [] }))).rows[0] || null;

  return { decision, outboxRow: inserted };
}

/**
 * Build a Causal Delta Morning Brief from shed outbox items, strictly excluding any
 * `dedupe_topic` that was ALREADY pushed live as a `P0` or `P1` alert (zero repeated alerts — C5).
 */
export function compileCausalDeltaBrief(outboxRows = []) {
  const alreadyDeliveredUrgentTopics = new Set();
  for (const r of outboxRows) {
    const topic = String(r.dedupe_topic || r.dedupeTopic || '').trim().toLowerCase();
    const state = String(r.state || '');
    const prio = Number(r.priority ?? 2);
    if (topic && prio <= 1 && (state === 'delivered' || state === 'acknowledged' || state === 'queued')) {
      alreadyDeliveredUrgentTopics.add(topic);
    }
  }

  const included = [];
  const excludedDuplicates = [];
  const seenTopics = new Set();

  for (const r of outboxRows) {
    if (r.state !== 'shed_to_brief') continue;
    const topic = String(r.dedupe_topic || r.dedupeTopic || '').trim().toLowerCase();
    if (topic && alreadyDeliveredUrgentTopics.has(topic)) {
      excludedDuplicates.push({ id: r.id, topic, reason: 'already_alerted_live' });
      continue;
    }
    if (topic && seenTopics.has(topic)) {
      excludedDuplicates.push({ id: r.id, topic, reason: 'collapsed_within_brief' });
      continue;
    }
    if (topic) seenTopics.add(topic);
    included.push({
      id: r.id ? String(r.id) : null,
      priority: Number(r.priority ?? 2),
      priorityLabel: PRIORITY_LABELS[Number(r.priority ?? 2)] || 'P2',
      topic: topic || null,
      title: String(r.title || 'Update'),
      body: String(r.body || '').slice(0, 400),
      createdAt: r.created_at || null,
    });
  }

  included.sort((a, b) => a.priority - b.priority);

  const lines = included.length
    ? included.map((it) => `- [${it.priorityLabel}] **${it.title}**${it.body ? ` — ${it.body}` : ''}`)
    : ['- All quiet since your last check; no new non-urgent deltas to report.'];

  return {
    itemCount: included.length,
    excludedDuplicateCount: excludedDuplicates.length,
    items: included,
    excludedDuplicates,
    markdown: `## Causal Delta Brief\n${lines.join('\n')}`,
  };
}

export async function buildCausalDeltaBrief(db, anima, { windowHours = 24 } = {}) {
  const hours = Math.max(1, Math.min(168, Number(windowHours) || 24));
  const r = await db.query(
    `SELECT * FROM anima_outbox_operations
      WHERE anima_id = $1
        AND created_at >= now() - ($2 || ' hours')::interval
      ORDER BY created_at ASC LIMIT 200`,
    [anima.id, String(hours)],
  );
  return compileCausalDeltaBrief(r.rows || []);
}

// ── Signed 1-Tap Approval Callback Tokens ─────────────────────────────────────

function callbackSecret() {
  return process.env.ANIMA_CALLBACK_SECRET || process.env.JWT_SECRET || 'xeno-anima-callback-dev-secret';
}

export function signCallbackToken(payload, { ttlSeconds = 900, nowMs = Date.now() } = {}) {
  const body = {
    ...payload,
    exp: Math.floor(nowMs / 1000) + Math.max(30, Number(ttlSeconds) || 900),
  };
  const encoded = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', callbackSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyCallbackToken(token, { nowMs = Date.now() } = {}) {
  const parts = String(token || '').split('.');
  if (parts.length !== 2) return { ok: false, reason: 'malformed_token' };
  const [encoded, providedSig] = parts;
  const expectedSig = crypto.createHmac('sha256', callbackSecret()).update(encoded).digest('base64url');
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, reason: 'invalid_signature' };
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed !== 'object') return { ok: false, reason: 'invalid_payload' };
    if (Number(parsed.exp || 0) < Math.floor(nowMs / 1000)) {
      return { ok: false, reason: 'token_expired' };
    }
    return { ok: true, payload: parsed };
  } catch {
    return { ok: false, reason: 'invalid_json' };
  }
}

// ── Fail-Closed Inbound Channel Signature Verifiers ───────────────────────────

function safeTimingEqualStr(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyTelegramWebhookSecret(headerValue, expectedSecret) {
  if (!expectedSecret || !headerValue) return false;
  return safeTimingEqualStr(headerValue, expectedSecret);
}

export function verifySlackSignature(rawBody, timestampHeader, signatureHeader, signingSecret, { nowMs = Date.now() } = {}) {
  if (!signingSecret || !timestampHeader || !signatureHeader) return false;
  const ts = Number(timestampHeader);
  if (!Number.isFinite(ts) || Math.abs(Math.floor(nowMs / 1000) - ts) > 300) return false;
  const base = `v0:${ts}:${String(rawBody || '')}`;
  const expected = `v0=${crypto.createHmac('sha256', signingSecret).update(base).digest('hex')}`;
  return safeTimingEqualStr(signatureHeader, expected);
}

export function verifyDiscordEd25519Signature(rawBody, timestampHeader, signatureHex, publicKeyHex) {
  if (!publicKeyHex || !timestampHeader || !signatureHex) return false;
  try {
    const sigBuf = Buffer.from(String(signatureHex), 'hex');
    const pubRaw = Buffer.from(String(publicKeyHex), 'hex');
    if (sigBuf.length !== 64 || pubRaw.length !== 32) return false;
    // Wrap 32-byte raw Ed25519 key in standard SPKI DER header (12 bytes)
    const spkiPrefix = Buffer.from('302a300506032b6570032100', 'hex');
    const keyObj = crypto.createPublicKey({ key: Buffer.concat([spkiPrefix, pubRaw]), format: 'der', type: 'spki' });
    const msg = Buffer.from(`${String(timestampHeader)}${String(rawBody || '')}`, 'utf8');
    return crypto.verify(null, msg, keyObj, sigBuf);
  } catch {
    return false;
  }
}

export function verifyEmailInboundHmac(rawBody, signatureHeader, secret) {
  if (!secret || !signatureHeader) return false;
  const provided = String(signatureHeader).replace(/^sha256=/i, '').trim();
  const expected = crypto.createHmac('sha256', secret).update(String(rawBody || '')).digest('hex');
  return safeTimingEqualStr(provided, expected);
}

/**
 * Unified fail-closed inbound handler for Telegram, Slack, Discord, and Email channels.
 * Supports BOTH signed 1-tap Approve/Reject callbacks AND natural-language owner replies.
 */
export async function handleBidirectionalInbound(db, {
  channelKind,
  channelId,
  rawBody = '',
  parsedBody = {},
  headers = {},
  decryptSecretFn = null,
  decideApprovalFn,
  enqueueWakeFn,
  nowMs = Date.now(),
} = {}) {
  const kind = String(channelKind || '').toLowerCase();
  const ch = (await db.query(
    `SELECT c.*, a.owner_user_id, a.name AS anima_name, a.state AS anima_state
       FROM anima_channels c
       JOIN anima_instances a ON a.id = c.anima_id
      WHERE c.id = $1 AND c.kind = $2`,
    [channelId, kind],
  )).rows[0];

  if (!ch) {
    throw Object.assign(new Error('Channel not found'), { code: 'channel_not_found', status: 404 });
  }
  if (!ch.enabled || ch.anima_state === 'paused' || ch.anima_state === 'archived') {
    throw Object.assign(new Error('Channel or Anima is disabled/paused'), { code: 'channel_inactive', status: 409 });
  }

  const cfg = ch.config_json && typeof ch.config_json === 'object' ? ch.config_json : {};
  const secretRaw = cfg.signingSecret || cfg.webhookSecret || cfg.publicKey || null;
  const secret = (secretRaw && typeof decryptSecretFn === 'function' && String(secretRaw).startsWith('enc:'))
    ? decryptSecretFn(secretRaw)
    : secretRaw;

  const h = Object.fromEntries(Object.entries(headers || {}).map(([k, v]) => [k.toLowerCase(), String(v || '')]));
  let verified = false;
  if (kind === 'telegram') {
    verified = verifyTelegramWebhookSecret(h['x-telegram-bot-api-secret-token'], secret);
  } else if (kind === 'slack') {
    verified = verifySlackSignature(rawBody, h['x-slack-request-timestamp'], h['x-slack-signature'], secret, { nowMs });
  } else if (kind === 'discord') {
    verified = verifyDiscordEd25519Signature(rawBody, h['x-signature-timestamp'], h['x-signature-ed25519'], secret);
    if (verified && Number(parsedBody?.type) === 1) {
      return { ok: true, mode: 'discord_ping', response: { type: 1 } };
    }
  } else if (kind === 'email') {
    verified = verifyEmailInboundHmac(rawBody, h['x-xeno-signature'] || h['x-email-signature'], secret);
  }

  if (!verified) {
    throw Object.assign(new Error(`Invalid or missing ${kind} webhook signature`), {
      code: 'invalid_channel_signature',
      status: 401,
    });
  }

  // Check for signed 1-tap Approval / Rejection callback token
  const callbackToken =
    parsedBody?.callback_query?.data
    || parsedBody?.actions?.[0]?.value
    || parsedBody?.data?.custom_id
    || parsedBody?.callbackToken
    || null;

  if (callbackToken && String(callbackToken).includes('.')) {
    const check = verifyCallbackToken(callbackToken, { nowMs });
    if (!check.ok) {
      throw Object.assign(new Error(`Invalid approval callback token: ${check.reason}`), {
        code: 'invalid_callback_token',
        status: 401,
      });
    }
    const { approvalId, decision, ownerUserId } = check.payload;
    if (String(ownerUserId) !== String(ch.owner_user_id)) {
      throw Object.assign(new Error('Callback token owner mismatch'), { code: 'forbidden_callback', status: 403 });
    }
    const decided = await decideApprovalFn(db, ch.owner_user_id, approvalId, {
      decision: decision === 'approved' ? 'approved' : 'rejected',
      note: `1-tap ${decision} via ${kind}`,
    });
    return { ok: true, mode: 'approval_decided', decision, approvalId, result: decided };
  }

  // Otherwise extract inbound text message and enqueue a wake with T3 external taint
  const text = String(
    parsedBody?.message?.text
    || parsedBody?.event?.text
    || parsedBody?.data?.options?.[0]?.value
    || parsedBody?.text
    || parsedBody?.subject
    || '',
  ).trim();
  if (!text) {
    return { ok: true, mode: 'ignored_empty' };
  }

  const sender = String(
    parsedBody?.message?.from?.username
    || parsedBody?.event?.user
    || parsedBody?.member?.user?.username
    || parsedBody?.from
    || 'external_sender',
  ).slice(0, 120);

  const enq = await enqueueWakeFn(db, ch.owner_user_id, ch.anima_id, {
    prompt: `[Inbound ${kind.toUpperCase()} message from ${sender}]:\n${text.slice(0, 4000)}`,
    sourceKind: 'channel_message',
    payload: {
      channelId: String(ch.id),
      channelKind: kind,
      sender,
      taintLevel: TAINT_LEVELS.EXTERNAL_UNTRUSTED,
    },
    overlapPolicy: 'allow',
  });

  return { ok: true, mode: 'wake_enqueued', wakeId: enq?.run?.id || null };
}
