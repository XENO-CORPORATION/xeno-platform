/**
 * Unit tests for the XENO ACP Platform Bridge Compliance Shield & OIDC Scope Policy.
 * Contract: XENO ACP PLATFORM BRIDGE - SPEC.md (LOCKED 2026-12-14).
 *
 * Run: node --test src/server/tests/acp-compliance-shield.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AcpComplianceError,
  assertAllowedExecutionMode,
  assertPersonalOwner,
  assertNoCredentialCustody,
  validateAcpProviders,
  disclosuresForProvider,
  isPersonalAcpAgent,
  assertAgentTransferable,
} from '../utils/acpComplianceShield.js';
import { parseAcpEvent, parseAcpDone, RELAY_SURFACES } from '../utils/browserRelayProtocol.js';
import { CLIENT_AUTHORITY, OIDC_SCOPES, assertAuthorityPolicy } from '../config/oidcAuthorityPolicy.js';

test('OIDC policy: acp:connect is in OIDC_SCOPES and granted ONLY to local bridge clients (never web)', () => {
  assert.equal(assertAuthorityPolicy(), true);
  assert.ok(OIDC_SCOPES.includes('acp:connect'), 'acp:connect must be registered in OIDC_SCOPES');
  const holders = Object.entries(CLIENT_AUTHORITY)
    .filter(([, scopes]) => scopes.includes('acp:connect'))
    .map(([id]) => id)
    .sort();
  assert.deepEqual(holders, ['xeno-agent-cli', 'xeno-agent-interface', 'xeno-hub', 'xeno-spawn']);
  assert.equal(CLIENT_AUTHORITY['xeno-web'].includes('acp:connect'), false, 'xeno-web must never hold acp:connect');
  assert.equal(CLIENT_AUTHORITY['xeno-extension'].includes('acp:connect'), false, 'browser extension must not hold acp:connect');
  assert.equal(RELAY_SURFACES.acp.scope, 'acp:connect');
  assert.equal(RELAY_SURFACES.acp.path, '/api/v2/acp/connect');
});

test('Compliance shield: blocks raw_proxy and unknown execution modes fail-closed', () => {
  assert.equal(assertAllowedExecutionMode('direct_ui'), 'direct_ui');
  assert.equal(assertAllowedExecutionMode('subagent_tool'), 'subagent_tool');
  for (const bad of ['raw_proxy', 'openai_proxy', 'inference_backend', '', null, undefined]) {
    assert.throws(
      () => assertAllowedExecutionMode(bad),
      (err) => err instanceof AcpComplianceError && err.code === 'tos_guard_violation' && err.status === 403,
    );
  }
});

test('Compliance shield: strict 1:1 personal ownership refuses cross-user dispatch', () => {
  assert.doesNotThrow(() => assertPersonalOwner('user-a', 'user-a'));
  assert.throws(
    () => assertPersonalOwner('user-a', 'user-b'),
    (err) => err instanceof AcpComplianceError && err.code === 'personal_subscription_non_transferable' && err.status === 403,
  );
  assert.throws(() => assertPersonalOwner('user-a', null), AcpComplianceError);
});

test('Compliance shield: blocks vendor OAuth tokens, cookies, API keys, and endpoints on hello/metadata', () => {
  const clean = validateAcpProviders([
    {
      providerId: 'agy-local',
      displayName: 'Google Antigravity',
      complianceMode: 'official_headless',
      models: [{ id: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6' }],
    },
    {
      providerId: 'claude-acp',
      displayName: 'Claude Code',
      complianceMode: 'native_acp',
      models: ['claude-opus-4-6'],
    },
  ]);
  assert.equal(clean.length, 2);
  assert.deepEqual(
    clean[0].disclosures.sort(),
    ['anthropic_commercial_d3', 'google_antigravity_consumer_telemetry', 'personal_subscription_1to1'],
  );
  assert.deepEqual(
    clean[1].disclosures.sort(),
    ['anthropic_commercial_d3', 'personal_subscription_1to1'],
  );

  // Reject credential keys
  for (const badField of ['accessToken', 'oauth_token', 'apiKey', 'cookie', 'authorization', 'CLOUD_CODE_ENDPOINT']) {
    assert.throws(
      () => validateAcpProviders([{ providerId: 'agy-local', complianceMode: 'official_headless', [badField]: 'x' }]),
      (err) => err instanceof AcpComplianceError && err.code === 'credential_custody_forbidden',
      `must reject forbidden key ${badField}`,
    );
  }

  // Reject token-shaped strings inside provider metadata
  assert.throws(
    () => validateAcpProviders([{ providerId: 'agy-local', displayName: 'Bearer eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.xxx', complianceMode: 'official_headless' }]),
    (err) => err instanceof AcpComplianceError && err.code === 'credential_custody_forbidden',
  );
  assert.throws(
    () => assertNoCredentialCustody({ note: 'sk-ant-api03-abcdefghijklmnopqrstuv' }, { checkStringValues: true }),
    (err) => err instanceof AcpComplianceError && err.code === 'credential_custody_forbidden',
  );

  // Reject forbidden complianceMode (raw_proxy)
  assert.throws(
    () => validateAcpProviders([{ providerId: 'agy-local', complianceMode: 'raw_proxy' }]),
    (err) => err instanceof AcpComplianceError && err.code === 'tos_guard_violation',
  );
});

test('Compliance shield: refuses lending/sharing personal_acp agents', () => {
  assert.equal(isPersonalAcpAgent({ runtime: { kind: 'managed' } }), false);
  assert.equal(isPersonalAcpAgent({ runtime: { kind: 'personal_acp' } }), true);
  assert.equal(isPersonalAcpAgent({ executionPath: 'personal_acp' }), true);
  assert.doesNotThrow(() => assertAgentTransferable({ runtime: { kind: 'byok' } }));
  assert.throws(
    () => assertAgentTransferable({ runtime: { kind: 'personal_acp' } }),
    (err) => err instanceof AcpComplianceError && err.code === 'personal_subscription_non_transferable' && err.status === 403,
  );
});

test('Wire parsers validate acp_event and acp_done shapes strictly', () => {
  const ev = parseAcpEvent({ type: 'acp_event', turnId: 't1', seq: 0, eventType: 'delta', payload: { text: 'hello' } });
  assert.equal(ev.eventType, 'delta');
  assert.throws(() => parseAcpEvent({ type: 'acp_event', turnId: 't1', seq: -1, eventType: 'delta' }));
  assert.throws(() => parseAcpEvent({ type: 'acp_event', turnId: 't1', seq: 0, eventType: 'raw_completion' }));

  const doneOk = parseAcpDone({ type: 'acp_done', turnId: 't1', ok: true, stopReason: 'end_turn', finalText: 'done' });
  assert.equal(doneOk.ok, true);
  const doneErr = parseAcpDone({ type: 'acp_done', turnId: 't1', ok: false, error: { code: 'cancelled', message: 'stopped' } });
  assert.equal(doneErr.ok, false);
  assert.equal(doneErr.error.code, 'cancelled');
  assert.deepEqual(disclosuresForProvider('gemini'), ['personal_subscription_1to1']);
});
