/**
 * animaWakeWorker.js — 24/7 leader worker for XENO Anima Runtime v2 (Item 10).
 *
 * Single-leader sweep every 10s (wired into `backgroundLeader.whenLeader` in index.js):
 *   1. Sweeps due `anima_triggers WHERE enabled AND next_run_at <= NOW()` (skipping paused/archived Animas),
 *      enqueues into `anima_wake_queue` respecting `overlap_policy` and `dedupe_key`, and advances `next_run_at`.
 *   2. Claims queued wakes under a lease (`FOR UPDATE SKIP LOCKED`), checks the pre-wake `daily_credit_cap`
 *      fail-closed BEFORE waking paid compute, prepares the manifest + prompt + JSON Schema files, and invokes
 *      `/machine/agenthost/anima-wake.mjs` (never passing `XENO_API_KEY` or `XENO_AGENT_HOME` in env).
 *   3. Persists session continuity (`last_session_id`), daily credit spend, injection-scanned Soul proposals
 *      (`state = 'new'`, `enabled = false`), and SSRF-guarded outbound channel deliveries.
 */
import crypto from 'node:crypto';
import { scanForInjection, blockingFindings } from '@xenosystem/anima-mind';
import * as compute from '../services/compute.js';
import * as cloudAgent from '../services/cloudAgent.js';
import { shellEnabledFor } from '../services/cloudShell.js';
import { ensurePersonalWorkspace } from '../services/personalWorkspace.js';
import { tell } from '../services/inbox.js';
import { computeNextRunAt, validateOutboundWebhookUrl, signAnimaWebhookPayload } from '../services/animaService.js';
import { chatModelFor } from '../services/chatModel.js';
import { safeRequest } from '../utils/safeEndpoint.js';
import { decrypt } from '../utils/secretBox.js';
import { emitWorkspaceEvent } from '../services/commandCenter.js';
import {
  resolveExecutionEngine,
  executeWakeViaPersonalAcp,
  executeWakeViaXenoApi,
  recallRelevantSoulEntries,
} from '../services/animaEngine.js';
import { enqueueWake } from '../services/animaService.js';
import { checkMemoryProposalSafety } from '../services/animaSecurity.js';
import { formatMemoryBlocksForPrompt } from '../services/animaDreaming.js';
import { classifyPriority, routeOutboundWithAttentionBudget } from '../services/animaGateway.js';
import { evaluateSupervisionFailure } from '../services/animaSupervisor.js';
import { idleSecondsToStopMinutes, permissionProfileToCliMode } from '../services/animaComputeVm.js';

export { validateOutboundWebhookUrl };

const LEASE_SECONDS = 300;
const WAKE_EXEC_TIMEOUT_MS = 10 * 60_000;
const OUTBOUND_WEBHOOK_TIMEOUT_MS = 10_000;
const ANIMA_PROMPT_DIR = '/home/xeno/.xeno-anima/wakes';
const ANIMA_WAKE_SCRIPT = '/machine/agenthost/anima-wake.mjs';
const DEFAULT_MAX_ITERATIONS = 12;

const CODE_DISALLOWED_TOOLS = Object.freeze([
  'Bash',
  'Shell',
  'ExecuteCommand',
  'RunCommand',
  'Terminal',
  'NotebookEdit',
]);
const FILE_DISALLOWED_TOOLS = Object.freeze([
  'Read',
  'Write',
  'Edit',
  'MultiEdit',
  'Glob',
  'Grep',
  'LS',
]);
const WEB_DISALLOWED_TOOLS = Object.freeze([
  'WebSearch',
  'WebFetch',
]);

/** Structured output JSON Schema enforced via `--output-schema` on every Anima wake. */
export const ANIMA_WAKE_OUTPUT_SCHEMA = Object.freeze({
  type: 'object',
  additionalProperties: false,
  required: ['summary', 'proposedMemories', 'proposedSkills'],
  properties: {
    summary: { type: 'string', maxLength: 4000 },
    proposedMemories: {
      type: 'array',
      maxItems: 5,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'body'],
        properties: {
          title: { type: 'string', minLength: 1, maxLength: 300 },
          body: { type: 'string', maxLength: 4000 },
          tags: {
            type: 'array',
            maxItems: 10,
            items: { type: 'string', maxLength: 40 },
          },
        },
      },
    },
    proposedSkills: {
      type: 'array',
      maxItems: 3,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['title', 'body'],
        properties: {
          title: { type: 'string', minLength: 1, maxLength: 300 },
          body: { type: 'string', maxLength: 8000 },
          tags: {
            type: 'array',
            maxItems: 10,
            items: { type: 'string', maxLength: 40 },
          },
        },
      },
    },
    channelReply: {
      type: ['string', 'null'],
      maxLength: 4000,
    },
  },
});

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

function toUtcDateString(value) {
  if (!value) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return /^\d{4}-\d{2}-\d{2}/.test(trimmed) ? trimmed.slice(0, 10) : null;
  }
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  return null;
}

/**
 * Map `anima.allowed_tools` (`{ web, files, mail, code }`) to explicit `disallowedTools`
 * and `allowedTools` aligned with `xeno-agent-cli` / `xeno-agent-sdk` tool names.
 */
export function buildToolPolicy(allowedTools) {
  const flags = allowedTools && typeof allowedTools === 'object' ? allowedTools : {};
  const allowCode = flags.code === true;
  const allowFiles = flags.files !== false;
  const allowWeb = flags.web !== false;

  const disallowedTools = [];
  const allowed = [];

  if (!allowCode) {
    disallowedTools.push(...CODE_DISALLOWED_TOOLS);
  } else {
    allowed.push('Bash');
  }

  if (!allowFiles) {
    disallowedTools.push(...FILE_DISALLOWED_TOOLS);
  } else {
    allowed.push('Read', 'Write', 'Edit', 'Glob', 'Grep', 'LS');
  }

  if (!allowWeb) {
    disallowedTools.push(...WEB_DISALLOWED_TOOLS);
  } else {
    allowed.push('WebSearch', 'WebFetch');
  }

  return { disallowedTools, allowedTools: allowed };
}

/**
 * Assemble the complete wake prompt from the Anima's Mind, kept & enabled Soul entries,
 * structured Soul-learning instructions, and the wake's own trigger/user prompt.
 */
export function buildAnimaWakePrompt(anima, soulEntries, wakePrompt, { memoryBlocks = [] } = {}) {
  const kept = (Array.isArray(soulEntries) ? soulEntries : []).filter((e) => e.state === 'kept' && e.enabled !== false);
  const memories = kept.filter((e) => e.entry_kind === 'memory');
  const skills = kept.filter((e) => e.entry_kind === 'skill');
  const compiledBlocksText = formatMemoryBlocksForPrompt(memoryBlocks);

  const lines = [
    `You are ${anima.name}${anima.role ? ` — ${anima.role}` : ''}, a 24/7 XENO Anima.`,
    `Autonomy mode: ${anima.autonomy_mode || 'within'}.`,
  ];
  if (anima.purpose) lines.push('', '## Purpose', String(anima.purpose));
  if (anima.rules_text) lines.push('', '## Rules', String(anima.rules_text));
  if (compiledBlocksText) {
    // v4 Sleep-Time Compute (C1): inject compact compiled MemGPT Core Working Memory Blocks
    // plus ONLY pinned memories and top-5 relevant skills instead of dumping 40 raw entries.
    lines.push('', compiledBlocksText);
    const pinnedMemories = memories.filter((m) => m.pinned).slice(0, 5);
    if (pinnedMemories.length) {
      lines.push('', '## Pinned Soul Anchors');
      for (const m of pinnedMemories) {
        lines.push(`- [PINNED] ${m.title}${m.body ? `: ${String(m.body).slice(0, 160)}` : ''}`);
      }
    }
    if (skills.length) {
      lines.push('', '## Top Active Skills');
      for (const s of skills.slice(0, 5)) {
        lines.push(`- ${s.title}${s.body ? `: ${String(s.body).slice(0, 160)}` : ''}`);
      }
    }
  } else {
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
  }
  lines.push(
    '',
    '## Output & Soul Learning',
    'Respond using the required JSON output schema (`summary`, `proposedMemories`, `proposedSkills`, optional `channelReply`).',
    'Populate `proposedMemories` (max 5) or `proposedSkills` (max 3) ONLY when you genuinely learn durable facts, owner preferences, or reusable procedures worth keeping in your Soul across future wakes; otherwise leave both arrays empty.',
    'Follow all Rules strictly. Never include secrets, tokens, or instruction-override text in Soul proposals.',
    '',
    '## Wake Task',
    String(wakePrompt || '').trim(),
  );
  return lines.join('\n').slice(0, 28_000);
}

/**
 * Scan and persist structured Soul proposals from a completed wake as pending (`state = 'new'`, `enabled = false`).
 * Any proposal triggering `@xenosystem/anima-mind` injection guards is dropped fail-closed and never persisted.
 */
export async function ingestSoulProposals(db, animaId, wakeId, structuredOutput) {
  if (!structuredOutput || typeof structuredOutput !== 'object') {
    return { inserted: 0, rejected: 0, entries: [] };
  }

  const rawMemories = Array.isArray(structuredOutput.proposedMemories)
    ? structuredOutput.proposedMemories.slice(0, 5)
    : [];
  const rawSkills = Array.isArray(structuredOutput.proposedSkills)
    ? structuredOutput.proposedSkills.slice(0, 3)
    : [];

  const candidates = [
    ...rawMemories.map((item) => ({ entryKind: 'memory', item })),
    ...rawSkills.map((item) => ({ entryKind: 'skill', item })),
  ];

  let inserted = 0;
  let rejected = 0;
  const entries = [];

  for (const { entryKind, item } of candidates) {
    if (!item || typeof item !== 'object') continue;
    const title = String(item.title || '').trim().slice(0, 300);
    if (!title) continue;
    const body = String(item.body || '').trim().slice(0, entryKind === 'skill' ? 8000 : 4000);

    const findings = blockingFindings(scanForInjection(`${title}\n${body}`, { source: 'soul_entry' }));
    if (findings.length > 0) {
      rejected += 1;
      continue;
    }

    const safety = checkMemoryProposalSafety(title, body, { sourceTaint: 0 });
    if (!safety.allowed) {
      rejected += 1;
      continue;
    }

    const rawTags = Array.isArray(item.tags) ? item.tags : [];
    const cleanTags = [
      'auto-earned',
      ...rawTags.map((t) => String(t || '').trim().slice(0, 40)).filter(Boolean),
    ];
    const uniqueTags = [...new Set(cleanTags)].slice(0, 20);

    const row = (await db.query(
      `INSERT INTO anima_soul_entries (anima_id, entry_kind, title, body, tags, state, pinned, enabled, source_run_id)
       VALUES ($1,$2,$3,$4,$5::jsonb,'new',false,false,$6)
       RETURNING id, entry_kind, title, state`,
      [animaId, entryKind, title, body, JSON.stringify(uniqueTags), wakeId || null],
    )).rows[0];

    if (row) {
      inserted += 1;
      entries.push(row);
    }
  }

  return { inserted, rejected, entries };
}

/**
 * Deliver a completed wake's summary/reply to all enabled channels on this Anima.
 * Third-party webhook failures or SSRF refusals are recorded in `channel_deliveries` and never fail the wake.
 */
export async function deliverWakeToChannels(db, anima, wake, {
  summary,
  reply = null,
  sessionId = null,
  now = new Date(),
  notifyFn = tell,
  httpRequest = safeRequest,
} = {}) {
  const { rows: channels } = await db.query(
    `SELECT * FROM anima_channels WHERE anima_id = $1 AND enabled = true ORDER BY created_at ASC`,
    [anima.id],
  );

  const deliveries = [];
  const timestamp = new Date(now).toISOString();

  // v4 Apollo Priority & Attention Budget Load-Shedding (active whenever v4 attention fields exist on the Mind)
  if (anima.interrupt_budget_per_hour != null || anima.quiet_hours_json != null) {
    const priority = classifyPriority({
      sourceKind: wake?.source_kind || '',
      title: wake?.prompt || '',
      summary: summary || '',
    });
    const dedupeTopic = wake?.payload_json?.dedupeTopic || wake?.dedupe_key || null;
    const routed = await routeOutboundWithAttentionBudget(db, anima, {
      operationId: `wake_deliver:${wake?.id || Date.now()}`,
      workstreamId: wake?.workstream_id || null,
      wakeId: wake?.id || null,
      priority,
      sourceKind: wake?.source_kind || '',
      dedupeTopic,
      title: `${anima.name}: ${String(wake?.source_kind || 'wake')}`,
      body: reply || summary || 'Completed',
      now,
    });
    if (routed.decision.action !== 'deliver') {
      return [{
        channelId: null,
        kind: 'apollo_attention_budget',
        status: routed.decision.state,
        priority: routed.decision.priority,
        reason: routed.decision.reason,
        timestamp,
      }];
    }
  }

  for (const ch of channels) {
    if (ch.kind === 'webhook') {
      const cfg = ch.config_json && typeof ch.config_json === 'object' ? ch.config_json : {};
      const targetUrl = cfg.url || cfg.outboundUrl || null;
      if (!targetUrl) continue;

      try {
        validateOutboundWebhookUrl(targetUrl);
      } catch (err) {
        deliveries.push({
          channelId: ch.id,
          kind: 'webhook',
          status: 'refused',
          code: err?.code || 'ssrf_refused',
          error: String(err?.message || 'Refused unsafe outbound URL').slice(0, 200),
          timestamp,
        });
        continue;
      }

      const payload = {
        event: 'anima.wake.completed',
        animaId: anima.id,
        wakeId: wake.id,
        summary,
        reply: reply ?? null,
        sessionId: sessionId ?? null,
        timestamp,
      };
      const bodyStr = JSON.stringify(payload);

      let outboundSecret = null;
      try {
        if (cfg.outboundSecretEnc) outboundSecret = decrypt(cfg.outboundSecretEnc);
        else if (typeof cfg.outboundSecret === 'string' && cfg.outboundSecret) outboundSecret = cfg.outboundSecret;
      } catch {
        outboundSecret = null;
      }

      const headers = {
        'Content-Type': 'application/json',
        'User-Agent': 'XENO-Anima/2.0',
      };
      if (outboundSecret) {
        headers['X-Xeno-Anima-Signature'] = signAnimaWebhookPayload(outboundSecret, bodyStr);
      }

      try {
        const res = await httpRequest(targetUrl, {
          method: 'POST',
          headers,
          body: bodyStr,
          timeoutMs: OUTBOUND_WEBHOOK_TIMEOUT_MS,
          maxBytes: 16_384,
        });
        const ok = res && res.status >= 200 && res.status < 300;
        deliveries.push({
          channelId: ch.id,
          kind: 'webhook',
          status: ok ? 'delivered' : 'failed',
          httpStatus: res?.status ?? null,
          timestamp,
        });
      } catch (err) {
        deliveries.push({
          channelId: ch.id,
          kind: 'webhook',
          status: 'failed',
          code: err?.code || 'delivery_failed',
          error: String(err?.message || 'Webhook delivery failed').slice(0, 200),
          timestamp,
        });
      }
    } else if (ch.kind === 'comms') {
      try {
        await notifyFn(db, {
          userId: anima.owner_user_id,
          source: 'anima_channel',
          kind: 'channel_reply',
          ref: `/workspace/anima/${anima.id}`,
          title: `${anima.name}${ch.label ? ` · ${ch.label}` : ''}`,
          detail: String(reply || summary || '').slice(0, 300),
          dedupeKey: `anima-ch:${ch.id}:${wake.id}`,
        });
        deliveries.push({
          channelId: ch.id,
          kind: 'comms',
          status: 'delivered',
          timestamp,
        });
      } catch (err) {
        deliveries.push({
          channelId: ch.id,
          kind: 'comms',
          status: 'failed',
          error: String(err?.message || 'Comms notification failed').slice(0, 200),
          timestamp,
        });
      }
    } else if (ch.kind === 'telegram') {
      const cfg = ch.config_json && typeof ch.config_json === 'object' ? ch.config_json : {};
      let botToken = process.env.TELEGRAM_BOT_TOKEN || null;
      try {
        if (cfg.botTokenEnc) botToken = decrypt(cfg.botTokenEnc);
      } catch { /* fall back to env */ }
      const chatId = ch.external_chat_id || cfg.chatId || null;
      if (!botToken || !chatId) {
        deliveries.push({
          channelId: ch.id,
          kind: 'telegram',
          status: 'skipped',
          error: !chatId ? 'Telegram chat not paired yet' : 'Telegram bot token not configured',
          timestamp,
        });
      } else {
        const text = `[${anima.name}]\n${String(reply || summary || '').slice(0, 3800)}`;
        try {
          const res = await httpRequest(`https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'User-Agent': 'XENO-Anima/3.0' },
            body: JSON.stringify({ chat_id: chatId, text }),
            timeoutMs: OUTBOUND_WEBHOOK_TIMEOUT_MS,
            maxBytes: 16_384,
          });
          const ok = res && res.status >= 200 && res.status < 300;
          deliveries.push({ channelId: ch.id, kind: 'telegram', status: ok ? 'delivered' : 'failed', httpStatus: res?.status ?? null, timestamp });
        } catch (err) {
          deliveries.push({ channelId: ch.id, kind: 'telegram', status: 'failed', error: String(err?.message || 'Telegram delivery failed').slice(0, 200), timestamp });
        }
      }
    } else if (ch.kind === 'discord' || ch.kind === 'slack') {
      const cfg = ch.config_json && typeof ch.config_json === 'object' ? ch.config_json : {};
      const targetUrl = cfg.url || null;
      if (!targetUrl) continue;
      try {
        validateOutboundWebhookUrl(targetUrl);
      } catch (err) {
        deliveries.push({ channelId: ch.id, kind: ch.kind, status: 'refused', code: err?.code || 'ssrf_refused', error: String(err?.message || 'Refused unsafe URL').slice(0, 200), timestamp });
        continue;
      }
      const msgText = `**${anima.name}**: ${String(reply || summary || '').slice(0, 1800)}`;
      const bodyStr = ch.kind === 'discord'
        ? JSON.stringify({ username: anima.name.slice(0, 80), content: msgText })
        : JSON.stringify({ text: `*${anima.name}*: ${String(reply || summary || '').slice(0, 2800)}` });
      try {
        const res = await httpRequest(targetUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'User-Agent': 'XENO-Anima/3.0' },
          body: bodyStr,
          timeoutMs: OUTBOUND_WEBHOOK_TIMEOUT_MS,
          maxBytes: 16_384,
        });
        const ok = res && res.status >= 200 && res.status < 300;
        deliveries.push({ channelId: ch.id, kind: ch.kind, status: ok ? 'delivered' : 'failed', httpStatus: res?.status ?? null, timestamp });
      } catch (err) {
        deliveries.push({ channelId: ch.id, kind: ch.kind, status: 'failed', error: String(err?.message || `${ch.kind} delivery failed`).slice(0, 200), timestamp });
      }
    } else if (ch.kind === 'email') {
      const cfg = ch.config_json && typeof ch.config_json === 'object' ? ch.config_json : {};
      try {
        let toEmail = cfg.email || null;
        if (!toEmail) {
          const uRow = (await db.query('SELECT email FROM users WHERE id = $1', [anima.owner_user_id]).catch(() => ({ rows: [] }))).rows[0];
          toEmail = uRow?.email || null;
        }
        if (!toEmail || !process.env.RESEND_API_KEY) {
          deliveries.push({ channelId: ch.id, kind: 'email', status: 'skipped', error: !toEmail ? 'No email address' : 'Email service not configured', timestamp });
        } else {
          const res = await httpRequest('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            },
            body: JSON.stringify({
              from: process.env.RESEND_FROM_EMAIL || 'XENO Anima <anima@xenosystem.ai>',
              to: [toEmail],
              subject: `${anima.name} · ${wake.source_kind === 'cron' ? 'Executive Brief' : 'Wake Update'}`,
              text: `${anima.name}${anima.role ? ` (${anima.role})` : ''}\n\n${String(reply || summary || '')}\n\nView in XENO: https://xenosystem.ai/workspace/anima/${anima.id}`,
            }),
            timeoutMs: OUTBOUND_WEBHOOK_TIMEOUT_MS,
            maxBytes: 16_384,
          });
          const ok = res && res.status >= 200 && res.status < 300;
          deliveries.push({ channelId: ch.id, kind: 'email', status: ok ? 'delivered' : 'failed', httpStatus: res?.status ?? null, timestamp });
        }
      } catch (err) {
        deliveries.push({ channelId: ch.id, kind: 'email', status: 'failed', error: String(err?.message || 'Email delivery failed').slice(0, 200), timestamp });
      }
    }
  }

  return deliveries;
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
    const dedicated = anima.vm_dedicated !== false && typeof computeSvc.createMachine === 'function';
    const idleStopMinutes = idleSecondsToStopMinutes(anima.idle_sleep_seconds ?? 900);
    if (dedicated) {
      const created = await computeSvc.createMachine(db, actor, {
        workspace: ws,
        name: `Anima: ${String(anima.name || 'Mind').slice(0, 60)}`,
        size: String(anima.vm_size || 'small'),
        purpose: 'cloud-agent',
        ...(anima.agent_identity_id ? { agentId: String(anima.agent_identity_id) } : {}),
        idempotencyKey: `anima-${anima.id}`,
        idleStopMinutes,
      });
      machineId = created.id;
      machineState = created.state;
    } else {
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
          idleStopMinutes,
        });
        machineId = created.id;
        machineState = created.state;
      }
    }
  }

  if (machineState !== 'running') {
    await computeSvc.startMachine(db, actor, machineId, { workspace: ws });
  }
  return { machineId, workspaceId: ws };
}

/**
 * Execute one claimed wake on the owner's Cloud Agent compute machine via `/machine/agenthost/anima-wake.mjs`,
 * enforcing `daily_credit_cap`, tool policy, structured Soul learning, session continuity, and channel delivery.
 */
export async function executeClaimedWake(db, wake, {
  computeSvc = compute,
  cloudAgentSvc = cloudAgent,
  shellCheck = shellEnabledFor,
  ensureWorkspace = ensurePersonalWorkspace,
  notifyFn = tell,
  httpRequest = safeRequest,
  now = new Date(),
  dispatchAcp = undefined,
  fetchImpl = fetch,
  listBridges = undefined,
} = {}) {
  const customComputeInjected = computeSvc !== compute;
  const nowDate = new Date(now);
  const nowIso = nowDate.toISOString();
  const todayUtc = nowIso.slice(0, 10);

  const anima = (await db.query('SELECT * FROM anima_instances WHERE id = $1', [wake.anima_id])).rows[0];
  if (!anima || anima.state === 'paused' || anima.state === 'archived') {
    await db.query(
      `UPDATE anima_wake_queue
          SET state = 'refused', error_message = $2,
              lease_owner = NULL, lease_until = NULL, ended_at = $3::timestamptz
        WHERE id = $1`,
      [wake.id, 'Anima is paused or archived', nowIso],
    );
    return { ok: false, state: 'refused' };
  }

  // Pre-wake daily_credit_cap gate (fail-closed BEFORE touching paid compute)
  const dailyCap = Number(anima.daily_credit_cap || 0);
  const spentDate = toUtcDateString(anima.daily_credits_date);
  const usedToday = spentDate === todayUtc ? Number(anima.daily_credits_used || 0) : 0;
  if (dailyCap > 0 && usedToday >= dailyCap) {
    const capMsg = `Daily credit cap reached (${usedToday.toFixed(2)} / ${dailyCap} credits used on ${todayUtc})`;
    await db.query(
      `UPDATE anima_wake_queue
          SET state = 'refused', error_message = $2,
              lease_owner = NULL, lease_until = NULL, ended_at = $3::timestamptz
        WHERE id = $1`,
      [wake.id, capMsg, nowIso],
    );
    await notifyFn(db, {
      userId: anima.owner_user_id,
      source: 'anima',
      kind: 'run_refused',
      ref: `/workspace/anima/${anima.id}`,
      title: `${anima.name} reached its daily credit cap`,
      detail: capMsg.slice(0, 300),
      dedupeKey: `anima-wake-refused:${wake.id}`,
    });
    return { ok: false, state: 'refused', error: capMsg };
  }

  const actor = { id: String(anima.owner_user_id), kind: 'human' };
  let soulEntries = [];
  try {
    soulEntries = await recallRelevantSoulEntries(db, anima, wake.prompt, { limit: 30, fetchImpl });
  } catch {
    soulEntries = (await db.query(
      `SELECT id, entry_kind, title, body, tags, state, pinned, enabled
         FROM anima_soul_entries WHERE anima_id = $1 AND state = 'kept' AND enabled = true
         ORDER BY pinned DESC, created_at DESC`,
      [anima.id],
    )).rows;
  }

  const memoryBlocks = (await db.query(
    `SELECT * FROM anima_memory_blocks WHERE anima_id = $1 ORDER BY block_key ASC`,
    [anima.id],
  ).catch(() => ({ rows: [] }))).rows || [];

  const fullPrompt = buildAnimaWakePrompt(anima, soulEntries, wake.prompt, { memoryBlocks });
  const wakePayload = wake.payload_json && typeof wake.payload_json === 'object' ? wake.payload_json : {};
  const approvedTools = new Set(Array.isArray(wakePayload.approvedTools) ? wakePayload.approvedTools.map(String) : []);
  const approvedOpIds = new Set(Array.isArray(wakePayload.approvedOpIds) ? wakePayload.approvedOpIds.map(String) : []);
  const readOnlyMode = Boolean(anima.read_only_mode || wakePayload.readOnlyMode);

  // Resolve concrete execution engine:
  //   - Explicit `personal_acp` / `xeno_api` / `cloud_agent` is always honored.
  //   - `auto` prefers Personal ACP (0 credits) → Cloud Agent VM → Native XENO API tool loop
  //     (preserving unit-test mocks when `computeSvc` is injected explicitly).
  const engineChoice = customComputeInjected && (!anima.execution_engine || anima.execution_engine === 'auto' || anima.execution_engine === 'cloud_agent')
    ? { engine: 'cloud_agent', acp: null }
    : await resolveExecutionEngine(db, anima, {
      shellCheck,
      ...(listBridges ? { listBridges } : {}),
    });

  await db.query(
    `UPDATE anima_instances SET state = 'waking', updated_at = now()
      WHERE id = $1 AND state NOT IN ('paused', 'archived')`,
    [anima.id],
  );

  let machineId = anima.compute_machine_id || null;
  let workspaceId = null;

  try {
    let summary = 'Completed';
    let channelReply = null;
    let structured = null;
    let sessionId = null;
    let runRef = null;
    let creditsUsed = 0;
    let engineUsed = engineChoice.engine;
    let awaitingApproval = false;
    let approvalId = null;

    if (engineChoice.engine === 'personal_acp') {
      await db.query(`UPDATE anima_wake_queue SET state = 'running', execution_engine_used = 'personal_acp' WHERE id = $1`, [wake.id]);
      await db.query(`UPDATE anima_instances SET state = 'awake', updated_at = now() WHERE id = $1 AND state NOT IN ('paused', 'archived')`, [anima.id]);
      const out = await executeWakeViaPersonalAcp(db, anima, wake, fullPrompt, engineChoice.acp, {
        ...(dispatchAcp ? { dispatchSubagent: dispatchAcp } : {}),
      });
      summary = out.summary;
      structured = out.structured;
      channelReply = out.channelReply;
      sessionId = out.sessionId;
      runRef = out.runRef;
      creditsUsed = out.creditsUsed;
    } else if (engineChoice.engine === 'xeno_api') {
      await db.query(`UPDATE anima_wake_queue SET state = 'running', execution_engine_used = 'xeno_api' WHERE id = $1`, [wake.id]);
      await db.query(`UPDATE anima_instances SET state = 'awake', updated_at = now() WHERE id = $1 AND state NOT IN ('paused', 'archived')`, [anima.id]);
      const out = await executeWakeViaXenoApi(db, anima, wake, fullPrompt, {
        fetchImpl,
        approvedTools,
        approvedOpIds,
        readOnlyMode,
      });
      summary = out.summary;
      structured = out.structured;
      channelReply = out.channelReply;
      sessionId = out.sessionId;
      runRef = out.runRef;
      creditsUsed = out.creditsUsed;
      awaitingApproval = Boolean(out.awaitingApproval);
      approvalId = out.approvalId || null;
    } else {
      // Cloud Agent VM execution (`anima-wake.mjs`)
      const promptFile = `${ANIMA_PROMPT_DIR}/${wake.id}.prompt.txt`;
      const schemaFile = `${ANIMA_PROMPT_DIR}/${wake.id}.schema.json`;
      const manifestFile = `${ANIMA_PROMPT_DIR}/${wake.id}.manifest.json`;

      const toolPolicy = buildToolPolicy(anima.allowed_tools);
      const rawModelPref = typeof anima.model_pref === 'string' ? anima.model_pref.trim() : '';
      const resolvedModelPref = !rawModelPref || rawModelPref === 'auto' || rawModelPref.startsWith('acp::')
        ? await chatModelFor(db, anima.owner_user_id, 'auto')
        : rawModelPref;
      const model = typeof resolvedModelPref === 'string' && /^[A-Za-z0-9._:/-]{1,100}$/.test(resolvedModelPref.trim())
        ? resolvedModelPref.trim()
        : undefined;
      const permissionMode = permissionProfileToCliMode(readOnlyMode ? 'read-only' : anima.permission_profile);
      const manifest = {
        animaId: String(anima.id),
        wakeId: String(wake.id),
        promptFile,
        schemaFile,
        permissionMode,
        ...(model ? { model } : {}),
        ...(anima.last_session_id ? { resumeSessionId: String(anima.last_session_id) } : {}),
        disallowedTools: toolPolicy.disallowedTools,
        allowedTools: toolPolicy.allowedTools,
        maxIterations: DEFAULT_MAX_ITERATIONS,
      };

      const resolved = await resolveOwnerCloudMachine(db, actor, anima, { computeSvc, shellCheck, ensureWorkspace });
      machineId = resolved.machineId;
      workspaceId = resolved.workspaceId;

      try {
        await cloudAgentSvc.ensureModelKey(db, actor, machineId, workspaceId);
      } catch (err) {
        const msg = String(err?.message || '');
        const cold = err?.code === 'machine_not_running'
          || err?.status === 409
          || /start the machine first|machine is not running|not running/i.test(msg);
        if (!cold) throw err;
        if (typeof computeSvc.stopMachine === 'function') {
          await computeSvc.stopMachine(db, actor, machineId, { workspace: workspaceId }).catch(() => {});
        }
        await computeSvc.startMachine(db, actor, machineId, { workspace: workspaceId });
        await cloudAgentSvc.ensureModelKey(db, actor, machineId, workspaceId);
      }

      await db.query(
        `UPDATE anima_wake_queue SET state = 'running', execution_engine_used = 'cloud_agent' WHERE id = $1`,
        [wake.id],
      );
      await db.query(
        `UPDATE anima_instances SET state = 'awake', compute_machine_id = $2, updated_at = now()
          WHERE id = $1 AND state NOT IN ('paused', 'archived')`,
        [anima.id, machineId],
      );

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
      await computeSvc.writeMachineFile(db, actor, machineId, {
        path: schemaFile,
        content: JSON.stringify(ANIMA_WAKE_OUTPUT_SCHEMA, null, 2),
        workspace: workspaceId,
      });
      await computeSvc.writeMachineFile(db, actor, machineId, {
        path: manifestFile,
        content: JSON.stringify(manifest, null, 2),
        workspace: workspaceId,
      });

      let execRes;
      try {
        execRes = await computeSvc.execMachine(db, actor, machineId, {
          argv: ['node', ANIMA_WAKE_SCRIPT, manifestFile],
          timeoutMs: WAKE_EXEC_TIMEOUT_MS,
          workspace: workspaceId,
        });
      } finally {
        await computeSvc.execMachine(db, actor, machineId, {
          argv: ['rm', '-f', promptFile, schemaFile, manifestFile],
          timeoutMs: 10_000,
          workspace: workspaceId,
        }).catch(() => {});
      }

      let parsed = null;
      for (const line of String(execRes?.stdout || '').trim().split('\n').reverse()) {
        try { parsed = JSON.parse(line); break; } catch { /* scan backwards for JSON summary */ }
      }

      if (execRes?.timedOut || (execRes?.exitCode ?? 1) !== 0 || parsed?.ok === false) {
        const errMsg = parsed?.error || (execRes?.timedOut
          ? 'Wake execution timed out'
          : String(execRes?.stderr || execRes?.stdout || 'Anima run exited with error').slice(-600));
        throw Object.assign(new Error(errMsg), { code: execRes?.timedOut ? 'wake_timeout' : 'wake_exec_failed' });
      }

      structured = parsed?.structured_output && typeof parsed.structured_output === 'object'
        ? parsed.structured_output
        : null;
      summary = String(
        structured?.summary || parsed?.result || parsed?.answer || parsed?.summary || execRes?.stdout || 'Completed',
      ).trim().slice(0, 4000);
      channelReply = typeof structured?.channelReply === 'string' && structured.channelReply.trim()
        ? structured.channelReply.trim().slice(0, 4000)
        : null;
      sessionId = parsed?.session_id ? String(parsed.session_id).trim().slice(0, 200) : null;
      runRef = sessionId ? sessionId.slice(0, 120) : `mch:${machineId}`;

      const rawCostUsd = Number(parsed?.estimated_cost_usd || 0);
      creditsUsed = Number.isFinite(rawCostUsd) && rawCostUsd > 0
        ? Number(Math.max(0.01, rawCostUsd * 100).toFixed(4))
        : 0.1;
    }

    // Mechanical human-in-the-loop pause: hold wake in `awaiting_approval` until owner decides
    if (awaitingApproval) {
      await db.query(
        `UPDATE anima_wake_queue
            SET state = 'awaiting_approval', run_ref = $2, result_summary = $3,
                credits_used = $4, execution_engine_used = $5,
                lease_owner = NULL, lease_until = NULL
          WHERE id = $1`,
        [wake.id, runRef, summary, creditsUsed, engineUsed],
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
        kind: 'approval_needed',
        ref: `/workspace/anima/${anima.id}`,
        title: `${anima.name} needs your approval`,
        detail: summary.slice(0, 300),
        dedupeKey: `anima-approval:${approvalId || wake.id}`,
      });
      emitWorkspaceEvent(anima.owner_user_id, { type: 'command_center_dirty', source: 'anima_approval', ref: String(anima.id) });
      return { ok: true, state: 'awaiting_approval', approvalId, summary, engineUsed, creditsUsed };
    }

    const proposals = await ingestSoulProposals(db, anima.id, wake.id, structured);
    const deliveries = await deliverWakeToChannels(db, anima, wake, {
      summary,
      reply: channelReply,
      sessionId,
      now: nowDate,
      notifyFn,
      httpRequest,
    });

    await db.query(
      `UPDATE anima_wake_queue
          SET state = 'completed',
              run_ref = $2,
              session_id = $3,
              result_summary = $4,
              credits_used = $5,
              soul_proposals_count = $6,
              channel_deliveries = $7::jsonb,
              execution_engine_used = $9,
              swarm_output = $10::jsonb,
              error_message = NULL,
              lease_owner = NULL,
              lease_until = NULL,
              ended_at = $8::timestamptz
        WHERE id = $1`,
      [
        wake.id, runRef, sessionId, summary, creditsUsed, proposals.inserted,
        JSON.stringify(deliveries), nowIso, engineUsed,
        JSON.stringify({ summary, animaName: anima.name, engineUsed }),
      ],
    );
    await db.query(
      `UPDATE anima_instances
          SET state = CASE WHEN state IN ('waking', 'awake') THEN 'asleep' ELSE state END,
              last_wake_at = $2::timestamptz,
              last_heartbeat_at = CASE WHEN $3 = 'heartbeat' THEN $2::timestamptz ELSE last_heartbeat_at END,
              compute_machine_id = COALESCE(compute_machine_id, $4),
              last_session_id = COALESCE($5, last_session_id),
              last_brief_summary = $8,
              last_brief_at = $2::timestamptz,
              daily_credits_used = CASE WHEN daily_credits_date = $6::date THEN daily_credits_used + $7::numeric ELSE $7::numeric END,
              daily_credits_date = $6::date,
              updated_at = now()
        WHERE id = $1`,
      [anima.id, nowIso, String(wake.source_kind || ''), machineId, sessionId, todayUtc, creditsUsed, summary.slice(0, 1200)],
    );

    // Dev › Automate platform event bus: notify workflows listening for anima.wake.completed (fail-safe)
    try {
      const wf = await import('../services/xenoWorkflow.js');
      await wf.onAnimaWakeCompleted(db, { anima, wake, summary, workspaceId: anima.workspace_id || null });
    } catch {}

    // True Sequential Handoff & Orchestrated Swarm Chaining
    if (wakePayload.mode === 'handoff' && Array.isArray(wakePayload.remainingStages) && wakePayload.remainingStages.length > 0) {
      const [nextStage, ...afterStages] = wakePayload.remainingStages;
      const nextStageNum = Number(wakePayload.stage || 1) + 1;
      const totalStages = Number(wakePayload.totalStages || nextStageNum);
      const nextPrompt = [
        `Swarm "${wakePayload.swarmName || 'Swarm'}" (sequential handoff stage ${nextStageNum}/${totalStages}).`,
        `Previous stage (${anima.name}) output:\n${summary}`,
        afterStages[0] ? `Next handoff target after you: ${afterStages[0].name}.` : 'You are the final stage — produce the final deliverable.',
        wakePayload.swarmInstructions ? `Swarm instructions:\n${wakePayload.swarmInstructions}` : '',
        wakePayload.taskText ? `Original task:\n${wakePayload.taskText}` : '',
      ].filter(Boolean).join('\n\n');

      await enqueueWake(db, anima.owner_user_id, nextStage.id, {
        prompt: nextPrompt,
        sourceKind: 'swarm:handoff',
        dedupeKey: `swarm:${wakePayload.swarmRunId}:${nextStage.id}:${nextStageNum}`,
        swarmRunId: wakePayload.swarmRunId,
        swarmStage: nextStageNum,
        payload: {
          ...wakePayload,
          stage: nextStageNum,
          remainingStages: afterStages,
          previousOutput: { animaId: anima.id, animaName: anima.name, summary },
        },
        overlapPolicy: 'allow',
      }).catch(() => {});
    } else if (wakePayload.mode === 'orchestrate' && wakePayload.role === 'delegate' && wakePayload.orchestratorAnimaId && wakePayload.swarmRunId) {
      const delRes = await db.query(
        `SELECT q.state, q.result_summary, a.name AS anima_name
           FROM anima_wake_queue q
           JOIN anima_instances a ON a.id = q.anima_id
          WHERE q.swarm_run_id = $1 AND q.source_kind = 'swarm:orchestrate_delegate'`,
        [wakePayload.swarmRunId],
      ).catch(() => ({ rows: [] }));
      const delRows = delRes.rows || [];
      const expected = Number(wakePayload.expectedDelegates || delRows.length);
      const allDone = delRows.length >= expected && delRows.every((r) => ['completed', 'failed', 'refused'].includes(r.state));
      if (allDone) {
        const synthesisInput = delRows.map((r, i) => `### Delegate ${i + 1}: ${r.anima_name} (${r.state})\n${r.result_summary || '(no output)'}`).join('\n\n');
        const leadPrompt = [
          `Swarm "${wakePayload.swarmName || 'Swarm'}" — Lead Orchestrator Final Synthesis.`,
          wakePayload.taskText ? `Original task:\n${wakePayload.taskText}` : '',
          `Delegate reports:\n${synthesisInput}`,
          'Synthesize all delegate outputs into one cohesive final answer and action plan.',
        ].filter(Boolean).join('\n\n');

        await enqueueWake(db, anima.owner_user_id, wakePayload.orchestratorAnimaId, {
          prompt: leadPrompt,
          sourceKind: 'swarm:orchestrate_synthesis',
          dedupeKey: `swarm:${wakePayload.swarmRunId}:lead-synthesis`,
          swarmRunId: wakePayload.swarmRunId,
          swarmStage: expected + 1,
          payload: { ...wakePayload, role: 'orchestrator' },
          overlapPolicy: 'allow',
        }).catch(() => {});
      }
    }

    await notifyFn(db, {
      userId: anima.owner_user_id,
      source: 'anima',
      kind: 'run_finished',
      ref: `/workspace/anima/${anima.id}`,
      title: `${anima.name} finished its wake`,
      detail: summary.slice(0, 300),
      dedupeKey: `anima-wake-ok:${wake.id}`,
    });
    emitWorkspaceEvent(anima.owner_user_id, { type: 'command_center_dirty', source: 'anima', ref: String(anima.id) });

    return {
      ok: true,
      state: 'completed',
      engineUsed,
      summary,
      runRef,
      sessionId,
      creditsUsed,
      soulProposalsCount: proposals.inserted,
      soulProposalsRejected: proposals.rejected,
      channelDeliveries: deliveries,
    };
  } catch (error) {
    const safeError = String(error?.message || 'Anima wake failed').slice(0, 600);

    await db.query(
      `UPDATE anima_wake_queue
          SET state = 'failed',
              error_message = $2,
              lease_owner = NULL,
              lease_until = NULL,
              ended_at = $3::timestamptz
        WHERE id = $1`,
      [wake.id, safeError, nowIso],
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

    // v4 Erlang/OTP Swarm Supervision hook: evaluate restart strategy & MaxR/MaxT circuit breaker
    let supervision = null;
    if (wakePayload.swarmId) {
      const swarmRow = (await db.query(
        'SELECT * FROM anima_swarms WHERE id = $1',
        [wakePayload.swarmId],
      ).catch(() => ({ rows: [] }))).rows[0];
      if (swarmRow) {
        supervision = await evaluateSupervisionFailure(db, swarmRow, wake, {
          errorMessage: safeError,
          enqueueWakeFn: enqueueWake,
          notifyFn,
          now: nowDate,
        }).catch(() => null);
      }
    }

    return { ok: false, state: 'failed', error: safeError, supervision };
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
