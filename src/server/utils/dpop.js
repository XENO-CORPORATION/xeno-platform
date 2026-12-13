import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { aliasSiteOrigins } from '../config/hosts.js';

const PROOF_TTL_SEC = 120;
const CLOCK_SKEW_SEC = 60;
const REPLAY_SWEEP_INTERVAL_MS = 60_000;
const PRIVATE_JWK_FIELDS = ['d', 'p', 'q', 'dp', 'dq', 'qi', 'oth', 'k'];

let lastReplaySweepAt = 0;
let replaySweepInFlight = false;

function maybeSweepExpiredReplays(db) {
  const now = Date.now();
  if (replaySweepInFlight || now - lastReplaySweepAt < REPLAY_SWEEP_INTERVAL_MS) return;
  lastReplaySweepAt = now;
  replaySweepInFlight = true;
  Promise.resolve()
    .then(() => db.query('DELETE FROM oauth_dpop_replays WHERE expires_at <= now()'))
    .catch(() => {})
    .finally(() => { replaySweepInFlight = false; });
}

function invalid(description) {
  const error = new Error(description);
  error.oauthError = 'invalid_dpop_proof';
  error.statusCode = 400;
  return error;
}

export function publicJwk(jwk) {
  if (!jwk || typeof jwk !== 'object' || Array.isArray(jwk)) throw invalid('public JWK required');
  for (const field of PRIVATE_JWK_FIELDS) {
    if (jwk[field] !== undefined) throw invalid('private JWK material forbidden');
  }
  if (jwk.kty !== 'EC' || jwk.crv !== 'P-256' || !jwk.x || !jwk.y) {
    throw invalid('only public P-256 EC keys are accepted');
  }
  return { kty: 'EC', crv: 'P-256', x: String(jwk.x), y: String(jwk.y) };
}

export function jwkThumbprint(jwk) {
  const canonical = publicJwk(jwk);
  const json = JSON.stringify({ crv: canonical.crv, kty: canonical.kty, x: canonical.x, y: canonical.y });
  return crypto.createHash('sha256').update(json).digest('base64url');
}

export function normalizeHtu(value) {
  let url;
  try { url = new URL(value); } catch { throw invalid('invalid htu'); }
  if (url.protocol !== 'https:') throw invalid('DPoP htu must use https');
  url.hash = '';
  url.search = '';
  url.username = '';
  url.password = '';
  url.hostname = url.hostname.toLowerCase();
  if (url.port === '443') url.port = '';
  return url.toString();
}

export function accessTokenHash(accessToken) {
  return crypto.createHash('sha256').update(String(accessToken)).digest('base64url');
}

/**
 * RFC 9449 §4.3: htu must be the URI of the request. This provider answers on its issuer origin AND on each
 * configured alias site origin (XENO_ALIAS_SITE_ORIGINS — the same backend behind both hosts, rebrand plan
 * §3.1), while callers build the expected URI from the issuer. A proof made for the same path on an alias
 * origin is therefore the URI of the request and is accepted; any other origin or path is still refused.
 * Without this no client can move to xenosystem.ai before the issuer flips (owner, 2026-10-24).
 * @param {string} claimed normalized htu from the proof @param {string} expected normalized URI built from the issuer
 */
export function htuMatches(claimed, expected) {
  if (claimed === expected) return true;
  const want = new URL(expected), got = new URL(claimed);
  if (got.pathname !== want.pathname) return false;
  return aliasSiteOrigins().some((origin) => { try { return new URL(origin).origin === got.origin; } catch { return false; } });
}

/** Validate and atomically consume one RFC 9449 proof. */
export async function verifyDpopProof(db, {
  proof,
  method,
  url,
  accessToken = null,
  requiredJkt = null,
  nonce = null,
}) {
  if (!proof || typeof proof !== 'string') throw invalid('DPoP proof required');
  const decoded = jwt.decode(proof, { complete: true });
  const header = decoded?.header;
  if (!header || header.typ !== 'dpop+jwt' || header.alg !== 'ES256' || !header.jwk) {
    throw invalid('invalid DPoP JOSE header');
  }
  const jwk = publicJwk(header.jwk);
  const jkt = jwkThumbprint(jwk);
  if (requiredJkt && jkt !== requiredJkt) throw invalid('DPoP key does not match sender constraint');

  let claims;
  try {
    claims = jwt.verify(proof, crypto.createPublicKey({ key: jwk, format: 'jwk' }), { algorithms: ['ES256'] });
  } catch {
    throw invalid('invalid DPoP signature');
  }
  const now = Math.floor(Date.now() / 1000);
  if (!claims.jti || typeof claims.jti !== 'string') throw invalid('DPoP jti required');
  if (!Number.isInteger(claims.iat) || claims.iat < now - PROOF_TTL_SEC - CLOCK_SKEW_SEC || claims.iat > now + CLOCK_SKEW_SEC) {
    throw invalid('DPoP iat outside acceptance window');
  }
  const htm = String(method || '').toUpperCase();
  if (claims.htm !== htm) throw invalid('DPoP htm mismatch');
  const htu = normalizeHtu(url);
  if (!htuMatches(normalizeHtu(claims.htu), htu)) throw invalid('DPoP htu mismatch');
  if (accessToken && claims.ath !== accessTokenHash(accessToken)) throw invalid('DPoP ath mismatch');
  if (!accessToken && claims.ath !== undefined) throw invalid('unexpected DPoP ath');
  if (nonce !== null && claims.nonce !== nonce) throw invalid('DPoP nonce mismatch');

  try {
    const inserted = await db.query(
      `INSERT INTO oauth_dpop_replays (jkt, jti, htm, htu, expires_at)
       VALUES ($1,$2,$3,$4, now() + interval '${PROOF_TTL_SEC + CLOCK_SKEW_SEC} seconds')
       ON CONFLICT (jkt, jti) DO UPDATE
         SET htm = EXCLUDED.htm, htu = EXCLUDED.htu, expires_at = EXCLUDED.expires_at
         WHERE oauth_dpop_replays.expires_at <= now()
       RETURNING jti`,
      [jkt, claims.jti, htm, htu],
    );
    if (inserted && inserted.rowCount === 0) throw invalid('DPoP proof replayed');
    maybeSweepExpiredReplays(db);
  } catch (error) {
    if (error?.code === '23505') throw invalid('DPoP proof replayed');
    throw error;
  }
  return { claims, jkt, jwk };
}
