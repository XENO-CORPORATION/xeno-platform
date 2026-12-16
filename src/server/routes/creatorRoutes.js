/**
 * /api/creator — Multi-tenant cloud API for XENO Creator (`creator.xenosystem.ai`).
 *
 * Mounted behind `databaseMiddleware`, `authMiddleware`, `requireActivated`, and `requireDpopIfBound`.
 * Every route resolves the caller's principal (`human` vs `agent`) via `resolvePrincipal` so
 * human-only invariants (gate approval, QA rejection, publishing, account connect, comment replies)
 * are strictly enforced server-side.
 */
import express from 'express';
import authMiddleware from '../middleware/auth.js';
import { requireDpopIfBound } from '../middleware/dpopResource.js';
import { requireActivated } from '../services/accountActivation.js';
import { resolvePrincipal, assertPrincipalUsable, AgentIdentityError } from '../services/agentIdentity.js';
import * as C from '../services/creatorService.js';
import { streamCreatorMediaResponse } from '../services/creatorMediaStore.js';
import { personRoutes, runnerRouter } from './creatorPipelineRoutes.js';
import { isOwnerPrivateUser } from '../utils/ownerPrivateModels.js';

const router = express.Router();

/**
 * Fail-closed owner check for the private KNOW Media Operator Cockpit (`/n/*`, `/operator`).
 * Called by nginx `auth_request /__creator_operator_gate` (204 = allow, 403 = deny -> 404).
 * Strictly gated to `XENO_OWNER_PRIVATE_USER_IDS` with an active, non-suspended browser session.
 */
export async function hasCreatorOperatorAccess(db, userId, env = process.env) {
  if (!userId || !isOwnerPrivateUser(userId, env)) return false;
  try {
    const { rows } = await db.query('SELECT is_active, status FROM users WHERE id = $1', [userId]);
    const row = rows[0];
    if (!row) return false;
    return row.is_active !== false && String(row.status || '').toLowerCase() !== 'suspended';
  } catch {
    return false;
  }
}

router.get('/operator-check', async (req, res) => {
  res.set('cache-control', 'no-store');
  const allowed = await hasCreatorOperatorAccess(req.db, req.browserSession?.userId);
  return res.status(allowed ? 204 : 403).end();
});

const run = (fn) => async (req, res) => {
  try {
    const data = await fn(req);
    return res.json({ success: true, ...data });
  } catch (e) {
    if (e instanceof C.CreatorError) {
      return res.status(e.statusCode).json({ success: false, code: e.code, error: e.message });
    }
    if (e?.status && e?.code) {
      return res.status(e.status).json({ success: false, code: e.code, error: e.message });
    }
    console.error('[creator] route error:', e);
    return res.status(500).json({ success: false, code: 'internal_error', error: 'Internal server error' });
  }
};

// A machine running the workspace's own pipeline: its key, never a session (routes/creatorPipelineRoutes.js).
router.use('/runner', runnerRouter(run));

router.use(authMiddleware, requireActivated, requireDpopIfBound);

async function loadActor(req, res, next) {
  try {
    const p = await resolvePrincipal(req.db, req.user.id);
    assertPrincipalUsable(p);
    req.actor = {
      id: p.id,
      username: p.handle,
      display_name: p.displayName,
      role: p.role,
      kind: p.kind,
      owner: p.owner,
    };
    return next();
  } catch (e) {
    if (e instanceof AgentIdentityError) {
      return res.status(e.statusCode).json({ success: false, code: e.code, error: e.message });
    }
    console.error('[creator] loadActor:', e);
    return res.status(500).json({ success: false, code: 'identity_error', error: 'Could not resolve caller identity' });
  }
}

router.use(loadActor);

// ── Account bootstrap & workspaces ──────────────────────────────────────────
router.get('/bootstrap', run(async (req) => {
  const data = await C.bootstrap(req.db, req.actor, { workspaceId: req.query.workspaceId || null });
  return { ...data, operatorAccess: isOwnerPrivateUser(req.actor.id) };
}));
router.get('/workspaces', run((req) => C.listWorkspaces(req.db, req.actor)));
router.post('/workspaces', run((req) => C.createWorkspace(req.db, req.actor, req.body)));

// ── Workspace snapshot, settings, sandbox, reset ────────────────────────────
router.get('/w/:wid/snapshot', run((req) => C.buildSnapshot(req.db, req.actor, req.params.wid).then(({ snapshot, runningStages }) => ({ snapshot, runningStages }))));
router.patch('/w/:wid/settings', run((req) => C.updateWorkspaceSettings(req.db, req.actor, req.params.wid, req.body)));
router.post('/w/:wid/sandbox', run((req) => C.loadSandboxChannel(req.db, req.actor, req.params.wid)));
router.post('/w/:wid/reset', run((req) => C.resetWorkspace(req.db, req.actor, req.params.wid)));

// ── Live SSE event stream per workspace (with Last-Event-ID replay) ─────────
router.get('/w/:wid/events', async (req, res) => {
  try {
    // Enforce strict tenant isolation before opening the stream
    await C.buildSnapshot(req.db, req.actor, req.params.wid);
  } catch (e) {
    const status = e instanceof C.CreatorError ? e.statusCode : 404;
    return res.status(status).json({ success: false, code: e.code || 'workspace', error: e.message });
  }

  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const send = (eventName, data) => {
    try {
      const idLine = data && data.id != null ? `id: ${data.id}\n` : '';
      res.write(`${idLine}event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
    } catch { /* socket closed */ }
  };

  send('connected', { workspaceId: req.params.wid, ts: Date.now() });

  // Replay missed events seamlessly when reconnecting with Last-Event-ID or ?lastEventId=
  const rawLastId = req.headers['last-event-id'] ?? req.query.lastEventId;
  if (rawLastId != null && String(rawLastId).trim() !== '') {
    try {
      const missed = await C.replayWorkspaceEvents(req.db, req.params.wid, Number(rawLastId));
      for (const ev of missed) send('workspace_event', ev);
    } catch { /* replay best-effort */ }
  }

  const unsub = C.subscribeWorkspaceEvents(req.params.wid, (ev) => send('workspace_event', ev));
  const keepalive = setInterval(() => {
    try { res.write(`: ping ${Date.now()}\n\n`); } catch { /* socket closed */ }
  }, 20000);

  req.on('close', () => {
    clearInterval(keepalive);
    unsub();
  });
});

// ── Authenticated R2 media streaming (supports HTTP Range 206 for video/audio) ──
router.get('/w/:wid/media/:mediaId', async (req, res) => {
  try {
    const row = await C.getMediaObjectForStream(req.db, req.actor, req.params.wid, req.params.mediaId);
    return await streamCreatorMediaResponse(req, res, row);
  } catch (e) {
    if (e instanceof C.CreatorError) {
      return res.status(e.statusCode).json({ success: false, code: e.code, error: e.message });
    }
    console.error('[creator] media stream error:', e);
    return res.status(500).json({ success: false, code: 'media_stream_error', error: 'Could not stream media artifact' });
  }
});

// ── Channels & connected accounts ───────────────────────────────────────────
router.post('/w/:wid/channels', run((req) => C.createChannel(req.db, req.actor, req.params.wid, req.body)));
router.patch('/w/:wid/channels/:cid', run((req) => C.updateChannel(req.db, req.actor, req.params.wid, req.params.cid, req.body)));
router.patch('/w/:wid/channels/:cid/persona', run((req) => C.updatePersona(req.db, req.actor, req.params.wid, req.params.cid, req.body)));
router.post('/w/:wid/channels/:cid/persona/refs', run((req) => C.regeneratePersonaRefs(req.db, req.actor, req.params.wid, req.params.cid)));
router.patch('/w/:wid/channels/:cid/budget', run((req) => C.setChannelBudget(req.db, req.actor, req.params.wid, req.params.cid, req.body)));
router.post('/w/:wid/channels/:cid/accounts', run((req) => C.connectAccount(req.db, req.actor, req.params.wid, req.params.cid, req.body)));
router.post('/w/:wid/accounts/:acctId/check', run((req) => C.checkAccount(req.db, req.actor, req.params.wid, req.params.acctId)));
router.delete('/w/:wid/accounts/:acctId', run((req) => C.disconnectAccount(req.db, req.actor, req.params.wid, req.params.acctId)));

// ── XENO Post channel sync & OAuth connect URL ──────────────────────────────
router.post('/w/:wid/channels/:cid/post-sync', run((req) => C.syncPostChannels(req.db, req.actor, req.params.wid, req.params.cid)));
router.post('/w/:wid/post/connect-url', run((req) => C.postConnectUrl(req.db, req.actor, req.params.wid, req.body?.platform)));

// ── Production runs, gates, QA, publish, exports, repurpose ─────────────────
router.post('/w/:wid/runs', run((req) => C.createRun(req.db, req.actor, req.params.wid, req.body)));
router.post('/w/:wid/runs/:rid/run-from', run((req) => C.runFrom(req.db, req.actor, req.params.wid, req.params.rid, req.body?.stageIndex)));
router.post('/w/:wid/runs/:rid/stages/:stageIdx/retry', run((req) => C.retryStage(req.db, req.actor, req.params.wid, req.params.rid, Number(req.params.stageIdx))));
router.post('/w/:wid/runs/:rid/stop', run((req) => C.stopRun(req.db, req.actor, req.params.wid, req.params.rid)));
router.patch('/w/:wid/runs/:rid', run((req) => C.editRun(req.db, req.actor, req.params.wid, req.params.rid, req.body)));
router.get('/w/:wid/runs/:rid/artifacts', run((req) => C.getRunArtifacts(req.db, req.actor, req.params.wid, req.params.rid)));
router.post('/w/:wid/runs/:rid/gates/:stageIdx/approve', run((req) => C.approveGate(req.db, req.actor, req.params.wid, req.params.rid, Number(req.params.stageIdx), req.body?.note)));
router.post('/w/:wid/runs/:rid/gates/:stageIdx/send-back', run((req) => C.sendBackGate(req.db, req.actor, req.params.wid, req.params.rid, Number(req.params.stageIdx), req.body?.note)));
router.post('/w/:wid/runs/:rid/qa/reject', run((req) => C.rejectQaAndRequeue(req.db, req.actor, req.params.wid, req.params.rid, req.body?.fromStageIndex, req.body?.reason)));
router.post('/w/:wid/runs/:rid/publish', run((req) => C.approvePublish(req.db, req.actor, req.params.wid, req.params.rid, req.body?.variants)));
router.post('/w/:wid/runs/:rid/export', run((req) => C.exportToApp(req.db, req.actor, req.params.wid, req.params.rid, req.body?.app)));
router.post('/w/:wid/runs/:rid/repurpose', run((req) => C.repurposeRun(req.db, req.actor, req.params.wid, req.params.rid, req.body?.blueprintId)));

// ── Publications ────────────────────────────────────────────────────────────
router.patch('/w/:wid/publications/:pid/reschedule', run((req) => C.reschedulePub(req.db, req.actor, req.params.wid, req.params.pid, req.body?.when)));
router.post('/w/:wid/publications/:pid/cancel', run((req) => C.cancelPub(req.db, req.actor, req.params.wid, req.params.pid)));
router.post('/w/:wid/publications/:pid/retry', run((req) => C.retryPub(req.db, req.actor, req.params.wid, req.params.pid)));
router.post('/w/:wid/publications/sync-analytics', run((req) => C.syncPublicationAnalytics(req.db, req.actor, req.params.wid)));

// ── Topics, comments, jobs, snooze ──────────────────────────────────────────
router.post('/w/:wid/ideas', run((req) => C.addIdea(req.db, req.actor, req.params.wid, req.body)));
router.patch('/w/:wid/ideas/:iid', run((req) => C.updateIdea(req.db, req.actor, req.params.wid, req.params.iid, req.body)));
router.post('/w/:wid/ideas/discover', run((req) => C.discoverTopics(req.db, req.actor, req.params.wid, req.body?.channelId)));
router.post('/w/:wid/ideas/score', run((req) => C.scoreIdeas(req.db, req.actor, req.params.wid, req.body?.channelId)));
router.patch('/w/:wid/comments/:cmid', run((req) => C.updateComment(req.db, req.actor, req.params.wid, req.params.cmid, req.body)));
router.post('/w/:wid/comments/send-replies', run((req) => C.sendReplies(req.db, req.actor, req.params.wid, req.body?.commentIds)));
router.post('/w/:wid/jobs', run((req) => C.queueJob(req.db, req.actor, req.params.wid, req.body)));
router.post('/w/:wid/jobs/:jid/cancel', run((req) => C.cancelJob(req.db, req.actor, req.params.wid, req.params.jid)));
router.post('/w/:wid/snooze', run((req) => C.snooze(req.db, req.actor, req.params.wid, req.body?.key, req.body?.hours)));
router.delete('/w/:wid/snooze', run((req) => C.clearSnoozes(req.db, req.actor, req.params.wid)));

// ── The workspace's own pipelines, run on the owner's machine ────────────────
personRoutes(router, run, (req) => hasCreatorOperatorAccess(req.db, req.actor?.id));

export default router;
