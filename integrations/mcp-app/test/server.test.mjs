import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  APP_MIME,
  APP_URI,
  buildOverview,
  createServer,
  fetchManifest,
  getAppHtmlPath,
  loadAgentToken,
  redactSecrets,
} from '../server/index.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function makeMockMcpServer() {
  const calls = [];
  const manifest = {
    name: 'xeno-mcp',
    version: '1.0.0',
    transport: 'streamable-http',
    protocolVersions: ['2025-06-18', '2025-03-26'],
    services: [
      { name: 'agents', tools: 1 },
      { name: 'workforce', tools: 42 },
      { name: 'tasks', tools: 12 },
      { name: 'canvas', tools: 7 },
      { name: 'inbox', tools: 4 },
      { name: 'people', tools: 6 },
      { name: 'skills', tools: 2 },
      { name: 'places', tools: 15 },
      { name: 'projects', tools: 2 },
    ],
    auth: { oauth: 'https://xenosystem.ai/.well-known/oauth-protected-resource/api/mcp' },
  };

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    if (req.method === 'GET' && url.pathname === '/api/mcp') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(manifest));
      return;
    }
    const auth = req.headers.authorization || '';
    if (auth !== 'Bearer xwk_test_secret_token_99999') {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Unauthorized: invalid Bearer token' }));
      return;
    }
    if (req.method === 'GET' && url.pathname === '/api/mcp/catalogue') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ categories: manifest.services.map((s) => ({ name: s.name, enabled: true })) }));
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/mcp') {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      const toolName = body?.params?.name;
      const toolArgs = body?.params?.arguments || {};
      calls.push({ method: body.method, toolName, toolArgs });

      const fixtures = {
        agents_whoami: {
          success: true,
          agent: {
            agentId: 'agt_mock_001',
            name: 'Platform Builder',
            handle: '@platform-builder',
            status: 'active',
            workspace: { id: 'ws_1', slug: 'xeno', name: 'XENO Corporation' },
            division: { id: 'div_1', slug: 'platform', name: 'Platform Engineering' },
            owner: { name: 'Emilian Cristea' },
            projects: [{ key: 'PLAT', slug: 'xeno-platform', name: 'XENO Platform' }],
            budget: { spent: 14.5, limit: 500, unit: 'cr' },
          },
        },
        tasks_list_projects: {
          projects: [{ key: 'PLAT', slug: 'xeno-platform', name: 'XENO Platform' }],
        },
        tasks_list_my_tasks: {
          tasks: [
            { key: 'PLAT-42', title: 'Ship XENO Agent MCP App', status: 'in_progress', priority: 'high', project: 'xeno-platform' },
            { key: 'PLAT-43', title: 'Audit Workforce admissions', status: 'todo', priority: 'medium', project: 'xeno-platform' },
          ],
        },
        tasks_get_task: {
          task: {
            key: toolArgs.key || 'PLAT-42',
            title: 'Ship XENO Agent MCP App',
            status: 'in_progress',
            priority: 'high',
            body: 'Full MCP App wrapping /api/mcp.',
            comments: [{ author: { name: 'Emilian' }, body: 'Ship with real proofs.', createdAt: '2026-12-05T10:00:00Z' }],
          },
        },
        tasks_claim_task: { ok: true, key: toolArgs.key, claimedBy: 'agt_mock_001' },
        tasks_move_task: { ok: true, key: toolArgs.key, status: toolArgs.to },
        tasks_report_activity: { ok: true, key: toolArgs.key, kind: toolArgs.kind || 'progress' },
        tasks_comment: { ok: true, key: toolArgs.key, body: toolArgs.body },
        tasks_create_task: { ok: true, task: { key: 'PLAT-44', title: toolArgs.title, status: 'todo' } },
        tasks_list_events: { events: [{ taskKey: 'PLAT-42', type: 'status_changed', summary: 'Moved to in_progress' }] },
        workforce_division_list: { divisions: [{ id: 'div_1', slug: 'platform', name: 'Platform Engineering', status: 'active' }] },
        workforce_division_get: { id: toolArgs.id, name: 'Platform Engineering' },
        workforce_division_home: { id: toolArgs.id, name: 'Platform Engineering', activeAgents: 3, openObjectives: 2 },
        workforce_admission_list: { admissions: [{ admissionId: 'adm_101', agentId: 'agt_mock_001', status: 'active', scope: 'div_1' }] },
        workforce_admission_revoke: { ok: true, revoked: toolArgs.admissionId },
        workforce_catalog_list: { items: [{ id: 'div_1', name: 'Platform Engineering' }] },
        places_workforce: { places: [{ id: 'pl_1', name: 'Control Plane' }] },
        people_directory: {
          people: [
            { id: 'u_1', name: 'Emilian Cristea', kind: 'human', role: 'Founder' },
            { id: 'agt_mock_001', name: 'Platform Builder', kind: 'agent', role: 'Platform Engineer' },
          ],
        },
        inbox_list_notifications: {
          notifications: [
            { id: 'n_1', kind: 'delegation', title: 'Assigned PLAT-42', body: 'Build xeno-agent MCP App', unread: true },
          ],
        },
        inbox_mark_read: { ok: true, ids: toolArgs.ids },
        inbox_snooze: { ok: true, ids: toolArgs.ids, until: toolArgs.until },
        inbox_archive: { ok: true, ids: toolArgs.ids },
        canvas_list: { canvases: [{ slug: 'platform-map', name: 'Platform Architecture', project: 'xeno-platform' }] },
        canvas_get: { slug: toolArgs.canvas, nodes: [{ id: 'n1', text: 'API Gateway' }], edges: [] },
        skills_list: { skills: [{ slug: 'xeno-platform-ops', name: 'XENO Platform Ops', description: 'Deploy & verify' }] },
        skills_get: { slug: toolArgs.skill, content: '# XENO Platform Ops\nAlways verify live.' },
      };

      const data = fixtures[toolName] ?? { echo: toolName, args: toolArgs };
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          jsonrpc: '2.0',
          id: body.id,
          result: { content: [{ type: 'text', text: JSON.stringify(data) }] },
        }),
      );
      return;
    }

    res.writeHead(404);
    res.end('not found');
  });

  return { server, calls };
}

function sendJsonRpcStdio(scriptPath, messages, envExtra = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [scriptPath], {
      env: { ...process.env, ...envExtra },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    const responses = new Map();
    const expectedIds = messages.filter((m) => m.id != null).map((m) => m.id);

    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`Timed out waiting for stdio MCP responses. Got ${responses.size}/${expectedIds.length}. stderr=${stderr}`));
    }, 20_000);

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8');
      const lines = stdout.split(/\r?\n/);
      stdout = lines.pop() || '';
      for (const line of lines) {
        const t = line.trim();
        if (!t) continue;
        try {
          const msg = JSON.parse(t);
          if (msg.id != null) responses.set(msg.id, msg);
        } catch {
          // ignore non-json
        }
      }
      if (expectedIds.every((id) => responses.has(id))) {
        clearTimeout(timer);
        child.kill();
        resolve({ responses, stderr });
      }
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8');
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });

    for (const m of messages) {
      child.stdin.write(JSON.stringify(m) + '\n');
    }
  });
}

test('redactSecrets masks Bearer, JWT, xwk_, xtk_, provider keys, password=, and PEM blocks', () => {
  const sample = [
    'Authorization: Bearer super_secret_bearer_token_123456',
    'jwt=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
    'key1=xwk_live_abcdef123456789',
    'key2=xtk_agent_abcdef123456789',
    'key3=xeno_live_99999999999999',
    'slug=xeno-platform-ops',
    'password=MySuperSecretPassword123',
    '-----BEGIN PRIVATE KEY-----\nFAKE_FIXTURE_REDACTION_TEST_BODY\n-----END PRIVATE KEY-----',
  ].join('\n');

  const out = redactSecrets(sample);
  assert.doesNotMatch(out, /super_secret_bearer_token/);
  assert.doesNotMatch(out, /SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c/);
  assert.doesNotMatch(out, /xwk_live_abcdef123456789/);
  assert.doesNotMatch(out, /xtk_agent_abcdef123456789/);
  assert.doesNotMatch(out, /xeno_live_99999999999999/);
  assert.match(out, /xeno-platform-ops/, 'Normal slugs starting with xeno- must not be redacted');
  assert.doesNotMatch(out, /MySuperSecretPassword123/);
  assert.doesNotMatch(out, /FAKE_FIXTURE_REDACTION_TEST_BODY/);
});

test('bundled UI HTML satisfies SEP-1865 size, zero-external-script, logo, and secret-free contract', () => {
  const htmlPath = getAppHtmlPath();
  assert.ok(fs.existsSync(htmlPath), `Expected bundled UI at ${htmlPath}`);
  const stat = fs.statSync(htmlPath);
  assert.ok(stat.size > 5_000 && stat.size < 10 * 1024 * 1024, `Unexpected HTML size: ${stat.size}`);
  const html = fs.readFileSync(htmlPath, 'utf8');
  assert.doesNotMatch(html, /<script[^>]+src=/i, 'Bundled UI must not reference external scripts');
  assert.doesNotMatch(html, /<link[^>]+rel=["']stylesheet["']/i, 'Bundled UI must not reference external CSS');
  assert.match(html, /window\.__XENO_AGENT_LOGO__="data:image\/svg\+xml;base64,/);
  assert.doesNotMatch(html, /\bxwk_[A-Za-z0-9]{12,}/);
  assert.doesNotMatch(html, /\bxtk_[A-Za-z0-9]{12,}/);
});

test('loadAgentToken resolves env -> secrets file -> none cleanly', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xeno-agent-test-'));
  const secFile = path.join(tmpDir, '.xeno-secrets');
  const authFile = path.join(tmpDir, 'auth.json');
  fs.writeFileSync(secFile, 'XENO_WORKSPACE_KEY=xwk_from_secrets_12345678\n', 'utf8');

  const fromEnv = await loadAgentToken({
    env: { XENO_AGENT_TOKEN: 'xtk_from_env_99999999' },
    secretsPath: secFile,
    authPath: authFile,
  });
  assert.equal(fromEnv.authenticated, true);
  assert.equal(fromEnv.source, 'env:XENO_AGENT_TOKEN');
  assert.equal(fromEnv.tokenKind, 'agent_credential');

  const fromSecrets = await loadAgentToken({ env: {}, secretsPath: secFile, authPath: authFile });
  assert.equal(fromSecrets.authenticated, true);
  assert.equal(fromSecrets.source, 'secrets:XENO_WORKSPACE_KEY');
  assert.equal(fromSecrets.tokenKind, 'workspace_key');

  const none = await loadAgentToken({
    env: {},
    secretsPath: path.join(tmpDir, 'missing'),
    authPath: authFile,
  });
  assert.equal(none.authenticated, false);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('mock authenticated /api/mcp full workflow + zero token leakage', async () => {
  const { server: mockHttp, calls } = makeMockMcpServer();
  await new Promise((resolve) => mockHttp.listen(0, '127.0.0.1', resolve));
  const { port } = mockHttp.address();
  const mcpUrl = `http://127.0.0.1:${port}/api/mcp`;

  try {
    const token = 'xwk_test_secret_token_99999';
    const env = { XENO_WORKSPACE_KEY: token };
    const ov = await buildOverview({ mcpUrl, env });
    assert.equal(ov.auth.authenticated, true);
    assert.equal(ov.whoami.agent.agentId, 'agt_mock_001');
    assert.equal(ov.tasks.tasks.length, 2);
    assert.equal(ov.divisions.divisions.length, 1);
    assert.equal(ov.inbox.notifications.length, 1);
    assert.equal(ov.skills.skills.length, 1);
    assert.doesNotMatch(JSON.stringify(ov), /xwk_test_secret_token_99999/);

    // Verify stdio JSON-RPC end-to-end against mock authenticated endpoint
    const scriptPath = path.join(rootDir, 'server', 'index.mjs');
    const { responses } = await sendJsonRpcStdio(
      scriptPath,
      [
        { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } } },
        { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'open_xeno_agent', arguments: {} } },
        { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'tasks_move_task', arguments: { key: 'PLAT-42', to: 'in_review' } } },
        { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'workforce_admissions', arguments: { action: 'revoke', admissionId: 'adm_101' } } },
        { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'workforce_admissions', arguments: { action: 'revoke', admissionId: 'adm_101', confirm: true } } },
        { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'xeno_agent_app_api', arguments: { op: 'canvases_and_skills' } } },
      ],
      { XENO_AGENT_MCP_URL: mcpUrl, XENO_WORKSPACE_KEY: token },
    );

    const openRes = responses.get(2).result;
    assert.equal(openRes.structuredContent.auth.authenticated, true);
    assert.equal(openRes.structuredContent.initialTab, 'tasks');
    assert.doesNotMatch(JSON.stringify(openRes), /xwk_test_secret_token_99999/);

    const moveRes = responses.get(3).result;
    assert.equal(moveRes.structuredContent.data.status, 'in_review');

    // Guarded revoke must fail without confirm: true, then succeed with confirm: true
    assert.equal(responses.get(4).result.isError, true);
    assert.equal(responses.get(5).result.structuredContent.data.revoked, 'adm_101');

    const canvasSkillRes = responses.get(6).result;
    assert.equal(canvasSkillRes.structuredContent.canvases.canvases[0].slug, 'platform-map');
    assert.equal(canvasSkillRes.structuredContent.skills.skills[0].slug, 'xeno-platform-ops');
    assert.ok(calls.length >= 6);
  } finally {
    mockHttp.close();
  }
});

test('live stdio JSON-RPC contract against https://xenosystem.ai/api/mcp (resources, tools, entrypoints, empty args)', async () => {
  const manifest = await fetchManifest({ mcpUrl: 'https://xenosystem.ai/api/mcp' });
  assert.equal(manifest.ok, true, `Live manifest check failed: ${manifest.error}`);
  assert.ok(manifest.categoryCount >= 35, `Expected >= 35 live categories, got ${manifest.categoryCount}`);
  const names = new Set(manifest.services.map((s) => s.category || s.name));
  for (const required of ['agents', 'workforce', 'tasks', 'canvas', 'inbox', 'people', 'skills', 'places', 'projects']) {
    assert.ok(names.has(required), `Missing required live category: ${required}`);
  }

  const distPath = path.join(rootDir, 'dist', 'server.mjs');
  const scriptToTest = fs.existsSync(distPath) ? distPath : path.join(rootDir, 'server', 'index.mjs');
  const { responses, stderr } = await sendJsonRpcStdio(
    scriptToTest,
    [
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'live-test', version: '1.0' } } },
      { jsonrpc: '2.0', id: 2, method: 'resources/list', params: {} },
      { jsonrpc: '2.0', id: 3, method: 'resources/read', params: { uri: APP_URI } },
      { jsonrpc: '2.0', id: 4, method: 'tools/list', params: {} },
      { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'open_xeno_agent', arguments: {} } },
    ],
    {
      XENO_AGENT_MCP_URL: 'https://xenosystem.ai/api/mcp',
      XENO_AGENT_APP_HTML: getAppHtmlPath(),
      XENO_AGENT_TOKEN: '',
      XENO_WORKSPACE_KEY: '',
      XENO_MCP_TOKEN: '',
      XENO_TASKS_TOKEN: '',
      XENO_SECRETS_FILE: path.join(os.tmpdir(), 'nonexistent-xeno-secrets-live-test'),
      XENO_AGENT_AUTH_FILE: path.join(os.tmpdir(), 'nonexistent-xeno-auth-live-test.json'),
    },
  );

  const resList = responses.get(2).result.resources;
  assert.equal(resList.length, 1);
  assert.equal(resList[0].uri, APP_URI);
  assert.equal(resList[0].mimeType, APP_MIME);

  const readRes = responses.get(3).result.contents[0];
  assert.equal(readRes.mimeType, APP_MIME);
  assert.match(readRes.text, /<title>XENO Agent<\/title>/);

  const tools = responses.get(4).result.tools;
  const openTool = tools.find((t) => t.name === 'open_xeno_agent');
  assert.ok(openTool, 'open_xeno_agent must be exposed');
  assert.equal(openTool._meta?.ui?.resourceUri, APP_URI);
  const eps = openTool._meta?.['com.google.antigravity/ui']?.entrypoints || [];
  assert.deepEqual(
    eps.map((e) => `${e.type}:${e.title}`).sort(),
    ['aux_pane:XENO Agent', 'global:XENO Agent'],
  );

  const appApi = tools.find((t) => t.name === 'xeno_agent_app_api');
  assert.ok(appApi, 'xeno_agent_app_api must be exposed');
  assert.deepEqual(appApi._meta?.ui?.visibility, ['app']);

  const openCall = responses.get(5).result;
  assert.equal(openCall.isError, undefined);
  assert.equal(openCall.structuredContent.manifest.ok, true);
  assert.ok(openCall.structuredContent.manifest.categoryCount >= 35);
  assert.equal(openCall.structuredContent.auth.authenticated, false);
  assert.match(openCall.content[0].text, /categories/);
  assert.equal(stderr.trim(), '', `Unexpected stderr: ${stderr}`);
});
