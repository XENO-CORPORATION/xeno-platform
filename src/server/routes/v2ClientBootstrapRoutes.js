/**
 * /api/v2/client/* — Unified Client Startup Bootstrap & Offline Passport Verification.
 *
 * Mounted on `/api/v2/client` (EXEMPT from requireSupportedClient 426 refusal so outdated
 * builds can always read their upgrade policy, update feed, and endpoints cleanly).
 *
 *  - GET  /api/v2/client/bootstrap        One-shot startup handshake (anonymous OR authed),
 *                                         ETag + 304 Not Modified, ES256 `xeno.passport.v1`.
 *  - POST /api/v2/client/passport/verify  Server-side verification of a `xeno.passport.v1`
 *                                         token (checks signature, typ/aud/iss, and live
 *                                         account suspension status).
 */
import express from 'express';
import { resolveAuthedUser } from '../middleware/auth.js';
import { requireDpopIfBound } from '../middleware/dpopResource.js';
import {
  buildClientBootstrap,
  buildEndpoints,
  resolveClientSection,
  resolveReleaseChannel,
  verifyClientPassport,
} from '../services/clientBootstrap.js';

const router = express.Router();

function runMiddleware(mw, req, res) {
  return new Promise((resolve) => {
    mw(req, res, (err) => resolve(err || null));
  });
}

function hasExplicitCredential(req) {
  return Boolean(
    req.headers?.authorization
    || req.headers?.['x-xeno-workspace-key'],
  );
}

router.get('/bootstrap', async (req, res) => {
  res.set('Vary', 'Authorization, Cookie, X-Xeno-Client, X-Xeno-Channel, X-Xeno-Passport-Exp, Host');

  let user = null;
  let auth = null;

  if (hasExplicitCredential(req)) {
    const resolved = await resolveAuthedUser(req);
    if (!resolved.user) {
      if (resolved.code === 'account_suspended') {
        res.set('Cache-Control', 'no-store');
        return res.status(403).json({
          error: {
            code: 'account_suspended',
            message: resolved.error || 'This account has been suspended',
          },
        });
      }
      // Expired or invalid bearer: return 401 along with public client/endpoint metadata
      // so desktop/CLI clients can immediately start re-auth + version check in 0 extra calls.
      const channel = resolveReleaseChannel(req);
      const client = await resolveClientSection(req.db, req, channel);
      res.set('Cache-Control', 'no-store');
      return res.status(401).json({
        error: {
          code: resolved.code || 'invalid_token',
          message: resolved.error || 'Authentication token invalid or expired',
        },
        authenticated: false,
        client,
        release: { channel, updateFeedUrl: client.updateFeedUrl },
        endpoints: buildEndpoints(req.headers?.host),
      });
    }

    req.user = resolved.user;
    req.auth = resolved.auth;
    user = resolved.user;
    auth = resolved.auth;

    if (auth?.dpopJkt) {
      const dpopErr = await runMiddleware(requireDpopIfBound, req, res);
      if (res.headersSent) return;
      if (dpopErr) {
        res.set('Cache-Control', 'no-store');
        return res.status(401).json({ error: { code: 'invalid_dpop_proof', message: dpopErr.message } });
      }
    }
  }

  const forceRefresh = req.query.force === '1' || req.query.refresh_passport === '1';

  try {
    const result = await buildClientBootstrap(req.db, req, { user, auth, forceRefresh });
    res.set('ETag', result.etag);
    res.set(
      'Cache-Control',
      result.authenticated
        ? 'private, max-age=60, stale-while-revalidate=300'
        : 'public, max-age=60, stale-while-revalidate=300',
    );
    if (result.notModified) {
      res.set('X-Xeno-Bootstrap-Status', 'not-modified');
      return res.status(304).end();
    }
    res.set('X-Xeno-Bootstrap-Status', 'fresh');
    return res.status(200).json(result.payload);
  } catch (err) {
    if (err?.code === 'account_suspended') {
      res.set('Cache-Control', 'no-store');
      return res.status(403).json({
        error: { code: 'account_suspended', message: 'This account has been suspended' },
      });
    }
    console.error('[v2/client/bootstrap] error:', err.message);
    res.set('Cache-Control', 'no-store');
    return res.status(500).json({
      error: { code: 'PLATFORM_ERROR', message: 'failed to compute client bootstrap' },
    });
  }
});

router.post('/passport/verify', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const token = req.body?.token;
  const allowGrace = req.body?.allowGrace === true;
  if (!token || typeof token !== 'string') {
    return res.status(400).json({ valid: false, reason: 'missing_token' });
  }
  try {
    const verdict = await verifyClientPassport(req.db, token, { allowGrace });
    if (!verdict.valid) {
      return res.status(200).json(verdict);
    }
    // Live revocation check: a suspended account's cached passport is immediately rejected online.
    const u = await req.db.query(
      'SELECT suspended_at FROM users WHERE id = $1',
      [verdict.payload.sub],
    );
    if (!u.rows[0] || u.rows[0].suspended_at) {
      return res.status(200).json({ valid: false, reason: 'account_suspended' });
    }
    return res.status(200).json({
      valid: true,
      mode: verdict.mode,
      degraded: verdict.degraded,
      shouldRefresh: verdict.shouldRefresh,
      sub: verdict.payload.sub,
      plan: verdict.payload.plan,
      entitlements: verdict.payload.entitlements,
      expiresAt: new Date(verdict.payload.exp * 1000).toISOString(),
      graceUntil: new Date(verdict.payload.grace_until * 1000).toISOString(),
    });
  } catch (err) {
    console.error('[v2/client/passport/verify] error:', err.message);
    return res.status(500).json({ valid: false, reason: 'verify_failed' });
  }
});

export default router;
