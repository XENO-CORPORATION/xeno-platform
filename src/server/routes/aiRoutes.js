import express from 'express';
import { reasoningHintFor } from '../utils/reasoningEffortFamilies.js';
import { acceptsBundles, serializeLocalModelCatalogModel } from '../utils/localModelCatalog.js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { randomUUID } from 'crypto';
import path from 'path';
import { generateSignedUrl } from '../middleware/cdnOptimization.js';
import { resolveRoute, normalizePath, catalogPaths } from '../utils/modelPaths.js';
import { chatModelFor } from '../services/chatModel.js';
import { meterPremiumChat, meterPremiumChatStream, meterMediaGeneration } from '../utils/inferenceMeter.js';
import { streamCallSettlement } from '../utils/streamCallSettlement.js';
import { estimateChatCostMicro, estimateMessageTokens, getCreditCost } from '../utils/creditCosts.js';
import { getBalanceV2, MICRO_PER_CREDIT } from '../utils/creditLedgerV2.js';
import { xenoChatCompletion, xenoChatCompletionStream, xenoApiConfigured, classifyUpstreamError, isContentDeclined, xenoModelCatalog, prettyModelName, PROVIDER_LABELS, xenoImageGeneration } from '../utils/xenoChat.js';
import { appendOwnerPrivateModelsFlat, findOwnerPrivateModel, isOwnerPrivateUser, ownerPrivateApiKey, completeOwnerPrivateChat } from '../utils/ownerPrivateModels.js';
import { enforceInHouseDailyLimit, limitExceededBody } from '../middleware/inHouseDailyLimit.js';
import requireEntitlement from '../middleware/requireEntitlement.js';
import { byokEnabled, resolveInferenceRoute, annotateCatalogueRoutes } from '../services/providerCredentials.js';
import { vendorLabelForCredential } from '../utils/modelCatalogueMerge.js';
import { mintGrant } from '../services/inferenceGrants.js';
import { requestSurface } from '../utils/requestSurface.js';
import { recordInferenceUsage } from '../utils/recordInferenceUsage.js';
import { callerInputTokens } from '../utils/billableInput.js';
import { upstreamFetch } from '../services/upstream.js';
import { addUsage, TOOL_BUDGETS, WEB_SEARCH_TOOL } from '../utils/chatToolLoop.js';
import { chatTurnLoop } from '../utils/chatAgentLoop.js';
import { RUN_CODE_TOOL } from '../utils/chatCodeTool.js';
import { ASK_USER_TOOL } from '../utils/chatAskUserTool.js';
import { runInSandbox, codeExecutionAvailable, runCodeMetered } from '../services/sandboxSession.js';
import { assetIdsOf } from '../services/chatSandboxAttachments.js';
import {
  GENERATE_IMAGE_TOOL, latestConversationImage,
} from '../utils/chatImageTool.js';
import { registerManagedLibraryFile } from '../services/libraryAssets.js';
import { ToolCallAccumulator } from '../utils/streamingToolCalls.js';
import { chatWebContextService, webSearchAvailable } from '../services/chatWebContext.js';
import { toProviderMessages, looksLikePartsShape } from '../utils/chatMessageParts.js';
import { attachReferencedImage } from '../utils/imageReferral.js';
import { shapeChatResponse } from '../utils/chatResponseShape.js';
import { searchInfoFromAnnotations } from '../utils/searchInfo.js';
import { openProjectContextTurn, closeProjectContextTurn } from '../utils/projectContextTurn.js';
import { assembleProjectContext } from '../services/chatProjectContext.js';
import { buildUntrustedProjectDataMessage } from '../services/chatProjectPrompt.js';
import { PROJECT_READ_TOOL, readProjectKnowledge } from '../services/chatProjectKnowledge.js';
import { resolveChatBrowser, browserToolDeclarations, tabGroupFor, runBrowserTool, BROWSER_STEP_BUDGET } from '../services/chatBrowserTools.js';
import { resolveUserAcpTargets, acpSubagentToolDeclaration, runAcpSubagentTool, ACP_SUBAGENT_STEP_BUDGET } from '../services/chatAcpTools.js';
import { proposeGeneration } from '../services/mediaGenerations.js';
import { generationCatalog } from '../services/mediaGenerationCatalog.js';

/** SSE keepalive interval — well inside Cloudflare's 100 s origin timeout and any proxy idle timeout. */
const SSE_KEEPALIVE_MS = 15_000;


const router = express.Router();

/**
 * Normalize one upstream call's usage into what the meter settles from.
 *
 * 🔴 `hasOutputUsage: false` is load-bearing and must NOT become a chars/4 estimate: when
 * the provider reported no usage the meter charges the RESERVED worst case, which is the
 * existing rule in `meterPremiumChat`. A character estimate looks more precise and
 * systematically under-bills, because output tokens are rarely 4 chars each.
 */
const usageFrom = (usage, estInputTokens, outputChars) => {
  const hasOutputUsage = usage != null
    && (usage.completion_tokens != null || usage.total_tokens != null);
  return {
    inputTokens: usage?.prompt_tokens ?? estInputTokens,
    outputTokens: usage?.completion_tokens
      ?? (usage?.total_tokens != null
        ? Math.max(0, usage.total_tokens - (usage.prompt_tokens || 0))
        : Math.ceil(outputChars / 4)),
    hasOutputUsage,
  };
};

/**
 * The citation projection sent to the client.
 *
 * Deliberately narrow: title and url only. The fetched page CONTENT stays server-side —
 * it is already in the model's context, and shipping it again would multiply the payload
 * of a 10-search turn for nothing the UI renders.
 */
const projectSources = (sources) => {
  const seen = new Set();
  const out = [];
  for (const s of sources) {
    const url = typeof s?.url === 'string' ? s.url : '';
    if (!url || seen.has(url)) continue; // one entry per URL across the whole turn
    seen.add(url);
    out.push({ url, title: String(s.title || url).slice(0, 300) });
  }
  return out;
};
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
/*
 * Where chat-generated images are written: the server's own `uploads` directory, the one `/api/chat/generate`
 * writes to (`path.join(__dirname, 'uploads')` in index.js) — `/app/uploads` in the container. Resolved from
 * this file, not the working directory, so both routes land in the same folder whatever the process's cwd.
 */
const CHAT_IMAGE_UPLOADS_DIR = path.resolve(__dirname, '../uploads');
const LOCAL_MODEL_CATALOG_PATH = path.resolve(__dirname, '../data/localModelCatalog.json');

// ── All inference routes through the XENO API (api.xenostudio.ai) ─────────────
// The platform holds ZERO provider keys and contains NO provider logic. Chat is
// proxied to the private API (xeno-api-proxy), the single key-holder, via its
// OpenAI-compatible POST /v1/chat/completions (XENO_API_KEY, server-to-server).
// Premium is metered LOCALLY as an interim measure until the XENO API's
// platform-credit integration is live. BYOK is owned by the XENO API, not here.
async function callXenoApi(model, messages, temperature, max_tokens, extra = {}, headers = {}) {
  const data = await xenoChatCompletion({ model, messages, temperature, max_tokens, extra, headers });
  const message = data.choices?.[0]?.message || {};
  return {
    success: true,
    content: message.content || '',
    // Preserve tool calls + the raw OpenAI choices so agent clients (the
    // browser extension) can drive a tool-use loop through the metered proxy.
    tool_calls: Array.isArray(message.tool_calls) ? message.tool_calls : undefined,
    choices: data.choices,
    model: data.model || model,
    provider: 'xeno',
    usage: data.usage,
  };
}

function readLocalModelCatalog() {
  const raw = readFileSync(LOCAL_MODEL_CATALOG_PATH, 'utf-8');
  return JSON.parse(raw);
}


/** In-house path: proxy to a self-hosted xeno-rt OpenAI-compatible server. */
async function callInhouse(baseUrl, model, messages, temperature, max_tokens, extra = {}) {
  const url = `${String(baseUrl).replace(/\/$/, '')}/v1/chat/completions`;
  // 🔴 Through upstreamFetch, not bare fetch. Node's fetch has NO default
  // timeout, so an inference server that accepts the connection and then stops
  // talking held this request forever — and every held request occupies a
  // worker, so one sick provider quietly starved every other one. The bulkhead
  // is the part that actually prevents that; the breaker just stops us queueing
  // behind a target already known to be down.
  //
  // NOT idempotent: a completion may be metered and billed, so a retry could
  // charge twice. Timeouts are generous because inference legitimately is slow.
  const response = await upstreamFetch(url, {
    target: 'xeno-rt',
    timeoutMs: Number(process.env.XENO_RT_TIMEOUT_MS || 120000),
    idempotent: false,
    maxConcurrent: Number(process.env.XENO_RT_MAX_CONCURRENT || 8),
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(process.env.XENO_RT_API_KEY ? { Authorization: `Bearer ${process.env.XENO_RT_API_KEY}` } : {}),
    },
    body: JSON.stringify({ model, messages, temperature, max_tokens, ...extra }),
  });
  if (!response.ok) {
    throw new Error(`xeno-rt error: ${response.status} - ${await response.text()}`);
  }
  const data = await response.json();
  const message = data.choices?.[0]?.message || {};
  return {
    success: true,
    content: message.content || '',
    tool_calls: Array.isArray(message.tool_calls) ? message.tool_calls : undefined,
    choices: data.choices,
    model,
    provider: 'xeno-rt',
    usage: data.usage,
  };
}

/**
 * POST /api/ai/chat — three-path metered chat.
 *   path='premium' (default): XENO server keys → METERED on credits (hold→settle)
 *   path='byok'   : the user's own key        → never metered
 *   path='inhouse': xeno-rt open/local        → never metered
 * Auth is enforced at the mount (index.js: databaseMiddleware, authMiddleware).
 */
/* A capped reply says so in headers, so the Interface can tell the person and the model why the reply stopped
   short of what was asked (XENO ADMISSION - LEASE DECISION.md §3.4). Set only when capped, before any body. */
function setAdmissionHeaders(res, admitted) {
  res.setHeader('X-Xeno-Max-Output-Granted', String(admitted.grantedOutputTokens));
  res.setHeader('X-Xeno-Max-Output-Requested', String(admitted.requestedOutputTokens));
}

/* canUse: the watch/use boundary. Mounted per-route, NOT on the router, because
   /models and /local-model-catalog below are browsing endpoints — gating the
   whole router would wall off the catalog an unpaid account is meant to be able
   to read, which is the half of the product decision that says "let them look".
   /chat/estimate is deliberately open too: telling somebody what a request WOULD
   cost is how they decide to buy, and it spends nothing to answer. */
router.post('/chat', requireEntitlement('canUse'), async (req, res) => {
  // No default temperature, for the same reason as /chat/stream below: Claude Opus 5 refuses ANY value
  // (400 unsupported_sampling_parameter). An undefined value is omitted from the upstream body.
  const { model: namedModel, messages, temperature, max_tokens = 4096, path: reqPath, requestId, tools, tool_choice } = req.body;

  if (!namedModel || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'Model and messages are required' });
  }

  // Optional OpenAI tool-use passthrough (additive; older clients omit it).
  // Forwarded verbatim to the upstream OpenAI-compatible API so agent clients
  // get tool_calls back through the metered proxy.
  const toolExtra = Array.isArray(tools) && tools.length
    ? { tools, tool_choice: tool_choice || 'auto' }
    : {};
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'Authentication required' });
  // 'auto' is what a XENO tool sends when it names no model (src/toolHost/webHost.ts). It is not a gateway id.
  const model = await chatModelFor(req.db, userId, namedModel);

  if (findOwnerPrivateModel(model)) {
    if (!isOwnerPrivateUser(userId)) {
      return res.status(404).json({ error: 'model_not_found', message: 'The requested model does not exist or you do not have access to it.' });
    }
    try {
      const privMessages = looksLikePartsShape(messages) ? toProviderMessages(messages) : messages;
      const data = await completeOwnerPrivateChat({
        model,
        messages: privMessages,
        conversationId: req.body?.conversationId,
        userId,
        tools: Array.isArray(tools) && tools.length ? tools : undefined,
        toolChoice: tool_choice,
      });
      const message = data?.choices?.[0]?.message || {};
      return res.json({
        success: true,
        content: message.content || '',
        choices: data?.choices,
        model: data?.model || model,
        provider: 'xeno',
        usage: data?.usage || { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
      });
    } catch (error) {
      return res.status(error?.status || 502).json({ error: 'upstream_error', message: error?.message || 'Private preview model failed.' });
    }
  }

  const requestedPath = reqPath != null && String(reqPath).trim() !== '' ? normalizePath(reqPath) : null;
  const surface = requestSurface(req);
  const route = resolveRoute(model);

  // Flag off + an explicit byok request keeps today's exact 400. Stored
  // routes are ignored until BYOK_ENABLED=true — fail closed, not silent serve.
  if (requestedPath === 'byok' && !byokEnabled()) {
    return res.status(400).json({
      error: 'byok_unavailable',
      message: 'Bring-your-own-key is managed on your XENO account and is coming soon. Use a premium model for now.',
    });
  }

  let decision;
  if (!byokEnabled()) {
    // Stored routes are ignored while the flag is off. Today's chat path.
    decision = { path: requestedPath || 'premium', mode: 'managed', reason: 'flag-off', credential: null };
  } else {
    try {
      decision = await resolveInferenceRoute(req.db, userId, { surface, requestedPath, model });
    } catch (error) {
      const code = error && error.code;
      if (code === 'byok_disabled') {
        return res.status(400).json({
          error: 'byok_unavailable',
          message: 'Bring-your-own-key is managed on your XENO account and is coming soon. Use a premium model for now.',
        });
      }
      if (code && (String(code).startsWith('byok_') || code === 'inhouse_unavailable')) {
        return res.status(error.http || 409).json({ error: code, message: error.message });
      }
      return res.status(500).json({ error: 'AI generation failed', model });
    }
  }

  const inferencePath = decision.path;

  try {
    // ── BYOK — mint a grant, egress through the gateway, never meter (D4/D5).
    if (inferencePath === 'byok') {
      if (decision.mode === 'local') {
        return res.status(409).json({
          error: 'byok_local_egress',
          message: 'This product is set to call the provider itself. The key never reaches XENO.',
        });
      }
      if (!decision.credential || !decision.credential.id) {
        return res.status(409).json({ error: 'byok_credential_missing', message: 'no key is configured for this product' });
      }
      if (!xenoApiConfigured()) {
        return res.status(503).json({ error: 'Premium inference unavailable', message: 'The inference service is not configured.' });
      }
      const minted = await mintGrant(req.db, userId, {
        surface,
        model,
        credentialId: decision.credential.id,
      });
      const response = await callXenoApi(model, messages, temperature, max_tokens, toolExtra, {
        'X-Xeno-Byok-Grant': minted.grant,
        'X-Xeno-Surface': surface,
      });
      // cost_micro is 0 by construction — recordInferenceUsage refuses any other value.
      await recordInferenceUsage(req.db, userId, {
        surface,
        model,
        provider: decision.credential.provider || 'byok',
        requestId: requestId || req.headers['x-request-id'] || randomUUID(),
        inputTokens: response.usage?.prompt_tokens ?? 0,
        outputTokens: response.usage?.completion_tokens ?? 0,
        endpoint: '/api/ai/chat',
      }).catch(() => {});
      return res.json({ ...response, path: 'byok', metered: false, cost_micro: 0 });
    }

    // ── IN-HOUSE (xeno-rt) ──────────────────────────────────────────────────
    if (inferencePath === 'inhouse') {
      const baseUrl = process.env.XENO_RT_BASE_URL;
      if (!baseUrl) {
        return res.status(400).json({
          error: 'inhouse_unavailable',
          message: 'In-house models run locally via XENO Hub today. Server-side xeno-rt is not yet available — use a premium model or your own key.',
        });
      }
      // Enforce the plan's in-house daily cap (free = 50/day; pro/team = unlimited).
      // Checked AFTER the availability guard so a 400-ing request never burns quota;
      // fails OPEN (loudly) if the counter infrastructure errors.
      const capVerdict = await enforceInHouseDailyLimit(req.db, userId);
      if (!capVerdict.allowed) return res.status(429).json(limitExceededBody(capVerdict));
      const response = await callInhouse(baseUrl, route.premium.providerModel, messages, temperature, max_tokens, toolExtra);
      return res.json({ ...response, path: 'inhouse', metered: false });
    }

    // ── PREMIUM (metered, routed through the private API) ────────────────────
    if (!xenoApiConfigured()) {
      return res.status(503).json({ error: 'Premium inference unavailable', message: 'The inference service is not configured.' });
    }
    // Idempotency seed: a client-supplied requestId makes a retry a no-op; otherwise
    // a fresh UUID so two distinct concurrent requests never collide (Date.now() would).
    const reqIdSeed = requestId || req.headers['x-request-id'] || randomUUID();
    const estInputTokens = estimateMessageTokens(messages);

    const metered = await meterPremiumChat(req.db, userId, {
      model, provider: 'xeno', requestId: reqIdSeed,
      estInputTokens, maxTokens: max_tokens, surface,
      callerInputTokens: callerInputTokens(messages),
      // The provider is told the ceiling the account can fund, never the requested one (admission lease).
      run: ({ maxOutputTokens }) => callXenoApi(model, messages, temperature, maxOutputTokens, toolExtra, {
        'X-Xeno-Surface': surface,
      }),
    });
    if (metered.capped) setAdmissionHeaders(res, metered);

    return res.json({
      ...metered.result,
      path: 'premium',
      metered: true,
      credits_charged: metered.creditsCharged,
      cost_micro: metered.costMicro,
    });
  } catch (error) {
    if (error.code === 'QUOTA_EXCEEDED') return res.status(402).json({ error: 'QUOTA_EXCEEDED', message: error.message, resetsAt: error.resetsAt });
    if (error.code === 'EMAIL_UNVERIFIED') return res.status(403).json({ error: 'email_unverified', message: error.message });
    if (error.http === 402) {
      const bal = await getBalanceV2(req.db, userId).catch(() => null);
      return res.status(402).json({
        error: 'Insufficient credits',
        message: 'Top up credits to use premium models, or switch to your own key (BYOK) or an in-house model.',
        balance: bal ? bal.availableMicro / MICRO_PER_CREDIT : undefined,
      });
    }
    if (error.http === 403) return res.status(403).json({ error: 'Account frozen' });
    if (error.http === 503) return res.status(503).json({ error: 'Premium inference unavailable', message: 'The inference service is not configured.' });
    console.error(`[AI Chat] Error (path=${inferencePath}, model=${model}):`, error.message);
    // The caller's own mistake (unknown model, bad request) keeps its status and the
    // provider's sentence; only a genuinely unexplained failure is a 500.
    const upstream = classifyUpstreamError(error);
    if (upstream) return res.status(upstream.status).json({ ...upstream.body, model });
    return res.status(500).json({ error: 'AI generation failed', model });
  }
});

/**
 * POST /api/ai/chat/stream — token-streaming premium chat, WITH TOOLS (SSE).
 *
 * Same auth + db middleware + rate limit + premium metering as POST /api/ai/chat,
 * but relays upstream OpenAI SSE chunks to the client as normalized events:
 *   {"type":"delta","text":...}                       ← choices[].delta.content
 *   {"type":"reasoning","text":...}                    ← delta.reasoning / reasoning_content
 *   {"type":"usage","input","output","total","creditsSettled"}  ← summed over all calls
 *   {"type":"done"}  then the OpenAI-compatible  data: [DONE]  sentinel
 *   {"type":"error","error":<code>,"message":...}      ← inference_error mid-stream
 *
 * ── Tool events (only on a surface with a search budget) ───────────────────────────────
 *   {"type":"search_start","query","iteration"}        ← the query, BEFORE the wait
 *   {"type":"search_result","query","count","sources"} ← what came back
 *   {"type":"search_error","query","code","message"}   ← reported, never fatal
 *   {"type":"sources","sources":[{url,title}]}         ← deduped citations for the turn
 *   {"type":"tool_use","searches","iterations","cappedOut"}
 *
 * This mirrors what Anthropic, OpenAI and Gemini all do (verified 2026-09-14): the search
 * runs inside ONE streamed response, and its phases are typed events in the same stream as
 * the text. The shared invariant is that a search is a phase transition the user can SEE —
 * query before results, results before prose — not a silent pause the client must guess at.
 *
 * 🔴 METERING A MULTI-CALL TURN. A tool turn makes up to `maxSearches + 1` upstream calls
 * and each is separately billable, so there is ONE HOLD PER CALL, keyed by the same
 * deterministic `${seed}:${n}` the loop derives its requestId from (holds are idempotent on
 * that id, so a retried turn re-uses them instead of charging twice). A single hold cannot
 * pay for eleven calls: `settle` clamps to its own hold, so the excess would be absorbed
 * silently — an under-bill with nothing to show it. Every hold resolves on every exit path.
 *
 * An own-key (managed BYOK) turn streams the same way and is never metered; in-house answers
 * 400 inhouse_unavailable, as POST /api/ai/chat does, until there is a server-side xeno-rt.
 *
 * ✅ WIRED 2026-09-14. `ChatWithLLM.tsx` routes every chat turn here; `task: 'image'` and
 * `refine_image_prompt` stay on `/api/chat/generate` because they are not chat turns — the
 * image task writes a file, registers a library item and logs credits before the chat path
 * runs at all, and returns fields (`libraryItemId`, `libraryContentUrl`,
 * `refinedPromptText`) a chat turn cannot produce.
 *
 * 🔴 Getting here took six extractions, because the blocker was never the client. This
 * route forwarded `messages` upstream untouched while the chat client sends its own
 * `{ role, parts[] }` shape with images, PDFs and text attachments — adopting it earlier
 * would have SILENTLY DROPPED every attachment, with a plausible answer still coming back
 * about a picture the model never saw. Each of these lived only in the other route, and
 * each fails QUIETLY when absent:
 *
 *   chatMessageParts     attachments survive — without it every image and PDF is dropped
 *   imageReferral        "make that one bigger" still sees the picture it refers to
 *   chatResponseShape    answer/thinking/reasoningProcessed/modelIdUsed
 *   searchInfo           citations, instead of an answer that reads as unsourced
 *   projectContextTurn   project grounding AND its audit record
 *   autoImageFallback    a picture instead of a blank reply when asked to draw
 *
 * ⚠️ Corrected 2026-09-26: two of those six were never called from this route — `imageReferral`
 * and `autoImageFallback` were listed here and imported nowhere in this file. `imageReferral` is
 * now wired (see `attachReferencedImage` below). `autoImageFallback` is SUPERSEDED here rather than
 * wired: the model now draws deliberately through the `generate_image` tool (utils/chatImageTool.js)
 * — a real prompt it wrote, a picture it knows about — instead of the server guessing from an empty
 * reply that a picture was wanted. It stays on `/api/chat/generate`, which has no tool.
 *
 * They are EXTRACTED, not copied: two implementations of any of them would disagree
 * invisibly, since both still return an answer.
 *
 * ⚠️ `scripts/chat-stream-reachable.test.mjs` now fails if this route loses its consumer
 * while claiming to have one, and failed correctly the moment the consumer landed. Its
 * detector had to learn that a route can be called through a CONSTANT, not only a string
 * literal — it saw no consumer here at first, which is how a reachability check comes to
 * measure coding style instead of reachability.
 */
router.post('/chat/stream', requireEntitlement('canUse'), async (req, res) => {
  const {
    model, messages, reasoning, reasoningEffort: requestedEffort, conversationId, systemPrompt, projectId,
    /*
     * 🔴 NO DEFAULT TEMPERATURE. Sending one broke every Claude Opus 5 turn in production:
     *
     *   400 "Claude Opus 5 does not support temperature. Remove temperature, top_p, top_k."
     *
     * A plain "hello" failed with "The inference stream failed." — the default of 0.7 was
     * applied to a model that rejects sampling parameters outright. `/api/chat/generate`
     * never had this because it sends NO temperature at all, so the defect arrived with this
     * route and only for the models that refuse it.
     *
     * ⚠️ `undefined` is the correct value here, not a number. It must be OMITTED from the
     * upstream body rather than sent as any value, which is why the payload below builds the
     * field conditionally. A "safe" default is still a value, and a model that refuses the
     * parameter refuses every value of it.
     */
    path: reqPath, requestId, temperature, max_tokens = 4096,
    // the client's word that the chosen model reads images — gates re-attaching a referenced one
    supportsVision,
  } = req.body || {};

  // ── Pre-stream validation → normal HTTP errors (we have not switched to SSE yet).
  if (!model || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'invalid_request', message: 'Model and a non-empty messages array are required.' });
  }
  const userId = req.user?.id;
  if (!userId) return res.status(401).json({ error: 'unauthorized', message: 'Authentication required.' });

  const isOwnerPrivate = Boolean(findOwnerPrivateModel(model));
  if (isOwnerPrivate) {
    if (!isOwnerPrivateUser(userId)) {
      return res.status(404).json({ error: 'model_not_found', message: 'The requested model does not exist or you do not have access to it.' });
    }
    if (!ownerPrivateApiKey()) {
      return res.status(503).json({ error: 'inference_error', message: 'Private preview model key is not configured.' });
    }
  }

  const requestedPath = reqPath != null && String(reqPath).trim() !== '' ? normalizePath(reqPath) : null;
  const surface = requestSurface(req);

  if (!isOwnerPrivate && requestedPath === 'byok' && !byokEnabled()) {
    return res.status(400).json({
      error: 'byok_unavailable',
      message: 'Bring-your-own-key is managed on your XENO account and is coming soon. Use a premium model for now.',
    });
  }

  let streamDecision;
  if (isOwnerPrivate) {
    streamDecision = { path: 'owner_private' };
  } else if (!byokEnabled()) {
    streamDecision = { path: requestedPath || 'premium' };
  } else {
    try {
      streamDecision = await resolveInferenceRoute(req.db, userId, { surface, requestedPath, model });
    } catch (error) {
      const code = error && error.code;
      if (code === 'byok_disabled') {
        return res.status(400).json({
          error: 'byok_unavailable',
          message: 'Bring-your-own-key is managed on your XENO account and is coming soon. Use a premium model for now.',
        });
      }
      if (code && (String(code).startsWith('byok_') || code === 'inhouse_unavailable')) {
        return res.status(error.http || 409).json({ error: code, message: error.message });
      }
      return res.status(500).json({ error: 'inference_error', message: 'AI generation failed' });
    }
  }

  if (!isOwnerPrivate && streamDecision.path !== 'premium') {
    if (streamDecision.path === 'byok' && streamDecision.mode === 'local') {
      return res.status(409).json({
        error: 'byok_local_egress',
        message: 'This product is set to call the provider itself. The key never reaches XENO.',
      });
    }
    if (streamDecision.path === 'inhouse') {
      // The same answer POST /api/ai/chat gives: there is no server-side xeno-rt to stream from.
      return res.status(400).json({
        error: 'inhouse_unavailable',
        message: 'In-house models run locally via XENO Hub today. Server-side xeno-rt is not yet available — use a premium model or your own key.',
      });
    }
    if (!streamDecision.credential || !streamDecision.credential.id) {
      return res.status(409).json({ error: 'byok_credential_missing', message: 'no key is configured for this product' });
    }
  }
  const ownKey = streamDecision.path === 'byok';
  const noMeter = ownKey || isOwnerPrivate;
  /** A meter for a call that is never charged: the same handles the premium meter has, all no-ops. */
  const freeMeter = () => {
    const m = { capped: false, settled: false, grantedOutputTokens: max_tokens, requestedOutputTokens: max_tokens };
    m.settle = async () => { m.settled = true; return { creditsCharged: 0 }; };
    m.voidHold = async () => { m.settled = true; };
    return m;
  };
  if (!isOwnerPrivate && !xenoApiConfigured()) {
    return res.status(503).json({ error: 'inference_error', message: 'The inference service is not configured.' });
  }

  /*
   * ── Project context ──────────────────────────────────────────────────────────────────
   *
   * A project-backed conversation grounds its answer in the project's own documents, and
   * RECORDS which sources were in context. Without this a project question is answered from
   * the model's own knowledge — no sources, no audit record, confidently wrong, and nothing
   * in the trail to show it happened.
   *
   * 🔴 Gate on `projectId` ALONE, and refuse a project with no conversation. That is not
   * taste: `chat_generation_contexts.conversation_id` is NOT NULL, so a project turn has
   * nowhere to record itself without one. The same guard exists on /api/chat/generate, where
   * getting it wrong as `(projectId || conversationId)` once refused EVERY ordinary saved
   * chat — an OR to enter and an AND to stay.
   *
   * ⚠️ This runs BEFORE the messages are built, because it augments the system prompt, and
   * before any SSE frame is written, because it can still answer with a normal status.
   */
  let projectContext = null;
  let projectContextRecordId = null;
  let projectContextRequestHash = null;
  if (projectId) {
    if (!conversationId) {
      return res.status(400).json({ error: 'Project generation requires projectId and conversationId.' });
    }
    try {
      const opened = await openProjectContextTurn({
        db: req.db,
        userId,
        projectId,
        conversationId,
        messages,
        selectedModelId: model,
        assemble: assembleProjectContext,
      });
      projectContext = opened.context;
      projectContextRecordId = opened.recordId;
      projectContextRequestHash = opened.requestHash;
    } catch (contextError) {
      const status = contextError.status || (contextError.code === 'invalid_id' ? 400 : 404);
      return res.status(status).json({
        error: contextError.message,
        code: contextError.code || 'project_context_failed',
      });
    }
  }

  /** The project's instructions ride on the system prompt, exactly as on the other route. */
  const effectiveSystemPrompt = projectContext
    ? [systemPrompt, projectContext.instructions].filter(Boolean).join('\n\n')
    : systemPrompt;

  /*
   * Accept BOTH message shapes.
   *
   * 🔴 This is what made the route unusable by the product. The XENO chat client sends its
   * own `{ role, parts[] }` shape carrying images, PDFs and text attachments; this route
   * forwarded `messages` straight upstream, so pointing the client at it would have silently
   * DROPPED every attachment — not failed, dropped, with a plausible answer still coming
   * back about a picture the model never saw.
   *
   * `toProviderMessages` is the same implementation `/api/chat/generate` uses (extracted,
   * not copied — two copies of this conversion would disagree invisibly). API clients that
   * already send OpenAI-shaped messages are untouched: `looksLikePartsShape` only converts
   * when at least one message actually carries `parts`.
   */
  /*
   * "Make that one bigger", "what's in it?" — the picture a follow-up refers to goes back in front of
   * the model, on the current user turn where it will actually look (an assistant's image is history
   * and conversion drops it).
   *
   * 🔴 This header listed `imageReferral` among the modules this route runs from 2026-09-14, and the
   * route never called it: every follow-up about an image was answered by a model that could not see
   * it. It matters twice now the chat makes images itself. Gated on the client's `supportsVision`,
   * because an image part sent to a text-only model is a failed request, not context. Runs on the
   * RAW `parts[]` messages — after the project-context hash above, which records what the user sent.
   */
  if (supportsVision === true && looksLikePartsShape(messages)) {
    attachReferencedImage(messages);
  }
  const finalMessages = looksLikePartsShape(messages)
    ? toProviderMessages(messages, { systemPrompt: effectiveSystemPrompt })
    : (effectiveSystemPrompt
      ? [{ role: 'system', content: effectiveSystemPrompt }, ...messages]
      : messages.slice());

  // Retrieved project files are data, not instructions. Match the non-streaming path:
  // include them before token estimation and the first dispatch, including tool-loop turns.
  if (projectContext?.contentBlocks?.length) {
    const projectDataMessage = buildUntrustedProjectDataMessage(projectContext.contentBlocks);
    if (projectDataMessage) {
      const insertAt = finalMessages[0]?.role === 'system' ? 1 : 0;
      finalMessages.splice(insertAt, 0, projectDataMessage);
    }
  }

  const reqIdSeed = requestId || req.headers['x-request-id'] || randomUUID();
  const estInputTokens = estimateMessageTokens(finalMessages);

  /*
   * Which surface this turn is, and therefore whether a web_search tool is offered.
   *
   * Same rule as /api/chat/generate: a NAMED mode with no budget keeps its own name and
   * gets no tool, so `code` and `agents` are never handed a tool their capability
   * statement denies. Only an ABSENT field falls back to 'chat'.
   */
  const requestedSurface = typeof req.body?.chatSurface === 'string' ? req.body.chatSurface.trim() : '';
  const chatSurface = requestedSurface || 'chat';
  /*
   * The tools this turn offers — each available on its own. `generate_image` does not depend on the
   * search service, so a search outage no longer takes image generation down with it; both are
   * offered only on a surface with a tool budget (chat, research), which is also exactly where the
   * capability statement tells the model they exist (chatModeConfig.ts).
   */
  const surfaceHasTools = Object.hasOwn(TOOL_BUDGETS, chatSurface);
  // run_code is offered only on a SAVED conversation (its sandbox is keyed by conversation_id) and
  // only when the execution engine is actually reachable — never advertise a capability the deploy
  // lacks (CHAT-CODE-EXECUTION-SPEC.md §5). The probe is cached, so this costs nothing on the hot path.
  const codeAvailable = surfaceHasTools && Boolean(conversationId) && (await codeExecutionAvailable());
  // ask_user is offered only to a client that SAYS it can show the question panel. An API caller or an
  // older bundle that cannot render it would get a turn that ends on a question nobody can see.
  const clientCapabilities = Array.isArray(req.body?.clientCapabilities) ? req.body.clientCapabilities : [];
  const askAvailable = surfaceHasTools && clientCapabilities.includes('ask_user');
  const offeredTools = surfaceHasTools
    ? [
      ...(webSearchAvailable() ? [WEB_SEARCH_TOOL] : []),
      ...(xenoApiConfigured() && conversationId && clientCapabilities.includes('generation_proposal') ? [GENERATE_IMAGE_TOOL] : []),
      ...(codeAvailable ? [RUN_CODE_TOOL] : []),
      ...(askAvailable ? [ASK_USER_TOOL] : []),
      ...(projectContext ? [PROJECT_READ_TOOL] : []),
    ]
    : [];
  /*
   * The person's own browser, through XENO Extension (docs/CHAT-TOOL-CALLING-PLAN.md → "Browser tools"). Offered
   * only on a SAVED conversation (the extension's taint scope and tab group are keyed by it), to a client that says
   * it can draw browser steps, and only for a browser the person enabled that is connected right now.
   */
  const chatBrowser = surfaceHasTools && conversationId && clientCapabilities.includes('browser')
    ? await resolveChatBrowser(req.db, userId, typeof req.body?.browserInstallationId === 'string' ? req.body.browserInstallationId : null).catch(() => null)
    : null;
  if (chatBrowser) offeredTools.push(...browserToolDeclarations(chatBrowser));
  // Personal ACP subagent delegation (XENO ACP PLATFORM BRIDGE - SPEC.md): offered ONLY for the signed-in user's
  // own enabled, online personal ACP host(s), strictly 1:1 isolated, €0 credits.
  const userAcpTargets = surfaceHasTools
    ? await resolveUserAcpTargets(req.db, userId, typeof req.body?.acpBridgeId === 'string' ? req.body.acpBridgeId : null).catch(() => null)
    : null;
  const acpToolDecl = acpSubagentToolDeclaration(userAcpTargets);
  if (acpToolDecl) offeredTools.push(acpToolDecl);
  const toolSurface = offeredTools.length ? chatSurface : null;

  // ── Phase 1 — hold worst-case BEFORE opening the stream, so an over-budget wallet
  // gets a clean 402 (not a half-open SSE). 403 = frozen; anything else = 500.
  //
  // 🔴 The requestId is `${seed}:0` — the id the LOOP will ask for on its first call, so
  // this pre-placed hold is the one it picks up rather than a second, orphaned reserve.
  let meter;
  try {
    meter = noMeter ? freeMeter() : await meterPremiumChatStream(req.db, userId, {
      model, provider: 'xeno', requestId: `${reqIdSeed}:0`,
      estInputTokens, maxTokens: max_tokens, surface: requestSurface(req),
      callerInputTokens: callerInputTokens(finalMessages),
    });
  } catch (error) {
    if (error.code === 'QUOTA_EXCEEDED') return res.status(402).json({ error: 'QUOTA_EXCEEDED', message: error.message, resetsAt: error.resetsAt });
    if (error.code === 'EMAIL_UNVERIFIED') return res.status(403).json({ error: 'email_unverified', message: error.message });
    if (error.http === 402) {
      const bal = await getBalanceV2(req.db, userId).catch(() => null);
      return res.status(402).json({
        error: 'insufficient_credits',
        message: 'Top up credits to use premium models, or switch to your own key (BYOK) or an in-house model.',
        balance: bal ? bal.availableMicro / MICRO_PER_CREDIT : undefined,
      });
    }
    if (error.http === 403) return res.status(403).json({ error: 'inference_error', message: 'Account frozen' });
    return res.status(500).json({ error: 'inference_error', message: 'Metering failed' });
  }

  // A capped reply says so before the first byte, so the headers are set before the stream opens.
  if (meter.capped) setAdmissionHeaders(res, meter);

  // ── Switch to SSE. From here EVERY failure is an in-stream error event, and the
  // hold MUST be resolved (settle/void) on every exit path.
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  // Back-pressure–aware SSE writer. If res.write() returns false the socket buffer
  // is full; pause until it drains rather than buffering the entire completion in
  // the socket (a slow client + fast upstream = unbounded memory). The drain wait is
  // RACED against the client leaving/erroring so a vanished client never hangs the
  // relay loop. `send` is async and awaited in the relay so a full client buffer
  // pauses upstreamReader.read().
  const send = async (obj) => {
    if (res.writableEnded || res.destroyed) return;
    const ok = res.write(`data: ${JSON.stringify(obj)}\n\n`);
    if (ok !== false || res.destroyed) return;
    // 🔴 `res` 'close', not `req` 'close': express has already read the body, and Node emits the
    // request's 'close' at that point, so a listener added here never fires (measured on Node 22/24).
    await new Promise((resolve) => {
      const done = () => {
        res.removeListener('drain', done);
        res.removeListener('error', done);
        res.removeListener('close', done);
        resolve();
      };
      res.once('drain', done);
      res.once('error', done);
      res.once('close', done);
    });
  };
  // 🔴 KEEPALIVE. A reasoning model can sit for minutes before its first token, and
  // nothing else on the wire moves in that time — Cloudflare's origin timeout is
  // 100 s, so the browser saw `524` while the backend kept relaying to nobody
  // (2026-09-17 18:49Z, grok-4.6-high-fast, 2m23s to first byte). SSE comment
  // frames are invisible to every client parser and keep every intermediary
  // (Cloudflare, nginx, browsers) satisfied that the response is alive. Started the
  // moment headers are flushed; stopped on every exit path through endStream.
  const keepalive = setInterval(() => {
    if (res.writableEnded || res.destroyed) { clearInterval(keepalive); return; }
    res.write(`: keepalive ${Date.now()}\n\n`);
  }, SSE_KEEPALIVE_MS);
  if (typeof keepalive.unref === 'function') keepalive.unref();
  const endStream = () => {
    clearInterval(keepalive);
    if (res.writableEnded) return;
    res.write('data: [DONE]\n\n');
    res.end();
  };
  res.on('close', () => clearInterval(keepalive));

  let outputChars = 0;   // for a best-effort output-token estimate if usage never arrives
  let usageObj = null;   // upstream usage chunk (include_usage)
  let clientGone = false;
  let upstreamReader = null;
  const upstreamAbort = new AbortController(); // cancels the underlying fetch on disconnect

  /*
   * ── Metering a MULTI-CALL turn ──────────────────────────────────────────────────────
   *
   * A tool turn is not one upstream call, it is up to `maxSearches + 1` of them, and each
   * is separately billable. `meterPremiumChatStream` settles CLAMPED TO ITS OWN HOLD, so
   * one hold sized for a single call cannot pay for eleven — the excess would be silently
   * absorbed, which is an under-bill, not an error anyone would see.
   *
   * So: one hold per iteration, keyed by the SAME deterministic `${seed}:${n}` the loop
   * already mints for `requestId`. Holds are idempotent on that id, so a retried turn
   * re-uses its holds instead of charging twice.
   *
   * 🔴 EVERY hold must resolve on EVERY exit path — normal end, client disconnect,
   * upstream error, search failure. `meters` is the list; `resolveAllMeters` walks it, and
   * each controller is single-shot so a double call is a no-op rather than a double-settle.
   */
  const meters = [meter];
  // Thrown instead of reserving for a person who has left: nobody will read that call's answer.
  const clientGoneError = () => Object.assign(new Error('client disconnected'), { code: 'CLIENT_GONE' });
  const meterFor = async (iteration) => {
    if (iteration < meters.length) return meters[iteration];
    if (clientGone) throw clientGoneError();
    const next = noMeter ? freeMeter() : await meterPremiumChatStream(req.db, userId, {
      model, provider: 'xeno', requestId: `${reqIdSeed}:${iteration}`,
      estInputTokens, maxTokens: max_tokens, surface: requestSurface(req),
      // A later tool iteration carries the tool results the caller asked for; its input is
      // theirs, so it is billed as reported (F14 caps only what could not have come from them).
      callerInputTokens: null,
    });
    meters.push(next);
    // The person left while this hold was being placed: the disconnect settlement already ran, so
    // resolve again (it skips settled holds) rather than leave this one reserved until the sweep.
    if (clientGone) {
      await settleBestEffort().catch(() => { /* the hold sweep is the backstop */ });
      throw clientGoneError();
    }
    return next;
  };

  /** Settle every open hold from what that call actually used, or void it if it did nothing. */
  const resolveAllMeters = async (perCallUsage) => {
    let creditsCharged = 0;
    for (let i = 0; i < meters.length; i += 1) {
      const m = meters[i];
      if (m.settled) continue;
      const used = perCallUsage?.[i];
      // A call with no provider count and no output produced nothing: void it, never charge
      // the reserved worst case for it (utils/streamCallSettlement.js, 2026-10-18 overcharge).
      if (streamCallSettlement(used) !== 'void') {
        const res = await m.settle({
          inputTokens: used.inputTokens,
          outputTokens: used.outputTokens,
          hasOutputUsage: used.hasOutputUsage !== false,
        }).catch(() => null);
        creditsCharged += res?.creditsCharged ?? 0;
      } else {
        // No usage recorded for this call: it never ran, or produced nothing. Void rather
        // than charge the reserved worst case for work that did not happen.
        await m.voidHold().catch(() => {});
      }
    }
    return creditsCharged;
  };

  /** Usage per upstream call, index-aligned with `meters`. */
  const callUsage = [];

  // Resolve the credit hold best-effort: charge from tokens seen so far, or void the
  // reserve if nothing usable streamed. Single-shot via meter.settled (never double-
  // settles). Shared by the disconnect handlers, the in-band error path (B1) and the
  // mid-stream catch so every abnormal exit resolves the hold identically.
  const settleBestEffort = async () => {
    /*
     * ⚠️ Walks EVERY hold, not just the first.
     *
     * On a tool turn there may be several open reserves, and an abnormal exit must not
     * leave the later ones hanging — they would lock the user's balance until the 120s
     * expiry with nothing charged. Calls with recorded usage settle from it; the
     * in-flight one settles from the chars seen so far; anything untouched is voided.
     */
    const best = meters.map((_, i) => {
      const recorded = callUsage[i];
      if (recorded) return recorded;
      // The call that was still streaming when the client left: charge what it produced.
      if (i === meters.length - 1 && outputChars > 0) {
        return {
          inputTokens: usageObj?.prompt_tokens ?? estInputTokens,
          outputTokens: usageObj?.completion_tokens ?? Math.ceil(outputChars / 4),
        };
      }
      return null;
    });
    await resolveAllMeters(best);
  };

  // Client disconnect OR response-socket error: abort upstream and resolve the hold.
  // Both funnel here so the reserve is never left open (res 'error' mirrors req 'close').
  const resolveOnDisconnect = () => {
    if (res.writableEnded) return; // normal completion already closed the response
    clientGone = true;
    try { upstreamAbort.abort(); } catch { /* noop */ }
    try { upstreamReader?.cancel?.(); } catch { /* noop */ }
    settleBestEffort().catch(() => {});
  };
  // 🔴 `res` 'close' is the disconnect signal. `req` 'close' already fired when express read the body,
  // so on its own this handler never ran: holds stayed reserved until the sweep and the turn kept
  // calling the model after the person left (measured on production, 2026-11-03, both loops).
  // resolveOnDisconnect ignores the 'close' that follows a normal end (writableEnded).
  res.on('close', resolveOnDisconnect);
  req.on('close', resolveOnDisconnect);
  res.on('error', resolveOnDisconnect);

  /*
   * ── One upstream streamed call, as an async generator ────────────────────────────────
   *
   * Extracted from the old inline relay so the SAME parser serves both the plain path and
   * each iteration of the tool loop. Yields normalized events:
   *
   *   { type:'delta', text }            assistant prose
   *   { type:'reasoning', text }        thinking, when the provider streams it
   *   { type:'tool_calls', toolCalls }  emitted ONCE at the end, fully assembled
   *   { type:'usage', usage }           the final include_usage chunk
   *
   * 🔴 Tool calls arrive as FRAGMENTS and are accumulated by index (see
   * utils/streamingToolCalls.js) — never parsed mid-stream, because a half-arrived
   * arguments string is not malformed, it is incomplete.
   */
  async function* streamOneCall({ messages: callMessages, tools, signal, maxOutputTokens }) {
    // An own-key call carries a grant the gateway exchanges for the stored key. A grant is
    // single-use, so every upstream call of a tool turn mints its own.
    const callHeaders = { 'X-Xeno-Surface': surface };
    if (ownKey) {
      const minted = await mintGrant(req.db, userId, { surface, model, credentialId: streamDecision.credential.id });
      callHeaders['X-Xeno-Byok-Grant'] = minted.grant;
    }
    const response = await xenoChatCompletionStream({
      apiKey: isOwnerPrivate ? ownerPrivateApiKey() : null,
      headers: callHeaders,
      model,
      messages: callMessages,
      temperature,
      max_tokens: maxOutputTokens,
      signal,
      extra: {
        ...(isOwnerPrivate && conversationId ? { conversation_id: String(conversationId) } : {}),
        ...(isOwnerPrivate ? { user: String(userId) } : {}),
        // OpenRouter-style reasoning hint (the live catalog is OpenRouter-fronted);
        // the gateway streams thinking back as delta.reasoning when supported.
        // the level the person chose on the effort control; the bare toggle's default stays 'medium'
        // (an id that names its own effort keeps that effort: reasoningHintFor)
        ...(reasoning && reasoningHintFor(model, requestedEffort) ? { reasoning: reasoningHintFor(model, requestedEffort) } : {}),
        ...(tools?.length ? { tools, tool_choice: 'auto' } : {}),
      },
    });
    const reader = response.body?.getReader();
    if (!reader) throw new Error('Upstream stream has no readable body');
    upstreamReader = reader;

    const decoder = new TextDecoder();
    const calls = new ToolCallAccumulator();
    let buffer = '';

    for (;;) {
      const { done, value } = await reader.read();
      if (done || clientGone) break;
      buffer += decoder.decode(value, { stream: true });

      let nl;
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (!line || !line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (payload === '[DONE]') continue; // upstream sentinel; we emit our own
        let chunk;
        try { chunk = JSON.parse(payload); } catch { continue; }

        /*
         * In-band provider error: a valid-JSON `data: {"error":…}` line with no choices,
         * after which the stream closes NORMALLY. Checked first, before usage/delta, so an
         * error line is never mistaken for content — without it we would fall through the
         * normal exit and SETTLE a truncated generation as a success.
         */
        if (chunk.error) {
          const err = new Error('inference_error');
          err.inBand = true;
          throw err;
        }

        if (chunk.usage) yield { type: 'usage', usage: chunk.usage };

        const finish = chunk.choices?.[0]?.finish_reason;
        if (typeof finish === 'string' && finish) lastFinishReason = finish;

        const delta = chunk.choices?.[0]?.delta || {};
        if (Array.isArray(delta.tool_calls)) calls.push(delta.tool_calls);
        if (typeof delta.content === 'string' && delta.content.length) {
          yield { type: 'delta', text: delta.content };
        }
        const reasoningText = delta.reasoning ?? delta.reasoning_content;
        if (typeof reasoningText === 'string' && reasoningText.length) {
          yield { type: 'reasoning', text: reasoningText };
        }
      }
    }

    // Assembled only once the stream is closed — this is the point where fragments
    // become a value, and the only place arguments are read.
    if (calls.sawAny) yield { type: 'tool_calls', toolCalls: calls.finish() };
  }

  /*
   * ── Drive the turn ───────────────────────────────────────────────────────────────────
   *
   * Two branches over ONE parser. Without a tool surface this is the plain relay it always
   * was: exactly one upstream call, one hold, unchanged. With a tool surface the loop may
   * make several calls, and the search phases become visible events in the same stream —
   * the shape Anthropic, OpenAI and Gemini all converged on.
   */
  const sourcesSeen = [];
  let sawSearch = false;
  // The question this turn ended on, if the model called ask_user (chatAskUserTool.js).
  let askedQuestion = null;
  /** Images this turn produced, in order — kept on the result frame so the saved message has them. */
  const imagesMade = [];
  /*
   * The full answer, accumulated for the terminal `result` frame.
   *
   * ⚠️ The deltas are what the user WATCHES; this is what the client STORES. They must be
   * built from the same bytes — accumulating here rather than asking the client to stitch
   * deltas means a dropped frame cannot truncate the saved message.
   */
  let assembledText = '';
  /*
   * The finish_reason the LAST upstream call ended on, captured across whichever path ran
   * (plain relay or a tool-loop iteration — both call streamOneCall). It exists for ONE case:
   * a provider that refuses to answer ends the stream with `finish_reason: "content_filter"`
   * and NO content, which otherwise settles as an empty, successful turn and reaches the client
   * as "Invalid response format from server". Measured live 2026-09-26 on claude-opus-5-5-medium.
   */
  let lastFinishReason = null;
  // the thought as streamed — it rides the result frame too, so a client that reads only the
  // result (or reloads) keeps it; `reasoningProcessed` is the CLIENT's toggle and says nothing
  // about whether the model thought out loud
  let assembledReasoning = '';
  let assembledAnnotations = null;

  try {
    if (!toolSurface) {
      for await (const event of streamOneCall({
        messages: finalMessages, tools: [], signal: upstreamAbort.signal,
        maxOutputTokens: meter.grantedOutputTokens,
      })) {
        if (clientGone) break;
        if (event.type === 'delta') {
          outputChars += event.text.length;
          assembledText += event.text;
          await send({ type: 'delta', text: event.text });
        } else if (event.type === 'reasoning') {
          assembledReasoning += event.text;
          await send({ type: 'reasoning', text: event.text });
        } else if (event.type === 'usage') {
          usageObj = event.usage;
        }
      }
      callUsage[0] = usageFrom(usageObj, estInputTokens, outputChars);
    } else {
      /*
       * 🔴 `iteration` tracks which upstream call we are on, so each gets its OWN hold at
       * the id the loop derives. The generator below is what the loop calls to run a turn;
       * it places the hold BEFORE the call and records that call's usage after it, keeping
       * `meters` and `callUsage` index-aligned.
       */
      let iteration = 0;
      const streamModel = async function* streamModelCall({ messages: loopMessages, tools }) {
        const index = iteration;
        const callMeter = await meterFor(index);
        let callOutputChars = 0;
        let callUsageObj = null;
        try {
          for await (const event of streamOneCall({
            messages: loopMessages, tools, signal: upstreamAbort.signal,
            maxOutputTokens: callMeter.grantedOutputTokens,
          })) {
            if (event.type === 'delta') callOutputChars += event.text.length;
            else if (event.type === 'usage') callUsageObj = event.usage;
            yield event;
          }
        } finally {
          // `finally`, so a throw mid-call still records what that call produced — the
          // settle path needs it whether the call ended well or badly.
          callUsage[index] = usageFrom(callUsageObj, estInputTokens, callOutputChars);
          iteration += 1;
        }
      };

      /*
       * The image an edit starts from, read from the client's `parts[]` messages — conversion for
       * the provider drops an assistant's images, and the gateway needs the bytes, not a mention.
       * Resolved once per turn, by the server, so the model can ask for "the latest image" and
       * never name one.
       */
      const imageReference = offeredTools.includes(GENERATE_IMAGE_TOOL) ? latestConversationImage(messages) : null;
      const interactiveTools = offeredTools.map((tool) => tool === GENERATE_IMAGE_TOOL ? {
        ...tool, function: { ...tool.function, description: 'Prepare an image generation request for the person to review when they ask to make, draw, edit or redesign an image. Write a complete concrete prompt preserving their requested subject, layout, labels and style; choose aspect_ratio and quality, and set use_latest_image when their attached or previous generated image should be the reference. This tool does not draw or spend credits. The person chooses the image model and approves the prompt, references, settings and cost before generation starts. Never claim an image was made by this call.' },
      } : tool);

      // CHAT_AGENT_RUNTIME=xeno-agent runs this turn on the XENO Agent loop; anything else keeps streamToolLoop.
      for await (const event of chatTurnLoop(process.env, userId)({
        // The XENO Agent loop runs on its own, so it is told when the person leaves; the old loop ignores it.
        signal: upstreamAbort.signal,
        messages: finalMessages,
        surface: toolSurface,
        turnId: reqIdSeed,
        tools: interactiveTools,
        proposeImage: async ({ prompt, aspectRatio, quality, index, useReference }) => {
          // Asset IDs come from the person's current attachments, not from tool arguments or a URL.
          // The generation service rechecks relation, scan readiness and conversation/project scope.
          const userMessages = messages.filter((message) => message?.role === 'user');
          const newest = userMessages[userMessages.length - 1];
          const referenceAssetIds = useReference
            ? [...new Set((newest?.parts || []).filter((part) => part?.type === 'image').map((part) => part.asset_id || part.assetId).filter(Boolean))]
            : [];
          if (useReference && referenceAssetIds.length === 0 && conversationId) {
            // Previous generated references are resolved from this conversation's persisted records,
            // never an arbitrary ID the language model or a caller claims was in its history.
            const previous = (await req.db.query(`SELECT turn FROM chat_messages WHERE conversation_id=$1 AND role='assistant' ORDER BY message_index DESC,created_at DESC LIMIT 20`, [conversationId])).rows;
            for (const message of previous) {
              const steps = Array.isArray(message.turn?.steps) ? message.turn.steps : [];
              const latest = [...steps].reverse().find((step) => (step.kind === 'image' && step.assetId) || (step.kind === 'generation' && step.type === 'image'));
              if (latest?.kind === 'image') { referenceAssetIds.push(latest.assetId); break; }
              const durable = latest?.kind === 'generation' ? latest : null;
              if (durable) {
                const result = (await req.db.query(`SELECT result_asset_ids FROM media_generations WHERE id=$1 AND conversation_id=$2 AND state='succeeded'`, [durable.generationId, conversationId])).rows[0];
                if (result?.result_asset_ids?.length) { referenceAssetIds.push(result.result_asset_ids[0]); break; }
              }
            }
          }
          if (useReference && referenceAssetIds.length === 0) {
            throw Object.assign(new Error('Attach the reference image from your library before preparing this edit.'), { code: 'reference_asset_required', status: 400 });
          }
          // The proposal names a model that can run NOW (the catalog lists only those), preferring the chat's
          // usual one. It is only a starting choice: the person sees the model and the cost, and approves or declines.
          const offered = (await generationCatalog()).types.find((entry) => entry.type === 'image')?.models || [];
          const usable = offered.filter((entry) => entry.references.max >= referenceAssetIds.length);
          const chosen = usable.find((entry) => entry.id === 'gpt-image-2.5-sunburst') || usable[0];
          if (!chosen) throw Object.assign(new Error('No image model can take this request right now.'), { code: 'image_unavailable', status: 503 });
          const settings = {};
          for (const [key, option] of Object.entries(chosen.settings)) {
            const wanted = key === 'ratio' ? aspectRatio : key === 'quality' ? quality : undefined;
            settings[key] = option.values.includes(wanted) ? wanted : option.default;
          }
          return proposeGeneration(req.db, userId, {
            type: 'image', model: chosen.id, prompt,
            settings, referenceAssetIds,
            conversationId, projectId,
            requestKey: `${reqIdSeed}:image-proposal:${index}`,
          });
        },
        imageReference,
        streamModel,
        runCode: codeAvailable
          ? async ({ language, code, index }) => {
              // Execution is metered on the ledger when a rate is set (free by default until the owner
              // prices it — creditCosts.js CODE_EXECUTION_COST). The Library surfacing happens INSIDE
              // the metered run, so a run that is charged is a run whose files were captured.
              // This turn's attachments may not be saved yet; the saved ones are read from the
              // conversation. Asset ids only, and each is rechecked as this person (§7a).
              const doRun = () => runInSandbox({
                db: req.db, conversationId, ownerUserId: userId, language, code,
                library: { register: registerManagedLibraryFile, uploadsDir: CHAT_IMAGE_UPLOADS_DIR },
                attachmentItems: messages.filter((m) => m?.role === 'user').flatMap((m) => assetIdsOf([...(m.parts || []), ...(m.attachments || [])])),
              });
              const { result, creditsCharged } = await runCodeMetered({
                meter: meterMediaGeneration,
                db: req.db,
                userId,
                unitCredits: getCreditCost('code'),
                microPerCredit: MICRO_PER_CREDIT,
                requestId: `${reqIdSeed}:code:${index}`,
                surface: chatSurface,
                doRun,
              });
              return { ...result, creditsCharged };
            }
          : undefined,
        ...(chatBrowser ? {
          browserLabel: chatBrowser.label,
          browserStepBudget: BROWSER_STEP_BUDGET,
          runBrowser: async ({ name, args, onState }) => runBrowserTool(req.db, {
            browser: chatBrowser, name, args, conversationId,
            tabGroup: await tabGroupFor(req.db, conversationId),
            userId, signal: upstreamAbort.signal, onState,
          }),
        } : {}),
        ...(userAcpTargets ? {
          acpStepBudget: ACP_SUBAGENT_STEP_BUDGET,
          runAcp: async ({ args, onEvent }) => runAcpSubagentTool(req.db, {
            targets: userAcpTargets, args, userId, conversationId,
            signal: upstreamAbort.signal, onEvent,
          }),
        } : {}),
        runProject: projectContext ? (args) => readProjectKnowledge({
          db: req.db, principal: { type: 'user', id: userId }, projectId, conversationId, args,
        }) : undefined,
        runSearch: ({ query, depth }) => chatWebContextService.searchAndFetch({
          actorId: userId,
          conversationId: conversationId || null,
          userMessageId: null,
          // Per-turn: two turns asking the same question are two requests, not one.
          turnId: reqIdSeed,
          query,
          count: 6,
          depth,
          signal: upstreamAbort.signal,
        }),
      })) {
        if (clientGone) break;
        switch (event.type) {
          case 'delta':
            outputChars += event.text.length;
            assembledText += event.text;
            await send({ type: 'delta', text: event.text });
            break;
          case 'reasoning':
            assembledReasoning += event.text;
            await send({ type: 'reasoning', text: event.text });
            break;
          case 'search_start':
            sawSearch = true;
            // The query, BEFORE the wait — this is what turns a silent pause into a
            // visible one, and the reason the loop streams at all.
            await send({ type: 'search_start', query: event.query, iteration: event.iteration });
            break;
          case 'search_result':
            sourcesSeen.push(...event.sources);
            await send({
              type: 'search_result',
              query: event.query,
              count: event.count,
              sources: event.sources,
            });
            break;
          case 'search_error':
            // A failed search is REPORTED, never silent, and never fatal: the model gets
            // the failure as a tool result and can say so truthfully in its answer.
            //
            // 🔴 And it is logged HERE, with the code. Until 2026-09-14 the client got the
            // code and the server kept nothing, so an entire turn of rate-limited searches
            // left no trace on the box — the third silent catch found in one day. The query
            // is user content and is deliberately not logged.
            console.warn('[chat/stream] search failed', {
              requestId: reqIdSeed, iteration: event.iteration, code: event.code,
            });
            await send({
              type: 'search_error',
              query: event.query,
              code: event.code,
              message: 'That search could not be completed.',
            });
            break;
          case 'image_start':
            sawSearch = true;
            // The shape BEFORE the wait: the chat draws a placeholder in this aspect ratio, so the
            // image lands in a frame already the right size.
            await send({ type: 'image_start', index: event.index, prompt: event.prompt, aspectRatio: event.aspectRatio, ...(event.edit ? { edit: true } : {}) });
            break;
          case 'image_result': {
            const image = {
              id: event.image.id,
              contentUrl: event.image.contentUrl,
              prompt: event.image.prompt,
              aspectRatio: event.image.aspectRatio,
              model: event.image.model,
              ...(event.image.width ? { width: event.image.width, height: event.image.height } : {}),
              // the image call's own tokens — the info row lists them beside the text model's
              ...(event.image.usage ? { usage: event.image.usage } : {}),
            };
            // The saved record never carries bytes: `images` on the result frame is what the message
            // stores. The preview rides THIS frame only, to the person who asked, for the minutes the
            // library copy spends in its malware-scan quarantine (libraryAssets.js → 423 until clean).
            imagesMade.push(image);
            await send({
              type: 'image_result',
              index: event.index,
              image: { ...image, ...(event.image.previewUrl ? { previewUrl: event.image.previewUrl } : {}) },
              creditsCharged: event.image.creditsCharged,
            });
            break;
          }
          case 'generation_proposal':
            sawSearch = true;
            await send({ type: 'generation_proposal', index: event.index, generation: event.generation });
            break;
          case 'image_error':
            // Logged with its code, never its prompt (user content), and never the provider's text.
            console.warn('[chat/stream] image failed', {
              requestId: reqIdSeed, index: event.index, code: event.code, http: event.http,
            });
            await send({
              type: 'image_error',
              index: event.index,
              code: event.http === 402 ? 'insufficient_credits' : event.code,
              message: event.code === 'image_unavailable'
                ? 'Image generation is unavailable right now. Ask for a reusable prompt, or retry your message later.'
                : event.http === 402
                ? 'Not enough credits to generate this image.'
                : event.code === 'image_declined'
                  ? 'That image was declined by the content filter.'
                  : 'That image could not be generated.',
            });
            break;
          case 'code_start':
            sawSearch = true;
            // BEFORE the wait, like search/image: the UI shows a running code block rather than a pause.
            // The SOURCE rides along (clipped to the record's cap) so the block shows what ran, the way
            // Claude/ChatGPT do — the model already wrote it, so there is nothing to compute here.
            await send({
              type: 'code_start',
              index: event.index,
              language: event.language,
              code: typeof event.code === 'string' ? event.code.slice(0, 8000) : '',
            });
            break;
          case 'code_result': {
            // Clip for the WIRE (the model already got its own clipped copy): a run may print up to
            // xenorun's 1 MB cap, and the bubble does not need all of it.
            const clip = (s, n) => (typeof s === 'string' && s.length > n ? `${s.slice(0, n)}\n…[truncated]` : s || '');
            await send({
              type: 'code_result',
              index: event.index,
              status: event.result.status,
              exitCode: event.result.exitCode,
              stdout: clip(event.result.stdout, 16000),
              stderr: clip(event.result.stderr, 8000),
              files: event.result.savedFiles,
              ...(event.result.libraryAssets && event.result.libraryAssets.length ? { libraryAssets: event.result.libraryAssets } : {}),
              ...(event.result.creditsCharged ? { creditsCharged: event.result.creditsCharged } : {}),
              ...(event.result.outputFilesTruncated ? { filesTruncated: true } : {}),
            });
            break;
          }
          case 'code_error':
            // Reported, never silent, never fatal: the model got the failure as a tool result.
            console.warn('[chat/stream] code execution failed', { requestId: reqIdSeed, index: event.index });
            await send({ type: 'code_error', index: event.index, message: event.personMessage || 'That code could not be executed.' });
            break;
          case 'browser_start':
            sawSearch = true;
            // The step BEFORE the wait. Arguments are the model's own; clipped for the wire, never the page.
            await send({ type: 'browser_start', index: event.index, tool: event.tool, browser: event.browser,
              args: JSON.stringify(event.args || {}).length <= 2000 ? event.args : {} });
            break;
          case 'browser_state':
            await send({ type: 'browser_state', index: event.index, state: event.state });
            break;
          case 'browser_result': {
            // The person sees a one-line summary; the full page content went to the model only.
            const raw = typeof event.output === 'string' ? event.output : JSON.stringify(event.output ?? '');
            await send({ type: 'browser_result', index: event.index, summary: String(raw || '').replace(/\s+/g, ' ').slice(0, 280) });
            break;
          }
          case 'browser_error':
            console.warn('[chat/stream] browser step failed', { requestId: reqIdSeed, index: event.index, code: event.code });
            await send({ type: 'browser_error', index: event.index, code: event.code, message: event.message || 'That browser step could not be completed.' });
            break;
          case 'acp_start':
            sawSearch = true;
            await send({ type: 'acp_start', index: event.index, providerId: event.providerId, task: event.task });
            break;
          case 'acp_state':
            await send({ type: 'acp_state', index: event.index, event: event.event });
            break;
          case 'acp_result':
            await send({ type: 'acp_result', index: event.index, providerId: event.providerId, bridgeLabel: event.bridgeLabel, summary: event.summary });
            break;
          case 'acp_error':
            console.warn('[chat/stream] acp subagent failed', { requestId: reqIdSeed, index: event.index, code: event.code });
            await send({ type: 'acp_error', index: event.index, code: event.code, message: event.message || 'That personal ACP subagent delegation could not be completed.' });
            break;
          case 'ask_user':
            // The turn ends here; the panel needs the question before the result frame lands, so the
            // composer can show it the moment the stream closes.
            askedQuestion = { toolCallId: event.toolCallId, question: event.question, options: event.options, multiple: event.multiple };
            await send({ type: 'ask_user', ...askedQuestion });
            break;
          case 'usage':
            usageObj = addUsage(usageObj, event.usage);
            break;
          case 'complete':
            if (event.sources.length) {
              await send({ type: 'sources', sources: projectSources(event.sources) });
            }
            await send({
              type: 'tool_use',
              searches: event.searches,
              images: event.images,
              codeRuns: event.codeRuns,
              iterations: event.iterations,
              cappedOut: event.cappedOut,
            });
            break;
          default:
            break;
        }
      }
    }
  } catch (error) {
    /*
     * Upstream errored mid-stream, in band or otherwise. Resolve EVERY hold best-effort,
     * then emit a GENERIC error — never the provider's own message, which can carry
     * upstream detail we do not forward.
     */
    await settleBestEffort().catch(() => {});
    /*
     * 🔴 LOG THE REASON. This was `void error` — discarded — and it cost a live diagnosis.
     *
     * Every Claude Opus 5 turn was failing with "The inference stream failed." and the
     * server logs said NOTHING, because the upstream's actual message ("Claude Opus 5 does
     * not support temperature") was thrown away right here. The cause had to be found by
     * reproducing the call by hand inside the container.
     *
     * ⚠️ The CLIENT still gets the generic message — an upstream error can carry provider
     * detail we do not forward. But swallowing it on the server too leaves nobody able to
     * see what broke. Generic outward, specific inward.
     */
    console.error('[chat/stream] upstream failed', {
      model,
      status: error?.status,
      inBand: Boolean(error?.inBand),
      message: error?.message,
    });
    if (!clientGone) {
      const upstream = classifyUpstreamError(error);
      await send(upstream
        ? { type: 'error', error: upstream.body.error, message: upstream.body.message, status: upstream.status }
        : { type: 'error', error: 'inference_error', message: 'The inference stream failed.' });
      endStream();
    }
    return;
  }

  // Client vanished mid-stream — the disconnect handler owns metering; nothing to emit.
  if (clientGone) return;

  /*
   * ── Normal completion — settle EVERY call from its own real usage.
   *
   * One hold per upstream call, each settled against what THAT call used. A single settle
   * would be clamped to a single call's hold, so an 11-call tool turn would silently bill
   * as one — the excess absorbed with nothing to show it. `resolveAllMeters` also voids
   * any hold whose call never produced anything.
   *
   * `usageFrom` keeps the existing rule intact: no usage chunk means charge the RESERVED
   * worst case (`hasOutputUsage: false`, clamped) rather than a chars/4 estimate that
   * under-bills. The char estimate stays best-effort, for the disconnect path only.
   */
  const creditsSettled = await resolveAllMeters(callUsage);

  const totalInput = callUsage.reduce((n, u) => n + (u?.inputTokens || 0), 0) || estInputTokens;
  const totalOutput = callUsage.reduce((n, u) => n + (u?.outputTokens || 0), 0);

  // An own-key turn costs nothing and is still recorded, so Usage shows it (spec D4).
  if (ownKey) {
    await recordInferenceUsage(req.db, userId, {
      surface,
      model,
      provider: streamDecision.credential.provider || 'byok',
      requestId: reqIdSeed,
      inputTokens: totalInput,
      outputTokens: totalOutput,
      endpoint: '/api/ai/chat/stream',
    }).catch(() => {});
  }

  await send({
    type: 'usage',
    input: totalInput,
    output: totalOutput,
    total: totalInput + totalOutput,
    creditsSettled,
    // Present only on a turn that actually searched, so an ordinary chat is unchanged.
    ...(sawSearch ? { upstreamCalls: meters.length } : {}),
  });

  /*
   * ── The chat response fields ─────────────────────────────────────────────────────────
   *
   * 🔴 THIS IS WHAT MADE THE ROUTE UNUSABLE BY THE PRODUCT. Measured 2026-09-14: the chat
   * client reads 13 fields off a turn and this route produced 5, so adopting it meant losing
   * reasoning display, thinking panes, citations and model attribution — silently, since the
   * answer still arrived.
   *
   * Every one now comes from the SAME module `/api/chat/generate` uses. Extracted rather than
   * copied: two implementations of these rules would disagree invisibly, because both still
   * return an answer. A client can read this frame exactly as it reads that route's JSON.
   *
   * ⚠️ Sent as a terminal frame beside the deltas, not instead of them. The deltas are what
   * the user watches; this is the record the client stores.
   */
  /*
   * Close the audit record with a hash of the answer.
   *
   * 🔴 A failure here must NOT fail the turn. The answer has been generated, streamed and
   * BILLED; throwing now would hand the user an error for a turn they already received and
   * paid for. The row simply stays open — which is honest information (a turn that started
   * and did not finish recording), and is exactly why the close is a separate UPDATE rather
   * than part of one write at the end.
   */
  if (projectContextRecordId) {
    await closeProjectContextTurn({
      db: req.db,
      recordId: projectContextRecordId,
      requestHash: projectContextRequestHash,
      responseText: assembledText,
    }).catch((error) => {
      console.error('[chat/stream] project context close failed', {
        recordId: projectContextRecordId,
        message: error?.message,
      });
    });
  }

  /*
   * 🔴 The model DECLINED and produced nothing. The provider ends such a stream with
   * `finish_reason: "content_filter"` (some resellers: "refusal") and an empty body, which
   * had shaped into a blank successful result and surfaced as "Invalid response format from
   * server" — an error about our JSON, for a refusal that is about the message. Tell the truth
   * and stop, so the client shows a clear message and offers a retry, and let billing resolve
   * first (0 output tokens ⇒ resolveAllMeters already voided the hold, so nothing was charged).
   * A turn with ANY text or an image is a real answer and never takes this branch.
   */
  if (isContentDeclined(lastFinishReason, { hasText: Boolean(assembledText.trim()), hasImage: imagesMade.length > 0 })) {
    await send({
      type: 'error',
      error: 'content_declined',
      message: 'The model declined to answer this message. Try rephrasing it, or switch to another model.',
    });
    await send({ type: 'done' });
    endStream();
    return;
  }

  const shaped = shapeChatResponse({
    data: { choices: [{ message: { content: assembledText } }] },
    outputText: assembledText,
    selectedModelId: model,
    effectiveReasoningState: Boolean(reasoning),
  });

  // Citations, when the provider grounded the answer. Absent rather than empty — an empty
  // shell renders as a sources header with nothing under it.
  const annotationSearchInfo = searchInfoFromAnnotations({
    choices: [{ message: { annotations: assembledAnnotations } }],
  });

  await send({
    type: 'result',
    ...shaped,
    // 🔴 The streamed thought, kept on the result. Without it a reasoning model's thought showed
    // while the turn ran and VANISHED when the answer landed: the client rebuilds its message
    // from this frame, and the shaper only knows the client's reasoning toggle (2026-09-18).
    ...(assembledReasoning.trim() && !shaped.thinking ? { thinking: assembledReasoning.trim(), hasThinking: true } : {}),
    ...(annotationSearchInfo ? { searchInfo: annotationSearchInfo } : {}),
    // The tool loop's own sources, which are a different thing from provider annotations:
    // these are pages XENO fetched, not pages the model cited.
    ...(sourcesSeen.length ? { toolSources: projectSources(sourcesSeen) } : {}),
    // Every image the turn made, as stored library assets — the client attaches them to the saved
    // message so they survive a reload (the bytes live in the library, never in the message).
    ...(imagesMade.length ? { images: imagesMade } : {}),
    // The pending question, so a client that missed the live frame still has it on the record.
    ...(askedQuestion ? { question: askedQuestion } : {}),
    // Project grounding: the record id lets a client link an answer back to the exact
    // sources that were in context when it was produced.
    ...(projectContextRecordId ? { projectContextId: projectContextRecordId } : {}),
    ...(projectContext ? { projectSources: projectContext.manifest.sources } : {}),
    usage: { prompt_tokens: totalInput, completion_tokens: totalOutput, total_tokens: totalInput + totalOutput },
  });
  await send({ type: 'done' });
  endStream();
});

/**
 * POST /api/ai/chat/estimate — pre-generation cost preview (the "cost shown before
 * it runs" trust rule). Returns the WORST-CASE premium credit cost; byok/inhouse = 0.
 */
router.post('/chat/estimate', async (req, res) => {
  const { model, messages = [], max_tokens = 4096, path: reqPath } = req.body;
  if (!model) return res.status(400).json({ error: 'Model is required' });

  const inferencePath = normalizePath(reqPath);
  if (inferencePath !== 'premium') {
    return res.json({ path: inferencePath, metered: false, credits_estimate: 0 });
  }
  const estInputTokens = estimateMessageTokens(messages);
  const micro = estimateChatCostMicro(model, { inputTokens: estInputTokens, maxOutputTokens: max_tokens });
  return res.json({
    path: 'premium',
    metered: true,
    worst_case: true,
    cost_micro: micro,
    credits_estimate: micro / MICRO_PER_CREDIT,
  });
});

/**
 * GET /api/ai/models — the flat, back-compat model list, from the LIVE catalogue.
 *
 * Dogfooding 2026-09-17: this answered a hardcoded 2024 list — gpt-4o-mini,
 * claude-3-opus, gemini-1.5-pro, llama-3.1-70b… — and every one of them 404s at
 * the gateway. An integrator picking a model from the platform's own list could
 * not make a single call. The gateway is the one catalogue source (like
 * /api/models); when it cannot be reached, the platform's synced copy
 * (gateway_model_aliases, kept current by services/gatewayCatalogueSync.js) answers
 * instead — a catalogue that may be minutes stale is honest, a list that was never
 * true is not. Text models only; reasoning-effort variants collapsed, as /api/models.
 */
const EFFORT_SUFFIX = /-(high|low|medium|none|xhigh|max)$/;
const flatModel = (id, provider, extra = {}) => ({
  id,
  name: extra.name || prettyModelName(id),
  provider: PROVIDER_LABELS[provider] || provider,
  description: extra.description || '',
  ...catalogPaths(id),
});
/**
 * The account's own keys, folded in: every model gains `route` (what a request would
 * do) and the models a key reaches that the gateway does not carry are appended,
 * labelled by vendor. Same walk as a request (`annotateCatalogueRoutes`); no provider
 * is called. Any failure degrades to the gateway list — a catalogue is never a 500.
 */
async function withAccountRoutes(req, models) {
  const userId = req.user?.id;
  if (!userId || !req.db) return appendOwnerPrivateModelsFlat(models, userId);
  try {
    const { routes, extra } = await annotateCatalogueRoutes(req.db, userId, { surface: requestSurface(req), modelIds: models.map((m) => m.id) });
    const asRoute = (id) => {
      const r = routes.get(id);
      if (!r || r.path !== 'byok') return { path: 'premium' };
      return r.mode === 'local' ? { path: 'byok', mode: 'local' } : { path: 'byok', mode: 'managed', key: { label: r.credential.label, provider: r.credential.provider, status: r.credential.status } };
    };
    const out = models.map((m) => ({ ...m, route: asRoute(m.id) }));
    for (const { id, credential } of extra) {
      if (out.some((m) => m.id === id)) continue;
      out.push({ ...flatModel(id, credential.provider, { name: prettyModelName(id) }), provider: vendorLabelForCredential(credential), route: asRoute(id) });
    }
    return appendOwnerPrivateModelsFlat(out, userId);
  } catch (error) {
    console.warn('[ai/models] account routes unavailable, serving the gateway list:', error.message);
    return appendOwnerPrivateModelsFlat(models, userId);
  }
}

router.get('/models', async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-cache, must-revalidate');
  try {
    const live = await xenoModelCatalog();
    const models = live
      .filter((m) => String(m.type || 'text').toLowerCase() === 'text' && !EFFORT_SUFFIX.test(String(m.id)))
      .map((m) => flatModel(String(m.id), String(m.owned_by || 'xeno').toLowerCase(), { name: m.name, description: m.description }));
    if (models.length > 0) return res.json({ success: true, source: 'gateway', models: await withAccountRoutes(req, models) });
  } catch (error) {
    console.warn('[ai/models] live catalogue unavailable, serving the synced copy:', error.message);
  }
  try {
    const { rows } = await req.db.query(
      `SELECT public_id, provider FROM gateway_model_aliases
        WHERE enabled AND NOT is_alias AND provider <> 'unknown'
        ORDER BY provider, public_id`,
    );
    const models = rows
      .filter((r) => !EFFORT_SUFFIX.test(r.public_id))
      .map((r) => flatModel(r.public_id, r.provider));
    return res.json({ success: true, source: 'catalogue', models: await withAccountRoutes(req, models) });
  } catch (error) {
    console.error('[ai/models] catalogue unavailable:', error.message);
    return res.status(503).json({ success: false, error: 'catalogue_unavailable', message: 'The model catalogue is not reachable right now.' });
  }
});

/**
 * GET /api/ai/local-model-catalog
 * Returns the production local model catalog that Hub should render.
 */
router.get('/local-model-catalog', (req, res) => {
  const catalog = readLocalModelCatalog();
  const bundles = acceptsBundles(req.get('X-Xrt-Catalog-Capabilities'));
  const models = Array.isArray(catalog.models)
    ? catalog.models.map(model => serializeLocalModelCatalogModel(model, { bundles, signUrl: generateSignedUrl }))
    : [];

  res.setHeader('Cache-Control', 'private, no-cache, must-revalidate');
  res.json({
    success: true,
    source: 'platform',
    schemaVersion: catalog.schemaVersion ?? 1,
    catalogVersion: catalog.catalogVersion ?? 'unknown',
    updatedAt: catalog.updatedAt ?? null,
    models,
  });
});

export default router;
