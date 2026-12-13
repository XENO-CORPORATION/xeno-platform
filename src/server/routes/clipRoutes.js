/**
 * /api/clip — Multi-tenant cloud API for XENO Clip (`clip.xenosystem.ai`).
 *
 * Mounted behind `databaseMiddleware`, `authMiddleware`, `requireActivated`, and `requireDpopIfBound`.
 * Implements the `/api/clip/studio/*` contract consumed by `clip.xenosystem.ai` with strict
 * tenant isolation, private Cloudflare R2 streaming uploads/Range downloads, native `xeno-edit`
 * cloud jobs, and Credit Ledger v2 metering.
 */
import express from 'express';
import authMiddleware from '../middleware/auth.js';
import { requireDpopIfBound } from '../middleware/dpopResource.js';
import { requireActivated } from '../services/accountActivation.js';
import { resolvePrincipal, assertPrincipalUsable, AgentIdentityError } from '../services/agentIdentity.js';
import { streamCreatorMediaResponse } from '../services/creatorMediaStore.js';
import * as Clip from '../services/clipService.js';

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
      return res.status(e.statusCode).json({ ok: false, success: false, code: e.code, error: e.message });
    }
    console.error('[clip] loadActor:', e);
    return res.status(500).json({ ok: false, success: false, code: 'identity_error', error: 'Could not resolve caller identity' });
  }
}

router.use(loadActor);

const run = (fn, statusCode = 200) => async (req, res) => {
  try {
    const data = await fn(req);
    return res.status(statusCode).json({ ok: true, success: true, ...data });
  } catch (e) {
    if (e instanceof Clip.ClipError) {
      return res.status(e.statusCode).json({ ok: false, success: false, code: e.code, error: e.message });
    }
    if (e?.status && e?.code) {
      return res.status(e.status).json({ ok: false, success: false, code: e.code, error: e.message });
    }
    console.error('[clip] route error:', e);
    return res.status(500).json({ ok: false, success: false, code: 'internal_error', error: 'Internal server error' });
  }
};

router.get('/studio/health', run(() => Clip.probeClipCapabilities()));
router.get('/studio/state', run((req) => Clip.getWorkspaceState(req.db, req.actor)));

// Raw streaming video upload directly into private Cloudflare R2 (never buffers in JSON middleware)
router.post('/studio/upload', async (req, res) => {
  try {
    const rawName = typeof req.headers['x-file-name'] === 'string' && req.headers['x-file-name'].trim()
      ? decodeURIComponent(req.headers['x-file-name'])
      : 'upload.mp4';
    const result = await Clip.saveUploadedVideoStream(req.db, req.actor, req, rawName);
    return res.status(200).json({ ok: true, success: true, ...result });
  } catch (e) {
    if (e instanceof Clip.ClipError) {
      return res.status(e.statusCode).json({ ok: false, success: false, code: e.code, error: e.message });
    }
    console.error('[clip] upload error:', e);
    return res.status(500).json({ ok: false, success: false, code: 'upload_error', error: 'Video upload failed' });
  }
});

router.post('/studio/projects', run((req) => Clip.startIngestProject(req.db, req.actor, req.body), 202));
router.delete('/studio/projects/:projectId', run((req) => Clip.deleteProject(req.db, req.actor, req.params.projectId)));
router.get('/studio/jobs/:jobId', run(async (req) => ({ job: await Clip.getJobStatus(req.db, req.actor, req.params.jobId) })));
router.patch('/studio/projects/:projectId/clips/:clipId', run(async (req) => ({ clip: await Clip.updateClip(req.db, req.actor, req.params.projectId, req.params.clipId, req.body) })));
router.post('/studio/projects/:projectId/clips/:clipId/reframe', run(async (req) => ({ clip: await Clip.solveClipReframe(req.db, req.actor, req.params.projectId, req.params.clipId) })));
router.post('/studio/projects/:projectId/clips/:clipId/render', run((req) => Clip.startRenderClip(req.db, req.actor, req.params.projectId, req.params.clipId), 202));

// Brand templates
router.post('/studio/templates', run(async (req) => ({ template: await Clip.saveTemplate(req.db, req.actor, req.body) })));
router.patch('/studio/templates/:templateId/default', run((req) => Clip.setDefaultTemplate(req.db, req.actor, req.params.templateId)));
router.delete('/studio/templates/:templateId', run((req) => Clip.deleteTemplate(req.db, req.actor, req.params.templateId)));

// Tenant-verified HTTP 206 Range streaming & download from private R2
router.get('/studio/media/:mediaId', async (req, res) => {
  try {
    const row = await Clip.getClipMediaRow(req.db, req.actor, req.params.mediaId);
    return await streamCreatorMediaResponse(req, res, row);
  } catch (e) {
    if (e instanceof Clip.ClipError) {
      return res.status(e.statusCode).json({ ok: false, success: false, code: e.code, error: e.message });
    }
    console.error('[clip] media stream error:', e);
    return res.status(500).json({ ok: false, success: false, code: 'media_error', error: 'Could not stream clip media' });
  }
});

export default router;
