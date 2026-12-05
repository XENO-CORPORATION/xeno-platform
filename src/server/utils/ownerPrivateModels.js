/**
 * Owner-only private preview models for chat surfaces.
 *
 * Fail-closed design:
 * - XENO_OWNER_PRIVATE_USER_IDS    comma-separated canonical UUID allowlist. Empty/invalid => nobody.
 * - XENO_OWNER_PRIVATE_MODELS_JSON JSON array of `{ id, name, company?, description? }`.
 * - XENO_OWNER_PRIVATE_API_KEY     dedicated owner-only gateway API key (never shared across users).
 *
 * Visibility is strictly per-request after the shared gateway model cache is cloned, so
 * a private preview model is never placed in `modelsCache` and never exposed to non-owners.
 * Streaming turns flow straight through the platform's native tool loop (`streamToolLoop` /
 * `chatTurnLoop`) using the owner-private gateway key and zero credit metering.
 */

import { XENO_API_BASE, normalizeXenoModelId } from './xenoChat.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function ownerPrivateUserIds(env = process.env) {
  const out = new Set();
  for (const part of String(env.XENO_OWNER_PRIVATE_USER_IDS || '').split(',')) {
    const id = part.trim().toLowerCase();
    if (UUID.test(id)) out.add(id);
  }
  return out;
}

export function isOwnerPrivateUser(userId, env = process.env) {
  if (!userId) return false;
  const norm = String(userId).trim().toLowerCase();
  if (!UUID.test(norm)) return false;
  return ownerPrivateUserIds(env).has(norm);
}

export function parseOwnerPrivateModels(env = process.env) {
  const raw = String(env.XENO_OWNER_PRIVATE_MODELS_JSON || '').trim();
  if (!raw) return [];
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const out = [];
  const seen = new Set();
  for (const item of parsed) {
    if (!item || typeof item !== 'object') continue;
    const id = String(item.id || '').trim();
    if (!id || seen.has(id.toLowerCase())) continue;
    seen.add(id.toLowerCase());
    out.push({
      id,
      name: String(item.name || id).trim(),
      company: String(item.company || 'XENO').trim() || 'XENO',
      description: String(item.description || 'Private preview model').trim(),
      created: Number.isFinite(Number(item.created)) ? Number(item.created) : Math.floor(Date.now() / 1000),
    });
  }
  return out;
}

export function ownerPrivateApiKey(env = process.env) {
  return String(env.XENO_OWNER_PRIVATE_API_KEY || '').trim();
}

export function ownerPrivateConfigured(env = process.env) {
  return (
    ownerPrivateUserIds(env).size > 0
    && parseOwnerPrivateModels(env).length > 0
    && Boolean(ownerPrivateApiKey(env))
  );
}

export function findOwnerPrivateModel(modelId, env = process.env) {
  if (typeof modelId !== 'string' || !modelId.trim()) return null;
  const bare = normalizeXenoModelId(modelId).trim().toLowerCase();
  return parseOwnerPrivateModels(env).find((m) => m.id.toLowerCase() === bare) || null;
}

/**
 * Append private preview models to a grouped `/api/models` response for allowlisted owners ONLY.
 * Never mutates the input object (safe to run over the shared `modelsCache`).
 */
export function appendOwnerPrivateModelsGrouped(groupedResponse, userId, env = process.env) {
  if (!groupedResponse || typeof groupedResponse !== 'object') return groupedResponse;
  if (!ownerPrivateConfigured(env) || !isOwnerPrivateUser(userId, env)) return groupedResponse;

  const extras = parseOwnerPrivateModels(env);
  const existingCompanies = groupedResponse.companies && typeof groupedResponse.companies === 'object'
    ? groupedResponse.companies
    : {};
  const companies = {};
  for (const [k, list] of Object.entries(existingCompanies)) {
    companies[k] = Array.isArray(list) ? list.slice() : [];
  }

  for (const m of extras) {
    const bucket = companies[m.company] || (companies[m.company] = []);
    if (bucket.some((x) => String(x?.id || '').toLowerCase() === m.id.toLowerCase())) continue;
    bucket.unshift({
      id: m.id,
      name: m.name,
      maxTokens: 128000,
      created: m.created,
      description: m.description,
      inputModalities: ['text'],
      outputModalities: ['text'],
      supportsReasoning: 'disabled',
      supportsVision: false,
      supportsFileUpload: false,
      paths: ['premium'],
      defaultPath: 'premium',
      route: { path: 'premium' },
      available: true,
      availability: 'available',
      availabilityCheckedAt: new Date().toISOString(),
    });
  }

  return {
    ...groupedResponse,
    totalCompanies: Object.keys(companies).length,
    companies,
  };
}

/**
 * Append private preview models to a flat `/api/ai/models` list for allowlisted owners ONLY.
 * Never mutates the input array.
 */
export function appendOwnerPrivateModelsFlat(flatList, userId, env = process.env) {
  if (!Array.isArray(flatList)) return flatList;
  if (!ownerPrivateConfigured(env) || !isOwnerPrivateUser(userId, env)) return flatList;

  const extras = parseOwnerPrivateModels(env);
  const out = flatList.slice();
  for (const m of extras) {
    if (out.some((x) => String(x?.id || '').toLowerCase() === m.id.toLowerCase())) continue;
    out.unshift({
      id: m.id,
      name: m.name,
      provider: m.company,
      description: m.description,
      paths: ['premium'],
      defaultPath: 'premium',
      route: { path: 'premium' },
    });
  }
  return out;
}

export async function completeOwnerPrivateChat({
  model,
  messages,
  conversationId,
  userId,
  tools,
  toolChoice,
  env = process.env,
  fetchImpl = fetch,
}) {
  const apiKey = ownerPrivateApiKey(env);
  if (!apiKey) {
    const err = new Error('Private preview model key is not configured.');
    err.status = 503;
    throw err;
  }
  const base = (env.XENO_API_BASE_URL || XENO_API_BASE).replace(/\/+$/, '');
  const payload = {
    model: normalizeXenoModelId(model),
    messages,
    stream: false,
    user: String(userId),
  };
  if (conversationId && String(conversationId).trim()) {
    payload.conversation_id = String(conversationId).trim();
  }
  if (Array.isArray(tools) && tools.length > 0) {
    payload.tools = tools;
    payload.tool_choice = toolChoice || 'auto';
  }
  const resp = await fetchImpl(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(30000),
  });
  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    const err = new Error(`XENO API error: ${resp.status} - ${txt}`);
    err.status = resp.status;
    throw err;
  }
  return resp.json();
}
