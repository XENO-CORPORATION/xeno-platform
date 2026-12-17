/**
 * anima-v4-local-relay.test.mjs — Contract tests for RELAY_SURFACES.anima_local HTTP mount & OIDC authority.
 * Run: node src/server/tests/anima-v4-local-relay.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RELAY_SURFACES } from '../utils/browserRelayProtocol.js';
import { OIDC_SCOPES, CLIENT_AUTHORITY, assertAuthorityPolicy } from '../config/oidcAuthorityPolicy.js';
import { scopeWords } from '../services/authorizedApps.js';
import { animaLocalRelayRoutes, accountAnimaLocalRouter } from '../routes/browserRelayRoutes.js';

test('RELAY_SURFACES.anima_local matches OIDC authority and authorizedApps copy', () => {
  assert.equal(RELAY_SURFACES.anima_local.surface, 'anima_local');
  assert.equal(RELAY_SURFACES.anima_local.path, '/api/v2/anima/local/connect');
  assert.equal(RELAY_SURFACES.anima_local.scope, 'anima_local:connect');

  assert.ok(OIDC_SCOPES.includes('anima_local:connect'), 'OIDC_SCOPES includes anima_local:connect');
  assert.doesNotThrow(assertAuthorityPolicy);

  for (const id of ['xeno-agent-interface', 'xeno-hub', 'xeno-anima', 'xeno-agent-cli']) {
    assert.ok(CLIENT_AUTHORITY[id].includes('anima_local:connect'), `${id} holds anima_local:connect`);
  }
  assert.ok(!CLIENT_AUTHORITY['xeno-remote-web'].includes('anima_local:connect'), 'web remote client must not hold anima_local:connect');
  assert.ok(scopeWords(['anima_local:connect']).length === 1, 'authorizedApps describes anima_local:connect');
});

test('animaLocalRelayRoutes and accountAnimaLocalRouter are exported and mounted in index.js', () => {
  assert.equal(typeof animaLocalRelayRoutes, 'function');
  assert.equal(typeof accountAnimaLocalRouter, 'function');
  const idx = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
  assert.ok(idx.includes("app.use('/api/v2/anima/local', databaseMiddleware, authMiddleware, animaLocalRelayRoutes)"), 'index.js mounts /api/v2/anima/local');
  assert.ok(idx.includes("app.use('/api/account/anima-hosts', databaseMiddleware, authMiddleware, accountAnimaLocalRouter)"), 'index.js mounts /api/account/anima-hosts');
});
