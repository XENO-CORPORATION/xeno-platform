/**
 * /api/canvases — canvases where tasks, notes, links and groups sit together. Rules: services/canvases.js.
 *
 *   GET    /api/canvases?projectId=&area=        the canvases the caller can see
 *   POST   /api/canvases {name, projectId?, area?, content?}
 *   GET    /api/canvases/:id                     the canvas (JSON Canvas 1.0) + every task it shows, read live
 *   PUT    /api/canvases/:id {content, revision, name?}   save; 409 if it changed since it was loaded
 *   DELETE /api/canvases/:id
 *   POST   /api/canvases/open-as {kind: project|division, id}   its map: the same canvas each time, made on first open
 */
import express from 'express';
import * as canvases from '../services/canvases.js';
import { exportCanvasTimeline } from '../services/canvasTimelineExport.js';
import { processCanvasMedia } from '../services/canvasMediaTools.js';
import { runCanvasAgent, listCanvasTextModels } from '../services/canvasAgentRun.js';
import { resolvePrincipal, assertPrincipalUsable } from '../services/agentIdentity.js';
import { emitWorkspaceEvent } from '../services/commandCenter.js';

const router = express.Router();   // mounted behind authMiddleware in index.js

router.use(async (req, res, next) => {
  try { const p = await resolvePrincipal(req.db, req.user.id); assertPrincipalUsable(p); req.me = { id: p.id, kind: p.kind, role: p.role, name: p.displayName || p.handle || 'Someone' }; next(); }
  catch (e) { res.status(e.statusCode || 403).json({ success: false, error: e.message || 'Not allowed', code: e.code || 'not_allowed' }); }
});
const handled = (fn) => async (req, res) => {
  try { await fn(req, res); }
  catch (error) {
    if (error instanceof canvases.CanvasError) return res.status(error.status).json({ success: false, error: error.message, code: error.code });
    console.error('[canvases]', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
};

router.get('/', handled(async (req, res) => { res.json({ success: true, canvases: await canvases.listCanvases(req.db, req.me, { projectId: req.query.projectId, area: req.query.area }) }); }));
router.post('/', handled(async (req, res) => { const canvas = await canvases.createCanvas(req.db, req.me, req.body || {}); emitWorkspaceEvent(req.me.id, { type: 'command_center_dirty', source: 'canvas_created', ref: canvas?.id || null }); res.status(201).json({ success: true, canvas }); }));
router.post('/open-as', handled(async (req, res) => { const r = await canvases.openAsCanvas(req.db, req.me, req.body || {}); res.status(r.created ? 201 : 200).json({ success: true, ...r }); }));
router.get('/agent-models', handled(async (_req, res) => {
  res.json({ success: true, models: await listCanvasTextModels() });
}));
router.get('/:id', handled(async (req, res) => { res.json({ success: true, canvas: await canvases.getCanvas(req.db, req.me, req.params.id) }); }));
router.put('/:id', handled(async (req, res) => { const canvas = await canvases.saveCanvas(req.db, req.me, req.params.id, req.body || {}); emitWorkspaceEvent(req.me.id, { type: 'command_center_dirty', source: 'canvas_updated', ref: req.params.id }); res.json({ success: true, canvas }); }));
router.delete('/:id', handled(async (req, res) => { const out = await canvases.deleteCanvas(req.db, req.me, req.params.id); emitWorkspaceEvent(req.me.id, { type: 'command_center_dirty', source: 'canvas_deleted', ref: req.params.id }); res.json({ success: true, ...out }); }));
router.post('/:id/timeline/export', handled(async (req, res) => {
  const result = await exportCanvasTimeline(req.db, req.me, req.params.id, req.body || {});
  res.status(201).json({ success: true, ...result });
}));
router.post('/:id/media/process', handled(async (req, res) => {
  const result = await processCanvasMedia(req.db, req.me, req.params.id, req.body || {});
  res.status(201).json({ success: true, ...result });
}));
router.post('/:id/agent/run', handled(async (req, res) => {
  const result = await runCanvasAgent(req.db, req.me, req.params.id, req.body || {});
  emitWorkspaceEvent(req.me.id, { type: 'command_center_dirty', source: 'canvas_agent_done', ref: req.params.id });
  res.json({ success: true, ...result });
}));

export default router;
