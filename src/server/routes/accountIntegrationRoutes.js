/**
 * /api/account-integrations — Canonical OIDC/DPoP account OAuth integration authority (UI-03).
 *
 * Mounted behind databaseMiddleware + authMiddleware in src/server/index.js.
 * Requires DPoP-bound OIDC authorization (`req.auth?.kind === 'oidc' && req.auth.dpopJkt`).
 */
import express from 'express';
import { requireDpopIfBound } from '../middleware/dpopResource.js';
import {
  AccountIntegrationError,
  cancelAccountIntegrationOperation,
  listAccountIntegrations,
  readAccountIntegrationOperation,
  startAccountIntegrationOperation,
} from '../services/accountIntegrations.js';

const router = express.Router();

router.use((req, res, next) => {
  if (!req.user?.id || req.auth?.kind !== 'oidc' || !req.auth.dpopJkt) {
    return res.status(401).json({ success: false, error: 'Canonical DPoP OIDC account authorization required' });
  }
  return requireDpopIfBound(req, res, next);
});

const handle = (fn) => async (req, res) => {
  try {
    return res.json(await fn(req));
  } catch (error) {
    if (error instanceof AccountIntegrationError) {
      return res.status(error.status).json({
        success: false,
        error: error.message,
        code: error.code,
      });
    }
    console.error('[account-integrations]', req.method, req.originalUrl, '-', error.message);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
};

router.get('/', handle((req) => listAccountIntegrations(req.db, req.user.id)));

router.post('/:provider/operations/:operationId/start', handle((req) =>
  startAccountIntegrationOperation(req.db, {
    userId: req.user.id,
    clientId: req.auth.clientId,
    provider: req.params.provider,
    operationId: req.params.operationId,
  }),
));

router.get('/operations/:operationId', handle((req) =>
  readAccountIntegrationOperation(req.db, {
    userId: req.user.id,
    clientId: req.auth.clientId,
    operationId: req.params.operationId,
  }),
));

router.post('/operations/:operationId/cancel', handle((req) =>
  cancelAccountIntegrationOperation(req.db, {
    userId: req.user.id,
    operationId: req.params.operationId,
  }),
));

export default router;
