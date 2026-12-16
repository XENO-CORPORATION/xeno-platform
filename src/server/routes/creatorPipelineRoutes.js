/**
 * XENO Creator pipelines over HTTP (services/creatorPipelineService.js).
 *
 *  runnerRouter   /api/creator/runner/*  a machine, with its workspace key (Authorization: Bearer xcr_...). Mounted
 *                 before the session middleware: a key is not a user and opens nothing else.
 *  personRoutes   /api/creator/w/:wid/pipelines, /pipeline-runs, /runners  a signed-in person, behind the same
 *                 middleware as every other Creator route.
 */
import express from 'express';
import * as P from '../services/creatorPipelineService.js';

export function runnerRouter(run) {
  const router = express.Router();

  router.use(async (req, res, next) => {
    try {
      const [scheme, key] = String(req.headers.authorization || '').split(' ');
      const runner = scheme === 'Bearer' ? await P.runnerForKey(req.db, key) : null;
      if (!runner) return res.status(401).json({ success: false, code: 'runner_key', error: 'Unknown or revoked machine key' });
      req.runner = runner;
      res.set('cache-control', 'no-store');
      return next();
    } catch (e) {
      console.error('[creator] runner key check failed:', e.message);
      return res.status(500).json({ success: false, code: 'internal_error', error: 'Internal server error' });
    }
  });

  router.put('/pipeline', run((req) => P.register(req.db, req.runner, req.body)));
  router.put('/pipelines/:slug/runs/:key', run((req) => P.syncRun(req.db, req.runner, req.params.slug, req.params.key, req.body)));
  router.post('/claim', run((req) => {
    const gone = new AbortController();
    req.res.on('close', () => gone.abort());
    return P.claim(req.db, req.runner, { waitMs: req.body?.waitMs, signal: gone.signal });
  }));
  router.post('/jobs/:jid/heartbeat', run((req) => P.heartbeat(req.db, req.runner, req.params.jid, req.body)));
  router.post('/jobs/:jid/complete', run((req) => P.complete(req.db, req.runner, req.params.jid, req.body)));
  router.post('/media', run((req) => P.beginMedia(req.db, req.runner, req.body)));
  router.put('/media/:mid/parts/:n', run((req) => P.putMediaPart(req.db, req.runner, req.params.mid, req.params.n, req.body)));
  router.post('/media/:mid/finish', run((req) => P.finishMedia(req.db, req.runner, req.params.mid)));
  router.use((req, res) => res.status(404).json({ success: false, code: 'not_found', error: 'Not found' }));
  return router;
}

/**
 * `canConnect(req)`: who may connect a machine. Today the owner only, fail-closed; without a machine key a workspace
 * has no pipelines, so every other account sees nothing.
 */
export function personRoutes(router, run, canConnect) {
  const who = (req) => [req.db, req.actor, req.params.wid];

  router.get('/w/:wid/pipelines', run(async (req) => ({ ...(await P.overview(...who(req))), canConnect: await canConnect(req) })));
  router.post('/w/:wid/runners', run(async (req) => {
    if (!(await canConnect(req))) throw Object.assign(new Error('Connecting your own machine is not available on this account'), { status: 403, code: 'not_available' });
    return P.createRunner(...who(req), req.body);
  }));
  router.delete('/w/:wid/runners/:id', run((req) => P.revokeRunner(...who(req), req.params.id)));

  router.post('/w/:wid/pipelines/:pid/runs', run((req) => P.createRun(...who(req), req.params.pid, req.body)));
  router.get('/w/:wid/pipeline-runs/:rid', run((req) => P.getRun(...who(req), req.params.rid)));
  router.post('/w/:wid/pipeline-runs/:rid/continue', run((req) => P.continueRun(...who(req), req.params.rid, req.body)));
  router.post('/w/:wid/pipeline-runs/:rid/mode', run((req) => P.setMode(...who(req), req.params.rid, req.body?.mode)));
  router.post('/w/:wid/pipeline-runs/:rid/stop', run((req) => P.stopRun(...who(req), req.params.rid)));
  router.post('/w/:wid/pipeline-runs/:rid/release', run((req) => P.releaseJob(...who(req), req.params.rid)));
  router.post('/w/:wid/pipeline-runs/:rid/stages/:sid/approve', run((req) => P.approve(...who(req), req.params.rid, req.params.sid, req.body)));
  router.post('/w/:wid/pipeline-runs/:rid/stages/:sid/send-back', run((req) => P.sendStageBack(...who(req), req.params.rid, req.params.sid, req.body)));
}
