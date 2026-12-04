/**
 * XenoStudio Authentication API Routes
 * Production-grade JWT-based authentication with OAuth support
 * Providers: Google, GitHub, Twitter/X
 */

import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';
import fetch from 'node-fetch';
import Redis from 'ioredis';
import { siteOrigin, siteUrl, mailDomain, publicSiteOrigin, acceptedSiteOrigins, issuer } from '../config/hosts.js';
import { DepotAuthorityError, browserDepotToken } from '../services/depotAuthority.js';
import { confirmationStatus } from '../services/accountConfirmation.js';
import { exchangeAuthorizationCode, revokeToken } from '../utils/oidcProvider.js';
import { MICRO_PER_CREDIT } from '../utils/creditLedgerV2.js';
import { deductCredits } from '../utils/creditTransactions.js';
import { sendEmail, sendWelcomeEmail } from '../services/emailService.js';
import { recordSecurityEvent, recordSecurityEventTransactional, EVENTS } from '../services/securityEvents.js';
import { clientIp } from '../utils/clientIp.js';
import { recordSigninCountry } from '../utils/signinCountry.js';
import {
  verifyActivationToken,
  activate as activateAccount,
  isActivated as isAccountActivated,
  mintCode as mintActivationCode,
  verifyCode as verifyActivationCode,
} from '../services/accountActivation.js';
import { describeClient } from '../utils/userAgent.js';
import { optOut } from '../services/emailPreferences.js';
import { resolveOAuthLandingPath } from '../lib/onboardingHandoff.js';
import { browserSessionCookies, parseCookies } from '../middleware/browserSession.js';
import * as twoStep from '../services/twoStep.js';
import { resolveAuthedUser, authMiddleware, requireAdmin } from '../middleware/auth.js';
import { requireDpopIfBound } from '../middleware/dpopResource.js';
import {
  resolveIntegrationStartToken,
  markIntegrationOperationExchanging,
  commitIntegrationOperation,
  rejectIntegrationOperation,
} from '../services/accountIntegrations.js';
import { issuePreviewSession } from '../middleware/previewSession.js';
import { PREVIEW_MODE } from '../lib/previewPolicy.mjs';
import { creditsView, wholeCredits } from '../utils/accountViews.js';
import { ensurePersonalWorkspace } from '../services/personalWorkspace.js';
import {
  requireRegistrationOpen,
  assertRegistrationAllowed,
  assertAccountUsable,
  isRegistrationOpen,
  AccountCreationBlockedError,
  AccountSuspendedError,
} from '../middleware/registrationGate.js';
import { hasGateInvite } from '../utils/siteGateCode.js';
import { hasShareInvite } from '../utils/shareInvite.js';

// Free-tier starter credits granted on signup so new users can try premium generation.
// The free tier is ONE mechanism: the weekly allowance (utils/quotaEngine.js,
// PRICING STANDARD §8b D4/D6 — one ledger, one expiry rule). Until 2026-09-17 three
// stacked on top of each other: 50 credits at sign-up (no expiry), 1,000 on the
// post-onboarding "welcome" claim (€10 of retail credit for an email address), and
// the 50/week allowance — a fresh account held 1,100 credits in its first session.
// The sign-up and welcome grants are retired; the allowance is issued on first
// metered use, to a VERIFIED mailbox.

const router = express.Router();

// ============================================
// REDIS CONNECTION (Production)
// ============================================
// Use REDIS_URL from env, or fallback to Docker service name, or localhost for dev
const REDIS_URL = process.env.REDIS_URL || 'redis://xenostudio-redis:6379';
const redis = new Redis(REDIS_URL, {
  maxRetriesPerRequest: 3,
  retryDelayOnFailover: 100,
  enableReadyCheck: true,
  lazyConnect: true
});

redis.on('error', (err) => console.error('Redis OAuth Error:', err.message));
redis.on('connect', () => console.log('✅ Redis connected for OAuth state management'));

// OAuth state TTL (10 minutes)
const OAUTH_STATE_TTL = 600;

// ============================================
// OAUTH CONFIGURATION
// ============================================
const OAUTH_CONFIG = {
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    userInfoUrl: 'https://www.googleapis.com/oauth2/v2/userinfo',
    scopes: ['openid', 'email', 'profile'],
    callbackUrl: process.env.GOOGLE_CALLBACK_URL || siteUrl('/api/auth/google/callback')
  },
  github: {
    clientId: process.env.GITHUB_CLIENT_ID,
    clientSecret: process.env.GITHUB_CLIENT_SECRET,
    authUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token',
    userInfoUrl: 'https://api.github.com/user',
    userEmailsUrl: 'https://api.github.com/user/emails',
    scopes: ['user:email', 'read:user'],
    callbackUrl: process.env.GITHUB_CALLBACK_URL || siteUrl('/api/auth/github/callback')
  },
  twitter: {
    clientId: process.env.TWITTER_CLIENT_ID,
    clientSecret: process.env.TWITTER_CLIENT_SECRET,
    authUrl: 'https://twitter.com/i/oauth2/authorize',
    tokenUrl: 'https://api.twitter.com/2/oauth2/token',
    userInfoUrl: 'https://api.twitter.com/2/users/me',
    scopes: ['users.read', 'tweet.read', 'offline.access'],
    callbackUrl: process.env.TWITTER_CALLBACK_URL || siteUrl('/api/auth/twitter/callback')
  }
};

// Frontend URL for redirects after OAuth
const FRONTEND_URL = process.env.AUTH_FRONTEND_URL || siteOrigin();

// Helper: build OAuth redirect URL
function buildOAuthRedirectUrl(returnUrl, token, isNew) {
  const dest = resolveOAuthLandingPath(returnUrl, isNew);
  if (dest.startsWith("xeno://")) {
    const sep = dest.includes("?") ? "&" : "?";
    return `${dest}${sep}token=${token}&isNew=${isNew}`;
  }
  // Web auth is cookie-backed: never place a bearer in browser history, logs,
  // referrers, or copied URLs. Preserve only the non-sensitive new-user flag.
  const sep = dest.includes("?") ? "&" : "?";
  return `${FRONTEND_URL}${dest}${sep}isNew=${isNew}`;
}

// For desktop app: serve an HTML page that triggers the deep link
// Browsers block 302 redirects to custom protocols (xeno://)
function handleOAuthRedirect(res, returnUrl, token, isNew) {
  const targetUrl = buildOAuthRedirectUrl(returnUrl, token, isNew);
  if (returnUrl && returnUrl.startsWith("xeno://")) {
    res.send(`<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Redirecting to XENO...</title>
<meta http-equiv="refresh" content="0;url=${targetUrl}">
<style>body{background:#08080a;color:#fff;font-family:Inter,system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0}
.c{text-align:center}.s{width:20px;height:20px;border:2px solid rgba(255,255,255,0.1);border-top-color:rgba(255,255,255,0.5);border-radius:50%;animation:s .6s linear infinite;margin:16px auto}
@keyframes s{to{transform:rotate(360deg)}}p{color:rgba(255,255,255,0.4);font-size:13px;margin-top:12px}a{color:rgba(255,255,255,0.6)}</style>
</head><body><div class="c"><div class="s"></div><p>Opening XENO Desktop...</p>
<p style="margin-top:24px"><a href="${targetUrl}">Click here if the app didn&apos;t open</a></p></div>
</body></html>`);
  } else {
    res.redirect(targetUrl);
  }
}

// ============================================
// OAUTH HELPER FUNCTIONS
// ============================================

// Generate cryptographically secure state token
function generateState() {
  return crypto.randomBytes(32).toString('hex');
}

// Generate PKCE code verifier for Twitter OAuth 2.0
function generateCodeVerifier() {
  return crypto.randomBytes(32).toString('base64url');
}

// Generate PKCE code challenge from verifier
function generateCodeChallenge(verifier) {
  return crypto.createHash('sha256').update(verifier).digest('base64url');
}

// Store OAuth state in Redis
class LinkRefused extends Error {}
/** The state a connect flow carries. A refusal ends the request here, before the person is sent to the provider. */
async function linkOr(req, provider = null) {
  if (typeof req.query?.integration_op === 'string' && req.query.integration_op && provider) {
    const resolved = await resolveIntegrationStartToken(req.db, provider, req.query.integration_op);
    if (resolved?.refused) throw new LinkRefused(resolved.refused);
    const origin = `https://${req.get('host')}`;
    return {
      linkUserId: resolved.linkUserId,
      integrationOperationId: resolved.integrationOperationId,
      linkOrigin: acceptedSiteOrigins().includes(origin) ? origin : null,
    };
  }
  const intent = await linkIntent(req);
  if (intent?.refused) throw new LinkRefused(intent.refused);
  return intent || {};
}
async function storeOAuthState(state, data) {
  await redis.setex(`oauth:state:${state}`, OAUTH_STATE_TTL, JSON.stringify(data));
}

// Get and delete OAuth state from Redis (one-time use)
async function consumeOAuthState(state) {
  const key = `oauth:state:${state}`;
  const data = await redis.get(key);
  if (data) {
    await redis.del(key);
    return JSON.parse(data);
  }
  return null;
}

// Find or create user from OAuth profile
async function findOrCreateOAuthUser(db, provider, profile, req = null) {
  const { id: providerId, email, name, avatar, username } = profile;

  // First, check if this OAuth account is already linked
  const existingOAuth = await db.query(
    'SELECT user_id FROM oauth_accounts WHERE provider = $1 AND provider_user_id = $2',
    [provider, providerId]
  );

  if (existingOAuth.rows.length > 0) {
    // Get the linked user
    const userResult = await db.query(
      `SELECT id, username, email, display_name, avatar_url, created_at,
              email_verified, is_active, credits, bonus_credits_claimed, status, role, plan
       FROM users WHERE id = $1`,
      [existingOAuth.rows[0].user_id]
    );

    if (userResult.rows.length > 0) {
      // Suspended accounts must be refused HERE. Password login has always
      // checked is_active, but this path did not — it went straight to
      // issueSessionToken, so an is_active=false suspension was unenforced for
      // every OAuth account. Assert before touching last_login: a refused
      // attempt is not a login and must not be recorded as one.
      assertAccountUsable(userResult.rows[0]);
      // Update last login
      await db.query('UPDATE users SET last_login = NOW() WHERE id = $1', [userResult.rows[0].id]);
      return { user: userResult.rows[0], isNew: false };
    }
  }

  // Check if user exists with this email
  let user = null;
  if (email) {
    const emailResult = await db.query(
      `SELECT id, username, email, display_name, avatar_url, created_at,
              email_verified, is_active, credits, bonus_credits_claimed, status, role, plan
       FROM users WHERE email = $1`,
      [email.toLowerCase()]
    );

    if (emailResult.rows.length > 0) {
      // Same guard on the email-match branch: an OAuth sign-in that resolves to
      // an existing suspended account by email must be refused too, or the
      // suspension is bypassable by linking a provider.
      assertAccountUsable(emailResult.rows[0]);
      user = emailResult.rows[0];
    }
  }

  // Create new user if doesn't exist
  let isNew = false;
  if (!user) {
    // The third account-creation path. A one-click "Sign in with Google" creates
    // a fully verified account here with no form and no friction — it is how 160
    // of 218 accounts arrived. Gating only the two /register endpoints would
    // leave this wide open.
    // The invite is the cookie on this request, or the one captured server-side when this OAuth flow started; either
    // way it only counts while the site gate is on (hasGateInvite checks that; the captured one is re-checked here).
    assertRegistrationAllowed(email, { gateInvite: hasGateInvite(req?.headers?.cookie)
      || (req?.oauthGateInvite === true && process.env.SITE_GATE === 'on'),
      // a sign-in folder link's invitation, from this request or captured where the OAuth flow started
      shareInvite: hasShareInvite(req?.headers?.cookie) || req?.oauthShareInvite === true });

    const userId = uuidv4();
    const generatedUsername = username || email?.split('@')[0] || `user_${providerId.substring(0, 8)}`;

    // Check if username exists, if so, append random suffix
    let finalUsername = generatedUsername.toLowerCase().replace(/[^a-z0-9_]/g, '_');
    const usernameCheck = await db.query('SELECT id FROM users WHERE username = $1', [finalUsername]);
    if (usernameCheck.rows.length > 0) {
      finalUsername = `${finalUsername}_${crypto.randomBytes(4).toString('hex')}`;
    }

    // OAuth users don't use password login initially, but schema requires password_hash
    const oauthPlaceholderPassword = crypto.randomBytes(32).toString('hex');
    const oauthPasswordHash = await hashPassword(oauthPlaceholderPassword);

    const insertResult = await db.query(
      `INSERT INTO users (id, username, email, password_hash, display_name, avatar_url, email_verified, is_active, status, role, plan, credits, bonus_credits_claimed, workspace_activated_at, created_at, updated_at, last_login)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW(), NOW(), NOW(), NOW())
       RETURNING id, username, email, display_name, avatar_url, created_at, email_verified, is_active, credits, bonus_credits_claimed, status, role, plan`,
      [userId, finalUsername, email?.toLowerCase(), oauthPasswordHash, name || finalUsername, avatar, true, true, 'active', 'user', 'free', 0, false]
    );

    user = insertResult.rows[0];
    isNew = true;
    await ensurePersonalWorkspace(db, user.id);   // every account has its root from the start (migration 20261016180000)
    // The OAuth path is the majority path — 160 of 221 accounts were created here —
    // so an onboarding email wired only into /register would miss most new users.
    sendWelcomeEmail(db, user);
  } else {
    // Update last login for existing user
    await db.query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id]);
  }

  // Link OAuth account to user (upsert)
  await db.query(
    `INSERT INTO oauth_accounts (user_id, provider, provider_user_id, provider_email, provider_username, provider_avatar_url, provider_name, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
     ON CONFLICT (provider, provider_user_id) DO UPDATE SET
       provider_email = EXCLUDED.provider_email,
       provider_username = EXCLUDED.provider_username,
       provider_avatar_url = EXCLUDED.provider_avatar_url,
       provider_name = EXCLUDED.provider_name,
       updated_at = NOW()`,
    [user.id, provider, providerId, email, username, avatar, name]
  );

  // Log security event
  try {
    await db.query(
      `INSERT INTO security_events (user_id, event_type, metadata, ip_address, user_agent, created_at)
       VALUES ($1, $2, $3, $4, $5, NOW())`,
      [
        user.id,
        isNew ? 'oauth_signup' : 'oauth_login',
        JSON.stringify({ provider, providerId }),
        // These columns existed and were never written, so 160 oauth_signup rows
        // carry no address and no client. A signup record that cannot say where it
        // came from is not an audit trail.
        req ? clientIp(req) : null,
        req ? req.get('User-Agent') : null,
      ]
    );
  } catch (e) {
    console.log('Could not log security event:', e.message);
  }

  return { user, isNew };
}

// Thin wrapper: guarantees `req` reaches findOrCreateOAuthUser so the signup's
// IP and user-agent are recorded. Every OAuth callback must go through this.
async function findOrCreateOAuthUserWithReq(req, provider, profile) {
  return findOrCreateOAuthUser(req.db, provider, profile, req);
}

// JWT secret key (in production, use environment variable)
const JWT_SECRET = process.env.JWT_SECRET || 'xenostudio-super-secret-jwt-key-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

// Hash password utility
async function hashPassword(password) {
  return await bcrypt.hash(password, 10);
}

// Verify password utility
/**
 * A bcrypt hash of a value nobody can supply, used only to burn the same time a
 * real comparison would. Generated once per process.
 */
const ABSENT_PASSWORD_HASH = bcrypt.hashSync(crypto.randomBytes(32).toString('hex'), 10);

/**
 * Does this stored value represent a password the user actually set?
 *
 * 🔴 An account created through Google DOES have a `password_hash`, and that is
 * the thing everything here got wrong. `users.password_hash` is NOT NULL, so
 * `findOrCreateOAuthUser` writes `crypto.randomBytes(32).toString('hex')` into
 * it — a 64-character hex string, which is TRUTHY and is not a bcrypt hash.
 *
 * So `!user.password_hash` — the obvious way to ask "has this user got a
 * password?" — is false for every OAuth account that has ever existed. Measured
 * on production 2026-09-10: 26 accounts, 21 bcrypt, 5 with exactly this 64-hex
 * placeholder, 0 empty, 0 null. The column's NOT NULL constraint guarantees
 * there will never be a null to catch.
 *
 * One predicate, used by both callers below, so the login path and the recovery
 * email can never disagree about whether a password exists.
 */
const BCRYPT_HASH = /^\$2[aby]?\$\d{2}\$/;
export function hasUsablePassword(hashedPassword) {
  return typeof hashedPassword === 'string' && BCRYPT_HASH.test(hashedPassword);
}

/**
 * Verify a password against a stored hash.
 *
 * `bcrypt.compare(password, null)` throws "Illegal arguments" rather than
 * returning false. That threw inside the login handler's try, so an OAuth-only
 * account attempting password login got a 500 instead of "Invalid email or
 * password" -- both a worse error and an oracle, because a 500 for one address
 * and a 401 for another tells an attacker which accounts exist without a
 * password.
 *
 * Returning false immediately would be a TIMING oracle in place of a status-code
 * one, so the absent case still pays for a full bcrypt comparison.
 *
 * ⚠️ The placeholder case is the one that mattered and was missed. A 64-hex
 * string is not null and not empty, so it used to reach the real
 * `bcrypt.compare`, which rejects a malformed hash in MICROSECONDS while a
 * genuine comparison costs ~100 ms. That is the same timing oracle this function
 * exists to close, left open for exactly the accounts it was written to protect.
 * Routing every unusable hash through the dummy comparison closes it.
 */
export async function verifyPassword(password, hashedPassword) {
  if (!hasUsablePassword(hashedPassword)) {
    await bcrypt.compare(String(password ?? ''), ABSENT_PASSWORD_HASH);
    return false;
  }
  return await bcrypt.compare(password, hashedPassword);
}

// Generate JWT token. When `sid` is provided the token is SESSION-BACKED: it is
// only valid while its user_sessions row (id = sid) exists, so logout/password
// reset/account deletion can revoke it instantly (see resolveAuthedUser).
function generateToken(user, sid) {
  return jwt.sign(
    {
      userId: user.id,
      email: user.email,
      username: user.username,
      ...(sid ? { sid } : {})
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

// Frontend base URL for account-recovery / verification links in emails.
const APP_URL = (process.env.APP_BASE_URL || process.env.FRONTEND_URL || siteOrigin()).replace(/\/+$/, '');

// Hash a high-entropy account token (password-reset / email-verification) for at-rest
// storage. sha256 is correct here — the token is 256-bit random, not a low-entropy
// password — and keeps lookup a single indexed equality instead of a per-row bcrypt scan.
function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}
// A URL-safe 256-bit single-use token; only its hash is ever persisted.
function newAccountToken() {
  return crypto.randomBytes(32).toString('hex');
}

// Issue a session-backed JWT: mint sid, sign the token with it, and record the
// session row (id = sid, token_hash = sha256(jwt) — NEVER the plaintext JWT).
// The row is part of the credential. If it cannot be persisted, authentication
// fails closed; issuing a sid-less fallback would create an unrevokable token.
async function issueSessionToken(db, user, req) {
  const sid = uuidv4();
  const token = generateToken(user, sid);
  // device_type / browser / os are columns that have existed since the baseline
  // and were NEVER written, so every session row in production is blank in all
  // three and the "your devices" list cannot name a device. Derived here from the
  // User-Agent we are already storing — no new data is collected.
  const ua = req.get('User-Agent');
  const client = describeClient(ua);
  await db.query(
    `INSERT INTO user_sessions (id, user_id, token_hash, expires_at, ip_address, user_agent, device_type, browser, os)
     VALUES ($1, $2, $3, NOW() + INTERVAL '7 days', $4, $5, $6, $7, $8)`,
    // clientIp(req), not req.ip: `trust proxy` is set and req.ip STILL resolved to
    // the Docker bridge gateway for every real session ever recorded here.
    [sid, user.id, hashToken(token), clientIp(req), ua, client.deviceType, client.browser, client.os]
  );
  // XENO Places: the sign-in's country (never the IP), only where the person has not set one. Never fails sign-in.
  await recordSigninCountry(db, user.id, req);
  return token;
}

const browserCookieOptions = () => ({
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

function clearBrowserSessionCookies(res) {
  const { maxAge: _maxAge, ...options } = browserCookieOptions();
  res.clearCookie(browserSessionCookies.session, { ...options, httpOnly: true });
  res.clearCookie(browserSessionCookies.csrf, { ...options, httpOnly: false });
}

/**
 * Revoke outstanding reset links, OIDC session states, refresh tokens, and increment
 * the OIDC auth epoch transactionally across all credential tables that exist.
 */
export async function revokeOidcAndResetsTransactional(client, userId) {
  const check = await client.query(`
    SELECT
      to_regclass('public.password_resets') IS NOT NULL AS has_resets,
      to_regclass('public.oauth_session_state') IS NOT NULL AS has_sessions,
      to_regclass('public.oauth_refresh_tokens') IS NOT NULL AS has_tokens,
      to_regclass('public.oauth_user_auth_epochs') IS NOT NULL AS has_epochs
  `);
  const { has_resets, has_sessions, has_tokens, has_epochs } = check.rows[0];
  if (has_resets) {
    await client.query('UPDATE password_resets SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL', [userId]);
  }
  if (has_sessions) {
    await client.query('UPDATE oauth_session_state SET revoked_at = COALESCE(revoked_at, NOW()) WHERE user_id = $1', [userId]);
  }
  if (has_tokens) {
    await client.query('UPDATE oauth_refresh_tokens SET revoked = true WHERE user_id = $1', [userId]);
  }
  if (has_epochs) {
    await client.query(
      `INSERT INTO oauth_user_auth_epochs (user_id, epoch) VALUES ($1, 1)
       ON CONFLICT (user_id) DO UPDATE SET epoch = oauth_user_auth_epochs.epoch + 1, changed_at = NOW()`,
      [userId],
    );
  }
}

async function issueBrowserSession(db, user, req, res) {
  const sid = uuidv4();
  const sessionSecret = crypto.randomBytes(32).toString('base64url');
  const csrfSecret = crypto.randomBytes(32).toString('base64url');
  const ua = req.get('User-Agent');
  const device = describeClient(ua);
  const transaction = typeof db.connect === 'function' ? await db.connect() : db;
  await transaction.query('BEGIN');
  try {
    await transaction.query(
      `INSERT INTO user_sessions (id, user_id, token_hash, expires_at, ip_address, user_agent, device_type, browser, os)
       VALUES ($1, $2, $3, NOW() + INTERVAL '7 days', $4, $5, $6, $7, $8)`,
      [sid, user.id, hashToken(sessionSecret), clientIp(req), ua, device.deviceType, device.browser, device.os],
    );
    await transaction.query(
      'INSERT INTO browser_session_state (sid, csrf_hash) VALUES ($1, $2)',
      [sid, hashToken(csrfSecret)],
    );
    await transaction.query('COMMIT');
    await recordSigninCountry(db, user.id, req);
  } catch (error) {
    await transaction.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    if (transaction !== db) transaction.release();
  }
  const options = browserCookieOptions();
  res.cookie(browserSessionCookies.session, sessionSecret, { ...options, httpOnly: true });
  res.cookie(browserSessionCookies.csrf, csrfSecret, { ...options, httpOnly: false });
}

function wantsBrowserSession(req) {
  return String(req.get('x-xeno-session-mode') || '').toLowerCase() === 'browser';
}

async function issueLoginCredential(db, user, req, res) {
  if (req.get('x-xeno-session-mode') === PREVIEW_MODE) {
    await issuePreviewSession(db, user, req, res);
    return null;
  }
  if (wantsBrowserSession(req)) {
    await issueBrowserSession(db, user, req, res);
    return null;
  }
  return issueSessionToken(db, user, req);
}

// ── the second step ─────────────────────────────────────────────
// Every way of signing in with a first factor passes through here (services/twoStep.js). No session exists until
// the second step succeeds. The challenge sits in an HttpOnly cookie for a browser, and is handed over only to a
// client that has no cookies, so it never reaches a URL.
const TWO_STEP_COOKIE = `${browserSessionCookies.session.startsWith('__Host-') ? '__Host-' : ''}xeno_two_step`;
const challengeFrom = (req) => parseCookies(req.headers.cookie).get(TWO_STEP_COOKIE) || (typeof req.body?.challenge === 'string' ? req.body.challenge : null);
async function secondStepFor(db, user, req, res, { mode, returnUrl = null, isNew = false }) {
  if (!await twoStep.hasSecondStep(db, user.id)) return null;
  const token = await twoStep.startChallenge(db, { userId: user.id, mode, returnUrl, isNew });
  res.cookie(TWO_STEP_COOKIE, token, { ...browserCookieOptions(), httpOnly: true, maxAge: twoStep.CHALLENGE_MINUTES * 60 * 1000 });
  return token;
}
// ── connecting Google, GitHub or X to the account you are signed in to ─────────────────
// Asked for from a signed-in browser that has just confirmed it's you. Who is asking is fixed when the flow starts and
// kept server-side, because the provider returns to a host that may not have this browser's session.
export async function linkIntent(req) {
  if (req.query?.link !== '1') return null;
  const resolved = await resolveAuthedUser(req);
  if (!resolved.user) return { refused: 'sign_in' };
  const status = await confirmationStatus(req.db, { userId: resolved.user.id, sid: req.browserSession?.sid || null });
  if (!status.confirmed) return { refused: 'confirm' };
  const origin = `https://${req.get('host')}`;
  return { linkUserId: resolved.user.id, linkOrigin: acceptedSiteOrigins().includes(origin) ? origin : null };
}
/** One provider account belongs to one person. Taking it from someone else would hand their sign-in to you. */
export async function linkProvider(db, userId, provider, profile) {
  const held = (await db.query('SELECT user_id FROM oauth_accounts WHERE provider = $1 AND provider_user_id = $2', [provider, String(profile.id)])).rows[0];
  if (held && String(held.user_id) !== String(userId)) return { refused: 'taken' };
  if ((await db.query('SELECT 1 FROM oauth_accounts WHERE user_id = $1 AND provider = $2 AND provider_user_id <> $3', [userId, provider, String(profile.id)])).rowCount) return { refused: 'has_one' };
  if (held) return { linked: true, already: true };
  await db.query(`INSERT INTO oauth_accounts (user_id, provider, provider_user_id, provider_email, provider_username, provider_avatar_url, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,$6, NOW(), NOW())`,
    [userId, provider, String(profile.id), profile.email || null, profile.username || null, profile.avatar || null]);
  return { linked: true };
}
const SETTINGS_SECURITY = '/workspace/settings/security';
async function finishLink(req, res, state, provider, profile) {
  const base = state.linkOrigin || FRONTEND_URL;
  try {
    const out = await linkProvider(req.db, state.linkUserId, provider, profile);
    if (out.refused) {
      if (state.integrationOperationId) {
        await rejectIntegrationOperation(req.db, { operationId: state.integrationOperationId, userId: state.linkUserId, rejection: out.refused }).catch(() => {});
      }
      return res.redirect(`${base}${SETTINGS_SECURITY}?link_error=${out.refused}`);
    }
    if (state.integrationOperationId) {
      await commitIntegrationOperation(req.db, {
        operationId: state.integrationOperationId,
        userId: state.linkUserId,
        email: profile.email || null,
        username: profile.username || null,
      });
    }
    if (!out.already) {
      await recordSecurityEvent(req.db, EVENTS.ACCOUNT_INTEGRATION_LINKED, { userId: state.linkUserId, req, metadata: { provider } });
      await recordSecurityEvent(req.db, EVENTS.TWO_STEP_CHANGED, { userId: state.linkUserId, req, metadata: { change: `${provider} sign-in connected` } });
      const who = (await req.db.query('SELECT email, display_name, username FROM users WHERE id = $1', [state.linkUserId])).rows[0];
      if (who?.email) sendEmail(req.db, 'two_step_changed', who.email, { displayName: who.display_name || who.username || 'there', change: `${provider === 'twitter' ? 'X' : provider[0].toUpperCase() + provider.slice(1)} sign-in was connected`, when: new Date().toUTCString() }, state.linkUserId).catch(() => {});
    }
    return res.redirect(`${base}${SETTINGS_SECURITY}?linked=${encodeURIComponent(provider)}`);
  } catch (e) {
    if (state.integrationOperationId) {
      await rejectIntegrationOperation(req.db, { operationId: state.integrationOperationId, userId: state.linkUserId, rejection: 'failed' }).catch(() => {});
    }
    console.error('[auth] link', e.message);
    return res.redirect(`${base}${SETTINGS_SECURITY}?link_error=failed`);
  }
}
export async function finishOAuth(req, res, user, returnUrl, isNew) {
  const pending = await secondStepFor(req.db, user, req, res, { mode: 'oauth', returnUrl, isNew });
  if (pending) return res.redirect(`${FRONTEND_URL}/login?two_step=1`);
  const jwtToken = await issueOAuthCredential(req.db, user, req, res, returnUrl);
  return handleOAuthRedirect(res, returnUrl, jwtToken, isNew);
}
const publicUser = (user) => ({ id: user.id, username: user.username, email: user.email, display_name: user.display_name, avatar_url: user.avatar_url, created_at: user.created_at, email_verified: user.email_verified, is_active: user.is_active, credits: user.credits, bonus_credits_claimed: user.bonus_credits_claimed });
/** The session a sign-in asked for, once every step it needed is done. */
async function completeSignIn(req, res, userId, { mode, returnUrl, isNew, method }) {
  const user = (await req.db.query('SELECT * FROM users WHERE id = $1', [userId])).rows[0];
  if (!user) throw new twoStep.TwoStepError('challenge_expired', 'Sign in again.', 410);
  assertAccountUsable(user);
  await req.db.query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id]);
  await recordSecurityEvent(req.db, EVENTS.LOGIN, { userId: user.id, req, metadata: { method } });
  res.clearCookie(TWO_STEP_COOKIE, { ...browserCookieOptions(), httpOnly: true });
  if (mode === 'oauth') {
    const token = await issueOAuthCredential(req.db, user, req, res, returnUrl);
    return res.json({ success: true, user: publicUser(user), redirect: buildOAuthRedirectUrl(returnUrl || '/workspace', token, isNew) });
  }
  const token = mode === 'preview' ? (await issuePreviewSession(req.db, user, req, res), null)
    : mode === 'browser' ? (await issueBrowserSession(req.db, user, req, res), null)
      : await issueSessionToken(req.db, user, req);
  return res.json({ success: true, user: publicUser(user), token, message: 'Login successful' });
}
const twoStepFail = (res, e, label) => {
  if (e instanceof twoStep.TwoStepError) return res.status(e.status).json({ success: false, code: e.code, error: e.message });
  if (e instanceof AccountSuspendedError) return res.status(403).json({ success: false, code: e.code, error: 'This account is suspended.' });
  console.error(`[auth] ${label}`, e.message);
  return res.status(500).json({ success: false, error: 'Sign-in failed' });
};

async function issueOAuthCredential(db, user, req, res, returnUrl) {
  if (String(returnUrl || '').startsWith('xeno://')) {
    return issueSessionToken(db, user, req);
  }
  await issueBrowserSession(db, user, req, res);
  return null;
}

// Is a decoded sid-token's session gone/expired? Legacy tokens (no sid) are never
// "revoked" here — they keep the old stateless behavior until they age out.
async function sessionRevoked(db, decoded) {
  if (!decoded?.sid) return false;
  const r = await db.query(
    'SELECT 1 FROM user_sessions WHERE id = $1 AND user_id = $2 AND expires_at > NOW()',
    [decoded.sid, decoded.userId]
  );
  return r.rows.length === 0;
}

// SECURITY: /init and /migrate mutate the schema and (re)seed the default admin account.
// In production they must be gated behind a shared setup secret so they are not
// world-callable; in dev they stay open for convenience. Returns false (and sends 403)
// when the caller is not authorized.
function requireSetupToken(req, res) {
  if (process.env.NODE_ENV !== 'production') return true;
  const expected = process.env.SETUP_TOKEN;
  const provided = req.headers['x-setup-token'] || req.body?.setupToken;
  if (!expected || provided !== expected) {
    res.status(403).json({ success: false, error: 'Forbidden' });
    return false;
  }
  return true;
}

// SECURITY: never seed the admin account with a hardcoded default password in production.
// Requires ADMIN_PASSWORD to be set; returns null (and sends 400) if it is missing in prod.
function resolveAdminPassword(req, res) {
  const pw = process.env.ADMIN_PASSWORD;
  if (pw) return pw;
  if (process.env.NODE_ENV === 'production') {
    res.status(400).json({
      success: false,
      error: 'ADMIN_PASSWORD must be set before initializing the admin account.',
    });
    return null;
  }
  return 'xenostudio123'; // dev-only convenience default
}

// POST /api/auth/init - Initialize database tables
router.post('/init', async (req, res) => {
  try {
    if (!requireSetupToken(req, res)) return;
    const adminUserId = '9bcd1624-e26b-46ec-81f5-17d9b575c992';
    const adminEmail = 'admin@xenostudio.local';
    const legacyAdminEmail = 'admin@xenostudio.ai';

    // The users table is owned by database/migrations/, applied by the migrate job.
    // user_sessions schema is owned by database/migrations/ (baseline +
    // 20260719010000-unify-user-sessions.sql) — runAllMigrations applies it at boot,
    // fail-closed, before this route is reachable. No inline DDL here (the previous
    // inline CREATE drifted from the migration schema and made one writer always fail).

    // Check if default admin user exists
    const adminCheck = await req.db.query(
      'SELECT id FROM users WHERE id = $1 OR email IN ($2, $3)',
      [adminUserId, adminEmail, legacyAdminEmail]
    );
    
    // Create/update default admin user with stable ID and credentials
    const adminPasswordPlain = resolveAdminPassword(req, res);
    if (adminPasswordPlain === null) return;
    const adminPassword = await hashPassword(adminPasswordPlain);
    await req.db.query(`
      INSERT INTO users (id, username, email, password_hash, display_name, email_verified, is_active)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (id) DO UPDATE SET
        username = EXCLUDED.username,
        password_hash = EXCLUDED.password_hash,
        display_name = EXCLUDED.display_name,
        email_verified = EXCLUDED.email_verified,
        is_active = EXCLUDED.is_active
    `, [adminUserId, 'admin', adminEmail, adminPassword, 'XenoStudio Admin', true, true]);

    // In non-production, ADMIN_PASSWORD may be unset (dev default used above).
    if (!process.env.ADMIN_PASSWORD) {
      console.warn('⚠️  Using the dev default admin password. Set ADMIN_PASSWORD before any production init.');
    }

    res.json({
      success: true,
      message: 'Database initialized successfully',
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Database initialization error:', error);
    res.status(500).json({
      success: false,
      error: 'Database initialization failed',
      // SECURITY: error.message not exposed to clients
    });
  }
});

// POST /api/auth/register - Register new user
router.post('/register', requireRegistrationOpen, async (req, res) => {
  try {
    const { username, email, password, display_name } = req.body;

    // Validation
    if (!username || !email || !password || !display_name) {
      return res.status(400).json({
        success: false,
        error: 'All fields are required'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        error: 'Password must be at least 6 characters long'
      });
    }

    // Check if user already exists
    const existingUser = await req.db.query(
      'SELECT id FROM users WHERE email = $1 OR username = $2',
      [email.toLowerCase(), username.toLowerCase()]
    );

    if (existingUser.rows.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'User with this email or username already exists'
      });
    }

    // Hash password and create user
    const passwordHash = await hashPassword(password);
    const userId = uuidv4();

    const result = await req.db.query(`
      INSERT INTO users (id, username, email, password_hash, display_name, credits, bonus_credits_claimed, workspace_activated_at, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW(), NOW())
      RETURNING id, username, email, display_name, avatar_url, created_at, email_verified, is_active, credits, bonus_credits_claimed
    `, [userId, username.toLowerCase(), email.toLowerCase(), passwordHash, display_name, 0, false]);

    const user = result.rows[0];
    await ensurePersonalWorkspace(req.db, user.id);   // every account has its root from the start (migration 20261016180000)

    /* Mint the activation code ONCE and hand it to BOTH mails.
     *
     * 🔴 The two are not alternatives — a new account receives a welcome mail and
     * an address-verification mail, and the activation screen says "we sent a
     * six-digit code". Until 2026-09-12 only the welcome mail carried it, so a
     * user who opened the message actually titled "Verify your XENO email" found
     * a link and no code, and the on-screen instruction could not be followed.
     *
     * Minting twice would be worse than the bug: each mint invalidates the last,
     * so whichever mail arrived first would stop working. One code, both mails. */
    const activationCode = await mintActivationCode(req.db, user.id, bcrypt).catch((e) => {
      console.warn('[register] activation code mint failed:', e?.message || e);
      return null;   // both mails still send; their links continue to work
    });
    sendWelcomeEmail(req.db, user, { activationCode });


    // Session-backed token (sid claim + user_sessions row; plaintext JWT never stored).
    const token = await issueLoginCredential(req.db, user, req, res);

    // Issue an email-verification token + send the verification email. Non-fatal: a
    // mail-transport hiccup must never fail an otherwise-successful registration, and
    // verification is soft (never blocks login) so a missed email can't lock a user out.
    try {
      const verifyToken = newAccountToken();
      await req.db.query(
        `INSERT INTO email_verifications (user_id, email, token_hash, expires_at)
         VALUES ($1, $2, $3, NOW() + INTERVAL '24 hours')`,
        [user.id, user.email, hashToken(verifyToken)]
      );
      await sendEmail(req.db, 'email_verification', user.email, {
        displayName: user.display_name || user.email,
        verifyUrl: `${APP_URL}/verify-email?token=${verifyToken}`,
        expiresIn: '24 hours',
        activationCode,            // same code as the welcome mail — see above
      }, user.id);
    } catch (verifyErr) {
      console.warn('[register] verification email failed:', verifyErr.message);
    }

    res.status(201).json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        display_name: user.display_name,
        avatar_url: user.avatar_url,
        created_at: user.created_at,
        email_verified: user.email_verified,
        is_active: user.is_active,
        credits: user.credits,
        bonus_credits_claimed: user.bonus_credits_claimed
      },
      token,
      message: 'User registered successfully'
    });

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      error: 'Registration failed',
      // SECURITY: error.message not exposed to clients
    });
  }
});

// POST /api/auth/login - User login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Email and password are required'
      });
    }

    const normalizedEmail = email.toLowerCase();
    const emailCandidates = normalizedEmail === 'admin@xenostudio.local'
      ? ['admin@xenostudio.local', 'admin@xenostudio.ai']
      : [normalizedEmail];

    // XENO handle unification: the identifier may also be the user's handle or
    // their @<MAIL_PRIMARY_DOMAIN> address (handle = login = identity = mailbox).
    const loginDomain = mailDomain();
    let handleCandidate = null;
    if (!normalizedEmail.includes('@')) {
      handleCandidate = normalizedEmail; // bare handle
    } else if (normalizedEmail.endsWith(`@${loginDomain}`)) {
      handleCandidate = normalizedEmail.slice(0, -(`@${loginDomain}`.length)); // you@<mail domain>
    }

    // Find user by email OR handle
    const result = await req.db.query(`
      SELECT id, username, email, password_hash, display_name, avatar_url,
             created_at, email_verified, is_active, last_login, credits, bonus_credits_claimed
      FROM users
      WHERE email = ANY($1::text[])
         OR ($2::text IS NOT NULL AND lower(username) = $2::text)
      LIMIT 1
    `, [emailCandidates, handleCandidate]);

    if (result.rows.length === 0) {
      // userId stays null — we do not know who this was, and inventing an id to make
      // the row look complete would be worse than an honest null. The address goes in
      // metadata so a credential-stuffing run against many addresses is still visible.
      await recordSecurityEvent(req.db, EVENTS.LOGIN_FAILED, {
        req, metadata: { reason: 'unknown_account', attemptedEmail: normalizedEmail },
      });
      return res.status(401).json({
        success: false,
        error: 'Invalid email or password'
      });
    }

    const user = result.rows[0];

    // Check if user is active
    if (!user.is_active) {
      // Distinct from a wrong password: this is a suspended account being used, which
      // is exactly the signal you want when reviewing a suspension.
      await recordSecurityEvent(req.db, EVENTS.ACCOUNT_SUSPENDED_BLOCKED, {
        userId: user.id, req, metadata: { method: 'password' },
      });
      return res.status(401).json({
        success: false,
        error: 'Account is deactivated'
      });
    }

    // Verify password
    const passwordValid = await verifyPassword(password, user.password_hash);
    if (!passwordValid) {
      await recordSecurityEvent(req.db, EVENTS.LOGIN_FAILED, {
        userId: user.id, req, metadata: { reason: 'bad_password' },
      });
      return res.status(401).json({
        success: false,
        error: 'Invalid email or password'
      });
    }

    const loginMode = req.get('x-xeno-session-mode') === PREVIEW_MODE ? 'preview' : wantsBrowserSession(req) ? 'browser' : 'token';
    const pendingSecondStep = await secondStepFor(req.db, user, req, res, { mode: loginMode });
    if (pendingSecondStep) {
      return res.status(401).json({ success: false, code: 'two_step_required', error: 'Confirm it’s you with your second step.', methods: await twoStep.methodsFor(req.db, user.id), ...(loginMode === 'token' ? { challenge: pendingSecondStep } : {}) });
    }

    // Update last login
    await req.db.query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id]);
    await recordSecurityEvent(req.db, EVENTS.LOGIN, { userId: user.id, req, metadata: { method: 'password' } });

    // Session-backed token (sid claim + user_sessions row; plaintext JWT never stored).
    const token = await issueLoginCredential(req.db, user, req, res);

    res.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        display_name: user.display_name,
        avatar_url: user.avatar_url,
        created_at: user.created_at,
        email_verified: user.email_verified,
        is_active: user.is_active,
        credits: user.credits,
        bonus_credits_claimed: user.bonus_credits_claimed
      },
      token,
      message: 'Login successful'
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      error: 'Login failed',
      // SECURITY: error.message not exposed to clients
    });
  }
});

// ============================================
// PASSWORD RESET
// ============================================

// GET /api/auth/two-step — is a second step waiting, and how can it be done. POST …/verify finishes it.
router.get('/two-step', async (req, res) => {
  try {
    const info = await twoStep.challengeInfo(req.db, challengeFrom(req));
    res.set('Cache-Control', 'no-store');
    return info ? res.json({ success: true, ...info }) : res.status(404).json({ success: false, code: 'challenge_expired', error: 'Sign in again.' });
  } catch (e) { return twoStepFail(res, e, 'two-step status'); }
});
router.post('/two-step/passkey/options', async (req, res) => {
  try { res.json({ success: true, ...(await twoStep.challengePasskeyOptions(req.db, challengeFrom(req))) }); }
  catch (e) { return twoStepFail(res, e, 'two-step passkey'); }
});
router.post('/two-step/verify', async (req, res) => {
  try {
    const { method, code, response } = req.body || {};
    const done = await twoStep.verifyChallenge(req.db, { token: challengeFrom(req), method, code, response });
    return await completeSignIn(req, res, done.userId, done);
  } catch (e) {
    if (e instanceof twoStep.TwoStepError && e.code === 'code_wrong') recordSecurityEvent(req.db, EVENTS.LOGIN_FAILED, { req, metadata: { reason: 'second_step' } }).catch(() => {});
    return twoStepFail(res, e, 'two-step verify');
  }
});
router.delete('/two-step', async (req, res) => {
  try { await twoStep.dropChallenge(req.db, challengeFrom(req)); res.clearCookie(TWO_STEP_COOKIE, { ...browserCookieOptions(), httpOnly: true }); return res.json({ success: true }); }
  catch (e) { return twoStepFail(res, e, 'two-step cancel'); }
});
// A passkey signs in by itself: it proved the device and the person.
router.post('/passkey/options', async (req, res) => {
  try { res.json({ success: true, ...(await twoStep.passkeySignInOptions(req.db)) }); }
  catch (e) { return twoStepFail(res, e, 'passkey options'); }
});
router.post('/passkey/verify', async (req, res) => {
  try {
    const { ceremonyId, response } = req.body || {};
    const userId = await twoStep.passkeySignIn(req.db, { ceremonyId, response });
    if (!userId) return res.status(401).json({ success: false, code: 'passkey_refused', error: 'That passkey didn’t work. Try again, or sign in another way.' });
    return await completeSignIn(req, res, userId, { mode: req.get('x-xeno-session-mode') === PREVIEW_MODE ? 'preview' : wantsBrowserSession(req) ? 'browser' : 'token', method: 'passkey' });
  } catch (e) { return twoStepFail(res, e, 'passkey sign-in'); }
});

// POST /api/auth/forgot-password — issue a reset link.
// Always responds 200 with the same generic message, whether or not the account
// exists, so the endpoint can't be used to enumerate registered emails.
router.post('/forgot-password', async (req, res) => {
  const generic = {
    success: true,
    message: 'If an account exists for that email, a password reset link is on its way.',
  };
  try {
    const { email } = req.body || {};
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ success: false, error: 'Email is required' });
    }
    const normalizedEmail = email.toLowerCase().trim();

    const { rows } = await req.db.query(
      'SELECT id, email, display_name, password_hash, is_active FROM users WHERE email = $1 LIMIT 1',
      [normalizedEmail]
    );
    const user = rows[0];
    /*
     * An ACTIVE account gets a link, whether or not it already has a password.
     *
     * This used to require `user.password_hash`, which excluded every account
     * created through Google -- 162 of 218 of them. Those users asked to recover
     * their account, were told "a link is on its way", and nothing ever arrived:
     * a silent dead end, and the generic response meant nobody could tell it
     * apart from a working one.
     *
     * Sending it is safe precisely because the link goes TO the address on the
     * account, and for a Google account that address is one the provider already
     * verified. Anyone who can read that inbox can complete a Google sign-in
     * anyway, so this grants no access that was not already reachable.
     *
     * `settingFirstPassword` only changes what the email SAYS. The link, the
     * token and the endpoint are identical -- "reset your password" is confusing
     * to someone who has never had one, and this is the one email that has to be
     * understood on the first read.
     */
    if (user && user.is_active) {
      /* NOT `!user.password_hash` — that is false for every OAuth account,
       * because the NOT NULL column holds a 64-hex placeholder rather than
       * nothing. Written that way, this variant could never fire for the users
       * it was built for: a Google user asking to recover would be told "your
       * current password still works", about a password they have never had. */
      const settingFirstPassword = !hasUsablePassword(user.password_hash);
      const resetToken = newAccountToken();
      await req.db.query(
        `INSERT INTO password_resets (user_id, token_hash, expires_at)
         VALUES ($1, $2, NOW() + INTERVAL '1 hour')`,
        [user.id, hashToken(resetToken)]
      );
      await sendEmail(req.db, 'password_reset', user.email, {
        displayName: user.display_name || user.email,
        resetUrl: `${APP_URL}/reset-password?token=${resetToken}`,
        expiresIn: '1 hour',
        settingFirstPassword,
      }, user.id);
    }
    return res.json(generic);
  } catch (error) {
    // Log server-side but still return the generic 200 — surfacing a 500 here would
    // leak that the address matched a real, erroring account.
    console.error('Forgot-password error:', error.message);
    return res.json(generic);
  }
});

// POST /api/auth/reset-password — consume a reset token and set a new password.
router.post('/reset-password', async (req, res) => {
  try {
    const { token, password } = req.body || {};
    if (!token || !password) {
      return res.status(400).json({ success: false, error: 'Token and new password are required' });
    }
    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ success: false, error: 'Password must be at least 6 characters long' });
    }
    const client = typeof req.db.connect === 'function' ? await req.db.connect() : req.db;
    try {
      await client.query('BEGIN');
      // Atomic single-use claim: only an unused, unexpired token flips to used_at and
      // returns its user, so two concurrent submits can't both reset.
      const claim = await client.query(
        `UPDATE password_resets SET used_at = NOW()
         WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()
         RETURNING user_id`,
        [hashToken(token)]
      );
      if (claim.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          error: 'This reset link is invalid or has expired. Please request a new one.',
        });
      }
      const userId = claim.rows[0].user_id;
      const passwordHash = await hashPassword(password);
      await client.query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [passwordHash, userId]);
      // Security: a reset revokes every existing session (a compromised session must not
      // survive the recovery) and burns any other outstanding reset tokens for this user.
      await client.query('DELETE FROM user_sessions WHERE user_id = $1', [userId]);
      await revokeOidcAndResetsTransactional(client, userId);

      await recordSecurityEventTransactional(client, EVENTS.PASSWORD_RESET, {
        userId,
        req,
        metadata: { method: 'token_reset' },
      });

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      if (client !== req.db) client.release();
    }
    return res.json({ success: true, message: 'Your password has been reset. You can now sign in with your new password.' });
  } catch (error) {
    console.error('Reset-password error:', error.message);
    return res.status(500).json({ success: false, error: 'Failed to reset password' });
  }
});

// ============================================
// EMAIL VERIFICATION (soft — never blocks login)
// ============================================

// POST /api/auth/verify-email — consume an email-verification token.
router.post('/verify-email', async (req, res) => {
  try {
    const { token } = req.body || {};
    if (!token) return res.status(400).json({ success: false, error: 'Verification token is required' });
    const claim = await req.db.query(
      `UPDATE email_verifications SET verified_at = NOW()
       WHERE token_hash = $1 AND verified_at IS NULL AND expires_at > NOW()
       RETURNING user_id`,
      [hashToken(token)]
    );
    if (claim.rows.length === 0) {
      return res.status(400).json({ success: false, error: 'This verification link is invalid or has expired.' });
    }
    await req.db.query('UPDATE users SET email_verified = true WHERE id = $1', [claim.rows[0].user_id]);
    return res.json({ success: true, message: 'Your email has been verified.' });
  } catch (error) {
    console.error('Verify-email error:', error.message);
    return res.status(500).json({ success: false, error: 'Failed to verify email' });
  }
});

// POST /api/auth/resend-verification — re-issue a verification email for the logged-in user.
router.post('/resend-verification', async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) return res.status(401).json({ success: false, error: 'No token provided' });
    let decoded;
    try { decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }); }
    catch { return res.status(401).json({ success: false, error: 'Invalid token' }); }
    if (await sessionRevoked(req.db, decoded)) {
      return res.status(401).json({ success: false, error: 'Session expired or revoked' });
    }

    const { rows } = await req.db.query(
      'SELECT id, email, display_name, email_verified FROM users WHERE id = $1 AND is_active = true',
      [decoded.userId]
    );
    const user = rows[0];
    if (!user) return res.status(401).json({ success: false, error: 'Invalid token' });
    if (user.email_verified) return res.json({ success: true, message: 'Your email is already verified.' });

    const verifyToken = newAccountToken();
    await req.db.query(
      `INSERT INTO email_verifications (user_id, email, token_hash, expires_at)
       VALUES ($1, $2, $3, NOW() + INTERVAL '24 hours')`,
      [user.id, user.email, hashToken(verifyToken)]
    );
    await sendEmail(req.db, 'email_verification', user.email, {
      displayName: user.display_name || user.email,
      verifyUrl: `${APP_URL}/verify-email?token=${verifyToken}`,
      expiresIn: '24 hours',
    }, user.id);
    return res.json({ success: true, message: 'Verification email sent.' });
  } catch (error) {
    console.error('Resend-verification error:', error.message);
    return res.status(500).json({ success: false, error: 'Failed to resend verification email' });
  }
});

// POST /api/auth/refresh - rotate the opaque browser session and CSRF secret.
// The browser-session middleware has already authenticated the cookie and
// enforced double-submit CSRF before this handler runs.
router.post('/refresh', async (req, res) => {
  if (!req.browserSession?.sid) {
    return res.status(401).json({ success: false, error: 'Browser session required' });
  }
  const sessionSecret = crypto.randomBytes(32).toString('base64url');
  const csrfSecret = crypto.randomBytes(32).toString('base64url');
  const transaction = typeof req.db.connect === 'function' ? await req.db.connect() : req.db;
  try {
    await transaction.query('BEGIN');
    const updated = await transaction.query(
      `UPDATE user_sessions
          SET token_hash = $1, expires_at = NOW() + INTERVAL '7 days', last_active_at = NOW()
        WHERE id = $2 AND user_id = $3 AND expires_at > NOW()
        RETURNING id`,
      [hashToken(sessionSecret), req.browserSession.sid, req.browserSession.userId],
    );
    if (!updated.rows.length) {
      await transaction.query('ROLLBACK');
      clearBrowserSessionCookies(res);
      return res.status(401).json({ success: false, error: 'Session expired or revoked' });
    }
    await transaction.query(
      'UPDATE browser_session_state SET csrf_hash = $1, rotated_at = NOW() WHERE sid = $2',
      [hashToken(csrfSecret), req.browserSession.sid],
    );
    await transaction.query('COMMIT');
    const options = browserCookieOptions();
    res.cookie(browserSessionCookies.session, sessionSecret, { ...options, httpOnly: true });
    res.cookie(browserSessionCookies.csrf, csrfSecret, { ...options, httpOnly: false });
    return res.json({ success: true, authenticated: true });
  } catch (error) {
    await transaction.query('ROLLBACK').catch(() => {});
    console.error('Browser session refresh error:', error.message);
    return res.status(500).json({ success: false, error: 'Session refresh failed' });
  } finally {
    if (transaction !== req.db) transaction.release();
  }
});

// One-release bridge for tabs that signed in before browser BFF sessions
// shipped. It accepts the existing bearer once, creates an opaque cookie
// session, and returns no credential. The client deletes the persisted token
// before this request and retains it only in memory until the exchange ends.
router.post('/browser-session', async (req, res) => {
  try {
    if (!wantsBrowserSession(req)) {
      return res.status(400).json({ success: false, error: 'Browser session mode required' });
    }
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ success: false, error: 'Authentication required' });
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    if (await sessionRevoked(req.db, decoded)) {
      return res.status(401).json({ success: false, error: 'Session expired or revoked' });
    }
    const { rows } = await req.db.query(
      `SELECT id, username, email, display_name, avatar_url, created_at,
              email_verified, is_active, credits, bonus_credits_claimed
         FROM users WHERE id = $1 AND is_active = true`,
      [decoded.userId],
    );
    if (!rows.length) return res.status(401).json({ success: false, error: 'Invalid token' });
    await issueBrowserSession(req.db, rows[0], req, res);
    return res.json({ success: true, user: rows[0] });
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, error: 'Invalid or expired token' });
    }
    console.error('Browser session migration error:', error.message);
    return res.status(500).json({ success: false, error: 'Session migration failed' });
  }
});

// GET /api/auth/validate - Validate current session. Exported so XENO Comms' one validation URL
// (GET /api/comms/identity, routes/commsIdentityRoutes.js) answers a session token exactly as this does.
export async function validateSession(req, res) {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'No token provided'
      });
    }

    // Verify JWT token
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    if (await sessionRevoked(req.db, decoded)) {
      return res.status(401).json({ success: false, error: 'Session expired or revoked' });
    }
    
    // Get user from database
    const result = await req.db.query(`
      SELECT id, username, email, display_name, avatar_url, 
             created_at, email_verified, is_active, credits, bonus_credits_claimed
      FROM users 
      WHERE id = $1 AND is_active = true
    `, [decoded.userId]);

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        error: 'Invalid token'
      });
    }

    const user = result.rows[0];

    res.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        display_name: user.display_name,
        avatar_url: user.avatar_url,
        created_at: user.created_at,
        email_verified: user.email_verified,
        is_active: user.is_active,
        credits: user.credits,
        bonus_credits_claimed: user.bonus_credits_claimed
      },
      message: 'Token is valid'
    });

  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        error: 'Invalid token'
      });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: 'Token expired'
      });
    }
    
    console.error('Token validation error:', error);
    res.status(500).json({
      success: false,
      error: 'Token validation failed',
      // SECURITY: error.message not exposed to clients
    });
  }
}
router.get('/validate', validateSession);

// POST /api/auth/logout - Logout (invalidate session)
router.post('/logout', async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (token) {
      // The old code did `bcrypt.hash(token)` and looked that up — bcrypt hashes are
      // salted, so the lookup NEVER matched and logout was a guaranteed no-op.
      // Now: a sid-token deletes its own session row (instant revocation, enforced by
      // resolveAuthedUser); anything else falls back to the sha256(token) lookup.
      let decoded = null;
      try { decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] }); } catch { /* fall through */ }
      if (decoded?.sid) {
        await req.db.query(
          'DELETE FROM user_sessions WHERE id = $1 AND user_id = $2',
          [decoded.sid, decoded.userId]
        );
      } else {
        await req.db.query('DELETE FROM user_sessions WHERE token_hash = $1', [hashToken(token)]);
      }
      // A logout is half of every session's story. Without it you can see sign-ins
      // and never tell a session that ended from one still open — which is exactly
      // the question asked when reviewing a compromise.
      await recordSecurityEvent(req.db, EVENTS.LOGOUT, {
        userId: decoded?.userId || null, req, metadata: { bySid: Boolean(decoded?.sid) },
      });
    }

    clearBrowserSessionCookies(res);
    res.json({
      success: true,
      message: 'Logged out successfully'
    });

  } catch (error) {
    console.error('Logout error:', error);
    clearBrowserSessionCookies(res);
    res.json({
      success: true,
      message: 'Logged out successfully'
    });
  }
});

// POST /api/auth/migrate - Migrate existing user table and create necessary tables
router.post('/migrate', async (req, res) => {
  try {
    if (!requireSetupToken(req, res)) return;
    const adminPasswordPlain = resolveAdminPassword(req, res);
    if (adminPasswordPlain === null) return;
    console.log('🔧 Starting database migration for authentication system...');
    const adminUserId = '9bcd1624-e26b-46ec-81f5-17d9b575c992';
    const adminEmail = 'admin@xenostudio.local';
    const legacyAdminEmail = 'admin@xenostudio.ai';

    // Step 1: user_sessions schema is owned by database/migrations/ — this route
    // previously did `DROP TABLE IF EXISTS user_sessions` and recreated it, which
    // destroyed every live session on a world-reachable(-behind-setup-token) endpoint.
    // The route is now strictly ADDITIVE: no DROPs, ever.

    // Step 3: Check if admin user exists and update/create it
    const adminCheck = await req.db.query(
      'SELECT id FROM users WHERE id = $1 OR email IN ($2, $3)',
      [adminUserId, adminEmail, legacyAdminEmail]
    );
    
    if (adminCheck.rows.length === 0) {
      // Create new admin user
      const adminPasswordHash = await hashPassword(adminPasswordPlain);
      
      await req.db.query(`
        INSERT INTO users (id, username, email, password_hash, display_name, email_verified, is_active)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (id) DO UPDATE SET 
          username = EXCLUDED.username,
          password_hash = EXCLUDED.password_hash,
          display_name = EXCLUDED.display_name,
          email_verified = EXCLUDED.email_verified,
          is_active = EXCLUDED.is_active
      `, [adminUserId, 'admin', adminEmail, adminPasswordHash, 'XenoStudio Admin', true, true]);
      console.log('✅ Admin user created');
    } else {
      // Update existing admin user with hashed password
      const adminPasswordHash = await hashPassword(adminPasswordPlain);
      await req.db.query(`
        UPDATE users 
        SET password_hash = $1, email_verified = true, is_active = true, username = 'admin', display_name = 'XenoStudio Admin'
        WHERE id = $2 OR email IN ($3, $4)
      `, [adminPasswordHash, adminUserId, adminEmail, legacyAdminEmail]);
      console.log('✅ Admin user updated');
    }

    res.json({
      success: true,
      message: 'Database migration completed successfully'
    });

  } catch (error) {
    console.error('Migration error:', error);
    res.status(500).json({
      success: false,
      error: 'Migration failed',
      // SECURITY: error.message not exposed to clients
    });
  }
});

// The three roles (user < moderator < admin); anything else, `service` included, reads as `user`.
export const meRole = (role) => (role === 'admin' || role === 'moderator' ? role : 'user');

// GET /api/auth/me - Get current user profile
router.get('/me', async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required'
      });
    }

    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    if (await sessionRevoked(req.db, decoded)) {
      return res.status(401).json({ success: false, error: 'Session expired or revoked' });
    }
    
    const result = await req.db.query(`
      SELECT id, username, email, display_name, avatar_url, 
             created_at, last_login, email_verified, is_active, credits, bonus_credits_claimed, role
      FROM users 
      WHERE id = $1
    `, [decoded.userId]);

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        error: 'User not found'
      });
    }

    const user = result.rows[0];

    res.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        display_name: user.display_name,
        avatar_url: user.avatar_url,
        created_at: user.created_at,
        last_login: user.last_login,
        email_verified: user.email_verified,
        is_active: user.is_active,
        credits: user.credits,
        bonus_credits_claimed: user.bonus_credits_claimed,
        // The ROLE the session already has, so a page shows staff tools to staff without probing a staff-only route
        // (the workspace's Support and Releases pages did, and every customer got 403/404s, 2026-10-24). KIND and
        // ROLE are separate axes (XENO ACCOUNT - ARCHITECTURE §2.7): `service` is a kind stored in the role column,
        // so it reads as role `user`. A label for the UI only — every staff route still checks for itself.
        role: meRole(user.role),
        kind: user.role === 'service' ? 'service' : 'human'
      }
    });

  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: 'Invalid or expired token'
      });
    }
    
    console.error('Profile fetch error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch user profile',
      // SECURITY: error.message not exposed to clients
    });
  }
});

// PUT /api/auth/profile - Update user profile
router.put('/profile', async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required'
      });
    }

    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    if (await sessionRevoked(req.db, decoded)) {
      return res.status(401).json({ success: false, error: 'Session expired or revoked' });
    }
    const { display_name, username, avatar_url } = req.body;

    // Build dynamic update query
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (display_name !== undefined) {
      updates.push(`display_name = $${paramCount}`);
      values.push(display_name);
      paramCount++;
    }

    if (username !== undefined) {
      // Check if username is already taken
      const existingUser = await req.db.query(
        'SELECT id FROM users WHERE username = $1 AND id != $2',
        [username.toLowerCase(), decoded.userId]
      );
      if (existingUser.rows.length > 0) {
        return res.status(400).json({
          success: false,
          error: 'Username is already taken'
        });
      }
      updates.push(`username = $${paramCount}`);
      values.push(username.toLowerCase());
      paramCount++;
    }

    if (avatar_url !== undefined) {
      updates.push(`avatar_url = $${paramCount}`);
      values.push(avatar_url);
      paramCount++;
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No fields to update'
      });
    }

    updates.push(`updated_at = NOW()`);
    values.push(decoded.userId);

    const result = await req.db.query(`
      UPDATE users
      SET ${updates.join(', ')}
      WHERE id = $${paramCount}
      RETURNING id, username, email, display_name, avatar_url, created_at, email_verified, is_active, credits, bonus_credits_claimed
    `, values);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    const user = result.rows[0];

    res.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        display_name: user.display_name,
        avatar_url: user.avatar_url,
        created_at: user.created_at,
        email_verified: user.email_verified,
        is_active: user.is_active,
        credits: user.credits,
        bonus_credits_claimed: user.bonus_credits_claimed
      },
      message: 'Profile updated successfully'
    });

  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: 'Invalid or expired token'
      });
    }

    console.error('Profile update error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update profile',
      // SECURITY: error.message not exposed to clients
    });
  }
});

// PUT /api/auth/password - Change password
router.put('/password', async (req, res) => {
  try {
    // Use the same resolver as every other authenticated route. The browser session
    // middleware injects a short-lived internal bearer before this router runs, so
    // reloads authenticate through the real session instead of a marker the browser
    // deliberately removes from the wire.
    const resolved = await resolveAuthedUser(req);
    if (!resolved.user) return res.status(resolved.status || 401).json({ success: false, error: resolved.error || 'Authentication required' });
    const userId = resolved.user.id;
    const { current_password, new_password } = req.body;

    if (!current_password || !new_password) {
      return res.status(400).json({ success: false, error: 'Current password and new password are required' });
    }
    if (typeof new_password !== 'string' || new_password.length < 6) {
      return res.status(400).json({ success: false, error: 'New password must be at least 6 characters long' });
    }

    const client = typeof req.db.connect === 'function' ? await req.db.connect() : req.db;
    let reissued = false;
    let sessionSecret = null;
    let csrfSecret = null;
    try {
      await client.query('BEGIN');
      const userResult = await client.query('SELECT id, password_hash FROM users WHERE id = $1 FOR UPDATE', [userId]);
      if (userResult.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ success: false, error: 'User not found' });
      }
      if (!await verifyPassword(current_password, userResult.rows[0].password_hash)) {
        await client.query('ROLLBACK');
        return res.status(400).json({ success: false, error: 'Current password is incorrect' });
      }

      const newPasswordHash = await hashPassword(new_password);
      await client.query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [newPasswordHash, userId]);

      /* Every OTHER session dies; THIS one is re-issued.
       *
       * The security requirement is that a stolen credential cannot outlive a password
       * change — that is about the sessions the user is NOT holding. Deleting the
       * caller's own session too was over-broad, and it failed in the worst direction:
       * the request that just proved knowledge of the current password got logged out,
       * while the tab carried on believing it was signed in.
       *
       * Re-issuing rather than keeping is what makes this safe: the session id survives
       * so the user stays where they are, but the cookie SECRETS are replaced, so any
       * copy of the old cookie is dead. Same mechanism as POST /refresh above.
       *
       * A caller with no browser session (a bearer or API key) keeps the strict old
       * behaviour: nothing to re-issue, so every session goes, including its own.
       */
      const currentSid = req.browserSession?.sid || null;
      if (currentSid) {
        sessionSecret = crypto.randomBytes(32).toString('base64url');
        csrfSecret = crypto.randomBytes(32).toString('base64url');
        await client.query('DELETE FROM user_sessions WHERE user_id = $1 AND id <> $2', [userId, currentSid]);
        const rotated = await client.query(
          `UPDATE user_sessions
              SET token_hash = $1, expires_at = NOW() + INTERVAL '7 days', last_active_at = NOW()
            WHERE id = $2 AND user_id = $3 AND expires_at > NOW()
            RETURNING id`,
          [hashToken(sessionSecret), currentSid, userId],
        );
        if (!rotated.rows.length) {
          // The session vanished mid-request. Fail CLOSED: drop everything rather
          // than leave a session whose secret the caller was never handed.
          await client.query('DELETE FROM user_sessions WHERE user_id = $1', [userId]);
          reissued = false;
        } else {
          await client.query(
            'UPDATE browser_session_state SET csrf_hash = $1, rotated_at = NOW() WHERE sid = $2',
            [hashToken(csrfSecret), currentSid],
          );
          reissued = true;
        }
      } else {
        await client.query('DELETE FROM user_sessions WHERE user_id = $1', [userId]);
        reissued = false;
      }

      // Revoke outstanding reset links, OIDC sessions, and refresh tokens
      await revokeOidcAndResetsTransactional(client, userId);

      // Audit event recorded transactionally inside the transaction
      await recordSecurityEventTransactional(client, EVENTS.PASSWORD_CHANGED, {
        userId,
        req,
        metadata: {
          method: 'authenticated_password_change',
          authKind: resolved.auth?.kind || 'unknown',
          sessionReissued: reissued,
        },
      });

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      if (client !== req.db) client.release();
    }

    if (reissued && sessionSecret && csrfSecret) {
      const options = browserCookieOptions();
      res.cookie(browserSessionCookies.session, sessionSecret, { ...options, httpOnly: true });
      res.cookie(browserSessionCookies.csrf, csrfSecret, { ...options, httpOnly: false });
    }

    // `signedOut` tells the client which outcome it got, so it never has to infer
    // one from a later 401 on an unrelated request.
    return res.json({
      success: true,
      signedOut: !reissued,
      message: reissued
        ? 'Password changed. Other devices have been signed out.'
        : 'Password changed successfully. Please sign in again.',
    });
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') return res.status(401).json({ success: false, error: 'Invalid or expired token' });
    console.error('Password change error:', error);
    return res.status(500).json({ success: false, error: 'Failed to change password' });
  }
});

// POST /api/auth/admin-reset-password - Admin-only recovery for accounts whose email
// cannot receive mail. This is deliberately separate from the user's current-password
// change: admin recovery proves admin auth, revokes every session, burns every reset
// token, revokes OAuth/OIDC credentials, and records who initiated it transactionally.
router.post('/admin-reset-password', authMiddleware, requireAdmin, async (req, res) => {
  try {
    const { userId, new_password } = req.body || {};
    if (!userId || typeof userId !== 'string' || !new_password || typeof new_password !== 'string') {
      return res.status(400).json({ success: false, error: 'userId and new_password are required' });
    }
    if (new_password.length < 6) {
      return res.status(400).json({ success: false, error: 'New password must be at least 6 characters long' });
    }
    const hash = await hashPassword(new_password);
    const client = typeof req.db.connect === 'function' ? await req.db.connect() : req.db;
    let sessionsRevoked = 0;
    let resetsBurned = 0;
    try {
      await client.query('BEGIN');
      const target = await client.query('SELECT id, email FROM users WHERE id=$1 FOR UPDATE', [userId]);
      if (!target.rows.length) {
        await client.query('ROLLBACK');
        return res.status(404).json({ success: false, error: 'User not found' });
      }
      await client.query('UPDATE users SET password_hash=$1, updated_at=NOW() WHERE id=$2', [hash, userId]);
      const revoked = await client.query('DELETE FROM user_sessions WHERE user_id=$1', [userId]);
      const burned = await client.query('UPDATE password_resets SET used_at=NOW() WHERE user_id=$1 AND used_at IS NULL', [userId]);
      sessionsRevoked = revoked.rowCount || 0;
      resetsBurned = burned.rowCount || 0;

      // Revoke outstanding reset links, OIDC sessions, and refresh tokens
      await revokeOidcAndResetsTransactional(client, userId);

      // Audit event recorded transactionally inside the transaction
      await recordSecurityEventTransactional(client, EVENTS.PASSWORD_RESET_ADMIN, {
        userId, req, metadata: { initiatedBy: req.user.id, method: 'admin_initiated', sessionsRevoked, resetsBurned },
      });

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      if (client !== req.db) client.release();
    }
    return res.json({ success: true, sessionsRevoked, resetsBurned, message: 'Password reset. All sessions and outstanding reset links were revoked.' });
  } catch (error) {
    console.error('[auth] admin password reset failed:', error.message);
    return res.status(500).json({ success: false, error: 'Admin password reset failed' });
  }
});

// GET /api/auth/usage - Get usage statistics
router.get('/usage', async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required'
      });
    }

    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    if (await sessionRevoked(req.db, decoded)) {
      return res.status(401).json({ success: false, error: 'Session expired or revoked' });
    }

    // Account metadata plus the canonical double-entry ledger view. The former
    // implementation inferred total use as `1000 - users.credits`, which breaks
    // as soon as an account buys credits and made funded balances report zero
    // usage. The ledger owns balance and lifetimes; the user row only owns the
    // welcome-bonus flag and membership date.
    const userResult = await req.db.query(
      'SELECT id, bonus_credits_claimed, created_at FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    const user = userResult.rows[0];

    const [credits, usageResult] = await Promise.all([
      creditsView(req.db, decoded.userId),
      req.db.query(
        `SELECT COALESCE(NULLIF(description,''), reference_type, 'metered_action') AS feature,
                (-amount)::bigint AS credits_used_micro, created_at
           FROM credit_transactions
          WHERE user_id = $1 AND type = 'debit' AND amount < 0
          ORDER BY created_at DESC
          LIMIT 100`,
        [decoded.userId],
      ),
    ]);
    const usageHistory = usageResult.rows.map((entry) => ({
      feature: entry.feature,
      credits_used: wholeCredits(entry.credits_used_micro),
      created_at: entry.created_at,
    }));

    res.json({
      success: true,
      usage: {
        current_credits: credits.balance,
        total_credits_earned: credits.lifetime_earned,
        credits_used: credits.lifetime_spent,
        bonus_claimed: user.bonus_credits_claimed,
        member_since: user.created_at,
        history: usageHistory
      }
    });

  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: 'Invalid or expired token'
      });
    }

    console.error('Usage fetch error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch usage data',
      // SECURITY: error.message not exposed to clients
    });
  }
});

// POST /api/auth/use-credits - Deduct credits for a feature
router.post('/use-credits', async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required'
      });
    }

    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    if (await sessionRevoked(req.db, decoded)) {
      return res.status(401).json({ success: false, error: 'Session expired or revoked' });
    }
    const { feature, amount } = req.body;

    if (!feature || !amount || amount <= 0) {
      return res.status(400).json({
        success: false,
        error: 'Feature and positive amount are required'
      });
    }

    // Deduct via the canonical v2 ledger (mirrors users.credits). Was: a direct
    // `UPDATE users SET credits = credits - n`, which drifted the mirror below the ledger.
    const debit = await deductCredits(req.db, decoded.userId, amount, { surface: 'feature', operation: String(feature) });
    if (!debit.success) {
      return res.status(400).json({
        success: false,
        error: debit.error || 'Insufficient credits',
        current_credits: debit.currentCredits ?? 0,
        required: amount,
      });
    }
    const updateResult = { rows: [{ credits: debit.newBalance }] };

    // Log usage
    try {
      await req.db.query(
        'INSERT INTO credit_usage (user_id, feature, credits_used) VALUES ($1, $2, $3)',
        [decoded.userId, feature, amount]
      );
    } catch (e) {
      console.log('Could not log credit usage:', e.message);
    }

    res.json({
      success: true,
      message: 'Credits deducted successfully',
      credits_used: amount,
      remaining_credits: updateResult.rows[0].credits
    });

  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: 'Invalid or expired token'
      });
    }

    console.error('Credit usage error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to use credits',
      // SECURITY: error.message not exposed to clients
    });
  }
});

// DELETE /api/auth/account - Delete user account
router.delete('/account', async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required'
      });
    }

    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    if (await sessionRevoked(req.db, decoded)) {
      return res.status(401).json({ success: false, error: 'Session expired or revoked' });
    }
    const { password } = req.body;

    if (!password) {
      return res.status(400).json({
        success: false,
        error: 'Password is required to delete account'
      });
    }

    // Get user and verify password
    const userResult = await req.db.query(
      'SELECT id, password_hash FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    const user = userResult.rows[0];
    const passwordValid = await verifyPassword(password, user.password_hash);

    if (!passwordValid) {
      return res.status(400).json({
        success: false,
        error: 'Incorrect password'
      });
    }

    // 🔴 ONE erasure procedure, not a hard DELETE. Dogfooding 2026-09-17 (F23):
    // this route ran `DELETE FROM users`, which is neither erasure nor safe —
    // the ledger and usage rows kept a dangling subject id (financial facts must
    // survive, but tied to a TOMBSTONE), the subject's agents lost their identity
    // rows by cascade while their user rows and keys stayed alive and unowned,
    // e-mail and security rows kept the address and IPs, and the vault was left
    // to a cascade. eraseSubject is the audited path the OIDC route already
    // used; both doors now open onto the same room.
    const { eraseSubject } = await import('../utils/gdprErasure.js');
    const result = await eraseSubject(req.db, decoded.userId);

    res.json({
      success: true,
      message: 'Account deleted successfully',
      erased: result,
    });

  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: 'Invalid or expired token'
      });
    }

    console.error('Account deletion error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete account',
      // SECURITY: error.message not exposed to clients
    });
  }
});

// POST /api/auth/claim-bonus - Claim one-time bonus credits
router.post('/claim-bonus', async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'No token provided'
      });
    }

    // Verify JWT token
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    if (await sessionRevoked(req.db, decoded)) {
      return res.status(401).json({ success: false, error: 'Session expired or revoked' });
    }
    
    // Get user from database with credits and bonus status
    const userResult = await req.db.query(
      'SELECT id, username, email, display_name, credits, bonus_credits_claimed, is_active FROM users WHERE id = $1 AND is_active = true',
      [decoded.userId]
    );
    const user = userResult.rows[0];

    if (!user) {
      return res.status(401).json({ 
        success: false, 
        error: 'Invalid token' 
      });
    }

    // Idempotent by contract: a refresh, network retry, or two open tabs must
    // converge on one grant and the same authoritative ledger balance.
    if (user.bonus_credits_claimed) {
      const credits = await creditsView(req.db, user.id);
      return res.json({ success: true, already_claimed: true, credits: credits.balance });
    }

    const onboarding = await req.db.query(
      `SELECT 1 FROM user_onboarding
        WHERE user_id = $1 AND (completed_at IS NOT NULL OR skipped_at IS NOT NULL)`,
      [user.id],
    );
    if (onboarding.rows.length === 0) {
      return res.status(409).json({ success: false, error: 'Complete onboarding before receiving welcome credits' });
    }

    // The welcome is a HANDSHAKE, not a grant: it issues this week's allowance (the
    // free tier's one mechanism — see FREE_SIGNUP_CREDITS above) and marks the claim.
    // ensureQuota refuses an unverified mailbox (EMAIL_UNVERIFIED → 403 below).
    const { ensureQuota } = await import('../services/quotaService.js');
    const { getEffectivePlan } = await import('../services/effectivePlan.js');
    const { plan } = await getEffectivePlan(req.db, user.id);
    const quota = await ensureQuota(req.db, user.id, plan);
    await req.db.query('UPDATE users SET bonus_credits_claimed = true WHERE id = $1 AND bonus_credits_claimed = false', [user.id]);
    const credits = await creditsView(req.db, user.id);

    res.json({
      success: true,
      message: 'Your weekly allowance is ready.',
      credits: credits.balance,
      allowance: { credits: quota.creditsTotal ?? null, resetsAt: quota.resetsAt ?? null, plan },
      welcome_amount: quota.creditsTotal ?? null,
    });

  } catch (error) {
    if (error.code === 'EMAIL_UNVERIFIED') return res.status(403).json({ success: false, error: 'email_unverified', message: error.message });
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        error: 'Invalid token'
      });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: 'Token expired'
      });
    }
    
    console.error('Bonus claim error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to claim bonus credits'
    });
  }
});

// ============================================
// OAUTH ROUTES - GOOGLE
// ============================================

// GET /api/auth/google - Initiate Google OAuth
router.get('/google', async (req, res) => {
  try {
    const config = OAUTH_CONFIG.google;
    if (!config.clientId) {
      return res.status(500).json({ success: false, error: 'Google OAuth not configured' });
    }

    const state = generateState();
    const returnUrl = req.query.returnUrl || '/workspace';

    // Store state in Redis
    await storeOAuthState(state, {
      // The access-code invitation, captured where the flow STARTS (that host has the cookie) and kept server-side,
      // because the provider returns to OIDC/OAuth callback on xenostudio.ai, where a __Host- cookie set on
      // xenosystem.ai is never sent.
      gateInvite: hasGateInvite(req.headers.cookie), shareInvite: hasShareInvite(req.headers.cookie), ...(await linkOr(req, 'google')), provider: 'google', returnUrl, createdAt: Date.now() });

    const params = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: config.callbackUrl,
      response_type: 'code',
      scope: config.scopes.join(' '),
      state: state,
      access_type: 'offline',
      prompt: 'consent'
    });

    res.redirect(`${config.authUrl}?${params.toString()}`);
  } catch (error) {
    if (error instanceof LinkRefused) return res.redirect(`${SETTINGS_SECURITY}?link_error=${error.message}`);
    console.error('Google OAuth init error:', error);
    res.redirect(`${FRONTEND_URL}/login?error=oauth_failed`);
  }
});

// GET /api/auth/google/callback - Google OAuth callback
router.get('/google/callback', async (req, res) => {
  try {
    const { code, state, error: oauthError } = req.query;

    if (oauthError) {
      if (state) {
        const deniedState = await consumeOAuthState(state).catch(() => null);
        if (deniedState?.integrationOperationId) {
          await rejectIntegrationOperation(req.db, { operationId: deniedState.integrationOperationId, userId: deniedState.linkUserId, rejection: 'access_denied' }).catch(() => {});
        }
      }
      console.error('Google OAuth error:', oauthError);
      return res.redirect(`${FRONTEND_URL}/login?error=access_denied`);
    }

    if (!code || !state) {
      return res.redirect(`${FRONTEND_URL}/login?error=invalid_request`);
    }

    // Verify state from Redis
    const stateData = await consumeOAuthState(state);
    if (!stateData || stateData.provider !== 'google') {
      return res.redirect(`${FRONTEND_URL}/login?error=invalid_state`);
    }
    if (stateData.integrationOperationId) {
      await markIntegrationOperationExchanging(req.db, { operationId: stateData.integrationOperationId, userId: stateData.linkUserId }).catch(() => {});
    }
    req.oauthGateInvite = stateData.gateInvite === true;
    req.oauthShareInvite = stateData.shareInvite === true;

    const config = OAUTH_CONFIG.google;

    // Exchange code for tokens
    const tokenResponse = await fetch(config.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        code: code,
        grant_type: 'authorization_code',
        redirect_uri: config.callbackUrl
      })
    });

    const tokens = await tokenResponse.json();
    if (!tokens.access_token) {
      if (stateData.integrationOperationId) {
        await rejectIntegrationOperation(req.db, { operationId: stateData.integrationOperationId, userId: stateData.linkUserId, rejection: 'token_failed' }).catch(() => {});
      }
      console.error('Google token error:', tokens);
      return res.redirect(`${FRONTEND_URL}/login?error=token_failed`);
    }

    // Get user info
    const userResponse = await fetch(config.userInfoUrl, {
      headers: { Authorization: `Bearer ${tokens.access_token}` }
    });

    const googleUser = await userResponse.json();
    if (!googleUser.id) {
      if (stateData.integrationOperationId) {
        await rejectIntegrationOperation(req.db, { operationId: stateData.integrationOperationId, userId: stateData.linkUserId, rejection: 'user_fetch_failed' }).catch(() => {});
      }
      return res.redirect(`${FRONTEND_URL}/login?error=user_fetch_failed`);
    }

    // Find or create user
    if (stateData.linkUserId) return await finishLink(req, res, stateData, 'google', { id: googleUser.id, email: googleUser.email, avatar: googleUser.picture, username: googleUser.email?.split('@')[0] });
    const { user, isNew } = await findOrCreateOAuthUserWithReq(req, 'google', {
      id: googleUser.id,
      email: googleUser.email,
      name: googleUser.name,
      avatar: googleUser.picture,
      username: googleUser.email?.split('@')[0]
    });

    // Session-backed JWT (sid claim + unified user_sessions row; same issuer as
    // password login so revocation works identically for OAuth sign-ins).
    const returnUrl = stateData.returnUrl || '/workspace';
    await finishOAuth(req, res, user, returnUrl, isNew);

  } catch (error) {
    // A closed registration or a suspended account is a DECISION, not a failure.
    // Reporting either as callback_failed would send a refused user into a retry
    // loop against a door that is never going to open.
    if (error instanceof AccountCreationBlockedError || error instanceof AccountSuspendedError) {
      console.warn('Google OAuth refused:', error.code);
      return res.redirect(`${FRONTEND_URL}/login?error=${error.code}`);
    }
    console.error('Google OAuth callback error:', error);
    res.redirect(`${FRONTEND_URL}/login?error=callback_failed`);
  }
});

// ============================================
// OAUTH ROUTES - GITHUB
// ============================================

// GET /api/auth/github - Initiate GitHub OAuth
router.get('/github', async (req, res) => {
  try {
    const config = OAUTH_CONFIG.github;
    if (!config.clientId) {
      return res.status(500).json({ success: false, error: 'GitHub OAuth not configured' });
    }

    const state = generateState();
    const returnUrl = req.query.returnUrl || '/workspace';

    await storeOAuthState(state, {
      // The access-code invitation, captured where the flow STARTS (that host has the cookie) and kept server-side,
      // because the provider returns to OIDC/OAuth callback on xenostudio.ai, where a __Host- cookie set on
      // xenosystem.ai is never sent.
      gateInvite: hasGateInvite(req.headers.cookie), shareInvite: hasShareInvite(req.headers.cookie), ...(await linkOr(req, 'github')), provider: 'github', returnUrl, createdAt: Date.now() });

    const params = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: config.callbackUrl,
      scope: config.scopes.join(' '),
      state: state
    });

    res.redirect(`${config.authUrl}?${params.toString()}`);
  } catch (error) {
    if (error instanceof LinkRefused) return res.redirect(`${SETTINGS_SECURITY}?link_error=${error.message}`);
    console.error('GitHub OAuth init error:', error);
    res.redirect(`${FRONTEND_URL}/login?error=oauth_failed`);
  }
});

// GET /api/auth/github/callback - GitHub OAuth callback
router.get('/github/callback', async (req, res) => {
  try {
    const { code, state, error: oauthError } = req.query;

    if (oauthError) {
      if (state) {
        const deniedState = await consumeOAuthState(state).catch(() => null);
        if (deniedState?.integrationOperationId) {
          await rejectIntegrationOperation(req.db, { operationId: deniedState.integrationOperationId, userId: deniedState.linkUserId, rejection: 'access_denied' }).catch(() => {});
        }
      }
      console.error('GitHub OAuth error:', oauthError);
      return res.redirect(`${FRONTEND_URL}/login?error=access_denied`);
    }

    if (!code || !state) {
      return res.redirect(`${FRONTEND_URL}/login?error=invalid_request`);
    }

    const stateData = await consumeOAuthState(state);
    if (!stateData || stateData.provider !== 'github') {
      return res.redirect(`${FRONTEND_URL}/login?error=invalid_state`);
    }
    if (stateData.integrationOperationId) {
      await markIntegrationOperationExchanging(req.db, { operationId: stateData.integrationOperationId, userId: stateData.linkUserId }).catch(() => {});
    }
    req.oauthGateInvite = stateData.gateInvite === true;
    req.oauthShareInvite = stateData.shareInvite === true;

    const config = OAUTH_CONFIG.github;

    // Exchange code for token
    const tokenResponse = await fetch(config.tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/json'
      },
      body: new URLSearchParams({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        code: code,
        redirect_uri: config.callbackUrl
      })
    });

    const tokens = await tokenResponse.json();
    if (!tokens.access_token) {
      if (stateData.integrationOperationId) {
        await rejectIntegrationOperation(req.db, { operationId: stateData.integrationOperationId, userId: stateData.linkUserId, rejection: 'token_failed' }).catch(() => {});
      }
      console.error('GitHub token error:', tokens);
      return res.redirect(`${FRONTEND_URL}/login?error=token_failed`);
    }

    // Get user info
    const userResponse = await fetch(config.userInfoUrl, {
      headers: {
        Authorization: `Bearer ${tokens.access_token}`,
        Accept: 'application/vnd.github.v3+json',
        'User-Agent': 'XenoStudio'
      }
    });

    const githubUser = await userResponse.json();
    if (!githubUser.id) {
      if (stateData.integrationOperationId) {
        await rejectIntegrationOperation(req.db, { operationId: stateData.integrationOperationId, userId: stateData.linkUserId, rejection: 'user_fetch_failed' }).catch(() => {});
      }
      return res.redirect(`${FRONTEND_URL}/login?error=user_fetch_failed`);
    }

    // Get primary email if not public
    let email = githubUser.email;
    if (!email) {
      try {
        const emailsResponse = await fetch(config.userEmailsUrl, {
          headers: {
            Authorization: `Bearer ${tokens.access_token}`,
            Accept: 'application/vnd.github.v3+json',
            'User-Agent': 'XenoStudio'
          }
        });
        const emails = await emailsResponse.json();
        const primaryEmail = emails.find(e => e.primary && e.verified);
        email = primaryEmail?.email || emails[0]?.email;
      } catch (e) {
        console.log('Could not fetch GitHub emails:', e.message);
      }
    }

    // Find or create user
    if (stateData.linkUserId) return await finishLink(req, res, stateData, 'github', { id: String(githubUser.id), email, avatar: githubUser.avatar_url, username: githubUser.login });
    const { user, isNew } = await findOrCreateOAuthUserWithReq(req, 'github', {
      id: String(githubUser.id),
      email: email,
      name: githubUser.name || githubUser.login,
      avatar: githubUser.avatar_url,
      username: githubUser.login
    });

    // Session-backed JWT (sid claim + unified user_sessions row; same issuer as
    // password login so revocation works identically for OAuth sign-ins).
    const returnUrl = stateData.returnUrl || '/workspace';
    await finishOAuth(req, res, user, returnUrl, isNew);

  } catch (error) {
    if (error instanceof AccountCreationBlockedError || error instanceof AccountSuspendedError) {
      console.warn('GitHub OAuth refused:', error.code);
      return res.redirect(`${FRONTEND_URL}/login?error=${error.code}`);
    }
    console.error('GitHub OAuth callback error:', error);
    res.redirect(`${FRONTEND_URL}/login?error=callback_failed`);
  }
});

// ============================================
// OAUTH ROUTES - TWITTER/X (OAuth 2.0 with PKCE)
// ============================================

// GET /api/auth/twitter - Initiate Twitter OAuth
router.get('/twitter', async (req, res) => {
  try {
    const config = OAUTH_CONFIG.twitter;
    if (!config.clientId) {
      return res.status(500).json({ success: false, error: 'Twitter OAuth not configured' });
    }

    const state = generateState();
    const codeVerifier = generateCodeVerifier();
    const codeChallenge = generateCodeChallenge(codeVerifier);
    const returnUrl = req.query.returnUrl || '/workspace';

    // Store state and PKCE verifier in Redis
    await storeOAuthState(state, {
      // The access-code invitation, captured where the flow STARTS (that host has the cookie) and kept server-side,
      // because the provider returns to OIDC/OAuth callback on xenostudio.ai, where a __Host- cookie set on
      // xenosystem.ai is never sent.
      gateInvite: hasGateInvite(req.headers.cookie), shareInvite: hasShareInvite(req.headers.cookie), ...(await linkOr(req, 'twitter')),
      provider: 'twitter',
      returnUrl,
      codeVerifier,
      createdAt: Date.now()
    });

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: config.clientId,
      redirect_uri: config.callbackUrl,
      scope: config.scopes.join(' '),
      state: state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256'
    });

    res.redirect(`${config.authUrl}?${params.toString()}`);
  } catch (error) {
    if (error instanceof LinkRefused) return res.redirect(`${SETTINGS_SECURITY}?link_error=${error.message}`);
    console.error('Twitter OAuth init error:', error);
    res.redirect(`${FRONTEND_URL}/login?error=oauth_failed`);
  }
});

// GET /api/auth/twitter/callback - Twitter OAuth callback
router.get('/twitter/callback', async (req, res) => {
  try {
    const { code, state, error: oauthError } = req.query;

    if (oauthError) {
      if (state) {
        const deniedState = await consumeOAuthState(state).catch(() => null);
        if (deniedState?.integrationOperationId) {
          await rejectIntegrationOperation(req.db, { operationId: deniedState.integrationOperationId, userId: deniedState.linkUserId, rejection: 'access_denied' }).catch(() => {});
        }
      }
      console.error('Twitter OAuth error:', oauthError);
      return res.redirect(`${FRONTEND_URL}/login?error=access_denied`);
    }

    if (!code || !state) {
      return res.redirect(`${FRONTEND_URL}/login?error=invalid_request`);
    }

    const stateData = await consumeOAuthState(state);
    if (!stateData || stateData.provider !== 'twitter') {
      return res.redirect(`${FRONTEND_URL}/login?error=invalid_state`);
    }
    if (stateData.integrationOperationId) {
      await markIntegrationOperationExchanging(req.db, { operationId: stateData.integrationOperationId, userId: stateData.linkUserId }).catch(() => {});
    }
    req.oauthGateInvite = stateData.gateInvite === true;
    req.oauthShareInvite = stateData.shareInvite === true;

    const config = OAUTH_CONFIG.twitter;
    const basicAuth = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64');

    // Exchange code for token with PKCE verifier
    const tokenResponse = await fetch(config.tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': `Basic ${basicAuth}`
      },
      body: new URLSearchParams({
        code: code,
        grant_type: 'authorization_code',
        redirect_uri: config.callbackUrl,
        code_verifier: stateData.codeVerifier
      })
    });

    const tokens = await tokenResponse.json();
    if (!tokens.access_token) {
      if (stateData.integrationOperationId) {
        await rejectIntegrationOperation(req.db, { operationId: stateData.integrationOperationId, userId: stateData.linkUserId, rejection: 'token_failed' }).catch(() => {});
      }
      console.error('Twitter token error:', tokens);
      return res.redirect(`${FRONTEND_URL}/login?error=token_failed`);
    }

    // Get user info
    const userResponse = await fetch(`${config.userInfoUrl}?user.fields=profile_image_url,name,username`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` }
    });

    const twitterData = await userResponse.json();
    const twitterUser = twitterData.data;

    if (!twitterUser?.id) {
      if (stateData.integrationOperationId) {
        await rejectIntegrationOperation(req.db, { operationId: stateData.integrationOperationId, userId: stateData.linkUserId, rejection: 'user_fetch_failed' }).catch(() => {});
      }
      console.error('Twitter user fetch error:', twitterData);
      return res.redirect(`${FRONTEND_URL}/login?error=user_fetch_failed`);
    }

    // Find or create user (Twitter doesn't provide email in v2 API by default)
    if (stateData.linkUserId) return await finishLink(req, res, stateData, 'twitter', { id: twitterUser.id, email: null, avatar: twitterUser.profile_image_url?.replace('_normal', '_400x400'), username: twitterUser.username });
    const { user, isNew } = await findOrCreateOAuthUserWithReq(req, 'twitter', {
      id: twitterUser.id,
      email: null, // Twitter v2 API doesn't provide email without elevated access
      name: twitterUser.name,
      avatar: twitterUser.profile_image_url?.replace('_normal', '_400x400'),
      username: twitterUser.username
    });

    // Session-backed JWT (sid claim + unified user_sessions row; same issuer as
    // password login so revocation works identically for OAuth sign-ins).
    const returnUrl = stateData.returnUrl || '/workspace';
    await finishOAuth(req, res, user, returnUrl, isNew);

  } catch (error) {
    if (error instanceof AccountCreationBlockedError || error instanceof AccountSuspendedError) {
      console.warn('Twitter OAuth refused:', error.code);
      return res.redirect(`${FRONTEND_URL}/login?error=${error.code}`);
    }
    console.error('Twitter OAuth callback error:', error);
    res.redirect(`${FRONTEND_URL}/login?error=callback_failed`);
  }
});

// ============================================
// OAUTH ACCOUNT MANAGEMENT
// ============================================

// GET /api/auth/linked-accounts - Get user's linked OAuth accounts
router.get('/linked-accounts', authMiddleware, requireDpopIfBound, async (req, res) => {
  try {
    const result = await req.db.query(
      `SELECT provider, provider_email, provider_username, provider_avatar_url, created_at
       FROM oauth_accounts WHERE user_id = $1`,
      [req.user.id]
    );

    res.json({
      success: true,
      accounts: result.rows.map(acc => ({
        provider: acc.provider,
        email: acc.provider_email,
        username: acc.provider_username,
        avatar: acc.provider_avatar_url,
        linkedAt: acc.created_at
      }))
    });

  } catch (error) {
    console.error('Linked accounts error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch linked accounts' });
  }
});

// DELETE /api/auth/linked-accounts/:provider - Unlink OAuth account
router.delete('/linked-accounts/:provider', authMiddleware, requireDpopIfBound, async (req, res) => {
  try {
    const { provider } = req.params;

    if (!['google', 'github', 'twitter'].includes(provider)) {
      return res.status(400).json({ success: false, error: 'Invalid provider' });
    }

    // Check if user has usable password set (can't unlink last auth method)
    const userResult = await req.db.query(
      'SELECT password_hash FROM users WHERE id = $1',
      [req.user.id]
    );

    const accountsResult = await req.db.query(
      'SELECT COUNT(*) as count FROM oauth_accounts WHERE user_id = $1',
      [req.user.id]
    );

    const hasPassword = hasUsablePassword(userResult.rows[0]?.password_hash);
    const oauthCount = parseInt(accountsResult.rows[0]?.count || 0, 10);

    if (!hasPassword && oauthCount <= 1) {
      return res.status(400).json({
        success: false,
        error: 'Cannot unlink last authentication method. Please set a password first.'
      });
    }

    const removed = await req.db.query(
      'DELETE FROM oauth_accounts WHERE user_id = $1 AND provider = $2 RETURNING provider',
      [req.user.id, provider]
    );

    if (removed.rowCount > 0) {
      await recordSecurityEvent(req.db, EVENTS.ACCOUNT_INTEGRATION_UNLINKED, {
        userId: req.user.id,
        req,
        metadata: { provider },
      });
    }

    res.json({ success: true, message: `${provider} account unlinked successfully` });

  } catch (error) {
    console.error('Unlink account error:', error);
    res.status(500).json({ success: false, error: 'Failed to unlink account' });
  }
});

// ── XENO Mail Door-2: email-first account creation ──────────────────────────
// Creating a XENO Mail address IS creating the (one) central account: username =
// handle, email = handle@<MAIL_PRIMARY_DOMAIN> (auto-verified — we host it).
// The Gmail model: the mail address is the acquisition surface; the workspace
// account is what the user silently gets. See xeno-mail/docs/IDENTITY-AND-MAILBOX.md.

const XM_HANDLE_RE = /^[a-z0-9](?:[a-z0-9]|[._-](?![._-])){1,30}[a-z0-9]$/;

async function xmCheckHandleFree(db, handle) {
  if (handle.length < 3 || handle.length > 32 || !XM_HANDLE_RE.test(handle)) return 'invalid';
  const reserved = await db.query('SELECT 1 FROM reserved_handles WHERE handle = $1', [handle]);
  if (reserved.rows.length > 0) return 'reserved';
  const taken = await db.query('SELECT 1 FROM users WHERE lower(username) = $1 LIMIT 1', [handle]);
  if (taken.rows.length > 0) return 'taken';
  return null;
}

// Public availability check for the signup form (no auth — pre-account).
/**
 * GET /handle-available?handle=… — is this handle free, and can it be claimed?
 *
 * 🔴 AVAILABILITY AND ELIGIBILITY ARE DIFFERENT QUESTIONS, and conflating them
 * is the bug this answers.
 *
 * `/register-with-handle` carries `requireRegistrationOpen`. This endpoint did
 * not, and reported only whether the handle was free — so with signups closed,
 * XENO Mail's signup page shows a green "Available" and a
 * "Create you@xenostudio.ai" button, and the click fails. Recorded as
 * `xeno-mail/STATUS.md` §5.8; what makes it urgent is that it is DATED — the
 * box sets `REGISTRATION_OPEN_UNTIL=2026-08-28` for the YC window, so this
 * turns from working to broken on the 29th with nobody touching the code.
 *
 * `signupOpen` is ADDITIVE and `ok` keeps its meaning ("the handle is free"),
 * deliberately: collapsing the two into one boolean would make a closed signup
 * indistinguishable from a taken handle, and telling someone their name is
 * taken when it is not is a worse lie than the one being fixed. A caller can
 * now say "available — invite-only right now", which is the truth.
 */
/**
 * GET /activate?u=<userId>&t=<token> — the one click that turns a signup into
 * an account that can use the platform.
 *
 * PUBLIC by necessity: it is clicked from an email client, often before any
 * session cookie exists on that device, and requiring a login first would make
 * the link fail exactly when it is most needed. Its authority is the HMAC, not
 * a session.
 *
 * Redirects rather than returning JSON, because a human is on the other end of
 * this URL. A JSON blob in a browser tab reads as a broken link.
 */
/**
 * The interstitial the activation LINK lands on.
 *
 * Server-rendered rather than a redirect into the SPA, deliberately: this page
 * is opened from a mail client, often in a webview with no session, and it must
 * work with the app bundle unloaded and JavaScript disabled. It is a form and a
 * button — nothing else — because the POST it submits is the entire security
 * property (a scanner GETs, it does not submit forms).
 *
 * Inline styles: no external stylesheet exists at this URL and a flash of
 * unstyled text on the one page that has to look trustworthy is the wrong
 * trade.
 */
function activationPage({ site, ok, userId, token, title, body }) {
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
  return `<!DOCTYPE html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>${esc(title)}</title></head>
<body style="margin:0;background:#060608;color:#d8d8de;font:14px/1.6 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<div style="max-width:460px;margin:0 auto;padding:56px 20px;">
  <div style="text-align:center;font-size:11px;font-weight:700;letter-spacing:.34em;color:#d8d8de;margin-bottom:28px;">XENO</div>
  <div style="background:#111111;border:1px solid rgba(255,255,255,.08);border-radius:6px;padding:24px;">
    <h1 style="margin:0 0 8px;font-size:19px;font-weight:600;color:#fff;">${esc(title)}</h1>
    <p style="margin:0 0 20px;color:#7f7f86;font-size:13px;">${esc(body)}</p>
    ${ok ? `<form method="POST" action="${esc(site)}/api/auth/activate">
      <input type="hidden" name="u" value="${esc(userId)}">
      <input type="hidden" name="t" value="${esc(token)}">
      <button type="submit" style="width:100%;padding:11px 14px;background:#e8e8ee;color:#111;border:0;border-radius:4px;font-size:13.5px;font-weight:600;cursor:pointer;">Activate my account</button>
    </form>` : `<a href="${esc(site)}/login" style="display:block;text-align:center;padding:11px 14px;border:1px solid rgba(255,255,255,.2);border-radius:4px;color:#d8d8de;text-decoration:none;font-size:13.5px;">Go to sign in</a>`}
  </div>
  <p style="margin:14px 0 0;text-align:center;color:#5d5d63;font-size:11px;">You can also enter the 6-digit code from the email instead.</p>
</div></body></html>`;
}

/**
 * 🔴 GET RENDERS. IT DOES NOT COMMIT. This is the whole point of v2.
 *
 * v1 activated on GET, and corporate mail security (Defender Safe Links,
 * Proofpoint, Mimecast) PRE-FETCHES every URL in an inbound message — so a
 * scanner activated accounts with no human involved, silently, defeating the
 * only thing this gate exists to establish. Consumer clients prefetch too, for
 * previews.
 *
 * So GET returns a page with a button. The POST behind that button is the
 * click, and a scanner does not POST. One extra interaction, and it is the
 * interaction that carries the intent.
 */
router.get('/activate', async (req, res) => {
  const site = process.env.PUBLIC_SITE_URL || 'https://xenostudio.ai';
  const userId = String(req.query.u || '').trim();
  const token = String(req.query.t || '').trim();
  const valid = userId && token && verifyActivationToken(userId, token);

  res.set('Cache-Control', 'no-store');
  // Referrer-Policy so the token cannot ride out in a Referer header if the
  // page ever links anywhere.
  res.set('Referrer-Policy', 'no-referrer');

  if (!valid) {
    return res.status(400).type('html').send(activationPage({
      site, ok: false, title: 'This link is not valid',
      body: 'It may have been altered in transit, or it belongs to an account that no longer exists. Sign in and request a new one.',
    }));
  }
  return res.type('html').send(activationPage({
    site, ok: true, userId, token,
    title: 'Activate your XENO account',
    body: 'One click finishes setting up your account and unlocks the workspace.',
  }));
});

/** POST /activate — the commit. A link scanner issues GET, never this. */
router.post('/activate', async (req, res) => {
  const site = process.env.PUBLIC_SITE_URL || 'https://xenostudio.ai';
  try {
    const userId = String(req.body?.u || req.query.u || '').trim();
    const token = String(req.body?.t || req.query.t || '').trim();
    if (!userId || !token || !verifyActivationToken(userId, token)) {
      return res.redirect(302, `${site}/login?activation=invalid`);
    }
    const { rows } = await req.db.query('SELECT id FROM users WHERE id = $1', [userId]);
    if (!rows.length) return res.redirect(302, `${site}/login?activation=invalid`);

    await activateAccount(req.db, userId, { method: 'email_link', ip: clientIp(req) });
    return res.redirect(302, `${site}/auth/activate?activated=1`);
  } catch (e) {
    console.error('[activate] error:', e?.message || e);
    return res.redirect(302, `${site}/login?activation=error`);
  }
});

/**
 * POST /activate/code — the PRIMARY path.
 *
 * Authenticated: the code proves the person read the mail, the session proves
 * which account is asking. Requiring both means a code leaked to a third party
 * is useless without the account's session, and it removes any need to name an
 * account in the request — so this endpoint cannot be used to probe which
 * addresses exist.
 */
router.post('/activate/code', async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) return res.status(401).json({ success: false, error: 'Authentication required' });
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    if (await sessionRevoked(req.db, decoded)) {
      return res.status(401).json({ success: false, error: 'Session expired or revoked' });
    }

    const result = await verifyActivationCode(
      req.db, decoded.userId, req.body?.code, bcrypt, { ip: clientIp(req) },
    );
    if (result.ok) return res.json({ success: true, activated: true });

    // Three different problems, three different messages. "Invalid" for all of
    // them is what sends people to support instead of to the fix.
    const messages = {
      malformed: 'That code should be six digits.',
      no_code: 'That code has expired. Ask for a new one.',
      expired: 'That code has expired. Ask for a new one.',
      too_many_attempts: 'Too many attempts. Ask for a new code.',
      wrong: 'That code is not right.',
    };
    return res.status(400).json({
      success: false,
      error: messages[result.reason] || 'That code is not right.',
      code: result.reason,
      ...(result.attemptsLeft !== undefined ? { attemptsLeft: result.attemptsLeft } : {}),
    });
  } catch (e) {
    if (e?.name === 'JsonWebTokenError' || e?.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, error: 'Authentication required' });
    }
    console.error('[activate/code] error:', e?.message || e);
    return res.status(500).json({ success: false, error: 'Could not verify that code' });
  }
});

/**
 * GET /activation-status — what the waiting page polls.
 *
 * Exists so someone who clicks the link on their phone sees the desktop tab
 * move on by itself. Cheap: one indexed lookup, and the page stops polling the
 * moment it flips.
 */
router.get('/activation-status', async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) return res.status(401).json({ success: false, error: 'Authentication required' });
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    const activated = await isAccountActivated(req.db, decoded.userId);
    // What the provider said about the LATEST verification mail. `bounced` /
    // `complained` / `failed` mean "check your inbox" would be a lie (F3).
    const d = await req.db.query(
      `SELECT status, error, to_email FROM email_logs
        WHERE user_id = $1 AND template IN ('email_verification', 'activation')
        ORDER BY created_at DESC LIMIT 1`,
      [decoded.userId],
    ).catch(() => ({ rows: [] }));
    const last = d.rows[0] || null;
    const delivery = last ? {
      status: last.status,
      undeliverable: ['bounced', 'complained', 'failed'].includes(last.status),
      reason: ['bounced', 'failed'].includes(last.status) ? (last.error || null) : null,
      to: last.to_email,
    } : null;
    res.set('Cache-Control', 'no-store');
    return res.json({ success: true, activated, delivery });
  } catch (e) {
    if (e?.name === 'JsonWebTokenError' || e?.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, error: 'Authentication required' });
    }
    console.error('[activation-status] error:', e?.message || e);
    return res.status(500).json({ success: false, error: 'Could not read status' });
  }
});

/**
 * POST /resend-activation — authenticated, so it cannot be used to spray mail
 * at arbitrary addresses. Rate-limited by the global limiter.
 *
 * Resolves the bearer token INLINE rather than via authMiddleware, because that
 * is this file's convention (`/me`, `/logout` and the rest do the same) — this
 * router is mounted WITHOUT auth in index.js, so `authMiddleware` is not a
 * symbol in scope here. Reaching for it compiled fine and threw
 * `ReferenceError` at import time, taking every DB-backed suite down with it.
 */
router.post('/resend-activation', async (req, res) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({ success: false, error: 'Authentication required' });
    }
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    if (await sessionRevoked(req.db, decoded)) {
      return res.status(401).json({ success: false, error: 'Session expired or revoked' });
    }
    const { rows } = await req.db.query(
      'SELECT id, email, display_name, username FROM users WHERE id = $1', [decoded.userId],
    );
    if (!rows.length) {
      return res.status(401).json({ success: false, error: 'Authentication required' });
    }

    if (await isAccountActivated(req.db, rows[0].id)) {
      return res.json({ success: true, alreadyActivated: true });
    }
    sendWelcomeEmail(req.db, rows[0]);
    res.json({ success: true, sent: true });
  } catch (e) {
    if (e?.name === 'JsonWebTokenError' || e?.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, error: 'Authentication required' });
    }
    console.error('[resend-activation] error:', e?.message || e);
    res.status(500).json({ success: false, error: 'Could not resend' });
  }
});

router.get('/handle-available', async (req, res) => {
  try {
    const handle = String(req.query.handle || '').trim().toLowerCase();
    const domain = mailDomain();
    const signupOpen = isRegistrationOpen();
    const reason = await xmCheckHandleFree(req.db, handle);
    if (reason) return res.json({ ok: false, reason, handle, signupOpen });
    res.json({
      ok: true,
      handle,
      address: `${handle}@${domain}`,
      signupOpen,
      // Present ONLY when it changes what the caller should render, so a client
      // that ignores it degrades to the old behaviour rather than to a lie.
      ...(signupOpen ? {} : { claimable: false, claimReason: 'invite_only' }),
    });
  } catch (e) {
    console.error('[handle-available] error:', e.message);
    res.status(500).json({ ok: false, reason: 'error' });
  }
});

// Create the account FROM a handle (email-first signup).
router.post('/register-with-handle', requireRegistrationOpen, async (req, res) => {
  try {
    const { handle: rawHandle, password, recoveryEmail } = req.body || {};
    const handle = String(rawHandle || '').trim().toLowerCase();
    const domain = mailDomain();

    if (!handle || !password) {
      return res.status(400).json({ success: false, error: 'Handle and password are required' });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ success: false, error: 'Password must be at least 8 characters long' });
    }
    // Recovery channel: an EXTERNAL email (not one we host — that would be circular).
    const recovery = recoveryEmail ? String(recoveryEmail).trim().toLowerCase() : null;
    if (recovery && (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(recovery) || recovery.endsWith(`@${domain}`))) {
      return res.status(400).json({ success: false, error: 'Recovery email must be a valid external address' });
    }

    const reason = await xmCheckHandleFree(req.db, handle);
    if (reason) {
      const msg = { invalid: 'Invalid handle', reserved: 'That handle is reserved', taken: 'That address is already taken' }[reason];
      return res.status(409).json({ success: false, error: msg, reason });
    }

    const address = `${handle}@${domain}`;
    const passwordHash = await hashPassword(password);
    const userId = uuidv4();

    const result = await req.db.query(`
      INSERT INTO users (id, username, email, password_hash, display_name, email_verified, recovery_email, credits, bonus_credits_claimed, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, TRUE, $6, $7, $8, NOW(), NOW())
      RETURNING id, username, email, display_name, avatar_url, created_at, email_verified, is_active, credits, bonus_credits_claimed
    `, [userId, handle, address, passwordHash, handle, recovery, 0, false]);
    const user = result.rows[0];
    await ensurePersonalWorkspace(req.db, user.id);   // every account has its root from the start (migration 20261016180000)
    // This flow's `email` column holds the XENO ADDRESS, which is not necessarily a
    // deliverable mailbox — the reachable address is `recovery_email`. Sending to
    // user.email here would post the welcome into a void and log it as delivered.
    // No recovery address means no welcome, which is correct: there is nowhere to send it.
    if (recovery) sendWelcomeEmail(req.db, { ...user, email: recovery });


    // Session-backed token (sid claim + user_sessions row; plaintext JWT never stored).
    const token = await issueLoginCredential(req.db, user, req, res);

    console.log(`[register-with-handle] created account ${address} (${user.id})`);
    res.json({ success: true, token, user: { ...user, xenoAddress: address } });
  } catch (e) {
    if (e && e.code === '23505') {
      return res.status(409).json({ success: false, error: 'That address is already taken', reason: 'taken' });
    }
    console.error('[register-with-handle] error:', e.message);
    res.status(500).json({ success: false, error: 'Registration failed' });
  }
});

/* ═══════════════════════════════════════════════════════════════════════════
 * ONBOARDING
 *
 * Two endpoints. Both resolve the bearer token inline, for the same reason
 * documented on /resend-activation above: this router is mounted without auth,
 * so `authMiddleware` is not a symbol in scope and reaching for it throws
 * ReferenceError at import time — which `node --check` does not catch.
 * ═══════════════════════════════════════════════════════════════════════════ */

/** Resolve the caller, or null. Shared by both onboarding routes. */
async function resolveUser(req) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    if (await sessionRevoked(req.db, decoded)) return null;
    const { rows } = await req.db.query(
      'SELECT id, email FROM users WHERE id = $1', [decoded.userId],
    );
    return rows[0] || null;
  } catch {
    return null;
  }
}

/**
 * GET /onboarding — has this account finished onboarding?
 *
 * The client asks before routing, so a returning user is never shown the flow
 * twice. Deliberately NOT part of /me: /me is on the hot path of every page
 * load in every product, and onboarding state is read once per session.
 */
router.get('/onboarding', async (req, res) => {
  const user = await resolveUser(req);
  if (!user) return res.status(401).json({ success: false, error: 'Authentication required' });

  try {
    const { rows } = await req.db.query(
      `SELECT display_name, heard_from, role, interests, starting_point, workspace,
              completed_at, skipped_at, welcome_acknowledged_at
         FROM user_onboarding WHERE user_id = $1`,
      [user.id],
    );
    const row = rows[0] || null;
    res.json({
      success: true,
      // One boolean for the client to branch on. Skipping counts as done —
      // re-presenting a flow somebody explicitly dismissed is nagging.
      done: Boolean(row && (row.completed_at || row.skipped_at)),
      welcomeAcknowledged: Boolean(row?.welcome_acknowledged_at),
      onboarding: row,
    });
  } catch (err) {
    console.error('[onboarding] read failed:', err.message);
    // Fail OPEN, unlike the activation gate. The worst case here is that a
    // user sees a skippable survey twice; failing closed would wall them out
    // of the product over a survey table, which is far worse.
    res.json({ success: true, done: true, welcomeAcknowledged: true, onboarding: null, degraded: true });
  }
});

/** Record that the one-time post-onboarding welcome has handed off to product. */
router.post('/onboarding/welcome/acknowledge', async (req, res) => {
  const user = await resolveUser(req);
  if (!user) return res.status(401).json({ success: false, error: 'Authentication required' });

  try {
    const { rows } = await req.db.query(
      `UPDATE user_onboarding
          SET welcome_acknowledged_at = COALESCE(welcome_acknowledged_at, NOW()),
              updated_at = NOW()
        WHERE user_id = $1
          AND (completed_at IS NOT NULL OR skipped_at IS NOT NULL)
      RETURNING welcome_acknowledged_at`,
      [user.id],
    );
    if (rows.length === 0) {
      return res.status(409).json({ success: false, error: 'Onboarding is not complete' });
    }
    return res.json({ success: true, welcomeAcknowledgedAt: rows[0].welcome_acknowledged_at });
  } catch (err) {
    console.error('[onboarding] welcome acknowledgement failed:', err.message);
    return res.status(500).json({ success: false, error: 'Could not save welcome progress' });
  }
});

/**
 * POST /onboarding — save answers.
 *
 * Accepts a partial body and upserts, so each step can save as it is completed
 * rather than the whole flow depending on the user reaching the end. Somebody
 * who answers two steps and closes the tab has still told us two things.
 */
router.post('/onboarding', async (req, res) => {
  const user = await resolveUser(req);
  if (!user) return res.status(401).json({ success: false, error: 'Authentication required' });

  try {
    const b = req.body || {};

    // Bound every free-text field. These are user-controlled strings that end
    // up in analytics queries and, eventually, on a dashboard — length limits
    // here are cheaper than discovering a 40 KB "how did you hear about us".
    const str = (v, max) =>
      typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null;

    const displayName = str(b.displayName, 120);
    const heardFrom = str(b.heardFrom, 200);
    /* 60 was the cap when `role` held ONE answer. It is now a comma-joined
     * set, and all eight roles serialise to 81 characters — so the old cap
     * silently truncated the answer mid-word and stored a value that parses
     * back to fewer roles than the user chose. Sized with headroom against the
     * real maximum rather than to it, so adding a role does not reintroduce
     * the same silent loss. */
    const role = str(b.role, 200);
    const startingPoint = str(b.startingPoint, 60);
    const workspace = str(b.workspace, 40);

    /* The workspace choice is the one field that can be UNSET.
     *
     * Every other answer only ever moves forward, so COALESCE(new, existing)
     * is right for them — a later step posting its own field must not blank an
     * earlier one. But the "full XENO workspace" bar is a TOGGLE: clicking it
     * again clears the choice, and COALESCE would silently keep the old value,
     * so an explicit un-choice would never reach the database.
     *
     * So absence and null are distinguished. A body with no `workspace` key
     * leaves the stored value alone; a body that carries `workspace: null`
     * clears it. `hasOwnProperty` rather than `!== undefined`, because JSON
     * cannot express undefined and the key's PRESENCE is the signal. */
    const workspaceProvided = Object.prototype.hasOwnProperty.call(b, 'workspace');

    // Interests: array of short strings, deduped, capped. Anything else is
    // discarded rather than rejected — a malformed optional survey field
    // should not fail a request that also carries good answers.
    const interests = Array.isArray(b.interests)
      ? [...new Set(b.interests.filter((s) => typeof s === 'string' && s.length <= 40))].slice(0, 20)
      : [];

    const completed = b.completed === true;
    const skipped = b.skipped === true;

    await req.db.query(
      `INSERT INTO user_onboarding
         (user_id, display_name, heard_from, role, interests, starting_point,
          completed_at, skipped_at, workspace)
       VALUES ($1, $2, $3, $4, $5, $6,
               CASE WHEN $7::boolean THEN NOW() END,
               CASE WHEN $8::boolean THEN NOW() END,
               $9)
       ON CONFLICT (user_id) DO UPDATE SET
         -- COALESCE(new, existing): a later step posting only its own field
         -- must not blank the answers given in an earlier one.
         display_name   = COALESCE(EXCLUDED.display_name,   user_onboarding.display_name),
         heard_from     = COALESCE(EXCLUDED.heard_from,     user_onboarding.heard_from),
         role           = COALESCE(EXCLUDED.role,           user_onboarding.role),
         starting_point = COALESCE(EXCLUDED.starting_point, user_onboarding.starting_point),
         -- $10 true = the client sent the key, so its value wins even when null.
         workspace      = CASE WHEN $10::boolean THEN EXCLUDED.workspace
                               ELSE COALESCE(EXCLUDED.workspace, user_onboarding.workspace) END,
         -- Interests are REPLACED, not merged: it is a multi-select, so
         -- unticking something has to be able to remove it.
         interests      = CASE WHEN array_length(EXCLUDED.interests, 1) IS NULL
                               THEN user_onboarding.interests ELSE EXCLUDED.interests END,
         completed_at   = COALESCE(user_onboarding.completed_at, EXCLUDED.completed_at),
         skipped_at     = COALESCE(user_onboarding.skipped_at,   EXCLUDED.skipped_at),
         updated_at     = NOW()`,
      [user.id, displayName, heardFrom, role, interests, startingPoint, completed, skipped, workspace, workspaceProvided],
    );

    /* Marketing preference.
     *
     * ONLY ever writes an opt-OUT. Declining is an action; accepting is the
     * default state and needs no row.
     *
     * The asymmetry is deliberate and load-bearing: `optIn()` DELETEs the
     * opt-out row outright, with no category filter. So calling it when the
     * box is ticked would silently resurrect somebody who had previously
     * unsubscribed from EVERYTHING — turning "yes, product updates are fine"
     * into "re-subscribe me to all mail I ever rejected". Never call it here.
     */
    if (b.marketingOptIn === false) {
      await optOut(req.db, user.email, { reason: 'onboarding', category: 'marketing' })
        .catch((e) => console.error('[onboarding] opt-out failed:', e.message));
    }

    res.json({ success: true });
  } catch (err) {
    console.error('[onboarding] write failed:', err.message);
    res.status(500).json({ success: false, error: 'Could not save' });
  }
});

// ── Sign-in for a XENO product on its OWN host (tools.xenosystem.ai, owner 2026-10-28) ──────────────────────────────
// A __Host- session cookie belongs to the exact host that set it, so a product served on its own host needs its own
// browser session. This is a backend-for-frontend on the REAL XENO sign-in: authorization code + PKCE-S256 against
// /api/oauth2/authorize as the product's own first-party client, the code exchanged in-process, then an ordinary
// browser session (issueBrowserSession) on that host. The tokens the exchange mints are not kept: the refresh token is
// revoked at once; only the identity is used. A host gets a client here, and its callback in migrate-oidc-clients.js.
// The PKCE verifier, state and return path ride in one short-lived HttpOnly cookie on that host (the NextAuth shape):
// no server-side state, and tampering with it can only break the person's own sign-in (state and PKCE both bind).
export const HOST_SIGNIN_CLIENTS = Object.freeze({
  'tools.xenosystem.ai': 'xeno-tools-web',
  // XENO Motion in the browser (owner 2026-10-31/11-02; xeno-motion docs/decisions/0001-motion-on-the-web.md)
  'motion.xenosystem.ai': 'xeno-motion-web',
  // XENO Creator in the browser (owner 2026-11-03: "bring it live at creator.xenosystem.ai the same way … motion.xenosystem.ai is")
  'creator.xenosystem.ai': 'xeno-creator-web',
  // XENO Tasks on its own host (owner 2026-11-21: "a full viewport render for the tasks alone, with a header, fast")
  'tasks.xenosystem.ai': 'xeno-tasks-web',
  // XENO Chat on its own host (owner 2026-11-22: "a dedicated chat … like the Gemini web app")
  'chat.xenosystem.ai': 'xeno-chat-web',
  // XENO Storage on its own host (owner 2026-11-21: "the same for storage.xenosystem.ai … that drive-like interface")
  'storage.xenosystem.ai': 'xeno-storage-web',
  // XENO Depot web (xeno-depot design 0006): depot.xenosystem.ai's Worker sends every page path here, through the
  // depot-web server block, which pins Host to depot.xenosystem.ai (nginx/default.conf); its callback is on depot.
  'depot.xenosystem.ai': 'xeno-depot-web',
  // XENO Compute on its own host (owner 2026-12-04: "bring the interface live at compute.xenosystem.ai")
  'compute.xenosystem.ai': 'xeno-compute-web',
});
const HOST_STATE_COOKIE = process.env.NODE_ENV === 'production' ? '__Host-xeno_host_signin' : 'xeno_host_signin';
const hostOf = (req) => String(req.headers.host || '').toLowerCase().split(':')[0];
const hostClient = (req) => HOST_SIGNIN_CLIENTS[hostOf(req)] || null;
// a path on this host only: one leading slash, never `//host` or `/\host`, no spaces or backslashes
const hostReturnPath = (p) => (typeof p === 'string' && /^\/(?![/\\])[^\s\\]{0,511}$/.test(p) ? p : '/');
const readCookie = (req, name) => {
  for (const part of String(req.headers.cookie || '').split(';')) { const i = part.indexOf('='); if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim()); }
  return null;
};
const htmlEsc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// a fresh same-site navigation, so the Strict session cookie set by this response is sent with the next page
const continuePage = (res, path, note = 'Signing you in…') => res.status(200).type('html').set('Cache-Control', 'no-store')
  .send(`<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${htmlEsc(path)}"><title>XENO</title><body style="background:#0a0a0a;color:#a3a3a3;font:14px system-ui;padding:32px">${htmlEsc(note)} <a style="color:#fafafa" href="${htmlEsc(path)}">Continue</a></body>`);

router.get('/host/start', async (req, res) => {
  const clientId = hostClient(req);
  if (!clientId) return res.status(404).json({ success: false, error: 'Not a XENO product host' });
  try {
    const host = hostOf(req);
    const state = crypto.randomBytes(24).toString('base64url');
    const verifier = crypto.randomBytes(48).toString('base64url');
    // ?silent=1: the silent check (prompt=none), the Google / Atlassian shape: a person signed in on xenosystem.ai comes
    // back signed in here with no click, and one who is not comes back to the page they asked for, with no form shown.
    const silent = req.query.silent === '1';
    const carry = Buffer.from(JSON.stringify({ s: state, v: verifier, c: clientId, h: host, r: hostReturnPath(req.query.return), q: silent ? 1 : 0 })).toString('base64url');
    res.cookie(HOST_STATE_COOKIE, carry, { secure: process.env.NODE_ENV === 'production', httpOnly: true, sameSite: 'lax', path: '/', maxAge: 10 * 60 * 1000 });
    const q = new URLSearchParams({ client_id: clientId, response_type: 'code', redirect_uri: `https://${host}/api/auth/host/callback`, scope: 'openid profile email', state, code_challenge: generateCodeChallenge(verifier), code_challenge_method: 'S256' });
    if (silent) q.set('prompt', 'none');
    return res.redirect(302, `${publicSiteOrigin()}/api/oauth2/authorize?${q}`);
  } catch (error) {
    console.error('[auth] host sign-in start', error.message);
    return res.status(500).json({ success: false, error: 'Sign-in could not start' });
  }
});

router.get('/host/callback', async (req, res) => {
  const clientId = hostClient(req);
  if (!clientId) return res.status(404).json({ success: false, error: 'Not a XENO product host' });
  const host = hostOf(req);
  let carry = null;
  try { carry = JSON.parse(Buffer.from(readCookie(req, HOST_STATE_COOKIE) || '', 'base64url').toString('utf8')); } catch { carry = null; }
  res.clearCookie(HOST_STATE_COOKIE, { secure: process.env.NODE_ENV === 'production', httpOnly: true, sameSite: 'lax', path: '/' });
  const { code, state, error } = req.query;
  // A silent check that found no session (login_required …) goes back to the page asked for, which then offers Sign in;
  // the state must still match, so nobody can send a person to a path of their choosing through this.
  if (error) {
    const quiet = carry && carry.q === 1 && typeof state === 'string' && carry.s === state && carry.h === host;
    return continuePage(res, quiet ? hostReturnPath(carry.r) : '/', quiet ? 'Opening…' : 'Sign-in was cancelled.');
  }
  if (typeof state !== 'string' || typeof code !== 'string' || !carry || typeof carry.s !== 'string' || carry.s !== state
      || carry.c !== clientId || carry.h !== host || typeof carry.v !== 'string') return res.status(400).type('text').send('This sign-in link is not valid any more. Start again.');
  try {
    const tokens = await exchangeAuthorizationCode(req.db, { code, clientId, redirectUri: `https://${host}/api/auth/host/callback`, codeVerifier: carry.v });
    if (tokens.refresh_token) await revokeToken(req.db, { token: tokens.refresh_token }).catch(() => {});
    const sub = jwt.decode(tokens.access_token || tokens.id_token)?.sub;
    const u = sub ? (await req.db.query('SELECT * FROM users WHERE id::text = $1', [String(sub)])).rows[0] : null;
    if (!u) return res.status(400).type('text').send('That account could not be found.');
    assertAccountUsable(u);
    await issueBrowserSession(req.db, u, req, res);
    return continuePage(res, hostReturnPath(carry.r));
  } catch (e) {
    if (e instanceof AccountSuspendedError) return res.status(403).type('text').send('This account is suspended.');
    console.error('[auth] host sign-in callback', e.message);
    return res.status(400).type('text').send('Sign-in did not complete. Start again.');
  }
});

// The Depot web page's token (services/depotAuthority.js browserDepotToken; xeno-depot design 0006 §3): the page's
// browser session exchanged for a five-minute, read-only `xeno-depot` token it holds in memory and sends to Depot's
// /api/v1. Only on the Depot host, only from a browser session (a Bearer caller is refused: the cookie IS the subject),
// only same-origin, and the POST already passed the session's double-submit CSRF check (middleware/browserSession.js).
export const DEPOT_WEB_HOSTS = Object.freeze(['depot.xenosystem.ai']);
router.post('/depot-token', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const host = hostOf(req);
  if (!DEPOT_WEB_HOSTS.includes(host)) return res.status(404).json({ success: false, error: 'Not the XENO Depot host' });
  if (req.get('origin') !== `https://${host}`) return res.status(403).json({ success: false, error: 'cross_origin' });
  const s = req.browserSession;
  if (!s?.sid || !s?.userId) return res.status(401).json({ success: false, error: 'sign_in_required' });
  try {
    return res.json(await browserDepotToken(req.db, { userId: s.userId, browserSid: s.sid, iss: issuer() }));
  } catch (e) {
    if (e instanceof DepotAuthorityError) return res.status(e.status).json({ success: false, error: e.code, message: e.message !== e.code ? e.message : undefined });
    console.error('[auth] depot-token', e.message);
    return res.status(500).json({ success: false, error: 'depot_token_unavailable' });
  }
});

export default router;
