/**
 * animaRoutes.js — /api/v2/anima/* HTTP routes for the XENO Anima v4 "Agent of Agents" Runtime.
 *
 * Mounted behind databaseMiddleware + authMiddleware + requireDpopIfBound + requireActivated.
 * Enforces human-actor-only access (fail-closed) and strictly scopes every operation to `req.owner`.
 */
import express from 'express';
import { resolvePrincipal, assertPrincipalUsable, AgentIdentityError } from '../services/agentIdentity.js';
import * as anima from '../services/animaService.js';
import { listAnimaAvailableModels } from '../services/animaEngine.js';
import { ensureDefaultWorkstreams, getSessionEvents } from '../services/animaJournal.js';
import { listHandsStatus } from '../services/animaHandBus.js';
import { listSoulCommits, commitSoulRevision, rollbackSoulToCommit } from '../services/animaSecurity.js';
import {
  ensureDefaultMemoryBlocks,
  listMemoryBlocks,
  upsertMemoryBlock,
  syncCorpusTenetsToBlock,
  runTwoPhaseDream,
  listDreamRuns,
} from '../services/animaDreaming.js';
import { buildCausalDeltaBrief, handleBidirectionalInbound } from '../services/animaGateway.js';
import { resetSwarmCircuit, acceptSwarmArtifact, buildOrchestratorDagPlan } from '../services/animaSupervisor.js';
import { importCompetitorMind, syncPullMerkle, syncPushMerkle } from '../services/animaImporter.js';
import {
  getAnimaVmStatus,
  getAnimaVmBootLog,
  provisionAnimaVm,
  startAnimaVm,
  sleepAnimaVm,
} from '../services/animaComputeVm.js';
import {
  listAnimaConnectors,
  startAnimaConnectorConnect,
  completeAnimaConnectorConnect,
  setAnimaConnectorGrant,
  deleteAnimaConnector,
} from '../services/animaConnectors.js';
import * as chatBrowserTools from '../services/chatBrowserTools.js';
import { decrypt } from '../utils/secretBox.js';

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
    if (error instanceof anima.AnimaError || (error && Number.isInteger(error.status) && error.status >= 400 && error.status < 500)) {
      return res.status(error.status).json({
        success: false,
        error: error.message,
        code: error.code || 'anima_error',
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
  await ensureDefaultWorkstreams(req.db, mind.id, req.owner).catch(() => {});
  await ensureDefaultMemoryBlocks(req.db, req.owner, mind.id, mind).catch(() => {});
  res.status(201).json({ success: true, mind });
}));

// ── 1-Click Competitor / Bundle Import (Layer-I Quarantine Vetting) ──────────
router.post('/minds/import', handled(async (req, res) => {
  const body = req.body || {};
  const out = await importCompetitorMind(req.db, req.owner, {
    format: body.format || 'auto',
    content: body.content,
    filename: body.filename || '',
    workspaceId: body.workspaceId || null,
    nameOverride: body.name || null,
  });
  res.status(201).json({ success: true, ...out });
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

// ── Dedicated Scale-to-Zero AWS XENO Compute VM Lifecycle (Phase 2A) ─────────
router.get('/minds/:id/vm', handled(async (req, res) => {
  const vm = await getAnimaVmStatus(req.db, req.owner, req.params.id);
  res.json({ success: true, vm });
}));

router.get('/minds/:id/vm/boot-log', handled(async (req, res) => {
  const out = await getAnimaVmBootLog(req.db, req.owner, req.params.id);
  res.json({ success: true, ...out });
}));

router.post('/minds/:id/vm/provision', handled(async (req, res) => {
  const body = req.body || {};
  const vm = await provisionAnimaVm(req.db, req.owner, req.params.id, {
    size: body.size,
    region: body.region,
    idleSleepSeconds: body.idleSleepSeconds,
    dedicated: body.dedicated,
  });
  res.status(201).json({ success: true, vm });
}));

router.post('/minds/:id/vm/start', handled(async (req, res) => {
  const vm = await startAnimaVm(req.db, req.owner, req.params.id);
  res.json({ success: true, vm });
}));

router.post('/minds/:id/vm/sleep', handled(async (req, res) => {
  const vm = await sleepAnimaVm(req.db, req.owner, req.params.id, {
    force: Boolean(req.body?.force),
  });
  res.json({ success: true, vm });
}));

// ── Opt-In Per-Mind Connectors Powered by XENO Post (Phase 2B) ───────────────
router.get('/minds/:id/connectors', handled(async (req, res) => {
  const catalog = await listAnimaConnectors(req.db, req.owner, req.params.id);
  res.json({ success: true, ...catalog });
}));

router.post('/minds/:id/connectors/connect', handled(async (req, res) => {
  const body = req.body || {};
  const out = await startAnimaConnectorConnect(req.db, req.owner, req.params.id, {
    platform: body.platform,
    scopes: body.scopes,
  });
  res.status(201).json({ success: true, ...out });
}));

router.post('/minds/:id/connectors/complete', handled(async (req, res) => {
  const out = await completeAnimaConnectorConnect(req.db, req.owner, req.params.id, {
    operationId: req.body?.operationId,
  });
  res.json({ success: true, ...out });
}));

router.put('/minds/:id/connectors/:channelId/grant', handled(async (req, res) => {
  const body = req.body || {};
  const out = await setAnimaConnectorGrant(req.db, req.owner, req.params.id, req.params.channelId, {
    enabled: body.enabled,
    scopes: body.scopes,
    provider: body.provider,
    externalLabel: body.externalLabel,
    source: body.source,
  });
  res.json({ success: true, ...out });
}));

router.delete('/minds/:id/connectors/:channelId', handled(async (req, res) => {
  const revokeAtPost = req.query.revokeAtPost === 'true' || req.query.revokeAtPost === '1' || req.body?.revokeAtPost === true;
  const out = await deleteAnimaConnector(req.db, req.owner, req.params.id, req.params.channelId, {
    revokeAtPost,
  });
  res.json({ success: true, ...out });
}));

// ── v4 Workstreams & Event-Sourced Replay Timeline ───────────────────────────
router.get('/minds/:id/workstreams', handled(async (req, res) => {
  await anima.getMind(req.db, req.owner, req.params.id);
  await ensureDefaultWorkstreams(req.db, req.params.id, req.owner);
  const { rows } = await req.db.query(
    `SELECT * FROM anima_workstreams
      WHERE anima_id = $1 AND owner_user_id = $2
      ORDER BY created_at ASC`,
    [req.params.id, req.owner],
  );
  res.json({ success: true, workstreams: rows });
}));

router.post('/minds/:id/workstreams', handled(async (req, res) => {
  await anima.getMind(req.db, req.owner, req.params.id);
  const title = String(req.body?.title || '').trim().slice(0, 120);
  if (!title) return res.status(400).json({ success: false, error: 'title is required', code: 'invalid_title' });
  const slug = String(req.body?.slug || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'stream').slice(0, 64);
  const kind = ['general', 'briefings', 'approvals', 'project', 'division', 'custom'].includes(req.body?.kind)
    ? req.body.kind
    : 'custom';
  const r = await req.db.query(
    `INSERT INTO anima_workstreams (anima_id, owner_user_id, slug, title, kind)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (anima_id, slug) DO UPDATE SET title = EXCLUDED.title
     RETURNING *`,
    [req.params.id, req.owner, slug, title, kind],
  );
  res.status(201).json({ success: true, workstream: r.rows[0] });
}));

router.get('/minds/:id/events', handled(async (req, res) => {
  await anima.getMind(req.db, req.owner, req.params.id);
  const events = await getSessionEvents(req.db, req.params.id, {
    wakeId: req.query.wakeId ? String(req.query.wakeId) : null,
    workstreamId: req.query.workstreamId ? String(req.query.workstreamId) : null,
    afterSeq: req.query.afterSeq ? Number(req.query.afterSeq) : 0,
    limit: req.query.limit ? Number(req.query.limit) : 100,
  });
  res.json({ success: true, events });
}));

// ── v4 6-Hand Live Status & Live Browser / VM Takeover ───────────────────────
router.get('/minds/:id/hands', handled(async (req, res) => {
  const mind = await anima.getMind(req.db, req.owner, req.params.id);
  const rawRow = (await req.db.query('SELECT * FROM anima_instances WHERE id = $1 AND owner_user_id = $2', [mind.id, req.owner])).rows[0];
  const hands = await listHandsStatus(req.db, req.owner, rawRow || mind);
  res.json({ success: true, hands });
}));

router.post('/minds/:id/browser-takeover', handled(async (req, res) => {
  const mind = await anima.getMind(req.db, req.owner, req.params.id);
  const browser = await chatBrowserTools.resolveChatBrowser(req.db, req.owner).catch(() => null);
  res.json({
    success: true,
    available: Boolean(browser),
    animaId: mind.id,
    browser: browser ? { id: browser.id, label: browser.label || 'Connected Cloud Browser', surface: browser.surface || 'browser' } : null,
    takeoverUrl: browser ? `/workspace/browser?installation=${encodeURIComponent(String(browser.id))}&anima=${encodeURIComponent(String(mind.id))}` : '/workspace/browser',
    note: browser
      ? 'Live takeover session ready — you can watch and assume control of the connected browser directly.'
      : 'No connected browser online yet — open XENO Browser to pair or launch a Cloud Browser session.',
  });
}));

// ── v4 MemGPT Core Working Memory Blocks, Sleep-Time Dreaming & Merkle Soul ──
router.get('/minds/:id/memory-blocks', handled(async (req, res) => {
  const mind = await anima.getMind(req.db, req.owner, req.params.id);
  await ensureDefaultMemoryBlocks(req.db, req.owner, mind.id, mind);
  const blocks = await listMemoryBlocks(req.db, req.owner, mind.id);
  res.json({ success: true, blocks });
}));

router.put('/minds/:id/memory-blocks/:blockKey', handled(async (req, res) => {
  const mind = await anima.getMind(req.db, req.owner, req.params.id);
  const block = await upsertMemoryBlock(req.db, req.owner, mind.id, {
    blockKey: req.params.blockKey,
    title: req.body?.title,
    content: req.body?.content ?? '',
    maxChars: req.body?.maxChars,
    readOnly: req.body?.readOnly,
    updatedBy: 'owner',
  });
  res.json({ success: true, block });
}));

router.post('/minds/:id/memory-blocks/sync-corpus', handled(async (req, res) => {
  const mind = await anima.getMind(req.db, req.owner, req.params.id);
  const block = await syncCorpusTenetsToBlock(req.db, req.owner, mind.id);
  res.json({ success: true, synced: Boolean(block), block });
}));

router.get('/minds/:id/soul/commits', handled(async (req, res) => {
  const mind = await anima.getMind(req.db, req.owner, req.params.id);
  const commits = await listSoulCommits(req.db, req.owner, mind.id, { limit: req.query.limit || 30 });
  res.json({ success: true, soulVersion: mind.soulVersion, headCommitId: mind.headCommitId, commits });
}));

router.post('/minds/:id/soul/commits', handled(async (req, res) => {
  const raw = (await req.db.query('SELECT * FROM anima_instances WHERE id = $1 AND owner_user_id = $2', [req.params.id, req.owner])).rows[0];
  if (!raw) return res.status(404).json({ success: false, error: 'Anima not found', code: 'anima_not_found' });
  const commit = await commitSoulRevision(req.db, raw, {
    summary: String(req.body?.summary || 'Manual Soul checkpoint').slice(0, 480),
    createdBy: 'owner',
  });
  res.status(201).json({ success: true, commit });
}));

router.post('/minds/:id/soul/rollback/:commitId', handled(async (req, res) => {
  const out = await rollbackSoulToCommit(req.db, req.owner, req.params.id, req.params.commitId);
  res.json({ success: true, ...out });
}));

router.get('/minds/:id/dreams', handled(async (req, res) => {
  await anima.getMind(req.db, req.owner, req.params.id);
  const dreams = await listDreamRuns(req.db, req.owner, req.params.id, { limit: req.query.limit || 20 });
  res.json({ success: true, dreams });
}));

router.post('/minds/:id/dream', handled(async (req, res) => {
  const raw = (await req.db.query('SELECT * FROM anima_instances WHERE id = $1 AND owner_user_id = $2', [req.params.id, req.owner])).rows[0];
  if (!raw) return res.status(404).json({ success: false, error: 'Anima not found', code: 'anima_not_found' });
  const out = await runTwoPhaseDream(req.db, raw, {
    force: req.body?.force !== false,
    existingDreamRunId: req.body?.dreamRunId || null,
  });
  res.status(201).json({ success: true, ...out });
}));

// ── v4 Attention Budget, Quiet Hours & Causal Delta Morning Brief ────────────
router.patch('/minds/:id/attention', handled(async (req, res) => {
  const body = req.body || {};
  const mind = await anima.updateMindInstance(req.db, req.owner, req.params.id, {
    ...(body.interruptBudgetPerHour !== undefined ? { interruptBudgetPerHour: body.interruptBudgetPerHour } : {}),
    ...(body.quietHours !== undefined ? { quietHours: body.quietHours } : {}),
    ...(body.proactiveBriefEnabled !== undefined ? { proactiveBriefEnabled: body.proactiveBriefEnabled } : {}),
    ...(body.proactiveBriefTime !== undefined ? { proactiveBriefTime: body.proactiveBriefTime } : {}),
  });
  res.json({ success: true, mind });
}));

router.get('/minds/:id/brief/delta', handled(async (req, res) => {
  const raw = (await req.db.query('SELECT * FROM anima_instances WHERE id = $1 AND owner_user_id = $2', [req.params.id, req.owner])).rows[0];
  if (!raw) return res.status(404).json({ success: false, error: 'Anima not found', code: 'anima_not_found' });
  const brief = await buildCausalDeltaBrief(req.db, raw, { windowHours: req.query.hours || 24 });
  res.json({ success: true, brief });
}));

// ── v4 Bidirectional Local↔Cloud Merkle Sync ─────────────────────────────────
router.get('/minds/:id/sync/pull', handled(async (req, res) => {
  res.set('cache-control', 'no-store');
  const out = await syncPullMerkle(req.db, req.owner, req.params.id, {
    sinceVersion: req.query.sinceVersion ? Number(req.query.sinceVersion) : 0,
  });
  res.json({ success: true, ...out });
}));

router.post('/minds/:id/sync/push', handled(async (req, res) => {
  const out = await syncPushMerkle(req.db, req.owner, req.params.id, {
    expectedVersion: req.body?.expectedVersion,
    memoryBlocks: req.body?.memoryBlocks || [],
    summary: req.body?.summary,
  });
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

// ── Channels (XENO Comms, Telegram, Discord, Slack, Email, Webhook) ──────────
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
    payload: { ...(body.payload || {}), ...(body.readOnlyMode ? { readOnlyMode: true } : {}) },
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

// ── Swarms (with Erlang/OTP Supervision, Circuit Reset & Independent Acceptance) ──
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

router.get('/swarms/:swarmId/dag', handled(async (req, res) => {
  const sw = (await req.db.query('SELECT * FROM anima_swarms WHERE id = $1 AND owner_user_id = $2', [req.params.swarmId, req.owner])).rows[0];
  if (!sw) return res.status(404).json({ success: false, error: 'Swarm not found', code: 'swarm_not_found' });
  const ids = Array.isArray(sw.member_anima_ids) ? sw.member_anima_ids : [];
  const members = ids.length
    ? (await req.db.query('SELECT id, name, role FROM anima_instances WHERE owner_user_id = $1 AND id = ANY($2::uuid[])', [req.owner, ids])).rows
    : [];
  const byId = new Map(members.map((m) => [String(m.id), m]));
  const ordered = ids.map((id) => byId.get(String(id))).filter(Boolean);
  const plan = buildOrchestratorDagPlan(sw, ordered, sw.instructions || '');
  res.json({ success: true, plan });
}));

router.post('/swarms/:swarmId/reset-circuit', handled(async (req, res) => {
  const row = await resetSwarmCircuit(req.db, req.owner, req.params.swarmId);
  res.json({ success: true, circuitState: row.circuit_state, swarmId: row.id });
}));

router.post('/swarms/:swarmId/accept', handled(async (req, res) => {
  const out = await acceptSwarmArtifact(req.db, req.owner, req.params.swarmId, {
    wakeId: req.body?.wakeId,
    acceptorAnimaId: req.body?.acceptorAnimaId || null,
    acceptedByHuman: Boolean(req.body?.acceptedByHuman),
    decision: req.body?.decision || 'accepted',
    notes: req.body?.notes || '',
    evidence: req.body?.evidence || {},
  });
  res.json({ success: true, ...out });
}));

// ── Inbound Signed Webhook & Bidirectional Channel Receivers (raw body; no JWT) ──
export const animaWebhookRouter = express.Router();

animaWebhookRouter.post('/channels/:kind/:channelId', handled(async (req, res) => {
  const rawBody = Buffer.isBuffer(req.body)
    ? req.body.toString('utf8')
    : (typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {}));
  let parsedBody = {};
  try { parsedBody = rawBody ? JSON.parse(rawBody) : {}; } catch { parsedBody = {}; }
  const out = await handleBidirectionalInbound(req.db, {
    channelKind: req.params.kind,
    channelId: req.params.channelId,
    rawBody,
    parsedBody,
    headers: req.headers || {},
    decryptSecretFn: decrypt,
    decideApprovalFn: anima.decideApproval,
    enqueueWakeFn: anima.enqueueWake,
  });
  if (out.mode === 'discord_ping') {
    return res.status(200).json(out.response);
  }
  return res.status(200).json({ success: true, ...out });
}));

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
