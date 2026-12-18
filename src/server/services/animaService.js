/**
 * animaService.js — XENO Anima 24/7 Runtime service (Item 10).
 *
 * "A Mind is given. A Soul is earned."
 *
 * Owns the canonical server-side runtime state for always-on Animas:
 *   - anima_instances    authored Mind + runtime state + signed Soul fingerprint
 *   - anima_triggers     cron / RRULE / heartbeat / channel / mention / task / webhook schedules
 *   - anima_wake_queue   durable wake & execution log (consumed by workers/animaWakeWorker.js)
 *   - anima_channels     XENO Comms, Telegram pairing, and HMAC-signed Webhooks
 *   - anima_soul_entries earned memories & self-taught skills (Keep / Discard / Pin / Forget)
 *   - anima_swarms       multi-Anima handoff / broadcast / orchestrate groups
 *
 * Security invariants (fail-closed):
 *   - Every query is strictly scoped to `owner_user_id` (human actor only, never cross-tenant).
 *   - Mind text, purpose, rules, and Soul entries are validated and scanned for prompt-injection
 *     via `@xenosystem/anima-mind` before persisting.
 *   - Every Mind or Soul mutation deterministically re-signs `soul_fingerprint` (SHA-256).
 *   - Channel secrets (webhook HMAC secret) are hashed at rest and shown once at creation.
 */
import crypto from 'node:crypto';
import net from 'node:net';
import {
  MIND_FORMAT_VERSION,
  createMind as buildAnimaMind,
  serializeMind,
  validateMindText,
  scanMind,
  scanForInjection,
  blockingFindings,
  formatFinding,
} from '@xenosystem/anima-mind';
import { calculateNextScheduleOccurrence, validateIanaTimeZone } from './chatScheduleRecurrence.js';
import { apiOrigin } from '../config/hosts.js';
import { isForbiddenAddress, isXenoHost } from '../utils/safeEndpoint.js';
import { encrypt, decrypt } from '../utils/secretBox.js';
import { emitWorkspaceEvent } from './commandCenter.js';
import { EXECUTION_ENGINES, DEFAULT_MCP_CATEGORIES, embedTextBestEffort } from './animaEngine.js';
import { appendSessionEvent } from './animaJournal.js';
import { SUPERVISION_STRATEGIES, buildOrchestratorDagPlan } from './animaSupervisor.js';

export class AnimaError extends Error {
  constructor(message, code, status = 400, details = null) {
    super(message);
    this.name = 'AnimaError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MACHINE_ID_RE = /^mch_[0-9a-f]{32}$/;

export const ANIMA_STATES = ['provisioned', 'asleep', 'waking', 'awake', 'paused', 'archived'];
export const AUTONOMY_MODES = ['ask', 'within', 'act'];
export const PERMISSION_PROFILES = ['read-only', 'standard', 'trusted-workspace', 'full-access'];
export const HOST_MODES = ['pc', 'compute_vm', 'auto'];

function executionEngineToHostModeLocal(engine) {
  const e = String(engine || 'auto').trim().toLowerCase();
  if (e === 'personal_acp') return 'pc';
  if (e === 'cloud_agent') return 'compute_vm';
  return 'auto';
}

function hostModeToExecutionEngineLocal(hostMode) {
  const m = String(hostMode || 'auto').trim().toLowerCase();
  if (m === 'pc') return 'personal_acp';
  if (m === 'compute_vm') return 'cloud_agent';
  return 'auto';
}
export const TRIGGER_KINDS = ['cron', 'heartbeat', 'channel_message', 'mention', 'task_event', 'webhook'];
export const MISFIRE_POLICIES = ['coalesce', 'skip', 'catch_up'];
export const OVERLAP_POLICIES = ['skip', 'queue_one', 'allow'];
export const CHANNEL_KINDS = ['comms', 'telegram', 'discord', 'slack', 'email', 'webhook'];
export const SOUL_ENTRY_KINDS = ['memory', 'skill'];
export const SOUL_ENTRY_STATES = ['new', 'kept', 'discarded'];
export const SWARM_MODES = ['handoff', 'broadcast', 'orchestrate'];
export const DEFAULT_ALLOWED_TOOLS = Object.freeze({
  web: true,
  files: true,
  mail: false,
  code: false,
  spend: false,
});

function assertUuid(value, label, code = 'invalid_id') {
  const s = String(value || '').trim();
  if (!UUID_RE.test(s)) throw new AnimaError(`Invalid ${label}`, code, 400);
  return s;
}

function assertOwner(ownerUserId) {
  const s = String(ownerUserId || '').trim();
  if (!UUID_RE.test(s)) throw new AnimaError('Authentication required', 'not_signed_in', 401);
  return s;
}

const slugOf = (s) => String(s || 'anima').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'anima';

/** Canonical JSON serialization with sorted object keys for deterministic SHA-256 fingerprints. */
export function canonicalJson(value) {
  if (value === null || value === undefined) return 'null';
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/** Deterministic SHA-256 fingerprint over the canonical Mind + kept Soul entries. */
export function computeSoulFingerprint(anima, soulEntries = []) {
  const kept = (Array.isArray(soulEntries) ? soulEntries : [])
    .filter((e) => e && e.state === 'kept')
    .map((e) => ({
      id: String(e.id || ''),
      entryKind: e.entry_kind ?? e.entryKind,
      title: String(e.title || ''),
      body: String(e.body || ''),
      tags: Array.isArray(e.tags) ? [...e.tags].map(String).sort() : [],
      pinned: Boolean(e.pinned),
      enabled: e.enabled !== false,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));

  const payload = {
    version: 1,
    mind: {
      id: String(anima.id || ''),
      name: String(anima.name || ''),
      role: String(anima.role || ''),
      purpose: String(anima.purpose || ''),
      autonomyMode: String(anima.autonomy_mode ?? anima.autonomyMode ?? 'within'),
      modelPref: String(anima.model_pref ?? anima.modelPref ?? 'auto'),
      allowedTools: anima.allowed_tools ?? anima.allowedTools ?? DEFAULT_ALLOWED_TOOLS,
      rulesText: String(anima.rules_text ?? anima.rulesText ?? ''),
    },
    soul: kept,
  };
  return crypto.createHash('sha256').update(canonicalJson(payload), 'utf8').digest('hex');
}

function normalizeAllowedTools(raw, fallback = DEFAULT_ALLOWED_TOOLS) {
  if (raw === undefined) return { ...fallback };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new AnimaError('allowedTools must be an object of boolean flags', 'invalid_tools');
  }
  const out = { ...fallback };
  for (const [k, v] of Object.entries(raw)) {
    if (!/^[a-z][a-z0-9_-]{0,31}$/i.test(k)) throw new AnimaError(`Invalid tool key "${k}"`, 'invalid_tools');
    out[k] = Boolean(v);
  }
  return out;
}

/** Compose canonical mind.xeno text for an Anima instance using @xenosystem/anima-mind. */
export function buildMindXenoText({ name, role, purpose, rulesText }) {
  const base = buildAnimaMind({
    id: slugOf(name),
    name: String(name || 'Anima'),
    role: String(role || purpose || 'Autonomous assistant').slice(0, 240) || undefined,
  });
  const sections = [];
  if (purpose && String(purpose).trim()) sections.push(`## Purpose\n\n${String(purpose).trim()}`);
  if (rulesText && String(rulesText).trim()) sections.push(`## Rules\n\n${String(rulesText).trim()}`);
  const raw = sections.length ? `${sections.join('\n\n')}\n` : base.body.raw;
  return serializeMind({
    manifest: { ...base.manifest, xeno_mind_version: MIND_FORMAT_VERSION },
    body: { raw, sections: [] },
  });
}

/** Validate and scan either an uploaded mind.xeno or authored Mind fields via @xenosystem/anima-mind. */
export function validateAndScanMind({ name, role, purpose, rulesText, mindText }) {
  if (mindText !== undefined && mindText !== null) {
    if (typeof mindText !== 'string' || !mindText.trim()) {
      throw new AnimaError('mindText must be a non-empty mind.xeno string', 'invalid_mind');
    }
    if (mindText.length > 64 * 1024) {
      throw new AnimaError('A mind.xeno file is at most 64 KB', 'mind_too_large');
    }
    const v = validateMindText(mindText);
    if (!v.ok) {
      throw new AnimaError(
        'Invalid mind.xeno format',
        'invalid_mind',
        400,
        v.errors.map((e) => String(e.message || e.path || e)).slice(0, 10),
      );
    }
    const blocking = blockingFindings(scanMind(v.mind));
    if (blocking.length) {
      throw new AnimaError(
        'This Mind contains instructions that try to take over the agent and was refused',
        'mind_unsafe',
        422,
        blocking.slice(0, 5).map(formatFinding),
      );
    }
    return {
      parsed: v.mind,
      name: name || v.mind.manifest.name,
      role: role !== undefined ? role : (v.mind.manifest.role || ''),
      purpose: purpose !== undefined ? purpose : (v.mind.manifest.role || ''),
      rulesText: rulesText !== undefined ? rulesText : v.mind.body.raw,
    };
  }

  // Scan authored fields by serializing into a canonical Mind and running the exact Anima scanner.
  const xenoText = buildMindXenoText({ name: name || 'Anima', role, purpose, rulesText });
  const v = validateMindText(xenoText);
  if (v.ok) {
    const blocking = blockingFindings(scanMind(v.mind));
    if (blocking.length) {
      throw new AnimaError(
        'Mind instructions triggered injection safety guard',
        'mind_unsafe',
        422,
        blocking.slice(0, 5).map(formatFinding),
      );
    }
  }
  return { name, role, purpose, rulesText };
}

function scanUntrustedSoulText(title, body) {
  const combined = `${String(title || '')}\n${String(body || '')}`;
  const findings = blockingFindings(scanForInjection(combined, { source: 'soul_entry' }));
  if (findings.length) {
    throw new AnimaError(
      'Soul entry triggered prompt-injection safety guard',
      'soul_unsafe',
      422,
      findings.slice(0, 5).map(formatFinding),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Trigger Schedule / Cron / RRULE / Heartbeat Next-Run Computation
// ─────────────────────────────────────────────────────────────────────────────

function parseCronField(field, min, max, isDow = false) {
  const set = new Set();
  const parts = String(field || '').trim().split(',');
  if (!parts.length) return null;
  for (const part of parts) {
    if (!part) return null;
    const [rangePart, stepPart] = part.split('/');
    if (part.split('/').length > 2) return null;
    const step = stepPart === undefined ? 1 : Number(stepPart);
    if (!Number.isInteger(step) || step < 1 || step > max - min + 1) return null;

    let start;
    let end;
    if (rangePart === '*') {
      start = min;
      end = max;
    } else if (rangePart.includes('-')) {
      const [a, b] = rangePart.split('-');
      if (rangePart.split('-').length !== 2) return null;
      start = Number(a);
      end = Number(b);
      if (!Number.isInteger(start) || !Number.isInteger(end)) return null;
      if (isDow && start === 7) start = 0;
      if (isDow && end === 7) end = 7;
      if (start < min || end > (isDow ? 7 : max) || start > end) return null;
    } else {
      const val = Number(rangePart);
      if (!Number.isInteger(val)) return null;
      if (isDow && val === 7) {
        start = 0;
        end = 0;
      } else {
        if (val < min || val > max) return null;
        start = val;
        end = val;
      }
    }
    for (let v = start; v <= end; v += step) {
      set.add(isDow && v === 7 ? 0 : v);
    }
  }
  return set.size ? set : null;
}

const cronFmtCache = new Map();
function cronPartsInTz(date, timeZone) {
  let fmt = cronFmtCache.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour12: false,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      weekday: 'short',
      hour: 'numeric',
      minute: 'numeric',
    });
    cronFmtCache.set(timeZone, fmt);
  }
  const map = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  const dowMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    month: Number(map.month),
    day: Number(map.day),
    dow: dowMap[map.weekday],
    hour: Number(map.hour) % 24,
    minute: Number(map.minute),
  };
}

/**
 * Compute the next UTC instant after `fromDate` matching a standard 5-field cron expression
 * (`minute hour dom month dow`) in the given IANA timezone.
 */
export function nextCronOccurrence(cronExpr, timeZone = 'UTC', fromDate = new Date()) {
  if (!validateIanaTimeZone(timeZone)) {
    throw new AnimaError('Invalid IANA timezone', 'invalid_timezone');
  }
  const fields = String(cronExpr || '').trim().split(/\s+/);
  if (fields.length !== 5) {
    throw new AnimaError('cronExpr must have 5 fields (minute hour day-of-month month day-of-week)', 'invalid_cron');
  }
  const minutes = parseCronField(fields[0], 0, 59);
  const hours = parseCronField(fields[1], 0, 23);
  const doms = parseCronField(fields[2], 1, 31);
  const months = parseCronField(fields[3], 1, 12);
  const dows = parseCronField(fields[4], 0, 7, true);
  if (!minutes || !hours || !doms || !months || !dows) {
    throw new AnimaError(`Invalid cron expression "${cronExpr}"`, 'invalid_cron');
  }
  const domWild = fields[2] === '*';
  const dowWild = fields[4] === '*';

  // Start at the next whole minute strictly after fromDate.
  const startMs = Math.floor(new Date(fromDate).getTime() / 60_000) * 60_000 + 60_000;
  const maxMinutes = 366 * 24 * 60;
  let cursorMs = startMs;
  for (let steps = 0; steps < maxMinutes; steps += 1) {
    const candidate = new Date(cursorMs);
    const p = cronPartsInTz(candidate, timeZone);
    if (!months.has(p.month)) {
      // Jump ahead by 1 day (minus current hour/min) to avoid slow minute-by-minute scans across months.
      cursorMs += (24 * 60 - (p.hour * 60 + p.minute)) * 60_000;
      steps += Math.max(0, 24 * 60 - (p.hour * 60 + p.minute) - 1);
      continue;
    }
    const domMatch = doms.has(p.day);
    const dowMatch = dows.has(p.dow);
    const dayOk = (domWild && dowWild)
      ? true
      : domWild ? dowMatch : dowWild ? domMatch : (domMatch || dowMatch);
    if (!dayOk) {
      cursorMs += (24 * 60 - (p.hour * 60 + p.minute)) * 60_000;
      steps += Math.max(0, 24 * 60 - (p.hour * 60 + p.minute) - 1);
      continue;
    }
    if (!hours.has(p.hour)) {
      cursorMs += (60 - p.minute) * 60_000;
      steps += Math.max(0, 60 - p.minute - 1);
      continue;
    }
    if (minutes.has(p.minute)) return candidate;
    cursorMs += 60_000;
  }
  throw new AnimaError('Cron expression does not fire within the next year', 'invalid_cron');
}

/**
 * Compute `next_run_at` for an Anima trigger (pure, testable).
 * Returns a Date or null (for disabled or event-driven triggers).
 */
export function computeNextRunAt(trigger, fromDate = new Date()) {
  const enabled = trigger.enabled !== false;
  if (!enabled) return null;
  const kind = trigger.kind;
  const base = new Date(fromDate);
  if (!Number.isFinite(base.getTime())) throw new AnimaError('Invalid reference timestamp', 'invalid_time');

  if (kind === 'heartbeat') {
    const interval = Number(trigger.interval_minutes ?? trigger.intervalMinutes ?? 30);
    if (!Number.isInteger(interval) || interval < 1 || interval > 43200) {
      throw new AnimaError('Heartbeat intervalMinutes must be an integer between 1 and 43200', 'invalid_schedule');
    }
    return new Date(base.getTime() + interval * 60_000);
  }

  if (kind === 'cron') {
    const tz = String(trigger.timezone || 'UTC').trim() || 'UTC';
    if (!validateIanaTimeZone(tz)) throw new AnimaError('Invalid IANA timezone', 'invalid_timezone');
    const rrule = trigger.rrule ? String(trigger.rrule).trim() : '';
    const cronExpr = trigger.cron_expr ?? trigger.cronExpr ?? '';
    const interval = trigger.interval_minutes ?? trigger.intervalMinutes ?? null;

    if (rrule) {
      const dtstartLocal = base.toISOString().slice(0, 19);
      try {
        return calculateNextScheduleOccurrence({
          scheduleKind: 'recurring',
          dtstartLocal,
          timeZone: tz,
          rrule,
          after: base,
        });
      } catch (e) {
        throw new AnimaError(e.message || 'Invalid RRULE', 'invalid_schedule');
      }
    }
    if (String(cronExpr).trim()) {
      return nextCronOccurrence(String(cronExpr).trim(), tz, base);
    }
    if (interval != null) {
      const mins = Number(interval);
      if (!Number.isInteger(mins) || mins < 1 || mins > 43200) {
        throw new AnimaError('intervalMinutes must be an integer between 1 and 43200', 'invalid_schedule');
      }
      return new Date(base.getTime() + mins * 60_000);
    }
    throw new AnimaError('Cron triggers require cronExpr, rrule, or intervalMinutes', 'invalid_schedule');
  }

  // Event-driven triggers (channel_message, mention, task_event, webhook) do not fire on a clock.
  return null;
}

function toDateIsoOnly(value) {
  if (!value) return null;
  if (typeof value === 'string') {
    const t = value.trim();
    return /^\d{4}-\d{2}-\d{2}/.test(t) ? t.slice(0, 10) : null;
  }
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  return null;
}

/**
 * Strict outbound webhook URL validator (SSRF guard).
 * Refuses non-https, embedded credentials, localhost/internal domains, XENO hosts,
 * and private/loopback/link-local/metadata/ULA IP literals before any network I/O.
 */
export function validateOutboundWebhookUrl(rawUrl) {
  let url;
  try {
    url = new URL(String(rawUrl || '').trim());
  } catch {
    throw new AnimaError('Outbound webhook URL is not a valid URL', 'endpoint_invalid', 400);
  }
  if (url.protocol !== 'https:') {
    throw new AnimaError('Outbound webhook URL must use https://', 'endpoint_not_https', 400);
  }
  if (url.username || url.password) {
    throw new AnimaError('Outbound webhook URL must not embed credentials', 'endpoint_has_credentials', 400);
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, '').replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new AnimaError('Outbound webhook URL cannot target localhost or internal hosts', 'endpoint_forbidden_address', 400);
  }
  if (isXenoHost(host)) {
    throw new AnimaError('Outbound webhook URL cannot target XENO itself', 'endpoint_is_xeno', 400);
  }
  if (net.isIP(host) && isForbiddenAddress(host)) {
    throw new AnimaError('Outbound webhook URL resolves to a non-public address', 'endpoint_forbidden_address', 400);
  }
  return url;
}

/** Compute the canonical `X-Xeno-Anima-Signature` header (`sha256=<hex>`) over raw bytes. */
export function signAnimaWebhookPayload(secret, rawBody) {
  const buf = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody ?? ''), 'utf8');
  return `sha256=${crypto.createHmac('sha256', String(secret)).update(buf).digest('hex')}`;
}

/** Constant-time HMAC-SHA256 verification for `X-Xeno-Anima-Signature: sha256=<hex>`. */
export function verifyAnimaWebhookSignature(secret, rawBody, signatureHeader) {
  if (!secret || typeof signatureHeader !== 'string') return false;
  const match = /^sha256=([0-9a-f]{64})$/i.exec(signatureHeader.trim());
  if (!match) return false;
  const buf = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody ?? ''), 'utf8');
  const expected = crypto.createHmac('sha256', String(secret)).update(buf).digest();
  const provided = Buffer.from(match[1].toLowerCase(), 'hex');
  return expected.length === provided.length && crypto.timingSafeEqual(expected, provided);
}

// ─────────────────────────────────────────────────────────────────────────────
// Row Shapers
// ─────────────────────────────────────────────────────────────────────────────

function shapeMind(r) {
  return {
    id: r.id,
    ownerUserId: r.owner_user_id,
    workspaceId: r.workspace_id || null,
    agentIdentityId: r.agent_identity_id || null,
    computeMachineId: r.compute_machine_id || null,
    name: r.name,
    role: r.role || '',
    purpose: r.purpose || '',
    state: r.state,
    autonomyMode: r.autonomy_mode,
    permissionProfile: r.permission_profile || 'standard',
    hostMode: executionEngineToHostModeLocal(r.execution_engine),
    executionEngine: r.execution_engine || 'auto',
    vmDedicated: r.vm_dedicated !== false,
    vmSize: r.vm_size || 'small',
    vmRegion: r.vm_region || 'eu-central-1',
    lastVmSnapshotId: r.last_vm_snapshot_id || null,
    acpProviderPref: r.acp_provider_pref || null,
    divisionId: r.division_id || null,
    mcpCategories: Array.isArray(r.mcp_categories) ? r.mcp_categories : [...DEFAULT_MCP_CATEGORIES],
    proactiveBriefEnabled: Boolean(r.proactive_brief_enabled),
    proactiveBriefTime: r.proactive_brief_time || '08:30',
    lastBriefSummary: r.last_brief_summary || null,
    lastBriefAt: r.last_brief_at || null,
    modelPref: r.model_pref,
    allowedTools: r.allowed_tools || { ...DEFAULT_ALLOWED_TOOLS },
    rulesText: r.rules_text || '',
    idleSleepSeconds: Number(r.idle_sleep_seconds ?? 900),
    dailyCreditCap: Number(r.daily_credit_cap ?? 200),
    dailyCreditsUsed: Number(r.daily_credits_used ?? 0),
    dailyCreditsDate: toDateIsoOnly(r.daily_credits_date),
    lastSessionId: r.last_session_id || null,
    soulFingerprint: r.soul_fingerprint || null,
    soulSignedAt: r.soul_signed_at || null,
    soulVersion: Number(r.soul_version || 1),
    headCommitId: r.head_commit_id || null,
    interruptBudgetPerHour: Number(r.interrupt_budget_per_hour ?? 4),
    quietHours: r.quiet_hours_json || { enabled: false, start: '22:00', end: '07:30', allowP0: true },
    dreamEnabled: r.dream_enabled !== false,
    dreamModelPref: r.dream_model_pref || 'auto_fast',
    modelRouting: r.model_routing_json || { fast: 'auto_fast', deep: 'auto', verifier: 'auto_fast' },
    proactiveResearchEnabled: r.proactive_research_enabled !== false,
    proactiveResearchIntervalMin: Number(r.proactive_research_interval_min ?? 60),
    localBridgeId: r.local_bridge_id || null,
    lastBriefCursorEventId: r.last_brief_cursor_event_id || null,
    lastWakeAt: r.last_wake_at || null,
    lastHeartbeatAt: r.last_heartbeat_at || null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    ...(r.memories_count !== undefined ? {
      counts: {
        memories: Number(r.memories_count || 0),
        memoriesNew: Number(r.memories_new_count || 0),
        skillsKept: Number(r.skills_kept_count || 0),
        skillsNew: Number(r.skills_new_count || 0),
        triggers: Number(r.triggers_count || 0),
        channels: Number(r.channels_count || 0),
        activeRuns: Number(r.active_runs_count || 0),
      },
    } : {}),
  };
}

export const shapeAnima = shapeMind;

function shapeTrigger(r) {
  return {
    id: r.id,
    animaId: r.anima_id,
    kind: r.kind,
    label: r.label || '',
    rrule: r.rrule || null,
    cronExpr: r.cron_expr || null,
    intervalMinutes: r.interval_minutes != null ? Number(r.interval_minutes) : null,
    timezone: r.timezone || 'UTC',
    promptTemplate: r.prompt_template || '',
    eventFilter: r.event_filter || {},
    misfirePolicy: r.misfire_policy || 'coalesce',
    overlapPolicy: r.overlap_policy || 'skip',
    enabled: Boolean(r.enabled),
    nextRunAt: r.next_run_at || null,
    lastRunAt: r.last_run_at || null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function shapeWake(r) {
  return {
    id: r.id,
    animaId: r.anima_id,
    triggerId: r.trigger_id || null,
    dedupeKey: r.dedupe_key || null,
    sourceKind: r.source_kind,
    prompt: r.prompt,
    payload: r.payload_json || {},
    state: r.state,
    admissionId: r.admission_id || null,
    executionEngineUsed: r.execution_engine_used || null,
    swarmRunId: r.swarm_run_id || null,
    swarmStage: r.swarm_stage != null ? Number(r.swarm_stage) : null,
    workstreamId: r.workstream_id || null,
    checkpointSeq: Number(r.checkpoint_seq || 0),
    taintLevel: Number(r.taint_level || 0),
    readOnlyMode: Boolean(r.read_only_mode),
    runRef: r.run_ref || null,
    sessionId: r.session_id || null,
    resultSummary: r.result_summary || null,
    errorMessage: r.error_message || null,
    creditsUsed: Number(r.credits_used || 0),
    soulProposalsCount: Number(r.soul_proposals_count || 0),
    channelDeliveries: Array.isArray(r.channel_deliveries) ? r.channel_deliveries : [],
    createdAt: r.created_at,
    startedAt: r.started_at || null,
    endedAt: r.ended_at || null,
  };
}

function shapeChannel(r, { revealSecrets = false } = {}) {
  const cfg = r.config_json && typeof r.config_json === 'object' ? { ...r.config_json } : {};
  // Never echo secret hashes, encrypted envelopes, or raw secrets in routine reads.
  const secretPresent = Boolean(cfg.webhookSecretEnc || cfg.webhookSecretSha256 || cfg.webhookSecret);
  const outboundSecretPresent = Boolean(cfg.outboundSecretEnc || cfg.outboundSecret);
  const botTokenPresent = Boolean(cfg.botTokenEnc || cfg.botToken);
  delete cfg.webhookSecretSha256;
  delete cfg.webhookSecretEnc;
  delete cfg.webhookSecret;
  delete cfg.outboundSecretEnc;
  delete cfg.outboundSecret;
  delete cfg.botTokenEnc;
  delete cfg.botToken;
  if (!revealSecrets) delete cfg.pairingToken;
  return {
    id: r.id,
    animaId: r.anima_id,
    kind: r.kind,
    label: r.label || '',
    externalChatId: r.external_chat_id || null,
    botMode: r.bot_mode || 'dm',
    config: {
      ...cfg,
      ...(secretPresent ? { hasWebhookSecret: true } : {}),
      ...(outboundSecretPresent ? { hasOutboundSecret: true } : {}),
      ...(botTokenPresent ? { hasBotToken: true } : {}),
    },
    enabled: Boolean(r.enabled),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function shapeSoulEntry(r) {
  return {
    id: r.id,
    animaId: r.anima_id,
    entryKind: r.entry_kind,
    title: r.title,
    body: r.body || '',
    tags: Array.isArray(r.tags) ? r.tags : [],
    state: r.state,
    pinned: Boolean(r.pinned),
    enabled: Boolean(r.enabled),
    sharedDivisionId: r.shared_division_id || null,
    recallCount: Number(r.recall_count || 0),
    lastRecalledAt: r.last_recalled_at || null,
    sourceRunId: r.source_run_id || null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function shapeSwarm(r) {
  return {
    id: r.id,
    ownerUserId: r.owner_user_id,
    workspaceId: r.workspace_id || null,
    name: r.name,
    mode: r.mode,
    memberAnimaIds: Array.isArray(r.member_anima_ids) ? r.member_anima_ids : [],
    instructions: r.instructions || '',
    supervisionStrategy: r.supervision_strategy || 'rest_for_one',
    maxRestarts: Number(r.max_restarts ?? 3),
    restartWindowSec: Number(r.restart_window_sec ?? 300),
    requireIndependentAcceptance: r.require_independent_acceptance !== false,
    acceptorAnimaId: r.acceptor_anima_id || null,
    circuitState: r.circuit_state || 'closed',
    circuitOpenedAt: r.circuit_opened_at || null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Ownership & Re-signing Helpers
// ─────────────────────────────────────────────────────────────────────────────

async function requireOwnedAnima(db, ownerUserId, animaId) {
  const owner = assertOwner(ownerUserId);
  const id = assertUuid(animaId, 'anima id', 'invalid_anima_id');
  const row = (await db.query(
    'SELECT * FROM anima_instances WHERE id = $1 AND owner_user_id = $2',
    [id, owner],
  )).rows[0];
  if (!row) throw new AnimaError('Anima not found', 'anima_not_found', 404);
  return row;
}

export async function resignAnima(db, animaRowOrId, ownerUserId = null) {
  const row = typeof animaRowOrId === 'string'
    ? (await db.query(
      ownerUserId
        ? 'SELECT * FROM anima_instances WHERE id = $1 AND owner_user_id = $2'
        : 'SELECT * FROM anima_instances WHERE id = $1',
      ownerUserId ? [animaRowOrId, ownerUserId] : [animaRowOrId],
    )).rows[0]
    : animaRowOrId;
  if (!row) return null;
  const entries = (await db.query(
    `SELECT id, entry_kind, title, body, tags, state, pinned, enabled
       FROM anima_soul_entries WHERE anima_id = $1 AND state = 'kept' ORDER BY id ASC`,
    [row.id],
  )).rows;
  const fp = computeSoulFingerprint(row, entries);
  const updated = (await db.query(
    `UPDATE anima_instances
        SET soul_fingerprint = $2, soul_signed_at = now(), updated_at = now()
      WHERE id = $1 RETURNING *`,
    [row.id, fp],
  )).rows[0];
  return updated || { ...row, soul_fingerprint: fp, soul_signed_at: new Date().toISOString() };
}

// ─────────────────────────────────────────────────────────────────────────────
// Minds CRUD
// ─────────────────────────────────────────────────────────────────────────────

export async function listMinds(db, ownerUserId, { workspaceId = null, includeArchived = false } = {}) {
  const owner = assertOwner(ownerUserId);
  const ws = workspaceId ? assertUuid(workspaceId, 'workspace id', 'invalid_workspace') : null;
  const params = [owner];
  const where = ['a.owner_user_id = $1'];
  if (!includeArchived) where.push("a.state <> 'archived'");
  if (ws) {
    params.push(ws);
    where.push(`a.workspace_id = $${params.length}`);
  }
  const { rows } = await db.query(
    `SELECT a.*,
            (SELECT count(*)::int FROM anima_soul_entries se WHERE se.anima_id = a.id AND se.entry_kind = 'memory' AND se.state = 'kept') AS memories_count,
            (SELECT count(*)::int FROM anima_soul_entries se WHERE se.anima_id = a.id AND se.entry_kind = 'memory' AND se.state = 'new') AS memories_new_count,
            (SELECT count(*)::int FROM anima_soul_entries se WHERE se.anima_id = a.id AND se.entry_kind = 'skill' AND se.state = 'kept') AS skills_kept_count,
            (SELECT count(*)::int FROM anima_soul_entries se WHERE se.anima_id = a.id AND se.entry_kind = 'skill' AND se.state = 'new') AS skills_new_count,
            (SELECT count(*)::int FROM anima_triggers t WHERE t.anima_id = a.id AND t.enabled = true) AS triggers_count,
            (SELECT count(*)::int FROM anima_channels c WHERE c.anima_id = a.id AND c.enabled = true) AS channels_count,
            (SELECT count(*)::int FROM anima_wake_queue q WHERE q.anima_id = a.id AND q.state IN ('queued', 'waking', 'running')) AS active_runs_count
       FROM anima_instances a
      WHERE ${where.join(' AND ')}
      ORDER BY a.created_at DESC
      LIMIT 200`,
    params,
  );
  return rows.map(shapeMind);
}

export async function getMind(db, ownerUserId, animaId) {
  const owner = assertOwner(ownerUserId);
  const id = assertUuid(animaId, 'anima id', 'invalid_anima_id');
  const row = (await db.query(
    `SELECT a.*,
            (SELECT count(*)::int FROM anima_soul_entries se WHERE se.anima_id = a.id AND se.entry_kind = 'memory' AND se.state = 'kept') AS memories_count,
            (SELECT count(*)::int FROM anima_soul_entries se WHERE se.anima_id = a.id AND se.entry_kind = 'memory' AND se.state = 'new') AS memories_new_count,
            (SELECT count(*)::int FROM anima_soul_entries se WHERE se.anima_id = a.id AND se.entry_kind = 'skill' AND se.state = 'kept') AS skills_kept_count,
            (SELECT count(*)::int FROM anima_soul_entries se WHERE se.anima_id = a.id AND se.entry_kind = 'skill' AND se.state = 'new') AS skills_new_count,
            (SELECT count(*)::int FROM anima_triggers t WHERE t.anima_id = a.id AND t.enabled = true) AS triggers_count,
            (SELECT count(*)::int FROM anima_channels c WHERE c.anima_id = a.id AND c.enabled = true) AS channels_count,
            (SELECT count(*)::int FROM anima_wake_queue q WHERE q.anima_id = a.id AND q.state IN ('queued', 'waking', 'running')) AS active_runs_count
       FROM anima_instances a
      WHERE a.id = $1 AND a.owner_user_id = $2`,
    [id, owner],
  )).rows[0];
  if (!row) throw new AnimaError('Anima not found', 'anima_not_found', 404);
  return shapeMind(row);
}

export async function createMindInstance(db, ownerUserId, input = {}) {
  const owner = assertOwner(ownerUserId);
  const checked = validateAndScanMind({
    name: input.name !== undefined ? String(input.name).trim() : undefined,
    role: input.role !== undefined ? String(input.role).trim() : undefined,
    purpose: input.purpose !== undefined ? String(input.purpose).trim() : undefined,
    rulesText: input.rulesText !== undefined ? String(input.rulesText) : undefined,
    mindText: input.mindText,
  });
  const name = String(checked.name || '').trim();
  if (!name || name.length > 120) throw new AnimaError('Name is required (1..120 characters)', 'invalid_name');
  const role = String(checked.role || '').slice(0, 240);
  const purpose = String(checked.purpose || '').slice(0, 8000);
  const rulesText = String(checked.rulesText || '').slice(0, 32000);

  const autonomyMode = input.autonomyMode !== undefined ? String(input.autonomyMode) : 'within';
  if (!AUTONOMY_MODES.includes(autonomyMode)) throw new AnimaError('autonomyMode must be ask, within, or act', 'invalid_autonomy');
  const permissionProfile = input.permissionProfile !== undefined ? String(input.permissionProfile).trim() : 'standard';
  if (!PERMISSION_PROFILES.includes(permissionProfile)) {
    throw new AnimaError(`permissionProfile must be one of ${PERMISSION_PROFILES.join(', ')}`, 'invalid_permission_profile');
  }
  const requestedHostMode = input.hostMode !== undefined ? String(input.hostMode).trim() : null;
  if (requestedHostMode && !HOST_MODES.includes(requestedHostMode)) {
    throw new AnimaError(`hostMode must be one of ${HOST_MODES.join(', ')}`, 'invalid_host_mode');
  }
  const executionEngine = input.executionEngine !== undefined
    ? String(input.executionEngine).trim()
    : (requestedHostMode ? hostModeToExecutionEngineLocal(requestedHostMode) : 'auto');
  if (!EXECUTION_ENGINES.includes(executionEngine)) {
    throw new AnimaError(`executionEngine must be one of ${EXECUTION_ENGINES.join(', ')}`, 'invalid_execution_engine');
  }
  const vmDedicated = input.vmDedicated !== undefined ? Boolean(input.vmDedicated) : true;
  const vmSize = input.vmSize ? String(input.vmSize).trim().slice(0, 32) : 'small';
  const vmRegion = input.vmRegion ? String(input.vmRegion).trim().slice(0, 32) : 'eu-central-1';
  const acpProviderPref = input.acpProviderPref ? String(input.acpProviderPref).trim().slice(0, 80) : null;
  const divisionId = input.divisionId ? assertUuid(input.divisionId, 'division id', 'invalid_division') : null;
  const mcpCategories = Array.isArray(input.mcpCategories)
    ? [...new Set(input.mcpCategories.map((c) => String(c || '').trim().toLowerCase()).filter((c) => /^[a-z][a-z0-9_-]{0,31}$/.test(c)))].slice(0, 40)
    : [...DEFAULT_MCP_CATEGORIES];
  const proactiveBriefEnabled = Boolean(input.proactiveBriefEnabled);
  const proactiveBriefTime = typeof input.proactiveBriefTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(input.proactiveBriefTime.trim())
    ? input.proactiveBriefTime.trim()
    : '08:30';
  const modelPref = String(input.modelPref || 'auto').trim().slice(0, 120) || 'auto';
  const allowedTools = normalizeAllowedTools(input.allowedTools);
  const idleSleepSeconds = input.idleSleepSeconds !== undefined ? Number(input.idleSleepSeconds) : 900;
  if (!Number.isInteger(idleSleepSeconds) || idleSleepSeconds < 60 || idleSleepSeconds > 86400) {
    throw new AnimaError('idleSleepSeconds must be between 60 and 86400', 'invalid_idle_sleep');
  }
  const dailyCreditCap = input.dailyCreditCap !== undefined ? Number(input.dailyCreditCap) : 200;
  if (!Number.isInteger(dailyCreditCap) || dailyCreditCap < 1 || dailyCreditCap > 100000) {
    throw new AnimaError('dailyCreditCap must be between 1 and 100000', 'invalid_credit_cap');
  }
  const workspaceId = input.workspaceId ? assertUuid(input.workspaceId, 'workspace id', 'invalid_workspace') : null;
  const agentIdentityId = input.agentIdentityId ? assertUuid(input.agentIdentityId, 'agent identity id', 'invalid_agent') : null;
  const computeMachineId = input.computeMachineId ? String(input.computeMachineId).trim() : null;
  if (computeMachineId && !MACHINE_ID_RE.test(computeMachineId)) {
    throw new AnimaError('Invalid computeMachineId', 'invalid_machine_id');
  }

  const inserted = (await db.query(
    `INSERT INTO anima_instances (
       owner_user_id, workspace_id, agent_identity_id, compute_machine_id,
       name, role, purpose, state, autonomy_mode, model_pref, allowed_tools,
       rules_text, idle_sleep_seconds, daily_credit_cap,
       execution_engine, acp_provider_pref, division_id, mcp_categories,
       proactive_brief_enabled, proactive_brief_time,
       permission_profile, vm_dedicated, vm_size, vm_region
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,'asleep',$8,$9,$10::jsonb,$11,$12,$13,$14,$15,$16,$17::jsonb,$18,$19,$20,$21,$22,$23)
     RETURNING *`,
    [
      owner, workspaceId, agentIdentityId, computeMachineId,
      name, role, purpose, autonomyMode, modelPref, JSON.stringify(allowedTools),
      rulesText, idleSleepSeconds, dailyCreditCap,
      executionEngine, acpProviderPref, divisionId, JSON.stringify(mcpCategories),
      proactiveBriefEnabled, proactiveBriefTime,
      permissionProfile, vmDedicated, vmSize, vmRegion,
    ],
  )).rows[0];

  const signed = await resignAnima(db, inserted);
  emitWorkspaceEvent(owner, { type: 'command_center_dirty', source: 'anima', ref: String(signed.id) });
  return shapeMind(signed);
}

export async function updateMindInstance(db, ownerUserId, animaId, patch = {}) {
  const existing = await requireOwnedAnima(db, ownerUserId, animaId);

  let nextName = patch.name !== undefined ? String(patch.name).trim() : existing.name;
  let nextRole = patch.role !== undefined ? String(patch.role).trim() : existing.role;
  let nextPurpose = patch.purpose !== undefined ? String(patch.purpose).trim() : existing.purpose;
  let nextRules = patch.rulesText !== undefined ? String(patch.rulesText) : existing.rules_text;

  const checked = validateAndScanMind({
    name: nextName,
    role: nextRole,
    purpose: nextPurpose,
    rulesText: nextRules,
    mindText: patch.mindText,
  });
  nextName = String(checked.name || '').trim();
  if (!nextName || nextName.length > 120) throw new AnimaError('Name must be 1..120 characters', 'invalid_name');
  nextRole = String(checked.role || '').slice(0, 240);
  nextPurpose = String(checked.purpose || '').slice(0, 8000);
  nextRules = String(checked.rulesText || '').slice(0, 32000);

  const nextState = patch.state !== undefined ? String(patch.state) : existing.state;
  if (!ANIMA_STATES.includes(nextState)) throw new AnimaError('Invalid Anima state', 'invalid_state');

  const nextAutonomy = patch.autonomyMode !== undefined ? String(patch.autonomyMode) : existing.autonomy_mode;
  if (!AUTONOMY_MODES.includes(nextAutonomy)) throw new AnimaError('autonomyMode must be ask, within, or act', 'invalid_autonomy');

  const nextPermissionProfile = patch.permissionProfile !== undefined
    ? String(patch.permissionProfile).trim()
    : String(existing.permission_profile || 'standard');
  if (!PERMISSION_PROFILES.includes(nextPermissionProfile)) {
    throw new AnimaError(`permissionProfile must be one of ${PERMISSION_PROFILES.join(', ')}`, 'invalid_permission_profile');
  }
  const patchedHostMode = patch.hostMode !== undefined ? String(patch.hostMode).trim() : null;
  if (patchedHostMode && !HOST_MODES.includes(patchedHostMode)) {
    throw new AnimaError(`hostMode must be one of ${HOST_MODES.join(', ')}`, 'invalid_host_mode');
  }
  const nextEngine = patch.executionEngine !== undefined
    ? String(patch.executionEngine).trim()
    : (patchedHostMode ? hostModeToExecutionEngineLocal(patchedHostMode) : (existing.execution_engine || 'auto'));
  if (!EXECUTION_ENGINES.includes(nextEngine)) {
    throw new AnimaError(`executionEngine must be one of ${EXECUTION_ENGINES.join(', ')}`, 'invalid_execution_engine');
  }
  const nextVmDedicated = patch.vmDedicated !== undefined ? Boolean(patch.vmDedicated) : (existing.vm_dedicated !== false);
  const nextVmSize = patch.vmSize !== undefined ? String(patch.vmSize).trim().slice(0, 32) || 'small' : (existing.vm_size || 'small');
  const nextVmRegion = patch.vmRegion !== undefined ? String(patch.vmRegion).trim().slice(0, 32) || 'eu-central-1' : (existing.vm_region || 'eu-central-1');
  const nextAcpProv = patch.acpProviderPref !== undefined
    ? (patch.acpProviderPref ? String(patch.acpProviderPref).trim().slice(0, 80) : null)
    : (existing.acp_provider_pref || null);
  const nextDivision = patch.divisionId !== undefined
    ? (patch.divisionId ? assertUuid(patch.divisionId, 'division id', 'invalid_division') : null)
    : (existing.division_id || null);
  const nextMcpCats = patch.mcpCategories !== undefined
    ? (Array.isArray(patch.mcpCategories)
      ? [...new Set(patch.mcpCategories.map((c) => String(c || '').trim().toLowerCase()).filter((c) => /^[a-z][a-z0-9_-]{0,31}$/.test(c)))].slice(0, 40)
      : [...DEFAULT_MCP_CATEGORIES])
    : (Array.isArray(existing.mcp_categories) ? existing.mcp_categories : [...DEFAULT_MCP_CATEGORIES]);
  const nextBriefEnabled = patch.proactiveBriefEnabled !== undefined ? Boolean(patch.proactiveBriefEnabled) : Boolean(existing.proactive_brief_enabled);
  const nextBriefTime = patch.proactiveBriefTime !== undefined
    ? (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(patch.proactiveBriefTime).trim()) ? String(patch.proactiveBriefTime).trim() : '08:30')
    : (existing.proactive_brief_time || '08:30');

  const nextModel = patch.modelPref !== undefined ? String(patch.modelPref).trim().slice(0, 120) || 'auto' : existing.model_pref;
  const nextTools = patch.allowedTools !== undefined
    ? normalizeAllowedTools(patch.allowedTools, existing.allowed_tools || DEFAULT_ALLOWED_TOOLS)
    : (existing.allowed_tools || DEFAULT_ALLOWED_TOOLS);

  const nextIdle = patch.idleSleepSeconds !== undefined ? Number(patch.idleSleepSeconds) : Number(existing.idle_sleep_seconds);
  if (!Number.isInteger(nextIdle) || nextIdle < 60 || nextIdle > 86400) {
    throw new AnimaError('idleSleepSeconds must be between 60 and 86400', 'invalid_idle_sleep');
  }
  const nextCap = patch.dailyCreditCap !== undefined ? Number(patch.dailyCreditCap) : Number(existing.daily_credit_cap);
  if (!Number.isInteger(nextCap) || nextCap < 1 || nextCap > 100000) {
    throw new AnimaError('dailyCreditCap must be between 1 and 100000', 'invalid_credit_cap');
  }
  const nextMachine = patch.computeMachineId !== undefined
    ? (patch.computeMachineId ? String(patch.computeMachineId).trim() : null)
    : existing.compute_machine_id;
  if (nextMachine && !MACHINE_ID_RE.test(nextMachine)) {
    throw new AnimaError('Invalid computeMachineId', 'invalid_machine_id');
  }

  // v4 Attention Budget, Dreaming & Multi-Model Routing fields
  const nextInterruptBudget = patch.interruptBudgetPerHour !== undefined
    ? Math.max(0, Math.min(30, Math.trunc(Number(patch.interruptBudgetPerHour))))
    : Number(existing.interrupt_budget_per_hour ?? 4);
  const nextQuietHours = patch.quietHours && typeof patch.quietHours === 'object'
    ? {
      enabled: Boolean(patch.quietHours.enabled),
      start: /^([01]\d|2[0-3]):[0-5]\d$/.test(String(patch.quietHours.start || '')) ? String(patch.quietHours.start) : '22:00',
      end: /^([01]\d|2[0-3]):[0-5]\d$/.test(String(patch.quietHours.end || '')) ? String(patch.quietHours.end) : '07:30',
      allowP0: patch.quietHours.allowP0 !== false,
    }
    : (existing.quiet_hours_json || { enabled: false, start: '22:00', end: '07:30', allowP0: true });
  const nextDreamEnabled = patch.dreamEnabled !== undefined ? Boolean(patch.dreamEnabled) : (existing.dream_enabled !== false);
  const nextDreamModel = patch.dreamModelPref !== undefined
    ? String(patch.dreamModelPref || 'auto_fast').trim().slice(0, 120) || 'auto_fast'
    : (existing.dream_model_pref || 'auto_fast');
  const nextModelRouting = patch.modelRouting && typeof patch.modelRouting === 'object'
    ? {
      fast: String(patch.modelRouting.fast || 'auto_fast').slice(0, 120),
      deep: String(patch.modelRouting.deep || 'auto').slice(0, 120),
      verifier: String(patch.modelRouting.verifier || 'auto_fast').slice(0, 120),
    }
    : (existing.model_routing_json || { fast: 'auto_fast', deep: 'auto', verifier: 'auto_fast' });
  const nextProactiveResearch = patch.proactiveResearchEnabled !== undefined
    ? Boolean(patch.proactiveResearchEnabled)
    : (existing.proactive_research_enabled !== false);
  const nextProactiveInterval = patch.proactiveResearchIntervalMin !== undefined
    ? Math.max(15, Math.min(1440, Math.trunc(Number(patch.proactiveResearchIntervalMin) || 60)))
    : Number(existing.proactive_research_interval_min ?? 60);

  const updated = (await db.query(
    `UPDATE anima_instances
        SET name = $3, role = $4, purpose = $5, state = $6, autonomy_mode = $7,
            model_pref = $8, allowed_tools = $9::jsonb, rules_text = $10,
            idle_sleep_seconds = $11, daily_credit_cap = $12, compute_machine_id = $13,
            execution_engine = $14, acp_provider_pref = $15, division_id = $16,
            mcp_categories = $17::jsonb, proactive_brief_enabled = $18, proactive_brief_time = $19,
            interrupt_budget_per_hour = $20, quiet_hours_json = $21::jsonb,
            dream_enabled = $22, dream_model_pref = $23, model_routing_json = $24::jsonb,
            proactive_research_enabled = $25, proactive_research_interval_min = $26,
            permission_profile = $27, vm_dedicated = $28, vm_size = $29, vm_region = $30,
            updated_at = now()
      WHERE id = $1 AND owner_user_id = $2
      RETURNING *`,
    [
      existing.id, existing.owner_user_id,
      nextName, nextRole, nextPurpose, nextState, nextAutonomy,
      nextModel, JSON.stringify(nextTools), nextRules,
      nextIdle, nextCap, nextMachine,
      nextEngine, nextAcpProv, nextDivision,
      JSON.stringify(nextMcpCats), nextBriefEnabled, nextBriefTime,
      nextInterruptBudget, JSON.stringify(nextQuietHours),
      nextDreamEnabled, nextDreamModel, JSON.stringify(nextModelRouting),
      nextProactiveResearch, nextProactiveInterval,
      nextPermissionProfile, nextVmDedicated, nextVmSize, nextVmRegion,
    ],
  )).rows[0];

  if (patch.idleSleepSeconds !== undefined && updated?.compute_machine_id) {
    import('./animaComputeVm.js')
      .then((m) => m.syncAnimaVmIdleStop(db, existing.owner_user_id, updated))
      .catch(() => {});
  }

  const signed = await resignAnima(db, updated);
  emitWorkspaceEvent(existing.owner_user_id, { type: 'command_center_dirty', source: 'anima', ref: String(signed.id) });
  return shapeMind(signed);
}

export async function deleteMindInstance(db, ownerUserId, animaId) {
  const existing = await requireOwnedAnima(db, ownerUserId, animaId);
  await db.query('DELETE FROM anima_instances WHERE id = $1 AND owner_user_id = $2', [existing.id, existing.owner_user_id]);
  return { deleted: true, id: existing.id };
}

// ─────────────────────────────────────────────────────────────────────────────
// Triggers CRUD
// ─────────────────────────────────────────────────────────────────────────────

export async function listTriggers(db, ownerUserId, animaId) {
  const anima = await requireOwnedAnima(db, ownerUserId, animaId);
  const { rows } = await db.query(
    'SELECT * FROM anima_triggers WHERE anima_id = $1 ORDER BY created_at DESC',
    [anima.id],
  );
  return rows.map(shapeTrigger);
}

export async function createTrigger(db, ownerUserId, animaId, input = {}, { now = new Date() } = {}) {
  const anima = await requireOwnedAnima(db, ownerUserId, animaId);
  const kind = String(input.kind || '').trim();
  if (!TRIGGER_KINDS.includes(kind)) throw new AnimaError(`kind must be one of ${TRIGGER_KINDS.join(', ')}`, 'invalid_trigger_kind');
  const label = String(input.label || '').trim().slice(0, 200);
  const rrule = input.rrule ? String(input.rrule).trim() : null;
  const cronExpr = input.cronExpr ? String(input.cronExpr).trim() : null;
  const intervalMinutes = input.intervalMinutes != null && input.intervalMinutes !== '' ? Number(input.intervalMinutes) : (kind === 'heartbeat' ? 30 : null);
  const timezone = String(input.timezone || 'UTC').trim() || 'UTC';
  if (!validateIanaTimeZone(timezone)) throw new AnimaError('Invalid IANA timezone', 'invalid_timezone');
  const promptTemplate = String(input.promptTemplate || '').trim().slice(0, 16000);
  const eventFilter = input.eventFilter && typeof input.eventFilter === 'object' && !Array.isArray(input.eventFilter) ? input.eventFilter : {};
  const misfirePolicy = String(input.misfirePolicy || 'coalesce');
  if (!MISFIRE_POLICIES.includes(misfirePolicy)) throw new AnimaError('Invalid misfirePolicy', 'invalid_policy');
  const overlapPolicy = String(input.overlapPolicy || 'skip');
  if (!OVERLAP_POLICIES.includes(overlapPolicy)) throw new AnimaError('Invalid overlapPolicy', 'invalid_policy');
  const enabled = input.enabled !== false;

  const nextRunAt = computeNextRunAt({
    kind, rrule, cron_expr: cronExpr, interval_minutes: intervalMinutes, timezone, enabled,
  }, now);

  const row = (await db.query(
    `INSERT INTO anima_triggers (
       anima_id, kind, label, rrule, cron_expr, interval_minutes, timezone,
       prompt_template, event_filter, misfire_policy, overlap_policy, enabled, next_run_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,$13)
     RETURNING *`,
    [
      anima.id, kind, label, rrule, cronExpr, intervalMinutes, timezone,
      promptTemplate, JSON.stringify(eventFilter), misfirePolicy, overlapPolicy, enabled,
      nextRunAt ? nextRunAt.toISOString() : null,
    ],
  )).rows[0];
  return shapeTrigger(row);
}

export async function updateTrigger(db, ownerUserId, animaId, triggerId, patch = {}, { now = new Date() } = {}) {
  const anima = await requireOwnedAnima(db, ownerUserId, animaId);
  const tid = assertUuid(triggerId, 'trigger id', 'invalid_trigger_id');
  const existing = (await db.query(
    'SELECT * FROM anima_triggers WHERE id = $1 AND anima_id = $2',
    [tid, anima.id],
  )).rows[0];
  if (!existing) throw new AnimaError('Trigger not found', 'trigger_not_found', 404);

  const nextKind = patch.kind !== undefined ? String(patch.kind) : existing.kind;
  if (!TRIGGER_KINDS.includes(nextKind)) throw new AnimaError('Invalid trigger kind', 'invalid_trigger_kind');
  const nextLabel = patch.label !== undefined ? String(patch.label).trim().slice(0, 200) : existing.label;
  const nextRrule = patch.rrule !== undefined ? (patch.rrule ? String(patch.rrule).trim() : null) : existing.rrule;
  const nextCron = patch.cronExpr !== undefined ? (patch.cronExpr ? String(patch.cronExpr).trim() : null) : existing.cron_expr;
  const nextInterval = patch.intervalMinutes !== undefined
    ? (patch.intervalMinutes == null || patch.intervalMinutes === '' ? null : Number(patch.intervalMinutes))
    : existing.interval_minutes;
  const nextTz = patch.timezone !== undefined ? String(patch.timezone).trim() || 'UTC' : existing.timezone;
  if (!validateIanaTimeZone(nextTz)) throw new AnimaError('Invalid IANA timezone', 'invalid_timezone');
  const nextPrompt = patch.promptTemplate !== undefined ? String(patch.promptTemplate).trim().slice(0, 16000) : existing.prompt_template;
  const nextFilter = patch.eventFilter !== undefined && typeof patch.eventFilter === 'object' && !Array.isArray(patch.eventFilter)
    ? patch.eventFilter
    : existing.event_filter;
  const nextMisfire = patch.misfirePolicy !== undefined ? String(patch.misfirePolicy) : existing.misfire_policy;
  if (!MISFIRE_POLICIES.includes(nextMisfire)) throw new AnimaError('Invalid misfirePolicy', 'invalid_policy');
  const nextOverlap = patch.overlapPolicy !== undefined ? String(patch.overlapPolicy) : existing.overlap_policy;
  if (!OVERLAP_POLICIES.includes(nextOverlap)) throw new AnimaError('Invalid overlapPolicy', 'invalid_policy');
  const nextEnabled = patch.enabled !== undefined ? Boolean(patch.enabled) : existing.enabled;

  const nextRunAt = computeNextRunAt({
    kind: nextKind, rrule: nextRrule, cron_expr: nextCron, interval_minutes: nextInterval, timezone: nextTz, enabled: nextEnabled,
  }, now);

  const row = (await db.query(
    `UPDATE anima_triggers
        SET kind = $3, label = $4, rrule = $5, cron_expr = $6, interval_minutes = $7,
            timezone = $8, prompt_template = $9, event_filter = $10::jsonb,
            misfire_policy = $11, overlap_policy = $12, enabled = $13,
            next_run_at = $14, updated_at = now()
      WHERE id = $1 AND anima_id = $2
      RETURNING *`,
    [
      tid, anima.id, nextKind, nextLabel, nextRrule, nextCron, nextInterval,
      nextTz, nextPrompt, JSON.stringify(nextFilter || {}), nextMisfire, nextOverlap, nextEnabled,
      nextRunAt ? nextRunAt.toISOString() : null,
    ],
  )).rows[0];
  return shapeTrigger(row);
}

export async function deleteTrigger(db, ownerUserId, animaId, triggerId) {
  const anima = await requireOwnedAnima(db, ownerUserId, animaId);
  const tid = assertUuid(triggerId, 'trigger id', 'invalid_trigger_id');
  const { rowCount } = await db.query('DELETE FROM anima_triggers WHERE id = $1 AND anima_id = $2', [tid, anima.id]);
  if (!rowCount) throw new AnimaError('Trigger not found', 'trigger_not_found', 404);
  return { deleted: true, id: tid };
}

// ─────────────────────────────────────────────────────────────────────────────
// Channels CRUD (Comms, Telegram pairing token, HMAC Webhook)
// ─────────────────────────────────────────────────────────────────────────────

export async function listChannels(db, ownerUserId, animaId) {
  const anima = await requireOwnedAnima(db, ownerUserId, animaId);
  const { rows } = await db.query(
    'SELECT * FROM anima_channels WHERE anima_id = $1 ORDER BY created_at DESC',
    [anima.id],
  );
  return rows.map((r) => shapeChannel(r, { revealSecrets: false }));
}

function sealChannelSecret(secret) {
  try {
    return encrypt(secret);
  } catch (err) {
    throw new AnimaError(
      'Secret vault is not configured — cannot safely store webhook secret',
      'vault_not_configured',
      503,
    );
  }
}

export async function createChannel(db, ownerUserId, animaId, input = {}) {
  const anima = await requireOwnedAnima(db, ownerUserId, animaId);
  const kind = String(input.kind || '').trim();
  if (!CHANNEL_KINDS.includes(kind)) throw new AnimaError(`kind must be one of ${CHANNEL_KINDS.join(', ')}`, 'invalid_channel_kind');
  const defaultLabels = { comms: 'XENO Comms', telegram: 'Telegram', discord: 'Discord', slack: 'Slack', email: 'Email Brief', webhook: 'Webhook' };
  const label = String(input.label || defaultLabels[kind] || kind).trim().slice(0, 200);
  const externalChatId = input.externalChatId ? String(input.externalChatId).trim().slice(0, 200) : null;
  const botMode = String(input.botMode || 'dm').trim().slice(0, 60) || 'dm';
  const enabled = input.enabled !== false;

  const channelId = crypto.randomUUID();
  const config = {};
  const oneTime = {};
  if (kind === 'comms') {
    config.channelKey = input.channelKey ? String(input.channelKey).trim().slice(0, 120) : 'dm';
  } else if (kind === 'telegram') {
    const pairingToken = `anm_tg_${crypto.randomBytes(16).toString('hex')}`;
    config.botHandle = input.botHandle ? String(input.botHandle).trim().slice(0, 80) : '@XenoAnimaBot';
    config.paired = Boolean(externalChatId);
    config.pairingToken = pairingToken;
    const rawBotToken = input.botToken ?? input.config?.botToken ?? null;
    if (rawBotToken && String(rawBotToken).trim()) {
      config.botTokenEnc = sealChannelSecret(String(rawBotToken).trim());
    }
    oneTime.pairingToken = pairingToken;
  } else if (kind === 'discord' || kind === 'slack') {
    const rawUrl = input.url ?? input.webhookUrl ?? input.config?.url ?? null;
    if (!rawUrl || !String(rawUrl).trim()) {
      throw new AnimaError(`${kind} webhook URL is required`, 'invalid_webhook_url');
    }
    const parsedUrl = validateOutboundWebhookUrl(String(rawUrl).trim());
    config.url = parsedUrl.toString();
  } else if (kind === 'email') {
    const rawEmail = input.email ?? input.toEmail ?? input.config?.email ?? null;
    if (rawEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(rawEmail).trim())) {
      throw new AnimaError('Invalid email address', 'invalid_email');
    }
    config.email = rawEmail ? String(rawEmail).trim().toLowerCase().slice(0, 200) : null;
  } else if (kind === 'webhook') {
    const webhookSecret = `whsec_${crypto.randomBytes(24).toString('hex')}`;
    const webhookUrl = `${apiOrigin()}/api/v2/anima/webhooks/${channelId}`;
    config.webhookUrl = webhookUrl;
    config.webhookSecretEnc = sealChannelSecret(webhookSecret);
    config.webhookSecretSha256 = crypto.createHash('sha256').update(webhookSecret).digest('hex');

    const rawOutboundUrl = input.url ?? input.config?.url ?? null;
    if (rawOutboundUrl && String(rawOutboundUrl).trim()) {
      const parsedUrl = validateOutboundWebhookUrl(String(rawOutboundUrl).trim());
      config.url = parsedUrl.toString();
    }
    const rawOutboundSecret = input.outboundSecret ?? input.config?.outboundSecret ?? null;
    if (rawOutboundSecret && String(rawOutboundSecret).trim()) {
      config.outboundSecretEnc = sealChannelSecret(String(rawOutboundSecret).trim());
    }

    oneTime.webhookUrl = webhookUrl;
    oneTime.webhookSecret = webhookSecret;
  }

  const row = (await db.query(
    `INSERT INTO anima_channels (id, anima_id, kind, label, external_chat_id, bot_mode, config_json, enabled)
     VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8)
     RETURNING *`,
    [channelId, anima.id, kind, label, externalChatId, botMode, JSON.stringify(config), enabled],
  )).rows[0];

  return {
    channel: shapeChannel(row, { revealSecrets: false }),
    ...oneTime,
  };
}

/**
 * Inbound signed webhook wake receiver (`POST /api/v2/anima/webhooks/:channelId`).
 * Authenticates strictly via constant-time HMAC-SHA256 (`X-Xeno-Anima-Signature: sha256=<hex>`)
 * over the raw request bytes — never requires a browser JWT.
 */
export async function receiveInboundWebhook(db, { channelId, rawBody, signature, deliveryId = null } = {}) {
  const id = String(channelId || '').trim();
  if (!UUID_RE.test(id)) throw new AnimaError('Webhook channel not found', 'channel_not_found', 404);

  const row = (await db.query(
    `SELECT c.*, a.owner_user_id, a.name AS anima_name, a.state AS anima_state
       FROM anima_channels c
       JOIN anima_instances a ON a.id = c.anima_id
      WHERE c.id = $1 AND c.kind = 'webhook'`,
    [id],
  )).rows[0];
  if (!row) throw new AnimaError('Webhook channel not found', 'channel_not_found', 404);

  const cfg = row.config_json && typeof row.config_json === 'object' ? row.config_json : {};
  let secret = null;
  try {
    if (cfg.webhookSecretEnc) secret = decrypt(cfg.webhookSecretEnc);
    else if (typeof cfg.webhookSecret === 'string' && cfg.webhookSecret) secret = cfg.webhookSecret;
  } catch {
    secret = null;
  }

  if (!secret || !verifyAnimaWebhookSignature(secret, rawBody, signature)) {
    throw new AnimaError('Invalid or missing webhook signature', 'bad_signature', 401);
  }

  if (!row.enabled) {
    throw new AnimaError('Webhook channel is disabled', 'channel_disabled', 409);
  }
  if (row.anima_state === 'paused' || row.anima_state === 'archived') {
    throw new AnimaError(`Anima is ${row.anima_state}`, `anima_${row.anima_state}`, 409);
  }

  const buf = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody ?? ''), 'utf8');
  const bodyText = buf.toString('utf8').trim();
  let parsed = null;
  if (bodyText) {
    try { parsed = JSON.parse(bodyText); } catch { parsed = bodyText.slice(0, 12_000); }
  }

  const explicitPrompt = parsed && typeof parsed === 'object' && !Array.isArray(parsed)
    ? String(parsed.prompt || parsed.message || parsed.text || '').trim()
    : '';
  const wakePrompt = (
    explicitPrompt
    || (bodyText ? `Inbound webhook "${row.label || 'Webhook'}" payload:\n${bodyText.slice(0, 12_000)}` : `Inbound webhook "${row.label || 'Webhook'}" triggered.`)
  ).slice(0, 32_000);

  const dedupeKey = deliveryId ? `webhook:${row.id}:${String(deliveryId).slice(0, 160)}` : null;
  const inserted = (await db.query(
    `INSERT INTO anima_wake_queue (anima_id, trigger_id, dedupe_key, source_kind, prompt, payload_json, state)
     VALUES ($1,$2,$3,$4,$5,$6::jsonb,'queued')
     ON CONFLICT (anima_id, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING
     RETURNING *`,
    [
      row.anima_id,
      null,
      dedupeKey,
      'webhook',
      wakePrompt,
      JSON.stringify({
        channelId: row.id,
        channelLabel: row.label || 'Webhook',
        deliveryId: deliveryId || null,
        body: parsed,
      }),
    ],
  )).rows[0];

  if (!inserted) return { accepted: true, queued: false, deduplicated: true, run: null };
  return { accepted: true, queued: true, deduplicated: false, run: shapeWake(inserted) };
}

export async function deleteChannel(db, ownerUserId, animaId, channelId) {
  const anima = await requireOwnedAnima(db, ownerUserId, animaId);
  const cid = assertUuid(channelId, 'channel id', 'invalid_channel_id');
  const { rowCount } = await db.query('DELETE FROM anima_channels WHERE id = $1 AND anima_id = $2', [cid, anima.id]);
  if (!rowCount) throw new AnimaError('Channel not found', 'channel_not_found', 404);
  return { deleted: true, id: cid };
}

// ─────────────────────────────────────────────────────────────────────────────
// Wake & Run History
// ─────────────────────────────────────────────────────────────────────────────

export async function enqueueWake(db, ownerUserId, animaId, {
  prompt,
  triggerId = null,
  dedupeKey = null,
  sourceKind = 'manual',
  payload = {},
  overlapPolicy = 'allow',
  swarmRunId = null,
  swarmStage = null,
} = {}) {
  const anima = await requireOwnedAnima(db, ownerUserId, animaId);
  if (anima.state === 'paused') throw new AnimaError('This Anima is paused — resume it before waking', 'anima_paused', 409);
  if (anima.state === 'archived') throw new AnimaError('This Anima is archived', 'anima_archived', 409);

  const text = String(prompt || '').trim();
  if (!text || text.length > 32000) throw new AnimaError('A wake prompt (1..32000 characters) is required', 'invalid_prompt');

  if (overlapPolicy === 'skip' || overlapPolicy === 'queue_one') {
    const active = (await db.query(
      `SELECT count(*)::int AS n FROM anima_wake_queue
        WHERE anima_id = $1 AND state IN ('queued', 'waking', 'running')`,
      [anima.id],
    )).rows[0]?.n || 0;
    if (overlapPolicy === 'skip' && active > 0) {
      return { queued: false, skipped: true, reason: 'overlap_skip', run: null };
    }
    if (overlapPolicy === 'queue_one' && active >= 2) {
      return { queued: false, skipped: true, reason: 'overlap_queue_full', run: null };
    }
  }

  const row = (await db.query(
    `INSERT INTO anima_wake_queue (anima_id, trigger_id, dedupe_key, source_kind, prompt, payload_json, state, swarm_run_id, swarm_stage)
     VALUES ($1,$2,$3,$4,$5,$6::jsonb,'queued',$7,$8)
     ON CONFLICT (anima_id, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING
     RETURNING *`,
    [
      anima.id,
      triggerId ? assertUuid(triggerId, 'trigger id', 'invalid_trigger_id') : null,
      dedupeKey ? String(dedupeKey).slice(0, 200) : null,
      String(sourceKind || 'manual').slice(0, 60),
      text,
      JSON.stringify(payload && typeof payload === 'object' ? payload : {}),
      swarmRunId ? String(swarmRunId).slice(0, 80) : null,
      Number.isInteger(swarmStage) ? swarmStage : null,
    ],
  )).rows[0];

  if (!row) return { queued: false, deduplicated: true, run: null };
  emitWorkspaceEvent(ownerUserId, { type: 'command_center_dirty', source: 'anima_wake', ref: String(anima.id) });
  return { queued: true, run: shapeWake(row) };
}

export async function listRuns(db, ownerUserId, animaId, { limit = 30 } = {}) {
  const anima = await requireOwnedAnima(db, ownerUserId, animaId);
  const lim = Math.min(Math.max(Number.parseInt(limit, 10) || 30, 1), 100);
  const { rows } = await db.query(
    'SELECT * FROM anima_wake_queue WHERE anima_id = $1 ORDER BY created_at DESC LIMIT $2',
    [anima.id, lim],
  );
  return rows.map(shapeWake);
}

// ─────────────────────────────────────────────────────────────────────────────
// Soul Entries (Memories + Earned Skills)
// ─────────────────────────────────────────────────────────────────────────────

export async function listSoulEntries(db, ownerUserId, animaId, { kind = null, state = null, query = null } = {}) {
  const anima = await requireOwnedAnima(db, ownerUserId, animaId);
  const params = [anima.id];
  const where = ['anima_id = $1'];
  if (kind) {
    if (!SOUL_ENTRY_KINDS.includes(kind)) throw new AnimaError('kind must be memory or skill', 'invalid_kind');
    params.push(kind);
    where.push(`entry_kind = $${params.length}`);
  }
  if (state) {
    if (!SOUL_ENTRY_STATES.includes(state)) throw new AnimaError('state must be new, kept, or discarded', 'invalid_state');
    params.push(state);
    where.push(`state = $${params.length}`);
  }
  if (query && String(query).trim()) {
    params.push(`%${String(query).trim()}%`);
    where.push(`(title ILIKE $${params.length} OR body ILIKE $${params.length})`);
  }
  const { rows } = await db.query(
    `SELECT * FROM anima_soul_entries
      WHERE ${where.join(' AND ')}
      ORDER BY pinned DESC, created_at DESC
      LIMIT 500`,
    params,
  );
  return rows.map(shapeSoulEntry);
}

export async function createSoulEntry(db, ownerUserId, animaId, input = {}) {
  const anima = await requireOwnedAnima(db, ownerUserId, animaId);
  const entryKind = String(input.entryKind || 'memory').trim();
  if (!SOUL_ENTRY_KINDS.includes(entryKind)) throw new AnimaError('entryKind must be memory or skill', 'invalid_kind');
  const title = String(input.title || '').trim();
  if (!title || title.length > 300) throw new AnimaError('title is required (1..300 characters)', 'invalid_title');
  const body = String(input.body || '').slice(0, 32000);
  scanUntrustedSoulText(title, body);

  const tags = Array.isArray(input.tags)
    ? input.tags.map((t) => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 20)
    : [];
  const defaultState = entryKind === 'skill' ? 'new' : 'kept';
  const state = input.state !== undefined ? String(input.state) : defaultState;
  if (!SOUL_ENTRY_STATES.includes(state)) throw new AnimaError('Invalid soul entry state', 'invalid_state');
  const pinned = Boolean(input.pinned);
  const enabled = input.enabled !== undefined ? Boolean(input.enabled) : state === 'kept';
  const sourceRunId = input.sourceRunId ? assertUuid(input.sourceRunId, 'source run id', 'invalid_run_id') : null;

  const row = (await db.query(
    `INSERT INTO anima_soul_entries (anima_id, entry_kind, title, body, tags, state, pinned, enabled, source_run_id)
     VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9)
     RETURNING *`,
    [anima.id, entryKind, title, body, JSON.stringify(tags), state, pinned, enabled, sourceRunId],
  )).rows[0];

  const signed = await resignAnima(db, anima);
  if (state === 'kept') {
    embedTextBestEffort(`${title}\n${body}`).then((vec) => {
      if (vec) db.query('UPDATE anima_soul_entries SET embedding = $2::jsonb WHERE id = $1', [row.id, JSON.stringify(vec)]).catch(() => {});
    }).catch(() => {});
  }
  emitWorkspaceEvent(ownerUserId, { type: 'command_center_dirty', source: 'anima_soul', ref: String(anima.id) });
  return { entry: shapeSoulEntry(row), soulFingerprint: signed.soul_fingerprint };
}

export async function updateSoulEntry(db, ownerUserId, animaId, entryId, patch = {}) {
  const anima = await requireOwnedAnima(db, ownerUserId, animaId);
  const eid = assertUuid(entryId, 'soul entry id', 'invalid_entry_id');
  const existing = (await db.query(
    'SELECT * FROM anima_soul_entries WHERE id = $1 AND anima_id = $2',
    [eid, anima.id],
  )).rows[0];
  if (!existing) throw new AnimaError('Soul entry not found', 'entry_not_found', 404);

  const nextTitle = patch.title !== undefined ? String(patch.title).trim() : existing.title;
  if (!nextTitle || nextTitle.length > 300) throw new AnimaError('title must be 1..300 characters', 'invalid_title');
  const nextBody = patch.body !== undefined ? String(patch.body).slice(0, 32000) : existing.body;
  if (patch.title !== undefined || patch.body !== undefined) {
    scanUntrustedSoulText(nextTitle, nextBody);
  }
  const nextTags = patch.tags !== undefined
    ? (Array.isArray(patch.tags) ? patch.tags.map((t) => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 20) : [])
    : existing.tags;
  const nextState = patch.state !== undefined ? String(patch.state) : existing.state;
  if (!SOUL_ENTRY_STATES.includes(nextState)) throw new AnimaError('Invalid soul entry state', 'invalid_state');
  const nextPinned = patch.pinned !== undefined ? Boolean(patch.pinned) : existing.pinned;
  const nextEnabled = patch.enabled !== undefined
    ? Boolean(patch.enabled)
    : (patch.state === 'kept' ? true : patch.state === 'discarded' ? false : existing.enabled);

  const row = (await db.query(
    `UPDATE anima_soul_entries
        SET title = $3, body = $4, tags = $5::jsonb, state = $6, pinned = $7, enabled = $8, updated_at = now()
      WHERE id = $1 AND anima_id = $2
      RETURNING *`,
    [eid, anima.id, nextTitle, nextBody, JSON.stringify(nextTags || []), nextState, nextPinned, nextEnabled],
  )).rows[0];

  const signed = await resignAnima(db, anima);
  if (nextState === 'kept') {
    embedTextBestEffort(`${nextTitle}\n${nextBody}`).then((vec) => {
      if (vec) db.query('UPDATE anima_soul_entries SET embedding = $2::jsonb WHERE id = $1', [eid, JSON.stringify(vec)]).catch(() => {});
    }).catch(() => {});
  }
  emitWorkspaceEvent(ownerUserId, { type: 'command_center_dirty', source: 'anima_soul', ref: String(anima.id) });
  return { entry: shapeSoulEntry(row), soulFingerprint: signed.soul_fingerprint };
}

/** Promote or unshare a vetted Soul skill with a Division (Collective Wisdom across a department's Minds). */
export async function shareSoulEntryWithDivision(db, ownerUserId, animaId, entryId, { divisionId = null } = {}) {
  const anima = await requireOwnedAnima(db, ownerUserId, animaId);
  const eid = assertUuid(entryId, 'soul entry id', 'invalid_entry_id');
  const targetDiv = divisionId ? assertUuid(divisionId, 'division id', 'invalid_division') : null;
  const row = (await db.query(
    `UPDATE anima_soul_entries
        SET shared_division_id = $3, updated_at = now()
      WHERE id = $1 AND anima_id = $2 AND state = 'kept'
      RETURNING *`,
    [eid, anima.id, targetDiv],
  )).rows[0];
  if (!row) throw new AnimaError('Only kept Soul entries can be shared with a Division', 'entry_not_found', 404);
  return { entry: shapeSoulEntry(row) };
}

// ─────────────────────────────────────────────────────────────────────────────
// Mechanical Human-in-the-Loop Approvals (Claude Duet / ChatGPT Dots parity)
// ─────────────────────────────────────────────────────────────────────────────

function shapeApproval(r) {
  return {
    id: r.id,
    animaId: r.anima_id,
    animaName: r.anima_name || null,
    wakeId: r.wake_id || null,
    actionKind: r.action_kind,
    toolName: r.tool_name || '',
    title: r.title,
    detail: r.detail || '',
    actionPayload: r.action_payload || {},
    riskLevel: r.risk_level || 'medium',
    state: r.state,
    decisionNote: r.decision_note || null,
    decidedAt: r.decided_at || null,
    expiresAt: r.expires_at || null,
    createdAt: r.created_at,
  };
}

export async function listApprovals(db, ownerUserId, { animaId = null, state = 'pending', limit = 30 } = {}) {
  const owner = assertOwner(ownerUserId);
  const params = [owner];
  const where = ['ap.owner_user_id = $1'];
  if (animaId) {
    params.push(assertUuid(animaId, 'anima id', 'invalid_anima_id'));
    where.push(`ap.anima_id = $${params.length}`);
  }
  if (state && state !== 'all') {
    params.push(String(state));
    where.push(`ap.state = $${params.length}`);
  }
  const lim = Math.min(Math.max(Number(limit) || 30, 1), 100);
  params.push(lim);
  const { rows } = await db.query(
    `SELECT ap.*, a.name AS anima_name
       FROM anima_approvals ap
       JOIN anima_instances a ON a.id = ap.anima_id
      WHERE ${where.join(' AND ')}
      ORDER BY ap.created_at DESC
      LIMIT $${params.length}`,
    params,
  );
  return rows.map(shapeApproval);
}

export async function decideApproval(db, ownerUserId, approvalId, { decision, note = null } = {}) {
  const owner = assertOwner(ownerUserId);
  const aid = assertUuid(approvalId, 'approval id', 'invalid_approval_id');
  const nextState = String(decision || '').trim();
  if (!['approved', 'rejected'].includes(nextState)) {
    throw new AnimaError('decision must be approved or rejected', 'invalid_decision');
  }
  const existing = (await db.query(
    `SELECT ap.*, a.name AS anima_name
       FROM anima_approvals ap
       JOIN anima_instances a ON a.id = ap.anima_id
      WHERE ap.id = $1 AND ap.owner_user_id = $2`,
    [aid, owner],
  )).rows[0];
  if (!existing) throw new AnimaError('Approval not found', 'approval_not_found', 404);
  if (existing.state !== 'pending') {
    throw new AnimaError(`Approval is already ${existing.state}`, 'approval_already_decided', 409);
  }

  const updated = (await db.query(
    `UPDATE anima_approvals
        SET state = $3, decision_note = $4, decided_at = now()
      WHERE id = $1 AND owner_user_id = $2
      RETURNING *`,
    [aid, owner, nextState, note ? String(note).slice(0, 1000) : null],
  )).rows[0];

  let resumedWake = null;
  if (nextState === 'approved' && existing.action_payload) {
    const payload = existing.action_payload;
    const toolName = existing.tool_name || payload.toolName || '';
    const opId = payload.operationId ? String(payload.operationId) : null;

    // v4 Exact-Checkpoint Resume: re-queue the SAME wake_id from its saved checkpoint_seq
    // instead of spawning a duplicate wake from turn 0.
    let checkpointResumed = null;
    if (existing.wake_id) {
      const existingWake = (await db.query(
        `SELECT * FROM anima_wake_queue WHERE id = $1 AND state = 'awaiting_approval'`,
        [existing.wake_id],
      ).catch(() => ({ rows: [] }))).rows[0];
      if (existingWake) {
        const prevPayload = existingWake.payload_json && typeof existingWake.payload_json === 'object'
          ? existingWake.payload_json
          : {};
        const mergedTools = [...new Set([...(Array.isArray(prevPayload.approvedTools) ? prevPayload.approvedTools : []), ...(toolName ? [toolName] : [])])];
        const mergedOps = [...new Set([...(Array.isArray(prevPayload.approvedOpIds) ? prevPayload.approvedOpIds : []), ...(opId ? [opId] : [])])];
        const nextPayload = {
          ...prevPayload,
          resumedFromApprovalId: aid,
          approvedTools: mergedTools,
          approvedOpIds: mergedOps,
          approvalNote: note || null,
        };
        await appendSessionEvent(db, {
          animaId: existing.anima_id,
          workstreamId: existingWake.workstream_id || null,
          wakeId: existingWake.id,
          eventType: 'approval_resolved',
          taintLevel: 0,
          operationId: `approval_resolved:${aid}`,
          payload: {
            approvalId: aid,
            decision: 'approved',
            operationId: opId,
            toolName,
            note: note || null,
          },
        }).catch(() => {});
        const updatedWake = (await db.query(
          `UPDATE anima_wake_queue
              SET state = 'queued',
                  payload_json = $2::jsonb,
                  lease_owner = NULL,
                  lease_until = NULL,
                  error_message = NULL
            WHERE id = $1
            RETURNING *`,
          [existingWake.id, JSON.stringify(nextPayload)],
        ).catch(() => ({ rows: [] }))).rows[0];
        if (updatedWake) checkpointResumed = shapeWake(updatedWake);
      }
    }

    if (checkpointResumed) {
      resumedWake = checkpointResumed;
    } else {
      const promptText = [
        `Human owner APPROVED your requested action (${toolName}).`,
        note ? `Owner note: ${note}` : '',
        payload.wakePrompt ? `Resume the original task and execute the approved step:\n${payload.wakePrompt}` : `Proceed with ${toolName} using args ${JSON.stringify(payload.args || {})}.`,
      ].filter(Boolean).join('\n\n');
      const enq = await enqueueWake(db, owner, existing.anima_id, {
        prompt: promptText,
        sourceKind: 'approval_resume',
        dedupeKey: `approval:${aid}`,
        payload: {
          resumedFromApprovalId: aid,
          approvedTools: toolName ? [toolName] : [],
          approvedOpIds: opId ? [opId] : [],
          approvedArgs: payload.args || {},
        },
        overlapPolicy: 'allow',
      }).catch(() => null);
      resumedWake = enq?.run || null;
    }
  } else if (nextState === 'rejected' && existing.wake_id) {
    await appendSessionEvent(db, {
      animaId: existing.anima_id,
      wakeId: existing.wake_id,
      eventType: 'approval_resolved',
      taintLevel: 0,
      operationId: `approval_resolved:${aid}`,
      payload: { approvalId: aid, decision: 'rejected', note: note || null },
    }).catch(() => {});
    await db.query(
      `UPDATE anima_wake_queue
          SET state = 'refused', error_message = $2, ended_at = now()
        WHERE id = $1 AND state = 'awaiting_approval'`,
      [existing.wake_id, `Action rejected by owner${note ? `: ${note}` : ''}`],
    ).catch(() => {});
  }

  emitWorkspaceEvent(owner, { type: 'command_center_dirty', source: 'anima_approval', ref: String(aid) });
  return { approval: shapeApproval({ ...updated, anima_name: existing.anima_name }), resumedWake };
}

/** 1-click Claude Duet-style Proactive Executive Morning Brief preset for a Mind. */
export async function installMorningBriefPreset(db, ownerUserId, animaId, { time = '08:30', timezone = 'UTC' } = {}) {
  const anima = await requireOwnedAnima(db, ownerUserId, animaId);
  const cleanTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(String(time || '').trim()) ? String(time).trim() : '08:30';
  const [hh, mm] = cleanTime.split(':').map(Number);
  const rawTz = String(timezone || 'UTC').trim() || 'UTC';
  const tz = validateIanaTimeZone(rawTz) ? rawTz : 'UTC';
  const cronExpr = `${mm} ${hh} * * 1-5`;

  await db.query(
    `UPDATE anima_instances
        SET proactive_brief_enabled = true, proactive_brief_time = $3, updated_at = now()
      WHERE id = $1 AND owner_user_id = $2`,
    [anima.id, anima.owner_user_id, cleanTime],
  );

  const trigger = await createTrigger(db, ownerUserId, anima.id, {
    kind: 'cron',
    label: `Morning Executive Brief (${cleanTime})`,
    cronExpr,
    timezone: tz,
    overlapPolicy: 'skip',
    promptTemplate: 'Prepare a concise Morning Executive Brief across the workspace: inspect open/blocked tasks, items awaiting review, active projects, recent canvases/docs, and flag the top 3 priorities needing attention today. Propose any durable user preferences as Soul memories.',
  });

  emitWorkspaceEvent(ownerUserId, { type: 'command_center_dirty', source: 'anima', ref: String(anima.id) });
  return { enabled: true, time: cleanTime, timezone: tz, trigger };
}

/** Fire matching event-driven Anima triggers (`task_event`, `mention`, `channel_message`) into `anima_wake_queue`. */
export async function dispatchAnimaPlatformEvent(db, {
  ownerUserId,
  kind = 'task_event',
  eventType = '',
  title = '',
  detail = '',
  ref = null,
  dedupeId = null,
  payload = {},
} = {}) {
  if (!ownerUserId || !UUID_RE.test(String(ownerUserId))) return { enqueued: 0 };
  if (!['task_event', 'mention', 'channel_message'].includes(kind)) return { enqueued: 0 };

  const { rows: triggers } = await db.query(
    `SELECT t.*, a.id AS a_id, a.name AS a_name, a.state AS a_state
       FROM anima_triggers t
       JOIN anima_instances a ON a.id = t.anima_id
      WHERE a.owner_user_id = $1
        AND a.state NOT IN ('paused', 'archived')
        AND t.kind = $2
        AND t.enabled = true`,
    [ownerUserId, kind],
  );

  let enqueued = 0;
  for (const t of triggers) {
    const filter = t.event_filter && typeof t.event_filter === 'object' ? t.event_filter : {};
    if (filter.eventType && eventType && String(filter.eventType) !== String(eventType)) continue;
    const basePrompt = String(t.prompt_template || '').trim();
    const eventPrompt = [
      basePrompt || `React to platform ${kind} (${eventType || 'update'}).`,
      title ? `Event: ${title}` : '',
      detail ? `Detail: ${detail}` : '',
      ref ? `Ref: ${ref}` : '',
    ].filter(Boolean).join('\n');

    const res = await enqueueWake(db, ownerUserId, t.a_id, {
      prompt: eventPrompt,
      triggerId: t.id,
      dedupeKey: dedupeId ? `ev:${t.id}:${String(dedupeId).slice(0, 120)}` : null,
      sourceKind: kind,
      payload: { ...payload, eventType, ref },
      overlapPolicy: t.overlap_policy || 'queue_one',
    }).catch(() => null);
    if (res?.queued) enqueued += 1;
  }
  return { enqueued };
}

export async function deleteSoulEntry(db, ownerUserId, animaId, entryId) {
  const anima = await requireOwnedAnima(db, ownerUserId, animaId);
  const eid = assertUuid(entryId, 'soul entry id', 'invalid_entry_id');
  const { rowCount } = await db.query(
    'DELETE FROM anima_soul_entries WHERE id = $1 AND anima_id = $2',
    [eid, anima.id],
  );
  if (!rowCount) throw new AnimaError('Soul entry not found', 'entry_not_found', 404);
  const signed = await resignAnima(db, anima);
  return { deleted: true, id: eid, soulFingerprint: signed.soul_fingerprint };
}

// ─────────────────────────────────────────────────────────────────────────────
// Canonical .xanima Export
// ─────────────────────────────────────────────────────────────────────────────

export async function exportAnimaBundle(db, ownerUserId, animaId) {
  const anima = await requireOwnedAnima(db, ownerUserId, animaId);
  const soulRows = (await db.query(
    `SELECT * FROM anima_soul_entries
      WHERE anima_id = $1 AND state = 'kept'
      ORDER BY pinned DESC, created_at ASC`,
    [anima.id],
  )).rows;
  const triggerRows = (await db.query(
    'SELECT * FROM anima_triggers WHERE anima_id = $1 ORDER BY created_at ASC',
    [anima.id],
  )).rows;

  const soulFingerprint = computeSoulFingerprint(anima, soulRows);
  const mindXeno = buildMindXenoText({
    name: anima.name,
    role: anima.role,
    purpose: anima.purpose,
    rulesText: anima.rules_text,
  });

  const payload = {
    format: 'xanima@1',
    mind: {
      id: anima.id,
      name: anima.name,
      role: anima.role || '',
      purpose: anima.purpose || '',
      autonomyMode: anima.autonomy_mode,
      modelPref: anima.model_pref,
      allowedTools: anima.allowed_tools || { ...DEFAULT_ALLOWED_TOOLS },
      rulesText: anima.rules_text || '',
      idleSleepSeconds: Number(anima.idle_sleep_seconds ?? 900),
      dailyCreditCap: Number(anima.daily_credit_cap ?? 200),
      mindXeno,
    },
    soul: {
      fingerprint: soulFingerprint,
      signedAt: anima.soul_signed_at || new Date().toISOString(),
      memories: soulRows.filter((e) => e.entry_kind === 'memory').map(shapeSoulEntry),
      skills: soulRows.filter((e) => e.entry_kind === 'skill').map(shapeSoulEntry),
    },
    triggers: triggerRows.map(shapeTrigger),
  };

  const bundleSha256 = crypto.createHash('sha256').update(canonicalJson(payload), 'utf8').digest('hex');

  return {
    filename: `${slugOf(anima.name)}.xanima`,
    bundle: {
      ...payload,
      exportedAt: new Date().toISOString(),
      manifest: {
        algorithm: 'sha256',
        soulFingerprint,
        bundleSha256,
      },
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Swarms CRUD + Coordinated Run
// ─────────────────────────────────────────────────────────────────────────────

export async function listSwarms(db, ownerUserId, { workspaceId = null } = {}) {
  const owner = assertOwner(ownerUserId);
  const ws = workspaceId ? assertUuid(workspaceId, 'workspace id', 'invalid_workspace') : null;
  const { rows } = await db.query(
    ws
      ? 'SELECT * FROM anima_swarms WHERE owner_user_id = $1 AND workspace_id = $2 ORDER BY created_at DESC LIMIT 100'
      : 'SELECT * FROM anima_swarms WHERE owner_user_id = $1 ORDER BY created_at DESC LIMIT 100',
    ws ? [owner, ws] : [owner],
  );
  return rows.map(shapeSwarm);
}

export async function createSwarm(db, ownerUserId, input = {}) {
  const owner = assertOwner(ownerUserId);
  const name = String(input.name || '').trim();
  if (!name || name.length > 120) throw new AnimaError('Swarm name is required (1..120 characters)', 'invalid_name');
  const mode = String(input.mode || 'handoff').trim();
  if (!SWARM_MODES.includes(mode)) throw new AnimaError(`mode must be one of ${SWARM_MODES.join(', ')}`, 'invalid_mode');
  const rawMembers = Array.isArray(input.memberAnimaIds) ? input.memberAnimaIds : [];
  const memberIds = [...new Set(rawMembers.map((id) => assertUuid(id, 'member anima id', 'invalid_member')))];
  if (memberIds.length < 2) throw new AnimaError('A Swarm requires at least two Minds', 'invalid_members');
  if (memberIds.length > 20) throw new AnimaError('A Swarm may include at most 20 Minds', 'invalid_members');

  // Verify every member Anima belongs to this owner (never allow referencing another user's Anima).
  const owned = (await db.query(
    `SELECT id FROM anima_instances WHERE owner_user_id = $1 AND id = ANY($2::uuid[]) AND state <> 'archived'`,
    [owner, memberIds],
  )).rows;
  if (owned.length !== memberIds.length) {
    throw new AnimaError('One or more selected Minds were not found', 'member_not_found', 404);
  }

  const workspaceId = input.workspaceId ? assertUuid(input.workspaceId, 'workspace id', 'invalid_workspace') : null;
  const instructions = String(input.instructions || '').trim().slice(0, 16000);
  const supervisionStrategy = SUPERVISION_STRATEGIES.includes(String(input.supervisionStrategy || '').trim())
    ? String(input.supervisionStrategy).trim()
    : 'rest_for_one';
  const maxRestarts = Math.max(0, Math.min(10, Number(input.maxRestarts ?? 3)));
  const restartWindowSec = Math.max(30, Math.min(86400, Number(input.restartWindowSec ?? 300)));
  const requireIndependentAcceptance = input.requireIndependentAcceptance !== false;
  const acceptorAnimaId = input.acceptorAnimaId
    ? assertUuid(input.acceptorAnimaId, 'acceptor anima id', 'invalid_acceptor')
    : null;

  const row = (await db.query(
    `INSERT INTO anima_swarms (
       owner_user_id, workspace_id, name, mode, member_anima_ids, instructions,
       supervision_strategy, max_restarts, restart_window_sec, require_independent_acceptance, acceptor_anima_id
     ) VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11)
     RETURNING *`,
    [
      owner, workspaceId, name, mode, JSON.stringify(memberIds), instructions,
      supervisionStrategy, maxRestarts, restartWindowSec, requireIndependentAcceptance, acceptorAnimaId,
    ],
  )).rows[0];
  return shapeSwarm(row);
}

export async function deleteSwarm(db, ownerUserId, swarmId) {
  const owner = assertOwner(ownerUserId);
  const sid = assertUuid(swarmId, 'swarm id', 'invalid_swarm_id');
  const { rowCount } = await db.query(
    'DELETE FROM anima_swarms WHERE id = $1 AND owner_user_id = $2',
    [sid, owner],
  );
  if (!rowCount) throw new AnimaError('Swarm not found', 'swarm_not_found', 404);
  return { deleted: true, id: sid };
}

export async function runSwarm(db, ownerUserId, swarmId, { prompt } = {}) {
  const owner = assertOwner(ownerUserId);
  const sid = assertUuid(swarmId, 'swarm id', 'invalid_swarm_id');
  const swarm = (await db.query(
    'SELECT * FROM anima_swarms WHERE id = $1 AND owner_user_id = $2',
    [sid, owner],
  )).rows[0];
  if (!swarm) throw new AnimaError('Swarm not found', 'swarm_not_found', 404);
  if (swarm.circuit_state === 'open') {
    throw new AnimaError(
      'Swarm circuit breaker is OPEN after repeated failures — inspect & reset the circuit before running again',
      'swarm_circuit_open',
      409,
    );
  }

  const taskText = String(prompt || swarm.instructions || `Run swarm "${swarm.name}"`).trim();
  const memberIds = Array.isArray(swarm.member_anima_ids) ? swarm.member_anima_ids : [];
  if (!memberIds.length) throw new AnimaError('Swarm has no members', 'empty_swarm');

  const members = (await db.query(
    'SELECT id, name, role, state FROM anima_instances WHERE owner_user_id = $1 AND id = ANY($2::uuid[])',
    [owner, memberIds],
  )).rows;
  const byId = new Map(members.map((m) => [String(m.id), m]));
  const ordered = memberIds.map((id) => byId.get(String(id))).filter(Boolean);
  if (!ordered.length) throw new AnimaError('No active member Minds found for this Swarm', 'empty_swarm', 404);

  const swarmRunId = `swr_${crypto.randomBytes(12).toString('hex')}`;
  const roster = ordered.map((m, idx) => `${idx + 1}. ${m.name}${m.role ? ` (${m.role})` : ''} [${m.id}]`).join('\n');

  const queued = [];
  const skipped = [];

  // True sequential handoff & orchestrated swarm execution:
  //   - handoff:     enqueue ONLY Stage 1 now; animaWakeWorker chains Stage k's real output → Stage k+1
  //   - orchestrate: if >1 member, enqueue delegates in parallel; once all finish, wake Lead Orchestrator to synthesize
  //   - broadcast:   fan out to every member in parallel
  const activeOrdered = [];
  for (const m of ordered) {
    if (m.state === 'paused' || m.state === 'archived') {
      skipped.push({ animaId: m.id, name: m.name, reason: m.state });
    } else {
      activeOrdered.push(m);
    }
  }

  if (swarm.mode === 'handoff' && activeOrdered.length > 0) {
    const first = activeOrdered[0];
    const remaining = activeOrdered.slice(1).map((m) => ({ id: m.id, name: m.name, role: m.role || '' }));
    const modeNote = [
      `Swarm "${swarm.name}" (sequential handoff stage 1/${activeOrdered.length}).`,
      'You are the opening stage. Your summary will be handed directly to the next Mind in the chain.',
      remaining[0] ? `Next handoff target: ${remaining[0].name}${remaining[0].role ? ` (${remaining[0].role})` : ''}.` : 'You are the sole active stage.',
      `Roster:\n${roster}`,
    ].join('\n');
    const fullPrompt = `${modeNote}\n\n${swarm.instructions ? `Swarm instructions:\n${swarm.instructions}\n\n` : ''}Task:\n${taskText}`;
    const res = await enqueueWake(db, owner, first.id, {
      prompt: fullPrompt,
      sourceKind: 'swarm:handoff',
      dedupeKey: `swarm:${swarmRunId}:${first.id}:1`,
      swarmRunId,
      swarmStage: 1,
      payload: {
        swarmId: swarm.id,
        swarmRunId,
        swarmName: swarm.name,
        mode: 'handoff',
        stage: 1,
        totalStages: activeOrdered.length,
        taskText,
        swarmInstructions: swarm.instructions || '',
        roster,
        remainingStages: remaining,
        memberAnimaIds: activeOrdered.map((m) => m.id),
      },
      overlapPolicy: 'allow',
    });
    if (res.run) queued.push({ animaId: first.id, name: first.name, runId: res.run.id, stage: 1 });
  } else if (swarm.mode === 'orchestrate' && activeOrdered.length > 1) {
    const lead = activeOrdered[0];
    const delegates = activeOrdered.slice(1);
    for (let i = 0; i < delegates.length; i += 1) {
      const del = delegates[i];
      const modeNote = `Swarm "${swarm.name}" (delegate ${i + 1}/${delegates.length} reporting to Lead Orchestrator ${lead.name}). Focus on your specialty (${del.role || del.name}); your output will be synthesized by ${lead.name}.\nRoster:\n${roster}`;
      const fullPrompt = `${modeNote}\n\n${swarm.instructions ? `Swarm instructions:\n${swarm.instructions}\n\n` : ''}Task:\n${taskText}`;
      const res = await enqueueWake(db, owner, del.id, {
        prompt: fullPrompt,
        sourceKind: 'swarm:orchestrate_delegate',
        dedupeKey: `swarm:${swarmRunId}:del:${del.id}`,
        swarmRunId,
        swarmStage: i + 1,
        payload: {
          swarmId: swarm.id,
          swarmRunId,
          swarmName: swarm.name,
          mode: 'orchestrate',
          role: 'delegate',
          orchestratorAnimaId: lead.id,
          orchestratorName: lead.name,
          expectedDelegates: delegates.length,
          taskText,
          swarmInstructions: swarm.instructions || '',
          roster,
        },
        overlapPolicy: 'allow',
      });
      if (res.run) queued.push({ animaId: del.id, name: del.name, runId: res.run.id, role: 'delegate' });
    }
  } else {
    for (let i = 0; i < activeOrdered.length; i += 1) {
      const member = activeOrdered[i];
      const modeNote = swarm.mode === 'orchestrate'
        ? `Swarm "${swarm.name}" (orchestrator lead). Coordinate and synthesize across the roster:\n${roster}`
        : `Swarm "${swarm.name}" (broadcast across ${activeOrdered.length} Minds). Roster:\n${roster}`;
      const fullPrompt = `${modeNote}\n\n${swarm.instructions ? `Swarm instructions:\n${swarm.instructions}\n\n` : ''}Task:\n${taskText}`;
      const res = await enqueueWake(db, owner, member.id, {
        prompt: fullPrompt,
        sourceKind: `swarm:${swarm.mode}`,
        dedupeKey: `swarm:${swarmRunId}:${member.id}`,
        swarmRunId,
        swarmStage: i + 1,
        payload: {
          swarmId: swarm.id,
          swarmRunId,
          swarmName: swarm.name,
          mode: swarm.mode,
          stage: i + 1,
          totalStages: activeOrdered.length,
          memberAnimaIds: activeOrdered.map((m) => m.id),
        },
        overlapPolicy: 'allow',
      });
      if (res.run) queued.push({ animaId: member.id, name: member.name, runId: res.run.id });
    }
  }

  return { swarmId: swarm.id, swarmRunId, mode: swarm.mode, queued, skipped };
}
