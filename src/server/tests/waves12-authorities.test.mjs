/**
 * waves12-authorities.test.mjs — Focused hermetic tests for Waves 1 & 2 platform authorities:
 *   - UI-03: /api/account-integrations OAuth advertisement, signed state, idempotent lifecycle,
 *            foreign-user isolation, cancel, callback commit/reject, and OIDC /api/auth/linked-accounts
 *   - UI-07: xeno-agent-interface OIDC billing:read + billing:manage ceiling & policy assertions
 *   - UI-08: OIDC confirmationStatus via oauth_session_state, GET /api/account/security/events
 *            cursor pagination + secret redaction, CIDR IPv4/IPv6 validator/matcher,
 *            workspace security policy anti-lockout + enforcement + owner recovery
 *   - UI-04: /v2 backward compat + /v3 email & hourly/daily/weekly digests, verified-email-only
 *            destination operations, Slack/Discord destinationProjection classification,
 *            digest bucket flushing (email + webhook), honest email worker (delivered / opted_out / unconfigured),
 *            and email delivery cancel/retry control.
 *
 * Run: node --test src/server/tests/waves12-authorities.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import express from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

const TEST_JWT_SECRET = process.env.JWT_SECRET || 'xenostudio-super-secret-jwt-key-change-in-production';
process.env.ACCOUNT_INTEGRATION_STATE_SECRET = 'test-waves12-integration-secret';

import {
  listAccountIntegrations,
  startAccountIntegrationOperation,
  readAccountIntegrationOperation,
  cancelAccountIntegrationOperation,
  resolveIntegrationStartToken,
  markIntegrationOperationExchanging,
  commitIntegrationOperation,
  rejectIntegrationOperation,
  verifyIntegrationState,
} from '../services/accountIntegrations.js';
import accountIntegrationRoutes from '../routes/accountIntegrationRoutes.js';
import { CLIENT_AUTHORITY, assertAuthorityPolicy, scopesForClient } from '../config/oidcAuthorityPolicy.js';
import { confirmationStatus } from '../services/accountConfirmation.js';
import accountSecurityRoutes from '../routes/accountSecurityRoutes.js';
import {
  parseCidr,
  ipMatchesCidr,
  ipMatchesAllowlist,
  getWorkspaceSecurityPolicy,
  updateWorkspaceSecurityPolicy,
  enforceWorkspaceSecurityPolicy,
} from '../services/workspaceSecurityPolicy.js';
import { requireWorkspaceAuthority, workspaceRequiredScope } from '../middleware/workspaceScopes.js';
import {
  computeDigestWindow,
  flushDueDigestBuckets,
  AgentNotificationEmailWorker,
  controlEmailDelivery,
} from '../services/agentNotificationEmailDelivery.js';
import {
  readNotificationSettings,
  saveNotificationSettings,
  admitAgentNotification,
} from '../services/workspaceNotificationService.js';
import {
  notificationDestinationIntent,
  prepareNotificationDestinationOperation,
  executeNotificationDestinationOperation,
} from '../services/workspaceNotificationDestinationOperations.js';
import emailService from '../services/emailService.js';
import { agentWebhookRequest } from '../services/agentWebhookFormat.js';
import { EVENTS } from '../services/securityEvents.js';

const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';
const WS_1 = '33333333-3333-4333-8333-333333333333';
const SID_OIDC = '44444444-4444-4444-8444-444444444444';
const SID_BROWSER = '55555555-5555-4555-8555-555555555555';

// ── Shared HTTP helper ────────────────────────────────────────────────────────
async function withServer(app, fn) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    return await fn(base);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

// =============================================================================
// UI-03: Account Integrations OAuth Advertisement, Lifecycle & Linked Accounts
// =============================================================================
test('UI-03: account integrations advertise env providers, enforce idempotency, user isolation, cancel and callback commit/reject', async () => {
  const prevEnv = {
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID,
    GITHUB_CLIENT_SECRET: process.env.GITHUB_CLIENT_SECRET,
    TWITTER_CLIENT_ID: process.env.TWITTER_CLIENT_ID,
    TWITTER_CLIENT_SECRET: process.env.TWITTER_CLIENT_SECRET,
  };
  process.env.GOOGLE_CLIENT_ID = 'google-client-test';
  process.env.GOOGLE_CLIENT_SECRET = 'google-secret-test';
  delete process.env.GITHUB_CLIENT_ID;
  delete process.env.GITHUB_CLIENT_SECRET;
  delete process.env.TWITTER_CLIENT_ID;
  delete process.env.TWITTER_CLIENT_SECRET;

  const ops = new Map();
  const linked = [
    { user_id: USER_A, provider: 'google', provider_email: 'alice@example.test', provider_username: 'alice', created_at: '2026-12-01T10:00:00.000Z' },
  ];

  const db = {
    async query(rawSql, params = []) {
      const sql = rawSql.replace(/\s+/g, ' ').trim();
      if (/^SELECT provider, provider_email, provider_username, created_at FROM oauth_accounts WHERE user_id = \$1$/i.test(sql)) {
        return { rows: linked.filter((r) => r.user_id === params[0]) };
      }
      if (/^SELECT operation_id, user_id, client_id, provider, scopes, state, oauth_state, authorization_url, linked_email, linked_username, rejection, expires_at FROM account_integration_operations WHERE operation_id = \$1$/i.test(sql)) {
        const row = ops.get(params[0]);
        return { rows: row ? [{ ...row }] : [] };
      }
      if (/^SELECT operation_id, user_id, client_id, provider, scopes, state, oauth_state, authorization_url, linked_email, linked_username, rejection, expires_at FROM account_integration_operations WHERE operation_id = \$1 AND user_id = \$2$/i.test(sql)) {
        const row = ops.get(params[0]);
        return { rows: row && row.user_id === params[1] ? [{ ...row }] : [] };
      }
      if (/^SELECT operation_id, user_id, provider, state, oauth_state, expires_at FROM account_integration_operations WHERE operation_id = \$1 AND user_id = \$2$/i.test(sql)) {
        const row = ops.get(params[0]);
        return { rows: row && row.user_id === params[1] ? [{ ...row }] : [] };
      }
      if (/^INSERT INTO account_integration_operations/i.test(sql)) {
        if (ops.has(params[0])) return { rows: [], rowCount: 0 };
        const row = {
          operation_id: params[0],
          user_id: params[1],
          client_id: params[2],
          provider: params[3],
          scopes: params[4],
          state: 'waiting',
          oauth_state: params[5],
          authorization_url: params[6],
          linked_email: null,
          linked_username: null,
          rejection: null,
          expires_at: params[7],
        };
        ops.set(row.operation_id, row);
        return { rows: [{ ...row }], rowCount: 1 };
      }
      if (/^UPDATE account_integration_operations SET state = 'cancelled'/i.test(sql)) {
        const row = ops.get(params[0]);
        if (row && row.user_id === params[1] && row.state === 'waiting') {
          row.state = 'cancelled';
          return { rows: [{ ...row }], rowCount: 1 };
        }
        return { rows: [], rowCount: 0 };
      }
      if (/^UPDATE account_integration_operations SET state = 'exchanging'/i.test(sql)) {
        const row = ops.get(params[0]);
        if (row && row.user_id === params[1] && row.state === 'waiting') {
          row.state = 'exchanging';
          return { rows: [{ ...row }], rowCount: 1 };
        }
        return { rows: [], rowCount: 0 };
      }
      if (/^UPDATE account_integration_operations SET state = 'committed'/i.test(sql)) {
        const row = ops.get(params[0]);
        if (row && row.user_id === params[1] && ['waiting', 'exchanging'].includes(row.state)) {
          row.state = 'committed';
          row.linked_email = params[2];
          row.linked_username = params[3];
          row.rejection = null;
          return { rows: [{ ...row }], rowCount: 1 };
        }
        return { rows: [], rowCount: 0 };
      }
      if (/^UPDATE account_integration_operations SET state = 'rejected'/i.test(sql)) {
        const row = ops.get(params[0]);
        if (row && row.user_id === params[1] && ['waiting', 'exchanging'].includes(row.state)) {
          row.state = 'rejected';
          row.rejection = params[2] || 'expired';
          return { rows: [{ ...row }], rowCount: 1 };
        }
        return { rows: [], rowCount: 0 };
      }
      throw new Error(`Unexpected SQL in UI-03 test: ${sql}`);
    },
  };

  try {
    // 1. Provider advertisement
    const listed = await listAccountIntegrations(db, USER_A);
    assert.equal(listed.success, true);
    assert.equal(listed.providers.length, 3);
    const google = listed.providers.find((p) => p.provider === 'google');
    const github = listed.providers.find((p) => p.provider === 'github');
    assert.equal(google.available, true);
    assert.equal(google.linked?.email, 'alice@example.test');
    assert.equal(github.available, false);
    assert.equal(github.linked, null);

    // 2. Unavailable provider refused with 409 provider_unavailable
    await assert.rejects(
      startAccountIntegrationOperation(db, { userId: USER_A, clientId: 'xeno-agent-interface', provider: 'github', operationId: 'op-gh-1' }),
      { status: 409, code: 'provider_unavailable' },
    );

    // 3. Start google op -> waiting + real HTTPS authorizationUrl + signed state
    const started = await startAccountIntegrationOperation(db, { userId: USER_A, clientId: 'xeno-agent-interface', provider: 'google', operationId: 'op-g-1' });
    assert.equal(started.success, true);
    assert.equal(started.operation.state, 'waiting');
    assert.equal(started.operation.replayed, false);
    assert.match(started.operation.authorizationUrl, /^https:\/\/.+\/api\/auth\/google\?integration_op=/);

    const parsedAuthUrl = new URL(started.operation.authorizationUrl);
    const token = parsedAuthUrl.searchParams.get('integration_op');
    const claims = verifyIntegrationState(token);
    assert.equal(claims.operationId, 'op-g-1');
    assert.equal(claims.userId, USER_A);
    assert.equal(claims.provider, 'google');

    // 4. Idempotent replay for same user & provider
    const replayed = await startAccountIntegrationOperation(db, { userId: USER_A, clientId: 'xeno-agent-interface', provider: 'google', operationId: 'op-g-1' });
    assert.equal(replayed.operation.replayed, true);
    assert.equal(replayed.operation.authorizationUrl, started.operation.authorizationUrl);

    // 5. Foreign user cannot see or steal op-g-1
    const foreignRead = await readAccountIntegrationOperation(db, { userId: USER_B, clientId: 'xeno-agent-interface', operationId: 'op-g-1' });
    assert.equal(foreignRead.operation.state, 'not-observed');
    await assert.rejects(
      startAccountIntegrationOperation(db, { userId: USER_B, clientId: 'xeno-agent-interface', provider: 'google', operationId: 'op-g-1' }),
      { status: 409, code: 'operation_id_conflict' },
    );

    // 6. Resolve start token -> exchanging -> committed
    const startResolved = await resolveIntegrationStartToken(db, 'google', token);
    assert.equal(startResolved.linkUserId, USER_A);
    assert.equal(startResolved.integrationOperationId, 'op-g-1');
    await markIntegrationOperationExchanging(db, { operationId: 'op-g-1', userId: USER_A });
    assert.equal((await readAccountIntegrationOperation(db, { userId: USER_A, clientId: 'xeno-agent-interface', operationId: 'op-g-1' })).operation.state, 'exchanging');
    await commitIntegrationOperation(db, { operationId: 'op-g-1', userId: USER_A, email: 'alice@gmail.com', username: 'alice' });
    const done = await readAccountIntegrationOperation(db, { userId: USER_A, clientId: 'xeno-agent-interface', operationId: 'op-g-1' });
    assert.equal(done.operation.state, 'committed');
    assert.equal(done.operation.linked.email, 'alice@gmail.com');

    // 7. Cancel is idempotent on waiting and refused on committed
    await assert.rejects(
      cancelAccountIntegrationOperation(db, { userId: USER_A, operationId: 'op-g-1' }),
      { status: 409, code: 'operation_not_cancellable' },
    );
    await startAccountIntegrationOperation(db, { userId: USER_A, clientId: 'xeno-agent-interface', provider: 'google', operationId: 'op-g-2' });
    const cancelled1 = await cancelAccountIntegrationOperation(db, { userId: USER_A, operationId: 'op-g-2' });
    const cancelled2 = await cancelAccountIntegrationOperation(db, { userId: USER_A, operationId: 'op-g-2' });
    assert.equal(cancelled1.operation.state, 'cancelled');
    assert.equal(cancelled2.operation.state, 'cancelled');

    // 8. Rejection path records rejection code
    await startAccountIntegrationOperation(db, { userId: USER_A, clientId: 'xeno-agent-interface', provider: 'google', operationId: 'op-g-3' });
    await rejectIntegrationOperation(db, { operationId: 'op-g-3', userId: USER_A, rejection: 'taken' });
    const rejected = await readAccountIntegrationOperation(db, { userId: USER_A, clientId: 'xeno-agent-interface', operationId: 'op-g-3' });
    assert.equal(rejected.operation.state, 'rejected');
    assert.equal(rejected.operation.rejection, 'taken');

    // 9. Router rejects non-OIDC or non-DPoP requests with 401
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      req.db = db;
      req.user = { id: USER_A };
      req.auth = req.headers['x-test-mode'] === 'legacy'
        ? { kind: 'legacy', sid: SID_BROWSER }
        : { kind: 'oidc', sid: SID_OIDC, clientId: 'xeno-agent-interface', dpopJkt: null };
      next();
    });
    app.use('/api/account-integrations', accountIntegrationRoutes);
    await withServer(app, async (base) => {
      const legacyRes = await fetch(`${base}/api/account-integrations`, { headers: { 'x-test-mode': 'legacy' } });
      assert.equal(legacyRes.status, 401);
      const unboundRes = await fetch(`${base}/api/account-integrations`);
      assert.equal(unboundRes.status, 401);
    });
  } finally {
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

// =============================================================================
// UI-07: Workspace Billing OIDC Scope for xeno-agent-interface
// =============================================================================
test('UI-07: xeno-agent-interface authority ceiling includes billing:read and billing:manage cleanly', () => {
  assert.equal(assertAuthorityPolicy(), true);
  const scopes = scopesForClient('xeno-agent-interface');
  assert.ok(scopes.includes('billing:read'));
  assert.ok(scopes.includes('billing:manage'));
  assert.ok(scopes.includes('team:read'));
  assert.ok(scopes.includes('team:manage'));
  assert.ok(!CLIENT_AUTHORITY['xeno-agent-interface'].includes('marketplace:payout'));
  assert.equal(workspaceRequiredScope({ method: 'GET', path: `/${WS_1}/billing` }), 'billing:read');
  assert.equal(workspaceRequiredScope({ method: 'POST', path: `/${WS_1}/billing/transfer` }), 'billing:manage');
  assert.equal(workspaceRequiredScope({ method: 'GET', path: `/${WS_1}/security-policy` }), 'team:read');
  assert.equal(workspaceRequiredScope({ method: 'PATCH', path: `/${WS_1}/security-policy` }), 'team:manage');
});

// =============================================================================
// UI-08: OIDC Confirmation, Security Events Read, and Enforced Workspace Policy
// =============================================================================
test('UI-08: confirmationStatus accepts live OIDC oauth_session_state and rejects revoked OIDC sessions', async () => {
  let seenSql = '';
  const db = {
    async query(sql, params) {
      seenSql = sql;
      if (params[0] === SID_OIDC && params[1] === USER_A) {
        return { rows: [{ expires_at: new Date(Date.now() + 600_000).toISOString(), method: 'password' }] };
      }
      return { rows: [] };
    },
  };
  const confirmed = await confirmationStatus(db, { userId: USER_A, sid: SID_OIDC });
  assert.equal(confirmed.confirmed, true);
  assert.equal(confirmed.method, 'password');
  assert.match(seenSql, /oauth_session_state/i);
  assert.match(seenSql, /user_sessions/i);
  assert.match(seenSql, /revoked_at IS NULL/i);

  const revoked = await confirmationStatus(db, { userId: USER_A, sid: '99999999-9999-4999-8999-999999999999' });
  assert.equal(revoked.confirmed, false);
  assert.equal(revoked.available, true);
});

test('UI-08: GET /api/account/security/events paginates by cursor, filters by type, and redacts sensitive metadata', async () => {
  const pwHash = await bcrypt.hash('correct horse', 4);
  const token = jwt.sign({ userId: USER_A, sid: SID_BROWSER }, TEST_JWT_SECRET, { expiresIn: '10m' });
  const rows = [
    { id: 'aaaaaaa1-1111-4111-8111-111111111111', user_id: USER_A, event_type: 'login', ip_address: '203.0.113.10', user_agent: 'XENOAgent/1.0', metadata: { method: 'password', access_token: 'SECRET_SHOULD_NOT_LEAK', nested: { client_secret: 'NOPE', ok: 1 } }, created_at: '2026-12-02T20:03:00.000Z' },
    { id: 'aaaaaaa2-1111-4111-8111-111111111111', user_id: USER_A, event_type: 'account_confirmed', ip_address: '203.0.113.10', user_agent: 'XENOAgent/1.0', metadata: { method: 'password' }, created_at: '2026-12-02T20:02:00.000Z' },
    { id: 'aaaaaaa3-1111-4111-8111-111111111111', user_id: USER_A, event_type: 'login', ip_address: '203.0.113.11', user_agent: 'XENOAgent/1.0', metadata: { method: 'oauth' }, created_at: '2026-12-02T20:01:00.000Z' },
    { id: 'bbbbbbb1-1111-4111-8111-111111111111', user_id: USER_B, event_type: 'login', ip_address: '198.51.100.1', user_agent: 'Other', metadata: {}, created_at: '2026-12-02T20:04:00.000Z' },
  ];

  const db = {
    async query(rawSql, params = []) {
      const sql = rawSql.replace(/\s+/g, ' ').trim();
      if (/FROM user_sessions/i.test(sql)) return { rows: [{ '?column?': 1 }] };
      if (/FROM users WHERE id = \$1/i.test(sql)) {
        return { rows: [{ id: USER_A, username: 'alice', email: 'alice@example.test', display_name: 'Alice', password_hash: pwHash, is_active: true, email_verified: true }] };
      }
      if (/FROM security_events/i.test(sql)) {
        let filtered = rows.filter((r) => r.user_id === params[0]);
        let idx = 1;
        if (sql.includes('event_type =')) {
          const typeFilter = params[idx++];
          filtered = filtered.filter((r) => r.event_type === typeFilter);
        }
        if (sql.includes('(created_at, id) <')) {
          const beforeTs = params[idx++];
          const beforeId = params[idx++];
          filtered = filtered.filter((r) => (r.created_at < beforeTs) || (r.created_at === beforeTs && r.id < beforeId));
        }
        const limit = params[idx];
        filtered.sort((a, b) => (b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id)));
        return { rows: filtered.slice(0, limit) };
      }
      return { rows: [] };
    },
  };

  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { req.db = db; next(); });
  app.use('/api/account', accountSecurityRoutes);

  await withServer(app, async (base) => {
    const headers = { authorization: `Bearer ${token}` };
    const r1 = await fetch(`${base}/api/account/security/events?limit=2`, { headers });
    assert.equal(r1.status, 200);
    const body1 = await r1.json();
    assert.equal(body1.success, true);
    assert.equal(body1.events.length, 2);
    assert.equal(body1.retentionDays, 90);
    assert.ok(body1.nextCursor);
    assert.equal(body1.events[0].metadata.access_token, undefined);
    assert.equal(body1.events[0].metadata.nested.client_secret, undefined);
    assert.equal(body1.events[0].metadata.nested.ok, 1);

    const r2 = await fetch(`${base}/api/account/security/events?limit=2&before=${encodeURIComponent(body1.nextCursor)}`, { headers });
    assert.equal(r2.status, 200);
    const body2 = await r2.json();
    assert.equal(body2.events.length, 1);
    assert.equal(body2.events[0].id, 'aaaaaaa3-1111-4111-8111-111111111111');
    assert.equal(body2.nextCursor, null);

    const rType = await fetch(`${base}/api/account/security/events?type=account_confirmed`, { headers });
    const bodyType = await rType.json();
    assert.equal(bodyType.events.length, 1);
    assert.equal(bodyType.events[0].type, 'account_confirmed');

    const badCursor = await fetch(`${base}/api/account/security/events?before=not-valid-base64`, { headers });
    assert.equal(badCursor.status, 400);
  });
});

test('UI-08: CIDR IPv4/IPv6 validator & matcher fails closed on invalid input', () => {
  assert.equal(parseCidr('203.0.113.42').canonical, '203.0.113.42');
  assert.equal(parseCidr('203.0.113.0/24').prefix, 24);
  assert.equal(parseCidr('2001:db8::/32').family, 6);
  assert.equal(ipMatchesCidr('203.0.113.99', '203.0.113.0/24'), true);
  assert.equal(ipMatchesCidr('::ffff:203.0.113.99', '203.0.113.0/24'), true);
  assert.equal(ipMatchesCidr('198.51.100.1', '203.0.113.0/24'), false);
  assert.equal(ipMatchesCidr('2001:db8:abcd::1', '2001:db8::/32'), true);
  assert.equal(ipMatchesCidr('2001:db9::1', '2001:db8::/32'), false);
  assert.equal(ipMatchesCidr('203.0.113.1', '2001:db8::/32'), false);
  assert.equal(ipMatchesAllowlist(null, ['203.0.113.0/24']), false);
  assert.equal(ipMatchesAllowlist('not-an-ip', ['203.0.113.0/24']), false);
  assert.throws(() => parseCidr('203.0.113.0/33'), { status: 400, code: 'invalid_ip_allowlist' });
  assert.throws(() => parseCidr('999.1.1.1'), { status: 400, code: 'invalid_ip_allowlist' });
  assert.throws(() => parseCidr('2001:db8::/129'), { status: 400, code: 'invalid_ip_allowlist' });
});

test('UI-08: workspace security policy enforces anti-lockout, 2FA, IP allowlist, session timeout, audit logs, and owner recovery', async () => {
  const policies = new Map();
  const totpConfirmed = new Set();
  const workspaceAudit = [];
  const securityEvents = [];

  const db = {
    async query(rawSql, params = []) {
      const sql = rawSql.replace(/\s+/g, ' ').trim();
      if (/^(BEGIN|COMMIT|ROLLBACK)$/i.test(sql)) return { rows: [] };
      if (/to_regclass\('public\.security_events'\)/i.test(sql)) return { rows: [{ exists: true }] };
      if (/FROM workspace_security_policies WHERE workspace_id = \$1/i.test(sql)) {
        const row = policies.get(params[0]);
        return { rows: row ? [{ ...row }] : [] };
      }
      if (/FROM account_totp WHERE user_id = \$1/i.test(sql)) {
        return { rows: totpConfirmed.has(params[0]) ? [{ confirmed_at: new Date().toISOString() }] : [] };
      }
      if (/FROM account_passkeys WHERE user_id = \$1/i.test(sql)) return { rows: [] };
      if (/FROM account_recovery_codes WHERE user_id = \$1/i.test(sql)) return { rows: [{ left: 0, total: 0 }] };
      if (/INSERT INTO workspace_security_policies/i.test(sql)) {
        const row = {
          workspace_id: params[0],
          require_2fa: params[1],
          session_timeout_minutes: params[2],
          ip_allowlist: params[3],
          audit_retention_days: params[4],
          updated_by: params[5],
          updated_at: new Date().toISOString(),
        };
        policies.set(row.workspace_id, row);
        return { rows: [{ ...row }] };
      }
      if (/INSERT INTO workspace_audit/i.test(sql)) {
        workspaceAudit.push({ workspace_id: params[0], actor_user_id: params[1], action: params[2], metadata: params[4] });
        return { rows: [] };
      }
      if (/INSERT INTO security_events/i.test(sql)) {
        securityEvents.push({ user_id: params[0], event_type: params[1], metadata: JSON.parse(params[2]) });
        return { rows: [] };
      }
      if (/SELECT 1 FROM workspaces WHERE id = \$1 AND owner_user_id = \$2/i.test(sql)) {
        return { rows: params[0] === WS_1 && params[1] === USER_A ? [{ '?column?': 1 }] : [] };
      }
      throw new Error(`Unexpected SQL in UI-08 policy test: ${sql}`);
    },
  };

  // Defaults when no row exists
  const def = await getWorkspaceSecurityPolicy(db, WS_1);
  assert.equal(def.require2FA, false);
  assert.equal(def.sessionTimeoutMinutes, null);
  assert.deepEqual(def.ipAllowlist, []);
  assert.equal(def.auditRetentionDays, 90);

  // Refuse require2FA when actor lacks 2FA
  await assert.rejects(
    updateWorkspaceSecurityPolicy(db, WS_1, USER_A, { require2FA: true }, { ip: '203.0.113.10' }),
    { status: 409, code: 'two_step_enrollment_required' },
  );

  // Enroll USER_A in 2FA
  totpConfirmed.add(USER_A);

  // Refuse ipAllowlist that excludes actor's current IP
  await assert.rejects(
    updateWorkspaceSecurityPolicy(db, WS_1, USER_A, { ipAllowlist: ['198.51.100.0/24'] }, { ip: '203.0.113.10' }),
    { status: 409, code: 'self_lockout_refused' },
  );

  // Save valid policy
  const saved = await updateWorkspaceSecurityPolicy(
    db,
    WS_1,
    USER_A,
    { require2FA: true, ipAllowlist: ['203.0.113.0/24'], sessionTimeoutMinutes: 30, auditRetentionDays: 180 },
    { ip: '203.0.113.10' },
  );
  assert.equal(saved.require2FA, true);
  assert.deepEqual(saved.ipAllowlist, ['203.0.113.0/24']);
  assert.equal(saved.sessionTimeoutMinutes, 30);
  assert.equal(saved.auditRetentionDays, 180);
  assert.ok(workspaceAudit.some((a) => a.action === 'security_policy.update'));
  assert.ok(securityEvents.some((e) => e.event_type === EVENTS.WORKSPACE_SECURITY_POLICY_UPDATED));

  // Enforce 2FA on USER_B (no 2FA)
  const no2fa = await enforceWorkspaceSecurityPolicy(db, {
    user: { id: USER_B },
    auth: { authTime: Math.floor(Date.now() / 1000) },
    headers: { 'cf-connecting-ip': '203.0.113.10' },
    method: 'GET',
    originalUrl: `/api/workspaces/${WS_1}/members`,
    get: () => 'TestAgent',
  }, WS_1);
  assert.equal(no2fa.allowed, false);
  assert.equal(no2fa.status, 403);
  assert.equal(no2fa.code, 'two_step_required');

  // Enforce IP allowlist on USER_A from disallowed IP
  const badIp = await enforceWorkspaceSecurityPolicy(db, {
    user: { id: USER_A },
    auth: { authTime: Math.floor(Date.now() / 1000) },
    headers: { 'cf-connecting-ip': '198.51.100.99' },
    method: 'GET',
    originalUrl: `/api/workspaces/${WS_1}/members`,
    get: () => 'TestAgent',
  }, WS_1);
  assert.equal(badIp.allowed, false);
  assert.equal(badIp.status, 403);
  assert.equal(badIp.code, 'ip_not_allowed');

  // Enforce session timeout on stale authTime
  const stale = await enforceWorkspaceSecurityPolicy(db, {
    user: { id: USER_A },
    auth: { authTime: Math.floor((Date.now() - 45 * 60_000) / 1000) },
    headers: { 'cf-connecting-ip': '203.0.113.10' },
    method: 'GET',
    originalUrl: `/api/workspaces/${WS_1}/members`,
    get: () => 'TestAgent',
  }, WS_1);
  assert.equal(stale.allowed, false);
  assert.equal(stale.status, 401);
  assert.equal(stale.code, 'session_timeout_exceeded');
  assert.ok(securityEvents.some((e) => e.event_type === EVENTS.WORKSPACE_SECURITY_POLICY_REFUSED));

  // Middleware allows owner to reach /security-policy for recovery even from new IP, while still blocking /members
  const app = express();
  app.use((req, _res, next) => {
    req.db = db;
    req.user = { id: req.headers['x-user'] || USER_A };
    req.auth = { kind: 'legacy', authTime: Math.floor(Date.now() / 1000) };
    next();
  });
  app.use('/api/workspaces', requireWorkspaceAuthority);
  app.get('/api/workspaces/:id/security-policy', (_req, res) => res.json({ ok: true }));
  app.get('/api/workspaces/:id/members', (_req, res) => res.json({ ok: true }));

  await withServer(app, async (base) => {
    const blockedMembers = await fetch(`${base}/api/workspaces/${WS_1}/members`, {
      headers: { 'cf-connecting-ip': '198.51.100.77', 'x-user': USER_A },
    });
    assert.equal(blockedMembers.status, 403);
    assert.equal((await blockedMembers.json()).code, 'ip_not_allowed');

    const ownerRecovery = await fetch(`${base}/api/workspaces/${WS_1}/security-policy`, {
      headers: { 'cf-connecting-ip': '198.51.100.77', 'x-user': USER_A },
    });
    assert.equal(ownerRecovery.status, 200);

    const nonOwnerBlocked = await fetch(`${base}/api/workspaces/${WS_1}/security-policy`, {
      headers: { 'cf-connecting-ip': '198.51.100.77', 'x-user': USER_B },
    });
    assert.equal(nonOwnerBlocked.status, 403);
  });
});

// =============================================================================
// UI-04: Notification /v3, Verified Email Destinations, Digests & Email Worker
// =============================================================================
test('UI-04: digest windows, email templates, Slack/Discord digest formatting, and verified-email destination operations', async () => {
  // 1. Digest window math
  assert.deepEqual(computeDigestWindow('hourly', '2026-12-02T14:37:12.000Z'), {
    windowStart: '2026-12-02T14:00:00.000Z',
    windowEnd: '2026-12-02T15:00:00.000Z',
  });
  assert.deepEqual(computeDigestWindow('daily', '2026-12-02T14:37:12.000Z'), {
    windowStart: '2026-12-02T00:00:00.000Z',
    windowEnd: '2026-12-03T00:00:00.000Z',
  });
  // 2026-12-02 is a Wednesday -> ISO week starts Monday 2026-11-30
  assert.deepEqual(computeDigestWindow('weekly', '2026-12-02T14:37:12.000Z'), {
    windowStart: '2026-11-30T00:00:00.000Z',
    windowEnd: '2026-12-07T00:00:00.000Z',
  });

  // 2. Metadata-only email templates render cleanly
  const single = emailService.templates.agent_notification({
    event: 'agent.finished',
    workspaceId: 'ws-local',
    conversationId: 'conv-1',
    requestId: 'req-1',
    occurredAt: '2026-12-02T14:37:12.000Z',
    deliveryId: 'del-1',
    unsubscribeUrl: 'https://xenostudio.ai/unsubscribe?t=1',
  });
  assert.match(single.subject, /XENO Agent completed/);
  assert.match(single.html, /conv-1/);
  assert.match(single.html, /req-1/);

  const digest = emailService.templates.agent_notification_digest({
    digestFrequency: 'hourly',
    windowStart: '2026-12-02T14:00:00.000Z',
    windowEnd: '2026-12-02T15:00:00.000Z',
    workspaceId: 'ws-local',
    items: [{ event: 'agent.finished', conversationId: 'conv-1', requestId: 'req-1' }],
    deliveryId: 'del-2',
    unsubscribeUrl: 'https://xenostudio.ai/unsubscribe?t=1',
  });
  assert.match(digest.subject, /hourly digest — 1 event$/);
  assert.match(digest.html, /conv-1/);

  // 3. Slack & Discord digest formatting
  const slackDigest = agentWebhookRequest('https://hooks.slack.com/services/T1/B1/secret-token', {
    id: 'del-3',
    notification_workspace_id: WS_1,
    event: 'agent.digest',
    payload: {
      event: 'agent.digest',
      digestFrequency: 'daily',
      windowStart: '2026-12-02T00:00:00.000Z',
      windowEnd: '2026-12-03T00:00:00.000Z',
      workspaceId: 'ws-local',
      items: [{ event: 'agent.failed', conversationId: 'conv-2', requestId: 'req-2' }],
    },
  });
  assert.equal(slackDigest.receiver, 'slack');
  assert.match(slackDigest.body, /daily digest \(1 events\)/);

  // 4. Intent validation accepts email create & rejects bad email
  assert.deepEqual(notificationDestinationIntent({ action: 'create', channel: 'email' }), { action: 'create', channel: 'email' });
  assert.deepEqual(notificationDestinationIntent({ action: 'create', channel: 'email', email: 'Alice@Example.test' }), { action: 'create', channel: 'email', email: 'alice@example.test' });
  assert.throws(() => notificationDestinationIntent({ action: 'create', channel: 'email', email: 'not-an-email' }), { code: 'invalid_notification_destination_operation' });
});

test('UI-04: /v2 unchanged, /v3 email & digest lifecycle, verified-email guard, digest flush, honest email worker, cancel/retry', async () => {
  const prevResend = process.env.RESEND_API_KEY;
  process.env.RESEND_API_KEY = 're_test_key_for_v3';

  const users = new Map([
    [USER_A, { id: USER_A, email: 'alice@example.test', email_verified: true }],
    [USER_B, { id: USER_B, email: 'unverified@example.test', email_verified: false }],
  ]);
  const ops = new Map();
  const webhooks = new Map();
  const emailDestinations = new Map();
  const scopes = new Map();
  const admittedEvents = new Map();
  const webhookDeliveries = new Map();
  const emailDeliveries = new Map();
  const digestBuckets = new Map();

  const db = {
    async connect() { return db; },
    release() {},
    async query(rawSql, params = []) {
      const sql = rawSql.replace(/\s+/g, ' ').trim();
      if (/^(BEGIN|COMMIT|ROLLBACK|SAVEPOINT|ROLLBACK TO SAVEPOINT|SET LOCAL|SELECT pg_advisory_xact_lock)/i.test(sql)) return { rows: [], rowCount: 0 };
      if (/SELECT extract\(epoch FROM w\.created_at\)/i.test(sql)) {
        return { rows: [{ workspace_created_at: '1700000000', actor_created_at: '1700000000' }], rowCount: 1 };
      }
      if (/FROM workspaces WHERE id=\$1 AND status='active'/i.test(sql)) return { rows: params[0] === WS_1 ? [{ id: WS_1 }] : [] };
      if (/FROM workspaces WHERE id=\$1 FOR UPDATE/i.test(sql)) return { rows: [{ id: WS_1, updated_at: '2026-12-01T00:00:00.000Z' }] };
      if (/FROM relationship_tuples/i.test(sql)) {
        return { rows: [{ object_type: 'workspace', object_id: WS_1, relation: 'owner', subject_type: 'user', subject_id: params.includes(USER_B) ? USER_B : USER_A }] };
      }
      if (/SELECT email, email_verified FROM users WHERE id=\$1/i.test(sql)) {
        const u = users.get(params[0]);
        return { rows: u ? [u] : [] };
      }
      // workspace_key_operations
      if (/SELECT request_hash,receipt,incarnation_hash FROM workspace_key_operations/i.test(sql)) {
        const key = params.slice(0, 5).join('|');
        const row = ops.get(key);
        return { rows: row ? [row] : [] };
      }
      if (/SELECT count\(\*\) FROM workspace_key_operations/i.test(sql)) return { rows: [{ count: String(ops.size) }] };
      if (/INSERT INTO workspace_key_operations/i.test(sql)) {
        const key = params.slice(0, 5).join('|');
        ops.set(key, { request_hash: params[5], receipt: JSON.parse(params[6]), incarnation_hash: params[7] });
        return { rows: [], rowCount: 1 };
      }
      if (/UPDATE workspace_key_operations SET receipt=\$1/i.test(sql)) {
        const key = params.slice(1, 6).join('|');
        const existing = ops.get(key);
        if (existing) existing.receipt = JSON.parse(params[0]);
        return { rows: [], rowCount: 1 };
      }
      // webhooks
      if (/INSERT INTO webhooks\(/i.test(sql)) {
        const id = crypto.randomUUID();
        const row = { id, user_id: params[0], notification_workspace_id: params[1], url: params[2], secret: params[3], is_active: true, deleted_at: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
        webhooks.set(id, row);
        return { rows: [{ ...row }] };
      }
      if (/SELECT id,url,is_active,updated_at FROM webhooks WHERE notification_workspace_id=\$1/i.test(sql)) {
        return { rows: [...webhooks.values()].filter((w) => w.notification_workspace_id === params[0] && w.user_id === params[1] && !w.deleted_at) };
      }
      if (/SELECT \* FROM webhooks WHERE id=\$1/i.test(sql)) {
        const w = webhooks.get(params[0]);
        return { rows: w && w.user_id === params[1] && w.notification_workspace_id === params[2] && !w.deleted_at ? [{ ...w }] : [] };
      }
      // email destinations
      if (/SELECT id FROM agent_notification_email_destinations WHERE workspace_id=\$1 AND owner_user_id=\$2 AND lower\(email\)=lower\(\$3\)/i.test(sql)) {
        const hit = [...emailDestinations.values()].find((d) => d.workspace_id === params[0] && d.owner_user_id === params[1] && d.email.toLowerCase() === params[2].toLowerCase() && !d.deleted_at);
        return { rows: hit ? [{ id: hit.id }] : [] };
      }
      if (/INSERT INTO agent_notification_email_destinations/i.test(sql)) {
        const id = crypto.randomUUID();
        const now = new Date().toISOString();
        const row = { id, workspace_id: params[0], owner_user_id: params[1], email: params[2], is_active: true, verified_at: now, deleted_at: null, created_at: now, updated_at: now };
        emailDestinations.set(id, row);
        return { rows: [{ ...row }] };
      }
      if (/SELECT id, email, is_active, updated_at FROM agent_notification_email_destinations/i.test(sql)) {
        return { rows: [...emailDestinations.values()].filter((d) => d.workspace_id === params[0] && d.owner_user_id === params[1] && !d.deleted_at) };
      }
      if (/SELECT id FROM agent_notification_email_destinations WHERE id=\$1/i.test(sql)) {
        const d = emailDestinations.get(params[0]);
        return { rows: d && d.workspace_id === params[1] && d.owner_user_id === params[2] && d.is_active && !d.deleted_at ? [{ id: d.id }] : [] };
      }
      if (/SELECT id, email FROM agent_notification_email_destinations WHERE id\s*=\s*\$1/i.test(sql)) {
        const d = emailDestinations.get(params[0]);
        return { rows: d && d.workspace_id === params[1] && d.owner_user_id === params[2] && d.is_active && !d.deleted_at ? [{ id: d.id, email: d.email }] : [] };
      }
      if (/SELECT \* FROM agent_notification_email_destinations WHERE id=\$1/i.test(sql)) {
        const d = emailDestinations.get(params[0]);
        return { rows: d && d.owner_user_id === params[1] && d.workspace_id === params[2] && !d.deleted_at ? [{ ...d }] : [] };
      }
      if (/UPDATE agent_notification_email_destinations SET is_active=COALESCE/i.test(sql)) {
        const d = emailDestinations.get(params[0]);
        if (params[1] !== null) d.is_active = params[1];
        d.updated_at = new Date().toISOString();
        return { rows: [{ ...d }] };
      }
      if (/UPDATE agent_notification_email_destinations SET is_active=false,deleted_at=/i.test(sql)) {
        const d = emailDestinations.get(params[0]);
        d.is_active = false;
        d.deleted_at = new Date().toISOString();
        d.updated_at = d.deleted_at;
        return { rows: [{ ...d }] };
      }
      // agent_notification_scopes
      if (/SELECT rules,revision FROM agent_notification_scopes/i.test(sql) || /SELECT revision,rules FROM agent_notification_scopes/i.test(sql)) {
        const row = scopes.get(`${params[0]}|${params[1]}|${params[2]}`);
        return { rows: row ? [{ rules: row.rules, revision: row.revision }] : [] };
      }
      if (/INSERT INTO agent_notification_scopes/i.test(sql)) {
        const key = `${params[0]}|${params[1]}|${params[2]}`;
        if (scopes.has(key)) return { rows: [], rowCount: 0 };
        scopes.set(key, { workspace_id: params[0], owner_user_id: params[1], scope_key: params[2], scope: params[3], rules: [], revision: crypto.randomUUID() });
        return { rows: [{ scope_key: params[2] }], rowCount: 1 };
      }
      if (/UPDATE agent_notification_scopes SET rules=\$1/i.test(sql)) {
        const key = `${params[1]}|${params[2]}|${params[3]}`;
        const row = scopes.get(key);
        row.rules = JSON.parse(params[0]);
        row.revision = crypto.randomUUID();
        return { rows: [], rowCount: 1 };
      }
      if (/SELECT s\.scope_key,r FROM agent_notification_scopes/i.test(sql)) {
        const out = [];
        for (const s of scopes.values()) {
          if (s.workspace_id === params[0] && s.owner_user_id === params[1] && params[2].includes(s.scope_key)) {
            for (const r of s.rules) {
              if (r.event === params[3]) out.push({ scope_key: s.scope_key, r });
            }
          }
        }
        return { rows: out };
      }
      if (/SELECT 1 FROM agent_notification_scopes s, jsonb_array_elements/i.test(sql)) {
        const s = scopes.get(`${params[0]}|${params[1]}|${params[2]}`);
        if (!s) return { rows: [] };
        const matched = s.rules.some((r) => r.id === params[3] && r.destinationId === params[4] && r.enabled === true && (params[5] ? r.event === params[5] : true));
        return { rows: matched ? [{ '?column?': 1 }] : [] };
      }
      // agent_notification_events
      if (/SELECT envelope=\$1::jsonb AS same FROM agent_notification_events/i.test(sql)) {
        const ev = admittedEvents.get(`${params[1]}|${params[2]}|${params[3]}`);
        return { rows: ev ? [{ same: JSON.stringify(ev) === JSON.stringify(params[0]) }] : [] };
      }
      if (/SELECT COUNT\(\*\)::int count FROM agent_notification_events/i.test(sql)) return { rows: [{ count: admittedEvents.size }] };
      if (/INSERT INTO agent_notification_events/i.test(sql)) {
        const k = `${params[0]}|${params[1]}|${params[2]}`;
        if (admittedEvents.has(k)) return { rows: [], rowCount: 0 };
        admittedEvents.set(k, params[3]);
        return { rows: [{ event_id: params[2] }], rowCount: 1 };
      }
      // webhook_deliveries
      if (/SELECT id,webhook_id AS destination_id.*FROM webhook_deliveries/i.test(sql)) {
        return { rows: [...webhookDeliveries.values()].filter((d) => d.notification_workspace_id === params[0] && d.notification_owner_id === params[1] && d.notification_scope_key === params[2]) };
      }
      if (/UPDATE webhook_deliveries d SET/i.test(sql)) return { rows: [], rowCount: 0 };
      if (/INSERT INTO webhook_deliveries/i.test(sql)) {
        const id = crypto.randomUUID();
        webhookDeliveries.set(id, {
          id, webhook_id: params[0], event: params[1] || 'agent.digest', event_id: params[2],
          payload: typeof params[3] === 'string' ? JSON.parse(params[3]) : params[3],
          state: 'queued', attempt: 0, max_attempts: 5, status_code: null, error_code: null,
          created_at: new Date().toISOString(), delivered_at: null, next_retry_at: null, cancelled_at: null,
          notification_workspace_id: params[5], notification_owner_id: params[6], notification_scope_key: params[7],
        });
        return { rows: [], rowCount: 1 };
      }
      // agent_notification_email_deliveries
      if (/SELECT id, destination_id, event, state.*FROM agent_notification_email_deliveries/i.test(sql)) {
        return { rows: [...emailDeliveries.values()].filter((d) => d.workspace_id === params[0] && d.owner_user_id === params[1] && d.scope_key === params[2]).map((d) => ({ ...d, status_code: null, channel: 'email' })) };
      }
      if (/INSERT INTO agent_notification_email_deliveries/i.test(sql)) {
        if (sql.includes('SELECT $1, $2, $3, $4, id, email')) {
          const dest = emailDestinations.get(params[7]);
          if (!dest || !dest.is_active || dest.deleted_at) return { rows: [], rowCount: 0 };
          const id = crypto.randomUUID();
          emailDeliveries.set(id, {
            id, workspace_id: params[0], owner_user_id: params[1], scope_key: params[2], rule_id: params[3],
            destination_id: dest.id, recipient_email: dest.email, event: params[4], event_id: params[5],
            digest_frequency: 'realtime', window_start: null, window_end: null,
            payload: JSON.parse(params[6]), state: 'queued', attempt: 0, max_attempts: 5,
            lease_token: null, lease_owner: null, lease_expires_at: null, fence: 0, error_code: null, email_log_id: null,
            created_at: new Date().toISOString(), delivered_at: null, next_retry_at: null, cancelled_at: null,
          });
          return { rows: [], rowCount: 1 };
        }
        const id = crypto.randomUUID();
        emailDeliveries.set(id, {
          id, workspace_id: params[0], owner_user_id: params[1], scope_key: params[2], rule_id: params[3],
          destination_id: params[4], recipient_email: params[5], event: 'agent.digest', event_id: params[6],
          digest_frequency: params[7], window_start: params[8], window_end: params[9],
          payload: JSON.parse(params[10]), state: 'queued', attempt: 0, max_attempts: 5,
          lease_token: null, lease_owner: null, lease_expires_at: null, fence: 0, error_code: null, email_log_id: null,
          created_at: new Date().toISOString(), delivered_at: null, next_retry_at: null, cancelled_at: null,
        });
        return { rows: [], rowCount: 1 };
      }
      if (/UPDATE agent_notification_email_deliveries d SET state = 'cancelled'/i.test(sql) && sql.includes('FROM agent_notification_email_destinations')) {
        return { rows: [], rowCount: 0 };
      }
      if (/UPDATE agent_notification_email_deliveries SET state = 'failed', error_code = 'attempts_exhausted'/i.test(sql)) {
        return { rows: [], rowCount: 0 };
      }
      if (/WITH candidate AS \( SELECT id FROM agent_notification_email_deliveries/i.test(sql)) {
        const due = [...emailDeliveries.values()].find((d) => d.state === 'queued' && d.attempt < d.max_attempts);
        if (!due) return { rows: [] };
        due.state = 'leased';
        due.lease_token = params[0];
        due.lease_owner = params[1];
        due.lease_expires_at = new Date(Date.now() + params[2]).toISOString();
        due.fence += 1;
        due.attempt += 1;
        return { rows: [{ ...due }] };
      }
      if (/SELECT dest\.email FROM agent_notification_email_destinations dest JOIN agent_notification_email_deliveries/i.test(sql)) {
        const d = emailDeliveries.get(params[0]);
        const dest = d ? emailDestinations.get(d.destination_id) : null;
        if (d && dest && dest.is_active && !dest.deleted_at) return { rows: [{ email: dest.email }] };
        return { rows: [] };
      }
      if (/UPDATE agent_notification_email_deliveries SET state = \$1, error_code = \$2/i.test(sql)) {
        const d = emailDeliveries.get(params[4]);
        if (!d || d.state !== 'leased' || d.lease_token !== params[5] || d.fence !== params[7]) return { rows: [], rowCount: 0 };
        d.state = params[0];
        d.error_code = params[1];
        d.email_log_id = params[2] || d.email_log_id;
        if (d.state === 'delivered') d.delivered_at = new Date().toISOString();
        if (d.state === 'cancelled') d.cancelled_at = new Date().toISOString();
        d.lease_token = null;
        d.lease_owner = null;
        d.lease_expires_at = null;
        return { rows: [], rowCount: 1 };
      }
      if (/UPDATE agent_notification_email_deliveries d SET state = \$1, fence = d\.fence \+ 1/i.test(sql)) {
        const d = emailDeliveries.get(params[1]);
        const dest = d ? emailDestinations.get(d.destination_id) : null;
        if (!d || !dest || d.destination_id !== params[2] || dest.owner_user_id !== params[3]) return { rows: [] };
        const nextState = params[0];
        if (nextState === 'cancelled' && ['queued', 'leased'].includes(d.state)) {
          d.state = 'cancelled';
          d.fence += 1;
          d.error_code = 'cancelled_by_owner';
          d.cancelled_at = new Date().toISOString();
          return { rows: [{ id: d.id, state: d.state, attempt: d.attempt, max_attempts: d.max_attempts }] };
        }
        if (nextState === 'queued' && ['failed', 'cancelled'].includes(d.state) && dest.is_active && !dest.deleted_at) {
          d.state = 'queued';
          d.fence += 1;
          d.error_code = null;
          d.max_attempts = Math.max(d.max_attempts, d.attempt + 5);
          return { rows: [{ id: d.id, state: d.state, attempt: d.attempt, max_attempts: d.max_attempts }] };
        }
        return { rows: [] };
      }
      if (/UPDATE agent_notification_email_deliveries SET state='cancelled'/i.test(sql)) {
        for (const d of emailDeliveries.values()) {
          if (d.destination_id === params[0] && ['queued', 'leased'].includes(d.state)) {
            d.state = 'cancelled';
            d.error_code = params[1];
          }
        }
        return { rows: [], rowCount: 0 };
      }
      // agent_notification_digest_buckets
      if (/INSERT INTO agent_notification_digest_buckets/i.test(sql)) {
        const key = `${params[0]}|${params[1]}|${params[2]}|${params[3]}|${params[5]}|${params[6]}|${params[7]}`;
        const existing = digestBuckets.get(key);
        const item = JSON.parse(params[10]);
        if (existing && existing.state === 'collecting') {
          if (!existing.event_ids.includes(params[9])) {
            existing.event_ids.push(params[9]);
            existing.items.push(item);
          }
          return { rows: [], rowCount: 1 };
        }
        digestBuckets.set(key, {
          id: crypto.randomUUID(),
          workspace_id: params[0],
          owner_user_id: params[1],
          scope_key: params[2],
          rule_id: params[3],
          channel: params[4],
          destination_id: params[5],
          digest_frequency: params[6],
          window_start: params[7],
          window_end: params[8],
          event_ids: [params[9]],
          items: [item],
          state: 'collecting',
          flushed_at: null,
        });
        return { rows: [], rowCount: 1 };
      }
      if (/SELECT \* FROM agent_notification_digest_buckets WHERE state = 'collecting'/i.test(sql)) {
        const cutoff = params[0] ? Date.parse(params[0]) : Date.now();
        const due = [...digestBuckets.values()].find((b) => b.state === 'collecting' && Date.parse(b.window_end) <= cutoff);
        return { rows: due ? [{ ...due }] : [] };
      }
      if (/UPDATE agent_notification_digest_buckets SET state = 'flushed'/i.test(sql)) {
        const b = [...digestBuckets.values()].find((x) => x.id === params[0]);
        if (b) { b.state = 'flushed'; b.flushed_at = new Date().toISOString(); }
        return { rows: [], rowCount: 1 };
      }
      if (/UPDATE agent_notification_digest_buckets SET state='cancelled'/i.test(sql)) {
        for (const b of digestBuckets.values()) {
          if (b.destination_id === params[0] && b.state === 'collecting') b.state = 'cancelled';
        }
        return { rows: [], rowCount: 0 };
      }
      throw new Error(`Unexpected SQL in UI-04 test: ${sql}`);
    },
  };

  try {
    // 1. Slack destinationProjection reports channel='slack' (not 'webhook')
    const slackOp = crypto.randomUUID();
    await prepareNotificationDestinationOperation(db, WS_1, USER_A, 'xeno-agent-interface', slackOp, {
      action: 'create',
      url: 'https://hooks.slack.com/services/T123/B123/token123',
    });
    const slackCreated = await executeNotificationDestinationOperation(db, WS_1, USER_A, 'xeno-agent-interface', slackOp);
    assert.equal(slackCreated.state, 'committed');
    assert.equal(slackCreated.operation.destination.channel, 'slack');

    // 2. Email destination refuses arbitrary email that does not match verified account email
    const badEmailOp = crypto.randomUUID();
    await prepareNotificationDestinationOperation(db, WS_1, USER_A, 'xeno-agent-interface', badEmailOp, {
      action: 'create',
      channel: 'email',
      email: 'stranger@evil.test',
    });
    await assert.rejects(
      executeNotificationDestinationOperation(db, WS_1, USER_A, 'xeno-agent-interface', badEmailOp),
      { status: 403, code: 'notification_email_must_match_verified_account' },
    );

    // 3. Unverified user cannot create email destination
    const unverifiedOp = crypto.randomUUID();
    await prepareNotificationDestinationOperation(db, WS_1, USER_B, 'xeno-agent-interface', unverifiedOp, {
      action: 'create',
      channel: 'email',
    });
    await assert.rejects(
      executeNotificationDestinationOperation(db, WS_1, USER_B, 'xeno-agent-interface', unverifiedOp),
      { status: 403, code: 'notification_email_not_verified' },
    );

    // 4. Verified owner creates email destination cleanly
    const emailOp = crypto.randomUUID();
    await prepareNotificationDestinationOperation(db, WS_1, USER_A, 'xeno-agent-interface', emailOp, {
      action: 'create',
      channel: 'email',
    });
    const emailCreated = await executeNotificationDestinationOperation(db, WS_1, USER_A, 'xeno-agent-interface', emailOp);
    assert.equal(emailCreated.state, 'committed');
    assert.equal(emailCreated.operation.destination.channel, 'email');
    assert.equal(emailCreated.operation.destination.label, 'alice@example.test');
    const emailDestId = emailCreated.operation.destination.id;

    // 5. /v2 stays 100% unchanged (no email destination, email channel false, digestFrequencies=['realtime'])
    const scope = { workspaceId: 'local-ws', workspaceCreatedAt: '2026-12-01T00:00:00.000Z' };
    const v2 = await readNotificationSettings(db, WS_1, USER_A, scope, { channelVersion: 2 });
    assert.equal(v2.channelVersion, 2);
    assert.equal(v2.channels.find((c) => c.id === 'email').available, false);
    assert.deepEqual(v2.digestFrequencies, ['realtime']);
    assert.equal(v2.destinations.some((d) => d.channel === 'email'), false);

    // 6. /v3 advertises email available + digestFrequencies + email destination
    const v3Initial = await readNotificationSettings(db, WS_1, USER_A, scope, { channelVersion: 3 });
    assert.equal(v3Initial.channelVersion, 3);
    assert.equal(v3Initial.channels.find((c) => c.id === 'email').available, true);
    assert.deepEqual(v3Initial.digestFrequencies, ['realtime', 'hourly', 'daily', 'weekly']);
    assert.equal(v3Initial.destinations.some((d) => d.id === emailDestId && d.channel === 'email'), true);

    // 7. Save v3 rules: realtime email for agent.failed + hourly digest email for agent.finished
    const v3Saved = await saveNotificationSettings(db, WS_1, USER_A, {
      scope,
      expectedRevision: '0',
      rules: [
        { event: 'agent.failed', channel: 'email', destinationId: emailDestId, enabled: true, digestFrequency: 'realtime' },
        { event: 'agent.finished', channel: 'email', destinationId: emailDestId, enabled: true, digestFrequency: 'hourly' },
      ],
    }, { channelVersion: 3 });
    assert.equal(v3Saved.rules.length, 2);
    assert.equal(v3Saved.rules.find((r) => r.event === 'agent.finished').digestFrequency, 'hourly');

    // 8. Admit realtime email event -> queues directly into agent_notification_email_deliveries
    await admitAgentNotification(db, WS_1, USER_A, {
      scope,
      event: 'agent.failed',
      eventId: '1'.repeat(64),
      occurredAt: '2026-12-02T14:15:00.000Z',
      conversationId: 'conv-rt',
      requestId: 'req-rt',
    });
    assert.equal(emailDeliveries.size, 1);

    // 9. Admit 2 hourly digest events in same UTC hour -> coalesced into 1 collecting bucket
    await admitAgentNotification(db, WS_1, USER_A, {
      scope,
      event: 'agent.finished',
      eventId: '2'.repeat(64),
      occurredAt: '2026-12-02T14:20:00.000Z',
      conversationId: 'conv-d1',
      requestId: 'req-d1',
    });
    await admitAgentNotification(db, WS_1, USER_A, {
      scope,
      event: 'agent.finished',
      eventId: '3'.repeat(64),
      occurredAt: '2026-12-02T14:45:00.000Z',
      conversationId: 'conv-d2',
      requestId: 'req-d2',
    });
    assert.equal(digestBuckets.size, 1);
    const [bucket] = digestBuckets.values();
    assert.equal(bucket.items.length, 2);

    // 10. Flush due digest bucket after window_end -> creates digest email delivery
    const flushedBefore = await flushDueDigestBuckets(db, { now: '2026-12-02T14:59:59.000Z' });
    assert.equal(flushedBefore, 0);
    const flushedAfter = await flushDueDigestBuckets(db, { now: '2026-12-02T15:00:01.000Z' });
    assert.equal(flushedAfter, 1);
    assert.equal(bucket.state, 'flushed');
    assert.equal(emailDeliveries.size, 2);

    // 11. Honest Email Worker:
    //   - delivery 1 succeeds -> delivered
    //   - delivery 2 is opted-out (suppressed) -> MUST mark failed with recipient_opted_out (never delivered!)
    const sentCalls = [];
    let callCount = 0;
    const worker = new AgentNotificationEmailWorker(db, {
      send: async (_db, template, to, data) => {
        callCount += 1;
        sentCalls.push({ template, to, data });
        if (callCount === 1) return { success: true, emailId: crypto.randomUUID() };
        return { success: false, suppressed: true, reason: 'opted_out' };
      },
    });
    assert.equal(await worker.tick({ now: '2026-12-02T15:00:01.000Z' }), true);
    assert.equal(await worker.tick({ now: '2026-12-02T15:00:01.000Z' }), true);
    assert.equal(await worker.tick({ now: '2026-12-02T15:00:01.000Z' }), false);

    const allDeliveries = [...emailDeliveries.values()];
    assert.equal(allDeliveries[0].state, 'delivered');
    assert.equal(allDeliveries[1].state, 'failed');
    assert.equal(allDeliveries[1].error_code, 'recipient_opted_out');
    assert.equal(sentCalls[0].template, 'agent_notification');
    assert.equal(sentCalls[1].template, 'agent_notification_digest');
    assert.equal(sentCalls[1].data.items.length, 2);

    // 12. Retry failed email delivery, then test unconfigured provider fails honestly (never delivered!)
    const retried = await controlEmailDelivery(db, USER_A, emailDestId, allDeliveries[1].id, 'retry', { workspaceId: WS_1 });
    assert.equal(retried.state, 'queued');
    const unconfiguredWorker = new AgentNotificationEmailWorker(db, {
      send: async () => ({ success: false, skipped: true, reason: 'no_provider', emailId: crypto.randomUUID() }),
    });
    assert.equal(await unconfiguredWorker.tick({ now: '2026-12-02T15:00:01.000Z' }), true);
    assert.equal(allDeliveries[1].state, 'failed');
    assert.equal(allDeliveries[1].error_code, 'email_provider_unconfigured');

    // 13. Retry + cancel via controlEmailDelivery
    const retried2 = await controlEmailDelivery(db, USER_A, emailDestId, allDeliveries[1].id, 'retry', { workspaceId: WS_1 });
    assert.equal(retried2.state, 'queued');
    const cancelled = await controlEmailDelivery(db, USER_A, emailDestId, allDeliveries[1].id, 'cancel', { workspaceId: WS_1 });
    assert.equal(cancelled.state, 'cancelled');

    // 14. /v3 returns unified deliveries list including email deliveries
    const v3After = await readNotificationSettings(db, WS_1, USER_A, scope, { channelVersion: 3 });
    assert.equal(v3After.deliveries.length, 2);
    assert.equal(v3After.deliveries.every((d) => d.channel === 'email'), true);

    // 15. Email destination disable -> enable -> delete lifecycle via receipted destination operations
    const disableOp = crypto.randomUUID();
    await prepareNotificationDestinationOperation(db, WS_1, USER_A, 'xeno-agent-interface', disableOp, {
      action: 'update',
      destination_id: emailDestId,
      expected_updated_at: emailCreated.operation.destination.updated_at,
      enabled: false,
    });
    const disabled = await executeNotificationDestinationOperation(db, WS_1, USER_A, 'xeno-agent-interface', disableOp);
    assert.equal(disabled.state, 'committed');
    assert.equal(disabled.operation.destination.enabled, false);
    assert.equal(disabled.operation.destination.ready, false);

    const enableOp = crypto.randomUUID();
    await prepareNotificationDestinationOperation(db, WS_1, USER_A, 'xeno-agent-interface', enableOp, {
      action: 'update',
      destination_id: emailDestId,
      expected_updated_at: disabled.operation.destination.updated_at,
      enabled: true,
    });
    const enabled = await executeNotificationDestinationOperation(db, WS_1, USER_A, 'xeno-agent-interface', enableOp);
    assert.equal(enabled.state, 'committed');
    assert.equal(enabled.operation.destination.enabled, true);

    const deleteOp = crypto.randomUUID();
    await prepareNotificationDestinationOperation(db, WS_1, USER_A, 'xeno-agent-interface', deleteOp, {
      action: 'delete',
      destination_id: emailDestId,
      expected_updated_at: enabled.operation.destination.updated_at,
    });
    const deleted = await executeNotificationDestinationOperation(db, WS_1, USER_A, 'xeno-agent-interface', deleteOp);
    assert.equal(deleted.state, 'committed');
    assert.equal(deleted.operation.destination.enabled, false);
  } finally {
    if (prevResend === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = prevResend;
  }
});

test('UI-03: /api/auth/linked-accounts GET and DELETE use unified authMiddleware (OIDC + HS256)', async () => {
  const { default: authRoutes } = await import('../routes/authRoutes.js');
  const pwHash = await bcrypt.hash('secret-pass', 4);
  const hsToken = jwt.sign({ userId: USER_A, sid: SID_BROWSER }, TEST_JWT_SECRET, { expiresIn: '10m' });
  const oauthRows = [
    { user_id: USER_A, provider: 'google', provider_email: 'alice@gmail.com', provider_username: 'alice', provider_avatar_url: null, created_at: '2026-12-01T00:00:00.000Z' },
  ];
  const db = {
    async query(rawSql, params = []) {
      const sql = rawSql.replace(/\s+/g, ' ').trim();
      if (/FROM user_sessions/i.test(sql)) return { rows: [{ '?column?': 1 }] };
      if (/SELECT id, username, email, display_name/i.test(sql)) {
        return { rows: [{ id: USER_A, username: 'alice', email: 'alice@example.test', display_name: 'Alice', avatar_url: null, created_at: '2026-12-01T00:00:00.000Z', email_verified: true, is_active: true }] };
      }
      if (/SELECT provider, provider_email, provider_username/i.test(sql)) {
        return { rows: oauthRows.filter((r) => r.user_id === params[0]) };
      }
      if (/SELECT password_hash FROM users WHERE id = \$1/i.test(sql)) {
        return { rows: [{ password_hash: pwHash }] };
      }
      if (/SELECT COUNT\(\*\) as count FROM oauth_accounts WHERE user_id = \$1/i.test(sql)) {
        return { rows: [{ count: String(oauthRows.filter((r) => r.user_id === params[0]).length) }] };
      }
      if (/DELETE FROM oauth_accounts WHERE user_id = \$1 AND provider = \$2/i.test(sql)) {
        const idx = oauthRows.findIndex((r) => r.user_id === params[0] && r.provider === params[1]);
        if (idx >= 0) {
          oauthRows.splice(idx, 1);
          return { rows: [{ provider: params[1] }], rowCount: 1 };
        }
        return { rows: [], rowCount: 0 };
      }
      if (/INSERT INTO security_events/i.test(sql)) return { rows: [], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    },
  };

  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { req.db = db; next(); });
  app.use('/api/auth', authRoutes);

  await withServer(app, async (base) => {
    const getRes = await fetch(`${base}/api/auth/linked-accounts`, {
      headers: { authorization: `Bearer ${hsToken}` },
    });
    assert.equal(getRes.status, 200);
    const body = await getRes.json();
    assert.equal(body.success, true);
    assert.equal(body.accounts.length, 1);
    assert.equal(body.accounts[0].provider, 'google');

    const delRes = await fetch(`${base}/api/auth/linked-accounts/google`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${hsToken}` },
    });
    assert.equal(delRes.status, 200);
    assert.equal((await delRes.json()).success, true);
    assert.equal(oauthRows.length, 0);
  });
});

test('DEFECT-UI03-1: POST /api/workspaces with operation_id returns strict accountOperation receipt, replays idempotently, reconciles via GET /api/account-operations/:opId, and preserves legacy POST', async () => {
  const { workspaceRoutes } = await import('../routes/workspaceRoutes.js');
  const { accountOperationRoutes } = await import('../routes/accountWorkspaceOperationRoutes.js');
  const { accessTokenHash, jwkThumbprint } = await import('../utils/dpop.js');

  const pair = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const jwk = pair.publicKey.export({ format: 'jwk' });
  const jkt = jwkThumbprint(jwk);
  const accessToken = 'test-dpop-access-token';
  const signDpop = (method, path) => jwt.sign(
    {
      jti: crypto.randomUUID(),
      htm: method,
      htu: `https://xenostudio.ai${path}`,
      iat: Math.floor(Date.now() / 1000),
      ath: accessTokenHash(accessToken),
    },
    pair.privateKey,
    { algorithm: 'ES256', header: { typ: 'dpop+jwt', jwk } },
  );

  const workspaces = [];
  const operations = new Map();
  const wallets = new Set();
  const auditLogs = [];
  const tuples = [];
  const usedDpopJtis = new Set();

  const db = {
    async connect() {
      return {
        query: (sql, params) => db.query(sql, params),
        release() {},
      };
    },
    async query(rawSql, params = []) {
      const sql = rawSql.replace(/\s+/g, ' ').trim();
      if (/^(BEGIN|COMMIT|ROLLBACK|SET LOCAL|SELECT pg_advisory_xact_lock)/i.test(sql)) {
        return { rows: [], rowCount: 0 };
      }
      if (/INSERT INTO oauth_dpop_(?:replays|jtis)/i.test(sql)) {
        const key = params.length >= 2 ? `${params[0]}:${params[1]}` : params[0];
        if (usedDpopJtis.has(key)) return { rows: [], rowCount: 0 };
        usedDpopJtis.add(key);
        return { rows: [{ jti: params[1] ?? params[0] }], rowCount: 1 };
      }
      if (/DELETE FROM oauth_dpop_(?:replays|jtis)/i.test(sql)) return { rows: [], rowCount: 0 };
      if (/SELECT extract\(epoch FROM created_at\)::text AS created_at FROM users WHERE id=\$1 AND is_active=true/i.test(sql)) {
        return { rows: [{ created_at: '1700000000' }] };
      }
      if (/SELECT \* FROM users WHERE id=\$1 AND is_active=true/i.test(sql)) {
        return { rows: [{ id: USER_A, username: 'alice', email: 'alice@example.test', is_active: true }] };
      }
      if (/SELECT 1 FROM account_activations WHERE user_id = \$1/i.test(sql)) {
        return { rows: [{ '?column?': 1 }] };
      }
      if (/SELECT \* FROM account_workspace_operations WHERE actor_user_id=\$1 AND client_id=\$2 AND operation_id=\$3/i.test(sql)) {
        const key = `${params[0]}:${params[1]}:${params[2]}`;
        const row = operations.get(key);
        return { rows: row ? [row] : [] };
      }
      if (/SELECT count\(\*\) FROM account_workspace_operations WHERE actor_user_id=\$1 AND client_id=\$2/i.test(sql)) {
        return { rows: [{ count: String(operations.size) }] };
      }
      if (/INSERT INTO account_workspace_operations/i.test(sql)) {
        const [actor, client, opId, inc, reqHash, reqJson, targetHash, state, receiptJson] = params;
        const row = {
          actor_user_id: actor,
          client_id: client,
          operation_id: opId,
          account_incarnation: inc,
          request_hash: reqHash,
          request: JSON.parse(reqJson),
          target_hash: targetHash,
          state,
          receipt: JSON.parse(receiptJson),
        };
        operations.set(`${actor}:${client}:${opId}`, row);
        return { rows: [row], rowCount: 1 };
      }
      if (/INSERT INTO workspaces\s*\(owner_user_id,\s*workspace_type,\s*name,\s*slug\)/i.test(sql)) {
        // Handles both createAccountWorkspace ($1,$2,$3,$4) and legacy route ($1,'company',$2,$3)
        const isLegacy = sql.includes("'company'");
        const ws = {
          id: crypto.randomUUID(),
          owner_user_id: params[0],
          workspace_type: isLegacy ? 'company' : params[1],
          name: isLegacy ? params[1] : params[2],
          slug: isLegacy ? params[2] : params[3],
          status: 'active',
          created_at: new Date('2026-12-03T00:10:00.000Z'),
          updated_at: new Date('2026-12-03T00:10:00.000Z'),
          metadata: {},
        };
        workspaces.push(ws);
        return { rows: [ws], rowCount: 1 };
      }
      if (/INSERT INTO relationship_tuples/i.test(sql)) {
        tuples.push({ object_type: params[0], object_id: params[1], relation: params[2], subject_type: params[3], subject_id: params[4] });
        return { rows: [], rowCount: 1 };
      }
      if (/SELECT object_type, object_id, relation, subject_type, subject_id FROM relationship_tuples/i.test(sql)
        || /SELECT .* FROM relationship_tuples/i.test(sql)) {
        const matched = tuples.filter((t) => t.object_id === params[1] || t.object_id === params[0]);
        return {
          rows: matched.map((t) => ({
            object: `${t.object_type}:${t.object_id}`,
            relation: t.relation,
            subject: `${t.subject_type}:${t.subject_id}`,
            object_type: t.object_type,
            object_id: t.object_id,
            subject_type: t.subject_type,
            subject_id: t.subject_id,
          })),
        };
      }
      if (/INSERT INTO credit_accounts/i.test(sql)) {
        wallets.add(params[0]);
        return { rows: [{ id: crypto.randomUUID() }], rowCount: 1 };
      }
      if (/INSERT INTO workspace_audit/i.test(sql)) {
        auditLogs.push(params);
        return { rows: [], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    },
  };

  let authMode = 'oidc';
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.db = db;
    req.user = { id: USER_A, email: 'alice@example.test', display_name: 'Alice' };
    if (authMode === 'oidc') {
      req.auth = {
        kind: 'oidc',
        clientId: 'xeno-agent-interface',
        scope: 'openid team:read team:manage',
        dpopJkt: jkt,
        authTime: Math.floor(Date.now() / 1000),
      };
    } else {
      req.auth = { kind: 'session' };
    }
    next();
  });
  app.use('/api/workspaces', workspaceRoutes);
  app.use('/api/account-operations', accountOperationRoutes);

  await withServer(app, async (base) => {
    const opId = crypto.randomUUID();
    const createRes = await fetch(`${base}/api/workspaces`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `DPoP ${accessToken}`,
        dpop: signDpop('POST', '/api/workspaces'),
        'idempotency-key': opId,
      },
      body: JSON.stringify({ operation_id: opId, name: 'Remote Ops Team', workspace_type: 'team' }),
    });
    assert.equal(createRes.status, 200);
    const created = await createRes.json();
    assert.deepEqual(Object.keys(created).sort(), ['operation', 'replayed', 'success', 'workspace']);
    assert.equal(created.success, true);
    assert.equal(created.replayed, false);
    assert.deepEqual(
      Object.keys(created.operation).sort(),
      ['action', 'actor_user_id', 'client_id', 'committed_at', 'operation_id', 'result'],
    );
    assert.equal(created.operation.operation_id, opId);
    assert.equal(created.operation.actor_user_id, USER_A);
    assert.equal(created.operation.client_id, 'xeno-agent-interface');
    assert.equal(created.operation.action, 'workspace.create');
    assert.equal(created.workspace.name, 'Remote Ops Team');
    assert.equal(created.workspace.workspace_type, 'team');
    assert.equal(created.workspace.member_role, 'owner');
    assert.equal(created.workspace.member_count, 1);
    assert.equal(JSON.stringify(created.workspace), JSON.stringify(created.operation.result.workspace));
    assert.equal(workspaces.length, 1);
    assert.equal(wallets.has(created.workspace.id), true);

    // Idempotent replay with same operation_id + body
    const replayRes = await fetch(`${base}/api/workspaces`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `DPoP ${accessToken}`,
        dpop: signDpop('POST', '/api/workspaces'),
        'idempotency-key': opId,
      },
      body: JSON.stringify({ operation_id: opId, name: 'Remote Ops Team', workspace_type: 'team' }),
    });
    assert.equal(replayRes.status, 200);
    const replayed = await replayRes.json();
    assert.equal(replayed.replayed, true);
    assert.deepEqual(replayed.operation, created.operation);
    assert.deepEqual(replayed.workspace, created.workspace);
    assert.equal(workspaces.length, 1);

    // Conflicting body on same operation_id -> 409
    const conflictRes = await fetch(`${base}/api/workspaces`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `DPoP ${accessToken}`,
        dpop: signDpop('POST', '/api/workspaces'),
      },
      body: JSON.stringify({ operation_id: opId, name: 'Different Name', workspace_type: 'team' }),
    });
    assert.equal(conflictRes.status, 409);

    // GET /api/account-operations/:opId returns committed receipt
    const readPath = `/api/account-operations/${opId}`;
    const readRes = await fetch(`${base}${readPath}`, {
      headers: {
        authorization: `DPoP ${accessToken}`,
        dpop: signDpop('GET', readPath),
      },
    });
    assert.equal(readRes.status, 200);
    const readBody = await readRes.json();
    assert.deepEqual(readBody, { success: true, state: 'committed', operation: created.operation });

    // Unknown operation_id returns not-observed
    const unknownOpId = crypto.randomUUID();
    const unknownPath = `/api/account-operations/${unknownOpId}`;
    const unknownRes = await fetch(`${base}${unknownPath}`, {
      headers: {
        authorization: `DPoP ${accessToken}`,
        dpop: signDpop('GET', unknownPath),
      },
    });
    assert.equal(unknownRes.status, 200);
    assert.deepEqual(await unknownRes.json(), { success: true, state: 'not-observed', operation: null });

    // Legacy POST /api/workspaces without operation_id stays backwards-compatible
    authMode = 'session';
    const legacyRes = await fetch(`${base}/api/workspaces`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Legacy Org' }),
    });
    assert.equal(legacyRes.status, 200);
    const legacyBody = await legacyRes.json();
    assert.equal(legacyBody.success, true);
    assert.equal(legacyBody.workspace.name, 'Legacy Org');
    assert.equal(legacyBody.workspace.workspace_type, 'company');
    assert.equal(legacyBody.operation, undefined);
  });
});

test('UI-08 & DEFECT-UI03-2: GET /api/workspaces/:id/audit includes retentionDays (policy + 90d default) and POST /api/workspaces/:id/api-keys returns full step-up 401 contract', async () => {
  const { workspaceRoutes } = await import('../routes/workspaceRoutes.js');
  const { accessTokenHash, jwkThumbprint } = await import('../utils/dpop.js');

  const pair = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const jwk = pair.publicKey.export({ format: 'jwk' });
  const jkt = jwkThumbprint(jwk);
  const accessToken = 'test-dpop-key-token';
  const signDpop = (method, path) => jwt.sign(
    {
      jti: crypto.randomUUID(),
      htm: method,
      htu: `https://xenostudio.ai${path}`,
      iat: Math.floor(Date.now() / 1000),
      ath: accessTokenHash(accessToken),
    },
    pair.privateKey,
    { algorithm: 'ES256', header: { typ: 'dpop+jwt', jwk } },
  );

  let policyRetention = 180;
  let authTimeSec = Math.floor(Date.now() / 1000) - 600; // stale (> 300s) for step-up check

  const db = {
    async query(rawSql, params = []) {
      const sql = rawSql.replace(/\s+/g, ' ').trim();
      if (/INSERT INTO oauth_dpop_(?:replays|jtis)/i.test(sql)) return { rows: [{ jti: params[1] ?? params[0] }], rowCount: 1 };
      if (/DELETE FROM oauth_dpop_(?:replays|jtis)/i.test(sql)) return { rows: [], rowCount: 0 };
      if (/FROM relationship_tuples/i.test(sql)) {
        return { rows: [{ relation: 'owner' }] };
      }
      if (/FROM workspace_security_policies WHERE workspace_id = \$1/i.test(sql)) {
        if (policyRetention == null) return { rows: [] };
        return {
          rows: [{
            workspace_id: WS_1,
            require_2fa: false,
            session_timeout_minutes: null,
            ip_allowlist: [],
            audit_retention_days: policyRetention,
            updated_by: USER_A,
            updated_at: '2026-12-03T00:00:00.000Z',
          }],
        };
      }
      if (/FROM workspace_audit/i.test(sql)) {
        return {
          rows: [{
            id: 42,
            action: 'security_policy.update',
            target: WS_1,
            metadata: { auditRetentionDays: 180 },
            created_at: '2026-12-03T00:00:00.000Z',
            actor_user_id: USER_A,
            actor_name: 'Alice',
          }],
        };
      }
      return { rows: [] };
    },
  };

  let authMode = 'session';
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.db = db;
    req.user = { id: USER_A, email: 'alice@example.test', display_name: 'Alice' };
    req.auth = authMode === 'oidc'
      ? {
          kind: 'oidc',
          clientId: 'xeno-agent-interface',
          scope: 'openid team:read team:manage',
          dpopJkt: jkt,
          authTime: authTimeSec,
        }
      : { kind: 'session' };
    next();
  });
  app.use('/api/workspaces', workspaceRoutes);

  await withServer(app, async (base) => {
    // Audit returns configured retentionDays (180)
    const audit1 = await fetch(`${base}/api/workspaces/${WS_1}/audit`);
    assert.equal(audit1.status, 200);
    const body1 = await audit1.json();
    assert.equal(body1.success, true);
    assert.equal(body1.retentionDays, 180);
    assert.equal(body1.events.length, 1);

    // Audit falls back to 90 when no workspace_security_policies row exists
    policyRetention = null;
    const audit2 = await fetch(`${base}/api/workspaces/${WS_1}/audit`);
    assert.equal(audit2.status, 200);
    const body2 = await audit2.json();
    assert.equal(body2.success, true);
    assert.equal(body2.retentionDays, 90);

    // Step-up 401 contract on POST /api/workspaces/:id/api-keys when auth_time > 300s
    authMode = 'oidc';
    const keyPath = `/api/workspaces/${WS_1}/api-keys`;
    const keyRes = await fetch(`${base}${keyPath}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `DPoP ${accessToken}`,
        dpop: signDpop('POST', keyPath),
      },
      body: JSON.stringify({
        operation_id: crypto.randomUUID(),
        name: 'CI Key',
        scopes: ['workspace:read'],
        expires_at: new Date(Date.now() + 86400000).toISOString(),
      }),
    });
    assert.equal(keyRes.status, 401);
    assert.equal(keyRes.headers.get('www-authenticate'), 'DPoP error="insufficient_user_authentication", max_age="300"');
    const keyBody = await keyRes.json();
    assert.deepEqual(keyBody, {
      success: false,
      error: 'insufficient_user_authentication',
      code: 'insufficient_user_authentication',
      max_age: 300,
    });
  });
});
