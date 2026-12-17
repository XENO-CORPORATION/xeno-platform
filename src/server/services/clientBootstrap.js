/**
 * Unified Client Startup Bootstrap + Signed Offline-Resilient Lease (`xeno.passport.v1`).
 *
 * Collapses the 6-8 startup requests XENO desktop/CLI/web clients previously fired on boot
 * (identity, plan/entitlements, quota/balance, spend caps, workspaces, version policy,
 * endpoints/JWKS discovery) into ONE ETag-cached `GET /api/v2/client/bootstrap` handshake.
 *
 * Industry-standard upgrade over single-point-of-failure startup RPCs (e.g. Google's
 * blocking `loadCodeAssist`):
 *  - Every authenticated, active account receives an ES256-signed `xeno.passport.v1+jwt`
 *    lease signed by the platform's canonical OIDC key (`/api/oauth2/jwks`).
 *  - Distinct `typ: 'xeno.passport.v1+jwt'` and `aud: 'xeno-client-passport'` prevent
 *    cross-token confusion (a passport can NEVER be accepted as an OIDC access token).
 *  - Clients verify the passport offline against cached JWKS and stay functional across
 *    transient DNS/TLS/control-plane outages until `grace_until`, refreshing silently in
 *    the background after `refresh_after` without blocking startup.
 *  - Suspended or erased accounts NEVER receive a passport; downstream subsystems
 *    (version policy, quota, spend caps, workspaces) degrade independently so a single
 *    subsystem hiccup cannot brick startup.
 */
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import {
  apiOrigin,
  issuerForHost,
  knownIssuers,
  mailDomain,
  publicSiteOrigin,
  updatesOrigin,
} from '../config/hosts.js';
import { getSigningKey, getKeyByKid } from '../utils/oidcProvider.js';
import { normalizeLinkedSurfaces } from '../utils/linkedSurfaces.js';
import { getBalanceV2, listSpendCaps } from '../utils/creditLedgerV2.js';
import { identifyClient, loadPolicies, evaluateClient } from './clientVersion.js';
import { canonicalPlan, entitlementsFor, getPlan } from './accountPlan.js';
import { isActivated } from './accountActivation.js';
import { accountQuotaView, prepareAccountQuota } from './usageCreditsService.js';

export const PASSPORT_SCHEMA = 'xeno.passport.v1';
export const PASSPORT_TYP = 'xeno.passport.v1+jwt';
export const PASSPORT_AUDIENCE = 'xeno-client-passport';
export const BOOTSTRAP_SCHEMA = 'xeno.client.bootstrap.v2';

const VALID_CHANNELS = new Set(['stable', 'beta', 'daily']);
const MIN_PASSPORT_TTL_SEC = 300;
const MAX_PASSPORT_TTL_SEC = 7 * 24 * 3600;
const PAID_DEFAULT_TTL_SEC = 24 * 3600;
const FREE_DEFAULT_TTL_SEC = 6 * 3600;
const PAID_DEFAULT_GRACE_SEC = 72 * 3600;
const FREE_DEFAULT_GRACE_SEC = 24 * 3600;
const PASSPORT_REFRESH_WINDOW_SEC = 2 * 3600;

function trimOrigin(raw, fallback) {
  const s = typeof raw === 'string' ? raw.trim().replace(/\/+$/, '') : '';
  return s || fallback;
}

/** Normalize release channel from query or header; unknown values fall back to 'stable'. */
export function resolveReleaseChannel(req) {
  const raw = String(
    req?.query?.channel
    || req?.headers?.['x-xeno-channel']
    || 'stable',
  ).trim().toLowerCase();
  return VALID_CHANNELS.has(raw) ? raw : 'stable';
}

/** Build the canonical ecosystem endpoint map for a request host. */
export function buildEndpoints(host) {
  const site = publicSiteOrigin();
  const iss = issuerForHost(host);
  const api = apiOrigin();
  const updates = updatesOrigin();
  return {
    site,
    issuer: iss,
    jwks: `${iss}/api/oauth2/jwks`,
    oidcDiscovery: `${iss}/api/oauth2/.well-known/openid-configuration`,
    bootstrap: `${site}/api/v2/client/bootstrap`,
    api,
    updates,
    creator: trimOrigin(process.env.XENO_CREATOR_ORIGIN, 'https://creator.xenosystem.ai'),
    clip: trimOrigin(process.env.XENO_CLIP_ORIGIN, 'https://clip.xenosystem.ai'),
    cinema: trimOrigin(process.env.XENO_CINEMA_ORIGIN, 'https://cinema.xenosystem.ai'),
    post: trimOrigin(process.env.XENO_POST_ORIGIN, 'https://post.xenosystem.ai'),
    compute: trimOrigin(process.env.XENO_COMPUTE_ORIGIN, 'https://compute.xenosystem.ai'),
    chat: trimOrigin(process.env.XENO_CHAT_ORIGIN, 'https://chat.xenosystem.ai'),
    storage: trimOrigin(process.env.XENO_STORAGE_ORIGIN, 'https://storage.xenosystem.ai'),
    depot: trimOrigin(process.env.XENO_DEPOT_ORIGIN, 'https://depot.xenosystem.ai'),
    tasks: trimOrigin(process.env.XENO_TASKS_ORIGIN, 'https://tasks.xenosystem.ai'),
    mailDomain: mailDomain(),
  };
}

/** Evaluate client identity + version floor without ever throwing. */
export async function resolveClientSection(db, req, channel) {
  const identity = identifyClient(req);
  let policies = new Map();
  let policyDegraded = false;
  try {
    if (db) policies = await loadPolicies(db);
  } catch {
    policyDegraded = true;
  }
  const verdict = evaluateClient(identity, policies);
  const p = identity ? policies.get(identity.product) : null;
  const product = identity?.product || null;
  const updates = updatesOrigin();
  return {
    identified: Boolean(identity),
    product,
    version: identity?.version || null,
    via: identity?.source || null,
    supported: Boolean(verdict.ok),
    outdated: Boolean(verdict.outdated),
    minSupported: p?.min_supported || null,
    minRecommended: p?.min_recommended || null,
    message: p?.message || null,
    updatePath: product ? `/product/${product}/download` : null,
    updateUrl: product ? `${publicSiteOrigin()}/product/${product}/download` : null,
    updateFeedUrl: product ? `${updates}/${product}/${channel}/latest.yml` : `${updates}/${channel}/latest.yml`,
    policyDegraded,
  };
}

function resolvePassportLifetimes(planName) {
  const isPaid = planName && planName !== 'free';
  const envTtl = Number(process.env.XENO_PASSPORT_TTL_SEC);
  const defaultTtl = isPaid ? PAID_DEFAULT_TTL_SEC : FREE_DEFAULT_TTL_SEC;
  const ttlSec = Number.isFinite(envTtl) && envTtl > 0
    ? Math.max(MIN_PASSPORT_TTL_SEC, Math.min(MAX_PASSPORT_TTL_SEC, Math.floor(envTtl)))
    : defaultTtl;

  const envGrace = Number(process.env.XENO_PASSPORT_GRACE_SEC);
  const defaultGrace = isPaid ? PAID_DEFAULT_GRACE_SEC : FREE_DEFAULT_GRACE_SEC;
  const rawGrace = Number.isFinite(envGrace) && envGrace > 0 ? Math.floor(envGrace) : defaultGrace;
  const graceSec = Math.max(ttlSec, Math.min(14 * 24 * 3600, rawGrace));

  return { ttlSec, graceSec };
}

/** Deterministic SHA-256 digest of the stable bootstrap payload (excludes timestamps/jti). */
export function computeBootstrapStateHash(stableState) {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(stableState))
    .digest('hex')
    .slice(0, 32);
}

/** Check whether an If-None-Match header matches the current ETag. */
export function etagMatches(ifNoneMatchHeader, currentEtag) {
  if (!ifNoneMatchHeader || !currentEtag) return false;
  const norm = (v) => String(v).trim().replace(/^W\//i, '');
  const target = norm(currentEtag);
  return String(ifNoneMatchHeader)
    .split(',')
    .some((part) => {
      const p = part.trim();
      return p === '*' || norm(p) === target;
    });
}

/**
 * Mint an ES256-signed `xeno.passport.v1+jwt` offline lease bound to the account's
 * current canonical plan, entitlements, activation state, and bootstrap state hash.
 */
export async function mintClientPassport(db, {
  user,
  plan,
  planStatus,
  entitlements,
  activated,
  channel,
  product,
  clientSupported,
  stateHash,
  host,
  nowSec = Math.floor(Date.now() / 1000),
}) {
  if (!user || !user.id) throw new Error('mintClientPassport requires an authenticated user');
  if (user.suspended_at || user.status === 'suspended' || user.status === 'deleted') {
    throw new Error('refusing to mint passport for inactive or suspended account');
  }
  const key = await getSigningKey(db);
  const iss = issuerForHost(host);
  const { ttlSec, graceSec } = resolvePassportLifetimes(plan);
  const exp = nowSec + ttlSec;
  const refreshAfter = nowSec + Math.max(60, Math.floor(ttlSec / 3));
  const graceUntil = nowSec + graceSec;

  const claims = {
    schema: PASSPORT_SCHEMA,
    sub: String(user.id),
    jti: crypto.randomUUID(),
    iat: nowSec,
    nbf: nowSec,
    exp,
    refresh_after: refreshAfter,
    grace_until: graceUntil,
    plan,
    plan_status: planStatus,
    entitlements,
    activated: Boolean(activated),
    email_verified: Boolean(user.email_verified),
    channel,
    product: product || null,
    client_supported: Boolean(clientSupported),
    state_hash: stateHash,
  };

  const token = jwt.sign(claims, key.privatePem, {
    algorithm: key.alg,
    keyid: key.kid,
    issuer: iss,
    audience: PASSPORT_AUDIENCE,
    header: { typ: PASSPORT_TYP, kid: key.kid, alg: key.alg },
  });

  return {
    schema: PASSPORT_SCHEMA,
    token,
    kid: key.kid,
    alg: key.alg,
    jwksUri: `${iss}/api/oauth2/jwks`,
    issuedAt: new Date(nowSec * 1000).toISOString(),
    refreshAfter: new Date(refreshAfter * 1000).toISOString(),
    expiresAt: new Date(exp * 1000).toISOString(),
    graceUntil: new Date(graceUntil * 1000).toISOString(),
    expiresAtUnix: exp,
    graceUntilUnix: graceUntil,
  };
}

function verifyPassportWithPublicKey(token, publicKey, expectedAlg, {
  expectedIssuers = knownIssuers(),
  nowSec = Math.floor(Date.now() / 1000),
  allowGrace = false,
} = {}) {
  if (!token || typeof token !== 'string') return { valid: false, reason: 'missing_token' };
  const decoded = jwt.decode(token, { complete: true });
  if (!decoded || !decoded.header || !decoded.payload) return { valid: false, reason: 'malformed_token' };
  if (decoded.header.typ !== PASSPORT_TYP) return { valid: false, reason: 'wrong_typ' };
  if (!['ES256', 'RS256'].includes(decoded.header.alg) || decoded.header.alg !== expectedAlg) {
    return { valid: false, reason: 'alg_mismatch' };
  }

  let payload;
  try {
    payload = jwt.verify(token, publicKey, {
      algorithms: [expectedAlg],
      audience: PASSPORT_AUDIENCE,
      issuer: expectedIssuers,
      ignoreExpiration: true, // checked explicitly below for active vs offline_grace windows
      ignoreNotBefore: true,
    });
  } catch (err) {
    return { valid: false, reason: 'invalid_signature_or_claims', detail: err.message };
  }

  if (payload.schema !== PASSPORT_SCHEMA) return { valid: false, reason: 'wrong_schema' };
  if (typeof payload.nbf === 'number' && nowSec + 30 < payload.nbf) {
    return { valid: false, reason: 'not_yet_valid' };
  }
  const exp = Number(payload.exp || 0);
  const graceUntil = Number(payload.grace_until || exp);
  const refreshAfter = Number(payload.refresh_after || exp);

  if (nowSec < exp) {
    return {
      valid: true,
      mode: 'active',
      degraded: false,
      shouldRefresh: nowSec >= refreshAfter,
      payload,
      header: decoded.header,
    };
  }
  if (allowGrace && nowSec < graceUntil) {
    return {
      valid: true,
      mode: 'offline_grace',
      degraded: true,
      shouldRefresh: true,
      payload,
      header: decoded.header,
    };
  }
  return { valid: false, reason: 'expired', exp, graceUntil };
}

/**
 * Pure offline verifier for SDKs and clients using ONLY cached `/api/oauth2/jwks` JSON.
 */
export function verifyClientPassportWithJwks(token, jwksDoc, opts = {}) {
  const decoded = jwt.decode(String(token || ''), { complete: true });
  if (!decoded || !decoded.header?.kid) return { valid: false, reason: 'missing_kid' };
  const keys = Array.isArray(jwksDoc?.keys) ? jwksDoc.keys : [];
  const jwk = keys.find((k) => k && k.kid === decoded.header.kid);
  if (!jwk) return { valid: false, reason: 'unknown_kid' };
  let publicKey;
  try {
    publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });
  } catch (err) {
    return { valid: false, reason: 'invalid_jwk', detail: err.message };
  }
  return verifyPassportWithPublicKey(token, publicKey, jwk.alg || decoded.header.alg, opts);
}

/**
 * Server-side verifier resolving the signing key from `oidc_signing_keys` by `kid`.
 */
export async function verifyClientPassport(db, token, opts = {}) {
  const decoded = jwt.decode(String(token || ''), { complete: true });
  if (!decoded || !decoded.header?.kid) return { valid: false, reason: 'missing_kid' };
  const key = await getKeyByKid(db, decoded.header.kid);
  if (!key) return { valid: false, reason: 'unknown_kid' };
  return verifyPassportWithPublicKey(token, key.publicKey, key.alg, opts);
}

async function resolveAccountBundle(db, user) {
  const u = user;
  const domain = mailDomain();
  const handle = String(u.username || '').toLowerCase();
  let xenoAddress = null;
  let linkedSurfaces = [];
  let workspaceActivated = false;
  let activated = false;

  const [linksRes, userFlagsRes, reservedRes, actRes] = await Promise.allSettled([
    db.query('SELECT DISTINCT source_system FROM external_identity_links WHERE platform_user_id = $1', [u.id]),
    db.query('SELECT workspace_activated_at, role, email_verified, display_name, avatar_url, suspended_at FROM users WHERE id = $1', [u.id]),
    /^[a-z0-9](?:[a-z0-9]|[._-](?![._-])){1,30}[a-z0-9]$/.test(handle)
      ? db.query('SELECT 1 FROM reserved_handles WHERE handle = $1', [handle])
      : Promise.resolve({ rows: [{ reserved: true }] }),
    isActivated(db, u.id),
  ]);

  if (linksRes.status === 'fulfilled') {
    linkedSurfaces = normalizeLinkedSurfaces(linksRes.value.rows);
  }
  const dbUser = userFlagsRes.status === 'fulfilled' ? userFlagsRes.value.rows[0] : null;
  if (dbUser?.suspended_at) {
    const err = new Error('This account has been suspended');
    err.code = 'account_suspended';
    throw err;
  }
  workspaceActivated = Boolean(dbUser?.workspace_activated_at);
  if (reservedRes.status === 'fulfilled' && reservedRes.value.rows.length === 0 && handle) {
    xenoAddress = `${handle}@${domain}`;
  }
  if (actRes.status === 'fulfilled') {
    activated = Boolean(actRes.value);
  }

  return {
    account: {
      id: String(u.id),
      email: u.email || null,
      username: u.username ?? null,
      xenoAddress,
      displayName: dbUser?.display_name ?? u.display_name ?? null,
      avatarUrl: dbUser?.avatar_url ?? u.avatar_url ?? null,
      emailVerified: Boolean(dbUser?.email_verified ?? u.email_verified ?? false),
      activated,
      workspaceActivated,
      role: dbUser?.role || u.role || 'user',
      linkedSurfaces,
    },
    activated,
  };
}

async function resolveBillingBundle(db, userId) {
  let balance = null;
  let quota = null;
  let spendCaps = [];
  const degraded = [];

  try {
    const subject = await prepareAccountQuota(db, userId);
    const [balRes, quotaRes, capsRes] = await Promise.allSettled([
      getBalanceV2(db, subject.userId),
      accountQuotaView(db, userId),
      listSpendCaps(db, userId),
    ]);
    if (balRes.status === 'fulfilled') balance = balRes.value;
    else degraded.push({ subsystem: 'balance', code: balRes.reason?.code || 'unavailable' });

    if (quotaRes.status === 'fulfilled') quota = quotaRes.value;
    else degraded.push({ subsystem: 'quota', code: quotaRes.reason?.code || 'unavailable' });

    if (capsRes.status === 'fulfilled') spendCaps = capsRes.value;
    else degraded.push({ subsystem: 'spendCaps', code: capsRes.reason?.code || 'unavailable' });
  } catch (err) {
    // e.g. EMAIL_UNVERIFIED or temporary ledger error: never brick client startup
    degraded.push({ subsystem: 'quota_prepare', code: err?.code || 'unavailable' });
    const [quotaRes, capsRes] = await Promise.allSettled([
      accountQuotaView(db, userId),
      listSpendCaps(db, userId),
    ]);
    if (quotaRes.status === 'fulfilled') quota = quotaRes.value;
    if (capsRes.status === 'fulfilled') spendCaps = capsRes.value;
  }

  return { balance, quota, spendCaps, degraded };
}

async function resolveWorkspaces(db, userId) {
  try {
    const r = await db.query(
      `SELECT w.id, w.name, w.slug, w.kind, MIN(rt.relation) AS relation
         FROM workspaces w
         JOIN relationship_tuples rt
           ON rt.object_type = 'workspace' AND rt.object_id = w.id::text
          AND rt.subject_type = 'user' AND rt.subject_id = $1
        WHERE w.status = 'active'
        GROUP BY w.id, w.name, w.slug, w.kind, w.created_at
        ORDER BY w.created_at ASC
        LIMIT 50`,
      [String(userId)],
    );
    return r.rows.map((w) => ({
      id: String(w.id),
      name: w.name,
      slug: w.slug || null,
      kind: w.kind || 'personal',
      relation: w.relation || 'member',
    }));
  } catch {
    return [];
  }
}

/**
 * Build the complete bootstrap response payload + strong ETag + optional signed passport.
 * If `ifNoneMatch` matches the state hash and the caller's existing passport is not within
 * `PASSPORT_REFRESH_WINDOW_SEC` of expiry (and `forceRefresh` is false), signals `notModified: true`
 * so the route can answer `304 Not Modified` without re-signing.
 */
export async function buildClientBootstrap(db, req, {
  user = null,
  auth = null,
  forceRefresh = false,
  nowSec = Math.floor(Date.now() / 1000),
} = {}) {
  const host = req?.headers?.host;
  const channel = resolveReleaseChannel(req);
  const endpoints = buildEndpoints(host);
  const client = await resolveClientSection(db, req, channel);
  const release = {
    channel,
    updateFeedUrl: client.updateFeedUrl,
  };

  if (!user) {
    const stableState = {
      schema: BOOTSTRAP_SCHEMA,
      authenticated: false,
      client,
      release,
      endpoints,
    };
    const stateHash = computeBootstrapStateHash(stableState);
    const etag = `"xeno-bs-${stateHash}"`;
    const notModified = !forceRefresh && etagMatches(req?.headers?.['if-none-match'], etag);
    return {
      notModified,
      etag,
      stateHash,
      authenticated: false,
      payload: {
        ...stableState,
        serverTime: new Date(nowSec * 1000).toISOString(),
        account: null,
        plan: null,
        entitlements: null,
        billing: null,
        workspaces: [],
        passport: null,
      },
    };
  }

  const [acctBundle, planRaw, billing, workspaces] = await Promise.all([
    resolveAccountBundle(db, user),
    getPlan(db, user.id).catch(() => ({ plan: 'free', status: 'free', currentPeriodEnd: null })),
    resolveBillingBundle(db, user.id),
    resolveWorkspaces(db, user.id),
  ]);

  const resolvedPlan = canonicalPlan(planRaw.plan || 'free');
  const entitlements = entitlementsFor(resolvedPlan);
  const planSection = {
    plan: planRaw.plan || 'free',
    canonical: resolvedPlan,
    status: planRaw.status || 'free',
    currentPeriodEnd: planRaw.currentPeriodEnd ? new Date(planRaw.currentPeriodEnd).toISOString() : null,
  };

  const stableState = {
    schema: BOOTSTRAP_SCHEMA,
    authenticated: true,
    authKind: auth?.kind || 'session',
    client,
    release,
    endpoints,
    account: acctBundle.account,
    plan: planSection,
    entitlements,
    billing,
    workspaces,
  };
  const stateHash = computeBootstrapStateHash(stableState);
  const etag = `"xeno-bs-${stateHash}"`;

  const clientPassportExp = Number(req?.headers?.['x-xeno-passport-exp'] || 0);
  const passportStillFresh = !clientPassportExp || (clientPassportExp - nowSec) > PASSPORT_REFRESH_WINDOW_SEC;
  const notModified = !forceRefresh && passportStillFresh && etagMatches(req?.headers?.['if-none-match'], etag);

  if (notModified) {
    return { notModified: true, etag, stateHash, authenticated: true, payload: null };
  }

  let passport = null;
  let passportError = null;
  try {
    passport = await mintClientPassport(db, {
      user: { ...user, email_verified: acctBundle.account.emailVerified },
      plan: resolvedPlan,
      planStatus: planSection.status,
      entitlements,
      activated: acctBundle.activated,
      channel,
      product: client.product,
      clientSupported: client.supported,
      stateHash,
      host,
      nowSec,
    });
  } catch (err) {
    passportError = err.message;
    console.error('[clientBootstrap] passport mint failed:', err.message);
  }

  return {
    notModified: false,
    etag,
    stateHash,
    authenticated: true,
    payload: {
      ...stableState,
      serverTime: new Date(nowSec * 1000).toISOString(),
      passport,
      ...(passportError ? { passportDegraded: true } : {}),
    },
  };
}
