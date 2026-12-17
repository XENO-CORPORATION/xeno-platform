/**
 * /api/workspace — reads across everything a person has in the XENO workspace (services/workspaceArea.js).
 *
 *   GET /api/workspace/search?q=…&area=<id>|none     chats (titles and messages), projects and Library items
 *   GET /api/workspace/needs?area=<id>|none           what is waiting on the person
 *   GET /api/workspace/summary                        the person's last seven days, per area
 *   GET /api/workspace/pins?area=<id>|none            what the person pinned (chats, projects, starred files)
 *
 * `area` absent means everything (Overview). A malformed one is refused, never ignored: a search that silently
 * widened would show a person results from places they did not ask about.
 */
import express from 'express';
import { listNeedsYou, listPins, searchWorkspace, summarizeWeek, SEARCH_MIN } from '../services/workspaceArea.js';
import {
  getCommandCenterSnapshot,
  getCommandCenterFingerprint,
  getProjectActivity,
  subscribeWorkspaceEvents,
} from '../services/commandCenter.js';
import { subscribeUserBridges } from '../services/acpRelay.js';
import { readAreaFilter } from '../utils/resourceArea.js';

const router = express.Router();   // mounted behind authMiddleware in index.js

const areaOr400 = (req, res) => {
  try { return readAreaFilter(req.query.area); }
  catch (error) { res.status(400).json({ success: false, code: 'invalid_area', error: error.message }); return null; }
};

router.get('/search', async (req, res) => {
  const areaFilter = areaOr400(req, res); if (!areaFilter) return;
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    if (q.trim().length < SEARCH_MIN) return res.json({ success: true, query: q.trim(), results: [], counts: { chat: 0, project: 0, file: 0 }, too_short: true });
    const out = await searchWorkspace(req.db, req.user.id, { query: q, areaFilter, limit: req.query.limit });
    res.json({ success: true, ...out, area: areaFilter.filter ? areaFilter.area : undefined });
  } catch (error) {
    console.error('Workspace search failed:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

router.get('/needs', async (req, res) => {
  const areaFilter = areaOr400(req, res); if (!areaFilter) return;
  try {
    res.json({ success: true, ...(await listNeedsYou(req.db, req.user.id, { areaFilter })) });
  } catch (error) {
    console.error('Workspace needs failed:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

router.get('/summary', async (req, res) => {
  try {
    res.json({ success: true, ...(await summarizeWeek(req.db, req.user.id)) });
  } catch (error) {
    console.error('Workspace summary failed:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

router.get('/pins', async (req, res) => {
  const areaFilter = areaOr400(req, res); if (!areaFilter) return;
  try {
    res.json({ success: true, ...(await listPins(req.db, req.user.id, { areaFilter })) });
  } catch (error) {
    console.error('Workspace pins failed:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

router.get('/command-center', async (req, res) => {
  const areaFilter = areaOr400(req, res); if (!areaFilter) return;
  try {
    const workspaceId = req.query.workspace ? String(req.query.workspace) : null;
    const area = areaFilter.filter ? areaFilter.area : null;
    const snapshot = await getCommandCenterSnapshot(req.db, req.user.id, { workspaceId, area });
    res.set('cache-control', 'no-store');
    res.json({ success: true, ...snapshot });
  } catch (error) {
    console.error('Workspace command-center failed:', error);
    res.status(error.status || 500).json({ success: false, error: error.status ? error.message : 'Internal server error' });
  }
});

router.get('/projects/:projectId/activity', async (req, res) => {
  try {
    const out = await getProjectActivity(req.db, req.user.id, req.params.projectId, { limit: req.query.limit });
    res.set('cache-control', 'no-store');
    res.json({ success: true, ...out });
  } catch (error) {
    if (error.status === 400 || error.status === 404) {
      return res.status(error.status).json({ success: false, code: error.code, error: error.message });
    }
    console.error('Project activity failed:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

router.get('/events', async (req, res) => {
  const userId = String(req.user.id);
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders?.();

  let closed = false;
  let lastFp = '';
  const send = (event, data) => {
    if (closed || res.writableEnded) return;
    try {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    } catch { /* socket closed */ }
  };

  send('ready', { at: new Date().toISOString() });
  getCommandCenterFingerprint(req.db, userId).then((fp) => { lastFp = fp; }).catch(() => {});

  const unsubLocal = subscribeWorkspaceEvents(userId, (ev) => send('dirty', ev));
  const unsubAcp = subscribeUserBridges(req.db, userId, () => send('dirty', {
    type: 'command_center_dirty',
    source: 'acp',
    at: new Date().toISOString(),
  }));

  const pollTimer = setInterval(async () => {
    if (closed) return;
    try {
      const fp = await getCommandCenterFingerprint(req.db, userId);
      if (lastFp && fp !== lastFp) {
        lastFp = fp;
        send('dirty', { type: 'command_center_dirty', source: 'sync', at: new Date().toISOString() });
      } else {
        lastFp = fp;
        if (!closed && !res.writableEnded) res.write(': ping\n\n');
      }
    } catch { /* ignore transient poll failure */ }
  }, 12_000);
  pollTimer.unref?.();

  req.on('close', () => {
    closed = true;
    clearInterval(pollTimer);
    try { unsubLocal(); } catch {}
    try { unsubAcp(); } catch {}
  });
});

export default router;
