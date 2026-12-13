/**
 * /api/cinema — Multi-tenant cloud API for XENO Cinema (`cinema.xenosystem.ai`).
 *
 * Mounted behind `databaseMiddleware`, `authMiddleware`, `requireActivated`, and `requireDpopIfBound`.
 * Resolves `human` vs `agent` via `resolvePrincipal` so fixed person gates (`G3`, `LOCK`, `PUB`)
 * can never be approved by agent tokens (`403 gate_person_only`).
 */
import express from 'express';
import authMiddleware from '../middleware/auth.js';
import { requireDpopIfBound } from '../middleware/dpopResource.js';
import { requireActivated } from '../services/accountActivation.js';
import { resolvePrincipal, assertPrincipalUsable, AgentIdentityError } from '../services/agentIdentity.js';
import { streamCreatorMediaResponse } from '../services/creatorMediaStore.js';
import * as Cinema from '../services/cinemaService.js';

const router = express.Router();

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
      return res.status(e.statusCode).json({ error: { code: e.code, message: e.message } });
    }
    console.error('[cinema] loadActor:', e);
    return res.status(500).json({ error: { code: 'identity_error', message: 'Could not resolve caller identity' } });
  }
}

router.use(loadActor);

const run = (fn, status = 200) => async (req, res) => {
  try {
    const data = await fn(req);
    return res.status(status).json(data);
  } catch (e) {
    if (e instanceof Cinema.CinemaError) {
      return res.status(e.statusCode).json({ error: { code: e.code, message: e.message, ...(e.extra || {}) } });
    }
    console.error('[cinema] route error:', e);
    return res.status(500).json({ error: { code: 'internal_error', message: 'Internal server error' } });
  }
};

// Films
router.get('/films', run((req) => Cinema.listFilms(req.db, req.actor)));
router.post('/films', run((req) => Cinema.createFilm(req.db, req.actor, req.body), 201));
router.get('/films/:id', run((req) => Cinema.getFilmDetail(req.db, req.actor, req.params.id)));
router.delete('/films/:id', run((req) => Cinema.deleteFilm(req.db, req.actor, req.params.id)));
router.patch('/films/:id/settings', run((req) => Cinema.updateFilmSettings(req.db, req.actor, req.params.id, req.body)));

// Runs
router.post('/films/:id/runs', run((req) => Cinema.startRun(req.db, req.actor, req.params.id, req.body), 201));
router.delete('/films/:id/runs/:runId', run((req) => Cinema.stopRun(req.db, req.actor, req.params.id, req.params.runId)));

// Gates (human-only enforcement on G3, LOCK, PUB)
router.post('/films/:id/gates/:gate/decision', run((req) => Cinema.decideGate(req.db, req.actor, req.params.id, req.params.gate, req.body)));
router.patch('/films/:id/gates/:gate/policy', run((req) => Cinema.updateGatePolicy(req.db, req.actor, req.params.id, req.params.gate, req.body?.mode)));

// Shots & comments
router.patch('/films/:id/shots/:shotId', run((req) => Cinema.updateShot(req.db, req.actor, req.params.id, req.params.shotId, req.body)));
router.post('/films/:id/shots/:shotId/approve', run((req) => Cinema.approveShot(req.db, req.actor, req.params.id, req.params.shotId)));
router.post('/films/:id/comments', run((req) => Cinema.addComment(req.db, req.actor, req.params.id, req.body), 201));

// Files & R2 Range media streaming
router.get('/films/:id/media/:mediaId', async (req, res) => {
  try {
    const row = await Cinema.getCinemaMediaRow(req.db, req.actor, req.params.id, req.params.mediaId);
    return await streamCreatorMediaResponse(req, res, row);
  } catch (e) {
    if (e instanceof Cinema.CinemaError) return res.status(e.statusCode).json({ error: { code: e.code, message: e.message } });
    return res.status(500).json({ error: { code: 'media_error', message: 'Could not stream film media' } });
  }
});

router.get('/films/:id/files/:fileId/raw', async (req, res) => {
  try {
    const row = await Cinema.getCinemaFileRow(req.db, req.actor, req.params.id, req.params.fileId);
    if (row.media_id) {
      const mRow = await Cinema.getCinemaMediaRow(req.db, req.actor, req.params.id, row.media_id);
      return await streamCreatorMediaResponse(req, res, mRow);
    }
    const contentType = row.kind === 'json' ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8';
    res.setHeader('Content-Type', contentType);
    return res.status(200).send(row.inline_text || '');
  } catch (e) {
    if (e instanceof Cinema.CinemaError) return res.status(e.statusCode).json({ error: { code: e.code, message: e.message } });
    return res.status(500).json({ error: { code: 'file_error', message: 'Could not read file' } });
  }
});

// Live SSE stream with Last-Event-ID replay
router.get('/films/:id/events', async (req, res) => {
  try {
    await Cinema.getFilmDetail(req.db, req.actor, req.params.id);
  } catch (e) {
    const status = e instanceof Cinema.CinemaError ? e.statusCode : 404;
    return res.status(status).json({ error: { code: e.code || 'not_found', message: e.message } });
  }

  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const send = (ev) => {
    try {
      res.write(`id: ${ev.id}\nevent: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`);
    } catch { /* closed */ }
  };

  res.write(`event: connected\ndata: ${JSON.stringify({ filmId: req.params.id, at: new Date().toISOString() })}\n\n`);

  const rawLast = req.headers['last-event-id'] ?? req.query.lastEventId;
  if (rawLast != null && String(rawLast).trim() !== '') {
    try {
      const missed = await Cinema.replayFilmEvents(req.db, req.actor.id, req.params.id, Number(rawLast));
      for (const ev of missed) send(ev);
    } catch { /* ignore */ }
  }

  const unsub = Cinema.subscribeFilmEvents(req.params.id, send);
  const ping = setInterval(() => {
    try { res.write(`: ping ${Date.now()}\n\n`); } catch { /* closed */ }
  }, 20000);

  req.on('close', () => {
    clearInterval(ping);
    unsub();
  });
});

export default router;
