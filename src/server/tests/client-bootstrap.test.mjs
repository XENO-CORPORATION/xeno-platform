/**
 * Tests for Unified Client Startup Bootstrap (`GET /api/v2/client/bootstrap`)
 * and ES256-signed offline-resilient lease (`xeno.passport.v1`).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import v2ClientBootstrapRoutes from '../routes/v2ClientBootstrapRoutes.js';
import {
  BOOTSTRAP_SCHEMA,
  PASSPORT_AUDIENCE,
  PASSPORT_SCHEMA,
  PASSPORT_TYP,
  buildClientBootstrap,
  mintClientPassport,
  resolveReleaseChannel,
  verifyClientPassport,
  verifyClientPassportWithJwks,
} from '../services/clientBootstrap.js';
import { requireSupportedClient } from '../middleware/requireSupportedClient.js';
import { invalidatePolicyCache } from '../services/clientVersion.js';
import { knownIssuers, issuerForHost } from '../config/hosts.js';

function makeEcSigningKey() {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const kid = crypto.randomBytes(8).toString('hex');
  const privatePem = privateKey.export({ type: 'pkcs8', format: 'pem' });
  const jwk = publicKey.export({ format: 'jwk' });
  const publicJwk = { ...jwk, kid, use: 'sig', alg: 'ES256' };
  return { kid, alg: 'ES256', privatePem, publicJwk };
}

// One shared EC key across tests so oidcProvider's module-level key cache stays aligned with fake DB kid lookups.
const SHARED_KEY = makeEcSigningKey();

function makeFakeDb({
  key,
  policies = [],
  userRow = { workspace_activated_at: '2026-10-01T00:00:00Z', role: 'user', email_verified: true, display_name: 'Ada Lovelace', avatar_url: null, suspended_at: null },
  planRow = { plan: 'pro', status: 'active', current_period_end: '2027-01-01T00:00:00Z' },
  activated = true,
  workspaces = [{ id: 'ws-1', name: 'Personal', slug: 'personal', kind: 'personal', relation: 'owner' }],
  linkedSurfaces = [{ source_system: 'xeno_hub' }, { source_system: 'xeno_creator' }],
  failBilling = false,
} = {}) {
  return {
    previewReadOnly: true,
    async query(sql, params = []) {
      const s = String(sql);
      if (s.includes('FROM oidc_signing_keys WHERE active = true')) {
        return { rows: [{ kid: key.kid, alg: key.alg, private_pem: key.privatePem, public_jwk: key.publicJwk }] };
      }
      if (s.includes('FROM oidc_signing_keys WHERE kid = $1')) {
        return params[0] === key.kid
          ? { rows: [{ alg: key.alg, private_pem: key.privatePem }] }
          : { rows: [] };
      }
      if (s.includes('FROM client_version_policy')) {
        return { rows: policies };
      }
      if (s.includes('FROM external_identity_links')) {
        return { rows: linkedSurfaces };
      }
      if (s.includes('FROM reserved_handles')) {
        return { rows: [] };
      }
      if (s.includes('FROM account_activations')) {
        return { rows: activated ? [{ '?column?': 1 }] : [] };
      }
      if (s.includes('FROM users WHERE id = $1')) {
        return { rows: userRow ? [userRow] : [] };
      }
      if (s.includes('FROM xeno_account_plans')) {
        return { rows: planRow ? [planRow] : [] };
      }
      if (s.includes('FROM workspaces w')) {
        return { rows: workspaces };
      }
      if (failBilling) {
        const err = new Error('simulated ledger outage');
        err.code = 'LEDGER_DOWN';
        throw err;
      }
      if (s.includes('FROM credit_spend_caps') || s.includes('spend_caps')) {
        return { rows: [] };
      }
      if (s.includes('FROM credit_grants') || s.includes('credit_ledger') || s.includes('credit_balances') || s.includes('credit_holds')) {
        return { rows: [] };
      }
      return { rows: [] };
    },
  };
}

test('resolveReleaseChannel normalizes stable/beta/daily and falls back to stable', () => {
  assert.equal(resolveReleaseChannel({ query: { channel: 'beta' }, headers: {} }), 'beta');
  assert.equal(resolveReleaseChannel({ query: {}, headers: { 'x-xeno-channel': 'DAILY' } }), 'daily');
  assert.equal(resolveReleaseChannel({ query: { channel: 'nightly-weird' }, headers: {} }), 'stable');
  assert.equal(resolveReleaseChannel({ query: {}, headers: {} }), 'stable');
});

test('anonymous bootstrap returns endpoints, channel, version verdict, ETag, and null passport', async () => {
  invalidatePolicyCache();
  const key = SHARED_KEY;
  const db = makeFakeDb({
    key,
    policies: [{ product: 'hub', min_supported: '0.9.0', min_recommended: '0.10.0', message: 'Please update Hub', enforced_at: null }],
  });
  const req = {
    headers: { host: 'xenosystem.ai', 'x-xeno-client': 'xeno-hub/0.9.5' },
    query: { channel: 'beta' },
  };
  const first = await buildClientBootstrap(db, req, { nowSec: 1_797_000_000 });
  assert.equal(first.notModified, false);
  assert.equal(first.authenticated, false);
  assert.equal(first.payload.schema, BOOTSTRAP_SCHEMA);
  assert.equal(first.payload.client.product, 'hub');
  assert.equal(first.payload.client.supported, true);
  assert.equal(first.payload.client.outdated, true);
  assert.equal(first.payload.release.channel, 'beta');
  assert.match(first.payload.endpoints.jwks, /\/api\/oauth2\/jwks$/);
  assert.equal(first.payload.endpoints.creator, 'https://creator.xenosystem.ai');
  assert.equal(first.payload.passport, null);
  assert.ok(first.etag.startsWith('"xeno-bs-'));

  // Matching If-None-Match yields 304 Not Modified signal
  const second = await buildClientBootstrap(db, { ...req, headers: { ...req.headers, 'if-none-match': first.etag } }, { nowSec: 1_797_000_030 });
  assert.equal(second.notModified, true);
  assert.equal(second.etag, first.etag);
});

test('requireSupportedClient exempts /api/v2/client/bootstrap even when build is below min_supported', async () => {
  invalidatePolicyCache();
  const key = SHARED_KEY;
  const db = makeFakeDb({
    key,
    policies: [{ product: 'hub', min_supported: '2.0.0', min_recommended: '2.0.0', message: 'Upgrade now', enforced_at: null }],
  });

  // 1. Regular API path IS refused with 426
  let refusedStatus = null;
  await requireSupportedClient(
    { originalUrl: '/api/projects', headers: { 'x-xeno-client': 'xeno-hub/0.1.0' }, db },
    { set() {}, status(s) { refusedStatus = s; return { json() {} }; } },
    () => { refusedStatus = 200; },
  );
  assert.equal(refusedStatus, 426);

  // 2. /api/v2/client/bootstrap IS allowed through so the client gets its upgrade payload
  let bootstrapPassed = false;
  await requireSupportedClient(
    { originalUrl: '/api/v2/client/bootstrap?channel=stable', headers: { 'x-xeno-client': 'xeno-hub/0.1.0' }, db },
    { set() {}, status() { return { json() {} }; } },
    () => { bootstrapPassed = true; },
  );
  assert.equal(bootstrapPassed, true);

  const bs = await buildClientBootstrap(db, { headers: { host: 'xenosystem.ai', 'x-xeno-client': 'xeno-hub/0.1.0' }, query: {} });
  assert.equal(bs.payload.client.supported, false);
  assert.equal(bs.payload.client.minSupported, '2.0.0');
  assert.match(bs.payload.client.updateUrl, /\/product\/hub\/download$/);
});

test('authenticated bootstrap mints ES256 xeno.passport.v1 verifiable offline via JWKS across active & grace windows', async () => {
  invalidatePolicyCache();
  const key = SHARED_KEY;
  const db = makeFakeDb({ key });
  const nowSec = 1_797_000_000;
  const req = {
    headers: { host: 'xenosystem.ai', 'x-xeno-client': 'xeno-agent-cli/0.5.128' },
    query: {},
  };
  const user = { id: 'usr_ada_01', email: 'ada@xenosystem.ai', username: 'adalovelace', email_verified: true };

  const res = await buildClientBootstrap(db, req, { user, auth: { kind: 'oidc' }, nowSec });
  assert.equal(res.notModified, false);
  assert.equal(res.authenticated, true);
  assert.equal(res.payload.account.id, 'usr_ada_01');
  assert.equal(res.payload.account.activated, true);
  assert.equal(res.payload.plan.canonical, 'pro');
  assert.equal(res.payload.entitlements.crossApp, true);
  assert.equal(res.payload.workspaces.length, 1);

  const passport = res.payload.passport;
  assert.ok(passport && passport.token);
  assert.equal(passport.schema, PASSPORT_SCHEMA);
  assert.equal(passport.alg, 'ES256');
  assert.equal(passport.kid, key.kid);

  const decoded = jwt.decode(passport.token, { complete: true });
  assert.equal(decoded.header.typ, PASSPORT_TYP);
  assert.equal(decoded.payload.aud, PASSPORT_AUDIENCE);
  assert.notEqual(decoded.header.typ, 'at+jwt'); // Cannot be confused with an OIDC access token

  // Offline verification via public JWKS only (zero DB)
  const jwksDoc = { keys: [key.publicJwk] };
  const activeCheck = verifyClientPassportWithJwks(passport.token, jwksDoc, {
    expectedIssuers: [issuerForHost('xenosystem.ai'), ...knownIssuers()],
    nowSec: nowSec + 60,
    allowGrace: false,
  });
  assert.equal(activeCheck.valid, true);
  assert.equal(activeCheck.mode, 'active');
  assert.equal(activeCheck.degraded, false);
  assert.equal(activeCheck.shouldRefresh, false);
  assert.equal(activeCheck.payload.plan, 'pro');
  assert.equal(activeCheck.payload.state_hash, res.stateHash);

  // Silent refresh recommendation kicks in after 1/3 TTL (8h on 24h paid lease)
  const refreshCheck = verifyClientPassportWithJwks(passport.token, jwksDoc, {
    expectedIssuers: [issuerForHost('xenosystem.ai'), ...knownIssuers()],
    nowSec: nowSec + 9 * 3600,
    allowGrace: false,
  });
  assert.equal(refreshCheck.valid, true);
  assert.equal(refreshCheck.shouldRefresh, true);

  // Past exp (25h), strict mode rejects, offline grace mode admits until 72h
  const expiredStrict = verifyClientPassportWithJwks(passport.token, jwksDoc, {
    expectedIssuers: [issuerForHost('xenosystem.ai'), ...knownIssuers()],
    nowSec: nowSec + 25 * 3600,
    allowGrace: false,
  });
  assert.equal(expiredStrict.valid, false);
  assert.equal(expiredStrict.reason, 'expired');

  const graceOk = verifyClientPassportWithJwks(passport.token, jwksDoc, {
    expectedIssuers: [issuerForHost('xenosystem.ai'), ...knownIssuers()],
    nowSec: nowSec + 25 * 3600,
    allowGrace: true,
  });
  assert.equal(graceOk.valid, true);
  assert.equal(graceOk.mode, 'offline_grace');
  assert.equal(graceOk.degraded, true);
  assert.equal(graceOk.shouldRefresh, true);

  // Past grace_until (73h), even offline grace rejects
  const graceExpired = verifyClientPassportWithJwks(passport.token, jwksDoc, {
    expectedIssuers: [issuerForHost('xenosystem.ai'), ...knownIssuers()],
    nowSec: nowSec + 73 * 3600,
    allowGrace: true,
  });
  assert.equal(graceExpired.valid, false);
  assert.equal(graceExpired.reason, 'expired');

  // Server-side verification via DB kid lookup
  const serverCheck = await verifyClientPassport(db, passport.token, {
    expectedIssuers: [issuerForHost('xenosystem.ai'), ...knownIssuers()],
    nowSec: nowSec + 60,
  });
  assert.equal(serverCheck.valid, true);

  // Tampered token fails signature check
  const parts = passport.token.split('.');
  const tampered = `${parts[0]}.${parts[1]}.${parts[2].slice(0, -4)}AAAA`;
  const tamperedCheck = verifyClientPassportWithJwks(tampered, jwksDoc, {
    expectedIssuers: [issuerForHost('xenosystem.ai'), ...knownIssuers()],
    nowSec: nowSec + 60,
  });
  assert.equal(tamperedCheck.valid, false);

  // ETag + near-expiry X-Xeno-Passport-Exp forces refresh instead of 304
  const notMod = await buildClientBootstrap(db, {
    ...req,
    headers: { ...req.headers, 'if-none-match': res.etag, 'x-xeno-passport-exp': String(passport.expiresAtUnix) },
  }, { user, auth: { kind: 'oidc' }, nowSec: nowSec + 3600 });
  assert.equal(notMod.notModified, true);

  const nearExpiry = await buildClientBootstrap(db, {
    ...req,
    headers: { ...req.headers, 'if-none-match': res.etag, 'x-xeno-passport-exp': String(nowSec + 1800) },
  }, { user, auth: { kind: 'oidc' }, nowSec });
  assert.equal(nearExpiry.notModified, false);
  assert.ok(nearExpiry.payload.passport.token);
});

test('suspended account is refused passport minting and bootstrap throws account_suspended', async () => {
  const key = SHARED_KEY;
  const db = makeFakeDb({
    key,
    userRow: { workspace_activated_at: null, role: 'user', email_verified: true, display_name: 'Bad Actor', avatar_url: null, suspended_at: '2026-12-01T00:00:00Z' },
  });
  await assert.rejects(
    () => mintClientPassport(db, {
      user: { id: 'usr_bad', suspended_at: '2026-12-01T00:00:00Z' },
      plan: 'pro',
      planStatus: 'active',
      entitlements: {},
      activated: true,
      channel: 'stable',
      product: 'hub',
      clientSupported: true,
      stateHash: 'abc',
      host: 'xenosystem.ai',
    }),
    /suspended/i,
  );
  await assert.rejects(
    () => buildClientBootstrap(db, { headers: { host: 'xenosystem.ai' }, query: {} }, { user: { id: 'usr_bad' } }),
    (err) => err && err.code === 'account_suspended',
  );
});

test('billing subsystem outage degrades gracefully without bricking bootstrap or passport minting', async () => {
  const key = SHARED_KEY;
  const db = makeFakeDb({ key, failBilling: true });
  const res = await buildClientBootstrap(db, { headers: { host: 'xenosystem.ai' }, query: {} }, {
    user: { id: 'usr_resilient', email: 'resilient@xenosystem.ai', email_verified: true },
    nowSec: 1_797_000_000,
  });
  assert.equal(res.authenticated, true);
  assert.ok(res.payload.billing.degraded.length > 0);
  assert.ok(res.payload.passport && res.payload.passport.token);
});

test('HTTP router: GET /api/v2/client/bootstrap handles 200, 304 Not Modified, 401 with endpoints, and POST /passport/verify live revocation', async () => {
  invalidatePolicyCache();
  let userRow = { workspace_activated_at: '2026-10-01T00:00:00Z', role: 'user', email_verified: true, display_name: 'Ada', avatar_url: null, suspended_at: null };
  const db = makeFakeDb({ key: SHARED_KEY, userRow });
  const origQuery = db.query.bind(db);
  db.query = async (sql, params) => {
    if (String(sql).includes('FROM users WHERE id = $1')) return { rows: [userRow] };
    return origQuery(sql, params);
  };

  const app = express();
  app.use('/api/v2/client', (req, _res, next) => { req.db = db; next(); }, express.json({ limit: '64kb' }), v2ClientBootstrapRoutes);
  const srv = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${srv.address().port}/api/v2/client`;

  try {
    const r1 = await fetch(`${base}/bootstrap?channel=beta`, {
      headers: { 'X-Xeno-Client': 'xeno-hub/0.11.0' },
    });
    assert.equal(r1.status, 200);
    const etag = r1.headers.get('etag');
    assert.ok(etag);
    assert.match(r1.headers.get('cache-control') || '', /max-age=60/);
    const b1 = await r1.json();
    assert.equal(b1.authenticated, false);
    assert.equal(b1.client.product, 'hub');
    assert.equal(b1.release.channel, 'beta');

    const r2 = await fetch(`${base}/bootstrap?channel=beta`, {
      headers: { 'X-Xeno-Client': 'xeno-hub/0.11.0', 'If-None-Match': etag },
    });
    assert.equal(r2.status, 304);
    assert.equal(r2.headers.get('x-xeno-bootstrap-status'), 'not-modified');

    const r401 = await fetch(`${base}/bootstrap`, {
      headers: { Authorization: 'Bearer not-a-real-token', 'X-Xeno-Client': 'xeno-creator/0.2.1' },
    });
    assert.equal(r401.status, 401);
    const b401 = await r401.json();
    assert.equal(b401.authenticated, false);
    assert.equal(b401.client.product, 'creator');
    assert.ok(b401.endpoints.jwks);

    const minted = await mintClientPassport(db, {
      user: { id: 'usr_live_1', email_verified: true },
      plan: 'pro',
      planStatus: 'active',
      entitlements: { canUse: true, crossApp: true },
      activated: true,
      channel: 'stable',
      product: 'hub',
      clientSupported: true,
      stateHash: 'deadbeef',
      host: 'xenosystem.ai',
    });

    const v1 = await fetch(`${base}/passport/verify`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: minted.token }),
    });
    assert.equal(v1.status, 200);
    const vb1 = await v1.json();
    assert.equal(vb1.valid, true);
    assert.equal(vb1.sub, 'usr_live_1');

    userRow = { ...userRow, suspended_at: '2026-12-13T18:00:00Z' };
    const v2 = await fetch(`${base}/passport/verify`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: minted.token }),
    });
    assert.equal(v2.status, 200);
    const vb2 = await v2.json();
    assert.equal(vb2.valid, false);
    assert.equal(vb2.reason, 'account_suspended');
  } finally {
    await new Promise((resolve) => srv.close(resolve));
  }
});
