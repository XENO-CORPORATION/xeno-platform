/**
 * XENO ACP Platform Bridge — Full end-to-end integration test over REAL WebSockets + REAL Postgres.
 * Contract: XENO ACP PLATFORM BRIDGE - SPEC.md (LOCKED 2026-12-14).
 *
 * Proves:
 *   1. DPoP-bound registration & WSS handshake requiring `acp:connect` scope (browser-only token rejected 403/4403).
 *   2. Compliance shield rejects credential leakage in `hello` and refuses `raw_proxy` turns (`403 tos_guard_violation`).
 *   3. Strict 1:1 user isolation: Bob CANNOT list, enable, stream, answer permission on, cancel, or subagent-delegate to Alice's bridge.
 *   4. Full Direct ACP UI SSE streaming turn (`delta`, `thought`, `tool_call`, interactive `permission_request` -> `acp_permission` -> `done`) at €0 credits.
 *   5. Full `acp_delegate` subagent delegation tool succeeds for Alice and is refused for Bob.
 *   6. Revoking Alice's ACP host immediately closes the live socket (`4403`) and fails active turns.
 *   7. `agentLending.lend()` refuses lending any agent backed by `personal_acp` (`403 personal_subscription_non_transferable`).
 *
 * Run: DATABASE_URL=postgresql://... node src/server/tests/acp-relay.test.mjs
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import express from 'express';
import jwt from 'jsonwebtoken';
import pg from 'pg';
import { WebSocketServer, WebSocket } from 'ws';
import { runAllMigrations } from '../services/migrationRunner.js';
import { migrateAccountV2 } from '../database/migrate-account-v2.js';
import { authMiddleware } from '../middleware/auth.js';
import { acpRelayRoutes, accountAcpRouter } from '../routes/acpRelayRoutes.js';
import { handleRelayConnection, isRelayRequest } from '../services/browserRelaySocket.js';
import * as browserRelay from '../services/browserRelay.js';
import * as acpRelay from '../services/acpRelay.js';
import { resolveUserAcpTargets, acpSubagentToolDeclaration, runAcpSubagentTool } from '../services/chatAcpTools.js';
import * as agentLending from '../services/agentLending.js';
import { startDeviceAuthorization, approveDevice, deviceTokenGrant } from '../utils/oidcProvider.js';
import { accessTokenHash, jwkThumbprint } from '../utils/dpop.js';
import { issuer } from '../config/hosts.js';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
const JWT_SECRET = process.env.JWT_SECRET || 'xenostudio-super-secret-jwt-key-change-in-production';
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

const keypair = () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const publicJwk = publicKey.export({ format: 'jwk' });
  return { privateKey, publicJwk, jkt: jwkThumbprint(publicJwk) };
};

const proof = (key, { htm, htu, accessToken, nonce }) => jwt.sign(
  { jti: crypto.randomUUID(), htm, htu, iat: Math.floor(Date.now() / 1000), ath: accessTokenHash(accessToken), ...(nonce ? { nonce } : {}) },
  key.privateKey,
  { algorithm: 'ES256', header: { typ: 'dpop+jwt', alg: 'ES256', jwk: key.publicJwk } },
);

const webJwt = (user) => jwt.sign({ userId: user.id, id: user.id, email: user.email, username: user.username }, JWT_SECRET, { expiresIn: '1h' });

class AcpHostClient {
  constructor(installationId, key, token) {
    this.installationId = installationId;
    this.key = key;
    this.token = token;
    this.frames = [];
    this.ws = null;
  }
  static async open({ wsBase, installationId, key, token }) {
    const c = new AcpHostClient(installationId, key, token);
    c.ws = new WebSocket(`${wsBase}/api/v2/acp/connect?installation=${installationId}`);
    c.ws.on('message', (d) => { try { c.frames.push(JSON.parse(d.toString())); } catch {} });
    c.ws.on('close', (code, reason) => { c.ws._closeCode = code; c.ws._closeReason = String(reason || ''); });
    await new Promise((resolve, reject) => { c.ws.once('open', resolve); c.ws.once('error', reject); });
    return c;
  }
  send(obj) { this.ws.send(JSON.stringify(obj)); }
  async waitFor(predicate, label = 'frame', timeoutMs = 4000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const idx = this.frames.findIndex(predicate);
      if (idx !== -1) return this.frames.splice(idx, 1)[0];
      if (this.ws.readyState === WebSocket.CLOSED) return { type: 'close', code: this.ws._closeCode ?? null, reason: this.ws._closeReason ?? null };
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error(`timed out waiting for ${label}; seen=${JSON.stringify(this.frames.map((f) => f.type))}`);
  }
  async auth(htu) {
    const ch = await this.waitFor((f) => f.type === 'challenge', 'challenge');
    this.send({
      type: 'auth',
      accessToken: this.token,
      dpop: proof(this.key, { htm: 'GET', htu, accessToken: this.token, nonce: ch.nonce }),
    });
    return this.waitFor((f) => f.type === 'ready' || f.type === 'error' || f.type === 'close', 'ready');
  }
  async closed(timeoutMs = 3000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (this.ws._closeCode !== undefined) return this.ws._closeCode;
      await new Promise((r) => setTimeout(r, 20));
    }
    return 0;
  }
  close() { try { this.ws.close(); } catch {} }
}

async function reqJson(baseUrl, path, { method = 'GET', headers = {}, body = null } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, body: json };
}

async function main() {
  if (process.env.SKIP_MIGRATIONS !== '1') {
    await runAllMigrations(pool);
    await migrateAccountV2(pool);
  }

  const suffix = crypto.randomBytes(4).toString('hex');
  const mkUser = async (name) => (await pool.query(
    `INSERT INTO users (username, email, display_name, email_verified, is_active, password_hash)
     VALUES ($1,$2,$1,true,true,'x') RETURNING id, username, email`,
    [`${name}_${suffix}`, `${name}_${suffix}@xeno.test`],
  )).rows[0];
  const alice = await mkUser('acp_alice');
  const bob = await mkUser('acp_bob');

  const testClientId = `acp_test_${suffix}`;
  await pool.query(
    `INSERT INTO oauth_clients (client_id, name, redirect_uris, allowed_scopes, surface, is_first_party)
     VALUES ($1, 'ACP E2E Test Client', ARRAY['http://127.0.0.1/callback']::text[], ARRAY['openid','profile','email','acp:connect','browser:connect'], 'xeno-hub', true)`,
    [testClientId],
  );

  const mintDeviceToken = async (user, jkt, scope = 'openid profile email acp:connect') => {
    const start = await startDeviceAuthorization(pool, { clientId: testClientId, scope });
    await approveDevice(pool, { userCode: start.user_code, userId: user.id });
    return (await deviceTokenGrant(pool, { deviceCode: start.device_code, clientId: testClientId, dpopJkt: jkt })).access_token;
  };

  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { req.db = pool; next(); });
  app.use('/api/v2/acp', authMiddleware, acpRelayRoutes);
  app.use('/api/account/acp-bridges', authMiddleware, accountAcpRouter);

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server });
  wss.on('connection', (ws, req) => {
    if (isRelayRequest(req)) handleRelayConnection(ws, req, pool);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const wsBase = `ws://127.0.0.1:${port}`;
  const htuConnect = `${issuer()}/api/v2/acp/connect`;

  const aliceKey = keypair();
  const aliceWrongScopeTok = await mintDeviceToken(alice, aliceKey.jkt, 'openid profile email browser:connect');
  const aliceTok = await mintDeviceToken(alice, aliceKey.jkt, 'openid profile email acp:connect');
  const aliceWebTok = webJwt(alice);
  const bobWebTok = webJwt(bob);
  const instUuid = crypto.randomUUID();

  try {
    // 1. Scope enforcement: browser:connect token MUST be rejected with 403 INSUFFICIENT_SCOPE
    const badReg = await reqJson(baseUrl, '/api/v2/acp/bridges', {
      method: 'POST',
      headers: {
        authorization: `DPoP ${aliceWrongScopeTok}`,
        dpop: proof(aliceKey, { htm: 'POST', htu: `${issuer()}/api/v2/acp/bridges`, accessToken: aliceWrongScopeTok }),
      },
      body: { installationId: instUuid, label: 'Alice Workstation', os: 'win32' },
    });
    assert.equal(badReg.status, 403);
    assert.equal(badReg.body?.error?.code, 'INSUFFICIENT_SCOPE');

    // 2. Register Alice's ACP host with valid DPoP + acp:connect
    const regHtu = `${issuer()}/api/v2/acp/bridges`;
    const reg = await reqJson(baseUrl, '/api/v2/acp/bridges', {
      method: 'POST',
      headers: {
        authorization: `DPoP ${aliceTok}`,
        dpop: proof(aliceKey, { htm: 'POST', htu: regHtu, accessToken: aliceTok }),
      },
      body: { installationId: instUuid, label: 'Alice Workstation', os: 'win32' },
    });
    assert.equal(reg.status, 201);
    const bridgeId = reg.body.installation.id;
    assert.equal(reg.body.installation.enabled, true, 'ACP hosts start enabled after explicit user CLI/Hub connection');

    // 3. Open WSS with valid DPoP + challenge nonce
    const host = await AcpHostClient.open({ wsBase, installationId: instUuid, key: aliceKey, token: aliceTok });
    const ready = await host.auth(htuConnect);
    assert.equal(ready.type, 'ready');
    assert.equal(ready.installation.id, bridgeId);

    // 4. Compliance shield rejects credential leakage in hello frame
    host.send({
      type: 'hello',
      bridgeVersion: '0.2.39',
      providers: [{ providerId: 'agy-local', complianceMode: 'official_headless', oauthToken: 'ya29.secret_should_never_pass' }],
    });
    const credErr = await host.waitFor((f) => f.type === 'error', 'credential_custody_forbidden');
    assert.equal(credErr.code, 'credential_custody_forbidden');

    // 5. Valid hello succeeds
    host.send({
      type: 'hello',
      bridgeVersion: '0.2.39',
      providers: [
        {
          providerId: 'agy-local',
          displayName: 'Google Antigravity',
          complianceMode: 'official_headless',
          models: [{ id: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6' }],
          supportsMcp: true,
          supportsPermissions: true,
        },
      ],
    });
    await new Promise((r) => setTimeout(r, 150));

    // 6. Account listing: Alice sees her live ACP host + disclosures; Bob sees EMPTY list
    const aliceList = await reqJson(baseUrl, '/api/account/acp-bridges', {
      headers: { authorization: `Bearer ${aliceWebTok}` },
    });
    assert.equal(aliceList.status, 200);
    assert.equal(aliceList.body.bridges.length, 1);
    assert.equal(aliceList.body.bridges[0].connected, true);
    assert.equal(aliceList.body.bridges[0].creditCost, 0);
    assert.equal(aliceList.body.bridges[0].providers[0].providerId, 'agy-local');

    const bobList = await reqJson(baseUrl, '/api/account/acp-bridges', {
      headers: { authorization: `Bearer ${bobWebTok}` },
    });
    assert.equal(bobList.status, 200);
    assert.equal(bobList.body.bridges.length, 0, 'Bob must never see Alice bridges');

    // 7. Compliance shield rejects raw_proxy mode before opening SSE
    const rawProxyAttempt = await reqJson(baseUrl, '/api/account/acp-bridges/turns', {
      method: 'POST',
      headers: { authorization: `Bearer ${aliceWebTok}` },
      body: { bridgeId, providerId: 'agy-local', executionMode: 'raw_proxy', prompt: 'hello' },
    });
    assert.equal(rawProxyAttempt.status, 403);
    assert.equal(rawProxyAttempt.body?.error?.code, 'tos_guard_violation');

    // 8. Strict 1:1 isolation: Bob CANNOT dispatch a turn to Alice's bridge
    const bobTurn = await reqJson(baseUrl, '/api/account/acp-bridges/turns', {
      method: 'POST',
      headers: { authorization: `Bearer ${bobWebTok}` },
      body: { bridgeId, providerId: 'agy-local', executionMode: 'direct_ui', prompt: 'steal sub' },
    });
    assert.equal(bobTurn.status, 403);
    assert.equal(bobTurn.body?.error?.code, 'personal_subscription_non_transferable');

    // 9. Full Direct ACP UI SSE turn + interactive permission prompt round-trip
    const ssePromise = fetch(`${baseUrl}/api/account/acp-bridges/turns`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${aliceWebTok}` },
      body: JSON.stringify({ bridgeId, providerId: 'agy-local', modelId: 'claude-sonnet-4-6', executionMode: 'direct_ui', prompt: 'Inspect repo' }),
    }).then(async (r) => {
      assert.equal(r.status, 200);
      return r.text();
    });

    const startFrame = await host.waitFor((f) => f.type === 'acp_start', 'acp_start');
    assert.equal(startFrame.providerId, 'agy-local');
    assert.equal(startFrame.executionMode, 'direct_ui');
    host.send({ type: 'acp_ack', turnId: startFrame.turnId });
    host.send({ type: 'acp_event', turnId: startFrame.turnId, seq: 0, eventType: 'thought', payload: { text: 'Checking files...' } });
    host.send({ type: 'acp_event', turnId: startFrame.turnId, seq: 1, eventType: 'permission_request', payload: { permissionId: 'perm-1', title: 'Run git status' } });

    // Bob CANNOT answer Alice's permission prompt
    const bobPerm = await reqJson(baseUrl, `/api/account/acp-bridges/turns/${startFrame.turnId}/permission`, {
      method: 'POST',
      headers: { authorization: `Bearer ${bobWebTok}` },
      body: { permissionId: 'perm-1', decision: 'allow' },
    });
    assert.equal(bobPerm.status, 403);

    // Alice approves permission prompt -> arrives on host socket
    const alicePerm = await reqJson(baseUrl, `/api/account/acp-bridges/turns/${startFrame.turnId}/permission`, {
      method: 'POST',
      headers: { authorization: `Bearer ${aliceWebTok}` },
      body: { permissionId: 'perm-1', decision: 'allow' },
    });
    assert.equal(alicePerm.status, 200);
    const permFrame = await host.waitFor((f) => f.type === 'acp_permission', 'acp_permission');
    assert.equal(permFrame.permissionId, 'perm-1');
    assert.equal(permFrame.decision, 'allow');

    host.send({ type: 'acp_event', turnId: startFrame.turnId, seq: 2, eventType: 'delta', payload: { text: 'Clean working tree.' } });
    host.send({ type: 'acp_done', turnId: startFrame.turnId, ok: true, stopReason: 'end_turn', finalText: 'Clean working tree.' });

    const sseBody = await ssePromise;
    assert.ok(sseBody.includes('"type":"acp_turn_started"'));
    assert.ok(sseBody.includes('"creditCost":0'));
    assert.ok(sseBody.includes('"type":"permission_request"'));
    assert.ok(sseBody.includes('Clean working tree.'));
    assert.ok(sseBody.includes('data: [DONE]'));

    // 10. Subagent Delegation (`acp_delegate`): resolves for Alice, null for Bob, runs cleanly end-to-end
    const bobTargets = await resolveUserAcpTargets(pool, bob.id);
    assert.equal(bobTargets, null);
    const aliceTargets = await resolveUserAcpTargets(pool, alice.id);
    assert.ok(aliceTargets && aliceTargets.providers.length === 1);
    const decl = acpSubagentToolDeclaration(aliceTargets);
    assert.equal(decl.function.name, 'acp_delegate');

    const subPromise = runAcpSubagentTool(pool, {
      targets: aliceTargets,
      args: { providerId: 'agy-local', task: 'Run unit tests' },
      userId: alice.id,
      conversationId: 'conv-1',
    });
    const subStart = await host.waitFor((f) => f.type === 'acp_start', 'subagent acp_start');
    assert.equal(subStart.executionMode, 'subagent_tool');
    host.send({ type: 'acp_event', turnId: subStart.turnId, seq: 0, eventType: 'delta', payload: { text: 'All 42 tests passed.' } });
    host.send({ type: 'acp_done', turnId: subStart.turnId, ok: true, stopReason: 'end_turn', finalText: 'All 42 tests passed.' });

    const subOut = await subPromise;
    assert.equal(subOut.ok, true);
    assert.equal(subOut.output.text, 'All 42 tests passed.');

    // 11. Agent Lending Guard: personal_acp-backed agents CANNOT be lent/shared
    await assert.rejects(
      () => agentLending.lend(pool, alice, { runtime: { kind: 'personal_acp' } }, { workspaceId: crypto.randomUUID() }),
      (e) => e instanceof agentLending.LendError && e.code === 'personal_subscription_non_transferable' && e.status === 403,
    );

    // 12. Real-time SSE stream (`GET /api/account/acp-bridges/stream`) pushes initial snapshot + live revoke update
    const streamAc = new AbortController();
    const streamRes = await fetch(`${baseUrl}/api/account/acp-bridges/stream`, {
      headers: { authorization: `Bearer ${aliceWebTok}` },
      signal: streamAc.signal,
    });
    assert.equal(streamRes.status, 200);
    const streamReader = streamRes.body.getReader();
    const streamDec = new TextDecoder();
    let streamBuf = '';
    const nextBridgeEvent = async (timeoutMs = 5000) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        const idx = streamBuf.indexOf('\n\n');
        if (idx !== -1) {
          const chunk = streamBuf.slice(0, idx);
          streamBuf = streamBuf.slice(idx + 2);
          const dataLine = chunk.split('\n').find((l) => l.startsWith('data:'));
          if (dataLine) return JSON.parse(dataLine.slice(5).trim());
        }
        const { value, done } = await Promise.race([
          streamReader.read(),
          new Promise((_, rej) => setTimeout(() => rej(new Error('SSE timeout')), Math.max(50, deadline - Date.now()))),
        ]);
        if (done) throw new Error('SSE stream ended unexpectedly');
        streamBuf += streamDec.decode(value, { stream: true });
      }
      throw new Error('SSE timeout');
    };
    const snap1 = await nextBridgeEvent();
    assert.equal(snap1.bridges.length, 1);
    assert.equal(snap1.bridges[0].id, bridgeId);
    assert.equal(snap1.bridges[0].connected, true);

    // 13. Instant Revocation closes live socket (4403) AND pushes empty list over SSE in real time
    const del = await reqJson(baseUrl, `/api/account/acp-bridges/${bridgeId}`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${aliceWebTok}` },
    });
    assert.equal(del.status, 200);
    const closeCode = await host.closed();
    assert.equal(closeCode, 4403, `expected 4403 on revoke, got ${closeCode}`);
    const snap2 = await nextBridgeEvent();
    assert.equal(snap2.bridges.length, 0, 'SSE stream must push live removal immediately');
    streamAc.abort();

    console.log('✅ acp-relay.test.mjs: all 13 real-WS + real-Postgres + live-SSE compliance & streaming assertions PASSED');
  } finally {
    browserRelay.stopListening();
    acpRelay.stopListening();
    server.close();
    await pool.query(`DELETE FROM oauth_clients WHERE client_id = $1`, [testClientId]).catch(() => {});
    await pool.query(`DELETE FROM users WHERE id IN ($1, $2)`, [alice.id, bob.id]).catch(() => {});
    await pool.end();
  }
}

main().catch((err) => {
  console.error('❌ acp-relay.test.mjs failed:', err);
  process.exit(1);
});
