#!/usr/bin/env node
/**
 * XENO Agent / Workforce dedicated stdio MCP Server + Antigravity MCP App (SEP-1865).
 *
 * - Serves `ui://xeno-agent/app.html` (`text/html;profile=mcp-app`)
 * - Exposes `open_xeno_agent` with `aux_pane` + `global` entrypoints titled "XENO Agent"
 * - Wraps the live 37-category https://xenosystem.ai/api/mcp endpoint (agents, workforce,
 *   tasks, canvas, inbox, people, skills, places, projects) with zero backend duplication
 * - Resolves Bearer credentials strictly at runtime (env -> ~/.xeno-secrets -> OAuth 2.1 PKCE cache)
 * - Exposes app-only `xeno_agent_app_api` (`visibility: ["app"]`) hidden from the model
 * - Zero secrets ever sent to iframe HTML, tool content, structuredContent, or logs
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const APP_URI = 'ui://xeno-agent/app.html';
export const APP_MIME = 'text/html;profile=mcp-app';
export const VERSION = '1.0.0';
export const MCP_PROTOCOL_VERSION = '2025-06-18';
export const DEFAULT_MCP_URL = (process.env.XENO_AGENT_MCP_URL || 'https://xenosystem.ai/api/mcp').replace(/\/+$/, '');
export const DEFAULT_PLATFORM_URL = (process.env.XENO_AGENT_PLATFORM_URL || 'https://xenosystem.ai').replace(/\/+$/, '');
const MAX_MODEL_TEXT_CHARS = 140_000;
const TOKEN_ENV_KEYS = ['XENO_AGENT_TOKEN', 'XENO_WORKSPACE_KEY', 'XENO_MCP_TOKEN', 'XENO_TASKS_TOKEN'];
const TASK_STATES = ['raised', 'todo', 'in_progress', 'blocked', 'in_review', 'done', 'cancelled'];

let activeOAuthFlow = null;

export function getAppHtmlPath() {
  if (process.env.XENO_AGENT_APP_HTML && fs.existsSync(process.env.XENO_AGENT_APP_HTML)) {
    return process.env.XENO_AGENT_APP_HTML;
  }
  const siblingUi = path.resolve(__dirname, '..', 'ui', 'xeno-agent-app.html');
  if (fs.existsSync(siblingUi)) return siblingUi;
  return path.resolve(__dirname, 'ui', 'xeno-agent-app.html');
}

export function getAuthFilePath() {
  if (process.env.XENO_AGENT_AUTH_FILE && process.env.XENO_AGENT_AUTH_FILE.trim()) {
    return process.env.XENO_AGENT_AUTH_FILE.trim();
  }
  if (process.env.PLUGIN_DATA && process.env.PLUGIN_DATA.trim()) {
    return path.join(process.env.PLUGIN_DATA.trim(), 'auth.json');
  }
  return path.join(os.homedir(), '.xeno', 'xeno-agent-mcp-auth.json');
}

export function getMcpUrl() {
  return (process.env.XENO_AGENT_MCP_URL || DEFAULT_MCP_URL).replace(/\/+$/, '');
}

export function redactSecrets(input) {
  if (input == null) return '';
  let text = String(input);
  text = text.replace(/Bearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, 'Bearer [REDACTED]');
  text = text.replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, '[REDACTED_JWT]');
  text = text.replace(
    /\b(?:xwk|xtk|xrun)_[A-Za-z0-9._-]{8,}\b/gi,
    '[REDACTED_KEY]',
  );
  text = text.replace(
    /\b(?:xeno_(?:live|test|sk|key|api|tok)_[A-Za-z0-9._-]{8,}|xeno_[A-Za-z0-9]{20,}|(?:sk|pk|rk|re)[-_][A-Za-z0-9._-]{16,}|(?:ghp|gho|github_pat)_[A-Za-z0-9_]{16,})\b/gi,
    '[REDACTED_KEY]',
  );
  text = text.replace(
    /((?:api[_-]?key|access[_-]?token|refresh[_-]?token|id[_-]?token|token|secret|password|authorization|cookie)\s*[:=]\s*["']?)([^"'\s,;}\]]{6,})/gi,
    '$1[REDACTED]',
  );
  text = text.replace(
    /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g,
    '[REDACTED_PRIVATE_KEY]',
  );
  return text;
}

function classifyTokenKind(token) {
  if (!token) return 'none';
  if (token.startsWith('xwk_')) return 'workspace_key';
  if (token.startsWith('xtk_')) return 'agent_credential';
  if (/^eyJ[A-Za-z0-9_-]+\./.test(token)) return 'oauth_jwt';
  return 'bearer_token';
}

function readSecretsFileMap(secretsPath) {
  const out = new Map();
  if (!secretsPath || !fs.existsSync(secretsPath)) return out;
  try {
    const raw = fs.readFileSync(secretsPath, 'utf8');
    for (const rawLine of raw.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const k = line.slice(0, eq).trim();
      let v = line.slice(eq + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      if (v) out.set(k, v);
    }
  } catch {
    return out;
  }
  return out;
}

function readOAuthCache(authPath) {
  if (!authPath || !fs.existsSync(authPath)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(authPath, 'utf8'));
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeOAuthCache(authPath, data) {
  fs.mkdirSync(path.dirname(authPath), { recursive: true });
  fs.writeFileSync(authPath, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
  try {
    fs.chmodSync(authPath, 0o600);
  } catch {
    // chmod may be a no-op on Windows
  }
}

async function refreshOAuthCacheIfNeeded(cache, authPath, fetchImpl = fetch) {
  if (!cache?.access_token) return null;
  const now = Date.now();
  const expiresAtMs = cache.expires_at ? Number(cache.expires_at) : 0;
  if (!expiresAtMs || expiresAtMs - now > 60_000) {
    return cache;
  }
  if (!cache.refresh_token || !cache.token_endpoint || !cache.client_id) {
    return cache;
  }
  try {
    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: cache.refresh_token,
      client_id: cache.client_id,
    });
    const res = await fetchImpl(cache.token_endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: body.toString(),
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return cache;
    const tok = await res.json();
    if (!tok?.access_token) return cache;
    const updated = {
      ...cache,
      access_token: tok.access_token,
      refresh_token: tok.refresh_token || cache.refresh_token,
      expires_at: tok.expires_in ? Date.now() + Number(tok.expires_in) * 1000 : cache.expires_at,
      updated_at: new Date().toISOString(),
    };
    writeOAuthCache(authPath, updated);
    return updated;
  } catch {
    return cache;
  }
}

export async function loadAgentToken(opts = {}) {
  const env = opts.env || process.env;
  for (const key of TOKEN_ENV_KEYS) {
    const val = env[key]?.trim();
    if (val) {
      return {
        token: val,
        authenticated: true,
        source: `env:${key}`,
        tokenKind: classifyTokenKind(val),
        expiresAt: null,
      };
    }
  }

  const secretsPath = opts.secretsPath || env.XENO_SECRETS_FILE || path.join(os.homedir(), '.xeno-secrets');
  const map = readSecretsFileMap(secretsPath);
  for (const key of TOKEN_ENV_KEYS) {
    const val = map.get(key);
    if (val) {
      return {
        token: val,
        authenticated: true,
        source: `secrets:${key}`,
        tokenKind: classifyTokenKind(val),
        expiresAt: null,
      };
    }
  }

  const authPath = opts.authPath || getAuthFilePath();
  const cached = await refreshOAuthCacheIfNeeded(readOAuthCache(authPath), authPath, opts.fetchImpl || fetch);
  if (cached?.access_token) {
    const expired = cached.expires_at && Number(cached.expires_at) < Date.now() && !cached.refresh_token;
    if (!expired) {
      return {
        token: cached.access_token,
        authenticated: true,
        source: 'oauth_cache',
        tokenKind: classifyTokenKind(cached.access_token),
        expiresAt: cached.expires_at ? new Date(Number(cached.expires_at)).toISOString() : null,
      };
    }
  }

  return {
    token: '',
    authenticated: false,
    source: 'none',
    tokenKind: 'none',
    expiresAt: null,
  };
}

export function publicAuthStatus(cred) {
  return {
    authenticated: Boolean(cred?.authenticated),
    source: cred?.source || 'none',
    tokenKind: cred?.tokenKind || 'none',
    expiresAt: cred?.expiresAt || null,
    oauthPending: Boolean(activeOAuthFlow && !activeOAuthFlow.done),
  };
}

function sanitizeJsonValue(val) {
  if (typeof val === 'string') return redactSecrets(val);
  if (Array.isArray(val)) return val.map(sanitizeJsonValue);
  if (val && typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (/^(?:access_token|refresh_token|id_token|client_secret|authorization|password|secret)$/i.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = sanitizeJsonValue(v);
      }
    }
    return out;
  }
  return val;
}

function clampText(text) {
  const clean = redactSecrets(text);
  if (clean.length <= MAX_MODEL_TEXT_CHARS) return clean;
  return `${clean.slice(0, MAX_MODEL_TEXT_CHARS)}\n\n… [truncated ${clean.length - MAX_MODEL_TEXT_CHARS} chars]`;
}

export async function fetchManifest(opts = {}) {
  const mcpUrl = (opts.mcpUrl || getMcpUrl()).replace(/\/+$/, '');
  const fetchImpl = opts.fetchImpl || fetch;
  try {
    const res = await fetchImpl(mcpUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(opts.timeoutMs || 12_000),
    });
    const text = await res.text();
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text.slice(0, 500) };
    }
    if (!res.ok) {
      return { ok: false, status: res.status, error: redactSecrets(data?.error || `HTTP ${res.status}`), mcpUrl };
    }
    const rawServices = Array.isArray(data?.services) ? data.services : [];
    const services = rawServices.map((s) => ({
      category: s?.category || s?.name || 'unknown',
      name: s?.category || s?.name || 'unknown',
      title: s?.title || s?.category || s?.name || 'unknown',
      description: s?.description || '',
      tools: Number(s?.tools) || 0,
      agentsOnly: Boolean(s?.agentsOnly),
    }));
    return {
      ok: true,
      status: res.status,
      mcpUrl,
      name: data?.name || 'xeno-mcp',
      title: data?.title || 'XENO MCP',
      version: data?.version || '1.0.0',
      transport: data?.transport || 'streamable-http',
      protocolVersions: data?.protocolVersions || [MCP_PROTOCOL_VERSION],
      categoryCount: services.length,
      toolCount: services.reduce((acc, s) => acc + (Number(s?.tools) || 0), 0),
      services,
      auth: data?.auth || null,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      mcpUrl,
      error: redactSecrets(err?.message || String(err)),
    };
  }
}

export async function fetchCatalogue(opts = {}) {
  const mcpUrl = (opts.mcpUrl || getMcpUrl()).replace(/\/+$/, '');
  const fetchImpl = opts.fetchImpl || fetch;
  const cred = opts.cred || (await loadAgentToken(opts));
  if (!cred.authenticated) {
    return { ok: false, authRequired: true, error: 'Not authenticated' };
  }
  try {
    const res = await fetchImpl(`${mcpUrl}/catalogue`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${cred.token}`,
      },
      signal: AbortSignal.timeout(opts.timeoutMs || 12_000),
    });
    const text = await res.text();
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text.slice(0, 500) };
    }
    if (res.status === 401) {
      return { ok: false, authRequired: true, status: 401, error: redactSecrets(data?.error || 'Unauthorized') };
    }
    if (!res.ok) {
      return { ok: false, status: res.status, error: redactSecrets(data?.error || `HTTP ${res.status}`) };
    }
    return { ok: true, status: res.status, data: sanitizeJsonValue(data) };
  } catch (err) {
    return { ok: false, status: 0, error: redactSecrets(err?.message || String(err)) };
  }
}

export async function mcpRequest(method, params = {}, opts = {}) {
  const mcpUrl = (opts.mcpUrl || getMcpUrl()).replace(/\/+$/, '');
  const fetchImpl = opts.fetchImpl || fetch;
  const cred = opts.cred || (await loadAgentToken(opts));
  if (!cred.authenticated) {
    return {
      ok: false,
      authRequired: true,
      status: 401,
      error:
        'Not authenticated to https://xenosystem.ai/api/mcp. Store XENO_WORKSPACE_KEY (xwk_…) or XENO_AGENT_TOKEN (xtk_…) in ~/.xeno-secrets, or click Sign in with XENO OAuth 2.1 in the XENO Agent panel.',
    };
  }

  const rpcBody = {
    jsonrpc: '2.0',
    id: crypto.randomUUID(),
    method,
    params,
  };

  try {
    const res = await fetchImpl(mcpUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'MCP-Protocol-Version': MCP_PROTOCOL_VERSION,
        Authorization: `Bearer ${cred.token}`,
      },
      body: JSON.stringify(rpcBody),
      signal: AbortSignal.timeout(opts.timeoutMs || 25_000),
    });

    const raw = await res.text();
    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }

    if (res.status === 401) {
      return {
        ok: false,
        authRequired: true,
        status: 401,
        error: redactSecrets(parsed?.error?.message || parsed?.error || 'Unauthorized (401) from /api/mcp'),
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: redactSecrets(parsed?.error?.message || parsed?.error || raw.slice(0, 400) || `HTTP ${res.status}`),
      };
    }

    if (parsed?.error) {
      return {
        ok: false,
        status: res.status,
        rpcCode: parsed.error.code,
        error: redactSecrets(parsed.error.message || JSON.stringify(parsed.error)),
      };
    }

    return { ok: true, status: res.status, result: sanitizeJsonValue(parsed?.result) };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: redactSecrets(err?.message || String(err)),
    };
  }
}

export async function mcpCallTool(toolName, args = {}, opts = {}) {
  const cleanArgs = {};
  for (const [k, v] of Object.entries(args || {})) {
    if (v !== undefined && v !== null && v !== '') cleanArgs[k] = v;
  }
  const resp = await mcpRequest('tools/call', { name: toolName, arguments: cleanArgs }, opts);
  if (!resp.ok) return resp;

  const result = resp.result || {};
  const isError = Boolean(result.isError);
  const textParts = Array.isArray(result.content)
    ? result.content.filter((c) => c?.type === 'text' && typeof c.text === 'string').map((c) => c.text)
    : [];
  const rawText = redactSecrets(textParts.join('\n').trim());
  let data = result.structuredContent ?? null;
  if (data == null && rawText) {
    try {
      data = sanitizeJsonValue(JSON.parse(rawText));
    } catch {
      data = { text: rawText };
    }
  }

  if (isError) {
    const errMsg =
      (data && typeof data === 'object' && (data.error || data.message)) ||
      rawText ||
      `Upstream tool ${toolName} returned an error`;
    return {
      ok: false,
      status: resp.status,
      isError: true,
      data,
      rawText,
      error: redactSecrets(typeof errMsg === 'string' ? errMsg : JSON.stringify(errMsg)),
    };
  }

  return {
    ok: true,
    status: resp.status,
    data,
    rawText,
  };
}

function base64Url(buf) {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function startOAuthLogin(opts = {}) {
  const mcpUrl = (opts.mcpUrl || getMcpUrl()).replace(/\/+$/, '');
  const origin = new URL(mcpUrl).origin;
  const fetchImpl = opts.fetchImpl || fetch;
  const authPath = opts.authPath || getAuthFilePath();

  if (activeOAuthFlow && !activeOAuthFlow.done && activeOAuthFlow.authorizeUrl) {
    return {
      ok: true,
      pending: true,
      authorizeUrl: activeOAuthFlow.authorizeUrl,
      redirectUri: activeOAuthFlow.redirectUri,
      message: 'OAuth 2.1 sign-in is already waiting for browser approval.',
    };
  }

  // 1. Discover protected resource metadata -> authorization server metadata
  let authServerOrigin = origin;
  let resourceId = mcpUrl;
  try {
    const prRes = await fetchImpl(`${origin}/.well-known/oauth-protected-resource/api/mcp`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
    });
    if (prRes.ok) {
      const pr = await prRes.json();
      if (Array.isArray(pr?.authorization_servers) && pr.authorization_servers[0]) {
        authServerOrigin = String(pr.authorization_servers[0]).replace(/\/+$/, '');
      }
      if (pr?.resource) resourceId = String(pr.resource);
    }
  } catch {
    // Fallback to platform origin
  }

  const asRes = await fetchImpl(`${authServerOrigin}/.well-known/oauth-authorization-server`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(10_000),
  });
  if (!asRes.ok) {
    return {
      ok: false,
      error: `OAuth authorization server metadata unavailable (HTTP ${asRes.status}) at ${authServerOrigin}`,
    };
  }
  const asMeta = await asRes.json();
  const authorizeEndpoint = asMeta.authorization_endpoint;
  const tokenEndpoint = asMeta.token_endpoint;
  const registrationEndpoint = asMeta.registration_endpoint;
  if (!authorizeEndpoint || !tokenEndpoint || !registrationEndpoint) {
    return { ok: false, error: 'OAuth server metadata is missing authorization, token, or registration endpoints.' };
  }

  // 2. Start local loopback callback server
  const verifier = base64Url(crypto.randomBytes(32));
  const challenge = base64Url(crypto.createHash('sha256').update(verifier).digest());
  const state = base64Url(crypto.randomBytes(18));

  const flow = {
    done: false,
    ok: false,
    error: '',
    authorizeUrl: '',
    redirectUri: '',
    server: null,
    timer: null,
  };

  const port = await new Promise((resolve, reject) => {
    const srv = http.createServer(async (req, res) => {
      try {
        const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
        if (reqUrl.pathname !== '/callback') {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          res.end('Not found');
          return;
        }
        const errParam = reqUrl.searchParams.get('error');
        const code = reqUrl.searchParams.get('code');
        const returnedState = reqUrl.searchParams.get('state');

        if (errParam) {
          flow.error = redactSecrets(reqUrl.searchParams.get('error_description') || errParam);
          flow.done = true;
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end('<!doctype html><html><body style="font-family:system-ui;background:#0f1012;color:#ededec;padding:32px"><h2>Sign-in cancelled</h2><p>You can close this tab and return to Antigravity.</p></body></html>');
          cleanup();
          return;
        }
        if (!code || returnedState !== state) {
          flow.error = 'OAuth callback state mismatch or missing authorization code.';
          flow.done = true;
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end('<!doctype html><html><body style="font-family:system-ui;background:#0f1012;color:#ededec;padding:32px"><h2>Invalid OAuth callback</h2><p>State mismatch. Please retry from XENO Agent.</p></body></html>');
          cleanup();
          return;
        }

        const tokBody = new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: flow.redirectUri,
          client_id: flow.clientId,
          code_verifier: verifier,
          resource: resourceId,
        });
        const tokRes = await fetchImpl(tokenEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
          body: tokBody.toString(),
          signal: AbortSignal.timeout(15_000),
        });
        const tok = await tokRes.json().catch(() => ({}));
        if (!tokRes.ok || !tok?.access_token) {
          flow.error = redactSecrets(tok?.error_description || tok?.error || `Token exchange failed (HTTP ${tokRes.status})`);
          flow.done = true;
          res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end('<!doctype html><html><body style="font-family:system-ui;background:#0f1012;color:#ededec;padding:32px"><h2>Sign-in failed</h2><p>Token exchange did not succeed. Return to Antigravity for details.</p></body></html>');
          cleanup();
          return;
        }

        writeOAuthCache(authPath, {
          access_token: tok.access_token,
          refresh_token: tok.refresh_token || null,
          expires_at: tok.expires_in ? Date.now() + Number(tok.expires_in) * 1000 : null,
          client_id: flow.clientId,
          token_endpoint: tokenEndpoint,
          scope: tok.scope || '',
          updated_at: new Date().toISOString(),
        });
        flow.ok = true;
        flow.done = true;
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<!doctype html><html><body style="font-family:system-ui;background:#0f1012;color:#ededec;padding:32px"><h2>Signed in to XENO Agent</h2><p>Your local OAuth token is saved (0600). You can close this browser tab and click Refresh in Antigravity.</p></body></html>');
        cleanup();
      } catch (e) {
        flow.error = redactSecrets(e?.message || String(e));
        flow.done = true;
        try {
          res.writeHead(500, { 'Content-Type': 'text/plain' });
          res.end('Internal error');
        } catch {
          // ignore
        }
        cleanup();
      }
    });

    function cleanup() {
      if (flow.timer) clearTimeout(flow.timer);
      setTimeout(() => {
        try {
          srv.close();
        } catch {
          // ignore
        }
      }, 400);
    }

    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      flow.server = srv;
      const addr = srv.address();
      resolve(addr.port);
    });
  });

  flow.redirectUri = `http://127.0.0.1:${port}/callback`;

  // 3. Dynamic Client Registration (RFC 7591)
  const regRes = await fetchImpl(registrationEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      client_name: 'XENO Agent Antigravity MCP App',
      redirect_uris: [flow.redirectUri],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    }),
    signal: AbortSignal.timeout(12_000),
  });
  const reg = await regRes.json().catch(() => ({}));
  if (!regRes.ok || !reg?.client_id) {
    try {
      flow.server?.close();
    } catch {
      // ignore
    }
    return {
      ok: false,
      error: redactSecrets(reg?.error_description || reg?.error || `Dynamic OAuth client registration failed (HTTP ${regRes.status})`),
    };
  }
  flow.clientId = reg.client_id;

  const authUrl = new URL(authorizeEndpoint);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('client_id', flow.clientId);
  authUrl.searchParams.set('redirect_uri', flow.redirectUri);
  authUrl.searchParams.set('code_challenge', challenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('resource', resourceId);
  if (Array.isArray(asMeta.scopes_supported) && asMeta.scopes_supported.length) {
    authUrl.searchParams.set('scope', asMeta.scopes_supported.join(' '));
  }

  flow.authorizeUrl = authUrl.toString();
  flow.timer = setTimeout(() => {
    if (!flow.done) {
      flow.done = true;
      flow.error = 'OAuth sign-in timed out after 5 minutes.';
      try {
        flow.server?.close();
      } catch {
        // ignore
      }
    }
  }, 5 * 60_000);
  activeOAuthFlow = flow;

  return {
    ok: true,
    pending: true,
    authorizeUrl: flow.authorizeUrl,
    redirectUri: flow.redirectUri,
    message: 'Open the authorization link in your browser to sign in to XENO Agent.',
  };
}

export async function buildOverview(opts = {}) {
  const mcpUrl = (opts.mcpUrl || getMcpUrl()).replace(/\/+$/, '');
  const cred = opts.cred || (await loadAgentToken(opts));
  const callOpts = { ...opts, mcpUrl, cred };

  const manifest = await fetchManifest(callOpts);
  const auth = publicAuthStatus(cred);
  const setupGuidance = {
    mcpUrl,
    platformUrl: DEFAULT_PLATFORM_URL,
    oauthProtectedResource: `${new URL(mcpUrl).origin}/.well-known/oauth-protected-resource/api/mcp`,
    acceptedTokens: [
      'XENO_WORKSPACE_KEY (xwk_…) — headless workspace key from xenosystem.ai',
      'XENO_AGENT_TOKEN (xtk_…) — registered platform agent credential (agt_…)',
      'OAuth 2.1 PKCE — 1-click browser sign-in stored at local auth.json (0600)',
    ],
    secretStoreCommand: 'Use the /add-xeno-secret skill to save XENO_WORKSPACE_KEY or XENO_AGENT_TOKEN into ~/.xeno-secrets.',
  };

  if (!cred.authenticated) {
    return {
      ok: true,
      fetchedAt: new Date().toISOString(),
      mcpUrl,
      auth,
      manifest,
      setupGuidance,
      whoami: null,
      catalogue: null,
      tasks: null,
      projects: null,
      divisions: null,
      inbox: null,
      skills: null,
    };
  }

  const [whoami, catalogue, tasks, projects, divisions, inbox, skills] = await Promise.all([
    mcpCallTool('agents_whoami', {}, callOpts),
    fetchCatalogue(callOpts),
    mcpCallTool('tasks_list_my_tasks', {}, callOpts),
    mcpCallTool('tasks_list_projects', {}, callOpts),
    mcpCallTool('workforce_division_list', {}, callOpts),
    mcpCallTool('inbox_list_notifications', { limit: 30 }, callOpts),
    mcpCallTool('skills_list', {}, callOpts),
  ]);

  const anyAuth401 = [whoami, tasks, projects, divisions, inbox].some((r) => r?.authRequired);
  return {
    ok: true,
    fetchedAt: new Date().toISOString(),
    mcpUrl,
    auth: anyAuth401 ? { ...auth, authenticated: false, tokenRejected: true } : auth,
    manifest,
    setupGuidance,
    whoami: whoami.ok ? whoami.data : { error: whoami.error, authRequired: whoami.authRequired },
    catalogue: catalogue.ok ? catalogue.data : { error: catalogue.error },
    tasks: tasks.ok ? tasks.data : { error: tasks.error },
    projects: projects.ok ? projects.data : { error: projects.error },
    divisions: divisions.ok ? divisions.data : { error: divisions.error },
    inbox: inbox.ok ? inbox.data : { error: inbox.error },
    skills: skills.ok ? skills.data : { error: skills.error },
  };
}

function extractArray(obj, keys) {
  if (Array.isArray(obj)) return obj;
  if (!obj || typeof obj !== 'object') return [];
  for (const k of keys) {
    if (Array.isArray(obj[k])) return obj[k];
  }
  return [];
}

function summarizeOverviewText(ov) {
  const lines = [];
  const catCount = ov.manifest?.categoryCount ?? 0;
  const toolCount = ov.manifest?.toolCount ?? 0;
  lines.push(`XENO Agent MCP (${ov.mcpUrl}) — ${catCount} categories / ${toolCount} upstream tools live.`);

  if (!ov.auth?.authenticated) {
    lines.push('Auth: Not authenticated (showing live unauthenticated manifest).');
    if (ov.auth?.tokenRejected) {
      lines.push('Stored credential was rejected with 401 — refresh OAuth sign-in or rotate XENO_WORKSPACE_KEY / XENO_AGENT_TOKEN.');
    }
    lines.push('To connect: click "Sign in with XENO OAuth 2.1" in the XENO Agent panel, or store XENO_WORKSPACE_KEY (xwk_…) / XENO_AGENT_TOKEN (xtk_…) in ~/.xeno-secrets via /add-xeno-secret.');
    return lines.join('\n');
  }

  const ag = ov.whoami?.agent || ov.whoami;
  if (ag && !ag.error) {
    const idStr = ag.agentId || ag.id || ag.handle || 'authenticated-user';
    const ws = ag.workspace?.name || ag.workspace?.slug || ag.workspace || 'default';
    const div = ag.division?.name || ag.division?.slug || ag.division || '—';
    lines.push(`Identity: ${ag.name || idStr} (${idStr}) · workspace=${ws} · division=${div} · auth=${ov.auth.source}`);
  } else {
    lines.push(`Auth: ${ov.auth.source} (${ov.auth.tokenKind})`);
  }

  const taskList = extractArray(ov.tasks, ['tasks', 'items', 'data']);
  const byState = {};
  for (const t of taskList) {
    const st = String(t?.status || t?.state || 'unknown');
    byState[st] = (byState[st] || 0) + 1;
  }
  const stateSummary = Object.entries(byState)
    .map(([k, v]) => `${k}:${v}`)
    .join(', ');
  lines.push(`My Tasks: ${taskList.length}${stateSummary ? ` (${stateSummary})` : ''}`);

  const projList = extractArray(ov.projects, ['projects', 'items', 'data']);
  const divList = extractArray(ov.divisions, ['divisions', 'items', 'data']);
  const inboxList = extractArray(ov.inbox, ['notifications', 'items', 'inbox', 'data']);
  const unreadCount = inboxList.filter((n) => n && (n.unread === true || n.read === false || !n.readAt)).length;
  const skillList = extractArray(ov.skills, ['skills', 'items', 'data']);
  lines.push(
    `Projects: ${projList.length} · Divisions: ${divList.length} · Inbox: ${inboxList.length} (${unreadCount} unread) · Skills: ${skillList.length}`,
  );
  return lines.join('\n');
}

function toolJsonResult(payload, summaryText) {
  const safePayload = sanitizeJsonValue(payload);
  const text = clampText(summaryText || JSON.stringify(safePayload, null, 2));
  return {
    content: [{ type: 'text', text }],
    structuredContent: safePayload,
  };
}

function toolErrorResult(message, extra = {}) {
  const safeMsg = redactSecrets(message);
  return {
    isError: true,
    content: [{ type: 'text', text: safeMsg }],
    structuredContent: sanitizeJsonValue({ ok: false, error: safeMsg, ...extra }),
  };
}

function buildToolDefinitions() {
  return [
    {
      name: 'open_xeno_agent',
      title: 'Open XENO Agent',
      description:
        'Open the interactive XENO Agent / Workforce dashboard in Antigravity (Identity & Scope, Tasks Board Kanban/List, Workforce & Divisions, Inbox & Events, Canvases & Skills). All arguments are optional; calling with {} returns live status, identity, tasks, and the 37-category https://xenosystem.ai/api/mcp manifest.',
      inputSchema: {
        type: 'object',
        properties: {
          tab: {
            type: 'string',
            enum: ['identity', 'tasks', 'workforce', 'inbox', 'canvases'],
            description: 'Initial tab to display in the XENO Agent UI (default: identity if unauthenticated, tasks if authenticated).',
          },
          project: {
            type: 'string',
            description: 'Optional project slug/key to filter Tasks or Canvases.',
          },
          status: {
            type: 'string',
            enum: TASK_STATES,
            description: 'Optional task status filter.',
          },
          task_key: {
            type: 'string',
            description: 'Optional task key (e.g. PLAT-42) to pre-select in the Tasks Board.',
          },
        },
        additionalProperties: false,
      },
      _meta: {
        ui: { resourceUri: APP_URI },
        'com.google.antigravity/ui': {
          entrypoints: [
            { type: 'aux_pane', title: 'XENO Agent' },
            { type: 'global', title: 'XENO Agent' },
          ],
        },
      },
    },
    {
      name: 'agent_whoami',
      title: 'Agent WhoAmI',
      description:
        'Return the active XENO Agent identity (agt_…), workspace, division, owner, projects, budget, and enabled MCP categories via agents_whoami.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    },
    {
      name: 'tasks_list_projects',
      title: 'List Task Projects',
      description: 'List task projects accessible to the authenticated XENO workspace/agent.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    },
    {
      name: 'tasks_list_my_tasks',
      title: 'List My Tasks',
      description: 'List tasks assigned to or accessible by the active agent/user, optionally filtered by status or project.',
      inputSchema: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: TASK_STATES, description: 'Optional workflow state filter.' },
          project: { type: 'string', description: 'Optional project slug or key.' },
        },
        additionalProperties: false,
      },
    },
    {
      name: 'tasks_get_task',
      title: 'Get Task',
      description: 'Fetch full details, description, subtasks, comments, and activity for a task key (e.g. PLAT-101).',
      inputSchema: {
        type: 'object',
        properties: {
          key: { type: 'string', description: 'Task key (e.g. PLAT-101).' },
        },
        required: ['key'],
        additionalProperties: false,
      },
    },
    {
      name: 'tasks_create_task',
      title: 'Create Task',
      description: 'Create a new task in a XENO project.',
      inputSchema: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Task title.' },
          body: { type: 'string', description: 'Markdown body/specification.' },
          kind: { type: 'string', description: 'Task kind (e.g. task, bug, feature, epic).' },
          priority: { type: 'string', description: 'Priority (e.g. urgent, high, medium, low).' },
          project: { type: 'string', description: 'Target project slug or key.' },
          area: { type: 'string', description: 'Optional area label.' },
          parent_key: { type: 'string', description: 'Optional parent task key.' },
        },
        required: ['title'],
        additionalProperties: false,
      },
    },
    {
      name: 'tasks_claim_task',
      title: 'Claim Task',
      description: 'Claim an open task for the current agent/session.',
      inputSchema: {
        type: 'object',
        properties: {
          key: { type: 'string', description: 'Task key to claim.' },
          run_id: { type: 'string', description: 'Optional run ID to associate with this claim.' },
        },
        required: ['key'],
        additionalProperties: false,
      },
    },
    {
      name: 'tasks_move_task',
      title: 'Move Task',
      description: 'Transition a task to a new workflow state (raised, todo, in_progress, blocked, in_review, done, cancelled).',
      inputSchema: {
        type: 'object',
        properties: {
          key: { type: 'string', description: 'Task key.' },
          to: { type: 'string', enum: TASK_STATES, description: 'Destination state.' },
          from: { type: 'string', enum: TASK_STATES, description: 'Optional expected current state.' },
          note: { type: 'string', description: 'Optional transition note.' },
        },
        required: ['key', 'to'],
        additionalProperties: false,
      },
    },
    {
      name: 'tasks_report_activity',
      title: 'Report Task Activity',
      description: 'Post a structured progress/activity update to a task.',
      inputSchema: {
        type: 'object',
        properties: {
          key: { type: 'string', description: 'Task key.' },
          kind: { type: 'string', description: 'Activity kind (e.g. progress, milestone, blocker, artifact).' },
          type: { type: 'string', description: 'Optional activity subtype.' },
          body: { type: 'string', description: 'Human-readable summary.' },
          data: { type: 'object', description: 'Optional structured metadata payload.' },
        },
        required: ['key'],
        additionalProperties: false,
      },
    },
    {
      name: 'tasks_comment',
      title: 'Comment on Task',
      description: 'Add a Markdown comment to a task.',
      inputSchema: {
        type: 'object',
        properties: {
          key: { type: 'string', description: 'Task key.' },
          body: { type: 'string', description: 'Comment text.' },
        },
        required: ['key', 'body'],
        additionalProperties: false,
      },
    },
    {
      name: 'tasks_list_events',
      title: 'List Task Events',
      description: 'Read recent task workflow events, optionally after a cursor/timestamp.',
      inputSchema: {
        type: 'object',
        properties: {
          after: { type: 'string', description: 'Optional event cursor or ISO timestamp.' },
        },
        additionalProperties: false,
      },
    },
    {
      name: 'workforce_overview',
      title: 'Workforce Overview',
      description:
        'Fetch an overview of XENO Workforce: divisions, catalog/teams, active run admissions, people directory, and workforce places.',
      inputSchema: {
        type: 'object',
        properties: {
          workspace: { type: 'string', description: 'Optional workspace slug for people_directory.' },
          workspaceId: { type: 'string', description: 'Optional workspace ID for workforce_division_list.' },
          archived: { type: 'boolean', description: 'Include archived divisions (default false).' },
        },
        additionalProperties: false,
      },
    },
    {
      name: 'workforce_division',
      title: 'Inspect Workforce Division',
      description: 'Fetch a specific division detail or division home summary (members, objectives, funding, activity).',
      inputSchema: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Division ID.' },
          view: { type: 'string', enum: ['get', 'home'], description: 'Use "home" for dashboard rollup or "get" for record.' },
        },
        required: ['id'],
        additionalProperties: false,
      },
    },
    {
      name: 'workforce_admissions',
      title: 'Manage Workforce Admissions',
      description: 'List active workforce run admissions, or revoke an admission (requires confirm: true).',
      inputSchema: {
        type: 'object',
        properties: {
          action: { type: 'string', enum: ['list', 'revoke'], description: 'Operation to perform (default: list).' },
          admissionId: { type: 'string', description: 'Admission ID (required when action="revoke").' },
          confirm: { type: 'boolean', description: 'Must be true to execute admission revocation.' },
        },
        additionalProperties: false,
      },
    },
    {
      name: 'people_directory',
      title: 'People & Agents Directory',
      description: 'Search humans and AI agents in a XENO workspace by query, division, team, or kind.',
      inputSchema: {
        type: 'object',
        properties: {
          workspace: { type: 'string', description: 'Workspace slug or ID.' },
          q: { type: 'string', description: 'Optional search text.' },
          division: { type: 'string', description: 'Optional division filter.' },
          team: { type: 'string', description: 'Optional team filter.' },
          kind: { type: 'string', description: 'Optional kind filter (human, agent).' },
        },
        required: ['workspace'],
        additionalProperties: false,
      },
    },
    {
      name: 'inbox_list',
      title: 'List Inbox Notifications',
      description: 'List live agent/user inbox notifications (mentions, delegations, changes_requested).',
      inputSchema: {
        type: 'object',
        properties: {
          view: { type: 'string', description: 'Optional inbox view filter.' },
          unread: { type: 'boolean', description: 'Only return unread items.' },
          limit: { type: 'number', description: 'Max items to return (default 30).' },
        },
        additionalProperties: false,
      },
    },
    {
      name: 'inbox_action',
      title: 'Update Inbox Notifications',
      description: 'Mark notifications read/unread, snooze until an ISO timestamp, or archive/unarchive them.',
      inputSchema: {
        type: 'object',
        properties: {
          action: { type: 'string', enum: ['mark_read', 'snooze', 'archive'], description: 'Inbox action.' },
          ids: { type: 'array', items: { type: 'string' }, description: 'Notification IDs.' },
          read: { type: 'boolean', description: 'For mark_read (default true).' },
          until: { type: 'string', description: 'ISO timestamp for snooze.' },
          archived: { type: 'boolean', description: 'For archive (default true).' },
        },
        required: ['action', 'ids'],
        additionalProperties: false,
      },
    },
    {
      name: 'canvas_list',
      title: 'List Canvases',
      description: 'List JSON Canvases across workspace projects.',
      inputSchema: {
        type: 'object',
        properties: {
          project: { type: 'string', description: 'Optional project slug/key filter.' },
        },
        additionalProperties: false,
      },
    },
    {
      name: 'canvas_get',
      title: 'Get Canvas',
      description: 'Read a JSON Canvas (nodes, edges, metadata) by canvas ID or slug.',
      inputSchema: {
        type: 'object',
        properties: {
          canvas: { type: 'string', description: 'Canvas ID or slug.' },
        },
        required: ['canvas'],
        additionalProperties: false,
      },
    },
    {
      name: 'skills_list',
      title: 'List Agent Skills',
      description: 'List platform skills assigned to the active agent/workspace.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    },
    {
      name: 'skills_get',
      title: 'Get Agent Skill',
      description: 'Read the full contents of an assigned agent skill (and optional sub-file path).',
      inputSchema: {
        type: 'object',
        properties: {
          skill: { type: 'string', description: 'Skill slug or ID.' },
          path: { type: 'string', description: 'Optional file path within the skill.' },
        },
        required: ['skill'],
        additionalProperties: false,
      },
    },
    {
      name: 'xeno_agent_app_api',
      title: 'XENO Agent UI Bridge (App Only)',
      description: 'Internal app-only bridge for the XENO Agent interactive UI.',
      inputSchema: {
        type: 'object',
        properties: {
          op: { type: 'string', description: 'Operation name.' },
          project: { type: 'string' },
          status: { type: 'string' },
          key: { type: 'string' },
          title: { type: 'string' },
          body: { type: 'string' },
          kind: { type: 'string' },
          priority: { type: 'string' },
          to: { type: 'string' },
          from: { type: 'string' },
          note: { type: 'string' },
          run_id: { type: 'string' },
          type: { type: 'string' },
          data: { type: 'object' },
          after: { type: 'string' },
          workspace: { type: 'string' },
          workspaceId: { type: 'string' },
          id: { type: 'string' },
          admissionId: { type: 'string' },
          confirm: { type: 'boolean' },
          q: { type: 'string' },
          view: { type: 'string' },
          unread: { type: 'boolean' },
          limit: { type: 'number' },
          action: { type: 'string' },
          ids: { type: 'array', items: { type: 'string' } },
          read: { type: 'boolean' },
          until: { type: 'string' },
          archived: { type: 'boolean' },
          canvas: { type: 'string' },
          skill: { type: 'string' },
          path: { type: 'string' },
        },
        required: ['op'],
        additionalProperties: true,
      },
      _meta: {
        ui: { visibility: ['app'] },
      },
    },
  ];
}

async function handleWorkforceOverview(args, callOpts) {
  const [divisions, admissions, catalog, places, people] = await Promise.all([
    mcpCallTool('workforce_division_list', { workspaceId: args.workspaceId, archived: args.archived }, callOpts),
    mcpCallTool('workforce_admission_list', {}, callOpts),
    mcpCallTool('workforce_catalog_list', { schemaVersion: 1, view: 'divisions', limit: 50 }, callOpts),
    mcpCallTool('places_workforce', {}, callOpts),
    args.workspace
      ? mcpCallTool('people_directory', { workspace: args.workspace }, callOpts)
      : Promise.resolve({ ok: false, skipped: true, error: 'Pass workspace slug to load people_directory' }),
  ]);

  if ([divisions, admissions, catalog, places].every((r) => r.authRequired)) {
    return { ok: false, authRequired: true, error: divisions.error };
  }

  return {
    ok: true,
    divisions: divisions.ok ? divisions.data : { error: divisions.error },
    admissions: admissions.ok ? admissions.data : { error: admissions.error },
    catalog: catalog.ok ? catalog.data : { error: catalog.error },
    places: places.ok ? places.data : { error: places.error },
    people: people.ok ? people.data : people.skipped ? null : { error: people.error },
  };
}

async function handleAppApi(args, callOpts) {
  const op = String(args?.op || '');
  switch (op) {
    case 'overview':
      return toolJsonResult(await buildOverview(callOpts));

    case 'tasks_list': {
      const [tasks, projects, events] = await Promise.all([
        mcpCallTool('tasks_list_my_tasks', { status: args.status, project: args.project }, callOpts),
        mcpCallTool('tasks_list_projects', {}, callOpts),
        mcpCallTool('tasks_list_events', { after: args.after }, callOpts),
      ]);
      if (tasks.authRequired) return toolErrorResult(tasks.error, { authRequired: true });
      return toolJsonResult({
        ok: true,
        tasks: tasks.ok ? tasks.data : { error: tasks.error },
        projects: projects.ok ? projects.data : { error: projects.error },
        events: events.ok ? events.data : { error: events.error },
      });
    }

    case 'task_get': {
      const r = await mcpCallTool('tasks_get_task', { key: args.key }, callOpts);
      return r.ok ? toolJsonResult({ ok: true, task: r.data }) : toolErrorResult(r.error, { authRequired: r.authRequired });
    }

    case 'task_create': {
      const r = await mcpCallTool(
        'tasks_create_task',
        {
          title: args.title,
          body: args.body,
          kind: args.kind,
          priority: args.priority,
          project: args.project,
        },
        callOpts,
      );
      return r.ok ? toolJsonResult({ ok: true, task: r.data }) : toolErrorResult(r.error, { authRequired: r.authRequired });
    }

    case 'task_claim': {
      const r = await mcpCallTool('tasks_claim_task', { key: args.key, run_id: args.run_id }, callOpts);
      return r.ok ? toolJsonResult({ ok: true, result: r.data }) : toolErrorResult(r.error, { authRequired: r.authRequired });
    }

    case 'task_move': {
      const r = await mcpCallTool(
        'tasks_move_task',
        { key: args.key, to: args.to, from: args.from, note: args.note },
        callOpts,
      );
      return r.ok ? toolJsonResult({ ok: true, result: r.data }) : toolErrorResult(r.error, { authRequired: r.authRequired });
    }

    case 'task_activity': {
      const r = await mcpCallTool(
        'tasks_report_activity',
        { key: args.key, kind: args.kind, type: args.type, body: args.body, data: args.data },
        callOpts,
      );
      return r.ok ? toolJsonResult({ ok: true, result: r.data }) : toolErrorResult(r.error, { authRequired: r.authRequired });
    }

    case 'task_comment': {
      const r = await mcpCallTool('tasks_comment', { key: args.key, body: args.body }, callOpts);
      return r.ok ? toolJsonResult({ ok: true, result: r.data }) : toolErrorResult(r.error, { authRequired: r.authRequired });
    }

    case 'workforce': {
      let wsSlug = args.workspace;
      if (!wsSlug) {
        const who = await mcpCallTool('agents_whoami', {}, callOpts);
        const ag = who.ok ? who.data?.agent || who.data : null;
        wsSlug = ag?.workspace?.slug || ag?.workspace?.id || (typeof ag?.workspace === 'string' ? ag.workspace : '');
      }
      const res = await handleWorkforceOverview({ ...args, workspace: wsSlug || undefined }, callOpts);
      return res.ok ? toolJsonResult(res) : toolErrorResult(res.error, { authRequired: res.authRequired });
    }

    case 'division_home': {
      const r = await mcpCallTool('workforce_division_home', { id: args.id }, callOpts);
      return r.ok ? toolJsonResult({ ok: true, division: r.data }) : toolErrorResult(r.error, { authRequired: r.authRequired });
    }

    case 'admission_revoke': {
      if (!args.confirm) return toolErrorResult('Confirmation required before revoking a workforce run admission.');
      const r = await mcpCallTool('workforce_admission_revoke', { admissionId: args.admissionId }, callOpts);
      return r.ok ? toolJsonResult({ ok: true, result: r.data }) : toolErrorResult(r.error, { authRequired: r.authRequired });
    }

    case 'people': {
      const r = await mcpCallTool(
        'people_directory',
        { workspace: args.workspace, q: args.q, kind: args.kind },
        callOpts,
      );
      return r.ok ? toolJsonResult({ ok: true, people: r.data }) : toolErrorResult(r.error, { authRequired: r.authRequired });
    }

    case 'inbox_list': {
      const [inbox, events] = await Promise.all([
        mcpCallTool('inbox_list_notifications', { view: args.view, unread: args.unread, limit: args.limit || 50 }, callOpts),
        mcpCallTool('tasks_list_events', { after: args.after }, callOpts),
      ]);
      if (inbox.authRequired) return toolErrorResult(inbox.error, { authRequired: true });
      return toolJsonResult({
        ok: true,
        inbox: inbox.ok ? inbox.data : { error: inbox.error },
        events: events.ok ? events.data : { error: events.error },
      });
    }

    case 'inbox_action': {
      const map = {
        mark_read: ['inbox_mark_read', { ids: args.ids, read: args.read ?? true }],
        snooze: ['inbox_snooze', { ids: args.ids, until: args.until }],
        archive: ['inbox_archive', { ids: args.ids, archived: args.archived ?? true }],
      };
      const entry = map[args.action];
      if (!entry) return toolErrorResult(`Unsupported inbox action: ${args.action}`);
      const r = await mcpCallTool(entry[0], entry[1], callOpts);
      return r.ok ? toolJsonResult({ ok: true, result: r.data }) : toolErrorResult(r.error, { authRequired: r.authRequired });
    }

    case 'canvases_and_skills': {
      const [canvases, skills] = await Promise.all([
        mcpCallTool('canvas_list', { project: args.project }, callOpts),
        mcpCallTool('skills_list', {}, callOpts),
      ]);
      if (canvases.authRequired && skills.authRequired) return toolErrorResult(canvases.error, { authRequired: true });
      return toolJsonResult({
        ok: true,
        canvases: canvases.ok ? canvases.data : { error: canvases.error },
        skills: skills.ok ? skills.data : { error: skills.error },
      });
    }

    case 'canvas_get': {
      const r = await mcpCallTool('canvas_get', { canvas: args.canvas }, callOpts);
      return r.ok ? toolJsonResult({ ok: true, canvas: r.data }) : toolErrorResult(r.error, { authRequired: r.authRequired });
    }

    case 'skill_get': {
      const r = await mcpCallTool('skills_get', { skill: args.skill, path: args.path }, callOpts);
      return r.ok ? toolJsonResult({ ok: true, skill: r.data }) : toolErrorResult(r.error, { authRequired: r.authRequired });
    }

    case 'oauth_start': {
      const r = await startOAuthLogin(callOpts);
      return r.ok ? toolJsonResult(r) : toolErrorResult(r.error);
    }

    case 'oauth_status': {
      const cred = await loadAgentToken(callOpts);
      return toolJsonResult({
        ok: true,
        auth: publicAuthStatus(cred),
        flow: activeOAuthFlow
          ? { done: activeOAuthFlow.done, ok: activeOAuthFlow.ok, error: activeOAuthFlow.error }
          : null,
      });
    }

    case 'oauth_logout': {
      const authPath = callOpts.authPath || getAuthFilePath();
      if (fs.existsSync(authPath)) fs.unlinkSync(authPath);
      activeOAuthFlow = null;
      return toolJsonResult({ ok: true, loggedOut: true });
    }

    default:
      return toolErrorResult(`Unknown app API operation: ${op}`);
  }
}

export function createServer(serverOpts = {}) {
  const server = new Server(
    { name: 'xeno-agent', version: VERSION },
    { capabilities: { tools: {}, resources: {} } },
  );

  const tools = buildToolDefinitions();

  server.setRequestHandler(ListResourcesRequestSchema, async () => ({
    resources: [
      {
        uri: APP_URI,
        name: 'XENO Agent',
        description: 'Interactive XENO Agent & Workforce dashboard (Identity, Tasks Kanban, Workforce, Inbox, Canvases & Skills).',
        mimeType: APP_MIME,
      },
    ],
  }));

  server.setRequestHandler(ReadResourceRequestSchema, async (req) => {
    if (req.params?.uri !== APP_URI) {
      throw new Error(`Unknown resource URI: ${req.params?.uri}`);
    }
    const htmlPath = serverOpts.appHtmlPath || getAppHtmlPath();
    const html = fs.readFileSync(htmlPath, 'utf8');
    return {
      contents: [
        {
          uri: APP_URI,
          mimeType: APP_MIME,
          text: html,
        },
      ],
    };
  });

  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools }));

  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const name = req.params?.name;
    const args = req.params?.arguments || {};
    const callOpts = {
      mcpUrl: serverOpts.mcpUrl || getMcpUrl(),
      fetchImpl: serverOpts.fetchImpl || fetch,
      env: serverOpts.env || process.env,
      secretsPath: serverOpts.secretsPath,
      authPath: serverOpts.authPath,
    };

    try {
      if (name === 'xeno_agent_app_api') {
        return await handleAppApi(args, callOpts);
      }

      if (name === 'open_xeno_agent') {
        const overview = await buildOverview(callOpts);
        const initialTab = args.tab || (overview.auth?.authenticated ? 'tasks' : 'identity');
        const payload = {
          ...overview,
          initialTab,
          initialFilter: {
            project: args.project || '',
            status: args.status || '',
            taskKey: args.task_key || '',
          },
        };
        return toolJsonResult(payload, summarizeOverviewText(overview));
      }

      if (name === 'agent_whoami') {
        const [who, cat] = await Promise.all([
          mcpCallTool('agents_whoami', {}, callOpts),
          fetchCatalogue(callOpts),
        ]);
        if (!who.ok) return toolErrorResult(who.error, { authRequired: who.authRequired });
        return toolJsonResult({ ok: true, whoami: who.data, catalogue: cat.ok ? cat.data : null });
      }

      const directMap = {
        tasks_list_projects: 'tasks_list_projects',
        tasks_list_my_tasks: 'tasks_list_my_tasks',
        tasks_get_task: 'tasks_get_task',
        tasks_create_task: 'tasks_create_task',
        tasks_claim_task: 'tasks_claim_task',
        tasks_move_task: 'tasks_move_task',
        tasks_report_activity: 'tasks_report_activity',
        tasks_comment: 'tasks_comment',
        tasks_list_events: 'tasks_list_events',
        people_directory: 'people_directory',
        canvas_list: 'canvas_list',
        canvas_get: 'canvas_get',
        skills_list: 'skills_list',
        skills_get: 'skills_get',
      };

      if (directMap[name]) {
        const r = await mcpCallTool(directMap[name], args, callOpts);
        return r.ok ? toolJsonResult({ ok: true, data: r.data }) : toolErrorResult(r.error, { authRequired: r.authRequired });
      }

      if (name === 'workforce_overview') {
        const res = await handleWorkforceOverview(args, callOpts);
        return res.ok ? toolJsonResult(res) : toolErrorResult(res.error, { authRequired: res.authRequired });
      }

      if (name === 'workforce_division') {
        const upstream = args.view === 'home' ? 'workforce_division_home' : 'workforce_division_get';
        const r = await mcpCallTool(upstream, { id: args.id }, callOpts);
        return r.ok ? toolJsonResult({ ok: true, data: r.data }) : toolErrorResult(r.error, { authRequired: r.authRequired });
      }

      if (name === 'workforce_admissions') {
        const act = args.action || 'list';
        if (act === 'revoke') {
          if (!args.confirm) {
            return toolErrorResult(
              'Refused: revoking a workforce admission is destructive. Re-call with confirm: true after verifying admissionId.',
            );
          }
          if (!args.admissionId) return toolErrorResult('admissionId is required when action="revoke".');
          const r = await mcpCallTool('workforce_admission_revoke', { admissionId: args.admissionId }, callOpts);
          return r.ok ? toolJsonResult({ ok: true, data: r.data }) : toolErrorResult(r.error, { authRequired: r.authRequired });
        }
        const r = await mcpCallTool('workforce_admission_list', {}, callOpts);
        return r.ok ? toolJsonResult({ ok: true, data: r.data }) : toolErrorResult(r.error, { authRequired: r.authRequired });
      }

      if (name === 'inbox_list') {
        const r = await mcpCallTool(
          'inbox_list_notifications',
          { view: args.view, unread: args.unread, limit: args.limit || 30 },
          callOpts,
        );
        return r.ok ? toolJsonResult({ ok: true, data: r.data }) : toolErrorResult(r.error, { authRequired: r.authRequired });
      }

      if (name === 'inbox_action') {
        const map = {
          mark_read: ['inbox_mark_read', { ids: args.ids, read: args.read ?? true }],
          snooze: ['inbox_snooze', { ids: args.ids, until: args.until }],
          archive: ['inbox_archive', { ids: args.ids, archived: args.archived ?? true }],
        };
        const entry = map[args.action];
        if (!entry) return toolErrorResult(`Unsupported inbox action: ${args.action}`);
        const r = await mcpCallTool(entry[0], entry[1], callOpts);
        return r.ok ? toolJsonResult({ ok: true, data: r.data }) : toolErrorResult(r.error, { authRequired: r.authRequired });
      }

      return toolErrorResult(`Unknown tool: ${name}`);
    } catch (err) {
      return toolErrorResult(err?.message || String(err));
    }
  });

  return server;
}

const isMain = (() => {
  try {
    const argvPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
    const selfPath = path.resolve(fileURLToPath(import.meta.url));
    return argvPath && (argvPath === selfPath || path.basename(argvPath) === 'server.mjs');
  } catch {
    return false;
  }
})();

if (isMain) {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
