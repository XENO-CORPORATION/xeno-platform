/**
 * animaEngine.js — XENO ANIMA v3 Multi-Engine Executor ("One Agent to Rule Them All").
 *
 * Unifies four execution engines under one Mind + Signed Soul contract:
 *   1. `personal_acp`  — User's connected Personal ACP subscription via `acpRelay.dispatchSubagentTurn` (€0 credits)
 *   2. `cloud_agent`   — Dedicated XENO Compute Cloud VM via `/machine/agenthost/anima-wake.mjs`
 *   3. `xeno_api`      — Native in-process XENO API tool-calling loop with direct access to all 37 XENOsystem
 *                        MCP categories (`xenoMcp.js`) + connected Cloud Browser (`chatBrowserTools.js`)
 *   4. `auto`          — Smart waterfall: online Personal ACP → enabled Cloud Agent VM → native XENO API loop
 *
 * Security & Trust Invariants (Claude Duet / ChatGPT Dots / Hermes parity + leapfrog):
 *   - Mechanical autonomy policy (`classifyToolRisk` + `checkToolApprovalPolicy`): `ask` pauses on every mutating
 *     or external-sensitive action; `within` pauses on external-sensitive actions (`mail`, `publish`, `spend`,
 *     `delete`, `revoke`, `transfer`, `browser_submit`, `code_exec`) into `anima_approvals` surfaced on Overview.
 *   - Hybrid semantic + lexical Soul recall (`recallRelevantSoulEntries`) incorporating both the Mind's own
 *     kept Soul AND Division Collective Skills (`shared_division_id = anima.division_id`).
 *   - Live dynamic model catalog (`listAnimaAvailableModels`) combining XENO API models + owner's live ACP models.
 */
import * as acpRelay from './acpRelay.js';
import * as xenoMcp from './xenoMcp.js';
import * as chatBrowserTools from './chatBrowserTools.js';
import { chatModelFor } from './chatModel.js';
import { XENO_API_BASE, xenoModelCatalog, normalizeXenoModelId } from '../utils/xenoChat.js';
import { emitWorkspaceEvent } from './commandCenter.js';
import {
  TAINT_LEVELS,
  computeOperationId,
  appendSessionEvent,
  replayWakeState,
} from './animaJournal.js';
import {
  evaluateToolDecision,
  propagateTaint,
  wrapUntrustedToolOutput,
  classifyToolMetadata,
} from './animaSecurity.js';
import { executeToolViaHandBus } from './animaHandBus.js';

const NON_TEXT_MODEL_RE = /(meshy|veo|omni|image|sunburst|flare|banana|audio|music|tts|whisper|embed|moderation|midjourney|kling|runway|sora|flux|ideogram|recraft)/i;
const PREFERRED_TEXT_MODELS = ['gpt-6.2-astra', 'gpt-6-astra', 'grok-4.6', 'deepseek-v4.1-flash', 'claude-sonnet-4-6', 'gemini-2.5-pro'];

function isAnimaTextModel(m) {
  if (!m) return false;
  const id = String(m.id || m.model || '').trim();
  if (!id || id.startsWith('acp::')) return false;
  if (m.available === false || m.enabled === false) return false;
  if (m.execution?.endpoint && m.execution.endpoint !== '/v1/chat/completions') return false;
  if (NON_TEXT_MODEL_RE.test(id)) return false;
  return true;
}

async function resolveLiveTextCatalog(fetchImpl = fetch) {
  if (fetchImpl !== fetch) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 3000);
      const headers = { accept: 'application/json' };
      if (process.env.XENO_API_KEY) headers.authorization = `Bearer ${process.env.XENO_API_KEY}`;
      const res = await fetchImpl(`${XENO_API_BASE}/models`, { headers, signal: ctrl.signal });
      clearTimeout(t);
      if (res.ok) {
        const data = await res.json().catch(() => null);
        const list = Array.isArray(data?.data) ? data.data : (Array.isArray(data?.models) ? data.models : []);
        return list.filter(isAnimaTextModel);
      }
    } catch {}
    return [];
  }
  try {
    const list = await xenoModelCatalog();
    return (Array.isArray(list) ? list : []).filter(isAnimaTextModel);
  } catch {
    return [];
  }
}

export async function pickAnimaTextModel(db, ownerUserId, rawPref = 'auto', { fetchImpl = fetch } = {}) {
  const clean = String(rawPref || '').trim();
  if (clean && clean !== 'auto' && !clean.startsWith('acp::') && !NON_TEXT_MODEL_RE.test(clean)) {
    return normalizeXenoModelId(clean);
  }
  const saved = await chatModelFor(db, ownerUserId, 'auto').catch(() => '');
  if (saved && saved !== 'auto' && !saved.startsWith('acp::') && !NON_TEXT_MODEL_RE.test(saved)) {
    return normalizeXenoModelId(saved);
  }
  const live = await resolveLiveTextCatalog(fetchImpl);
  for (const pref of PREFERRED_TEXT_MODELS) {
    if (live.some((m) => m.id === pref)) return pref;
  }
  if (live[0]?.id) return normalizeXenoModelId(live[0].id);
  return 'gpt-6.2-astra';
}

export const EXECUTION_ENGINES = Object.freeze(['auto', 'personal_acp', 'cloud_agent', 'xeno_api']);
export const DEFAULT_MCP_CATEGORIES = Object.freeze([
  'tasks', 'canvas', 'docs', 'storage', 'inbox', 'workforce', 'agents', 'skills', 'corpus', 'research',
]);

const EXTERNAL_SENSITIVE_RE = /(?:^|_)(?:send|publish|post|delete|remove|destroy|revoke|transfer|pay|spend|charge|checkout|submit|archive|merge|deploy|exec|shell|bash|broadcast)(?:$|_)/i;
const MUTATING_RE = /(?:^|_)(?:create|update|edit|write|move|assign|claim|comment|approve|reject|set|toggle|enable|disable|schedule|enqueue|run|start|stop|cancel|invite|share|add|put|patch)(?:$|_)/i;
const READ_ONLY_RE = /(?:^|_)(?:list|get|read|search|find|whoami|status|health|overview|inspect|fetch|view|check|count|summary|stats|history|logs|diff|blame|tree)(?:$|_)/i;

const EMBEDDING_URL = process.env.XENO_EMBEDDING_URL || 'http://xeno-rt-embedding:8090/v1/embeddings';
const MAX_API_TOOL_ROUNDS = 8;
const MAX_TOOLS_IN_PROMPT = 48;

/** Classify a tool name into read / mutate / external_sensitive for mechanical autonomy enforcement. */
export function classifyToolRisk(toolName = '') {
  const name = String(toolName || '').trim().toLowerCase();
  if (!name) return { kind: 'read', riskLevel: 'low' };
  if (EXTERNAL_SENSITIVE_RE.test(name)) return { kind: 'external_sensitive', riskLevel: 'high' };
  if (READ_ONLY_RE.test(name) && !MUTATING_RE.test(name)) return { kind: 'read', riskLevel: 'low' };
  if (MUTATING_RE.test(name)) return { kind: 'mutate', riskLevel: 'medium' };
  return { kind: 'mutate', riskLevel: 'medium' };
}

/**
 * Mechanical autonomy policy check (enforced before executing any tool inside a wake).
 * Returns `{ allowed: true }` OR `{ allowed: false, requiresApproval: true, riskLevel, reason }`.
 */
export function checkToolApprovalPolicy(anima, toolName, { approvedTools = new Set() } = {}) {
  const mode = String(anima?.autonomy_mode || anima?.autonomyMode || 'within');
  const tools = anima?.allowed_tools || anima?.allowedTools || {};
  const name = String(toolName || '').trim();
  const { kind, riskLevel } = classifyToolRisk(name);

  if (approvedTools.has(name)) {
    return { allowed: true, kind, riskLevel };
  }

  // Explicit tool-category blocks from Mind configuration
  if (/^mail_/i.test(name) && tools.mail !== true) {
    return { allowed: false, requiresApproval: true, kind: 'external_sensitive', riskLevel: 'high', reason: 'Mail access is off for this Mind and requires your approval.' };
  }
  if (/(?:spend|pay|gift|contribute|billing)/i.test(name) && tools.spend !== true) {
    return { allowed: false, requiresApproval: true, kind: 'external_sensitive', riskLevel: 'high', reason: 'Spending credits requires your explicit approval.' };
  }
  if (/^browser_/i.test(name) && tools.web === false) {
    return { allowed: false, requiresApproval: true, kind: 'external_sensitive', riskLevel: 'high', reason: 'Browser & web tools are disabled for this Mind.' };
  }

  if (mode === 'ask' && kind !== 'read') {
    return { allowed: false, requiresApproval: true, kind, riskLevel, reason: 'Autonomy mode is "Ask before every action".' };
  }
  if (mode === 'within' && kind === 'external_sensitive') {
    return { allowed: false, requiresApproval: true, kind, riskLevel: 'high', reason: 'External or destructive actions require approval in "Within rules" mode.' };
  }
  return { allowed: true, kind, riskLevel };
}

// ─────────────────────────────────────────────────────────────────────────────
// Hybrid Semantic + Lexical Soul Recall (+ Division Collective Skills)
// ─────────────────────────────────────────────────────────────────────────────

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
}

export function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || a.length === 0) return 0;
  let dot = 0; let na = 0; let nb = 0;
  for (let i = 0; i < a.length; i += 1) {
    const x = Number(a[i]) || 0;
    const y = Number(b[i]) || 0;
    dot += x * y;
    na += x * x;
    nb += y * y;
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export async function embedTextBestEffort(text, { fetchImpl = fetch } = {}) {
  const input = String(text || '').trim().slice(0, 2000);
  if (!input) return null;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 2500);
    const res = await fetchImpl(EMBEDDING_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ input, model: 'default' }),
      signal: ctrl.signal,
    });
    clearTimeout(t);
    if (!res.ok) return null;
    const j = await res.json().catch(() => null);
    const vec = j?.data?.[0]?.embedding || j?.embedding || null;
    return Array.isArray(vec) && vec.length > 0 ? vec : null;
  } catch {
    return null;
  }
}

/**
 * Retrieve the most relevant Soul memories & earned skills (plus Division Collective Skills)
 * using pinned priority + hybrid lexical & cosine similarity scoring.
 */
export async function recallRelevantSoulEntries(db, anima, queryText, { limit = 24, fetchImpl = fetch } = {}) {
  const divisionId = anima?.division_id || null;
  const rows = (await db.query(
    `SELECT id, anima_id, entry_kind, title, body, tags, state, pinned, enabled, shared_division_id, embedding, recall_count, created_at
       FROM anima_soul_entries
      WHERE state = 'kept' AND enabled = true
        AND (anima_id = $1 OR ($2::uuid IS NOT NULL AND shared_division_id = $2::uuid))
      ORDER BY pinned DESC, created_at DESC
      LIMIT 120`,
    [anima.id, divisionId],
  )).rows;

  if (!rows.length) return [];

  const qTokens = new Set(tokenize(queryText));
  const hasEmbeddings = rows.some((r) => Array.isArray(r.embedding) && r.embedding.length > 0);
  const queryVec = hasEmbeddings ? await embedTextBestEffort(queryText, { fetchImpl }) : null;

  const scored = rows.map((entry) => {
    const entryTokens = tokenize(`${entry.title} ${entry.body} ${(Array.isArray(entry.tags) ? entry.tags.join(' ') : '')}`);
    let overlap = 0;
    if (qTokens.size > 0 && entryTokens.length > 0) {
      let hits = 0;
      for (const tok of entryTokens) if (qTokens.has(tok)) hits += 1;
      overlap = hits / Math.sqrt(entryTokens.length + 1);
    }
    const sem = queryVec && Array.isArray(entry.embedding) ? Math.max(0, cosineSimilarity(queryVec, entry.embedding)) : 0;
    const pinnedBoost = entry.pinned ? 4.0 : 0;
    const skillBoost = entry.entry_kind === 'skill' ? 0.35 : 0;
    const divisionTag = entry.shared_division_id && String(entry.anima_id) !== String(anima.id) ? 0.15 : 0;
    const score = pinnedBoost + (sem * 3.0) + (overlap * 1.4) + skillBoost + divisionTag;
    return { entry, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const chosen = scored.slice(0, limit).map((x) => x.entry);

  // Best-effort bump recall counters
  const chosenIds = chosen.map((e) => e.id).filter(Boolean);
  if (chosenIds.length) {
    db.query(
      `UPDATE anima_soul_entries SET recall_count = COALESCE(recall_count, 0) + 1, last_recalled_at = now()
        WHERE id = ANY($1::uuid[])`,
      [chosenIds],
    ).catch(() => {});
  }
  return chosen;
}

// ─────────────────────────────────────────────────────────────────────────────
// Execution Engine Resolution & Dynamic Model Catalog
// ─────────────────────────────────────────────────────────────────────────────

/** Pick the active Personal ACP bridge + provider for an owner, honoring `acp_provider_pref`. */
export async function resolveOwnerAcpBridge(db, ownerUserId, providerPref = null, { listBridges = acpRelay.listUserAcpBridges } = {}) {
  const bridges = await listBridges(db, ownerUserId).catch(() => []);
  const online = (bridges || []).filter((b) => b.online && Array.isArray(b.providers) && b.providers.length > 0);
  if (!online.length) return null;

  const pref = providerPref ? String(providerPref).trim().toLowerCase() : null;
  for (const b of online) {
    const match = pref
      ? b.providers.find((p) => String(p.providerId || p.id || '').toLowerCase() === pref)
      : b.providers[0];
    if (match) {
      const providerId = String(match.providerId || match.id);
      const models = Array.isArray(match.models) ? match.models : [];
      return {
        bridge: b,
        providerId,
        defaultModelId: models[0]?.id || models[0] || null,
        models,
      };
    }
  }
  const fallbackBridge = online[0];
  const fallbackProv = fallbackBridge.providers[0];
  return {
    bridge: fallbackBridge,
    providerId: String(fallbackProv.providerId || fallbackProv.id),
    defaultModelId: Array.isArray(fallbackProv.models) ? (fallbackProv.models[0]?.id || fallbackProv.models[0] || null) : null,
    models: Array.isArray(fallbackProv.models) ? fallbackProv.models : [],
  };
}

/**
 * Decide which concrete engine executes this wake: `personal_acp` | `cloud_agent` | `xeno_api`.
 * Explicit engine choices fail honestly if unavailable; `auto` picks the best live path.
 */
export async function resolveExecutionEngine(db, anima, {
  shellCheck = async () => false,
  listBridges = acpRelay.listUserAcpBridges,
} = {}) {
  const pref = String(anima.execution_engine || 'auto');
  const ownerId = String(anima.owner_user_id);

  if (pref === 'personal_acp') {
    const acp = await resolveOwnerAcpBridge(db, ownerId, anima.acp_provider_pref, { listBridges });
    if (!acp) {
      throw Object.assign(
        new Error('Personal ACP bridge is offline. Connect your local ACP bridge in Settings → Personal AI or switch this Mind to Auto / XENO API.'),
        { code: 'personal_acp_offline' },
      );
    }
    return { engine: 'personal_acp', acp };
  }

  if (pref === 'cloud_agent') {
    return { engine: 'cloud_agent', acp: null };
  }

  if (pref === 'xeno_api') {
    return { engine: 'xeno_api', acp: null };
  }

  // Auto waterfall: 1) online Personal ACP (€0 credits) → 2) Cloud Agent VM → 3) Native XENO API tool loop
  const acp = await resolveOwnerAcpBridge(db, ownerId, anima.acp_provider_pref, { listBridges });
  if (acp) return { engine: 'personal_acp', acp };

  const hasCloud = await shellCheck(db, ownerId).catch(() => false);
  if (hasCloud) return { engine: 'cloud_agent', acp: null };

  return { engine: 'xeno_api', acp: null };
}

/**
 * Live dynamic models + engines available for this user's XENO Anima Minds.
 * Combines XENO API flagship models + owner's live connected Personal ACP providers/models.
 */
export async function listAnimaAvailableModels(db, ownerUserId, { fetchImpl = fetch, listBridges = acpRelay.listUserAcpBridges } = {}) {
  const [liveTextModels, defaultTextModel, bridges] = await Promise.all([
    resolveLiveTextCatalog(fetchImpl),
    pickAnimaTextModel(db, ownerUserId, 'auto', { fetchImpl }).catch(() => 'gpt-6.2-astra'),
    listBridges(db, ownerUserId).catch(() => []),
  ]);

  const xenoModels = [
    { id: 'auto', label: `XENO Cloud Auto (${defaultTextModel})`, engine: 'auto', provider: 'xeno' },
  ];

  for (const m of liveTextModels.slice(0, 32)) {
    const id = String(m?.id || m?.model || '').trim();
    if (!id || xenoModels.some((x) => x.id === id)) continue;
    xenoModels.push({
      id,
      label: String(m?.display_name || m?.name || id),
      engine: 'xeno_api',
      provider: String(m?.owned_by || m?.provider || 'xeno'),
    });
  }

  if (xenoModels.length === 1) {
    xenoModels.push(
      { id: 'gpt-6.2-astra', label: 'GPT-6.2 Astra (XENO API)', engine: 'xeno_api', provider: 'openai' },
      { id: 'grok-4.6', label: 'Grok 4.6 (XENO API)', engine: 'xeno_api', provider: 'xai' },
      { id: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6 (XENO API)', engine: 'xeno_api', provider: 'anthropic' },
    );
  }

  const acpModels = [];
  const onlineBridges = (bridges || []).filter((b) => b.online);
  for (const b of onlineBridges) {
    for (const p of (b.providers || [])) {
      const pid = String(p.providerId || p.id || '');
      if (!pid) continue;
      const pModels = Array.isArray(p.models) && p.models.length ? p.models : [{ id: 'default', name: `${p.name || pid} (default)` }];
      for (const pm of pModels.slice(0, 12)) {
        const mid = typeof pm === 'string' ? pm : String(pm.id || 'default');
        const label = typeof pm === 'string' ? `${pid} · ${pm}` : `${p.name || pid} · ${pm.name || mid}`;
        acpModels.push({
          id: `acp::${b.id}::${pid}::${mid}`,
          rawModelId: mid === 'default' ? null : mid,
          providerId: pid,
          bridgeId: b.id,
          bridgeLabel: b.label || 'Personal ACP',
          label,
          engine: 'personal_acp',
          provider: pid,
        });
      }
    }
  }

  return {
    engines: [
      { id: 'auto', label: 'Auto (Personal ACP → Cloud VM → XENO API)', available: true },
      { id: 'personal_acp', label: `Personal ACP (${onlineBridges.length ? `${onlineBridges.length} online · 0 credits` : 'offline'})`, available: onlineBridges.length > 0 },
      { id: 'xeno_api', label: 'XENO API Native (Full XENOsystem MCP + Browser)', available: true },
      { id: 'cloud_agent', label: 'XENO Cloud Agent VM (Dedicated Sandbox)', available: true },
    ],
    xenoModels,
    acpModels,
    acpOnline: onlineBridges.length > 0,
    mcpCategories: xenoMcp.SERVICES.map((s) => ({
      category: s.category,
      title: s.title,
      description: s.description,
      toolCount: s.tools().length,
    })),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Parse Structured Anima Output (robust JSON extraction from ACP / API / VM)
// ─────────────────────────────────────────────────────────────────────────────

export function parseAnimaStructuredOutput(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return { summary: 'Completed', proposedMemories: [], proposedSkills: [], channelReply: null };

  const candidates = [];
  // 1. Direct JSON
  candidates.push(text);
  // 2. Fenced ```json ... ``` block
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) candidates.push(fenced[1].trim());
  // 3. Outer {...} object
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    candidates.push(text.slice(firstBrace, lastBrace + 1));
  }

  for (const c of candidates) {
    try {
      const obj = JSON.parse(c);
      if (obj && typeof obj === 'object' && !Array.isArray(obj) && typeof obj.summary === 'string') {
        return {
          summary: String(obj.summary).trim().slice(0, 4000) || 'Completed',
          proposedMemories: Array.isArray(obj.proposedMemories) ? obj.proposedMemories.slice(0, 5) : [],
          proposedSkills: Array.isArray(obj.proposedSkills) ? obj.proposedSkills.slice(0, 3) : [],
          channelReply: typeof obj.channelReply === 'string' && obj.channelReply.trim() ? obj.channelReply.trim().slice(0, 4000) : null,
        };
      }
    } catch { /* try next candidate */ }
  }

  return {
    summary: text.slice(0, 4000),
    proposedMemories: [],
    proposedSkills: [],
    channelReply: null,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Engine 1: Personal ACP Wake Execution (€0 Credits, Owner's Subscription)
// ─────────────────────────────────────────────────────────────────────────────

export async function executeWakeViaPersonalAcp(db, anima, wake, fullPrompt, acpTarget, {
  dispatchSubagent = acpRelay.dispatchSubagentTurn,
} = {}) {
  const modelPref = String(anima.model_pref || '');
  let modelId = acpTarget.defaultModelId || null;
  if (modelPref.startsWith('acp::')) {
    const parts = modelPref.split('::');
    if (parts[3] && parts[3] !== 'default') modelId = parts[3];
  } else if (modelPref && modelPref !== 'auto' && !modelPref.includes(' ')) {
    modelId = modelPref;
  }

  const res = await dispatchSubagent(db, {
    actorUserId: String(anima.owner_user_id),
    installationId: acpTarget.bridge.id,
    providerId: acpTarget.providerId,
    modelId,
    surface: 'agent_subagent',
    prompt: fullPrompt,
    mcpConfigHint: {
      workspaceScope: 'platform_only',
      platformSurface: 'anima',
      animaId: String(anima.id),
      animaName: anima.name,
      wakeId: String(wake.id),
      ...(anima.workspace_id ? { workspaceId: String(anima.workspace_id) } : {}),
      ...(anima.division_id ? { divisionId: String(anima.division_id) } : {}),
    },
  });

  if (!res || !res.ok) {
    throw Object.assign(
      new Error(res?.error?.message || 'Personal ACP wake execution failed'),
      { code: res?.error?.code || 'personal_acp_failed' },
    );
  }

  const rawText = res.output?.text || '';
  const structured = parseAnimaStructuredOutput(rawText);
  return {
    engineUsed: 'personal_acp',
    summary: structured.summary,
    structured,
    channelReply: structured.channelReply,
    sessionId: res.turnId ? `acp:${res.turnId}` : null,
    runRef: res.turnId ? `acp:${res.turnId}` : `acp:${acpTarget.providerId}`,
    creditsUsed: 0, // Personal ACP uses owner's own subscription (€0 XENO credits)
    approvalPending: null,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Engine 2: Native XENO API Agentic Tool Loop (37 MCP Categories + Cloud Browser)
// ─────────────────────────────────────────────────────────────────────────────

function buildOpenAiToolsForAnima(anima, browser) {
  const allowedCats = new Set(
    Array.isArray(anima.mcp_categories) && anima.mcp_categories.length
      ? anima.mcp_categories.map(String)
      : DEFAULT_MCP_CATEGORIES,
  );
  const toolsFlag = anima.allowed_tools || {};
  if (toolsFlag.mail === true) allowedCats.add('mail');

  const mcpConn = { categories: [...allowedCats] };
  const actor = { id: String(anima.owner_user_id), kind: 'human' };
  const mcpTools = xenoMcp.listTools(mcpConn, actor).slice(0, MAX_TOOLS_IN_PROMPT);

  const openAiTools = mcpTools.map((t) => ({
    type: 'function',
    function: {
      name: t.name,
      description: String(t.description || t.name).slice(0, 500),
      parameters: t.inputSchema && typeof t.inputSchema === 'object' ? t.inputSchema : { type: 'object', properties: {} },
    },
  }));

  if (browser && toolsFlag.web !== false) {
    const browserDecls = chatBrowserTools.browserToolDeclarations(browser);
    for (const bt of browserDecls.slice(0, 12)) {
      openAiTools.push(bt);
    }
  }

  return { openAiTools, mcpConn, actor };
}

export async function createAnimaApproval(db, anima, wake, { actionKind, toolName, title, detail, actionPayload = {}, riskLevel = 'medium' }) {
  const row = (await db.query(
    `INSERT INTO anima_approvals (anima_id, wake_id, owner_user_id, action_kind, tool_name, title, detail, action_payload, risk_level, state)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,'pending')
     RETURNING *`,
    [
      anima.id,
      wake?.id || null,
      anima.owner_user_id,
      String(actionKind || 'tool_call').slice(0, 80),
      String(toolName || '').slice(0, 120),
      String(title || `Approve ${toolName}`).slice(0, 300),
      String(detail || '').slice(0, 8000),
      JSON.stringify(actionPayload || {}),
      ['low', 'medium', 'high'].includes(riskLevel) ? riskLevel : 'medium',
    ],
  )).rows[0];

  emitWorkspaceEvent(anima.owner_user_id, {
    type: 'command_center_dirty',
    source: 'anima_approval',
    ref: String(row.id),
  });
  return row;
}

export async function executeWakeViaXenoApi(db, anima, wake, fullPrompt, {
  fetchImpl = fetch,
  approvedTools = new Set(),
  approvedOpIds = new Set(),
  readOnlyMode = Boolean(wake?.read_only_mode || wake?.source_kind === 'proactive_research'),
} = {}) {
  const apiKey = process.env.XENO_API_KEY;
  if (!apiKey) {
    throw Object.assign(new Error('XENO_API_KEY is not configured on this backend'), { code: 'xeno_api_unconfigured' });
  }

  // Select model via multi-model routing (`fast` for read-only proactive checks, `deep` for execution)
  const routing = anima.model_routing_json && typeof anima.model_routing_json === 'object' ? anima.model_routing_json : {};
  const tierPref = readOnlyMode ? (routing.fast || anima.model_pref) : (routing.deep || anima.model_pref);
  const model = await pickAnimaTextModel(db, anima.owner_user_id, tierPref === 'auto_fast' ? 'auto' : tierPref, { fetchImpl });

  const browser = (anima.allowed_tools?.web !== false && !readOnlyMode)
    ? await chatBrowserTools.resolveChatBrowser(db, anima.owner_user_id).catch(() => null)
    : null;

  const built = buildOpenAiToolsForAnima(anima, browser);
  const mcpConn = built.mcpConn;
  const actor = built.actor;
  // INV-4 Defense-in-Depth: strip ALL mutating tools from the model's tool schema in readOnlyMode!
  const openAiTools = readOnlyMode
    ? built.openAiTools.filter((t) => classifyToolMetadata(t?.function?.name || '').kind === 'read')
    : built.openAiTools;
  const endpoint = `${XENO_API_BASE}/chat/completions`;

  // Durable Event-Sourced Replay (Temporal + Managed Agents pattern)
  const replay = await replayWakeState(db, wake.id).catch(() => ({
    lastSeq: 0,
    nextSeq: (() => { let s = 0; return () => { s += 1; return s; }; })(),
    taintLevel: Number(wake?.taint_level || TAINT_LEVELS.OWNER_TRUSTED),
    llmByRound: new Map(),
    toolResultsByOpId: new Map(),
    toolResultsByCallId: new Map(),
    approvedTools: new Set(),
    approvedOpIds: new Set(),
    rejectedOpIds: new Set(),
    creditsUsed: 0,
  }));

  const mergedApprovedTools = new Set([...approvedTools, ...(replay.approvedTools || [])]);
  const mergedApprovedOpIds = new Set([...approvedOpIds, ...(replay.approvedOpIds || [])]);
  let taintLevel = Math.max(Number(wake?.taint_level || 0), Number(replay.taintLevel || 0));

  const safeAppend = (evt) => appendSessionEvent(db, {
    animaId: anima.id,
    workstreamId: wake?.workstream_id || null,
    wakeId: wake?.id || null,
    seq: replay.nextSeq(),
    taintLevel,
    ...evt,
  }).catch(() => null);

  if (replay.lastSeq === 0 && wake?.id) {
    await safeAppend({
      eventType: 'wake_started',
      payload: { prompt: String(wake.prompt || '').slice(0, 1000), readOnlyMode, model },
    });
  }

  const messages = [
    {
      role: 'system',
      content: `${fullPrompt}\n\nIMPORTANT: When you finish all tool calls, reply with a JSON object matching: {"summary":"...","proposedMemories":[],"proposedSkills":[],"channelReply":null}.`,
    },
    { role: 'user', content: String(wake.prompt || 'Execute wake task.').trim() },
  ];

  let totalTokens = 0;
  let lastContent = '';
  let llmCallsExecuted = 0;
  let llmCallsReplayed = 0;

  for (let round = 0; round < MAX_API_TOOL_ROUNDS; round += 1) {
    let msg;
    const cachedLlm = replay.llmByRound?.get(round);
    if (cachedLlm && cachedLlm.message) {
      // Replayed from durable Event History — ZERO duplicate LLM inference!
      msg = cachedLlm.message;
      llmCallsReplayed += 1;
    } else {
      const res = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${apiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages,
          ...(openAiTools.length ? { tools: openAiTools, tool_choice: 'auto' } : {}),
          max_tokens: 2048,
        }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw Object.assign(new Error(`XENO API returned ${res.status}: ${errText.slice(0, 260)}`), { code: 'xeno_api_error' });
      }

      const data = await res.json();
      llmCallsExecuted += 1;
      const roundTokens = Number(data?.usage?.total_tokens || 0);
      totalTokens += roundTokens;
      msg = data?.choices?.[0]?.message || {};
      await safeAppend({
        eventType: 'llm_response',
        operationId: computeOperationId(wake?.id || 'ephemeral', round, 'llm_response', model),
        payload: { round, model, message: msg },
        tokensIn: Number(data?.usage?.prompt_tokens || 0),
        tokensOut: Number(data?.usage?.completion_tokens || 0),
        creditsDelta: Number((roundTokens / 50_000).toFixed(6)),
      });
    }

    if (typeof msg.content === 'string' && msg.content.trim()) {
      lastContent = msg.content.trim();
    }

    const toolCalls = Array.isArray(msg.tool_calls) ? msg.tool_calls : [];
    if (!toolCalls.length) {
      break;
    }

    messages.push({
      role: 'assistant',
      content: msg.content || null,
      tool_calls: toolCalls,
    });

    for (const tc of toolCalls) {
      const tName = String(tc?.function?.name || '');
      let tArgs = {};
      try { tArgs = tc?.function?.arguments ? JSON.parse(tc.function.arguments) : {}; } catch { tArgs = {}; }
      const toolOpId = computeOperationId(wake?.id || 'ephemeral', round, 'tool_call', { id: tc.id || tName, name: tName, args: tArgs });

      // Replay already-completed tool result from durable journal without re-executing!
      const cachedTool = replay.toolResultsByOpId?.get(toolOpId) || (tc.id ? replay.toolResultsByCallId?.get(String(tc.id)) : null);
      if (cachedTool) {
        messages.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: String(cachedTool.outputText || JSON.stringify(cachedTool.output || { ok: true })),
        });
        continue;
      }

      // Layer IV: Full mechanical + IFC Taint + Read-Only + Symbolic Verifier gate
      const decision = evaluateToolDecision(anima, tName, tArgs, {
        taintLevel,
        readOnlyMode,
        approvedTools: mergedApprovedTools,
        approvedOpIds: mergedApprovedOpIds,
        operationId: toolOpId,
      });

      if (decision.hardBlocked) {
        await safeAppend({
          eventType: 'verifier_decision',
          payload: { toolName: tName, allowed: false, hardBlocked: true, reason: decision.reason },
        });
        messages.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: JSON.stringify({ blocked: true, hardBlocked: true, error: decision.reason }),
        });
        continue;
      }

      if (!decision.allowed && decision.requiresApproval) {
        const approval = await createAnimaApproval(db, anima, wake, {
          actionKind: decision.kind,
          toolName: tName,
          title: `${anima.name} wants to run ${tName}`,
          detail: `${decision.reason} [Taint: T${taintLevel}] Arguments: ${JSON.stringify(tArgs).slice(0, 600)}`,
          actionPayload: {
            toolName: tName,
            args: tArgs,
            wakePrompt: wake.prompt,
            operationId: toolOpId,
            taintLevel,
            checkpointRound: round,
          },
          riskLevel: decision.riskLevel,
        });

        await safeAppend({
          eventType: 'approval_paused',
          operationId: `pause_${toolOpId}`,
          payload: { approvalId: String(approval.id), toolName: tName, operationId: toolOpId, reason: decision.reason },
        });

        return {
          engineUsed: 'xeno_api',
          awaitingApproval: true,
          approvalId: String(approval.id),
          taintLevel,
          llmCallsExecuted,
          llmCallsReplayed,
          summary: `Paused waiting for your approval to run ${tName}. Approve or reject in Overview → Needs you.`,
          structured: { summary: `Waiting for approval: ${tName}`, proposedMemories: [], proposedSkills: [], channelReply: null },
          channelReply: null,
          sessionId: null,
          runRef: `api:${wake.id}`,
          creditsUsed: Number(Math.max(0.05, totalTokens / 50_000).toFixed(4)),
        };
      }

      let toolOutputText = '';
      let handId = 'xeno_api_mcp';
      try {
        const execRes = await executeToolViaHandBus(db, {
          anima,
          wake,
          actor,
          mcpConn,
          browser,
          toolName: tName,
          args: tArgs,
        });
        handId = execRes.handId;
        const nextTaint = propagateTaint(taintLevel, execRes.outputTaint);
        if (nextTaint > taintLevel) {
          taintLevel = nextTaint;
          await safeAppend({
            eventType: 'taint_elevated',
            taintLevel,
            payload: { toolName: tName, handId, newTaint: taintLevel },
          });
        }
        const rawJson = JSON.stringify(execRes.output ?? { ok: true }).slice(0, 6000);
        toolOutputText = wrapUntrustedToolOutput(tName, rawJson, execRes.outputTaint);
      } catch (err) {
        toolOutputText = JSON.stringify({ isError: true, error: String(err?.message || 'Tool execution failed').slice(0, 400) });
      }

      await safeAppend({
        eventType: 'tool_result',
        operationId: toolOpId,
        taintLevel,
        payload: { toolCallId: tc.id || null, toolName: tName, handId, outputText: toolOutputText.slice(0, 6000) },
      });

      messages.push({
        role: 'tool',
        tool_call_id: tc.id,
        content: toolOutputText,
      });
    }
  }

  const structured = parseAnimaStructuredOutput(lastContent);
  await safeAppend({
    eventType: 'wake_completed',
    payload: { summary: structured.summary, taintLevel, llmCallsExecuted, llmCallsReplayed },
  });

  return {
    engineUsed: 'xeno_api',
    awaitingApproval: false,
    taintLevel,
    llmCallsExecuted,
    llmCallsReplayed,
    summary: structured.summary,
    structured,
    channelReply: structured.channelReply,
    sessionId: null,
    runRef: `api:${wake.id}`,
    creditsUsed: Number(Math.max(0.05, totalTokens / 50_000).toFixed(4)),
  };
}
