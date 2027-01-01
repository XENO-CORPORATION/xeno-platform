/**
 * /api/community-bots — XENO Community Bots (Social › Bots).
 *
 * Authenticated workspace routes:
 *   GET  / · POST /
 *   GET  /:id · PATCH /:id · DELETE /:id
 *   POST /:id/rules · PATCH /:id/rules/:ruleId · DELETE /:id/rules/:ruleId
 *   POST /:id/commands · DELETE /:id/commands/:cmdId
 *   GET  /:id/leaderboard · GET /:id/events
 *   POST /:id/simulate
 *
 * Public raw-body signature-verified webhooks (`webhooksRouter`, mounted BEFORE express.json):
 *   POST /api/community-bots/webhooks/discord/:botId
 *   POST /api/community-bots/webhooks/telegram/:botId
 *   POST /api/community-bots/webhooks/slack/:botId
 */
import express from 'express';
import { resolvePrincipal, assertPrincipalUsable, AgentIdentityError } from '../services/agentIdentity.js';
import * as bots from '../services/communityBots.js';

const router = express.Router();

async function loadActor(req, res, next) {
  try {
    const p = await resolvePrincipal(req.db, req.user.id);
    assertPrincipalUsable(p);
    req.actor = { id: p.id, role: p.role, kind: p.kind, owner: p.owner };
    next();
  } catch (e) {
    if (e instanceof AgentIdentityError) return res.status(e.statusCode).json({ success: false, error: e.message, code: e.code });
    console.error('[community-bots] loadActor', e);
    return res.status(500).json({ success: false, error: 'Could not resolve who you are' });
  }
}

const run = (fn) => async (req, res) => {
  try {
    res.json({ success: true, ...(await fn(req)) });
  } catch (e) {
    if (e instanceof bots.CommunityBotError) {
      return res.status(e.status).json({ success: false, error: e.message, code: e.code });
    }
    console.error('[community-bots]', e);
    return res.status(500).json({ success: false, error: 'Community Bots is unavailable right now' });
  }
};

router.use(loadActor);
const b = (req) => req.body || {};
const ws = (req) => b(req).workspace || b(req).workspaceId || req.query.workspace;

router.get('/', run(async (req) => bots.listBots(req.db, req.actor, { workspace: ws(req), divisionId: req.query.divisionId || null })));
router.post('/', run(async (req) => bots.createBot(req.db, req.actor, { ...b(req), workspace: ws(req) })));
router.get('/:id', run(async (req) => bots.getBot(req.db, req.actor, req.params.id)));
router.patch('/:id', run(async (req) => bots.updateBot(req.db, req.actor, req.params.id, b(req))));
router.delete('/:id', run(async (req) => bots.deleteBot(req.db, req.actor, req.params.id)));

router.post('/:id/rules', run(async (req) => bots.upsertRule(req.db, req.actor, req.params.id, b(req))));
router.patch('/:id/rules/:ruleId', run(async (req) => bots.upsertRule(req.db, req.actor, req.params.id, { ...b(req), id: req.params.ruleId })));
router.delete('/:id/rules/:ruleId', run(async (req) => bots.deleteRule(req.db, req.actor, req.params.id, req.params.ruleId)));

router.post('/:id/commands', run(async (req) => bots.upsertCommand(req.db, req.actor, req.params.id, b(req))));
router.delete('/:id/commands/:cmdId', run(async (req) => bots.deleteCommand(req.db, req.actor, req.params.id, req.params.cmdId)));

router.get('/:id/leaderboard', run(async (req) => bots.listLeaderboard(req.db, req.actor, req.params.id, { limit: req.query.limit })));
router.get('/:id/events', run(async (req) => bots.listEvents(req.db, req.actor, req.params.id, { limit: req.query.limit })));
router.post('/:id/simulate', run(async (req) => bots.simulateMessage(req.db, req.actor, req.params.id, b(req))));

/** Public inbound webhooks (Discord Ed25519, Telegram Secret Token, Slack HMAC-SHA256). */
export const webhooksRouter = express.Router();

webhooksRouter.post('/discord/:botId', async (req, res) => {
  try {
    const out = await bots.handleDiscordWebhook(req.db, {
      botId: req.params.botId,
      rawBody: Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0),
      signature: req.get('x-signature-ed25519'),
      timestamp: req.get('x-signature-timestamp'),
    });
    return res.status(out.status).json(out.body);
  } catch (e) {
    if (e instanceof bots.CommunityBotError) return res.status(e.status).json({ error: e.message, code: e.code });
    console.error('[community-bots discord webhook]', e);
    return res.status(500).json({ error: 'Discord webhook failed' });
  }
});

webhooksRouter.post('/telegram/:botId', async (req, res) => {
  try {
    const out = await bots.handleTelegramWebhook(req.db, {
      botId: req.params.botId,
      rawBody: Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0),
      secretHeader: req.get('x-telegram-bot-api-secret-token'),
    });
    return res.status(out.status).json(out.body);
  } catch (e) {
    if (e instanceof bots.CommunityBotError) return res.status(e.status).json({ error: e.message, code: e.code });
    console.error('[community-bots telegram webhook]', e);
    return res.status(500).json({ error: 'Telegram webhook failed' });
  }
});

webhooksRouter.post('/slack/:botId', async (req, res) => {
  try {
    const out = await bots.handleSlackWebhook(req.db, {
      botId: req.params.botId,
      rawBody: Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0),
      signature: req.get('x-slack-signature'),
      timestamp: req.get('x-slack-request-timestamp'),
    });
    return res.status(out.status).json(out.body);
  } catch (e) {
    if (e instanceof bots.CommunityBotError) return res.status(e.status).json({ error: e.message, code: e.code });
    console.error('[community-bots slack webhook]', e);
    return res.status(500).json({ error: 'Slack webhook failed' });
  }
});

export default router;
