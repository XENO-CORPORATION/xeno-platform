import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FIRST_PARTY_CLIENTS, migrateOidcClients, redirectsForClient } from '../src/server/database/migrate-oidc-clients.js';
import { scopesForClient } from '../src/server/config/oidcAuthorityPolicy.js';
import { validateAuthorizationRequest } from '../src/server/utils/oidcProvider.js';
import { productPage, PRODUCT_SCRIPTS } from './vite-workspace.mjs';

// XENO Compute on its own host, compute.xenosystem.ai (owner, 2026-12-04: "bring the interface live at
// compute.xenosystem.ai and use the same design we did for depot, motion, creator, shell, storage").
const CB = ['https://compute.xenosystem.ai/api/auth/host/callback'];
const client = FIRST_PARTY_CLIENTS.find((c) => c.id === 'xeno-compute-web');
const db = (row) => ({ query: async () => ({ rows: row ? [row] : [] }) });
const row = { client_id: 'xeno-compute-web', loopback: false, redirect_uris: client ? redirectsForClient(client) : [], allowed_scopes: scopesForClient('xeno-compute-web') };
const authorize = (redirectUri) => validateAuthorizationRequest(db(row), { clientId: 'xeno-compute-web', redirectUri, codeChallenge: 'challenge', codeChallengeMethod: 'S256' });
const conf = readFileSync(new URL('../nginx/default.conf', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const block = (() => { const b = conf.slice(conf.indexOf('server_name compute.xenosystem.ai;')); return b.slice(0, b.indexOf('\n}\n')); })();

test('compute web is a public web client with ONE exact-match redirect, identity only', () => {
  assert.ok(client, 'xeno-compute-web is not seeded');
  assert.equal(client.loopback, false);
  assert.equal(client.secret, undefined, 'a public client must not be seeded a secret');
  assert.deepEqual(redirectsForClient(client), CB);
  assert.deepEqual([...scopesForClient('xeno-compute-web')].sort(), ['email', 'openid', 'profile']);
});

test('the host sign-in maps compute.xenosystem.ai to it, and the other hosts are untouched', () => {
  const src = readFileSync(new URL('../src/server/routes/authRoutes.js', import.meta.url), 'utf8');
  const map = src.slice(src.indexOf('export const HOST_SIGNIN_CLIENTS'), src.indexOf('});', src.indexOf('export const HOST_SIGNIN_CLIENTS')));
  assert.match(map, /'compute\.xenosystem\.ai': 'xeno-compute-web'/);
  for (const [h, c] of [['tools', 'xeno-tools-web'], ['tasks', 'xeno-tasks-web'], ['chat', 'xeno-chat-web'], ['storage', 'xeno-storage-web'], ['depot', 'xeno-depot-web'], ['motion', 'xeno-motion-web']]) {
    assert.match(map, new RegExp(`'${h}\\.xenosystem\\.ai': '${c}'`));
  }
});

test('only its exact callback is accepted', async () => {
  await assert.doesNotReject(authorize(CB[0]));
  for (const bad of ['https://compute.xenosystem.ai/api/auth/host/callback/', 'https://evil.example/api/auth/host/callback',
    'https://compute.xenosystem.ai.evil.example/api/auth/host/callback', 'http://compute.xenosystem.ai/api/auth/host/callback',
    'https://storage.xenosystem.ai/api/auth/host/callback']) {
    await assert.rejects(authorize(bad), undefined, `accepted ${bad}`);
  }
});

test('the seed writes the row with its redirect', async () => {
  const calls = [];
  await migrateOidcClients({ query: async (sql, params) => { calls.push({ sql, params }); return { rows: [] }; } });
  const r = calls.find((q) => q.params?.[0] === 'xeno-compute-web');
  assert.ok(r, 'the seed did not write xeno-compute-web');
  assert.ok(JSON.stringify(r.params).includes(CB[0]));
});

test('nginx: the Compute page on its host, gated; /api/ is ^~; X-Robots-Tag noindex', () => {
  assert.match(block, /add_header X-Robots-Tag "noindex, nofollow, noarchive" always;/);
  assert.match(block, /location \^~ \/api\/ \{[\s\S]*?proxy_pass http:\/\/\$backend_upstream;/);
  for (const m of block.matchAll(/\n    location (\/[a-z]+\/?) \{/g)) assert.fail(`plain prefix ${m[1]} loses to the page regex: make it ^~`);
  assert.match(block, /location ~ "\^\/\[\^\.\]\*\$" \{\s*auth_request \/__site_gate;\s*error_page 401 = \/coming-soon\.html;\s*try_files \/workspace\/compute\.html =404;/);
  assert.match(block, /location \^~ \/workspace\/ \{[\s\S]*?auth_request \/__site_gate;/);
  assert.match(block, /location = \/login \{ return 302 \/api\/auth\/host\/start\?return=\$arg_returnUrl; \}/);
  assert.match(block, /location = \/health/);
  const gate = readFileSync(new URL('../public/coming-soon.html', import.meta.url), 'utf8');
  assert.match(gate, /\^\(chat\|tasks\|storage\|depot\|compute\|tools\|motion\|creator\)\\\.\(xenosystem\\\.ai\|localhost\)\$/, 'the gate page asks xenosystem.ai silently on this host too');
});

test('the Compute page is the workspace page with only Compute\'s scripts and compute.css', () => {
  const html = readFileSync(new URL('../prototypes/xeno-workspace/index.html', import.meta.url), 'utf8');
  const out = productPage(html, 'compute');
  assert.equal(out.kept, PRODUCT_SCRIPTS.compute.length);
  assert.ok(out.dropped > 0);
  assert.match(out.html, /<html lang="en" data-product="compute">/);
  assert.match(out.html, /href="compute\.css"/);
  assert.ok(PRODUCT_SCRIPTS.compute.includes('platform-compute.js'));
  assert.ok(!PRODUCT_SCRIPTS.compute.includes('platform-chat.js') && !PRODUCT_SCRIPTS.compute.includes('platform-storage.js'));
  // non-compute product hosts drop compute.css
  const st = productPage(html, 'storage');
  assert.doesNotMatch(st.html, /href="compute\.css"/);
});
