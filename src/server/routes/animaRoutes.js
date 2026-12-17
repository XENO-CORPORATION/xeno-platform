/**
 * animaRoutes.js — /api/v2/anima/* HTTP routes for the XENO Anima 24/7 Runtime.
 *
 * Mounted behind databaseMiddleware + authMiddleware + requireDpopIfBound + requireActivated.
 * Enforces human-actor-only access (fail-closed) and delegates all queries to animaService.js,
 * which strictly scopes every operation to `req.owner`.
 */
import express from 'express';
import { resolvePrincipal, assertPrincipalUsable, AgentIdentityError } from '../services/agentIdentity.js';
import * as anima from '../services/animaService.js';
import { listAnimaAvailableModels } from '../services/animaEngine.js';

const router = express.Router();

/** Fail-closed human actor check: an agent or service token cannot manage Anima instances. */
async function requireHumanOwner(req, res, next) {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ success: false, error: 'Authentication required', code: 'not_signed_in' });
    }
    const principal = await resolvePrincipal(req.db, req.user.id);
    assertPrincipalUsable(principal);
    if (principal.kind !== 'human') {
      return res.status(403).json({
        success: false,
        error: 'Only a signed-in person can manage XENO Anima',
        code: 'human_only',
      });
    }
    req.owner = String(principal.id);
    return next();
  } catch (error) {
    if (error instanceof AgentIdentityError) {
      return res.status(error.statusCode || 403).json({ success: false, error: error.message, code: error.code });
    }
    return res.status(403).json({ success: false, error: 'Not allowed', code: 'not_allowed' });
  }
}

const handled = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    if (error instanceof anima.AnimaError) {
      return res.status(error.status).json({
        success: false,
        error: error.message,
        code: error.code,
        ...(error.details ? { details: error.details } : {}),
      });
    }
    console.error('[anima]', error);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
};

router.use(requireHumanOwner);

// ── Minds ─────────────────────────────────────────────────────────────────────
router.get('/minds', handled(async (req, res) => {
  const workspaceId = req.query.workspace ? String(req.query.workspace) : null;
  const includeArchived = req.query.archived === '1' || req.query.archived === 'true';
  const minds = await anima.listMinds(req.db, req.owner, { workspaceId, includeArchived });
  res.json({ success: true, minds });
}));

router.post('/minds', handled(async (req, res) => {
  const mind = await anima.createMindInstance(req.db, req.owner, req.body || {});
  res.status(201).json({ success: true, mind });
}));

router.get('/minds/:id', handled(async (req, res) => {
  const mind = await anima.getMind(req.db, req.owner, req.params.id);
  res.json({ success: true, mind });
}));

router.patch('/minds/:id', handled(async (req, res) => {
  const mind = await anima.updateMindInstance(req.db, req.owner, req.params.id, req.body || {});
  res.json({ success: true, mind });
}));

router.delete('/minds/:id', handled(async (req, res) => {
  const out = await anima.deleteMindInstance(req.db, req.owner, req.params.id);
  res.json({ success: true, ...out });
}));

// ── Triggers (24/7 Schedule & Heartbeats) ─────────────────────────────────────
router.get('/minds/:id/triggers', handled(async (req, res) => {
  const triggers = await anima.listTriggers(req.db, req.owner, req.params.id);
  res.json({ success: true, triggers });
}));

router.post('/minds/:id/triggers', handled(async (req, res) => {
  const trigger = await anima.createTrigger(req.db, req.owner, req.params.id, req.body || {});
  res.status(201).json({ success: true, trigger });
}));

router.patch('/minds/:id/triggers/:triggerId', handled(async (req, res) => {
  const trigger = await anima.updateTrigger(req.db, req.owner, req.params.id, req.params.triggerId, req.body || {});
  res.json({ success: true, trigger });
}));

router.delete('/minds/:id/triggers/:triggerId', handled(async (req, res) => {
  const out = await anima.deleteTrigger(req.db, req.owner, req.params.id, req.params.triggerId);
  res.json({ success: true, ...out });
}));

// ── Channels (XENO Comms, Telegram, Webhook) ──────────────────────────────────
router.get('/minds/:id/channels', handled(async (req, res) => {
  const channels = await anima.listChannels(req.db, req.owner, req.params.id);
  res.json({ success: true, channels });
}));

router.post('/minds/:id/channels', handled(async (req, res) => {
  res.set('cache-control', 'no-store');
  const out = await anima.createChannel(req.db, req.owner, req.params.id, req.body || {});
  res.status(201).json({ success: true, ...out });
}));

router.delete('/minds/:id/channels/:channelId', handled(async (req, res) => {
  const out = await anima.deleteChannel(req.db, req.owner, req.params.id, req.params.channelId);
  res.json({ success: true, ...out });
}));

// ── Wake & Run History ────────────────────────────────────────────────────────
router.post('/minds/:id/wake', handled(async (req, res) => {
  const body = req.body || {};
  const out = await anima.enqueueWake(req.db, req.owner, req.params.id, {
    prompt: body.prompt || 'Check in on your current goals and report status.',
    triggerId: body.triggerId || null,
    dedupeKey: body.dedupeKey || null,
    sourceKind: body.sourceKind || 'manual',
    payload: body.payload || {},
    overlapPolicy: body.overlapPolicy || 'allow',
  });
  res.status(out.queued ? 201 : 200).json({ success: true, ...out });
}));

router.get('/minds/:id/runs', handled(async (req, res) => {
  const runs = await anima.listRuns(req.db, req.owner, req.params.id, { limit: req.query.limit });
  res.json({ success: true, runs });
}));

// ── Soul Entries (Memories & Earned Skills) ───────────────────────────────────
router.get('/minds/:id/soul/entries', handled(async (req, res) => {
  const entries = await anima.listSoulEntries(req.db, req.owner, req.params.id, {
    kind: req.query.kind ? String(req.query.kind) : null,
    state: req.query.state ? String(req.query.state) : null,
    query: req.query.q ? String(req.query.q) : null,
  });
  res.json({ success: true, entries });
}));

router.post('/minds/:id/soul/entries', handled(async (req, res) => {
  const out = await anima.createSoulEntry(req.db, req.owner, req.params.id, req.body || {});
  res.status(201).json({ success: true, ...out });
}));

router.patch('/minds/:id/soul/entries/:entryId', handled(async (req, res) => {
  const out = await anima.updateSoulEntry(req.db, req.owner, req.params.id, req.params.entryId, req.body || {});
  res.json({ success: true, ...out });
}));

router.delete('/minds/:id/soul/entries/:entryId', handled(async (req, res) => {
  const out = await anima.deleteSoulEntry(req.db, req.owner, req.params.id, req.params.entryId);
  res.json({ success: true, ...out });
}));

// ── Export (.xanima canonical bundle) ─────────────────────────────────────────
router.get('/minds/:id/export', handled(async (req, res) => {
  res.set('cache-control', 'no-store');
  const out = await anima.exportAnimaBundle(req.db, req.owner, req.params.id);
  res.json({ success: true, ...out });
}));

// ── Live Models, Engines & MCP Catalog ────────────────────────────────────────
router.get('/models', handled(async (req, res) => {
  res.set('cache-control', 'no-store');
  const catalog = await listAnimaAvailableModels(req.db, req.owner);
  res.json({ success: true, ...catalog });
}));

// ── Human-in-the-Loop Approvals ───────────────────────────────────────────────
router.get('/approvals', handled(async (req, res) => {
  const approvals = await anima.listApprovals(req.db, req.owner, {
    animaId: req.query.animaId ? String(req.query.animaId) : null,
    state: req.query.state ? String(req.query.state) : 'pending',
    limit: req.query.limit,
  });
  res.json({ success: true, approvals });
}));

router.post('/approvals/:approvalId/decide', handled(async (req, res) => {
  const out = await anima.decideApproval(req.db, req.owner, req.params.approvalId, {
    decision: req.body?.decision,
    note: req.body?.note,
  });
  res.json({ success: true, ...out });
}));

// ── Division Collective Wisdom & Proactive Morning Brief Presets ──────────────
router.post('/minds/:id/soul/entries/:entryId/share-division', handled(async (req, res) => {
  const out = await anima.shareSoulEntryWithDivision(req.db, req.owner, req.params.id, req.params.entryId, {
    divisionId: req.body?.divisionId || null,
  });
  res.json({ success: true, ...out });
}));

router.post('/minds/:id/presets/morning-brief', handled(async (req, res) => {
  const out = await anima.installMorningBriefPreset(req.db, req.owner, req.params.id, {
    time: req.body?.time,
    timezone: req.body?.timezone,
  });
  res.status(201).json({ success: true, ...out });
}));

// ── Swarms ────────────────────────────────────────────────────────────────────
router.get('/swarms', handled(async (req, res) => {
  const workspaceId = req.query.workspace ? String(req.query.workspace) : null;
  const swarms = await anima.listSwarms(req.db, req.owner, { workspaceId });
  res.json({ success: true, swarms });
}));

router.post('/swarms', handled(async (req, res) => {
  const swarm = await anima.createSwarm(req.db, req.owner, req.body || {});
  res.status(201).json({ success: true, swarm });
}));

router.delete('/swarms/:swarmId', handled(async (req, res) => {
  const out = await anima.deleteSwarm(req.db, req.owner, req.params.swarmId);
  res.json({ success: true, ...out });
}));

router.post('/swarms/:swarmId/run', handled(async (req, res) => {
  const out = await anima.runSwarm(req.db, req.owner, req.params.swarmId, {
    prompt: req.body?.prompt,
  });
  res.status(201).json({ success: true, ...out });
}));

// ── Inbound Signed Webhook Wake Receiver (no browser JWT; HMAC-SHA256 over raw body) ──
export const animaWebhookRouter = express.Router();
animaWebhookRouter.post('/:channelId', handled(async (req, res) => {
  const rawBody = Buffer.isBuffer(req.body)
    ? req.body
    : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {}), 'utf8');
  const out = await anima.receiveInboundWebhook(req.db, {
    channelId: req.params.channelId,
    rawBody,
    signature: req.get('x-xeno-anima-signature'),
    deliveryId: req.get('x-xeno-delivery') || req.get('x-webhook-delivery') || null,
  });
  res.status(200).json({ success: true, ...out });
}));

export default router;
