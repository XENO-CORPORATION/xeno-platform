/**
 * /api/v2/acp/* and /api/account/acp-bridges/* — XENO ACP Platform Bridge routes.
 * Contract: XENO ACP PLATFORM BRIDGE - SPEC.md (LOCKED 2026-12-14).
 *
 *   /api/v2/acp/* (DPoP-bound, scope `acp:connect` — used by XENO Hub & xeno-acp CLI):
 *     GET/POST/PATCH/DELETE /installations (and /bridges aliases)
 *     GET /turns/:turnId
 *
 *   /api/account/acp-bridges/* (Web session — used by xenosystem.ai Chat, Agents, Account Settings):
 *     GET    /                         list the signed-in user's connected ACP hosts + providers + disclosures
 *     PATCH  /:id                      enable/disable or rename own ACP host
 *     DELETE /:id                      permanently revoke own ACP host (closes WS + fails active turns)
 *     POST   /turns                    start and stream (SSE) a Direct ACP UI turn (€0 credits, 1:1 owner)
 *     POST   /turns/:turnId/permission answer an interactive permission prompt on own live turn
 *     POST   /turns/:turnId/cancel     cancel own live turn
 *
 * Never exposes `/v1/chat/completions` or any raw model proxy endpoint.
 */
import express from 'express';
import rateLimit from 'express-rate-limit';
import { installationRoutes } from './browserRelayRoutes.js';
import * as installations from '../services/browserInstallations.js';
import * as relay from '../services/browserRelay.js';
import * as acpRelay from '../services/acpRelay.js';
import { RELAY_SURFACES } from '../utils/browserRelayProtocol.js';
import { AcpComplianceError, ACP_PROVIDER_DISCLOSURES } from '../utils/acpComplianceShield.js';
import { recordSecurityEventTransactional, EVENTS } from '../services/securityEvents.js';
import { mintPersonalAcpMcpToken } from '../utils/oidcProvider.js';
import { acceptedSiteOrigins, issuer } from '../config/hosts.js';
import * as tasks from '../services/xenoTasks.js';
import * as creds from '../services/workspaceCredentials.js';
import { personalWorkspace } from '../services/workforceDivisions.js';
import * as agentCloudRuns from '../services/agentCloudRuns.js';

const mutateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { ip: false },
  message: { error: { code: 'rate_limited', message: 'Too many ACP host updates. Try again shortly.' } },
  keyGenerator: (req) => `acp-relay:user:${req.user?.id || 'anon'}`,
});

const turnLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { ip: false },
  message: { error: { code: 'rate_limited', message: 'Too many ACP turns started. Slow down briefly.' } },
  keyGenerator: (req) => `acp-turns:user:${req.user?.id || 'anon'}`,
});

function sendError(res, e) {
  if (e instanceof AcpComplianceError) {
    return res.status(e.status).json({
      error: { code: e.code, message: e.message, ...(e.details ? { details: e.details } : {}) },
    });
  }
  if (e instanceof installations.InstallationError) {
    return res.status(e.status).json({ error: { code: e.code, message: e.message } });
  }
  if (e instanceof agentCloudRuns.AgentRunError) {
    return res.status(e.status).json({ error: { code: e.code, message: e.message } });
  }
  console.error(`[acp-relay] unhandled (${e?.code || 'error'})`);
  return res.status(500).json({ error: { code: 'PLATFORM_ERROR', message: 'The ACP request failed.' } });
}

/**
 * DPoP-bound device router mounted at `/api/v2/acp`.
 * Reuses `installationRoutes(RELAY_SURFACES.acp)` and adds `/bridges` aliases for ergonomic CLI/Hub calls.
 */
export const acpRelayRoutes = express.Router();
const baseAcpInstallations = installationRoutes(RELAY_SURFACES.acp);

// Rewrite `/bridges...` to `/installations...` so both `/api/v2/acp/installations` and `/api/v2/acp/bridges` work identically.
acpRelayRoutes.use((req, res, next) => {
  if (req.url === '/bridges' || req.url.startsWith('/bridges?') || req.url.startsWith('/bridges/')) {
    req.url = req.url.replace(/^\/bridges/, '/installations');
  }
  if (req.method === 'POST' || req.method === 'PATCH' || req.method === 'DELETE') {
    res.on('finish', () => {
      if (res.statusCode >= 200 && res.statusCode < 300 && req.user?.id && req.db) {
        acpRelay.notifyUserBridgesChanged(req.db, req.user.id).catch(() => {});
      }
    });
  }
  next();
});

function resolvePublicOrigin(req) {
  const origins = acceptedSiteOrigins();
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  const secure = `https://${host}`;
  const here = `${proto}://${host}`;
  return origins.includes(secure) ? secure : origins.includes(here) ? here : (origins.find((o) => o.startsWith('https://')) || issuer());
}

/**
 * POST /api/v2/acp/mcp-token — Mint a scoped `xeno-workspace` MCP token for the user's own
 * Personal ACP bridge so sandboxed harnesses work on XENO Platform (`/api/mcp`) instead of local PC files.
 * Strictly requires DPoP-bound `acp:connect` sign-in.
 */
acpRelayRoutes.post('/mcp-token', mutateLimiter, async (req, res) => {
  try {
    if (!req.auth?.dpopJkt) {
      return res.status(403).json({ error: { code: 'dpop_bound_required', message: RELAY_SURFACES.acp.signIn } });
    }
    const scopes = String(req.auth?.scope || '').split(/\s+/);
    if (!scopes.includes(RELAY_SURFACES.acp.scope)) {
      return res.status(403).json({ error: { code: 'INSUFFICIENT_SCOPE', message: `This sign-in was not granted ${RELAY_SURFACES.acp.scope}.` } });
    }
    const minted = await mintPersonalAcpMcpToken(req.db, { userId: req.user.id });
    // Keep the owner's `XENO Personal ACP` chat agent linked to their accessible projects & personal workspace caps.
    const synced = await tasks.syncPersonalAcpOwnerProjects(req.db, req.user.id).catch(() => null);
    if (synced?.agentUserId) {
      const wsId = await personalWorkspace(req.db, req.user.id).catch(() => null);
      if (wsId) {
        const capNames = creds.capabilitiesForScopes(String(minted.scope || '').split(/\s+/));
        if (capNames.length) await creds.grant(req.db, synced.agentUserId, wsId, capNames).catch(() => {});
      }
    }
    const origin = resolvePublicOrigin(req);
    return res.json({
      url: `${origin}/api/mcp`,
      token: minted.token,
      expiresIn: minted.expiresIn,
      scope: minted.scope,
      clientId: minted.clientId,
      syncedProjects: synced ? synced.syncedCount : 0,
    });
  } catch (e) {
    return sendError(res, e);
  }
});

/**
 * POST /api/v2/acp/runs/:runRef/mcp-token — One-time per-run `xtk_` MCP credential for a Personal ACP
 * Platform Agent run. Issued ONCE when the owner's local ACP host starts executing `runRef`, strictly
 * scoped to the Platform Agent's own identity (`agt_...`) and revoked immediately when the run ends.
 */
acpRelayRoutes.post('/runs/:runRef/mcp-token', mutateLimiter, async (req, res) => {
  try {
    if (!req.auth?.dpopJkt) {
      return res.status(403).json({ error: { code: 'dpop_bound_required', message: RELAY_SURFACES.acp.signIn } });
    }
    const scopes = String(req.auth?.scope || '').split(/\s+/);
    if (!scopes.includes(RELAY_SURFACES.acp.scope)) {
      return res.status(403).json({ error: { code: 'INSUFFICIENT_SCOPE', message: `This sign-in was not granted ${RELAY_SURFACES.acp.scope}.` } });
    }
    const issued = await agentCloudRuns.issuePersonalAcpRunCredential(req.db, {
      ownerUserId: req.user.id,
      runRef: req.params.runRef,
    });
    const origin = resolvePublicOrigin(req);
    res.set('cache-control', 'no-store');
    return res.json({
      url: `${origin}/api/mcp`,
      token: issued.token,
      expiresAt: issued.expiresAt,
      agentId: issued.agentId,
    });
  } catch (e) {
    return sendError(res, e);
  }
});

acpRelayRoutes.use(baseAcpInstallations);

/**
 * Account / Web UI router mounted at `/api/account/acp-bridges`.
 * Authenticated by the person's normal web session; strictly scoped to `req.user.id`.
 */
export const accountAcpRouter = express.Router();

accountAcpRouter.get('/', async (req, res) => {
  try {
    const bridges = await acpRelay.listUserAcpBridges(req.db, req.user.id);
    res.json({
      bridges,
      disclosures: ACP_PROVIDER_DISCLOSURES,
      compliance: {
        model: 'personal_1to1_zero_custody',
        creditCost: 0,
        allowedExecutionModes: ['direct_ui', 'subagent_tool'],
      },
    });
  } catch (e) {
    sendError(res, e);
  }
});

/**
 * GET /api/account/acp-bridges/stream — Real-time Server-Sent Events stream of the signed-in user's
 * personal ACP hosts (backed by Postgres LISTEN/NOTIFY across all backend replicas).
 */
accountAcpRouter.get('/stream', async (req, res) => {
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  let closed = false;
  let inFlight = false;
  let dirty = false;
  let lastPayload = '';
  let hasOnline = false;

  const pushSnapshot = async () => {
    if (closed || res.writableEnded) return;
    if (inFlight) { dirty = true; return; }
    inFlight = true;
    try {
      const bridges = await acpRelay.listUserAcpBridges(req.db, req.user.id);
      if (closed || res.writableEnded) return;
      hasOnline = bridges.some((b) => b.connected);
      const payloadObj = {
        bridges,
        disclosures: ACP_PROVIDER_DISCLOSURES,
        compliance: {
          model: 'personal_1to1_zero_custody',
          creditCost: 0,
          allowedExecutionModes: ['direct_ui', 'subagent_tool'],
        },
      };
      // Deduplicate on meaningful state (ignore heartbeat lastSeenAt jitter while already connected).
      const dedupeKey = JSON.stringify(bridges.map((b) => ({
        id: b.id,
        label: b.label,
        os: b.os,
        enabled: b.enabled,
        connected: b.connected,
        bridgeVersion: b.bridgeVersion,
        lastSeenAt: b.connected ? 'live' : b.lastSeenAt,
        providers: b.providers,
      })));
      if (dedupeKey !== lastPayload) {
        lastPayload = dedupeKey;
        res.write(`event: bridges\ndata: ${JSON.stringify(payloadObj)}\n\n`);
      }
    } catch {
      // Transient DB error — next trigger or keepalive reconcile retries cleanly.
    } finally {
      inFlight = false;
      if (dirty && !closed && !res.writableEnded) {
        dirty = false;
        void pushSnapshot();
      }
    }
  };

  const unsubscribe = acpRelay.subscribeUserBridges(req.db, req.user.id, () => {
    void pushSnapshot();
  });

  const keepalive = setInterval(() => {
    if (closed || res.writableEnded) return;
    res.write(': keepalive\n\n');
    // Reconcile online status if a connected host dropped silently without a clean WS close.
    if (hasOnline) void pushSnapshot();
  }, 15_000);
  if (typeof keepalive.unref === 'function') keepalive.unref();

  req.on('close', () => {
    closed = true;
    clearInterval(keepalive);
    unsubscribe();
  });

  await pushSnapshot();
});

accountAcpRouter.patch('/:id', mutateLimiter, async (req, res) => {
  try {
    const patchBody = {};
    if (typeof req.body?.enabled === 'boolean') patchBody.enabled = req.body.enabled;
    if (typeof req.body?.label === 'string') patchBody.label = req.body.label;
    const { installation } = await installations.patch(req.db, req.user.id, req.params.id, patchBody, 'acp');
    if (installation.enabled === false) {
      await relay.disconnect(req.db, req.params.id, 'turned_off', RELAY_SURFACES.acp.off, RELAY_SURFACES.acp.off).catch(() => {});
      await acpRelay.failActiveTurns(req.db, req.params.id, 'turned_off', RELAY_SURFACES.acp.off).catch(() => {});
    }
    await acpRelay.notifyUserBridgesChanged(req.db, req.user.id).catch(() => {});
    res.json({
      bridge: { id: installation.id, label: installation.label, enabled: installation.enabled },
    });
  } catch (e) {
    sendError(res, e);
  }
});

accountAcpRouter.delete('/:id', mutateLimiter, async (req, res) => {
  try {
    const out = await installations.remove(req.db, req.user.id, req.params.id, 'acp');
    await relay.revoke(req.db, req.params.id).catch(() => {});
    await acpRelay.failActiveTurns(req.db, req.params.id, 'revoked', 'This ACP host was removed from your XENO account.').catch(() => {});
    await recordSecurityEventTransactional(req.db, EVENTS.ACP_BRIDGE_REVOKED, {
      userId: req.user.id,
      req,
      metadata: { installationId: out.id, via: 'account', surface: 'acp' },
    }).catch(() => {});
    await acpRelay.notifyUserBridgesChanged(req.db, req.user.id).catch(() => {});
    res.json(out);
  } catch (e) {
    sendError(res, e);
  }
});

/**
 * POST /api/account/acp-bridges/turns — Direct ACP UI streaming turn (SSE, €0 credits).
 * Strictly enforces `executionMode: 'direct_ui'` (never raw proxy) and `actorUserId === bridge.user_id`.
 */
accountAcpRouter.post('/turns', turnLimiter, async (req, res) => {
  const {
    bridgeId,
    providerId,
    modelId = null,
    surface = 'chat',
    conversationId = null,
    projectId = null,
    workspaceScope = 'platform_only',
    prompt,
    history = null,
    executionMode = 'direct_ui',
  } = req.body || {};

  // Reject anything trying to use this route in a forbidden mode (e.g., raw_proxy) before opening SSE.
  let started;
  try {
    if (!bridgeId || typeof bridgeId !== 'string') {
      throw new AcpComplianceError('invalid_bridge', 'bridgeId is required.', 400);
    }
    started = await acpRelay.startTurn(req.db, {
      actorUserId: req.user.id,
      installationId: bridgeId,
      providerId,
      modelId,
      executionMode,
      surface,
      conversationId,
      prompt,
      history,
      mcpConfigHint: {
        workspaceScope: workspaceScope === 'local_pc' ? 'local_pc' : 'platform_only',
        platformSurface: surface,
        ...(typeof projectId === 'string' && projectId.trim() ? { projectId: projectId.trim().slice(0, 128) } : {}),
      },
    });
  } catch (e) {
    if (e instanceof AcpComplianceError && e.details?.guard === 'tos_guard_violation') {
      await recordSecurityEventTransactional(req.db, EVENTS.ACP_COMPLIANCE_BLOCKED, {
        userId: req.user.id,
        req,
        metadata: { code: e.code, kind: e.details.kind || 'unknown' },
      }).catch(() => {});
    }
    return sendError(res, e);
  }

  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const abortController = new AbortController();
  let closed = false;
  const writeSse = (obj) => {
    if (closed || res.writableEnded) return;
    res.write(`data: ${JSON.stringify(obj)}\n\n`);
  };
  const keepalive = setInterval(() => {
    if (!closed && !res.writableEnded) res.write(': keepalive\n\n');
  }, 15_000);
  if (typeof keepalive.unref === 'function') keepalive.unref();

  req.on('close', () => {
    if (!res.writableEnded) {
      closed = true;
      abortController.abort();
    }
  });

  writeSse({
    type: 'acp_turn_started',
    turnId: started.turnId,
    bridgeId: started.bridgeId,
    bridgeLabel: started.bridgeLabel,
    providerId: started.provider.providerId,
    displayName: started.provider.displayName,
    complianceMode: started.provider.complianceMode,
    creditCost: 0,
  });

  try {
    for await (const ev of acpRelay.streamTurnEvents(req.db, {
      actorUserId: req.user.id,
      turnId: started.turnId,
      signal: abortController.signal,
    })) {
      if (closed) break;
      writeSse({
        type: ev.eventType,
        seq: ev.seq,
        turnId: started.turnId,
        ...(ev.payload && typeof ev.payload === 'object' ? ev.payload : { data: ev.payload }),
      });
    }
  } catch (e) {
    if (!closed) {
      writeSse({
        type: 'error',
        turnId: started.turnId,
        code: e?.code || 'stream_failed',
        message: e?.message || 'ACP stream interrupted.',
      });
    }
  } finally {
    clearInterval(keepalive);
    if (!res.writableEnded) {
      res.write('data: [DONE]\n\n');
      res.end();
    }
  }
});

/** POST /api/account/acp-bridges/turns/:turnId/permission — interactive allow/deny on own turn. */
accountAcpRouter.post('/turns/:turnId/permission', mutateLimiter, async (req, res) => {
  try {
    const out = await acpRelay.respondPermission(req.db, {
      actorUserId: req.user.id,
      turnId: req.params.turnId,
      permissionId: req.body?.permissionId,
      decision: req.body?.decision,
      optionId: typeof req.body?.optionId === 'string' ? req.body.optionId : null,
    });
    res.json(out);
  } catch (e) {
    sendError(res, e);
  }
});

/** POST /api/account/acp-bridges/turns/:turnId/cancel — cancel own live turn. */
accountAcpRouter.post('/turns/:turnId/cancel', mutateLimiter, async (req, res) => {
  try {
    const out = await acpRelay.cancelTurn(req.db, {
      actorUserId: req.user.id,
      turnId: req.params.turnId,
      reason: typeof req.body?.reason === 'string' ? req.body.reason : 'user_cancelled',
    });
    res.json(out);
  } catch (e) {
    sendError(res, e);
  }
});
