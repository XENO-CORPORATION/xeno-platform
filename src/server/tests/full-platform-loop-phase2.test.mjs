/**
 * full-platform-loop-phase2.test.mjs — Deterministic unit & contract proofs for:
 *   1. Dev > Automate Platform Event Bus (10 events, filter validation, idempotent dispatch)
 *   2. Executable Cross-Division Handoffs (HAND-03 offered-only, HAND-05 executing-side payer, Automate emission)
 *   3. T-84 Storage Upload Regression (fail-closed folder placement + folder-scoped resume fingerprint)
 *   4. Satellite Origins (clip + cinema in clientBootstrap)
 *
 * Run: node src/server/tests/full-platform-loop-phase2.test.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as W from '../services/xenoWorkflow.js';
import { offerHandoff, decideHandoff } from '../services/workforceHandoffs.js';
import { buildEndpoints } from '../services/clientBootstrap.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`  ok  ${name}`);
}

const U1 = '11111111-1111-4111-8111-111111111111';
const U2 = '22222222-2222-4222-8222-222222222222';
const U3 = '33333333-3333-4333-8333-333333333333';
const WS1 = '44444444-4444-4444-8444-444444444444';
const DIV1 = '55555555-5555-4555-8555-555555555555';
const DIV2 = '66666666-6666-4666-8666-666666666666';
const PROJ1 = '77777777-7777-4777-8777-777777777777';
const ANIMA1 = '88888888-8888-4888-8888-888888888888';
const TASK1 = '99999999-9999-4999-8999-999999999999';
const HO1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

function makeGraph(event, config = {}) {
  return {
    version: 2,
    nodes: [
      { id: 'trigger', type: 'xeno-platform-trigger', label: 'When', config: { event, ...config }, position: { x: 0, y: 0 } },
    ],
    edges: [],
  };
}

/** Minimal mock DB recording queued workflow runs and serving enabled workflows. */
function makeWorkflowDb(flows) {
  const queuedRuns = [];
  return {
    queuedRuns,
    async query(sql, params = []) {
      const q = String(sql);
      if (q.includes('FROM tasks t LEFT JOIN chat_projects p')) {
        return { rows: [{ workspace_id: WS1, p_owner: U1, owner_user_id: U1 }] };
      }
      if (q.includes("FROM workspaces WHERE owner_user_id = $1 AND workspace_type = 'personal'")) {
        return { rows: [{ id: WS1 }] };
      }
      if (q.includes('FROM chat_projects WHERE id = $1')) {
        return { rows: [{ workspace_id: WS1, owner_user_id: U1 }] };
      }
      if (q.includes('FROM workspace_workflows WHERE workspace_id = $1 AND state = \'enabled\'')) {
        const [wsId, ev] = params;
        return { rows: flows.filter((f) => f.workspace_id === wsId && f.trigger_event === ev) };
      }
      if (q.includes('SELECT count(*)::int AS n FROM workspace_workflow_runs')) {
        return { rows: [{ n: 0 }] };
      }
      if (q.includes('INSERT INTO workspace_workflow_runs')) {
        const [workflowId, workspaceId, eventKey, triggerEvent, input] = params;
        const dup = queuedRuns.some((r) => r.workflowId === workflowId && r.eventKey === eventKey);
        if (dup) return { rowCount: 0, rows: [] };
        queuedRuns.push({ workflowId, workspaceId, eventKey, triggerEvent, input });
        return { rowCount: 1, rows: [{ id: 'run-1' }] };
      }
      return { rows: [], rowCount: 0 };
    },
  };
}

async function main() {
  console.log('Full Platform Loop Phase 2 & T-84 Regression Tests');

  await test('Automate EVENTS contains all 10 platform bus triggers', () => {
    for (const ev of [
      'task.created', 'task.status_changed', 'handoff.offered', 'handoff.accepted',
      'canvas.exported', 'anima.wake.completed', 'support.ticket_created',
      'form.response_submitted', 'schedule', 'webhook',
    ]) {
      assert.ok(W.EVENTS.includes(ev), `missing event ${ev}`);
    }
    assert.equal(W.EVENTS.length, 10);
  });

  await test('analyseGraph validates new trigger filters and rejects malformed values', () => {
    const a1 = W.analyseGraph(makeGraph('task.created', { taskKind: 'bug', taskPriority: 'urgent' }));
    assert.equal(a1.event, 'task.created');
    assert.deepEqual(a1.triggerConfig, { taskKind: 'bug', taskPriority: 'urgent' });
    assert.throws(() => W.analyseGraph(makeGraph('task.created', { taskKind: 'invalid_kind' })), /Not a task kind/);
    assert.throws(() => W.analyseGraph(makeGraph('task.created', { taskPriority: 'p99' })), /Not a task priority/);

    const a2 = W.analyseGraph(makeGraph('handoff.offered', { divisionId: DIV1 }));
    assert.deepEqual(a2.triggerConfig, { divisionId: DIV1 });
    assert.throws(() => W.analyseGraph(makeGraph('handoff.accepted', { divisionId: 'not-a-uuid' })), /Not a division id/);

    const a3 = W.analyseGraph(makeGraph('canvas.exported', { projectId: PROJ1 }));
    assert.deepEqual(a3.triggerConfig, { projectId: PROJ1 });
    assert.throws(() => W.analyseGraph(makeGraph('canvas.exported', { projectId: 'bad' })), /Not a project id/);

    const a4 = W.analyseGraph(makeGraph('anima.wake.completed', { animaId: ANIMA1 }));
    assert.deepEqual(a4.triggerConfig, { animaId: ANIMA1 });
    assert.throws(() => W.analyseGraph(makeGraph('anima.wake.completed', { animaId: 'bad' })), /Not an Anima id/);
  });

  await test('onTaskCreated dispatches matching enabled workflows and honors filters + idempotency', async () => {
    const db = makeWorkflowDb([
      { id: 'wf-bug', workspace_id: WS1, trigger_event: 'task.created', trigger_config: { taskKind: 'bug', taskPriority: 'urgent' }, revision: 1, agent_user_id: null },
      { id: 'wf-feat', workspace_id: WS1, trigger_event: 'task.created', trigger_config: { taskKind: 'feature' }, revision: 1, agent_user_id: null },
    ]);
    const task = { id: TASK1, number: 84, title: 'Fix folder upload', kind: 'bug', priority: 'urgent', status: 'raised', project_id: PROJ1 };
    const r1 = await W.onTaskCreated(db, { task, actorId: U1 });
    assert.equal(r1.queued, 1);
    assert.equal(db.queuedRuns[0].workflowId, 'wf-bug');
    assert.equal(db.queuedRuns[0].input.task.key, 'T-84');
    // Second call with same task id is deduplicated by event_key
    const r2 = await W.onTaskCreated(db, { task, actorId: U1 });
    assert.equal(r2.queued, 0);
  });

  await test('onHandoffOffered, onHandoffAccepted, onCanvasExported, onAnimaWakeCompleted dispatch cleanly', async () => {
    const db = makeWorkflowDb([
      { id: 'wf-ho', workspace_id: WS1, trigger_event: 'handoff.offered', trigger_config: { divisionId: DIV2 }, revision: 1, agent_user_id: null },
      { id: 'wf-ha', workspace_id: WS1, trigger_event: 'handoff.accepted', trigger_config: { divisionId: DIV2 }, revision: 1, agent_user_id: null },
      { id: 'wf-ce', workspace_id: WS1, trigger_event: 'canvas.exported', trigger_config: { projectId: PROJ1 }, revision: 1, agent_user_id: null },
      { id: 'wf-aw', workspace_id: WS1, trigger_event: 'anima.wake.completed', trigger_config: { animaId: ANIMA1 }, revision: 1, agent_user_id: null },
    ]);
    const ho = { id: HO1, work_ref_type: 'task', work_ref_id: TASK1, source_principal_id: U1, target_principal_id: U2, source_division_id: DIV1, target_division_id: DIV2, target_workspace_id: WS1, payer_account_id: U2 };
    assert.equal((await W.onHandoffOffered(db, { handoff: ho, actorId: U1 })).queued, 1);
    assert.equal((await W.onHandoffAccepted(db, { handoff: ho, actorId: U2 })).queued, 1);
    assert.equal((await W.onCanvasExported(db, { canvas: { id: 'c1', name: 'Launch', project: { id: PROJ1 } }, file: { id: 'f1', name: 'Launch.mp4', bytes: 1024 }, workspaceId: WS1, userId: U1 })).queued, 1);
    assert.equal((await W.onAnimaWakeCompleted(db, { anima: { id: ANIMA1, name: 'Atlas', role: 'Ops', owner_user_id: U1, workspace_id: WS1 }, wake: { id: 'w1', source_kind: 'cron' }, summary: 'All clear' })).queued, 1);
    assert.equal(db.queuedRuns.length, 4);
  });

  await test('workforceHandoffs enforces HAND-03, HAND-05 executing-side payer, and target authorization', async () => {
    await assert.rejects(() => offerHandoff({ query: async () => ({ rows: [] }) }, { id: U1 }, { targetPrincipalId: U1, workRefType: 'task', workRefId: TASK1 }), /cannot hand off work to yourself/);

    let handoffRow = {
      id: HO1,
      source_principal_id: U1,
      target_principal_id: U2,
      work_ref_type: 'task',
      work_ref_id: TASK1,
      source_workspace_id: WS1,
      target_workspace_id: WS1,
      source_division_id: DIV1,
      target_division_id: DIV2,
      state: 'offered',
      expires_at: new Date(Date.now() + 3600_000).toISOString(),
      accepted_at: null,
      resolved_at: null,
      payer_account_id: null,
      revision: 1,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    const mockDb = {
      async query(sql, params = []) {
        const q = String(sql);
        if (q.includes('SELECT * FROM workforce_handoffs WHERE id = $1')) return { rows: [handoffRow] };
        if (q.includes('FROM agent_identities WHERE user_id = $1 AND owner_user_id = $2')) return { rows: [] };
        if (q.includes("SET state = 'accepted'")) {
          assert.equal(params[1], U2, 'HAND-05: payer_account_id must be executing side U2');
          handoffRow = { ...handoffRow, state: 'accepted', accepted_at: new Date().toISOString(), payer_account_id: params[1], revision: handoffRow.revision + 1 };
          return { rows: [handoffRow] };
        }
        if (q.includes('FROM workforce_handoffs h')) return { rows: [handoffRow] };
        return { rows: [], rowCount: 0 };
      },
    };

    // Unrelated user U3 is refused (403)
    await assert.rejects(() => decideHandoff(mockDb, { id: U3 }, HO1, { decision: 'accept' }), /Only the receiving principal/);
    // Target U2 accepts cleanly with executing-side payer_account_id = U2
    const accepted = await decideHandoff(mockDb, { id: U2 }, HO1, { decision: 'accept' });
    assert.equal(accepted.handoff.state, 'accepted');
    assert.equal(accepted.handoff.payerAccountId, U2);
    assert.equal(accepted.handoff.revision, 2);
    // HAND-03: terminal handoff cannot be re-decided
    await assert.rejects(() => decideHandoff(mockDb, { id: U2 }, HO1, { decision: 'decline' }), /already accepted/);
  });

  await test('T-84 static regression guards: fail-closed folder placement + folder-scoped resume + direct folder drop', () => {
    const serverUploads = fs.readFileSync(path.join(repoRoot, 'src/server/services/storageUploads.js'), 'utf8');
    assert.ok(serverUploads.includes("code: 'folder_placement_failed'"), 'storageUploads.js must fail closed on folder placement failure');

    const clientUploads = fs.readFileSync(path.join(repoRoot, 'prototypes/xeno-workspace/platform-storage-uploads.js'), 'utf8');
    assert.ok(clientUploads.includes("${folder || 'root'}|${workspace || 'personal'}"), 'resume fingerprint must include folder and workspace');
    assert.ok(clientUploads.includes('s.folder || null') && clientUploads.includes('job.folder || null'), 'resume check must verify matching target folder');

    const clientStorage = fs.readFileSync(path.join(repoRoot, 'prototypes/xeno-workspace/platform-storage.js'), 'utf8');
    assert.ok(clientStorage.includes("e.target.closest?.('.xst [data-xst-folder]')"), 'disk drop handler must target folder rows directly');
    assert.ok(clientStorage.includes("j.state === 'done' && now - (j.finished || 0)"), 'completed upload row must stay visible until folder reload lands');
  });

  await test('clientBootstrap buildEndpoints exposes clip and cinema satellite origins', () => {
    const origins = buildEndpoints('xenosystem.ai');
    assert.equal(origins.clip, 'https://clip.xenosystem.ai');
    assert.equal(origins.cinema, 'https://cinema.xenosystem.ai');
    assert.equal(origins.creator, 'https://creator.xenosystem.ai');
  });

  await test('QA round-2 regressions: enrichCatalogueNodes preserves all 10 trigger events, commandCenter uses status=active, purge cleans storage_item_folders', () => {
    const staleRunnerNodes = [
      {
        type: 'xeno-platform-trigger',
        label: 'Platform Trigger',
        configFields: [
          { key: 'event', type: 'select', options: [{ value: 'task.status_changed', label: 'Legacy' }] },
        ],
      },
      { type: 'http-request', label: 'HTTP', configFields: [] },
    ];
    const nodes = W.enrichCatalogueNodes(staleRunnerNodes);
    const trig = nodes.find((n) => n.type === 'xeno-platform-trigger');
    assert.ok(trig, 'trigger node present');
    const eventField = trig.configFields.find((f) => f.key === 'event');
    assert.equal(eventField.options.length, 10, 'enrichCatalogueNodes must expose all 10 canonical trigger events');
    assert.ok(eventField.options.some((o) => o.value === 'task.created'));
    assert.ok(eventField.options.some((o) => o.value === 'handoff.offered'));
    assert.ok(eventField.options.some((o) => o.value === 'anima.wake.completed'));
    assert.equal(nodes.find((n) => n.type === 'http-request').label, 'HTTP');

    const ccSrc = fs.readFileSync(path.join(repoRoot, 'src/server/services/commandCenter.js'), 'utf8');
    const divFnStart = ccSrc.indexOf('async function loadDivisionsStrip');
    const divFnSlice = ccSrc.slice(divFnStart, divFnStart + 700);
    assert.ok(!divFnSlice.includes('w.deleted_at'), 'loadDivisionsStrip must not query nonexistent workspaces.deleted_at');
    assert.ok(divFnSlice.includes("w.status = 'active'"), 'loadDivisionsStrip must filter active workspaces by w.status');
    assert.ok(!/\bworkspace_members\b/.test(ccSrc), 'commandCenter.js must use relationship_tuples, never nonexistent workspace_members');
    assert.ok(!ccSrc.includes("COALESCE(area, 'office')"), 'commandCenter.js must read user_files area from library_item_areas');

    const orgSrc = fs.readFileSync(path.join(repoRoot, 'src/server/services/libraryOrganise.js'), 'utf8');
    assert.ok(orgSrc.includes('DELETE FROM storage_item_folders WHERE source = $1 AND source_id = $2'), 'purge() must delete storage_item_folders link');

    const foldersSrc = fs.readFileSync(path.join(repoRoot, 'src/server/services/storageFolders.js'), 'utf8');
    assert.ok(foldersSrc.includes('DELETE FROM storage_item_folders i'), 'removeFolder() must clean orphaned purged-file links before empty check');
  });

  console.log(`\nALL ${passed} FULL PLATFORM LOOP PHASE 2 & T-84 TESTS PASSED`);
}

main().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
