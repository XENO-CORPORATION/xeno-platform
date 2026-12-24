/**
 * core-platform-loop-phase3.test.mjs — Real-time Workspace Event Bus, Inbox Clear-Failed Hygiene,
 * Anima Inline Wake Composer, and Open-Source Nav Gate Verification.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  subscribeWorkspaceEvents,
  getCommandCenterFingerprint,
} from '../services/commandCenter.js';
import { archiveFailedNotifications, notify, markNotificationsRead } from '../services/inbox.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`  ✓ ${name}`);
    passed += 1;
  } catch (err) {
    console.error(`  ✗ ${name}\n    ${err?.stack || err}`);
    failed += 1;
  }
}

console.log('Core Platform Loop Phase 3 Tests');

await test('archiveFailedNotifications archives only failed-run kinds and emits inbox_cleared_failed SSE event', async () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const events = [];
  const unsub = subscribeWorkspaceEvents(userId, (ev) => events.push(ev));
  const queries = [];
  const fakeDb = {
    async query(sql, params) {
      queries.push({ sql, params });
      return { rowCount: 4, rows: [] };
    },
  };
  try {
    const out = await archiveFailedNotifications(fakeDb, userId);
    assert.equal(out.archived, 4);
    assert.equal(queries.length, 1);
    assert.match(queries[0].sql, /UPDATE user_notifications/i);
    assert.deepEqual(queries[0].params[1], ['run_failed', 'workflow_failed', 'schedule_failed', 'agent_error']);
    assert.equal(events.length, 1);
    assert.equal(events[0].source, 'inbox_cleared_failed');
  } finally {
    unsub();
  }
});

await test('inbox notify & markNotificationsRead emit real-time workspace SSE dirty events', async () => {
  const userId = '22222222-2222-4222-8222-222222222222';
  const events = [];
  const unsub = subscribeWorkspaceEvents(userId, (ev) => events.push(ev));
  const fakeDb = {
    async query(sql) {
      if (/INSERT INTO user_notifications/i.test(sql)) {
        return { rows: [{ id: '33333333-3333-4333-8333-333333333333' }], rowCount: 1 };
      }
      return { rows: [], rowCount: 1 };
    },
  };
  try {
    const id = await notify(fakeDb, { userId, source: 'tasks', kind: 'assigned', ref: 'T-9', title: 'Test task' });
    assert.equal(id, '33333333-3333-4333-8333-333333333333');
    await markNotificationsRead(fakeDb, userId, 'all');
    assert.equal(events.length, 2);
    assert.equal(events[0].source, 'inbox_created');
    assert.equal(events[1].source, 'inbox_read_all');
  } finally {
    unsub();
  }
});

await test('getCommandCenterFingerprint tracks user_notifications and canvases alongside tasks/anima/acp', async () => {
  const userId = '44444444-4444-4444-8444-444444444444';
  let unread = 3;
  let canvasTs = '2026-12-24T06:00:00.000Z';
  const fakeDb = {
    async query(sql) {
      if (/FROM user_notifications/i.test(sql)) return { rows: [{ unread, latest: '2026-12-24T06:00:00.000Z' }] };
      if (/FROM canvases/i.test(sql)) return { rows: [{ latest: canvasTs }] };
      return { rows: [{}] };
    },
  };
  const fp1 = await getCommandCenterFingerprint(fakeDb, userId);
  unread = 0;
  const fp2 = await getCommandCenterFingerprint(fakeDb, userId);
  canvasTs = '2026-12-24T06:05:00.000Z';
  const fp3 = await getCommandCenterFingerprint(fakeDb, userId);
  assert.notEqual(fp1, fp2, 'fingerprint must change when unread notification count changes');
  assert.notEqual(fp2, fp3, 'fingerprint must change when canvas updated_at changes');
});

await test('xenoTasks.js emits real-time dirty events across all task mutation paths', () => {
  const src = fs.readFileSync(path.join(repoRoot, 'src/server/services/xenoTasks.js'), 'utf8');
  for (const tag of ['task_created', 'task_updated', 'task_transitioned', 'task_claimed', 'task_commented', 'task_deleted', 'task_restored', 'task_delegated', 'task_activity', 'task_handoff']) {
    assert.ok(src.includes(`'${tag}'`), `xenoTasks.js missing real-time SSE emission for ${tag}`);
  }
});

await test('workspace frontend fans out xeno:workspace-dirty across Overview, Tasks, Inbox, Canvas & Anima with inline composer', () => {
  const home = fs.readFileSync(path.join(repoRoot, 'prototypes/xeno-workspace/platform-home.js'), 'utf8');
  const tasks = fs.readFileSync(path.join(repoRoot, 'prototypes/xeno-workspace/platform-tasks.js'), 'utf8');
  const area = fs.readFileSync(path.join(repoRoot, 'prototypes/xeno-workspace/platform-area.js'), 'utf8');
  const canvas = fs.readFileSync(path.join(repoRoot, 'prototypes/xeno-workspace/platform-canvas.js'), 'utf8');
  const anima = fs.readFileSync(path.join(repoRoot, 'prototypes/xeno-workspace/platform-anima.js'), 'utf8');

  assert.ok(home.includes("new CustomEvent('xeno:workspace-dirty'"), 'platform-home.js must broadcast xeno:workspace-dirty');
  assert.ok(home.includes('data-cc-clear-failed'), 'platform-home.js must expose Clear failed button');
  assert.ok(tasks.includes("addEventListener('xeno:workspace-dirty'"), 'platform-tasks.js must subscribe to xeno:workspace-dirty');
  assert.ok(area.includes("addEventListener('xeno:workspace-dirty'"), 'platform-area.js must subscribe to xeno:workspace-dirty');
  assert.ok(area.includes('clearFailed'), 'platform-area.js must expose XENO_INBOX.clearFailed');
  assert.ok(canvas.includes("addEventListener('xeno:workspace-dirty'"), 'platform-canvas.js must subscribe to xeno:workspace-dirty');
  assert.ok(anima.includes("addEventListener('xeno:workspace-dirty'"), 'platform-anima.js must subscribe to xeno:workspace-dirty');
  assert.ok(anima.includes('data-xan-composer'), 'platform-anima.js must render direct inline wake composer');
});

await test('Header.tsx and Footer.tsx gate Open Source nav links behind VITE_OPEN_SOURCE_LAUNCHED', () => {
  const header = fs.readFileSync(path.join(repoRoot, 'src/components/landing-v3/Header.tsx'), 'utf8');
  const footer = fs.readFileSync(path.join(repoRoot, 'src/components/landing-v3/Footer.tsx'), 'utf8');
  assert.ok(header.includes("VITE_OPEN_SOURCE_LAUNCHED === 'true'"), 'Header.tsx must gate Open Source link');
  assert.ok(footer.includes("VITE_OPEN_SOURCE_LAUNCHED === 'true'"), 'Footer.tsx must gate Open Source link');
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
