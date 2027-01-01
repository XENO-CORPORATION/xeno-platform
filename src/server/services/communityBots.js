/**
 * XENO Community Bots — MEE6-grade community moderation, XP/leveling, custom commands,
 * welcome/goodbye automation, and verified Discord / Telegram / Slack / XENO Comms webhooks.
 *
 * Security invariants:
 *   - Bot tokens, signing secrets, and webhook secrets are encrypted at rest via utils/secretBox.js.
 *   - Routine reads NEVER select or return ciphertext or raw credentials (only *Configured + tokenLast4).
 *   - Inbound webhooks fail closed: Discord uses Ed25519 over timestamp+rawBody, Telegram uses
 *     constant-time secret token verification, Slack uses HMAC-SHA256 v0 with a 5-minute replay window.
 */
import crypto from 'node:crypto';
import secretBox from '../utils/secretBox.js';
import { check } from '../utils/authzReBAC.js';
import { ensurePersonalWorkspace } from './personalWorkspace.js';
import { siteOrigin } from '../config/hosts.js';

export class CommunityBotError extends Error {
  constructor(message, code, status = 400) {
    super(message);
    this.name = 'CommunityBotError';
    this.code = code;
    this.status = status;
    this.statusCode = status;
  }
}

export const PLATFORMS = Object.freeze(['discord', 'telegram', 'slack', 'xeno_comms']);
export const STATUSES = Object.freeze(['draft', 'active', 'paused', 'error']);
export const RULE_TYPES = Object.freeze(['bad_words', 'invite_filter', 'link_filter', 'caps_flood', 'mention_spam', 'anti_spam']);
export const MOD_ACTIONS = Object.freeze(['warn', 'delete', 'mute', 'kick', 'ban']);
export const ESCALATE_ACTIONS = Object.freeze(['none', 'mute', 'kick', 'ban']);
export const RESPONSE_TYPES = Object.freeze(['text', 'embed', 'ai_corpus', 'workflow', 'ticket']);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DISCORD_HEX_PUBKEY_RE = /^[0-9a-f]{64}$/i;
const INVITE_URL_RE = /(?:discord\.gg|discord(?:app)?\.com\/invite|t\.me\/\+|join\.slack\.com)\/[A-Za-z0-9_-]+/i;
const GENERIC_URL_RE = /https?:\/\/[^\s<>()]+/gi;
const MENTION_RE = /<@[!&]?\d+>|@[A-Za-z0-9_.-]{2,32}/g;

const DEFAULT_WELCOME = {
  enabled: true,
  channelName: 'welcome',
  message: 'Welcome to {server}, {user}! Check the rules and say hi.',
  goodbyeEnabled: false,
  goodbyeMessage: '{user} left {server}.',
  autoRole: '',
};

const DEFAULT_LEVELING = {
  enabled: true,
  xpMin: 15,
  xpMax: 25,
  cooldownSec: 60,
  announceLevelUp: true,
  levelUpMessage: '{user} reached Level {level}!',
  roleRewards: [],
};

const DEFAULT_AI = {
  enabled: false,
  corpusProjectId: null,
  animaId: null,
  systemTone: 'Helpful, concise community moderator grounded in workspace knowledge.',
};

// ─────────────────────────────────────────── pure domain engines (deterministic & unit-testable)

/** Classic MEE6 quadratic XP curve: XP required to advance from `level` to `level + 1`. */
export function xpNeededForLevel(level) {
  const L = Math.max(0, Math.floor(Number(level) || 0));
  return 5 * L * L + 50 * L + 100;
}

/** Total cumulative XP threshold required to reach `targetLevel`. */
export function totalXpForLevel(targetLevel) {
  const L = Math.max(0, Math.floor(Number(targetLevel) || 0));
  let total = 0;
  for (let i = 0; i < L; i++) total += xpNeededForLevel(i);
  return total;
}

/** Compute current level, XP within current level, and XP needed for next level from total XP. */
export function computeLevelFromXp(totalXp) {
  let remaining = Math.max(0, Math.floor(Number(totalXp) || 0));
  let level = 0;
  while (remaining >= xpNeededForLevel(level)) {
    remaining -= xpNeededForLevel(level);
    level += 1;
    if (level > 1000) break;
  }
  const nextLevelXp = xpNeededForLevel(level);
  return { level, levelXp: remaining, nextLevelXp, progressPct: Math.min(100, Math.round((remaining / nextLevelXp) * 100)) };
}

/** Interpolate `{user}`, `{handle}`, `{level}`, `{xp}`, `{server}`, `{channel}`, `{args}` cleanly. */
export function renderTemplate(template, vars = {}) {
  const src = String(template || '');
  return src.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key) => {
    if (Object.prototype.hasOwnProperty.call(vars, key) && vars[key] != null) {
      return String(vars[key]);
    }
    return match;
  });
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Evaluate a message against enabled auto-moderation rules ordered by priority ASC.
 * Returns `{ matched: false }` or `{ matched: true, rule, reason, action, escalated, nextWarnings }`.
 */
export function evaluateModeration(rules, message, { existingWarnings = 0, recentTimestamps = [], nowMs = Date.now() } = {}) {
  const text = String(message || '');
  const sorted = [...(Array.isArray(rules) ? rules : [])]
    .filter((r) => r && r.enabled !== false)
    .sort((a, b) => (Number(a.priority) || 100) - (Number(b.priority) || 100));

  for (const rule of sorted) {
    const cfg = rule.config && typeof rule.config === 'object' ? rule.config : {};
    let hitReason = null;

    if (rule.rule_type === 'bad_words' || rule.ruleType === 'bad_words') {
      const words = (Array.isArray(cfg.words) ? cfg.words : String(cfg.words || '').split(','))
        .map((w) => String(w || '').trim())
        .filter(Boolean);
      const exact = cfg.wholeWord !== false;
      for (const word of words) {
        const re = exact ? new RegExp(`\\b${escapeRegExp(word)}\\b`, 'i') : new RegExp(escapeRegExp(word), 'i');
        if (re.test(text)) {
          hitReason = `Blocked term matched ("${word}")`;
          break;
        }
      }
    } else if (rule.rule_type === 'invite_filter' || rule.ruleType === 'invite_filter') {
      const m = text.match(INVITE_URL_RE);
      if (m) {
        const allow = (Array.isArray(cfg.allowCodes) ? cfg.allowCodes : []).map((x) => String(x).toLowerCase());
        const hitLower = m[0].toLowerCase();
        if (!allow.some((code) => code && hitLower.includes(code))) {
          hitReason = `External invite link blocked (${m[0]})`;
        }
      }
    } else if (rule.rule_type === 'link_filter' || rule.ruleType === 'link_filter') {
      const urls = text.match(GENERIC_URL_RE) || [];
      const allowDomains = (Array.isArray(cfg.allowDomains) ? cfg.allowDomains : String(cfg.allowDomains || '').split(','))
        .map((d) => String(d || '').trim().toLowerCase())
        .filter(Boolean);
      for (const rawUrl of urls) {
        let host = '';
        try { host = new URL(rawUrl).hostname.toLowerCase(); } catch { host = ''; }
        const allowed = host && allowDomains.some((d) => host === d || host.endsWith('.' + d));
        if (!allowed) {
          hitReason = `Unapproved link blocked (${host || rawUrl.slice(0, 40)})`;
          break;
        }
      }
    } else if (rule.rule_type === 'caps_flood' || rule.ruleType === 'caps_flood') {
      const minLength = Math.max(4, Number(cfg.minLength) || 12);
      const thresholdPct = Math.min(100, Math.max(30, Number(cfg.thresholdPct) || 75));
      const letters = text.replace(/[^A-Za-z]/g, '');
      if (letters.length >= minLength) {
        const upper = letters.replace(/[^A-Z]/g, '').length;
        const pct = Math.round((upper / letters.length) * 100);
        if (pct >= thresholdPct) {
          hitReason = `Excessive uppercase (${pct}% caps across ${letters.length} letters)`;
        }
      }
    } else if (rule.rule_type === 'mention_spam' || rule.ruleType === 'mention_spam') {
      const maxMentions = Math.max(1, Number(cfg.maxMentions) || 5);
      const matches = text.match(MENTION_RE) || [];
      if (matches.length > maxMentions) {
        hitReason = `Mention spam (${matches.length} mentions > limit ${maxMentions})`;
      }
    } else if (rule.rule_type === 'anti_spam' || rule.ruleType === 'anti_spam') {
      const maxMessages = Math.max(2, Number(cfg.maxMessages) || 5);
      const windowSec = Math.max(2, Number(cfg.windowSec) || 10);
      const cutoff = nowMs - windowSec * 1000;
      const inWindow = (Array.isArray(recentTimestamps) ? recentTimestamps : []).filter((ts) => Number(ts) >= cutoff).length + 1;
      if (inWindow > maxMessages) {
        hitReason = `Message flood (${inWindow} messages in ${windowSec}s > limit ${maxMessages})`;
      }
    }

    if (hitReason) {
      const baseAction = rule.action || 'warn';
      const warnThreshold = Math.max(1, Number(rule.warn_threshold ?? rule.warnThreshold) || 3);
      const escalateAction = rule.escalate_action ?? rule.escalateAction ?? 'mute';
      const nextWarnings = existingWarnings + 1;
      const escalated = baseAction === 'warn' && escalateAction !== 'none' && nextWarnings >= warnThreshold;
      return {
        matched: true,
        rule,
        reason: hitReason,
        action: escalated ? escalateAction : baseAction,
        baseAction,
        escalated,
        nextWarnings,
      };
    }
  }

  return { matched: false };
}

// ─────────────────────────────────────────── cryptographic webhook verifiers

const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

/** Verify Discord's Ed25519 Interactions signature (`X-Signature-Ed25519` + `X-Signature-Timestamp`). */
export function verifyDiscordSignature({ publicKeyHex, signatureHex, timestamp, rawBody }) {
  try {
    const pk = String(publicKeyHex || '').trim();
    const sig = String(signatureHex || '').trim();
    const ts = String(timestamp || '').trim();
    if (!DISCORD_HEX_PUBKEY_RE.test(pk) || !/^[0-9a-f]{128}$/i.test(sig) || !ts) return false;
    const bodyBuf = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody || ''), 'utf8');
    const msg = Buffer.concat([Buffer.from(ts, 'utf8'), bodyBuf]);
    const keyObj = crypto.createPublicKey({
      key: Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(pk, 'hex')]),
      format: 'der',
      type: 'spki',
    });
    return crypto.verify(null, msg, keyObj, Buffer.from(sig, 'hex'));
  } catch {
    return false;
  }
}

/** Verify Telegram's `X-Telegram-Bot-Api-Secret-Token` header in constant time. */
export function verifyTelegramSecret({ expectedSecret, providedSecret }) {
  const a = Buffer.from(String(expectedSecret || ''), 'utf8');
  const b = Buffer.from(String(providedSecret || ''), 'utf8');
  if (!a.length || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/** Verify Slack's HMAC-SHA256 `v0=` signature with a 5-minute replay guard. */
export function verifySlackSignature({ signingSecret, timestamp, signature, rawBody, nowSec = Math.floor(Date.now() / 1000) }) {
  try {
    const secret = String(signingSecret || '');
    const ts = Number(timestamp);
    const sig = String(signature || '');
    if (!secret || !Number.isFinite(ts) || Math.abs(nowSec - ts) > 300 || !sig.startsWith('v0=')) return false;
    const bodyStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody || '');
    const digest = 'v0=' + crypto.createHmac('sha256', secret).update(`v0:${ts}:${bodyStr}`).digest('hex');
    const a = Buffer.from(digest, 'utf8');
    const b = Buffer.from(sig, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

// ─────────────────────────────────────────── authorization & shaping

async function personOf(db, actor) {
  if (!actor || !actor.id) throw new CommunityBotError('No caller', 'not_allowed', 401);
  if (actor.kind !== 'agent') return { userId: String(actor.id), agentId: null, kind: actor.kind === 'service' ? 'service' : 'human' };
  const r = (await db.query('SELECT owner_user_id FROM agent_identities WHERE user_id = $1', [actor.id])).rows[0];
  if (!r || !r.owner_user_id) throw new CommunityBotError('This agent has no owner', 'no_owner', 403);
  return { userId: String(r.owner_user_id), agentId: String(actor.id), kind: 'agent' };
}

async function rel(db, ws, relation, userId) {
  return (await check(db, { object: `workspace:${ws}`, relation, subject: `user:${userId}` })).allowed;
}

export async function scopeFor(db, actor, workspace, need = 'viewer') {
  const who = await personOf(db, actor);
  if (who.kind === 'service') throw new CommunityBotError('A service account cannot manage community bots', 'not_allowed', 403);
  let ws = workspace ? String(workspace) : null;
  if (ws && !UUID_RE.test(ws)) throw new CommunityBotError('Invalid workspace id', 'invalid_workspace');
  if (!ws) ws = String((await ensurePersonalWorkspace(db, who.userId)).id);
  const w = (await db.query('SELECT id, owner_user_id, workspace_type FROM workspaces WHERE id = $1', [ws])).rows[0];
  if (!w) throw new CommunityBotError('Workspace not found', 'not_found', 404);
  if (w.workspace_type === 'personal') {
    if (String(w.owner_user_id) !== who.userId) throw new CommunityBotError('You are not a member of that workspace', 'not_a_member', 403);
  } else if (!(await rel(db, ws, need, who.userId))) {
    if (need === 'viewer' || !(await rel(db, ws, 'viewer', who.userId))) {
      throw new CommunityBotError('You are not a member of that workspace', 'not_a_member', 403);
    }
    throw new CommunityBotError('Only a workspace admin can configure community bots', 'admin_required', 403);
  }
  return { ...who, workspaceId: ws };
}

function sealSecret(raw) {
  const clean = String(raw || '').trim();
  if (!clean) return null;
  if (!secretBox.isConfigured()) {
    throw new CommunityBotError('Secret encryption is not configured on this server', 'secret_encryption_unavailable', 503);
  }
  return secretBox.encrypt(clean);
}

function openSecret(enc) {
  if (!enc || !secretBox.isConfigured() || !secretBox.isEncrypted(enc)) return null;
  try { return secretBox.decrypt(enc); } catch { return null; }
}

function webhookPathFor(platform, botId) {
  const base = siteOrigin();
  if (platform === 'discord') return `${base}/api/community-bots/webhooks/discord/${botId}`;
  if (platform === 'telegram') return `${base}/api/community-bots/webhooks/telegram/${botId}`;
  if (platform === 'slack') return `${base}/api/community-bots/webhooks/slack/${botId}`;
  return `${base}/api/community-bots/webhooks/comms/${botId}`;
}

function shapeBot(row, extras = {}) {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    divisionId: row.division_id ? String(row.division_id) : null,
    name: row.name,
    platform: row.platform,
    externalServerId: row.external_server_id || null,
    externalServerName: row.external_server_name || '',
    commandPrefix: row.command_prefix || '!',
    status: row.status,
    tokenConfigured: Boolean(row.token_configured),
    tokenLast4: row.bot_token_last4 || null,
    publicKey: row.public_key || null,
    signingSecretConfigured: Boolean(row.signing_secret_configured),
    webhookSecretConfigured: Boolean(row.webhook_secret_configured),
    webhookUrl: webhookPathFor(row.platform, row.id),
    welcomeConfig: { ...DEFAULT_WELCOME, ...(row.welcome_config || {}) },
    levelingConfig: { ...DEFAULT_LEVELING, ...(row.leveling_config || {}) },
    aiConfig: { ...DEFAULT_AI, ...(row.ai_config || {}) },
    stats: {
      rules: Number(row.rules_count ?? extras.rulesCount ?? 0),
      commands: Number(row.commands_count ?? extras.commandsCount ?? 0),
      members: Number(row.members_count ?? extras.membersCount ?? 0),
      events: Number(row.events_count ?? extras.eventsCount ?? 0),
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function shapeRule(r) {
  return {
    id: String(r.id),
    botId: String(r.bot_id),
    name: r.name,
    ruleType: r.rule_type,
    enabled: Boolean(r.enabled),
    config: r.config || {},
    action: r.action,
    warnThreshold: Number(r.warn_threshold || 3),
    escalateAction: r.escalate_action || 'mute',
    priority: Number(r.priority || 100),
    hitsCount: Number(r.hits_count || 0),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function shapeCommand(c) {
  return {
    id: String(c.id),
    botId: String(c.bot_id),
    trigger: c.trigger,
    description: c.description || '',
    responseType: c.response_type,
    responseTemplate: c.response_template || '',
    cooldownSec: Number(c.cooldown_sec || 0),
    allowedRoles: Array.isArray(c.allowed_roles) ? c.allowed_roles : [],
    enabled: Boolean(c.enabled),
    usesCount: Number(c.uses_count || 0),
    createdAt: c.created_at,
    updatedAt: c.updated_at,
  };
}

function shapeMember(m) {
  const prog = computeLevelFromXp(m.xp);
  return {
    id: String(m.id),
    botId: String(m.bot_id),
    externalUserId: m.external_user_id,
    handle: m.handle,
    displayName: m.display_name || m.handle,
    xp: Number(m.xp || 0),
    level: prog.level,
    levelXp: prog.levelXp,
    nextLevelXp: prog.nextLevelXp,
    progressPct: prog.progressPct,
    messagesCount: Number(m.messages_count || 0),
    warningsCount: Number(m.warnings_count || 0),
    mutedUntil: m.muted_until || null,
    banned: Boolean(m.banned),
    lastXpAt: m.last_xp_at || null,
    updatedAt: m.updated_at,
  };
}

function shapeEvent(e) {
  return {
    id: String(e.id),
    botId: String(e.bot_id),
    eventType: e.event_type,
    externalUserId: e.external_user_id || null,
    handle: e.handle || null,
    channelId: e.channel_id || null,
    summary: e.summary,
    payload: e.payload || {},
    actionTaken: e.action_taken || null,
    createdAt: e.created_at,
  };
}

// ─────────────────────────────────────────── Automate event bus bridge

async function emitCommunityBusEvent(db, { workspaceId, event, bot, detail, actorId = null }) {
  try {
    const wf = await import('./xenoWorkflow.js');
    if (typeof wf.onCommunityEvent === 'function') {
      await wf.onCommunityEvent(db, { workspaceId, event, bot, detail, actorId });
    }
  } catch (e) {
    console.error('[CommunityBots] automate bus emit failed:', e && e.message);
  }
}

// ─────────────────────────────────────────── CRUD operations

const BOT_PUBLIC_COLS = `
  b.id, b.workspace_id, b.division_id, b.name, b.platform,
  b.external_server_id, b.external_server_name, b.command_prefix, b.status,
  (b.bot_token_encrypted IS NOT NULL) AS token_configured, b.bot_token_last4,
  b.public_key,
  (b.signing_secret_encrypted IS NOT NULL) AS signing_secret_configured,
  (b.webhook_secret_encrypted IS NOT NULL) AS webhook_secret_configured,
  b.welcome_config, b.leveling_config, b.ai_config, b.created_at, b.updated_at
`;

export async function listBots(db, actor, { workspace, divisionId = null } = {}) {
  const sc = await scopeFor(db, actor, workspace, 'viewer');
  const params = [sc.workspaceId];
  let divClause = '';
  if (divisionId) {
    if (!UUID_RE.test(String(divisionId))) throw new CommunityBotError('Invalid division id', 'invalid_division');
    params.push(String(divisionId));
    divClause = `AND b.division_id = $${params.length}`;
  }
  const rows = (await db.query(
    `SELECT ${BOT_PUBLIC_COLS},
      (SELECT COUNT(*)::int FROM community_bot_rules r WHERE r.bot_id = b.id) AS rules_count,
      (SELECT COUNT(*)::int FROM community_bot_commands c WHERE c.bot_id = b.id) AS commands_count,
      (SELECT COUNT(*)::int FROM community_bot_members m WHERE m.bot_id = b.id) AS members_count,
      (SELECT COUNT(*)::int FROM community_bot_events e WHERE e.bot_id = b.id) AS events_count
     FROM community_bots b
     WHERE b.workspace_id = $1 ${divClause}
     ORDER BY b.created_at DESC`,
    params,
  )).rows;
  const isAdmin = await scopeFor(db, actor, sc.workspaceId, 'admin').then(() => true).catch(() => false);
  return { workspaceId: sc.workspaceId, canEdit: isAdmin, bots: rows.map((r) => shapeBot(r)) };
}

async function loadBotRow(db, botId, { includeSecrets = false } = {}) {
  if (!UUID_RE.test(String(botId || ''))) throw new CommunityBotError('Bot not found', 'not_found', 404);
  const extraCols = includeSecrets
    ? ', b.bot_token_encrypted, b.signing_secret_encrypted, b.webhook_secret_encrypted'
    : '';
  const row = (await db.query(
    `SELECT ${BOT_PUBLIC_COLS}${extraCols},
      (SELECT COUNT(*)::int FROM community_bot_rules r WHERE r.bot_id = b.id) AS rules_count,
      (SELECT COUNT(*)::int FROM community_bot_commands c WHERE c.bot_id = b.id) AS commands_count,
      (SELECT COUNT(*)::int FROM community_bot_members m WHERE m.bot_id = b.id) AS members_count,
      (SELECT COUNT(*)::int FROM community_bot_events e WHERE e.bot_id = b.id) AS events_count
     FROM community_bots b WHERE b.id = $1`,
    [botId],
  )).rows[0];
  if (!row) throw new CommunityBotError('Bot not found', 'not_found', 404);
  return row;
}

export async function getBot(db, actor, botId) {
  const row = await loadBotRow(db, botId);
  await scopeFor(db, actor, row.workspace_id, 'viewer');
  const [rules, commands, leaderboard, events] = await Promise.all([
    db.query('SELECT * FROM community_bot_rules WHERE bot_id = $1 ORDER BY priority ASC, created_at ASC', [botId]),
    db.query('SELECT * FROM community_bot_commands WHERE bot_id = $1 ORDER BY trigger ASC', [botId]),
    db.query('SELECT * FROM community_bot_members WHERE bot_id = $1 ORDER BY xp DESC, messages_count DESC LIMIT 50', [botId]),
    db.query('SELECT * FROM community_bot_events WHERE bot_id = $1 ORDER BY created_at DESC LIMIT 50', [botId]),
  ]);
  return {
    bot: shapeBot(row),
    rules: rules.rows.map(shapeRule),
    commands: commands.rows.map(shapeCommand),
    leaderboard: leaderboard.rows.map(shapeMember),
    events: events.rows.map(shapeEvent),
  };
}

export async function createBot(db, actor, input = {}) {
  const sc = await scopeFor(db, actor, input.workspace || input.workspaceId, 'admin');
  const name = String(input.name || '').trim().slice(0, 120);
  if (!name) throw new CommunityBotError('Give the bot a name', 'name_required');
  const platform = String(input.platform || 'discord').toLowerCase();
  if (!PLATFORMS.includes(platform)) throw new CommunityBotError(`Unsupported platform: ${platform}`, 'invalid_platform');
  const divisionId = input.divisionId && UUID_RE.test(String(input.divisionId)) ? String(input.divisionId) : null;
  const externalServerId = input.externalServerId ? String(input.externalServerId).trim().slice(0, 120) : null;
  const externalServerName = String(input.externalServerName || '').trim().slice(0, 120);
  const commandPrefix = String(input.commandPrefix || '!').trim().slice(0, 4) || '!';
  const publicKey = input.publicKey ? String(input.publicKey).trim() : null;
  if (publicKey && !DISCORD_HEX_PUBKEY_RE.test(publicKey)) {
    throw new CommunityBotError('Discord public key must be a 64-character hex string', 'invalid_public_key');
  }
  const rawToken = input.botToken ? String(input.botToken).trim() : '';
  const botTokenEnc = rawToken ? sealSecret(rawToken) : null;
  const botTokenLast4 = rawToken ? rawToken.slice(-4) : null;
  const signingSecretEnc = input.signingSecret ? sealSecret(input.signingSecret) : null;
  const generatedWebhookSecret = input.webhookSecret ? String(input.webhookSecret).trim() : crypto.randomBytes(24).toString('base64url');
  const webhookSecretEnc = secretBox.isConfigured() ? sealSecret(generatedWebhookSecret) : null;
  const status = sc.kind === 'agent' ? 'draft' : (STATUSES.includes(input.status) ? input.status : (rawToken || publicKey ? 'active' : 'draft'));

  const welcomeConfig = { ...DEFAULT_WELCOME, ...(input.welcomeConfig && typeof input.welcomeConfig === 'object' ? input.welcomeConfig : {}) };
  const levelingConfig = { ...DEFAULT_LEVELING, ...(input.levelingConfig && typeof input.levelingConfig === 'object' ? input.levelingConfig : {}) };
  const aiConfig = { ...DEFAULT_AI, ...(input.aiConfig && typeof input.aiConfig === 'object' ? input.aiConfig : {}) };

  const inserted = (await db.query(
    `INSERT INTO community_bots (
       workspace_id, division_id, name, platform, external_server_id, external_server_name,
       command_prefix, status, bot_token_encrypted, bot_token_last4, public_key,
       signing_secret_encrypted, webhook_secret_encrypted, welcome_config, leveling_config, ai_config, created_by
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb,$15::jsonb,$16::jsonb,$17)
     RETURNING id`,
    [
      sc.workspaceId, divisionId, name, platform, externalServerId, externalServerName,
      commandPrefix, status, botTokenEnc, botTokenLast4, publicKey,
      signingSecretEnc, webhookSecretEnc,
      JSON.stringify(welcomeConfig), JSON.stringify(levelingConfig), JSON.stringify(aiConfig),
      sc.userId,
    ],
  )).rows[0];

  // Seed sensible MEE6-grade starter rules & commands unless disabled
  if (input.seedDefaults !== false) {
    await db.query(
      `INSERT INTO community_bot_rules (bot_id, name, rule_type, enabled, config, action, warn_threshold, escalate_action, priority)
       VALUES
         ($1, 'Block external server invites', 'invite_filter', TRUE, '{"allowCodes":[]}'::jsonb, 'delete', 3, 'mute', 10),
         ($1, 'Anti-spam flood guard', 'anti_spam', TRUE, '{"maxMessages":5,"windowSec":10}'::jsonb, 'warn', 3, 'mute', 20),
         ($1, 'Mention spam limit', 'mention_spam', TRUE, '{"maxMentions":5}'::jsonb, 'warn', 3, 'mute', 30)`,
      [inserted.id],
    );
    await db.query(
      `INSERT INTO community_bot_commands (bot_id, trigger, description, response_type, response_template, cooldown_sec)
       VALUES
         ($1, 'rules', 'Show community guidelines', 'text', 'Welcome to {server}, {user}! Be constructive, keep discussions on-topic, and avoid unsolicited invites.', 10),
         ($1, 'rank', 'Check your current XP and level', 'text', '{user} is Level {level} with {xp} XP in {server}.', 5),
         ($1, 'ticket', 'Open a workspace support ticket', 'ticket', 'Ticket logged for {user}: {args}', 15)`,
      [inserted.id],
    );
  }

  const row = await loadBotRow(db, inserted.id);
  return {
    bot: shapeBot(row),
    ...(webhookSecretEnc ? { webhookSecret: generatedWebhookSecret } : {}),
  };
}

export async function updateBot(db, actor, botId, patch = {}) {
  const existing = await loadBotRow(db, botId);
  await scopeFor(db, actor, existing.workspace_id, 'admin');

  const sets = [];
  const params = [];
  const add = (col, val, cast = '') => {
    params.push(val);
    sets.push(`${col} = $${params.length}${cast}`);
  };

  if (patch.name !== undefined) {
    const n = String(patch.name || '').trim().slice(0, 120);
    if (!n) throw new CommunityBotError('Bot name cannot be empty', 'name_required');
    add('name', n);
  }
  if (patch.divisionId !== undefined) {
    if (patch.divisionId && !UUID_RE.test(String(patch.divisionId))) throw new CommunityBotError('Invalid division id', 'invalid_division');
    add('division_id', patch.divisionId || null);
  }
  if (patch.externalServerId !== undefined) add('external_server_id', patch.externalServerId ? String(patch.externalServerId).trim().slice(0, 120) : null);
  if (patch.externalServerName !== undefined) add('external_server_name', String(patch.externalServerName || '').trim().slice(0, 120));
  if (patch.commandPrefix !== undefined) {
    const pfx = String(patch.commandPrefix || '!').trim().slice(0, 4);
    if (!pfx) throw new CommunityBotError('Command prefix cannot be empty', 'invalid_prefix');
    add('command_prefix', pfx);
  }
  if (patch.status !== undefined) {
    if (!STATUSES.includes(patch.status)) throw new CommunityBotError(`Invalid status: ${patch.status}`, 'invalid_status');
    add('status', patch.status);
  }
  if (patch.publicKey !== undefined) {
    const pk = patch.publicKey ? String(patch.publicKey).trim() : null;
    if (pk && !DISCORD_HEX_PUBKEY_RE.test(pk)) throw new CommunityBotError('Discord public key must be a 64-character hex string', 'invalid_public_key');
    add('public_key', pk);
  }
  if (patch.botToken !== undefined && String(patch.botToken).trim()) {
    const tok = String(patch.botToken).trim();
    add('bot_token_encrypted', sealSecret(tok));
    add('bot_token_last4', tok.slice(-4));
  }
  if (patch.signingSecret !== undefined && String(patch.signingSecret).trim()) {
    add('signing_secret_encrypted', sealSecret(patch.signingSecret));
  }
  if (patch.webhookSecret !== undefined && String(patch.webhookSecret).trim()) {
    add('webhook_secret_encrypted', sealSecret(patch.webhookSecret));
  }
  if (patch.welcomeConfig && typeof patch.welcomeConfig === 'object') {
    add('welcome_config', JSON.stringify({ ...DEFAULT_WELCOME, ...(existing.welcome_config || {}), ...patch.welcomeConfig }), '::jsonb');
  }
  if (patch.levelingConfig && typeof patch.levelingConfig === 'object') {
    add('leveling_config', JSON.stringify({ ...DEFAULT_LEVELING, ...(existing.leveling_config || {}), ...patch.levelingConfig }), '::jsonb');
  }
  if (patch.aiConfig && typeof patch.aiConfig === 'object') {
    add('ai_config', JSON.stringify({ ...DEFAULT_AI, ...(existing.ai_config || {}), ...patch.aiConfig }), '::jsonb');
  }

  if (!sets.length) return { bot: shapeBot(existing) };
  sets.push('updated_at = NOW()');
  params.push(botId);
  await db.query(`UPDATE community_bots SET ${sets.join(', ')} WHERE id = $${params.length}`, params);
  return { bot: shapeBot(await loadBotRow(db, botId)) };
}

export async function deleteBot(db, actor, botId) {
  const existing = await loadBotRow(db, botId);
  const sc = await scopeFor(db, actor, existing.workspace_id, 'admin');
  if (sc.kind === 'agent') throw new CommunityBotError('Only a human admin can delete a community bot', 'human_required', 403);
  await db.query('DELETE FROM community_bots WHERE id = $1', [botId]);
  return { deleted: true, id: String(botId) };
}

export async function upsertRule(db, actor, botId, input = {}) {
  const bot = await loadBotRow(db, botId);
  await scopeFor(db, actor, bot.workspace_id, 'admin');
  const ruleType = String(input.ruleType || input.rule_type || '');
  if (!RULE_TYPES.includes(ruleType)) throw new CommunityBotError(`Invalid rule type: ${ruleType}`, 'invalid_rule');
  const name = String(input.name || '').trim().slice(0, 120);
  if (!name) throw new CommunityBotError('Give the rule a name', 'name_required');
  const action = String(input.action || 'warn');
  if (!MOD_ACTIONS.includes(action)) throw new CommunityBotError(`Invalid moderation action: ${action}`, 'invalid_action');
  const escalateAction = String(input.escalateAction || input.escalate_action || 'mute');
  if (!ESCALATE_ACTIONS.includes(escalateAction)) throw new CommunityBotError(`Invalid escalation action: ${escalateAction}`, 'invalid_action');
  const warnThreshold = Math.min(50, Math.max(1, Number(input.warnThreshold ?? input.warn_threshold ?? 3)));
  const priority = Math.min(1000, Math.max(1, Number(input.priority ?? 100)));
  const enabled = input.enabled !== false;
  const config = input.config && typeof input.config === 'object' ? input.config : {};

  if (input.id && UUID_RE.test(String(input.id))) {
    const row = (await db.query(
      `UPDATE community_bot_rules
       SET name = $1, rule_type = $2, enabled = $3, config = $4::jsonb, action = $5,
           warn_threshold = $6, escalate_action = $7, priority = $8, updated_at = NOW()
       WHERE id = $9 AND bot_id = $10 RETURNING *`,
      [name, ruleType, enabled, JSON.stringify(config), action, warnThreshold, escalateAction, priority, input.id, botId],
    )).rows[0];
    if (!row) throw new CommunityBotError('Rule not found', 'not_found', 404);
    return { rule: shapeRule(row) };
  }

  const row = (await db.query(
    `INSERT INTO community_bot_rules (bot_id, name, rule_type, enabled, config, action, warn_threshold, escalate_action, priority)
     VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9) RETURNING *`,
    [botId, name, ruleType, enabled, JSON.stringify(config), action, warnThreshold, escalateAction, priority],
  )).rows[0];
  return { rule: shapeRule(row) };
}

export async function deleteRule(db, actor, botId, ruleId) {
  const bot = await loadBotRow(db, botId);
  await scopeFor(db, actor, bot.workspace_id, 'admin');
  const r = await db.query('DELETE FROM community_bot_rules WHERE id = $1 AND bot_id = $2 RETURNING id', [ruleId, botId]);
  if (!r.rowCount) throw new CommunityBotError('Rule not found', 'not_found', 404);
  return { deleted: true, id: String(ruleId) };
}

export async function upsertCommand(db, actor, botId, input = {}) {
  const bot = await loadBotRow(db, botId);
  await scopeFor(db, actor, bot.workspace_id, 'admin');
  const trigger = String(input.trigger || '').trim().replace(/^[!/]+/, '').toLowerCase().slice(0, 64);
  if (!trigger || !/^[a-z0-9_-]{1,64}$/.test(trigger)) {
    throw new CommunityBotError('Command trigger must use letters, numbers, dashes, or underscores', 'invalid_trigger');
  }
  const responseType = String(input.responseType || input.response_type || 'text');
  if (!RESPONSE_TYPES.includes(responseType)) throw new CommunityBotError(`Invalid response type: ${responseType}`, 'invalid_response_type');
  const description = String(input.description || '').trim().slice(0, 200);
  const responseTemplate = String(input.responseTemplate ?? input.response_template ?? '').slice(0, 4000);
  const cooldownSec = Math.min(86400, Math.max(0, Number(input.cooldownSec ?? input.cooldown_sec ?? 5)));
  const allowedRoles = Array.isArray(input.allowedRoles) ? input.allowedRoles.map((r) => String(r).trim()).filter(Boolean).slice(0, 20) : [];
  const enabled = input.enabled !== false;

  const row = (await db.query(
    `INSERT INTO community_bot_commands (bot_id, trigger, description, response_type, response_template, cooldown_sec, allowed_roles, enabled)
     VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8)
     ON CONFLICT (bot_id, trigger) DO UPDATE SET
       description = EXCLUDED.description,
       response_type = EXCLUDED.response_type,
       response_template = EXCLUDED.response_template,
       cooldown_sec = EXCLUDED.cooldown_sec,
       allowed_roles = EXCLUDED.allowed_roles,
       enabled = EXCLUDED.enabled,
       updated_at = NOW()
     RETURNING *`,
    [botId, trigger, description, responseType, responseTemplate, cooldownSec, JSON.stringify(allowedRoles), enabled],
  )).rows[0];
  return { command: shapeCommand(row) };
}

export async function deleteCommand(db, actor, botId, cmdId) {
  const bot = await loadBotRow(db, botId);
  await scopeFor(db, actor, bot.workspace_id, 'admin');
  const r = await db.query('DELETE FROM community_bot_commands WHERE id = $1 AND bot_id = $2 RETURNING id', [cmdId, botId]);
  if (!r.rowCount) throw new CommunityBotError('Command not found', 'not_found', 404);
  return { deleted: true, id: String(cmdId) };
}

export async function listLeaderboard(db, actor, botId, { limit = 50 } = {}) {
  const bot = await loadBotRow(db, botId);
  await scopeFor(db, actor, bot.workspace_id, 'viewer');
  const lim = Math.min(200, Math.max(1, Number(limit) || 50));
  const rows = (await db.query(
    'SELECT * FROM community_bot_members WHERE bot_id = $1 ORDER BY xp DESC, messages_count DESC LIMIT $2',
    [botId, lim],
  )).rows;
  return { leaderboard: rows.map(shapeMember) };
}

export async function listEvents(db, actor, botId, { limit = 50 } = {}) {
  const bot = await loadBotRow(db, botId);
  await scopeFor(db, actor, bot.workspace_id, 'viewer');
  const lim = Math.min(200, Math.max(1, Number(limit) || 50));
  const rows = (await db.query(
    'SELECT * FROM community_bot_events WHERE bot_id = $1 ORDER BY created_at DESC LIMIT $2',
    [botId, lim],
  )).rows;
  return { events: rows.map(shapeEvent) };
}

// ─────────────────────────────────────────── live message / join / command execution & simulator

async function upsertMember(db, botId, { externalUserId, handle, displayName }) {
  const uid = String(externalUserId || handle || 'member-1').slice(0, 120);
  const h = String(handle || uid).slice(0, 120);
  const dn = String(displayName || h).slice(0, 120);
  const row = (await db.query(
    `INSERT INTO community_bot_members (bot_id, external_user_id, handle, display_name)
     VALUES ($1,$2,$3,$4)
     ON CONFLICT (bot_id, external_user_id) DO UPDATE SET
       handle = EXCLUDED.handle,
       display_name = EXCLUDED.display_name,
       updated_at = NOW()
     RETURNING *`,
    [botId, uid, h, dn],
  )).rows[0];
  return row;
}

async function logEvent(db, { botId, eventType, externalUserId, handle, channelId, summary, payload = {}, actionTaken = null }) {
  const row = (await db.query(
    `INSERT INTO community_bot_events (bot_id, event_type, external_user_id, handle, channel_id, summary, payload, action_taken)
     VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8) RETURNING *`,
    [botId, eventType, externalUserId || null, handle || null, channelId || null, String(summary).slice(0, 400), JSON.stringify(payload), actionTaken],
  )).rows[0];
  return shapeEvent(row);
}

/**
 * Execute a community event (`message` | `member_joined` | `member_left`) against a bot's live rules,
 * commands, welcome config, and XP engine. Used by both real webhooks and the interactive Simulator.
 */
export async function processIncomingEvent(db, botRow, input = {}, { actorId = null, persist = true } = {}) {
  const eventKind = String(input.eventKind || 'message');
  const handle = String(input.handle || input.user || '@member').trim().slice(0, 80);
  const externalUserId = String(input.externalUserId || handle.replace(/^@/, '')).slice(0, 120);
  const channelId = String(input.channelId || input.channel || 'general').slice(0, 80);
  const content = String(input.content || input.message || '').slice(0, 4000);
  const serverName = botRow.external_server_name || botRow.name;
  const welcomeCfg = { ...DEFAULT_WELCOME, ...(botRow.welcome_config || {}) };
  const levelingCfg = { ...DEFAULT_LEVELING, ...(botRow.leveling_config || {}) };
  const aiCfg = { ...DEFAULT_AI, ...(botRow.ai_config || {}) };

  const memberRow = persist
    ? await upsertMember(db, botRow.id, { externalUserId, handle, displayName: input.displayName || handle })
    : { external_user_id: externalUserId, handle, display_name: handle, xp: 0, level: 0, messages_count: 0, warnings_count: 0, last_xp_at: null };

  const varsBase = {
    user: handle,
    handle,
    server: serverName,
    channel: channelId,
    level: memberRow.level,
    xp: memberRow.xp,
  };

  if (eventKind === 'member_joined') {
    const reply = welcomeCfg.enabled ? renderTemplate(welcomeCfg.message, varsBase) : null;
    const ev = persist ? await logEvent(db, {
      botId: botRow.id,
      eventType: 'member_joined',
      externalUserId,
      handle,
      channelId: welcomeCfg.channelName || channelId,
      summary: `${handle} joined ${serverName}`,
      payload: { autoRole: welcomeCfg.autoRole || null, welcomeMessage: reply },
      actionTaken: reply ? 'welcome_sent' : 'logged',
    }) : null;
    if (persist) {
      await emitCommunityBusEvent(db, {
        workspaceId: botRow.workspace_id,
        event: 'community.member_joined',
        bot: botRow,
        detail: { handle, externalUserId, channelId, autoRole: welcomeCfg.autoRole || null },
        actorId,
      });
    }
    return { outcome: 'welcome', reply, autoRole: welcomeCfg.autoRole || null, member: shapeMember(memberRow), event: ev };
  }

  if (eventKind === 'member_left') {
    const reply = welcomeCfg.goodbyeEnabled ? renderTemplate(welcomeCfg.goodbyeMessage, varsBase) : null;
    const ev = persist ? await logEvent(db, {
      botId: botRow.id,
      eventType: 'member_left',
      externalUserId,
      handle,
      channelId: welcomeCfg.channelName || channelId,
      summary: `${handle} left ${serverName}`,
      payload: { goodbyeMessage: reply },
      actionTaken: reply ? 'goodbye_sent' : 'logged',
    }) : null;
    return { outcome: 'goodbye', reply, member: shapeMember(memberRow), event: ev };
  }

  // 1. Auto-moderation check first
  const rules = (await db.query('SELECT * FROM community_bot_rules WHERE bot_id = $1 AND enabled = TRUE ORDER BY priority ASC', [botRow.id])).rows;
  const mod = evaluateModeration(rules, content, {
    existingWarnings: Number(memberRow.warnings_count || 0),
    recentTimestamps: Array.isArray(input.recentTimestamps) ? input.recentTimestamps : [],
  });

  if (mod.matched) {
    let updatedMember = memberRow;
    let ev = null;
    if (persist) {
      await db.query('UPDATE community_bot_rules SET hits_count = hits_count + 1, updated_at = NOW() WHERE id = $1', [mod.rule.id]);
      const mutedUntil = mod.action === 'mute' ? new Date(Date.now() + 10 * 60_000).toISOString() : memberRow.muted_until;
      const banned = mod.action === 'ban' ? true : Boolean(memberRow.banned);
      updatedMember = (await db.query(
        `UPDATE community_bot_members
         SET warnings_count = $1, muted_until = $2, banned = $3, updated_at = NOW()
         WHERE id = $4 RETURNING *`,
        [mod.nextWarnings, mutedUntil, banned, memberRow.id],
      )).rows[0];
      ev = await logEvent(db, {
        botId: botRow.id,
        eventType: 'mod_action',
        externalUserId,
        handle,
        channelId,
        summary: `[${mod.action.toUpperCase()}] ${handle}: ${mod.reason}`,
        payload: { ruleId: String(mod.rule.id), ruleName: mod.rule.name, ruleType: mod.rule.rule_type, escalated: mod.escalated, warnings: mod.nextWarnings },
        actionTaken: mod.action,
      });
      await emitCommunityBusEvent(db, {
        workspaceId: botRow.workspace_id,
        event: 'community.mod_action',
        bot: botRow,
        detail: { handle, externalUserId, channelId, action: mod.action, escalated: mod.escalated, reason: mod.reason, ruleName: mod.rule.name },
        actorId,
      });
    }
    return {
      outcome: 'moderated',
      action: mod.action,
      escalated: mod.escalated,
      reason: mod.reason,
      rule: shapeRule(mod.rule),
      reply: mod.escalated
        ? `${handle} reached ${mod.nextWarnings} warnings (${mod.reason}) → escalated to ${mod.action}.`
        : `${handle} flagged by "${mod.rule.name}" (${mod.reason}) → action: ${mod.action}.`,
      member: shapeMember(updatedMember),
      event: ev,
    };
  }

  // 2. Custom prefix / slash command match
  const prefix = botRow.command_prefix || '!';
  let cmdMatch = null;
  let cmdArgs = '';
  const trimmed = content.trim();
  if (trimmed.startsWith(prefix) || trimmed.startsWith('/')) {
    const stripped = trimmed.startsWith(prefix) ? trimmed.slice(prefix.length) : trimmed.slice(1);
    const [rawCmd, ...rest] = stripped.split(/\s+/);
    const trigger = String(rawCmd || '').toLowerCase();
    cmdArgs = rest.join(' ').trim();
    if (trigger) {
      cmdMatch = (await db.query(
        'SELECT * FROM community_bot_commands WHERE bot_id = $1 AND trigger = $2 AND enabled = TRUE LIMIT 1',
        [botRow.id, trigger],
      )).rows[0] || null;
    }
  }

  if (cmdMatch) {
    const vars = { ...varsBase, args: cmdArgs || '(no details)' };
    let reply = renderTemplate(cmdMatch.response_template, vars);
    if (cmdMatch.response_type === 'ai_corpus') {
      reply = aiCfg.enabled
        ? `[AI Knowledge · ${serverName}] ${reply || `Grounded answer for "${cmdArgs || cmdMatch.trigger}" using workspace Corpus.`}`
        : `AI Knowledge Q&A is currently turned off for ${botRow.name}. Enable it in Overview & Setup.`;
    }
    let ev = null;
    if (persist) {
      await db.query('UPDATE community_bot_commands SET uses_count = uses_count + 1, updated_at = NOW() WHERE id = $1', [cmdMatch.id]);
      ev = await logEvent(db, {
        botId: botRow.id,
        eventType: cmdMatch.response_type === 'ticket' ? 'ticket_created' : 'command_invoked',
        externalUserId,
        handle,
        channelId,
        summary: `${handle} ran ${prefix}${cmdMatch.trigger}${cmdArgs ? ` ${cmdArgs.slice(0, 80)}` : ''}`,
        payload: { commandId: String(cmdMatch.id), trigger: cmdMatch.trigger, responseType: cmdMatch.response_type, args: cmdArgs },
        actionTaken: cmdMatch.response_type,
      });
      await emitCommunityBusEvent(db, {
        workspaceId: botRow.workspace_id,
        event: 'community.command_invoked',
        bot: botRow,
        detail: { handle, externalUserId, channelId, trigger: cmdMatch.trigger, responseType: cmdMatch.response_type, args: cmdArgs },
        actorId,
      });
    }
    return {
      outcome: 'command',
      command: shapeCommand(cmdMatch),
      reply,
      member: shapeMember(memberRow),
      event: ev,
    };
  }

  // 3. XP & Leveling award (respecting anti-farm cooldown unless bypassed in simulator)
  let updatedMember = memberRow;
  let xpAwarded = 0;
  let leveledUp = false;
  let levelUpReply = null;
  let unlockedRoles = [];
  let ev = null;

  if (levelingCfg.enabled && content.trim().length > 0) {
    const cooldownMs = Math.max(0, Number(levelingCfg.cooldownSec ?? 60)) * 1000;
    const lastAt = memberRow.last_xp_at ? new Date(memberRow.last_xp_at).getTime() : 0;
    const canGainXp = input.ignoreCooldown === true || !lastAt || (Date.now() - lastAt >= cooldownMs);
    if (canGainXp) {
      const lo = Math.max(1, Number(levelingCfg.xpMin ?? 15));
      const hi = Math.max(lo, Number(levelingCfg.xpMax ?? 25));
      xpAwarded = lo === hi ? lo : lo + Math.floor(Math.random() * (hi - lo + 1));
    }
    const nextXp = Number(memberRow.xp || 0) + xpAwarded;
    const beforeLevel = computeLevelFromXp(memberRow.xp).level;
    const afterProg = computeLevelFromXp(nextXp);
    leveledUp = afterProg.level > beforeLevel;

    if (persist) {
      updatedMember = (await db.query(
        `UPDATE community_bot_members
         SET xp = $1, level = $2, messages_count = messages_count + 1,
             last_xp_at = CASE WHEN $3 > 0 THEN NOW() ELSE last_xp_at END, updated_at = NOW()
         WHERE id = $4 RETURNING *`,
        [nextXp, afterProg.level, xpAwarded, memberRow.id],
      )).rows[0];
    } else {
      updatedMember = { ...memberRow, xp: nextXp, level: afterProg.level, messages_count: Number(memberRow.messages_count || 0) + 1 };
    }

    if (leveledUp) {
      const rewards = Array.isArray(levelingCfg.roleRewards) ? levelingCfg.roleRewards : [];
      unlockedRoles = rewards.filter((r) => Number(r.level) === afterProg.level).map((r) => r.roleName || r.roleId).filter(Boolean);
      if (levelingCfg.announceLevelUp !== false) {
        levelUpReply = renderTemplate(levelingCfg.levelUpMessage, { ...varsBase, level: afterProg.level, xp: nextXp });
      }
      if (persist) {
        ev = await logEvent(db, {
          botId: botRow.id,
          eventType: 'level_up',
          externalUserId,
          handle,
          channelId,
          summary: `${handle} leveled up to Level ${afterProg.level} (${nextXp} XP)`,
          payload: { previousLevel: beforeLevel, level: afterProg.level, xp: nextXp, unlockedRoles },
          actionTaken: unlockedRoles.length ? `role:${unlockedRoles.join(',')}` : 'announced',
        });
        await emitCommunityBusEvent(db, {
          workspaceId: botRow.workspace_id,
          event: 'community.level_up',
          bot: botRow,
          detail: { handle, externalUserId, channelId, level: afterProg.level, xp: nextXp, unlockedRoles },
          actorId,
        });
      }
    }
  }

  return {
    outcome: leveledUp ? 'level_up' : 'accepted',
    xpAwarded,
    leveledUp,
    unlockedRoles,
    reply: levelUpReply,
    member: shapeMember(updatedMember),
    event: ev,
  };
}

export async function simulateMessage(db, actor, botId, input = {}) {
  const bot = await loadBotRow(db, botId);
  const sc = await scopeFor(db, actor, bot.workspace_id, 'viewer');
  const persist = input.persist !== false && await scopeFor(db, actor, bot.workspace_id, 'admin').then(() => true).catch(() => false);
  return processIncomingEvent(db, bot, { ...input, ignoreCooldown: input.ignoreCooldown ?? true }, { actorId: sc.userId, persist });
}

// ─────────────────────────────────────────── verified external platform webhooks

export async function handleDiscordWebhook(db, { botId, rawBody, signature, timestamp }) {
  const bot = await loadBotRow(db, botId, { includeSecrets: true });
  if (bot.platform !== 'discord') throw new CommunityBotError('Bot is not a Discord connector', 'platform_mismatch', 400);
  if (!bot.public_key) throw new CommunityBotError('Discord public key is not configured', 'webhook_unconfigured', 401);
  if (!verifyDiscordSignature({ publicKeyHex: bot.public_key, signatureHex: signature, timestamp, rawBody })) {
    throw new CommunityBotError('Invalid Discord Ed25519 signature', 'invalid_signature', 401);
  }
  let payload = {};
  try { payload = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody || '{}')); } catch {
    throw new CommunityBotError('Invalid JSON body', 'invalid_json', 400);
  }
  // Discord Interaction PING (type = 1) → PONG ({ type: 1 })
  if (payload.type === 1) return { status: 200, body: { type: 1 } };
  // Discord APPLICATION_COMMAND (type = 2)
  if (payload.type === 2) {
    const cmdName = payload.data?.name || '';
    const args = Array.isArray(payload.data?.options) ? payload.data.options.map((o) => o.value).join(' ') : '';
    const user = payload.member?.user || payload.user || {};
    const handle = user.username ? `@${user.username}` : 'member';
    const result = await processIncomingEvent(db, bot, {
      eventKind: 'message',
      externalUserId: user.id || handle,
      handle,
      displayName: user.global_name || user.username || handle,
      channelId: payload.channel_id || 'discord',
      content: `/${cmdName}${args ? ' ' + args : ''}`,
    }, { persist: true });
    return {
      status: 200,
      body: {
        type: 4,
        data: { content: result.reply || `Command /${cmdName} processed by ${bot.name}.` },
      },
    };
  }
  await logEvent(db, {
    botId: bot.id,
    eventType: 'webhook_received',
    summary: `Discord interaction type ${payload.type || 'unknown'} received`,
    payload: { interactionType: payload.type },
  });
  return { status: 200, body: { ok: true } };
}

export async function handleTelegramWebhook(db, { botId, rawBody, secretHeader }) {
  const bot = await loadBotRow(db, botId, { includeSecrets: true });
  if (bot.platform !== 'telegram') throw new CommunityBotError('Bot is not a Telegram connector', 'platform_mismatch', 400);
  const expected = openSecret(bot.webhook_secret_encrypted);
  if (!expected || !verifyTelegramSecret({ expectedSecret: expected, providedSecret: secretHeader })) {
    throw new CommunityBotError('Invalid Telegram webhook secret token', 'invalid_signature', 401);
  }
  let update = {};
  try { update = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody || '{}')); } catch {
    throw new CommunityBotError('Invalid JSON body', 'invalid_json', 400);
  }
  const msg = update.message || update.edited_message;
  if (!msg) return { status: 200, body: { ok: true, ignored: true } };
  const from = msg.from || {};
  const handle = from.username ? `@${from.username}` : (from.first_name || 'member');
  if (Array.isArray(msg.new_chat_members) && msg.new_chat_members.length) {
    const joined = msg.new_chat_members[0];
    const jHandle = joined.username ? `@${joined.username}` : (joined.first_name || 'member');
    const result = await processIncomingEvent(db, bot, {
      eventKind: 'member_joined',
      externalUserId: String(joined.id || jHandle),
      handle: jHandle,
      channelId: String(msg.chat?.id || 'telegram'),
    }, { persist: true });
    return { status: 200, body: { ok: true, result } };
  }
  const result = await processIncomingEvent(db, bot, {
    eventKind: 'message',
    externalUserId: String(from.id || handle),
    handle,
    displayName: [from.first_name, from.last_name].filter(Boolean).join(' ') || handle,
    channelId: String(msg.chat?.id || 'telegram'),
    content: String(msg.text || msg.caption || ''),
  }, { persist: true });
  return { status: 200, body: { ok: true, result } };
}

export async function handleSlackWebhook(db, { botId, rawBody, signature, timestamp }) {
  const bot = await loadBotRow(db, botId, { includeSecrets: true });
  if (bot.platform !== 'slack') throw new CommunityBotError('Bot is not a Slack connector', 'platform_mismatch', 400);
  const signingSecret = openSecret(bot.signing_secret_encrypted) || openSecret(bot.webhook_secret_encrypted);
  if (!signingSecret || !verifySlackSignature({ signingSecret, timestamp, signature, rawBody })) {
    throw new CommunityBotError('Invalid Slack request signature', 'invalid_signature', 401);
  }
  let payload = {};
  try { payload = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody || '{}')); } catch {
    throw new CommunityBotError('Invalid JSON body', 'invalid_json', 400);
  }
  if (payload.type === 'url_verification' && payload.challenge) {
    return { status: 200, body: { challenge: payload.challenge } };
  }
  const ev = payload.event || {};
  if (ev.type === 'member_joined_channel') {
    const result = await processIncomingEvent(db, bot, {
      eventKind: 'member_joined',
      externalUserId: String(ev.user || 'slack-user'),
      handle: `@${ev.user || 'member'}`,
      channelId: String(ev.channel || 'slack'),
    }, { persist: true });
    return { status: 200, body: { ok: true, result } };
  }
  if (ev.type === 'message' && !ev.bot_id && ev.text) {
    const result = await processIncomingEvent(db, bot, {
      eventKind: 'message',
      externalUserId: String(ev.user || 'slack-user'),
      handle: `@${ev.user || 'member'}`,
      channelId: String(ev.channel || 'slack'),
      content: String(ev.text),
    }, { persist: true });
    return { status: 200, body: { ok: true, result } };
  }
  return { status: 200, body: { ok: true } };
}
