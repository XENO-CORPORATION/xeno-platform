/**
 * /api/compute — XENO Compute's platform half (services/compute.js). Every route resolves the caller as a PRINCIPAL and
 * calls the one service; who may read or change what is decided there. `?workspace=<id>` (or body `workspace`) picks the
 * workspace, default the caller's Personal one. Same calls as the agent tools (computeMcp.js) and SPEC §6.
 *
 *   GET  /sizes                                  sizes and whether each is priced yet
 *   GET  /machines (?state=&agentId=)            machine.list
 *   POST /machines {name, size, purpose?, image?, agentId?, idempotencyKey?, nodeId?, os?}   machine.create
 *   GET  /machines/:id                           machine.get (with its timeline)
 *   GET  /machines/:id/boot-log                  latest Cloud AWS boot transcript log
 *   POST /machines/:id/start · /stop · /escalate · DELETE /machines/:id
 *   POST /waves {machines: [{size, os?, volume?, volumePackUrl?, ...}]}          launch 1..12 isolated Cloud AWS VMs
 *   POST /waves/reap {graceMs?}                  XENO staff only — trigger orphan AWS VM reaper
 *   POST /nodes/enroll · GET /nodes · GET /nodes/:nodeId · DELETE /nodes/:nodeId   workspace BYO GPU nodes
 *   GET  /pool/listings · POST /pool/listings/:listingId/rent                      public GPU rental marketplace
 *   GET  /pool/my-listings · PUT /pool/nodes/:nodeId · GET /pool/earnings          host GPU rental pool & earnings
 *   POST /machines/:id/agent-tasks {prompt, access: listed|full, model?, folder?, timeoutMinutes?, maxCredits?}   machine.agent_run
 *   PUT  /machines/:id/idle-stop {idleStopMinutes: 5..1440 | null}   machine.idle_set
 *   GET  /usage (?from=&to=)                     machine.usage — by machine and by agent
 *   GET  /usage/split                            what the caller used: AI requests vs machine time (the quota view)
 *   GET  /caps · PUT /caps {scope, scopeId?, maxMachines?, maxSize?, monthlyCredits?}   budget.set (a person, admin)
 *   PUT  /rates/:size {creditsPerHour}           XENO staff only — the owner's prices, entered as data
 *   POST /machines/:id/port-tickets {port}       a one-use ticket to open wss …/machines/:id/ports/:port/ (services/computePorts.js)
 *   POST /machines/:id/ports/:port/ticket        named-port ticket alias returning { ticket, path, protocols, expiresAt, connect }
 *   GET  /cloud-shell                            {enabled, machineId?} — whether Cloud Shell is open to me, and my shell machine
 *   POST /cloud-shell                            open Cloud Shell: the person's machine, started, and a ticket for its terminal
 *   GET  /cloud-agent                            {enabled, machineId?} — whether a cloud Agent session is open to me, and my machine
 *   POST /cloud-agent                            open one: the person's Cloud Agent machine, started, with a ticket for its Agent host
 *   GET  /cloud-agent/repositories               {machine, onMachine[], github, allowed[]} — the picker's list; starts nothing
 *   POST /cloud-agent/repositories {repository}  clone it on the machine (once), with a token for that repository alone
 */
import express from 'express';
import authMiddleware from '../middleware/auth.js';
import { requireDpopIfBound } from '../middleware/dpopResource.js';
import { resolvePrincipal, assertPrincipalUsable, AgentIdentityError } from '../services/agentIdentity.js';
import * as compute from '../services/compute.js';
import * as blueprints from '../services/computeBlueprints.js';
import { createTicket } from '../services/computePorts.js';
import { openCloudShell, shellStatus, CloudShellError } from '../services/cloudShell.js';
import { openCloudAgent, cloudAgentStatus, cloudRepositories, openCloudRepository, CloudAgentError } from '../services/cloudAgent.js';
import { SessionKeyError } from '../services/inferenceSessionKeys.js';
import * as github from '../services/githubApp.js';

const router = express.Router();
async function loadActor(req, res, next) {
  try {
    const p = await resolvePrincipal(req.db, req.user.id);
    assertPrincipalUsable(p);
    req.actor = { id: p.id, username: p.handle, display_name: p.displayName, role: p.role, kind: p.kind, owner: p.owner };
    next();
  } catch (e) {
    if (e instanceof AgentIdentityError) return res.status(e.statusCode).json({ success: false, error: e.message, code: e.code });
    console.error('[compute] loadActor', e);
    return res.status(500).json({ success: false, error: 'Could not resolve who you are' });
  }
}
const run = (fn) => async (req, res) => {
  try { res.json({ success: true, ...(await fn(req)) }); }
  catch (e) {
    if (e instanceof compute.ComputeError) return res.status(e.statusCode).json({ success: false, error: e.message, code: e.code });
    console.error('[compute]', e);
    return res.status(500).json({ success: false, error: 'XENO Compute is unavailable right now' });
  }
};
// A token bound to a key (DPoP) must bring its proof, as on every other bound-token route.
const A = [authMiddleware, requireDpopIfBound, loadActor];
const b = (req) => req.body || {};
const ws = (req) => b(req).workspace || req.query.workspace;

router.get('/sizes', ...A, run(async (req) => ({ sizes: await compute.sizes(req.db, req.actor) })));
router.get('/machines', ...A, run(async (req) => ({ machines: await compute.listMachines(req.db, req.actor, { workspace: ws(req), state: req.query.state, agentId: req.query.agentId }) })));
router.post('/machines', ...A, run(async (req) => ({ machine: await compute.createMachine(req.db, req.actor, { ...b(req), workspace: ws(req) }) })));
router.get('/machines/:id', ...A, run(async (req) => ({ machine: await compute.getMachine(req.db, req.actor, req.params.id, { workspace: ws(req) }) })));
router.get('/machines/:id/boot-log', ...A, run(async (req) => ({ bootLog: await compute.getMachineBootLog(req.db, req.actor, req.params.id, { workspace: ws(req) }) })));
router.post('/machines/:id/start', ...A, run(async (req) => ({ machine: await compute.startMachine(req.db, req.actor, req.params.id, { ...b(req), workspace: ws(req) }) })));
router.post('/waves', ...A, run(async (req) => ({ wave: await compute.launchWave(req.db, req.actor, { ...b(req), workspace: ws(req) }) })));
router.post('/waves/reap', ...A, run(async (req) => ({ reap: await compute.reapWave(req.db, req.actor, b(req)) })));
router.post('/machines/:id/agent-tasks', ...A, run(async (req) => ({ result: await compute.runAgentTask(req.db, req.actor, req.params.id, { ...b(req), workspace: ws(req) }) })));
router.put('/machines/:id/idle-stop', ...A, run(async (req) => ({ machine: await compute.setIdleStop(req.db, req.actor, req.params.id, { idleStopMinutes: b(req).idleStopMinutes, workspace: ws(req) }) })));
router.post('/machines/:id/stop', ...A, run(async (req) => ({ machine: await compute.stopMachine(req.db, req.actor, req.params.id, { workspace: ws(req) }) })));
router.post('/machines/:id/escalate', ...A, run(async (req) => ({ escalation: await compute.escalateMachine(req.db, req.actor, req.params.id, { ...b(req), workspace: ws(req) }) })));
router.delete('/machines/:id', ...A, run(async (req) => ({ machine: await compute.deleteMachine(req.db, req.actor, req.params.id, { workspace: ws(req) }) })));
router.post('/nodes/enroll', ...A, run(async (req) => ({ node: await compute.enrollNode(req.db, req.actor, { ...b(req), workspace: ws(req) }) })));
router.get('/nodes', ...A, run(async (req) => ({ nodes: await compute.listNodes(req.db, req.actor, { workspace: ws(req), includeRevoked: req.query.includeRevoked === 'true' }) })));
router.get('/nodes/:nodeId', ...A, run(async (req) => ({ node: await compute.getNode(req.db, req.actor, req.params.nodeId, { workspace: ws(req) }) })));
router.delete('/nodes/:nodeId', ...A, run(async (req) => ({ node: await compute.revokeNode(req.db, req.actor, req.params.nodeId, { workspace: ws(req) }) })));
router.get('/pool/listings', ...A, run(async (req) => ({
  listings: await compute.listPoolListings(req.db, req.actor, {
    gpu: req.query.gpu,
    minVramGb: req.query.minVramGb,
    maxCreditsPerHour: req.query.maxCreditsPerHour,
    region: req.query.region,
  }),
})));
router.post('/pool/listings/:listingId/rent', ...A, run(async (req) => ({
  ...(await compute.rentPoolListing(req.db, req.actor, req.params.listingId, { ...b(req), workspace: ws(req) })),
})));
router.get('/pool/my-listings', ...A, run(async (req) => ({
  ...(await compute.getMyPoolListings(req.db, req.actor, { workspace: ws(req) })),
})));
router.put('/pool/nodes/:nodeId', ...A, run(async (req) => ({
  listing: await compute.upsertNodePoolListing(req.db, req.actor, req.params.nodeId, { ...b(req), workspace: ws(req) }),
})));
router.get('/pool/earnings', ...A, run(async (req) => ({
  ...(await compute.getPoolEarnings(req.db, req.actor, { limit: req.query.limit })),
})));
router.get('/cloud-shell', ...A, run(async (req) => ({ shell: await shellStatus(req.db, req.actor) })));
router.post('/cloud-shell', ...A, async (req, res) => {
  try { res.json({ success: true, shell: await openCloudShell(req.db, req.actor, { createTicket }) }); }
  catch (e) {
    if (e instanceof CloudShellError || e instanceof compute.ComputeError) return res.status(e.statusCode).json({ success: false, error: e.message, code: e.code });
    console.error('[compute] cloud shell', e); return res.status(500).json({ success: false, error: 'Cloud Shell could not start' });
  }
});
router.get('/cloud-agent', ...A, run(async (req) => ({ agent: await cloudAgentStatus(req.db, req.actor) })));
router.post('/cloud-agent', ...A, async (req, res) => {
  try { res.json({ success: true, agent: await openCloudAgent(req.db, req.actor, { createTicket, github }) }); }
  catch (e) {
    if (e instanceof CloudAgentError || e instanceof compute.ComputeError) return res.status(e.statusCode).json({ success: false, error: e.message, code: e.code });
    if (e instanceof SessionKeyError) return res.status(e.http || 429).json({ success: false, error: e.message, code: e.code });
    console.error('[compute] cloud agent', e); return res.status(500).json({ success: false, error: 'The cloud session could not start' });
  }
});
const cloudAgentError = (res, e, what) => {
  if (e instanceof CloudAgentError || e instanceof compute.ComputeError || e instanceof github.GitHubAppError) return res.status(e.statusCode).json({ success: false, error: e.message, code: e.code });
  console.error(`[compute] cloud agent ${what}`, e.message); return res.status(500).json({ success: false, error: 'The cloud session could not do that right now' });
};
router.get('/cloud-agent/repositories', ...A, async (req, res) => {
  try { res.json({ success: true, ...(await cloudRepositories(req.db, req.actor, { github })) }); } catch (e) { cloudAgentError(res, e, 'repositories'); }
});
router.post('/cloud-agent/repositories', ...A, async (req, res) => {
  try { res.json({ success: true, ...(await openCloudRepository(req.db, req.actor, { repository: b(req).repository, github })) }); } catch (e) { cloudAgentError(res, e, 'open repository'); }
});
router.post('/machines/:id/port-tickets', ...A, run(async (req) => ({ connect: await createTicket(req.db, req.actor, req.params.id, String(b(req).port || ''), { workspace: ws(req) }) })));
router.post('/machines/:id/ports/:port/ticket', ...A, run(async (req) => {
  const connect = await createTicket(req.db, req.actor, req.params.id, String(req.params.port || ''), { workspace: ws(req) });
  return { ...connect, connect };
}));
router.post('/machines/:id/exec', ...A, run(async (req) => ({ result: await compute.execMachine(req.db, req.actor, req.params.id, { ...b(req), workspace: ws(req) }) })));
// Streaming: the machine's NDJSON lines ({stream, data(base64)} … {done, exitCode}) passed through as they arrive.
router.post('/machines/:id/exec/stream', ...A, async (req, res) => {
  let upstream;
  try { upstream = await compute.execMachineStream(req.db, req.actor, req.params.id, { ...b(req), workspace: ws(req) }); }
  catch (e) {
    if (e instanceof compute.ComputeError) return res.status(e.statusCode).json({ success: false, error: e.message, code: e.code });
    console.error('[compute] exec stream', e); return res.status(500).json({ success: false, error: 'XENO Compute is unavailable right now' });
  }
  res.status(200).set({ 'content-type': 'application/x-ndjson', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
  const reader = upstream.body.getReader();
  // caller gone: the machine kills the command. res 'close', not req 'close': Node has already emitted req 'close' by
  // the time this runs (the body was read before the await above), so a req listener added here never fired.
  res.on('close', () => reader.cancel().catch(() => {}));
  try { for (;;) { const { done, value } = await reader.read(); if (done) break; res.write(Buffer.from(value)); } }
  catch { /* upstream closed */ }
  res.end();
});
router.get('/machines/:id/files', ...A, async (req, res) => {
  try {
    const buf = await compute.readMachineFile(req.db, req.actor, req.params.id, { path: req.query.path, workspace: ws(req) });
    res.status(200).set({ 'content-type': 'application/octet-stream', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }).send(buf);
  } catch (e) {
    if (e instanceof compute.ComputeError) return res.status(e.statusCode).json({ success: false, error: e.message, code: e.code });
    console.error('[compute] read file', e); return res.status(500).json({ success: false, error: 'XENO Compute is unavailable right now' });
  }
});
router.put('/machines/:id/files', ...A, express.raw({ type: () => true, limit: '25mb' }), run(async (req) => ({ file: await compute.writeMachineFile(req.db, req.actor, req.params.id, { path: req.query.path, content: Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0), workspace: req.query.workspace }) })));
router.get('/usage', ...A, run(async (req) => ({ usage: await compute.usage(req.db, req.actor, { workspace: ws(req), from: req.query.from, to: req.query.to }) })));
router.get('/usage/split', ...A, run(async (req) => ({ split: await compute.aiVsMachines(req.db, req.actor.kind === 'agent' && req.actor.owner ? req.actor.owner.id : req.actor.id, { from: req.query.from }) })));
router.get('/caps', ...A, run(async (req) => ({ caps: await compute.listCaps(req.db, req.actor, { workspace: ws(req) }) })));
router.put('/caps', ...A, run(async (req) => ({ caps: await compute.setCap(req.db, req.actor, { ...b(req), workspace: ws(req) }) })));
router.put('/rates/:size', ...A, run(async (req) => ({ size: await compute.setRate(req.db, req.actor, { size: req.params.size, creditsPerHour: b(req).creditsPerHour }) })));

// Layer 2: Account Git Author, Encrypted Workspace Secrets (write-only), Blueprints & Snapshots
router.get('/git-author', ...A, run(async (req) => ({ gitAuthor: await blueprints.getGitAuthor(req.db, req.actor) })));
router.put('/git-author', ...A, run(async (req) => ({ gitAuthor: await blueprints.setGitAuthor(req.db, req.actor, b(req)) })));

router.get('/secrets', ...A, run(async (req) => ({ secrets: await blueprints.listWorkspaceSecrets(req.db, req.actor, { workspace: ws(req) }) })));
router.post('/secrets', ...A, run(async (req) => ({ secret: await blueprints.upsertWorkspaceSecret(req.db, req.actor, { ...b(req), workspace: ws(req) }) })));
router.put('/secrets/:name', ...A, run(async (req) => ({ secret: await blueprints.upsertWorkspaceSecret(req.db, req.actor, { ...b(req), name: req.params.name, workspace: ws(req) }) })));
router.delete('/secrets/:name', ...A, run(async (req) => ({ ...(await blueprints.deleteWorkspaceSecret(req.db, req.actor, req.params.name, { workspace: ws(req) })) })));

router.get('/blueprints', ...A, run(async (req) => ({ ...(await blueprints.listBlueprints(req.db, req.actor, { workspace: ws(req) })) })));
router.post('/blueprints', ...A, run(async (req) => ({ blueprint: await blueprints.saveBlueprint(req.db, req.actor, { ...b(req), workspace: ws(req) }) })));
router.put('/blueprints/:id', ...A, run(async (req) => ({ blueprint: await blueprints.saveBlueprint(req.db, req.actor, { ...b(req), id: req.params.id, workspace: ws(req) }) })));
router.delete('/blueprints/:id', ...A, run(async (req) => ({ ...(await blueprints.deleteBlueprint(req.db, req.actor, req.params.id, { workspace: ws(req) })) })));

router.get('/snapshots', ...A, run(async (req) => ({ snapshots: await blueprints.listSnapshots(req.db, req.actor, { workspace: ws(req), blueprintId: req.query.blueprintId || null }) })));
router.post('/snapshots/build', ...A, run(async (req) => ({ snapshot: await blueprints.buildSnapshot(req.db, req.actor, { ...b(req), workspace: ws(req) }) })));
router.get('/snapshots/:id', ...A, run(async (req) => ({ snapshot: await blueprints.getSnapshot(req.db, req.actor, req.params.id, { workspace: ws(req) }) })));
router.get('/snapshots/:id/log', ...A, run(async (req) => ({ snapshotLog: await blueprints.getSnapshotLog(req.db, req.actor, req.params.id, { workspace: ws(req) }) })));
router.post('/snapshots/:id/cancel', ...A, run(async (req) => ({ snapshot: await blueprints.cancelSnapshot(req.db, req.actor, req.params.id, { workspace: ws(req) }) })));

export default router;
