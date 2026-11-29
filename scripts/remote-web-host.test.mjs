/** remote.xenosystem.ai: the host that holds a linked device's keys (xeno-agent-interface decision 0006). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { pathScopedOriginAllowed } from '../src/server/config/hosts.js';
import { scopesForClient } from '../src/server/config/oidcAuthorityPolicy.js';

const nginx = readFileSync(new URL('../nginx/default.conf', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const start = nginx.indexOf('server_name remote.xenosystem.ai;');
const block = nginx.slice(start, nginx.indexOf('# storage.xenosystem.ai:', start));

test('the host exists and sits outside the site gate, because a phone has no gate pass', () => {
  assert.ok(start > 0);
  assert.doesNotMatch(block, /auth_request/);
});

test('🔴 every location that sets its own headers still carries the policy, because nginx drops inherited ones', () => {
  const page = block.slice(block.indexOf('location / {'));
  assert.match(page, /Content-Security-Policy/);
  assert.match(block.slice(0, block.indexOf('location = /health')), /Content-Security-Policy/);
  for (const section of [page, block.slice(block.indexOf('location ^~ /assets/'), block.indexOf('location / {'))]) assert.match(section, /X-Robots-Tag/);
});

test('🔴 only our own scripts run, and the page can reach only the issuer', () => {
  for (const policy of block.match(/Content-Security-Policy "[^"]+"/g)) {
    assert.match(policy, /default-src 'none'/);
    assert.match(policy, /script-src 'self';/);
    assert.match(policy, /connect-src https:\/\/xenosystem\.ai wss:\/\/xenosystem\.ai;/);
    // the workspace shows the page in a frame (decision 0006, 2026-11-14): its two hosts and nothing else, never a wildcard
    assert.match(policy, /frame-ancestors https:\/\/xenosystem\.ai https:\/\/www\.xenosystem\.ai"$/);
  }
});

test('the page takes no address on the main site, where it would share an origin', () => {
  assert.match(nginx, /location \^~ \/remote-web\/ \{ return 404; \}/);
});

test('🔴 its origin reaches sign-in and the relay, and no other route', () => {
  const origin = 'https://remote.xenosystem.ai';
  assert.equal(pathScopedOriginAllowed(origin, '/api/oauth2/token'), true);
  assert.equal(pathScopedOriginAllowed(origin, '/api/v2/remote/installations'), true);
  for (const path of ['/api/auth/me', '/api/ai/chat', '/api/v2/browser/installations', '/api/library']) assert.equal(pathScopedOriginAllowed(origin, path), false, path);
});

test('🔴 its sign-in can do nothing but reach the relay', () => {
  const scopes = scopesForClient('xeno-remote-web');
  assert.ok(scopes.includes('remote:connect'));
  assert.deepEqual(scopes.filter((scope) => /inference|ledger|storage|projects|workforce/.test(scope)), []);
});

test('🔴 platform-agent-remote strictly allowlists left-panel platform screens and rejects unknown keys', () => {
  const src = readFileSync(new URL('../prototypes/xeno-workspace/platform-agent-remote.js', import.meta.url), 'utf8');
  const match = src.match(/const PLATFORM_SCREENS\s*=\s*Object\.freeze\(\{[\s\S]*?\}\);/);
  assert.ok(match, 'PLATFORM_SCREENS allowlist must exist');
  const expected = {
    agents: { global: 'workspace', item: 'Agents' },
    teams: { global: 'workspace', item: 'Teams' },
    projects: { global: 'projects', item: null },
    tasks: { global: 'tasks', item: null },
    library: { global: 'library', item: null },
    scheduled: { global: 'workspace', item: 'Automations' },
  };
  for (const [key, target] of Object.entries(expected)) {
    const itemRe = target.item === null ? 'null' : `'${target.item}'`;
    assert.match(match[0], new RegExp(`${key}:\\s*Object\\.freeze\\(\\{\\s*global:\\s*'${target.global}',\\s*item:\\s*${itemRe}\\s*\\}\\)`), `${key} must map to ${JSON.stringify(target)}`);
  }
  const declaredKeys = [...match[0].matchAll(/^\s*([a-z]+)\s*:/gm)].map((m) => m[1]);
  assert.deepEqual(declaredKeys.sort(), Object.keys(expected).sort(), 'no extra unexpected screen keys');
  assert.match(src, /Object\.hasOwn\(PLATFORM_SCREENS,\s*d\.screen\)/, 'must use Object.hasOwn to reject prototype keys');
  assert.match(src, /if\s*\(target\s*&&\s*onAgent\(\)\)\s*X\(\)\.go\('global',\s*target\)/, 'handler must dispatch X().go("global", target)');
});
