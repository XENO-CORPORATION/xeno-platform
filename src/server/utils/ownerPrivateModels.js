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
 */

import { randomUUID } from 'node:crypto';
import { XENO_API_BASE, normalizeXenoModelId } from './xenoChat.js';
import { shapeChatResponse } from './chatResponseShape.js';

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

function latestUserText(messages) {
  if (!Array.isArray(messages)) return '';
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const m = messages[i];
    if (!m || m.role !== 'user') continue;
    if (typeof m.content === 'string' && m.content.trim()) return m.content.trim();
    if (Array.isArray(m.content)) {
      const joined = m.content
        .filter((p) => p && p.type === 'text' && typeof p.text === 'string')
        .map((p) => p.text)
        .join('\n')
        .trim();
      if (joined) return joined;
    }
  }
  return '';
}

const WEB_INTENT_RE = /\b(online|web\s+search|search\s+(the\s+)?(web|internet|online)|look\s+up\s+online|browse\s+(the\s+)?(web|internet)|latest|lastest|newest|most\s+recent|just\s+(launched|released)|released\s+today|breaking\s+news|current\s+(news|price|weather|version|release)|right\s+now|today'?s)\b/i;

/**
 * Determine whether the latest user message asks for live web information, and normalize it
 * into a clean search query (returns null for offline / conversational / math prompts).
 */
export function extractWebSearchQuery(messages) {
  const raw = latestUserText(messages);
  if (!raw || raw.length > 400 || !WEB_INTENT_RE.test(raw)) return null;
  let cleaned = raw
    .replace(/^(?:please\s+)?(?:can|could|would|will)\s+you\s+/i, '')
    .replace(/^(?:please\s+)?(?:search|browse|look\s+up|find|check)\s+(?:online|the\s+web|the\s+internet|on\s+the\s+web)\s*(?:for|about|:)?\s*/i, '')
    .replace(/\blastest\b/gi, 'latest')
    .replace(/[?!.]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) cleaned = raw.replace(/\blastest\b/gi, 'latest').trim();
  return cleaned.slice(0, 260);
}

function buildOwnerPrivatePayload({ model, messages, conversationId, userId, stream, webResults }) {
  const payload = {
    model: normalizeXenoModelId(model),
    messages,
    stream: Boolean(stream),
    user: String(userId),
  };
  if (conversationId && String(conversationId).trim()) {
    payload.conversation_id = String(conversationId).trim();
  }
  if (Array.isArray(webResults) && webResults.length > 0) {
    payload.web_results = webResults;
  }
  return payload;
}

function projectWebSources(sources) {
  if (!Array.isArray(sources)) return { webResults: [], citations: [] };
  const webResults = [];
  const citations = [];
  const seen = new Set();
  for (let i = 0; i < sources.length && webResults.length < 6; i += 1) {
    const s = sources[i];
    if (!s || typeof s !== 'object') continue;
    const url = typeof s.url === 'string' ? s.url : '';
    const title = typeof s.title === 'string' ? s.title : url;
    const description = typeof s.description === 'string' ? s.description : '';
    const content = typeof s.content === 'string' ? s.content.slice(0, 6000) : '';
    webResults.push({ title, url, description, content, rank: Number(s.rank || i + 1) });
    if (url && !seen.has(url)) {
      seen.add(url);
      citations.push({ url, title: String(title || url).slice(0, 300) });
    }
  }
  return { webResults, citations };
}

export async function completeOwnerPrivateChat({
  model,
  messages,
  conversationId,
  userId,
  env = process.env,
  fetchImpl = fetch,
  webSearchService = null,
}) {
  const apiKey = ownerPrivateApiKey(env);
  if (!apiKey) {
    const err = new Error('Private preview model key is not configured.');
    err.status = 503;
    throw err;
  }
  let webResults = [];
  const searchQuery = webSearchService ? extractWebSearchQuery(messages) : null;
  if (searchQuery) {
    try {
      const resSearch = await webSearchService.searchAndFetch({
        actorId: String(userId),
        conversationId: String(conversationId || randomUUID()),
        userMessageId: null,
        turnId: randomUUID(),
        query: searchQuery,
        count: 5,
        depth: 'quick',
      });
      webResults = projectWebSources(resSearch?.sources).webResults;
    } catch {
      // Degrade gracefully to direct inference if search is temporarily unavailable.
    }
  }
  const base = (env.XENO_API_BASE_URL || XENO_API_BASE).replace(/\/+$/, '');
  const resp = await fetchImpl(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(buildOwnerPrivatePayload({ model, messages, conversationId, userId, stream: false, webResults })),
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

/**
 * Stream an owner-only private preview model directly into the normalized `/api/ai/chat/stream`
 * SSE event contract (`search_start` -> `search_result` -> `delta` -> `usage` -> `result` -> `done` -> `[DONE]`).
 */
export async function streamOwnerPrivateChat({
  res,
  model,
  messages,
  conversationId,
  userId,
  env = process.env,
  fetchImpl = fetch,
  webSearchService = null,
}) {
  const apiKey = ownerPrivateApiKey(env);
  if (!apiKey) {
    return res.status(503).json({ error: 'inference_error', message: 'Private preview model key is not configured.' });
  }
  const base = (env.XENO_API_BASE_URL || XENO_API_BASE).replace(/\/+$/, '');
  const searchQuery = webSearchService ? extractWebSearchQuery(messages) : null;

  let headersSent = false;
  const openSse = () => {
    if (headersSent) return;
    headersSent = true;
    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') res.flushHeaders();
  };
  const send = (obj) => {
    if (!res.writableEnded) res.write(`data: ${JSON.stringify(obj)}\n\n`);
  };

  let webResults = [];
  let citations = [];
  if (searchQuery) {
    openSse();
    send({ type: 'search_start', query: searchQuery, iteration: 1 });
    try {
      const resSearch = await webSearchService.searchAndFetch({
        actorId: String(userId),
        conversationId: String(conversationId || randomUUID()),
        userMessageId: null,
        turnId: randomUUID(),
        query: searchQuery,
        count: 5,
        depth: 'quick',
      });
      const projected = projectWebSources(resSearch?.sources);
      webResults = projected.webResults;
      citations = projected.citations;
      send({ type: 'search_result', query: searchQuery, count: citations.length, sources: citations });
      if (citations.length > 0) {
        send({ type: 'sources', sources: citations });
      }
    } catch (err) {
      send({
        type: 'search_error',
        query: searchQuery,
        code: String(err?.code || 'web_search_failed'),
        message: String(err?.message || 'Live web search failed.'),
      });
    }
  }

  let upstream;
  try {
    upstream = await fetchImpl(`${base}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(buildOwnerPrivatePayload({ model, messages, conversationId, userId, stream: true, webResults })),
      signal: AbortSignal.timeout(30000),
    });
  } catch (err) {
    if (headersSent) {
      send({ type: 'error', error: 'upstream_unavailable', message: err?.message || 'Private preview model unreachable.' });
      send({ type: 'done' });
      if (!res.writableEnded) { res.write('data: [DONE]\n\n'); res.end(); }
      return;
    }
    return res.status(502).json({ error: 'upstream_unavailable', message: err?.message || 'Private preview model unreachable.' });
  }

  if (!upstream.ok) {
    const txt = await upstream.text().catch(() => '');
    const status = upstream.status === 400 || upstream.status === 404 || upstream.status === 413 ? upstream.status : 502;
    if (headersSent) {
      send({ type: 'error', error: 'upstream_error', message: txt.slice(0, 300) || 'Private preview model request failed.' });
      send({ type: 'done' });
      if (!res.writableEnded) { res.write('data: [DONE]\n\n'); res.end(); }
      return;
    }
    return res.status(status).json({ error: 'upstream_error', message: txt.slice(0, 300) || 'Private preview model request failed.' });
  }

  openSse();

  let assembledText = '';
  if (upstream.body) {
    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let nl;
        while ((nl = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, nl).trim();
          buffer = buffer.slice(nl + 1);
          if (!line.startsWith('data:')) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;
          try {
            const chunk = JSON.parse(payload);
            const delta = chunk?.choices?.[0]?.delta?.content;
            if (typeof delta === 'string' && delta.length > 0) {
              assembledText += delta;
              send({ type: 'delta', text: delta });
            }
          } catch {
            // ignore non-JSON frames
          }
        }
      }
    } finally {
      try { reader.releaseLock(); } catch { /* ignore */ }
    }
  }

  const shaped = shapeChatResponse({
    data: { choices: [{ message: { content: assembledText } }] },
    outputText: assembledText,
    selectedModelId: normalizeXenoModelId(model),
    effectiveReasoningState: false,
  });

  send({ type: 'usage', input: 0, output: 0, total: 0, creditsSettled: 0, upstreamCalls: 1 });
  send({
    type: 'result',
    ...shaped,
    ...(citations.length ? { toolSources: citations } : {}),
    usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
  });
  send({ type: 'done' });
  if (!res.writableEnded) {
    res.write('data: [DONE]\n\n');
    res.end();
  }
}
