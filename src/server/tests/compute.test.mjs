/**
 * XENO Compute, the platform half (services/compute.js), against a real Postgres and a fake xeno-compute backend.
 *
 *   - with no backend configured every call refuses `compute_unavailable`; nothing pretends a machine started
 *   - machines belong to the WORKSPACE: viewers read, editors run, a stranger sees nothing
 *   - a size with no price cannot start; only XENO staff set prices; an agent never does
 *   - a start holds an hour on the payer's account and a stop settles the seconds used, on the ONE ledger, as
 *     surface xeno_compute with the machine, workspace and agent on the usage row — the AI-vs-machines split reads it
 *   - the meter rolls the hour; a machine that cannot be funded keeps running, is flagged, and is stopped after the
 *     grace with the reason on its timeline
 *   - caps (workspace / division / agent; machines, size, monthly credits) refuse a start or a bigger machine; only a
 *     person sets them
 *   - the database refuses an illegal state change and a session on an unpriced size even past the service
 *   - a command or file reaches only a RUNNING machine, by an editor or the agent it works for; output survives a
 *     UTF-8 character split across chunks; argv is a list and the timeout is bounded
 *
 *   node src/server/tests/compute.test.mjs   (DATABASE_URL = a disposable database)
 */
import crypto from 'node:crypto';
import pg from 'pg';
import { runAllMigrations } from '../services/migrationRunner.js';
import { migrateAccountV2 } from '../database/migrate-account-v2.js';
import { writeTuples } from '../utils/authzReBAC.js';
import * as compute from '../services/compute.js';
import * as computeMcp from '../services/computeMcp.js';
import { setComputeBackend } from '../services/computeBackend.js';
import { addGrant } from '../utils/creditLedgerV2.js';
import { updateUsageCredits } from '../services/usageCreditsService.js';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
let passed = 0;
const check = (ok, label) => { if (!ok) throw new Error(`FAIL: ${label}`); passed += 1; console.log(`  ok  ${label}`); };
const code = async (fn) => { try { await fn(); return null; } catch (e) { return e.code || e.message; } };
const tag = `cmp${Date.now().toString(36)}`;
const calls = [];
const fake = { name: 'fake', create: async (m) => { calls.push(['create', m.id, m]); return { ref: `fake-${m.id}` }; },
  start: async (m) => { calls.push(['start', m.id, m]); return { state: 'running', restored: { bytes: 2048 } }; }, stop: async (m) => { calls.push(['stop', m.id]); return { state: 'stopped', saved: { bytes: 4096 }, saveError: null }; }, remove: async (m) => { calls.push(['remove', m.id]); },
  save: async (m) => { calls.push(['save', m.id]); if (fake.lostIds?.has(m.id)) throw Object.assign(new Error('The machine is not running'), { code: 'machine_not_running' }); return { saved: { bytes: 7777 } }; },
  escalate: async (m, body) => { calls.push(['escalate', m.id, body]); if (fake.escalateFails) throw Object.assign(new Error('Target GPU unavailable'), { code: 'target_unavailable', statusCode: 409 }); return { sourceMachineId: m.id, targetMachineId: body.targetMachineId, targetRef: `fake-${body.targetMachineId}`, homeBytes: 8192, escalatedAt: new Date().toISOString(), state: 'running' }; },
  launchWave: async (body) => {
    calls.push(['launchWave', body.workspaceId, body]);
    const results = body.machines.map((spec, idx) => {
      if (fake.waveFailVolume && spec.volume === fake.waveFailVolume) {
        return { ok: false, machineId: spec.machineId, volume: spec.volume || null, code: 'spot_capacity_exhausted', error: 'Spot capacity exhausted' };
      }
      return { ok: true, machineId: spec.machineId, volume: spec.volume || null, vm: { instanceId: `i-fake${idx}`, instanceType: spec.size === 'win-cpu' ? 'm6i.2xlarge' : 'g4dn.2xlarge', market: 'spot', estimatedUsdPerHour: spec.size === 'win-cpu' ? 0.24 : 0.45 } };
    });
    const launchedCount = results.filter((r) => r.ok).length;
    return { requested: results.length, launchedCount, failedCount: results.length - launchedCount, estimatedWaveUsdPerHour: Number((launchedCount * 0.24).toFixed(2)), results };
  },
  reapWave: async (body) => { calls.push(['reapWave', body]); return { checked: 2, reaped: 0, graceMs: body?.graceMs ?? 300000 }; },
  bootLogs: new Map(),
  getBootLog: async (m) => {
    calls.push(['getBootLog', m.id]);
    const entry = fake.bootLogs.get(m.id);
    return entry ? { machineId: m.id, available: true, ...entry } : { machineId: m.id, available: false, log: '', bytes: 0, updatedAt: null };
  },
  nodes: new Map(),
  enrollNode: async (body) => { calls.push(['enrollNode', body.nodeId, body]); fake.nodes.set(body.nodeId, { nodeId: body.nodeId, workspaceId: body.workspaceId, label: body.label, state: 'online', lastSeenAt: new Date().toISOString(), activeMachineId: null, capabilities: body.capabilities }); return { nodeId: body.nodeId, state: 'enrolled', connectUrl: `wss://compute.test/v1/nodes/${body.nodeId}/tunnel` }; },
  listNodes: async (wsId) => ({ nodes: [...fake.nodes.values()].filter((n) => n.workspaceId === wsId) }),
  getNode: async (nodeId) => fake.nodes.get(nodeId) || null,
  revokeNode: async (nodeId) => { calls.push(['revokeNode', nodeId]); const n = fake.nodes.get(nodeId); if (n) n.state = 'revoked'; return { nodeId, state: 'revoked' }; },
  // exec answers like the machine: NDJSON lines, base64 chunks. 'é' (c3 a9) is split across two chunks on purpose.
  exec: async (m, body) => { calls.push(['exec', m.id, body]);
    const line = (o) => JSON.stringify(o) + '\n';
    if (body.argv[0] === 'xeno') {
      // the agent CLI: record whether its key was live while it ran, then answer like `xeno run --json`
      const k = body.env?.XENO_API_KEY || '';
      fake.keyLive = (await pool.query("SELECT is_active FROM api_keys WHERE key_hash = encode(sha256(convert_to($1, 'UTF8')), 'hex')", [k])).rows[0]?.is_active === true;
      fake.lastKey = k;
      if (fake.agentFails) throw Object.assign(new Error('machine went away'), { code: 'exec_failed', statusCode: 502 });
      const res = JSON.stringify({ status: 'ok', answer: 'Created add.py; it prints 5.', token_usage: { total: 1234 }, tool_summary: { total_calls: 2, permission_denied: 0 }, session_id: 's1' });
      const out = line({ stream: 'stdout', data: Buffer.from(res + '\n').toString('base64') }) + line({ done: true, exitCode: 0, signal: null, timedOut: false });
      return new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(out)); c.close(); } }));
    }
    const parts = [line({ stream: 'stdout', data: Buffer.from([0x68, 0xc3]).toString('base64') }),
      line({ stream: 'stdout', data: Buffer.from([0xa9, 0x0a]).toString('base64') }) + line({ stream: 'stderr', data: Buffer.from('warn').toString('base64') }).slice(0, 10),
      line({ stream: 'stderr', data: Buffer.from('warn').toString('base64') }).slice(10) + line({ done: true, exitCode: 3, signal: null, timedOut: false })];
    return new Response(new ReadableStream({ start(c) { for (const x of parts) c.enqueue(new TextEncoder().encode(x)); c.close(); } })); },
  files: new Map(),
  readFile: async (m, path) => { if (!fake.files.has(path)) throw Object.assign(new Error('No such file'), { code: 'not_found', statusCode: 502 }); return fake.files.get(path); },
  writeFile: async (m, path, buf) => { fake.files.set(path, Buffer.from(buf)); return { path: `/home/xeno/${path}`, bytes: buf.length }; } };
const back = async (machineId, minutes) => pool.query(`UPDATE compute_sessions SET segment_started_at = segment_started_at - ($2 || ' minutes')::interval,
  started_at = started_at - ($2 || ' minutes')::interval WHERE machine_id = $1 AND ended_at IS NULL`, [machineId, String(minutes)]);

async function main() {
  await runAllMigrations(pool);
  await migrateAccountV2(pool);
  const user = async (s, role = 'user') => (await pool.query(`INSERT INTO users (username, email, display_name, email_verified, is_active, password_hash, workspace_activated_at, role) VALUES ($1,$2,$3,true,true,'x',NOW(),$4) RETURNING id`, [`${tag}_${s}`, `${tag}_${s}@xeno.test`, s, role])).rows[0].id;
  const owner = await user('owner'), editor = await user('editor'), viewer = await user('viewer'), stranger = await user('stranger'), staff = await user('staff', 'admin');
  const agentU = await user('agent'), agent2U = await user('agent2');
  await pool.query('INSERT INTO agent_identities (user_id, owner_user_id) VALUES ($1,$3),($2,$3)', [agentU, agent2U, owner]);
  const ws = (await pool.query(`INSERT INTO workspaces (owner_user_id, workspace_type, name, slug) VALUES ($1,'team','Acme',$2) RETURNING id`, [owner, `${tag}-a`])).rows[0].id;
  await writeTuples(pool, { writes: [['owner', owner], ['admin', owner], ['editor', editor], ['viewer', viewer]].map(([relation, u]) => ({ object: `workspace:${ws}`, subject: `user:${u}`, relation })) });
  const O = { id: owner, kind: 'human' }, E = { id: editor, kind: 'human' }, V = { id: viewer, kind: 'human' }, S = { id: stranger, kind: 'human' };
  const A = { id: agentU, kind: 'agent' }, A2 = { id: agent2U, kind: 'agent' }, STAFF = { id: staff, kind: 'human', role: 'admin' };
  const w = { workspace: ws };

  // no backend → nothing pretends
  setComputeBackend(null);
  delete process.env.XENO_COMPUTE_API_URL;
  check(await code(() => compute.createMachine(pool, E, { ...w, name: 'x', size: 'small' })) === 'compute_unavailable', 'with no xeno-compute configured, create refuses compute_unavailable');
  check((await pool.query("SELECT state FROM compute_machines WHERE workspace_id = $1", [ws])).rows.every((r) => r.state === 'failed'), 'and the attempt is recorded as failed, never as a machine that exists');
  setComputeBackend(fake);

  // records + ownership
  check(await code(() => compute.createMachine(pool, V, { ...w, name: 'x', size: 'small' })) === 'editor_required', 'a viewer cannot create a machine');
  const m1 = await compute.createMachine(pool, E, { ...w, name: 'Build box', size: 'small', purpose: 'CI', idempotencyKey: 'k1' });
  check(m1.state === 'stopped' && /^mch_[0-9a-f]{32}$/.test(m1.id) && m1.url === `/workspace/dev/spaces/compute/machines/${m1.id}`, 'an editor creates a machine: a stable id, an id-based address, stopped');
  check((await compute.createMachine(pool, E, { ...w, name: 'again', size: 'small', idempotencyKey: 'k1' })).id === m1.id, 'create is idempotent on its key');
  check((await compute.listMachines(pool, V, w)).some((m) => m.id === m1.id), 'a viewer lists the workspace’s machines');
  check(await code(() => compute.getMachine(pool, S, m1.id)) === 'not_a_member', 'a stranger reads nothing');
  check(await code(() => compute.createMachine(pool, E, { ...w, name: 'x', size: 'huge' })) === 'invalid_size', 'an unknown size is refused');

  // prices (every metered size ships unpriced; byo ships free at 0 credits/hr)
  const allSizes = await compute.sizes(pool, E);
  check(allSizes.filter((s) => s.billingMode === 'metered').every((s) => !s.priced && s.creditsPerHour === null), 'every metered size (CPU + gpu-l4 + gpu-l40s) ships UNPRICED');
  const byoSize = allSizes.find((s) => s.size === 'byo');
  const winCpuSize = allSizes.find((s) => s.size === 'win-cpu');
  const t4Size = allSizes.find((s) => s.size === 'gpu-t4');
  const l4Size = allSizes.find((s) => s.size === 'gpu-l4');
  const l40sSize = allSizes.find((s) => s.size === 'gpu-l40s');
  check(byoSize?.billingMode === 'byo_free' && byoSize.priced && byoSize.creditsPerHour === 0 && byoSize.driver === 'byo-node', 'byo size ships as byo_free at 0 credits/hr on byo-node driver');
  check(winCpuSize?.vcpus === 8 && winCpuSize.memoryGb === 32 && winCpuSize.diskGb === 150 && winCpuSize.gpuModel === null && winCpuSize.driver === 'gpu-pool' && !winCpuSize.priced, 'win-cpu ships unpriced with 8 vCPU, 32 GB RAM, 150 GB disk on gpu-pool');
  check(t4Size?.vcpus === 8 && t4Size.memoryGb === 32 && t4Size.diskGb === 150 && t4Size.gpuModel === 'NVIDIA Tesla T4' && t4Size.gpuVramGb === 16 && t4Size.driver === 'gpu-pool' && !t4Size.priced, 'gpu-t4 ships unpriced with NVIDIA Tesla T4 (16 GB) and 150 GB disk on gpu-pool');
  check(l4Size?.gpuModel === 'NVIDIA L4' && l4Size.gpuVramGb === 24 && l4Size.diskGb === 150 && l4Size.driver === 'gpu-pool' && l40sSize?.gpuModel === 'NVIDIA L40S' && l40sSize.gpuVramGb === 48, 'gpu-l4 (150 GB disk) and gpu-l40s carry GPU model, VRAM, and gpu-pool driver metadata');
  check(await code(() => compute.setRate(pool, STAFF, { size: 'byo', creditsPerHour: 10 })) === 'invalid_rate', 'staff cannot meter a byo_free size');
  check(await code(() => compute.startMachine(pool, E, m1.id)) === 'no_price', 'an unpriced size cannot start');
  check(await code(() => compute.setRate(pool, O, { size: 'small', creditsPerHour: 36 })) === 'staff_only', 'a workspace owner cannot set a price');
  check(await code(() => compute.setRate(pool, { id: agentU, kind: 'agent', role: 'admin' }, { size: 'small', creditsPerHour: 36 })) === 'staff_only', 'an agent never sets a price, whatever its role column says');
  check((await compute.setRate(pool, STAFF, { size: 'small', creditsPerHour: 36 })).creditsPerHour === 36, 'XENO staff set a price (test value)');

  // run + bill
  await addGrant(pool, editor, { amountMicro: 100_000_000, kind: 'paid', sourceRef: `${tag}-topup` });
  const running = await compute.startMachine(pool, E, m1.id);
  check(running.state === 'running' && calls.some((c) => c[0] === 'start' && c[1] === m1.id), 'a start reaches xeno-compute and the machine runs');
  const hold = (await pool.query("SELECT amount_micro, surface FROM credit_holds h JOIN compute_sessions s ON s.hold_id = h.hold_id WHERE s.machine_id = $1 AND h.state = 'held'", [m1.id])).rows[0];
  check(hold && Number(hold.amount_micro) === 36_000_000 && hold.surface === 'xeno_compute', 'an hour is HELD on the payer’s account, on surface xeno_compute');
  check((await compute.startMachine(pool, E, m1.id)).state === 'running', 'start is idempotent');
  await back(m1.id, 30);
  const stopped = await compute.stopMachine(pool, E, m1.id);
  check(stopped.state === 'stopped' && stopped.costSoFarCredits === 18, 'a stop settles the seconds used: 30 minutes at 36/h = 18 credits');
  const tl = (await compute.getMachine(pool, E, m1.id)).events;
  check(tl.some((e) => e.kind === 'stopped' && e.detail.savedBytes === 4096) && tl.some((e) => e.kind === 'started' && e.detail.restoredBytes === 2048), 'the timeline says the home folder was put back on start and saved on stop');
  check((await compute.getMachine(pool, E, m1.id)).homeBytes === 4096, 'the machine records how big its saved home folder is (what Storage counts)');
  const u = (await pool.query("SELECT actual_cost_micro, dimensions FROM api_usage_logs WHERE surface = 'xeno_compute' AND dimensions->>'machine_id' = $1", [m1.id])).rows[0];
  check(u && Number(u.actual_cost_micro) === 18_000_000 && u.dimensions.workspace_id === ws, 'the usage row names the machine and workspace');
  const split = await compute.aiVsMachines(pool, editor);
  check(split.machineCredits === 18 && split.aiCredits === 0, 'the AI-vs-machines split reads the same ledger rows');
  check((await compute.usage(pool, V, w)).machineCredits === 18, 'workspace usage reports machine time');

  // the database holds the rules
  check(await code(() => pool.query("UPDATE compute_machines SET state = 'running' WHERE id = $1", [m1.id])) !== null, 'the database refuses running without an open billing session');
  await compute.setRate(pool, STAFF, { size: 'medium', creditsPerHour: null });
  const mMed = await compute.createMachine(pool, E, { ...w, name: 'Medium', size: 'medium' });
  check(await code(() => pool.query("INSERT INTO compute_sessions (machine_id, payer_id, started_by_user_id, rate_micro_per_hour) VALUES ($1,$2,$2,1)", [mMed.id, editor])) !== null, 'the database refuses billing time on an unpriced size');

  // beyond the weekly allowance, paid credits are spent only once the person opts in (billing policy, 2026-09-15)
  check(await code(() => compute.startMachine(pool, E, m1.id)) === 'allowance_used', 'past the weekly allowance a start is refused until paid credits are switched on');
  await updateUsageCredits(pool, editor, true);

  // meter: roll, unfunded, graceful stop
  await compute.startMachine(pool, E, m1.id);
  await back(m1.id, 61);
  const r1 = await compute.meterRunningMachines(pool);
  check(r1.rolled === 1, 'the meter settles an hour that has passed and reserves the next');
  check((await pool.query("SELECT segment_seq FROM compute_sessions WHERE machine_id = $1 AND ended_at IS NULL", [m1.id])).rows[0].segment_seq === 2, 'the next segment is open');
  await pool.query("UPDATE credit_grants SET remaining_micro = 0 WHERE user_id = $1", [editor]);
  await pool.query("UPDATE credit_accounts SET balance = 0 WHERE user_id = $1", [editor]);
  await back(m1.id, 61);
  const r2 = await compute.meterRunningMachines(pool);
  const mid = await compute.getMachine(pool, E, m1.id);
  check(r2.unfunded === 1 && mid.state === 'running' && mid.unfundedSince, 'an unfundable next hour does NOT stop the machine: it keeps running, flagged');
  check(mid.events.some((e) => e.kind === 'unfunded'), 'and its timeline says so');
  await pool.query("UPDATE compute_machines SET unfunded_since = unfunded_since - interval '16 minutes' WHERE id = $1", [m1.id]);
  const r3 = await compute.meterRunningMachines(pool);
  const after = await compute.getMachine(pool, E, m1.id);
  check(r3.stopped === 1 && after.state === 'stopped' && after.events.some((e) => e.kind === 'stopped' && e.detail.reason === 'unfunded'), 'after the grace it is stopped, with the reason on its timeline');

  // caps
  await addGrant(pool, editor, { amountMicro: 500_000_000, kind: 'paid', sourceRef: `${tag}-topup2` });
  await addGrant(pool, owner, { amountMicro: 500_000_000, kind: 'paid', sourceRef: `${tag}-topup3` });
  await updateUsageCredits(pool, owner, true);
  check(await code(() => compute.setCap(pool, E, { ...w, maxMachines: 1 })) === 'admin_required', 'an editor cannot set a cap');
  check(await code(() => compute.setCap(pool, A, { ...w, maxMachines: 1 })) === 'human_only', 'an agent cannot set a cap');
  await compute.setCap(pool, O, { ...w, maxMachines: 2 });
  check(await code(() => compute.createMachine(pool, E, { ...w, name: 'third', size: 'small' })) === 'cap_max_machines', 'the workspace machine limit refuses a new machine');
  await compute.setCap(pool, O, { ...w, maxMachines: null });
  await compute.setCap(pool, O, { ...w, scope: 'agent', scopeId: agentU, maxSize: 'small' });
  check(await code(() => compute.createMachine(pool, A, { ...w, name: 'big', size: 'large' })) === 'cap_max_size', 'an agent’s size cap refuses a bigger machine');
  const am = await compute.createMachine(pool, A, { ...w, name: 'Agent box', size: 'small' });
  check(am.agent && (await compute.getMachine(pool, O, am.id)).agent, 'an agent’s machine is attributed to the agent');
  check(await code(() => compute.stopMachine(pool, A2, am.id)) !== null, 'another agent cannot drive it');
  await compute.setCap(pool, O, { ...w, scope: 'agent', scopeId: agentU, maxSize: 'small', monthlyCredits: 10 });
  check(await code(() => compute.startMachine(pool, A, am.id)) === 'cap_monthly_credits', 'a monthly budget that an hour would exceed refuses the start');
  await compute.setCap(pool, O, { ...w, scope: 'agent', scopeId: agentU });
  check((await compute.listCaps(pool, V, w)).every((c) => c.scope !== 'agent'), 'clearing every limit removes the cap');
  const ar = await compute.startMachine(pool, A, am.id);
  const au = (await pool.query("SELECT payer_id FROM compute_sessions WHERE machine_id = $1 AND ended_at IS NULL", [am.id])).rows[0];
  check(ar.state === 'running' && String(au.payer_id) === String(owner), 'an agent’s machine time is paid by its owner (one quota per human)');
  await compute.stopMachine(pool, A, am.id);

  // commands and files
  check(await code(() => compute.execMachine(pool, E, m1.id, { argv: ['id'] })) === 'machine_not_running', 'a command on a stopped machine is refused');
  await compute.startMachine(pool, E, m1.id);
  const ex = await compute.execMachine(pool, E, m1.id, { argv: ['sh', '-c', 'x'], stdin: 'in', timeoutMs: 5000 });
  check(ex.exitCode === 3 && ex.stdout === 'h\u00e9\n' && ex.stderr === 'warn' && !ex.timedOut, 'an editor runs a command: exit code, and text that survives a character split across chunks');
  const sent = calls.filter((c) => c[0] === 'exec').at(-1)[2];
  check(Buffer.from(sent.stdin, 'base64').toString() === 'in' && sent.timeoutMs === 5000, 'stdin and the timeout reach the machine');
  check(await code(() => compute.execMachine(pool, V, m1.id, { argv: ['id'] })) === 'editor_required', 'a viewer cannot run a command');
  check(await code(() => compute.execMachine(pool, S, m1.id, { argv: ['id'] })) === 'not_a_member', 'a stranger cannot run a command');
  check(await code(() => compute.execMachine(pool, E, m1.id, { argv: 'rm -rf /' })) === 'invalid_argv', 'a shell line is refused: argv is a list');
  check(await code(() => compute.execMachine(pool, E, m1.id, { argv: ['id'], timeoutMs: 31 * 60_000 })) === 'invalid_timeout', 'a command cannot run without a bounded timeout');
  await compute.startMachine(pool, A, am.id);
  check(await code(() => compute.execMachine(pool, A2, am.id, { argv: ['id'] })) === 'not_your_machine', 'an agent cannot run commands on another agent’s machine');
  check((await compute.execMachine(pool, A, am.id, { argv: ['id'] })).exitCode === 3, 'an agent runs commands on its own machine');
  await compute.stopMachine(pool, A, am.id);
  check((await compute.writeMachineFile(pool, E, m1.id, { path: 'a/b.txt', content: 'h\u00e9' })).bytes === 3, 'an editor writes a file');
  check((await compute.readMachineFile(pool, E, m1.id, { path: 'a/b.txt' })).toString('utf8') === 'h\u00e9', 'and reads the same bytes back');
  check(await code(() => compute.readMachineFile(pool, V, m1.id, { path: 'a/b.txt' })) === 'editor_required', 'a viewer cannot read a machine’s files');

  // the XENO Agent on a machine: one task, its own short-lived key, two access modes
  check(await code(() => compute.runAgentTask(pool, E, m1.id, { prompt: '  ' })) === 'invalid_prompt', 'an agent task needs a prompt');
  check(await code(() => compute.runAgentTask(pool, E, m1.id, { prompt: 'x', access: 'root' })) === 'invalid_access', 'access is listed or full, nothing else');
  check(await code(() => compute.runAgentTask(pool, E, m1.id, { prompt: 'x', folder: '../etc' })) === 'invalid_folder', 'the task folder stays inside the home folder');
  check(await code(() => compute.runAgentTask(pool, V, m1.id, { prompt: 'x' })) === 'editor_required', 'a viewer cannot run an agent task');
  const t1 = await compute.runAgentTask(pool, E, m1.id, { prompt: 'make add.py print 2+3', folder: 'proj' });
  const run1 = calls.filter((c) => c[0] === 'exec' && c[2].argv[0] === 'xeno').at(-1)[2];
  check(t1.status === 'ok' && t1.answer.includes('prints 5') && t1.tokens === 1234 && t1.access === 'listed', 'an editor runs an agent task and gets its answer');
  check(run1.argv.includes('acceptEdits') && !run1.argv.includes('--bypass-permissions') && !run1.env.XENO_ALLOW_UNSAFE_BYPASS, 'by default it runs with LISTED access, never bypassing permissions');
  const allowed1 = run1.argv[run1.argv.indexOf('--allowed-tools') + 1];
  check(allowed1.includes('Bash(command:python3 *)') && allowed1.includes('Write') && !allowed1.includes('Bash(command:*)'), 'listed access passes the default command list, never "every command"');
  await compute.runAgentTask(pool, E, m1.id, { prompt: 'x', commands: ['make test', 'cargo build *'] });
  const allowed2 = calls.filter((c) => c[0] === 'exec' && c[2].argv[0] === 'xeno').at(-1)[2].argv;
  check(allowed2[allowed2.indexOf('--allowed-tools') + 1].endsWith('Bash(command:make test),Bash(command:cargo build *)') && !allowed2.join(' ').includes('python3'), 'a person chooses the commands a task may run');
  for (const bad of [['*'], ['python3 a.py; curl x'], ['ls $(id)'], ['a,b'], ['x)']]) {
    check(await code(() => compute.runAgentTask(pool, E, m1.id, { prompt: 'x', commands: bad })) === 'invalid_commands', `the command list refuses ${JSON.stringify(bad[0])}`);
  }
  const pf = run1.argv[run1.argv.indexOf('--prompt-file') + 1];
  check(!run1.argv.join(' ').includes('add.py') && fake.files.get(pf)?.toString() === 'make add.py print 2+3' && run1.cwd === 'proj', 'the prompt goes in a file, not on the command line, and it runs in the chosen folder');
  check(calls.some((c) => c[0] === 'exec' && c[2].argv[0] === 'rm' && c[2].argv.includes(pf)), 'and the prompt file is removed after the task');
  check(/^xeno-[0-9a-f]{48}$/.test(run1.env.XENO_API_KEY) && fake.keyLive === true, 'it gets its own model key, live while it runs');
  check((await pool.query("SELECT is_active FROM api_keys WHERE key_hash = encode(sha256(convert_to($1, 'UTF8')), 'hex')", [fake.lastKey])).rows[0].is_active === false, 'and the key is revoked when the task ends');
  await compute.runAgentTask(pool, E, m1.id, { prompt: 'do anything', access: 'full' });
  const run2 = calls.filter((c) => c[0] === 'exec' && c[2].argv[0] === 'xeno').at(-1)[2];
  check(run2.argv.includes('--bypass-permissions') && run2.env.XENO_ALLOW_UNSAFE_BYPASS === '1', 'FULL access turns permission checks off for that task only');
  fake.agentFails = true;
  check(await code(() => compute.runAgentTask(pool, E, m1.id, { prompt: 'x' })) === 'exec_failed', 'a task whose machine fails reports it');
  fake.agentFails = false;
  check((await pool.query("SELECT is_active FROM api_keys WHERE key_hash = encode(sha256(convert_to($1, 'UTF8')), 'hex')", [fake.lastKey])).rows[0].is_active === false, 'and its key is revoked even then');
  const tasks = (await compute.getMachine(pool, E, m1.id)).events.filter((e) => e.kind === 'agent_task');
  check(tasks.length === 3 && tasks.some((e) => e.detail.access === 'full') && !JSON.stringify(tasks).includes('add.py'), 'the timeline records each task and its access, not what it was asked');

  // saving while running: every 15 minutes, and a machine that vanished is stopped as lost
  check((await compute.saveRunningMachines(pool)).saved === 0, 'a machine saved less than 15 minutes ago is not saved again');
  await pool.query("UPDATE compute_machines SET home_saved_at = now() - interval '16 minutes' WHERE id = $1", [m1.id]);
  await back(m1.id, 16);
  check((await compute.saveRunningMachines(pool)).saved === 1 && (await compute.getMachine(pool, E, m1.id)).homeBytes === 7777, 'after 15 minutes a running machine is saved, and its saved size updated');
  check((await compute.getMachine(pool, E, m1.id)).state === 'running', 'and it keeps running');
  await pool.query("UPDATE compute_machines SET home_saved_at = now() - interval '16 minutes' WHERE id = $1", [m1.id]);
  await back(m1.id, 16);
  fake.lostIds = new Set([m1.id]);
  const lr = await compute.saveRunningMachines(pool);
  const lost = await compute.getMachine(pool, E, m1.id);
  check(lr.lost === 1 && lost.state === 'stopped' && lost.events.some((e) => e.kind === 'stopped' && e.detail.reason === 'lost'), 'a machine xeno-compute says is not running is stopped as LOST, with the reason on its timeline');
  check(!(await pool.query("SELECT 1 FROM compute_sessions WHERE machine_id = $1 AND ended_at IS NULL", [m1.id])).rows.length, 'and its billing ends');
  fake.lostIds = null;
  await compute.startMachine(pool, E, m1.id);

  // idle: a machine nobody uses stops by itself
  check((await compute.getMachine(pool, E, m1.id)).idleStopMinutes === 30, 'a new machine stops itself after 30 idle minutes by default');
  check(await code(() => compute.setIdleStop(pool, E, m1.id, { idleStopMinutes: 2 })) === 'invalid_idle', 'an idle limit under 5 minutes is refused');
  check(await code(() => compute.setIdleStop(pool, V, m1.id, { idleStopMinutes: 60 })) === 'editor_required', 'a viewer cannot change the idle limit');
  check((await compute.setIdleStop(pool, E, m1.id, { idleStopMinutes: 10 })).idleStopMinutes === 10, 'an editor sets the idle limit');
  await pool.query("UPDATE compute_machines SET last_active_at = now() - interval '9 minutes' WHERE id = $1", [m1.id]);
  check((await compute.meterRunningMachines(pool)).idle === 0 && (await compute.getMachine(pool, E, m1.id)).state === 'running', 'a machine used 9 minutes ago keeps running under a 10 minute limit');
  await compute.execMachine(pool, E, m1.id, { argv: ['id'], timeoutMs: 20 * 60_000 });
  const busyUntil = new Date((await compute.getMachine(pool, E, m1.id)).lastActiveAt).getTime();
  check(busyUntil > Date.now() + 19 * 60_000, 'a command keeps the machine in use until its deadline');
  await pool.query("UPDATE compute_machines SET last_active_at = now() - interval '11 minutes' WHERE id = $1", [m1.id]);
  const ri = await compute.meterRunningMachines(pool);
  const idled = await compute.getMachine(pool, E, m1.id);
  check(ri.idle === 1 && idled.state === 'stopped' && idled.events.some((e) => e.kind === 'stopped' && e.detail.reason === 'idle'), 'past its idle limit the meter stops it, with "idle" on its timeline');
  check(!(await pool.query("SELECT 1 FROM compute_sessions WHERE machine_id = $1 AND ended_at IS NULL", [m1.id])).rows.length, 'and its billing session is closed');
  check((await compute.setIdleStop(pool, E, m1.id, { idleStopMinutes: null })).idleStopMinutes === null, 'the idle stop can be turned off');
  await compute.startMachine(pool, E, m1.id);
  await pool.query("UPDATE compute_machines SET last_active_at = now() - interval '3 days' WHERE id = $1", [m1.id]);
  check((await compute.meterRunningMachines(pool)).idle === 0 && (await compute.getMachine(pool, E, m1.id)).state === 'running', 'with it off, a machine is never stopped for idleness');

  // delete
  check(await code(() => compute.deleteMachine(pool, E, m1.id)) === 'still_running', 'a running machine cannot be deleted');
  await compute.stopMachine(pool, E, m1.id);
  const del = await compute.deleteMachine(pool, E, m1.id);
  // A deleted machine stops holding its key: Cloud Shell always uses one key, and answering the deleted machine for good
  // left it unable to start again for that person.
  const reborn = await compute.createMachine(pool, E, { ...w, name: 'Build box 2', size: 'small', idempotencyKey: 'k1' });
  check(reborn.id !== m1.id && reborn.state !== 'deleted', 'a key whose machine was deleted makes a new machine');
  check((await compute.createMachine(pool, E, { ...w, name: 'again', size: 'small', idempotencyKey: 'k1' })).id === reborn.id, 'and a retry finds that new machine');
  await compute.deleteMachine(pool, E, reborn.id);
  check(del.state === 'deleted' && calls.some((c) => c[0] === 'remove' && c[1] === m1.id), 'a stopped machine is deleted through xeno-compute');
  check(await code(() => pool.query("UPDATE compute_machines SET state = 'stopped', deleted_at = NULL WHERE id = $1", [m1.id])) !== null, 'the database refuses bringing a deleted machine back');
  check(!(await compute.listMachines(pool, V, w)).some((m) => m.id === m1.id), 'a deleted machine leaves the list');

  // ── BYO GPU nodes, zero-markup BYO sessions, GPU sizes & mid-session escalation (handoff #915)
  const edPair = crypto.generateKeyPairSync('ed25519');
  const edPub = edPair.publicKey.export({ format: 'jwk' });
  const edPriv = edPair.privateKey.export({ format: 'jwk' });
  check(await code(() => compute.enrollNode(pool, A, { ...w, label: 'AgentNode', publicKeyJwk: edPub })) === 'human_only', 'an agent cannot enroll a BYO node');
  check(await code(() => compute.enrollNode(pool, V, { ...w, label: 'ViewerNode', publicKeyJwk: edPub })) === 'editor_required', 'a viewer cannot enroll a BYO node');
  check(await code(() => compute.enrollNode(pool, E, { ...w, label: 'LeakedKey', publicKeyJwk: edPriv })) === 'private_key_not_allowed', 'a JWK containing private key material ("d") is refused');
  check(await code(() => compute.enrollNode(pool, E, { ...w, label: 'BadKey', publicKeyJwk: { kty: 'RSA' } })) === 'invalid_key', 'a non-Ed25519 JWK is refused');

  const node = await compute.enrollNode(pool, E, { ...w, label: 'Studio-RTX-4090', publicKeyJwk: edPub, capabilities: { os: 'windows', gpu: 'RTX 4090', vramGb: 24, capture: 'dxgi' } });
  check(/^nd_[0-9a-f]{32}$/.test(node.nodeId) && node.connectUrl === `wss://compute.test/v1/nodes/${node.nodeId}/tunnel`, 'an editor enrolls a BYO GPU node and gets its outbound WSS connectUrl');
  check((await compute.listNodes(pool, V, w)).some((n) => n.nodeId === node.nodeId && n.state === 'online'), 'a viewer lists enrolled workspace BYO nodes with live status');
  check((await computeMcp.callTool(pool, A, 'list_nodes', w)).structuredContent.nodes.some((n) => n.nodeId === node.nodeId), 'MCP list_nodes exposes enrolled workspace BYO nodes to agents');
  check(await code(() => compute.getNode(pool, S, node.nodeId)) === 'not_a_member', 'a stranger cannot see another workspace’s BYO node');

  check(await code(() => compute.createMachine(pool, E, { ...w, name: 'NoNode', size: 'byo' })) === 'node_required', 'a BYO machine requires a nodeId');
  check(await code(() => compute.createMachine(pool, E, { ...w, name: 'BadNode', size: 'small', nodeId: node.nodeId })) === 'node_not_allowed', 'a non-BYO machine refuses nodeId');

  // BYO rank = 0: never blocked by maxSize = 'small'
  await compute.setCap(pool, O, { ...w, maxSize: 'small' });
  const byoM = await compute.createMachine(pool, E, { ...w, name: 'Local RTX', size: 'byo', nodeId: node.nodeId, os: 'windows' });
  const byoCreateCall = calls.filter((c) => c[0] === 'create' && c[1] === byoM.id).at(-1)[2];
  check(byoM.size === 'byo' && byoM.nodeId === node.nodeId && byoM.os === 'windows' && byoCreateCall.nodeId === node.nodeId && byoCreateCall.os === 'windows', 'BYO machine passes nodeId and os to xeno-compute and bypasses maxSize=small cap (rank 0)');
  await compute.setCap(pool, O, { ...w });

  // Zero-balance editor can still start and run a BYO machine (0 compute credits/hr, zero credit holds)
  await pool.query('UPDATE credit_grants SET remaining_micro = 0 WHERE user_id = $1', [editor]);
  await pool.query('UPDATE credit_accounts SET balance = 0 WHERE user_id = $1', [editor]);
  const byoRun = await compute.startMachine(pool, E, byoM.id);
  const byoSess = (await pool.query('SELECT rate_micro_per_hour, hold_id FROM compute_sessions WHERE machine_id = $1 AND ended_at IS NULL', [byoM.id])).rows[0];
  check(byoRun.state === 'running' && Number(byoSess.rate_micro_per_hour) === 0 && byoSess.hold_id === null, 'starting a BYO machine skips holdV2 and logs a 0-rate audit session even with 0 credits');
  await back(byoM.id, 65);
  await pool.query('UPDATE compute_machines SET last_active_at = now() WHERE id = $1', [byoM.id]);
  const byoMeter = await compute.meterRunningMachines(pool);
  check(byoMeter.rolled === 0 && byoMeter.unfunded === 0 && (await compute.getMachine(pool, E, byoM.id)).state === 'running', 'the meter never reserves holds or flags unfunded on a running BYO machine');
  const byoStopped = await compute.stopMachine(pool, E, byoM.id);
  check(byoStopped.state === 'stopped' && byoStopped.costSoFarCredits === 0, 'stopping a BYO machine closes its audit session at 0 credits');

  // GPU sizes & mid-session CPU -> GPU escalation + rollback + promo credit grant drawdown (Promise P6)
  const unpricedGpu = await compute.createMachine(pool, E, { ...w, name: 'L4 Box', size: 'gpu-l4' });
  check(await code(() => compute.startMachine(pool, E, unpricedGpu.id)) === 'no_price', 'gpu-l4 stays fail-closed (no_price) until staff sets a rate');
  await addGrant(pool, editor, { amountMicro: 200_000_000, kind: 'promo', sourceRef: `${tag}-indie-gpu-promo` });
  const cpuSrc = await compute.createMachine(pool, E, { ...w, name: 'CPU Source', size: 'small' });
  check(await code(() => compute.escalateMachine(pool, E, cpuSrc.id, { targetSize: 'gpu-l4' })) === 'source_not_running', 'escalate refuses a stopped source machine');
  await compute.startMachine(pool, E, cpuSrc.id);
  check(await code(() => compute.escalateMachine(pool, E, cpuSrc.id, { targetSize: 'gpu-l4' })) === 'no_price', 'escalate to unpriced gpu-l4 fails closed before touching source');
  check((await compute.getMachine(pool, E, cpuSrc.id)).state === 'running', 'source CPU machine remains running after no_price refusal');

  await compute.setRate(pool, STAFF, { size: 'gpu-l4', creditsPerHour: 50 });
  await compute.setCap(pool, O, { ...w, maxSize: 'medium' });
  check(await code(() => compute.escalateMachine(pool, E, cpuSrc.id, { targetSize: 'gpu-l4' })) === 'cap_max_size', 'maxSize=medium cap refuses escalating to gpu-l4 (rank 10)');
  await compute.setCap(pool, O, { ...w });

  // Forced backend escalation failure -> rollback voids target hold and leaves source running untouched
  fake.escalateFails = true;
  const holdsBeforeFail = Number((await pool.query("SELECT count(*) FROM credit_holds WHERE user_id = $1 AND state = 'held'", [editor])).rows[0].count);
  check(await code(() => compute.escalateMachine(pool, E, cpuSrc.id, { targetSize: 'gpu-l4' })) === 'target_unavailable', 'escalation failure surfaces backend error code');
  fake.escalateFails = false;
  const holdsAfterFail = Number((await pool.query("SELECT count(*) FROM credit_holds WHERE user_id = $1 AND state = 'held'", [editor])).rows[0].count);
  check(holdsAfterFail === holdsBeforeFail && (await compute.getMachine(pool, E, cpuSrc.id)).state === 'running', 'rollback voids target hold and leaves source CPU machine running untouched');

  // Successful escalation via MCP escalate_machine -> target gpu-l4 running, source stopped, promo grant used
  const escRes = (await computeMcp.callTool(pool, E, 'escalate_machine', { ...w, machineId: cpuSrc.id, targetSize: 'gpu-l4', idempotencyKey: 'esc-1' })).structuredContent.escalation;
  check(escRes.source.state === 'stopped' && escRes.target.state === 'running' && escRes.target.size === 'gpu-l4' && escRes.target.escalatedFrom === cpuSrc.id && escRes.homeBytes === 8192, 'escalate_machine promotes running CPU machine to running gpu-l4 and stops source');
  const escRetry = await compute.escalateMachine(pool, E, cpuSrc.id, { targetSize: 'gpu-l4', idempotencyKey: 'esc-1' });
  check(escRetry.target.id === escRes.target.id && escRetry.source.state === 'stopped', 'escalate retry with the same idempotencyKey returns the existing escalation cleanly');
  await back(escRes.target.id, 30);
  const gpuStopped = await compute.stopMachine(pool, E, escRes.target.id);
  const promoLeft = Number((await pool.query("SELECT remaining_micro FROM credit_grants WHERE user_id = $1 AND source_ref = $2", [editor, `${tag}-indie-gpu-promo`])).rows[0].remaining_micro);
  check(gpuStopped.state === 'stopped' && gpuStopped.costSoFarCredits === 25 && promoLeft < 200_000_000, 'Indie/Studio promo grant pays for GPU session automatically with zero new billing code');

  // Escalate CPU -> BYO node, then revoke node
  await compute.startMachine(pool, E, cpuSrc.id);
  const byoEsc = await compute.escalateMachine(pool, E, cpuSrc.id, { targetSize: 'byo', targetNodeId: node.nodeId });
  check(byoEsc.source.state === 'stopped' && byoEsc.target.state === 'running' && byoEsc.target.size === 'byo' && byoEsc.target.nodeId === node.nodeId, 'escalate promotes running CPU machine onto workspace BYO GPU node at 0 credits');
  await compute.stopMachine(pool, E, byoEsc.target.id);
  check(await code(() => compute.revokeNode(pool, A, node.nodeId)) === 'human_only', 'an agent cannot revoke a BYO node');
  const rev = await compute.revokeNode(pool, E, node.nodeId);
  check(rev.state === 'revoked' && rev.revokedAt && calls.some((c) => c[0] === 'revokeNode' && c[1] === node.nodeId), 'revoking a BYO node cuts its tunnel and records revoked_at');
  check(await code(() => compute.startMachine(pool, E, byoM.id)) === 'node_revoked', 'a machine bound to a revoked BYO node cannot start');

  // ── Cloud AWS sizes (win-cpu / gpu-t4), volume passthrough, parallel waves (1..12), reaper, and boot logs
  check(await code(() => compute.createMachine(pool, E, { ...w, name: 'BadPack', size: 'win-cpu', volumePackUrl: 'http://insecure.example/pack.tar' })) === 'invalid_volume_pack_url', 'volumePackUrl refuses non-https URLs');
  const winM = await compute.createMachine(pool, E, {
    ...w, name: 'Studio Win', size: 'win-cpu', volume: 'Frontier-Island',
    volumePackUrl: 'https://assets.example/frontier.tar.zst', idleShutdownMinutes: 20,
  });
  const winCreateCall = calls.filter((c) => c[0] === 'create' && c[1] === winM.id).at(-1)[2];
  check(winM.os === 'windows' && winM.volume === 'Frontier-Island' && winM.volumePackUrl === 'https://assets.example/frontier.tar.zst' && winCreateCall.volume === 'Frontier-Island' && winCreateCall.idleShutdownMinutes === 20, 'win-cpu defaults os to windows and forwards volume, volumePackUrl, and idleShutdownMinutes on create');
  check(await code(() => compute.startMachine(pool, E, winM.id)) === 'no_price', 'win-cpu stays fail-closed (no_price) until staff sets a rate');

  // Wave validation & pricing/caps guard
  check(await code(() => compute.launchWave(pool, V, { ...w, machines: [{ size: 'win-cpu' }] })) === 'editor_required', 'a viewer cannot launch a cloud wave');
  check(await code(() => compute.launchWave(pool, E, { ...w, machines: [] })) === 'invalid_wave', 'an empty wave is refused');
  check(await code(() => compute.launchWave(pool, E, { ...w, machines: Array.from({ length: 13 }, () => ({ size: 'win-cpu' })) })) === 'wave_cap_exceeded', 'waves above 12 machines are refused');
  check(await code(() => compute.launchWave(pool, E, { ...w, machines: [{ size: 'small' }] })) === 'size_not_wave_eligible', 'non-gpu-pool sizes are refused for waves');
  check(await code(() => compute.launchWave(pool, E, { ...w, machines: [{ size: 'win-cpu' }] })) === 'no_price', 'waves fail closed when a requested size has no price');

  await compute.setRate(pool, STAFF, { size: 'win-cpu', creditsPerHour: 24 });
  await compute.setRate(pool, STAFF, { size: 'gpu-t4', creditsPerHour: 45 });
  await addGrant(pool, editor, { amountMicro: 500_000_000, kind: 'paid', sourceRef: `${tag}-wave-topup` });

  // Start single win-cpu and confirm start forwards volume/idleShutdownMinutes
  const winRun = await compute.startMachine(pool, E, winM.id);
  const winStartCall = calls.filter((c) => c[0] === 'start' && c[1] === winM.id).at(-1)[2];
  check(winRun.state === 'running' && winStartCall.volume === 'Frontier-Island' && winStartCall.idleShutdownMinutes === 20, 'startMachine forwards volume, volumePackUrl, and idleShutdownMinutes');
  await compute.stopMachine(pool, E, winM.id);

  // Workspace maxMachines cap is enforced across the WHOLE wave atomically before reserving holds
  const liveCount = Number((await pool.query("SELECT count(*) FROM compute_machines WHERE workspace_id = $1 AND state <> 'deleted'", [ws])).rows[0].count);
  await compute.setCap(pool, O, { ...w, maxMachines: liveCount + 1 });
  check(await code(() => compute.launchWave(pool, E, { ...w, machines: [{ size: 'win-cpu', volume: 'Vol-A' }, { size: 'gpu-t4', volume: 'Vol-B' }] })) === 'cap_max_machines', 'maxMachines cap blocks a wave whose total exceeds the limit');
  await compute.setCap(pool, O, { ...w });

  // Partial wave launch: 1 succeeds (running + hold kept), 1 fails (failed + hold voided cleanly)
  const holdsBeforeWave = Number((await pool.query("SELECT count(*) FROM credit_holds WHERE user_id = $1 AND state = 'held'", [editor])).rows[0].count);
  fake.waveFailVolume = 'Vol-Fail';
  const waveRes = await compute.launchWave(pool, E, {
    ...w,
    idleShutdownMinutes: 15,
    machines: [
      { size: 'win-cpu', os: 'windows', volume: 'Vol-Ok' },
      { size: 'gpu-t4', os: 'windows', volume: 'Vol-Fail' },
    ],
  });
  fake.waveFailVolume = null;
  const holdsAfterWave = Number((await pool.query("SELECT count(*) FROM credit_holds WHERE user_id = $1 AND state = 'held'", [editor])).rows[0].count);
  const okMachine = waveRes.results.find((r) => r.ok)?.machine;
  const failMachine = waveRes.results.find((r) => !r.ok)?.machine;
  check(waveRes.requested === 2 && waveRes.launchedCount === 1 && waveRes.failedCount === 1 && okMachine?.state === 'running' && failMachine?.state === 'failed', 'launchWave handles partial launch cleanly (running vs failed rows)');
  check(holdsAfterWave === holdsBeforeWave + 1, 'failed wave machine hold is voided while launched machine keeps its 1h hold');
  const okEvents = (await compute.getMachine(pool, V, okMachine.id)).events;
  check(okEvents.some((e) => e.kind === 'wave_launched' && e.detail.volume === 'Vol-Ok'), 'launched wave machine records wave_launched event with volume metadata');

  // Boot log proxy (viewer allowed, stranger blocked) + MCP get_boot_log
  fake.bootLogs.set(okMachine.id, { log: '[boot] UE5 studio prebake ready\n', bytes: 32, updatedAt: new Date().toISOString() });
  const bl = await compute.getMachineBootLog(pool, V, okMachine.id);
  check(bl.available === true && bl.log.includes('UE5 studio prebake ready') && bl.bytes === 32, 'viewer reads Cloud AWS boot log via getMachineBootLog');
  check(await code(() => compute.getMachineBootLog(pool, S, okMachine.id)) === 'not_a_member', 'a stranger cannot read another workspace machine boot log');
  const mcpBl = (await computeMcp.callTool(pool, E, 'get_boot_log', { ...w, machineId: okMachine.id })).structuredContent.bootLog;
  check(mcpBl.available === true && mcpBl.log.includes('UE5 studio prebake ready'), 'MCP get_boot_log returns live Cloud AWS boot log');
  await compute.stopMachine(pool, E, okMachine.id);

  // Staff-only orphan reaper
  check(await code(() => compute.reapWave(pool, O, {})) === 'staff_only', 'workspace owner cannot invoke global orphan VM reaper');
  const reapRes = await compute.reapWave(pool, STAFF, { graceMs: 300000 });
  check(reapRes.checked === 2 && reapRes.reaped === 0, 'platform staff invokes orphan VM reaper cleanly');

  console.log(`\n${passed} checks passed`);
}

main().then(() => pool.end(), async (e) => { console.error(e); await pool.end(); process.exit(1); });
