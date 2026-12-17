import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {
  computeProjectHealth,
  buildModeKpis,
  emitWorkspaceEvent,
  subscribeWorkspaceEvents,
  getCommandCenterSnapshot,
  getProjectActivity,
} from '../services/commandCenter.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const PROJECT_ID = '22222222-2222-4222-8222-222222222222';
const ANIMA_ID = '33333333-3333-4333-8333-333333333333';

test('computeProjectHealth derives honest status from live task metrics', () => {
  assert.equal(computeProjectHealth({ total: 0, done: 0, blocked: 0, overdue: 0 }), null);
  assert.equal(computeProjectHealth({ total: 5, done: 2, blocked: 1, overdue: 0 }), 'blocked');
  assert.equal(computeProjectHealth({ total: 5, done: 2, blocked: 0, overdue: 2 }), 'at_risk');
  assert.equal(computeProjectHealth({ total: 5, done: 3, blocked: 0, overdue: 0 }), 'on_track');
});

test('buildModeKpis constructs mode-native 7-day KPI cards and omits empty modes', () => {
  const kpis = buildModeKpis({
    studio: { media: [0, 1, 2, 0, 3, 1, 4], canvases: [0, 0, 1, 0, 1, 0, 2] },
    dev: { agentRuns: [1, 0, 2, 1, 0, 3, 2], animaWakes: [0, 0, 0, 1, 2, 1, 3] },
    office: { docs: [0, 0, 0, 0, 0, 0, 0] },
  });
  assert.equal(kpis.studio.length, 2);
  assert.equal(kpis.studio[0].label, 'Generations');
  assert.equal(kpis.studio[0].value, 11);
  assert.equal(kpis.dev[0].value, 9);
  assert.equal(kpis.dev[1].label, 'Anima wakes');
  assert.equal(kpis.dev[1].value, 7);
  assert.equal(kpis.office, undefined);
});

test('emitWorkspaceEvent fans out only to subscribed user and cleans up on unsubscribe', () => {
  const seenA = [];
  const seenB = [];
  const unsubA = subscribeWorkspaceEvents(USER_ID, (ev) => seenA.push(ev));
  const unsubB = subscribeWorkspaceEvents('99999999-9999-4999-8999-999999999999', (ev) => seenB.push(ev));

  emitWorkspaceEvent(USER_ID, { type: 'command_center_dirty', source: 'anima', ref: ANIMA_ID });
  assert.equal(seenA.length, 1);
  assert.equal(seenA[0].source, 'anima');
  assert.equal(seenA[0].ref, ANIMA_ID);
  assert.equal(seenB.length, 0);

  unsubA();
  emitWorkspaceEvent(USER_ID, { type: 'command_center_dirty', source: 'tasks' });
  assert.equal(seenA.length, 1);
  unsubB();
});

test('getCommandCenterSnapshot aggregates Anima pulse, running jobs, Soul proposals, and projects concurrently', async () => {
  const nowIso = new Date().toISOString();
  const fakeDb = {
    async query(sql) {
      const s = String(sql);
      if (s.includes('FROM anima_instances a') && s.includes('active_triggers')) {
        return {
          rows: [{
            id: ANIMA_ID,
            name: 'Ops Sentinel',
            role: 'Release watcher',
            state: 'awake',
            autonomy_mode: 'within',
            model_pref: 'auto',
            daily_credits_used: '2.5',
            daily_credit_cap: 200,
            last_wake_at: nowIso,
            active_triggers: 2,
            pending_proposals: 1,
            soul_count: 6,
          }],
        };
      }
      if (s.includes('FROM anima_soul_entries se') && s.includes('count(*)')) {
        return { rows: [{ n: 1 }] };
      }
      if (s.includes('FROM anima_soul_entries se') && s.includes('se.entry_kind')) {
        return {
          rows: [{
            id: '44444444-4444-4444-8444-444444444444',
            anima_id: ANIMA_ID,
            entry_kind: 'skill',
            title: 'Auto-verify Gate verdicts',
            body: 'Always inspect Gate receipts before tagging.',
            created_at: nowIso,
            anima_name: 'Ops Sentinel',
          }],
        };
      }
      if (s.includes('FROM anima_wake_queue q') && s.includes("q.state = 'completed'")) {
        return {
          rows: [{
            id: '55555555-5555-4555-8555-555555555555',
            anima_id: ANIMA_ID,
            anima_name: 'Ops Sentinel',
            anima_role: 'Release watcher',
            source_kind: 'cron',
            result_summary: 'Morning brief: 2 tasks ready for review, all Gate checks green.',
            soul_proposals_count: 1,
            credits_used: '0.4',
            ended_at: nowIso,
          }],
        };
      }
      if (s.includes('FROM anima_wake_queue q') && s.includes("q.state IN ('queued', 'waking', 'running')")) {
        return {
          rows: [{
            id: '66666666-6666-4666-8666-666666666666',
            anima_id: ANIMA_ID,
            anima_name: 'Ops Sentinel',
            state: 'running',
            source_kind: 'manual',
            prompt: 'Prepare release summary',
            started_at: nowIso,
            created_at: nowIso,
          }],
        };
      }
      if (s.includes('FROM browser_installations') && s.includes("surface = 'acp'")) {
        return {
          rows: [{
            id: '77777777-7777-4777-8777-777777777777',
            label: 'Workstation ACP',
            acp_providers: [{ id: 'agy' }, { id: 'claude-code' }],
            last_seen_at: nowIso,
          }],
        };
      }
      if (s.includes('FROM chat_projects p') && s.includes('tasks_total')) {
        return {
          rows: [{
            id: PROJECT_ID,
            name: 'XENO Launch',
            description: 'Ship full platform loop',
            area: 'dev',
            workspace_id: null,
            owner_user_id: USER_ID,
            updated_at: nowIso,
            created_at: nowIso,
            division_id: null,
            division_name: 'Engineering',
            tasks_total: 8,
            tasks_done: 5,
            tasks_in_progress: 2,
            tasks_in_review: 1,
            tasks_blocked: 0,
            tasks_overdue: 0,
            my_reviews: 1,
            next_task_title: 'Verify live Command Center',
            next_due_at: null,
            canvas_count: 2,
            chat_count: 4,
            active_runs: 1,
          }],
        };
      }
      return { rows: [] };
    },
  };

  const snap = await getCommandCenterSnapshot(fakeDb, USER_ID);
  assert.equal(snap.animaPulse.totalMinds, 1);
  assert.equal(snap.animaPulse.awakeMinds, 1);
  assert.equal(snap.animaPulse.pendingProposals, 1);
  assert.equal(snap.animaPulse.acpBridgesOnline, 1);
  assert.deepEqual(snap.animaPulse.acpProviders, ['agy', 'claude-code']);
  assert.equal(snap.animaPulse.latestBriefs.length, 1);

  assert.ok(snap.needsYou.some((n) => n.kind === 'anima_soul_proposal'));
  assert.ok(snap.runningNow.some((r) => r.kind === 'anima_wake' && r.state === 'running'));
  assert.equal(snap.projects.length, 1);
  assert.equal(snap.projects[0].tasks.done, 5);
  assert.equal(snap.projects[0].tasks.total, 8);
  assert.equal(snap.projects[0].health, 'on_track');
  assert.equal(snap.projects[0].divisionName, 'Engineering');
  assert.equal(snap.projects[0].milestone.title, 'Verify live Command Center');
});

test('getProjectActivity rejects invalid project IDs fail-closed', async () => {
  await assert.rejects(
    () => getProjectActivity({ query: async () => ({ rows: [] }) }, USER_ID, 'not-a-uuid'),
    (err) => err.status === 400 && err.code === 'invalid_project_id',
  );
});
