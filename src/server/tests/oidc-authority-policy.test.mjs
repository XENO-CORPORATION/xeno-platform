import assert from 'node:assert/strict';
import test from 'node:test';
import { assertAuthorityPolicy, CLIENT_AUTHORITY, OIDC_SCOPES } from '../config/oidcAuthorityPolicy.js';
import { discovery } from '../utils/oidcProvider.js';
import { FIRST_PARTY_CLIENTS } from '../database/migrate-oidc-clients.js';

test('first-party authority matrix is closed over the advertised scope registry', () => {
  assert.equal(assertAuthorityPolicy(), true);
  const advertised = new Set(OIDC_SCOPES);
  for (const scopes of Object.values(CLIENT_AUTHORITY)) {
    for (const scope of scopes) assert.equal(advertised.has(scope), true);
  }
});

test('drawing and media apps cannot receive billing, payout, team-admin, or global-logout authority', () => {
  for (const clientId of [
    'xeno-pixel', 'xeno-motion', 'xeno-sound', 'xeno-canvas', 'xeno-browser',
    'xeno-docs', 'xeno-sheets', 'xeno-slides', 'xeno-notes', 'xeno-architect',
    'xeno-form', 'xeno-engine', 'xeno-workflow',
  ]) {
    const scopes = new Set(CLIENT_AUTHORITY[clientId]);
    for (const forbidden of ['billing:manage', 'marketplace:payout', 'team:manage', 'account:logout']) {
      assert.equal(scopes.has(forbidden), false, `${clientId} unexpectedly has ${forbidden}`);
    }
  }
});

test('every released interactive surface in the retained inventory has a checked-in authority ceiling', () => {
  const released = [
    'xeno-hub', 'xeno-pixel', 'xeno-motion', 'xeno-sound', 'xeno-canvas',
    'xeno-browser', 'xeno-docs', 'xeno-sheets', 'xeno-slides', 'xeno-notes',
    'xeno-architect', 'xeno-form', 'xeno-engine', 'xeno-workflow', 'xeno-comms',
    'xeno-shell', 'xeno-agent-cli', 'xeno-anima', 'xeno-web', 'xeno-post',
  ];
  for (const clientId of released) assert.ok(CLIENT_AUTHORITY[clientId], `missing authority for ${clientId}`);
  const seeded = new Set(FIRST_PARTY_CLIENTS.map((client) => client.id));
  for (const clientId of released) assert.ok(seeded.has(clientId), `missing registration migration for ${clientId}`);
});

test('XENO Post is registered against its reachable API callback', () => {
  const client = FIRST_PARTY_CLIENTS.find(({ id }) => id === 'xeno-post');
  assert.deepEqual(client, {
    id: 'xeno-post',
    name: 'XENO Post',
    loopback: false,
    /* BOTH hosts, and the order matches the seed. xeno-post is mid-rebrand and
     * reachable on either origin; the seed's upsert REPLACES this array, so a
     * host missing here is a host that stops being able to sign in. Updated
     * 2026-09-12 — d64ad3d added the xenosystem host to the seed and left this
     * assertion on the old single-host list, which put `npm test` red on main.
     * deepEqual is kept deliberately: this is an authority policy, and "some of
     * the right redirects" is not a property worth asserting. */
    redirects: [
      'https://post.xenosystem.ai/api/v1/platform/xeno/callback',
      'https://post.xenostudio.ai/api/v1/platform/xeno/callback',
      'https://post.xenosystem.ai/api/site-gate/callback',
    ],
  });
});

test('only the web payout surface can request marketplace payout authority', () => {
  const holders = Object.entries(CLIENT_AUTHORITY)
    .filter(([, scopes]) => scopes.includes('marketplace:payout'))
    .map(([clientId]) => clientId);
  assert.deepEqual(holders, ['xeno-web']);
});

test('discovery advertises the fresh-auth ACR and security-critical token claims', () => {
  const metadata = discovery();
  assert.deepEqual(metadata.acr_values_supported, ['urn:xeno:acr:fresh']);
  for (const claim of ['auth_time', 'sid', 'cnf', 'act', 'auth_epoch']) {
    assert.equal(metadata.claims_supported.includes(claim), true, `missing discovery claim ${claim}`);
  }
});
