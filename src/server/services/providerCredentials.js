/**
 * providerCredentials — the vault, and the routing decision it feeds.
 *
 * Spec: `XENO INFERENCE ROUTING - SPEC.md`.
 * Handling rules: `XENO CREDENTIAL HYGIENE - PLAYBOOK.md` — read §3–§6 before
 * editing anything below.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE TWO RULES WORTH UNDERSTANDING BEFORE EDITING
 *
 * 1. NOTHING HERE EVER RETURNS PLAINTEXT TO A CALLER — including the owner.
 *    `listCredentials` excludes `secret_encrypted` **at the query**, not in a
 *    serializer someone will later refactor into a spread. A key is re-entered,
 *    never recovered. The only function that decrypts is `useCredential`, and it
 *    hands the secret to an outbound provider call and forgets it.
 *
 * 2. RESOLUTION FAILS CLOSED. A request routed to the user's own key NEVER falls
 *    back to premium. Falling back would spend their credits on a request they
 *    deliberately routed to be free — silently, at scale, visible only on the
 *    invoice. This ecosystem has shipped "the gate breaks OPEN" four times
 *    (xeno-apps' smoke gates, xeno-workflow's 76 unreachable nodes, xeno-tools'
 *    never-called install, xeno-comms' skipped CI). This is the same shape,
 *    refused up front. The only automatic transition is active → invalid, which
 *    STOPS requests rather than re-routing them.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import crypto from 'node:crypto';
import { fetchProviderModels } from './providerModelDiscovery.js';
import { encrypt, decrypt, isConfigured } from '../utils/secretBox.js';
import { safeGet, assertSafeEndpointUrl } from '../utils/safeEndpoint.js';

/** The account-default row. Not a magic string scattered around — one constant. */
export const DEFAULT_SURFACE = '*';

/**
 * Ship behind a flag that FAILS CLOSED: unset means today's exact behaviour
 * (a 400 from aiRoutes), never "on". A half-configured security route must fail,
 * not quietly produce a working-but-unsafe path.
 */
export function byokEnabled() {
  return process.env.BYOK_ENABLED === 'true';
}

/**
 * Per-provider verification. Each entry answers one question with one cheap GET:
 * "does this credential authenticate?" — never a generation call, which would
 * cost the user money just to save their key.
 */
const PROVIDERS = {
  openai: {
    defaultBase: 'https://api.openai.com/v1',
    probe: '/models',
    headers: (secret) => ({ Authorization: `Bearer ${secret}` }),
  },
  anthropic: {
    defaultBase: 'https://api.anthropic.com/v1',
    probe: '/models',
    headers: (secret) => ({ 'x-api-key': secret, 'anthropic-version': '2023-06-01' }),
  },
  google: {
    defaultBase: 'https://generativelanguage.googleapis.com/v1beta',
    probe: '/models',
    // Google takes the key as a header on v1beta; the ?key= form would put the
    // secret in a URL, and URLs reach access logs and Referer headers.
    headers: (secret) => ({ 'x-goog-api-key': secret }),
  },
  openrouter: {
    defaultBase: 'https://openrouter.ai/api/v1',
    probe: '/key',
    headers: (secret) => ({ Authorization: `Bearer ${secret}` }),
  },
  'azure-openai': {
    defaultBase: null, // always user-supplied — every Azure resource has its own host
    probe: '/openai/models?api-version=2024-02-01',
    headers: (secret) => ({ 'api-key': secret }),
  },
  compatible: {
    defaultBase: null, // Ollama, self-hosted, xeno-rt
    probe: '/models',
    headers: (secret) => ({ Authorization: `Bearer ${secret}` }),
  },
};

export const SUPPORTED_PROVIDERS = Object.keys(PROVIDERS);

/** A typed refusal the routes turn into a 4xx without inventing a message. */
function fail(code, message, http = 400) {
  const e = new Error(message);
  e.code = code;
  e.http = http;
  return e;
}

/**
 * sha256(secret)[0:16] — the incident primitive (hygiene §6).
 *
 * Lets us answer "which users hold the key that just leaked" while having never
 * stored the thing that leaked, and lets a scrubber recognise a burned key
 * without embedding it. Same technique as xeno-extension's BURNED_KEY_FINGERPRINT.
 */
export function fingerprint(secret) {
  return crypto.createHash('sha256').update(String(secret), 'utf8').digest('hex').slice(0, 16);
}

/** Display tail. Short enough to be useless, long enough to tell two keys apart. */
function last4(secret) {
  const s = String(secret);
  return s.length <= 4 ? '' : s.slice(-4);
}

/** Resolve the base URL for a provider, applying the SSRF guard to user input. */
function resolveBase(provider, baseUrl) {
  const meta = PROVIDERS[provider];
  if (!meta) throw fail('provider_unsupported', `unknown provider: ${provider}`);

  if (baseUrl) {
    // Throws a typed endpoint_* code. Structural check only — the real control
    // runs at connect time inside safeGet.
    assertSafeEndpointUrl(baseUrl);
    return String(baseUrl).replace(/\/+$/, '');
  }
  if (!meta.defaultBase) {
    throw fail('base_url_required', `${provider} requires an explicit endpoint`);
  }
  return meta.defaultBase;
}

/**
 * Spec D9 — prove a credential works BEFORE storing it active.
 *
 * Returns { ok, status, reason }. An unverified key stored as active fails for
 * the first time in the middle of the user's actual work, which is the worst
 * possible moment to discover a typo.
 */
export async function verifyCredential({ provider, secret, baseUrl }) {
  const meta = PROVIDERS[provider];
  if (!meta) throw fail('provider_unsupported', `unknown provider: ${provider}`);

  const base = resolveBase(provider, baseUrl);
  let res;
  try {
    res = await safeGet(`${base}${meta.probe}`, { headers: meta.headers(secret) });
  } catch (err) {
    // Never surface the raw error: safeEndpoint already scrubs it, but this is
    // the boundary where a caller could otherwise start echoing internals.
    return { ok: false, status: 0, reason: err.code || 'endpoint_unreachable' };
  }

  if (res.status === 401 || res.status === 403) return { ok: false, status: res.status, reason: 'rejected_by_provider' };
  if (res.status === 429) return { ok: false, status: res.status, reason: 'provider_rate_limited' };
  if (res.status >= 500) return { ok: false, status: res.status, reason: 'provider_unavailable' };
  if (res.status >= 200 && res.status < 300) return { ok: true, status: res.status, reason: null };
  return { ok: false, status: res.status, reason: 'unexpected_provider_response' };
}

/**
 * What a person reads when adding a key is refused, by cause. The code stays on the error for programs; the
 * message is the screen's. Before this the screen showed "the provider did not accept that key
 * (endpoint_forbidden_address)" for an address XENO refused, blaming a key nobody had checked (dogfooding 2026-11-03).
 */
export const REFUSAL_WORDS = Object.freeze({
  rejected_by_provider: 'The provider didn’t accept that key. Check you copied all of it and that it’s still active.',
  provider_rate_limited: 'The provider is limiting requests right now, so the key couldn’t be checked. Try again in a minute.',
  provider_unavailable: 'The provider didn’t answer, so the key couldn’t be checked. Try again later.',
  unexpected_provider_response: 'That endpoint didn’t answer like an AI provider, so the key wasn’t saved. Check the endpoint.',
  endpoint_invalid: 'That endpoint isn’t a web address. It should look like https://example.com/v1.',
  endpoint_not_https: 'The endpoint has to start with https://, so your key is never sent unencrypted.',
  endpoint_has_credentials: 'Put the key in the Key field, not inside the endpoint address.',
  endpoint_is_xeno: 'That endpoint is XENO itself. Use your provider’s address, or choose XENO credits instead.',
  endpoint_forbidden_address: 'XENO only connects to public addresses, and that endpoint points to a private or local one.',
  endpoint_redirect_refused: 'That endpoint redirects somewhere else, so XENO didn’t follow it. Use the address it redirects to.',
  endpoint_response_too_large: 'That endpoint sent back far more than an AI provider does, so the key wasn’t saved.',
  endpoint_timeout: 'That endpoint didn’t answer in time. Check the address and try again.',
  endpoint_aborted: 'The check was interrupted. Try again.',
  endpoint_unreachable: 'XENO couldn’t reach that endpoint. Check the address and try again.',
});
const refusalWords = (reason) => REFUSAL_WORDS[reason] || 'That key couldn’t be checked, so it wasn’t saved.';

/**
 * Store a credential. Verification happens first and a failure is REFUSED —
 * we do not store an unusable key as `invalid` and let the user wonder.
 */
export async function createCredential(db, userId, { provider, label, secret, baseUrl = null }) {
  if (!isConfigured()) {
    // encrypt() would throw anyway; this turns an unhandled 500 into a truthful
    // 503, and makes the operator failure legible instead of mysterious.
    throw fail('vault_unavailable', 'at-rest encryption is not configured on this server', 503);
  }
  if (!SUPPORTED_PROVIDERS.includes(provider)) throw fail('provider_unsupported', `unknown provider: ${provider}`);
  if (!secret || String(secret).trim().length < 8) throw fail('secret_invalid', 'that does not look like an API key');
  if (!label || !String(label).trim()) throw fail('label_required', 'a label is required');

  const clean = String(secret).trim();
  let check;
  try { check = await verifyCredential({ provider, secret: clean, baseUrl }); }
  catch (e) {
    // the address itself was refused before any request: say what is wrong with it, keep its code
    if (typeof e?.code === 'string' && e.code.startsWith('endpoint_')) throw fail(e.code, refusalWords(e.code), e.http || 400);
    throw e;
  }
  if (!check.ok) {
    // An address refused at CONNECT time (it resolved to a private network) is the endpoint's fault, not the key's.
    const blameEndpoint = typeof check.reason === 'string' && check.reason.startsWith('endpoint_');
    const e = fail(blameEndpoint ? check.reason : 'credential_rejected', refusalWords(check.reason), 422);
    e.reason = check.reason;
    throw e;
  }

  const fp = fingerprint(clean);
  const { rows } = await db.query(
    `INSERT INTO user_provider_credentials
       (user_id, provider, label, secret_encrypted, key_fingerprint, key_last4, base_url, status, verified_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'active', NOW())
     ON CONFLICT (user_id, provider, key_fingerprint) DO UPDATE
       SET label = EXCLUDED.label,
           base_url = EXCLUDED.base_url,
           secret_encrypted = EXCLUDED.secret_encrypted,
           status = 'active',
           verified_at = NOW(),
           updated_at = NOW()
     RETURNING id, provider, label, key_fingerprint, key_last4, base_url, status, verified_at, created_at`,
    [userId, provider, String(label).trim(), encrypt(clean), fp, last4(clean), baseUrl || null]
  );
  return rows[0];
}

/**
 * 🔴 The column list is the security control. `secret_encrypted` is excluded
 * HERE, at the query — not filtered downstream. `SELECT *` in this function
 * would be a defect, and a reviewer should treat it as one.
 */
export async function listCredentials(db, userId) {
  const { rows } = await db.query(
    `SELECT c.id, c.provider, c.label, c.key_fingerprint, c.key_last4, c.base_url,
            c.status, c.verified_at, c.last_used_at, c.created_at, c.models,
            COUNT(r.surface)::int AS routed_surfaces
       FROM user_provider_credentials c
       LEFT JOIN inference_routes r ON r.credential_id = c.id
      WHERE c.user_id = $1
      GROUP BY c.id
      ORDER BY c.created_at DESC`,
    [userId]
  );
  return rows;
}

/** Terminal, and it stops use immediately. It does NOT re-point anything. */
export async function revokeCredential(db, userId, credentialId) {
  const { rows } = await db.query(
    `UPDATE user_provider_credentials
        SET status = 'revoked', updated_at = NOW()
      WHERE id = $1 AND user_id = $2
      RETURNING id, status, provider, key_fingerprint`,
    [credentialId, userId]
  );
  if (!rows[0]) throw fail('credential_not_found', 'no such credential', 404);
  return rows[0];
}

/**
 * Delete. The FK is ON DELETE RESTRICT, so this is REFUSED while any route still
 * points at it — deliberately (spec D10). We report which products, so the UI can
 * ask what they should do instead rather than silently re-routing them to premium.
 */
export async function deleteCredential(db, userId, credentialId) {
  const { rows: used } = await db.query(
    `SELECT surface FROM inference_routes WHERE user_id = $1 AND credential_id = $2 ORDER BY surface`,
    [userId, credentialId]
  );
  if (used.length > 0) {
    const e = fail('credential_in_use', 'that key is still used by one or more products', 409);
    e.surfaces = used.map((r) => r.surface);
    throw e;
  }
  const { rows } = await db.query(
    `DELETE FROM user_provider_credentials WHERE id = $1 AND user_id = $2
     RETURNING provider, key_fingerprint`,
    [credentialId, userId]
  );
  if (!rows[0]) throw fail('credential_not_found', 'no such credential', 404);
  // provider + fingerprint ride along for the audit row; the wire shape stays { deleted }.
  return { deleted: true, provider: rows[0].provider, fingerprint: rows[0].key_fingerprint };
}

/**
 * Set a route. `surface` is DEFAULT_SURFACE for the account default, or an OIDC
 * client_id for a product override.
 */
export async function setRoute(db, userId, surface, { path, mode = 'managed', credentialId = null }) {
  if (!['premium', 'byok', 'inhouse'].includes(path)) throw fail('path_invalid', `unknown path: ${path}`);
  if (!['managed', 'local'].includes(mode)) throw fail('mode_invalid', `unknown mode: ${mode}`);

  if (path === 'byok' && mode === 'managed') {
    if (!credentialId) throw fail('credential_required', 'choose a key for this product');
    const { rows } = await db.query(
      `SELECT id, status FROM user_provider_credentials WHERE id = $1 AND user_id = $2`,
      [credentialId, userId]
    );
    if (!rows[0]) throw fail('credential_not_found', 'no such credential', 404);
    if (rows[0].status !== 'active') throw fail('credential_not_active', `that key is ${rows[0].status}`, 409);
  }

  const { rows } = await db.query(
    `INSERT INTO inference_routes (user_id, surface, path, mode, credential_id)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id, surface) DO UPDATE
       SET path = EXCLUDED.path, mode = EXCLUDED.mode,
           credential_id = EXCLUDED.credential_id, updated_at = NOW()
     RETURNING surface, path, mode, credential_id, updated_at`,
    [userId, surface, path, mode, path === 'byok' && mode === 'managed' ? credentialId : null]
  );
  return rows[0];
}

/** Remove an override so the product INHERITS the account default again (D2). */
export async function clearRoute(db, userId, surface) {
  if (surface === DEFAULT_SURFACE) throw fail('cannot_clear_default', 'the account default cannot be cleared, only changed');
  await db.query(`DELETE FROM inference_routes WHERE user_id = $1 AND surface = $2`, [userId, surface]);
  return { cleared: true };
}

/**
 * Every first-party product, with this user's route and whether they have ever
 * signed into it.
 *
 * Read from `oauth_clients` rather than a hardcoded list, because that table IS
 * the product registry (spec D6 — one vocabulary across oauth_clients,
 * api_usage_logs and inference_routes). A hardcoded list would drift the first
 * time a product is registered.
 *
 * ⚠️ `last_signed_in` is honest and frequently NULL: as of 2026-08-17 only 4 of
 * 14 registered clients have ever minted a refresh token. The UI must render
 * that as "never signed in", never as an inactive-looking zero — a product that
 * has not adopted the account yet is a different fact from one that is idle.
 */
export async function listProducts(db, userId) {
  const { rows } = await db.query(
    `SELECT c.client_id, c.name, c.surface,
            r.path, r.mode, r.credential_id,
            cred.label AS credential_label, cred.key_last4, cred.status AS credential_status,
            (SELECT MAX(t.created_at) FROM oauth_refresh_tokens t
              WHERE t.client_id = c.client_id AND t.user_id = $1) AS last_signed_in
       FROM oauth_clients c
       LEFT JOIN inference_routes r
              ON r.user_id = $1 AND r.surface = c.client_id
       LEFT JOIN user_provider_credentials cred
              ON cred.id = r.credential_id
      WHERE c.is_first_party = TRUE
      ORDER BY c.name`,
    [userId]
  );
  return rows;
}

export async function listRoutes(db, userId) {
  const { rows } = await db.query(
    `SELECT r.surface, r.path, r.mode, r.credential_id, r.updated_at,
            c.label AS credential_label, c.provider AS credential_provider,
            c.key_last4, c.status AS credential_status
       FROM inference_routes r
       LEFT JOIN user_provider_credentials c ON c.id = r.credential_id
      WHERE r.user_id = $1
      ORDER BY (r.surface = '*') DESC, r.surface`,
    [userId]
  );
  return rows;
}

/**
 * ── THE RESOLUTION (spec D2) ─────────────────────────────────────────────────
 *
 *   account default ('*')  →  product override (client_id)  →  request override
 *
 * Absence INHERITS. A product with no row is not "unset"; it takes the account
 * default. That is why "reset to default" is a DELETE and not a value someone
 * has to write correctly.
 *
 * Returns a decision, or throws a typed refusal. 🔴 It NEVER downgrades a byok
 * decision into a premium one — see rule 2 at the top of this file.
 */
/**
 * Providers whose endpoint serves ARBITRARY model ids. For these the
 * credential's own allow-list is the whole rule — the platform catalogue cannot
 * know what a self-hosted or aggregator endpoint serves.
 */
export const PASSTHROUGH_PROVIDERS = new Set(['compatible', 'openrouter', 'azure-openai']);

const MODEL_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:/@-]{0,127}$/;

/** Validate + normalise an allow-list. Throws a typed 400 on bad input. */
export function normalizeModelList(models) {
  if (models == null) return null;
  if (!Array.isArray(models)) throw fail('models_invalid', 'models must be an array of model ids', 400);
  const out = [];
  for (const m of models) {
    const id = String(m ?? '').trim();
    if (!id) continue;
    if (!MODEL_ID_RE.test(id)) throw fail('models_invalid', `not a model id: ${id.slice(0, 40)}`, 400);
    if (!out.includes(id)) out.push(id);
    if (out.length > 64) throw fail('models_invalid', 'at most 64 models per credential', 400);
  }
  return out;
}

export async function setCredentialModels(db, userId, credentialId, models) {
  const list = normalizeModelList(models);
  const { rows } = await db.query(
    `UPDATE user_provider_credentials SET models = $3, updated_at = NOW()
      WHERE id = $2 AND user_id = $1
      RETURNING id, provider, label, models`,
    [userId, credentialId, list],
  );
  if (!rows[0]) throw fail('credential_not_found', 'no such credential', 404);
  return rows[0];
}

/**
 * Can THIS credential serve THIS model? The decision that was missing.
 *
 * 2026-09-17: an account-wide byok default to a DeepSeek key sent claude-sonnet-5
 * to DeepSeek. Routing knew the surface and the path, and nothing about whether
 * the key on the other end could answer. Now:
 *
 *   pass-through provider   -> the credential's allow-list IS the rule.
 *                              No list, or not listed -> does not serve.
 *   first-party provider    -> the catalogue says who serves the model. Same
 *                              provider -> serves; a DIFFERENT provider -> does
 *                              not; UNKNOWN to the catalogue -> serves (the user
 *                              chose this key; the provider will refuse a model
 *                              it does not have, visibly and unbilled, which is
 *                              strictly better than quietly spending credits).
 *                              An allow-list, when present, narrows further.
 *
 * Returns { serves, basis } so the decision can say WHY, never just what.
 */
export function credentialServesModel(cred, model, catalogRow) {
  const id = typeof model === 'string' ? model.trim() : '';
  if (!id) return { serves: true, basis: 'no-model-requested' };
  const list = Array.isArray(cred?.models) ? cred.models : null;
  if (PASSTHROUGH_PROVIDERS.has(cred?.provider)) {
    if (!list || list.length === 0) return { serves: false, basis: 'no-allow-list' };
    return list.includes(id) ? { serves: true, basis: 'allow-list' } : { serves: false, basis: 'not-in-allow-list' };
  }
  if (list && list.length > 0 && !list.includes(id)) return { serves: false, basis: 'not-in-allow-list' };
  const owner = catalogRow?.provider && catalogRow.provider !== 'unknown' ? catalogRow.provider : null;
  if (!owner) return { serves: true, basis: 'catalogue-unknown' };
  return owner === cred?.provider
    ? { serves: true, basis: 'catalogue-match' }
    : { serves: false, basis: 'catalogue-mismatch' };
}

async function catalogRowFor(db, model) {
  const id = typeof model === 'string' ? model.trim() : '';
  if (!id) return null;
  const { rows } = await db.query(
    'SELECT public_id, provider FROM gateway_model_aliases WHERE public_id = $1 AND enabled LIMIT 1',
    [id],
  );
  return rows[0] || null;
}

/** The route rows that apply to a surface: its own override (if any) and the account default. */
async function routeRowsFor(db, userId, surface) {
  const key = surface && String(surface).trim() ? String(surface).trim() : DEFAULT_SURFACE;
  const { rows } = await db.query(
    `SELECT r.surface, r.path, r.mode, r.credential_id,
            c.provider, c.base_url, c.status AS credential_status, c.key_fingerprint, c.models, c.label
       FROM inference_routes r
       LEFT JOIN user_provider_credentials c ON c.id = r.credential_id
      WHERE r.user_id = $1 AND r.surface = ANY($2::text[])`,
    [userId, [key, DEFAULT_SURFACE]]
  );
  return {
    override: rows.find((r) => r.surface === key && key !== DEFAULT_SURFACE) || null,
    accountDefault: rows.find((r) => r.surface === DEFAULT_SURFACE) || null,
  };
}

/**
 * Walk the levels for ONE model. A byok level whose credential cannot serve the
 * requested model DOES NOT APPLY — resolution continues to the next level, and the
 * decision says so. That is not D5's fallback: this request was never a BYOK
 * request for that provider. It is a route naming a key that cannot answer, and
 * pretending otherwise sends the wrong model to the wrong provider (measured:
 * claude-sonnet-5 → DeepSeek → 400). The reason rides on the decision so the
 * caller can surface it; silence is the failure mode.
 *
 * ONE walk, two callers: `resolveInferenceRoute` (a request) and
 * `annotateCatalogueRoutes` (the picker). The picker must show exactly what a
 * request will get — a second copy of this rule is how the two would disagree.
 */
export function chooseRouteLevel({ override, accountDefault }, model, catalogRow) {
  const mismatches = [];
  let chosen = null;
  let reason = 'platform-default';
  for (const [level, row] of [['product-override', override], ['account-default', accountDefault]]) {
    if (!row) continue;
    if (row.path === 'byok' && row.mode !== 'local' && row.credential_id) {
      const fit = credentialServesModel(row, model, catalogRow);
      if (!fit.serves) {
        mismatches.push({ level, surface: row.surface, credentialId: row.credential_id, provider: row.provider, basis: fit.basis });
        continue;
      }
    }
    chosen = row; reason = level; break;
  }
  if (!chosen && mismatches.length) reason = 'provider-mismatch';
  return { chosen, reason, mismatches };
}

export async function resolveInferenceRoute(db, userId, { surface, requestedPath = null, model = null }) {
  const levels = await routeRowsFor(db, userId, surface);
  const catalog = await catalogRowFor(db, model);
  const { chosen, reason: walkedReason, mismatches } = chooseRouteLevel(levels, model, catalog);
  let reason = walkedReason;

  let path = requestedPath || chosen?.path || 'premium';
  if (requestedPath) reason = 'request-override';
  const mismatch = mismatches.length ? { model: model || null, skipped: mismatches } : undefined;

  if (path !== 'byok') {
    return {
      path, mode: 'managed', reason,
      metered: path === 'premium',
      credential: null,
      ...(mismatch ? { mismatch } : {}),
    };
  }

  // ── byok from here down. Every exit is either a usable credential or a typed
  //    refusal. There is no branch that returns premium. ────────────────────────
  if (!byokEnabled()) throw fail('byok_disabled', 'bring-your-own-key is not enabled on this server', 503);

  const mode = chosen?.mode || 'managed';
  if (mode === 'local') {
    // The key never reaches us. We are not the egress and we have nothing to
    // resolve — the product calls the provider itself.
    return { path: 'byok', mode: 'local', reason, metered: false, credential: null };
  }

  if (!chosen?.credential_id) {
    if (mismatches.length) {
      const m = mismatches[0];
      throw fail('byok_provider_mismatch', `the key routed for this product (${m.provider}) cannot serve ${model}`, 409);
    }
    throw fail('byok_credential_missing', 'no key is configured for this product', 409);
  }
  if (chosen.credential_status === 'revoked') throw fail('byok_credential_revoked', 'the key for this product was revoked', 409);
  if (chosen.credential_status !== 'active') throw fail('byok_credential_invalid', 'the key for this product was rejected by the provider', 409);

  return {
    path: 'byok',
    mode: 'managed',
    reason,
    metered: false, // spec D4: never money. Usage is still recorded by the caller.
    credential: {
      id: chosen.credential_id,
      provider: chosen.provider,
      fingerprint: chosen.key_fingerprint,
      baseUrl: chosen.base_url || PROVIDERS[chosen.provider]?.defaultBase || null,
    },
    // A level that was skipped on the way here is part of the decision too —
    // "your Pixel override was ignored for this model" must be sayable.
    ...(mismatch ? { mismatch } : {}),
  };
}

/**
 * What the PICKER should show — every model the gateway serves plus every model the
 * account's own keys make reachable, each stamped with the route a request for it
 * would actually take.
 *
 * 2026-09-18: a DeepSeek key was stored and routed account-wide, `deepseek-chat`
 * answered on it over the API — and the web chat never listed it, because the picker
 * came from the gateway catalogue alone and DeepSeek is not a gateway provider. A
 * BYOK route is a ROUTING rule; nothing made it a CATALOGUE entry. Open WebUI,
 * LibreChat and OpenRouter's BYOK all list a connected provider's models beside the
 * platform's; so do we now, derived from the same walk a request uses:
 *
 *   pass-through key (compatible / openrouter / azure) -> its allow-list IS its model
 *     list (routing serves nothing else, so nothing else is honest to show);
 *   first-party key (openai / anthropic / google)      -> the gateway's models of that
 *     provider now route to the key and are stamped so.
 *
 * No provider is called: what a key CAN reach is not what the router WILL serve,
 * and the picker is a promise about the latter. Returns
 *   { routes: Map<modelId, {path, mode?, reason, credential?}>, extra: [{ id, credential }] }
 * where `extra` are allow-listed models the gateway does not carry.
 */
const MODEL_ALIASES_CACHE_MS = 60 * 1000;
let modelAliasesCache = { at: 0, map: null };

async function loadEnabledModelAliases(db) {
  const now = Date.now();
  if (process.env.NODE_ENV === 'production' && modelAliasesCache.map && (now - modelAliasesCache.at) < MODEL_ALIASES_CACHE_MS) {
    return modelAliasesCache.map;
  }
  const { rows } = await db.query('SELECT public_id, provider FROM gateway_model_aliases WHERE enabled');
  const map = new Map();
  for (const row of rows) map.set(row.public_id, row);
  if (process.env.NODE_ENV === 'production') modelAliasesCache = { at: now, map };
  return map;
}

export async function annotateCatalogueRoutes(db, userId, { surface, modelIds }) {
  const ids = Array.from(new Set((modelIds || []).map((m) => String(m || '').trim()).filter(Boolean)));
  const routes = new Map();
  const extra = [];
  if (!byokEnabled()) return { routes, extra };

  const levels = await routeRowsFor(db, userId, surface);
  if (!levels.override && !levels.accountDefault) return { routes, extra };
  const routedKeys = [levels.override, levels.accountDefault]
    .filter((r) => r && r.path === 'byok' && r.mode !== 'local' && r.credential_id && r.credential_status === 'active');

  // allow-listed models the gateway does not carry are candidates too
  const candidates = new Set(ids);
  for (const r of routedKeys) for (const m of Array.isArray(r.models) ? r.models : []) candidates.add(m);
  const all = Array.from(candidates);

  const catalog = all.length ? await loadEnabledModelAliases(db) : new Map();

  const describe = (row) => ({
    id: row.credential_id,
    provider: row.provider,
    label: row.label || row.provider,
    baseUrl: row.base_url || null,
    status: row.credential_status,
  });
  const known = new Set(ids);
  for (const id of all) {
    const { chosen, reason } = chooseRouteLevel(levels, id, catalog.get(id) || null);
    let entry;
    if (chosen?.path === 'byok' && chosen.mode === 'local') entry = { path: 'byok', mode: 'local', reason };
    else if (chosen?.path === 'byok' && chosen.credential_id) entry = { path: 'byok', mode: 'managed', reason, credential: describe(chosen) };
    else entry = { path: 'premium', reason };
    routes.set(id, entry);
    if (!known.has(id) && entry.path === 'byok' && entry.credential) extra.push({ id, credential: entry.credential });
  }
  return { routes, extra };
}

/**
 * Decrypt for one outbound call. The ONLY function here that yields plaintext,
 * and it never returns it — the caller receives the result of `use(secret)`.
 *
 * Written this way on purpose: a function that RETURNED the secret would be
 * copied into a route handler within a week.
 */
export async function useCredential(db, userId, credentialId, use, { touch = true } = {}) {
  const { rows } = await db.query(
    `SELECT id, provider, secret_encrypted, base_url, status
       FROM user_provider_credentials
      WHERE id = $1 AND user_id = $2`,
    [credentialId, userId]
  );
  const row = rows[0];
  if (!row) throw fail('byok_credential_missing', 'no such credential', 409);
  if (row.status !== 'active') throw fail('byok_credential_invalid', `that key is ${row.status}`, 409);

  const secret = decrypt(row.secret_encrypted);
  try {
    return await use({ secret, provider: row.provider, baseUrl: row.base_url });
  } finally {
    // Best-effort touch; a failed timestamp must never fail the user's request.
    if (touch) db.query(`UPDATE user_provider_credentials SET last_used_at = NOW() WHERE id = $1`, [row.id]).catch(() => {});
  }
}

/** Account-scoped discovery, without changing routes, model restrictions or key status. */
export async function discoverCredentialModels(db, userId, credentialId) {
  const { rows } = await db.query(
    'SELECT id, provider, models FROM user_provider_credentials WHERE id=$1 AND user_id=$2',
    [credentialId, userId],
  );
  if (!rows[0]) throw fail('credential_not_found', 'No such provider key', 404);
  const result = await useCredential(db, userId, credentialId, fetchProviderModels, { touch: false });
  const restricted = Array.isArray(rows[0].models) && rows[0].models.length > 0;
  const passthrough = PASSTHROUGH_PROVIDERS.has(rows[0].provider);
  return {
    credential_id: credentialId, source: 'provider_catalog', checked_at: new Date().toISOString(),
    complete: result.complete,
    models: result.models.map(model => ({ ...model,
      allowed_by_key: restricted ? rows[0].models.includes(model.id) : !passthrough,
    })),
  };
}

/**
 * The provider told us the key is bad. Mark it invalid so we stop trying.
 *
 * 🔴 This STOPS requests. It does not re-route them. See rule 2.
 */
export async function markCredentialInvalid(db, credentialId) {
  await db.query(
    `UPDATE user_provider_credentials SET status = 'invalid', updated_at = NOW()
      WHERE id = $1 AND status = 'active'`,
    [credentialId]
  );
}

export default {
  DEFAULT_SURFACE, SUPPORTED_PROVIDERS, byokEnabled, fingerprint,
  verifyCredential, createCredential, listCredentials, revokeCredential, deleteCredential, annotateCatalogueRoutes, chooseRouteLevel,
  setRoute, clearRoute, listRoutes, listProducts, resolveInferenceRoute, useCredential, markCredentialInvalid,
};
