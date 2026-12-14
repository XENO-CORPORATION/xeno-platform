/**
 * Credit costs for AI generation models.
 * Used by xenoRoutes to determine how many credits to deduct per request.
 */

import { createHash } from 'node:crypto';

const IMAGE_COSTS = {
  'fast': 5,
  'classic': 5,
  'flux-dev': 10,
  'ideogram': 10,
  'auto': 10,
  'flux-pro-plus': 20,
  'imagen3': 20,
  'seedream-4-5': 20,
  'imagen4': 30,
  'imagen4-ultra': 30,
  'flux-2-max': 30,
  'gpt-high': 25,
  'flux-kontext-high': 20,
};

const EDIT_COST = 10;
const VIDEO_COST = 100;
const AUDIO_COST = 40;
// Code execution runs on OUR servers (xenorun), so per the pricing doctrine it is a paid cloud
// capability, not a free Layer-1 app feature. The RATE is an owner decision (see
// `XENO PRICING - STANDARD & LEDGER.md` §6 "Platform capabilities"): DEFAULT 0 = free in beta, so
// no user is charged until the owner sets the number. The metering plumbing is wired and exercised
// (services/sandboxSession.js runCodeMetered) — flipping this to a positive value turns billing on
// with no code change. Credits per completed execution (a run that ran, whatever its exit code).
const CODE_EXECUTION_COST = 0;

export function getCreditCost(type, model) {
  switch (type) {
    case 'image':
      return IMAGE_COSTS[model] || 10;
    case 'edit':
    case 'upscale':
      return EDIT_COST;
    case 'video':
      return VIDEO_COST;
    case 'audio':
      return AUDIO_COST;
    case 'code':
      return CODE_EXECUTION_COST;
    default:
      return 10;
  }
}

// ── Premium chat (LLM) token pricing ─────────────────────────────────────────
//
// Premium chat is token-metered (unlike the flat per-action image/video costs).
// Prices are MICRO-credits PER TOKEN (1 credit = 1_000_000 µcr = €0.01), so e.g.
// output 3200 µcr/tok = €0.032 per 1K output tokens. These carry a markup over
// provider COGS (the XENO margin) and are TUNABLE here — this is the single
// source of truth for premium chat cost + preview. byok/inhouse paths are NOT
// priced here (they cost XENO nothing → never metered).

const MICRO = 1_000_000;

// Per-token µcr, by capability tier. { input, output }.
const CHAT_TIERS = {
  'frontier-large': { input: 800, output: 3200 }, // opus / gpt-5.x-pro / gemini-pro / grok-4
  'frontier-mid':   { input: 200, output: 800 },  // sonnet / haiku / gpt-5-mini / flash / mistral-large
  'open':           { input: 60,  output: 240 },  // llama / deepseek / qwen / mistral-small via OpenRouter
  'default':        { input: 300, output: 1200 },
};

// Explicit per-model overrides (OpenRouter-style ids) win over tier heuristics.
const CHAT_MODEL_OVERRIDES = {
  // e.g. 'openai/gpt-5.4-pro': { input: 1000, output: 4000 },

  // EMBEDDINGS — POST /v1/embeddings on the gateway (xeno-api-proxy 9593cb4). Input-only: an
  // embedding has no output tokens. 3x provider cost at 1 credit = EUR 0.01, per
  // `XENO PRICING - STANDARD & LEDGER.md` §6 "Platform capabilities": Qwen3-Embedding-8B at
  // $0.010/1M -> 3 cr/1M, Gemini Embedding 2 at $0.20/1M -> 60 cr/1M. Values are µcr PER TOKEN,
  // so 3 cr/1M = 3 µcr/tok. Without these rows the tier heuristic billed 'xeno-embed-gemini-2' at
  // the 'default' rate (300 µcr/tok, 15x cost — "gemini" matches no tier) and 'xeno-embed-qwen3-8b'
  // at 'open' (60, 60x cost), measured 2026-09-26 against scripts/ledger-pricing-authority.test.mjs.
  'xeno-embed-qwen3-8b': { input: 3, output: 0 },
  'xeno-embed-gemini-2': { input: 60, output: 0 },

  // DEEPSEEK — served only by the official DeepSeek API (`deepseek-flash`, DeepSeek-V4.1-Flash).
  // Pinned at 2x DeepSeek's official PEAK list price (api-docs.deepseek.com/quick_start/pricing,
  // read 2026-12-14): $0.30 input (cache miss) / $1.20 output per 1M -> $0.60 / $2.40 per 1M,
  // at EUR 1 = USD 1.16 -> EUR 0.52 / EUR 2.07 per 1M = 52 / 207 µcr per token. Off-peak (half
  // price) and cache hits ($0.006/1M) therefore carry more margin. Before this row the 'open'
  // tier billed 60/240 (~2.3x peak).
  'deepseek-v4.1-flash': { input: 52, output: 207 },
};

/**
 * Classify a model id into a pricing tier (heuristic on the id). Order matters:
 * open-weight and mid markers are tested BEFORE the broad "large" patterns so e.g.
 * 'gpt-5.4-mini' resolves to mid, not large, and 'llama-4' to open.
 */
export function chatTier(modelId = '') {
  const id = String(modelId).toLowerCase();
  // Open-weight (served cheaply via OpenRouter, or run in-house).
  if (/llama|deepseek|qwen|mistral|tinyllama|-scout|-maverick/.test(id)) return 'open';
  // Mid proprietary (small/fast frontier). Hyphen-anchor mini/nano so 'geMINI' doesn't match.
  if (/-mini|-nano|flash|haiku|sonnet|gpt-4o|grok-4\.1-fast|grok-3/.test(id)) return 'frontier-mid';
  // Large frontier (flagship). `gpt-[5-9]`, not `gpt-5`: gpt-6-astra was falling through
  // to 'default' — the flagship priced as if it were unknown.
  if (/opus|gpt-[5-9]|gpt-4\.|pro|grok-4|-max\b|gemini-\d+(\.\d+)?-pro/.test(id)) return 'frontier-large';
  return 'default';
}

function chatRates(modelId) {
  return CHAT_MODEL_OVERRIDES[modelId] || CHAT_TIERS[chatTier(modelId)] || CHAT_TIERS.default;
}

/**
 * The per-token rates a model is priced at. INTERNAL ONLY — service-authenticated callers.
 * 🔒 `XENO PRICING - STANDARD & LEDGER.md` §8: never expose a token/compute mapping publicly;
 * users see action prices. A visible per-token table is how buyers reverse-engineer the margin.
 */
export function chatRatesFor(modelId) {
  const r = chatRates(modelId);
  return { inputMicroPerToken: r.input, outputMicroPerToken: r.output, tier: CHAT_MODEL_OVERRIDES[modelId] ? 'override' : chatTier(modelId) };
}


// A tariff snapshot is internal ledger data, never a caller-selected price or a
// public per-token table. Persist the whole snapshot with the reservation so a
// later deploy cannot reprice work already admitted. The hash binds the model,
// resolved rates, units and arithmetic, not a hand-maintained version label.
const canonicalTariff = value => ({ schemaVersion: value.schemaVersion, operation: value.operation,
  model: value.model, unit: value.unit, arithmetic: value.arithmetic,
  inputMicroPerToken: value.inputMicroPerToken, outputMicroPerToken: value.outputMicroPerToken });
const tariffVersion = value => 'chat-sha256:' + createHash('sha256').update(JSON.stringify(canonicalTariff(value))).digest('hex');
const pricingError = () => Object.assign(new Error('Invalid pinned chat tariff or usage'), { code: 'INVALID_PINNED_PRICING' });
const exactCount = value => {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) return BigInt(value);
  if (typeof value === 'string' && /^(0|[1-9][0-9]{0,17})$/.test(value)) return BigInt(value);
  throw pricingError();
};
export function pinChatTariff(model) {
  if (typeof model !== 'string' || !model || model !== model.trim() || Buffer.byteLength(model) > 100 || /[\u0000-\u001f]/.test(model)) throw pricingError();
  const rates=chatRates(model);
  const body={schemaVersion:1,operation:'chat.completion',model,unit:'microcredit',arithmetic:'integer-per-token-v1',
    inputMicroPerToken:String(rates.input),outputMicroPerToken:String(rates.output)};
  return Object.freeze({...body,version:tariffVersion(body)});
}
export function pricePinnedChatUsage(snapshot, {inputTokens,outputTokens}={}) {
  if (!snapshot || Array.isArray(snapshot) || Object.keys(snapshot).length !== 8
    || snapshot.schemaVersion !== 1 || snapshot.operation !== 'chat.completion' || snapshot.unit !== 'microcredit'
    || snapshot.arithmetic !== 'integer-per-token-v1' || typeof snapshot.model !== 'string'
    || !snapshot.model || Buffer.byteLength(snapshot.model) > 100
    || typeof snapshot.inputMicroPerToken !== 'string' || typeof snapshot.outputMicroPerToken !== 'string'
    || snapshot.version !== tariffVersion(snapshot)) throw pricingError();
  const cost=exactCount(snapshot.inputMicroPerToken)*exactCount(inputTokens)
    +exactCount(snapshot.outputMicroPerToken)*exactCount(outputTokens);
  if(cost>9223372036854775807n)throw pricingError();
  return cost.toString();
}

/** Actual premium-chat cost in µcr from real token usage (used at settle time). */
export function getChatCostMicro(modelId, { inputTokens = 0, outputTokens = 0 } = {}) {
  const r = chatRates(modelId);
  return Math.max(0, Math.round(r.input * (inputTokens || 0) + r.output * (outputTokens || 0)));
}

/**
 * Estimated premium-chat reservation in µcr. This is NOT a hard upper bound:
 * input is estimated and provider reasoning may exceed max_tokens. Ordinary
 * settlement can charge beyond it. Restricted pooled dispatch must instead use
 * an enforceable provider bound and its pinned tariff; never promote this estimate
 * to a maximum liability merely by naming it a worst case.
 */
/** The input half of a chat reservation, in µcr: the prompt at its padded estimate. The estimator and the
 * admission lease both price input here, so neither can disagree about what a prompt costs. */
export function chatInputCostMicro(modelId, { inputTokens = 0 } = {}) {
  return chatRates(modelId).input * Math.ceil((inputTokens || 0) * 1.25);
}

/** The output half of a chat reservation: µcr per output token. */
export function chatOutputRateMicro(modelId) {
  return chatRates(modelId).output;
}

export function estimateChatCostMicro(modelId, { inputTokens = 0, maxOutputTokens = 1024 } = {}) {
  const r = chatRates(modelId);
  // Pad the input estimate 25%; chars/4 is not a strict upper bound (code/CJK
  // are token-denser). This padding does not make an unbounded provider bounded.
  const est = chatInputCostMicro(modelId, { inputTokens }) + r.output * (maxOutputTokens || 1024);
  // Floor the hold at a small non-zero amount so a 402 fires for empty wallets.
  return Math.max(Math.round(est), Math.round(0.05 * MICRO)); // >= 0.05 credit
}

/** Cheap token estimate for prompt sizing (≈4 chars/token + a per-image constant). */
export function estimateMessageTokens(messages = []) {
  let chars = 0;
  let images = 0;
  for (const m of messages) {
    if (typeof m?.content === 'string') chars += m.content.length;
    else if (Array.isArray(m?.content)) {
      for (const part of m.content) {
        if (part?.type === 'image_url') images += 1;
        else chars += (part?.text?.length || 0);
      }
    }
  }
  // ~1200 tokens/image so vision prompts are not under-reserved (images cost real prompt tokens).
  return Math.ceil(chars / 4) + messages.length * 4 + images * 1200;
}
