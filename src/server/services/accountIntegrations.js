/**
 * Account Integrations authority (UI-03).
 *
 * Advertises live configured OAuth providers (google, github, twitter) with
 * current linked-account state for the authenticated user, and manages
 * idempotent, signed, user-scoped OAuth linking operations for canonical
 * OIDC/DPoP clients (`@xeno-corporation/account` `AccountIntegrationClient`).
 */
import crypto from 'node:crypto';
import { siteOrigin } from '../config/hosts.js';

export const INTEGRATION_PROVIDERS = Object.freeze(['google', 'github', 'twitter']);
export const INTEGRATION_OPERATION_TTL_MS = 10 * 60 * 1000;
const OPERATION_ID_RE = /^[a-z0-9_.:-]{1,128}$/i;

export class AccountIntegrationError extends Error {
  constructor(status, code, message) {
    super(message || code);
    this.status = status;
    this.code = code;
  }
}

function stateSecret() {
  const secret = process.env.ACCOUNT_INTEGRATION_STATE_SECRET
    || process.env.ACCOUNT_CODE_SECRET
    || process.env.JWT_SECRET
    || 'xenostudio-super-secret-jwt-key-change-in-production';
  return secret;
}

export function integrationProviderMeta(provider) {
  if (provider === 'google') {
    return {
      provider: 'google',
      available: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
      scopes: ['openid', 'email', 'profile'],
    };
  }
  if (provider === 'github') {
    return {
      provider: 'github',
      available: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
      scopes: ['user:email', 'read:user'],
    };
  }
  if (provider === 'twitter') {
    return {
      provider: 'twitter',
      available: Boolean(process.env.TWITTER_CLIENT_ID && process.env.TWITTER_CLIENT_SECRET),
      scopes: ['users.read', 'tweet.read', 'offline.access'],
    };
  }
  return null;
}

export function signIntegrationState({ operationId, userId, provider, exp }) {
  const payload = Buffer.from(JSON.stringify({
    op: operationId,
    uid: userId,
    p: provider,
    exp,
  })).toString('base64url');
  const sig = crypto
    .createHmac('sha256', stateSecret())
    .update(`account-integration:${payload}`)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyIntegrationState(token, { nowMs = Date.now() } = {}) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac('sha256', stateSecret())
    .update(`account-integration:${payload}`)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed !== 'object') return null;
    if (!OPERATION_ID_RE.test(String(parsed.op || ''))) return null;
    if (typeof parsed.uid !== 'string' || !parsed.uid) return null;
    if (!INTEGRATION_PROVIDERS.includes(parsed.p)) return null;
    if (!Number.isFinite(parsed.exp) || parsed.exp <= nowMs) return null;
    return {
      operationId: parsed.op,
      userId: parsed.uid,
      provider: parsed.p,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

function formatOperation(row, { replayed } = {}) {
  const out = {
    operationId: row.operation_id,
    actorAccountId: row.user_id,
    clientId: row.client_id,
    provider: row.provider,
    scopes: Array.isArray(row.scopes) ? row.scopes : [],
    state: row.state,
    authorizationUrl: row.authorization_url || undefined,
    expiresAt: row.expires_at ? new Date(row.expires_at).toISOString() : undefined,
  };
  if (row.state === 'committed') {
    out.linked = {
      provider: row.provider,
      email: row.linked_email || null,
      username: row.linked_username || null,
    };
  }
  if (row.rejection) {
    out.rejection = row.rejection;
  }
  if (replayed !== undefined) {
    out.replayed = replayed;
  }
  return out;
}

export async function listAccountIntegrations(db, userId) {
  const { rows } = await db.query(
    `SELECT provider, provider_email, provider_username, created_at
       FROM oauth_accounts
      WHERE user_id = $1`,
    [userId],
  );
  const linkedByProvider = new Map();
  for (const row of rows) {
    linkedByProvider.set(row.provider, {
      provider: row.provider,
      email: row.provider_email || null,
      username: row.provider_username || null,
      created_at: row.created_at ? new Date(row.created_at).toISOString() : null,
    });
  }
  const providers = INTEGRATION_PROVIDERS.map((provider) => {
    const meta = integrationProviderMeta(provider);
    return {
      provider: meta.provider,
      available: meta.available,
      scopes: [...meta.scopes],
      linked: linkedByProvider.get(provider) || null,
    };
  });
  return { success: true, providers };
}

export async function startAccountIntegrationOperation(db, { userId, clientId, provider, operationId }) {
  const meta = integrationProviderMeta(provider);
  if (!meta) {
    throw new AccountIntegrationError(400, 'invalid_provider', 'Unsupported integration provider');
  }
  if (typeof operationId !== 'string' || !OPERATION_ID_RE.test(operationId)) {
    throw new AccountIntegrationError(400, 'invalid_operation_id', 'Invalid integration operation id');
  }

  const existing = (await db.query(
    `SELECT operation_id, user_id, client_id, provider, scopes, state, oauth_state,
            authorization_url, linked_email, linked_username, rejection, expires_at
       FROM account_integration_operations
      WHERE operation_id = $1`,
    [operationId],
  )).rows[0];

  if (existing) {
    if (String(existing.user_id) !== String(userId)) {
      throw new AccountIntegrationError(409, 'operation_id_conflict', 'Integration operation id is not available');
    }
    if (existing.provider !== provider) {
      throw new AccountIntegrationError(409, 'operation_conflict', 'Integration operation already exists for another provider');
    }
    return { success: true, operation: formatOperation(existing, { replayed: true }) };
  }

  if (!meta.available) {
    throw new AccountIntegrationError(409, 'provider_unavailable', `${provider} OAuth integration is not configured`);
  }

  const expiresAtMs = Date.now() + INTEGRATION_OPERATION_TTL_MS;
  const expiresAtIso = new Date(expiresAtMs).toISOString();
  const oauthState = signIntegrationState({
    operationId,
    userId,
    provider,
    exp: expiresAtMs,
  });
  const baseOrigin = (process.env.AUTH_FRONTEND_URL || siteOrigin()).replace(/\/+$/, '');
  const authorizationUrl = `${baseOrigin}/api/auth/${provider}?integration_op=${encodeURIComponent(oauthState)}`;

  const inserted = await db.query(
    `INSERT INTO account_integration_operations (
       operation_id, user_id, client_id, provider, scopes, state,
       oauth_state, authorization_url, expires_at, created_at, updated_at
     ) VALUES ($1, $2, $3, $4, $5, 'waiting', $6, $7, $8, NOW(), NOW())
     ON CONFLICT (operation_id) DO NOTHING
     RETURNING operation_id, user_id, client_id, provider, scopes, state, oauth_state,
               authorization_url, linked_email, linked_username, rejection, expires_at`,
    [operationId, userId, clientId || 'unknown', provider, meta.scopes, oauthState, authorizationUrl, expiresAtIso],
  );

  if (inserted.rows[0]) {
    return { success: true, operation: formatOperation(inserted.rows[0], { replayed: false }) };
  }

  // Concurrent start race on the same operation_id: re-read and enforce owner/provider match.
  const raced = (await db.query(
    `SELECT operation_id, user_id, client_id, provider, scopes, state, oauth_state,
            authorization_url, linked_email, linked_username, rejection, expires_at
       FROM account_integration_operations
      WHERE operation_id = $1`,
    [operationId],
  )).rows[0];
  if (!raced || String(raced.user_id) !== String(userId)) {
    throw new AccountIntegrationError(409, 'operation_id_conflict', 'Integration operation id is not available');
  }
  if (raced.provider !== provider) {
    throw new AccountIntegrationError(409, 'operation_conflict', 'Integration operation already exists for another provider');
  }
  return { success: true, operation: formatOperation(raced, { replayed: true }) };
}

export async function readAccountIntegrationOperation(db, { userId, clientId, operationId }) {
  if (typeof operationId !== 'string' || !OPERATION_ID_RE.test(operationId)) {
    throw new AccountIntegrationError(400, 'invalid_operation_id', 'Invalid integration operation id');
  }
  const { rows } = await db.query(
    `SELECT operation_id, user_id, client_id, provider, scopes, state, oauth_state,
            authorization_url, linked_email, linked_username, rejection, expires_at
       FROM account_integration_operations
      WHERE operation_id = $1 AND user_id = $2`,
    [operationId, userId],
  );
  const row = rows[0];
  if (!row) {
    return {
      success: true,
      operation: {
        operationId,
        actorAccountId: userId,
        clientId: clientId || 'unknown',
        state: 'not-observed',
      },
    };
  }
  if (row.state === 'waiting' && row.expires_at && new Date(row.expires_at).getTime() <= Date.now()) {
    const expired = await db.query(
      `UPDATE account_integration_operations
          SET state = 'rejected', rejection = 'expired', updated_at = NOW()
        WHERE operation_id = $1 AND user_id = $2 AND state = 'waiting'
        RETURNING operation_id, user_id, client_id, provider, scopes, state, oauth_state,
                  authorization_url, linked_email, linked_username, rejection, expires_at`,
      [operationId, userId],
    );
    return { success: true, operation: formatOperation(expired.rows[0] || { ...row, state: 'rejected', rejection: 'expired' }) };
  }
  return { success: true, operation: formatOperation(row) };
}

export async function cancelAccountIntegrationOperation(db, { userId, operationId }) {
  if (typeof operationId !== 'string' || !OPERATION_ID_RE.test(operationId)) {
    throw new AccountIntegrationError(400, 'invalid_operation_id', 'Invalid integration operation id');
  }
  const { rows } = await db.query(
    `SELECT operation_id, user_id, client_id, provider, scopes, state, oauth_state,
            authorization_url, linked_email, linked_username, rejection, expires_at
       FROM account_integration_operations
      WHERE operation_id = $1 AND user_id = $2`,
    [operationId, userId],
  );
  const row = rows[0];
  if (!row) {
    throw new AccountIntegrationError(404, 'operation_not_found', 'Integration operation not found');
  }
  if (row.state === 'cancelled') {
    return { success: true, operation: formatOperation(row) };
  }
  if (row.state !== 'waiting') {
    throw new AccountIntegrationError(409, 'operation_not_cancellable', `Operation in state '${row.state}' cannot be cancelled`);
  }
  const updated = await db.query(
    `UPDATE account_integration_operations
        SET state = 'cancelled', updated_at = NOW()
      WHERE operation_id = $1 AND user_id = $2 AND state = 'waiting'
      RETURNING operation_id, user_id, client_id, provider, scopes, state, oauth_state,
                authorization_url, linked_email, linked_username, rejection, expires_at`,
    [operationId, userId],
  );
  return { success: true, operation: formatOperation(updated.rows[0] || { ...row, state: 'cancelled' }) };
}

/**
 * Resolve a signed `integration_op` query token when the browser opens `authorizationUrl`.
 * Returns `{ linkUserId, integrationOperationId }` or `{ refused }` if invalid/expired/cancelled.
 */
export async function resolveIntegrationStartToken(db, provider, token) {
  const claims = verifyIntegrationState(token);
  if (!claims || claims.provider !== provider) {
    return { refused: 'invalid_state' };
  }
  const { rows } = await db.query(
    `SELECT operation_id, user_id, provider, state, oauth_state, expires_at
       FROM account_integration_operations
      WHERE operation_id = $1 AND user_id = $2`,
    [claims.operationId, claims.userId],
  );
  const row = rows[0];
  if (!row || row.provider !== provider || row.oauth_state !== token) {
    return { refused: 'invalid_state' };
  }
  if (row.state !== 'waiting') {
    return { refused: row.state === 'cancelled' ? 'cancelled' : 'invalid_state' };
  }
  if (row.expires_at && new Date(row.expires_at).getTime() <= Date.now()) {
    await db.query(
      `UPDATE account_integration_operations
          SET state = 'rejected', rejection = 'expired', updated_at = NOW()
        WHERE operation_id = $1 AND user_id = $2 AND state = 'waiting'`,
      [row.operation_id, row.user_id],
    );
    return { refused: 'expired' };
  }
  return { linkUserId: row.user_id, integrationOperationId: row.operation_id };
}

export async function markIntegrationOperationExchanging(db, { operationId, userId }) {
  if (!operationId || !userId) return;
  await db.query(
    `UPDATE account_integration_operations
        SET state = 'exchanging', updated_at = NOW()
      WHERE operation_id = $1 AND user_id = $2 AND state = 'waiting'`,
    [operationId, userId],
  );
}

export async function commitIntegrationOperation(db, { operationId, userId, email = null, username = null }) {
  if (!operationId || !userId) return null;
  const { rows } = await db.query(
    `UPDATE account_integration_operations
        SET state = 'committed', linked_email = $3, linked_username = $4, rejection = NULL, updated_at = NOW()
      WHERE operation_id = $1 AND user_id = $2 AND state IN ('waiting', 'exchanging')
      RETURNING operation_id, user_id, client_id, provider, scopes, state, oauth_state,
                authorization_url, linked_email, linked_username, rejection, expires_at`,
    [operationId, userId, email || null, username || null],
  );
  return rows[0] ? formatOperation(rows[0]) : null;
}

export async function rejectIntegrationOperation(db, { operationId, userId, rejection }) {
  if (!operationId || !userId) return null;
  const { rows } = await db.query(
    `UPDATE account_integration_operations
        SET state = 'rejected', rejection = $3, updated_at = NOW()
      WHERE operation_id = $1 AND user_id = $2 AND state IN ('waiting', 'exchanging')
      RETURNING operation_id, user_id, client_id, provider, scopes, state, oauth_state,
                authorization_url, linked_email, linked_username, rejection, expires_at`,
    [operationId, userId, String(rejection || 'failed')],
  );
  return rows[0] ? formatOperation(rows[0]) : null;
}
