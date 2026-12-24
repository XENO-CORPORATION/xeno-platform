/**
 * externalProviderRoutes — /api/providers
 *
 * Workspace BYO Storage & BYO Compute provider management.
 * Every mutation requires workspace admin role; every read requires viewer role.
 * Plaintext secrets are NEVER returned in any response.
 */

import express from 'express';
import { workspaceFor, ComputeError } from '../services/compute.js';
import {
  getProviderCatalog,
  listExternalProviders,
  createExternalProvider,
  verifyStoredExternalProvider,
  activateExternalProvider,
  useBuiltinXenoProvider,
  deleteExternalProvider,
  ExternalProviderError,
} from '../services/externalProviders.js';

const router = express.Router();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sendError(res, err) {
  if (err instanceof ExternalProviderError) {
    return res.status(err.http || 400).json({
      error: err.code,
      message: err.message,
      ...(err.reason ? { reason: err.reason } : {}),
    });
  }
  if (err instanceof ComputeError) {
    return res.status(err.statusCode || 400).json({
      error: err.code,
      message: err.message,
    });
  }
  console.error('[externalProviders] unhandled error:', err?.message || err);
  return res.status(500).json({ error: 'internal_error', message: 'Internal server error' });
}

router.get('/catalog', (_req, res) => {
  res.json(getProviderCatalog());
});

router.get('/', async (req, res) => {
  try {
    const ctx = await workspaceFor(req.db, req.user, req.query.workspaceId || null, 'viewer');
    const category = req.query.category ? String(req.query.category).trim().toLowerCase() : null;
    const out = await listExternalProviders(req.db, ctx.workspaceId, { category });
    res.json(out);
  } catch (err) {
    sendError(res, err);
  }
});

router.post('/', async (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const ctx = await workspaceFor(req.db, req.user, body.workspaceId || null, 'admin');
    const provider = await createExternalProvider(req.db, {
      workspaceId: ctx.workspaceId,
      userId: ctx.userId,
      category: String(body.category || '').trim().toLowerCase(),
      providerKey: String(body.providerKey || '').trim().toLowerCase(),
      label: body.label,
      endpointUrl: body.endpointUrl || null,
      config: body.config && typeof body.config === 'object' ? body.config : {},
      secret: body.secret && typeof body.secret === 'object' ? body.secret : null,
      activate: body.activate !== false,
    });
    res.status(201).json({ provider });
  } catch (err) {
    sendError(res, err);
  }
});

router.post('/use-xeno', async (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const ctx = await workspaceFor(req.db, req.user, body.workspaceId || null, 'admin');
    const category = String(body.category || '').trim().toLowerCase();
    const active = await useBuiltinXenoProvider(req.db, ctx.workspaceId, category);
    res.json({ active });
  } catch (err) {
    sendError(res, err);
  }
});

router.post('/:id/verify', async (req, res) => {
  try {
    const id = String(req.params.id || '');
    if (!UUID.test(id)) return res.status(400).json({ error: 'invalid_id', message: 'Invalid provider id' });
    const ctx = await workspaceFor(req.db, req.user, req.body?.workspaceId || req.query.workspaceId || null, 'admin');
    const result = await verifyStoredExternalProvider(req.db, ctx.workspaceId, id);
    res.json(result);
  } catch (err) {
    sendError(res, err);
  }
});

router.post('/:id/activate', async (req, res) => {
  try {
    const id = String(req.params.id || '');
    if (!UUID.test(id)) return res.status(400).json({ error: 'invalid_id', message: 'Invalid provider id' });
    const ctx = await workspaceFor(req.db, req.user, req.body?.workspaceId || req.query.workspaceId || null, 'admin');
    const provider = await activateExternalProvider(req.db, ctx.workspaceId, id);
    res.json({ provider });
  } catch (err) {
    sendError(res, err);
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const id = String(req.params.id || '');
    if (!UUID.test(id)) return res.status(400).json({ error: 'invalid_id', message: 'Invalid provider id' });
    const ctx = await workspaceFor(req.db, req.user, req.body?.workspaceId || req.query.workspaceId || null, 'admin');
    const out = await deleteExternalProvider(req.db, ctx.workspaceId, id);
    res.json(out);
  } catch (err) {
    sendError(res, err);
  }
});

export default router;
