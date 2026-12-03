import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { createDepotAuthorityRouter } from '../routes/depotAuthorityRoutes.js';
import { resolveHandles, tasksSummaryForUser, DepotAuthorityError } from '../services/depotAuthority.js';

const WS_A = '0000000a-0000-4000-8000-00000000000a';
const WS_B = '0000000b-0000-4000-8000-00000000000b';
const USER_EMILIAN = '11111111-1111-4000-8000-111111111111';
const USER_LEAD = '22222222-2222-4000-8000-222222222222';
const USER_OUTSIDER = '33333333-3333-4000-8000-333333333333';
const USER_INACTIVE = '44444444-4444-4000-8000-444444444444';

function makeResolveDb() {
  const members = [
    { ws: WS_A, id: USER_EMILIAN, username: 'Emilian', is_active: true, status: 'active' },
    { ws: WS_A, id: USER_LEAD, username: 'platform-lead', is_active: true, status: 'active' },
    { ws: WS_A, id: USER_INACTIVE, username: 'retired', is_active: false, status: 'suspended' },
    { ws: WS_B, id: USER_OUTSIDER, username: 'outsider', is_active: true, status: 'active' },
  ];
  return {
    async query(sql, params) {
      if (/FROM workspaces w\s+JOIN users u/i.test(sql)) {
        const [wsId, handles] = params;
        const set = new Set(handles);
        const rows = members
          .filter((m) => m.ws === wsId && m.is_active && m.status === 'active' && set.has(m.username.toLowerCase()))
          .map((m) => ({ id: m.id, handle: m.username.toLowerCase() }));
        return { rows };
      }
      throw new Error('Unexpected SQL: ' + sql);
    },
  };
}

function makeTasksDb() {
  const wsMembers = new Map([
    [`${WS_A}:${USER_EMILIAN}`, { owns: true, relations: ['owner'] }],
    [`${WS_A}:${USER_LEAD}`, { owns: false, relations: ['editor'] }],
  ]);
  const tasks = new Map([
    [42, {
      id: 't-uuid-42', number: 42, title: 'Mount Depot UI kit', body: 'Details', kind: 'task',
      status: 'in_progress', priority: 'high', project_id: null, workspace_id: WS_A,
      owner_user_id: USER_EMILIAN, reporter_id: USER_EMILIAN, reporter_kind: 'human',
      assignee_id: USER_LEAD, assignee_name: 'Platform Lead', assignee_is_agent: false,
      reviewer_id: null, delegate_id: null, review_required: false, labels: [],
      created_at: '2026-12-03T10:00:00Z', updated_at: '2026-12-03T10:00:00Z',
    }],
    [99, {
      id: 't-uuid-99', number: 99, title: 'Secret other workspace task', body: '', kind: 'task',
      status: 'todo', priority: 'normal', project_id: null, workspace_id: WS_B,
      owner_user_id: USER_OUTSIDER, reporter_id: USER_OUTSIDER, reporter_kind: 'human',
      assignee_id: USER_OUTSIDER, assignee_name: 'Outsider', assignee_is_agent: false,
      reviewer_id: null, delegate_id: null, review_required: false, labels: [],
      created_at: '2026-12-03T10:00:00Z', updated_at: '2026-12-03T10:00:00Z',
    }],
    [108, {
      id: 't-uuid-108', number: 108, title: 'Private personal task in ws A', body: '', kind: 'task',
      status: 'todo', priority: 'normal', project_id: null, workspace_id: WS_A,
      owner_user_id: USER_EMILIAN, reporter_id: USER_EMILIAN, reporter_kind: 'human',
      assignee_id: null, assignee_name: null, assignee_is_agent: false,
      reviewer_id: null, delegate_id: null, review_required: false, labels: [],
      created_at: '2026-12-03T10:00:00Z', updated_at: '2026-12-03T10:00:00Z',
    }],
  ]);
  return {
    queries: [],
    async query(sql, params = []) {
      this.queries.push({ sql, params });
      if (/FROM workspaces w WHERE w\.id::text = \$1 AND w\.status = 'active'/i.test(sql)) {
        const hit = wsMembers.get(`${params[0]}:${params[1]}`);
        return { rows: hit ? [hit] : [] };
      }
      if (/SELECT DISTINCT t\.number\s+FROM tasks t/i.test(sql)) {
        const [wsId, nums] = params;
        const set = new Set(nums.map(Number));
        const rows = [...tasks.values()]
          .filter((t) => t.workspace_id === wsId && set.has(t.number))
          .map((t) => ({ number: t.number }));
        return { rows };
      }
      if (/WHERE t\.number = \$1 AND t\.deleted_at IS NULL/i.test(sql)) {
        const t = tasks.get(Number(params[0]));
        return { rows: t ? [t] : [] };
      }
      if (/FROM task_events|FROM task_files/i.test(sql)) {
        return { rows: [] };
      }
      return { rows: [] };
    },
  };
}

test('resolveHandles strips @, lowercases, scopes strictly to active workspace members', async () => {
  const db = makeResolveDb();
  const res = await resolveHandles(db, {
    workspace_id: WS_A,
    handles: ['@Emilian', 'platform-lead', 'outsider', 'retired', '  @EMILIAN  ', ''],
  });
  assert.deepEqual(res, {
    resolved: {
      emilian: `user:${USER_EMILIAN}`,
      'platform-lead': `user:${USER_LEAD}`,
    },
  });
  await assert.rejects(
    resolveHandles(db, { workspace_id: 'not-a-uuid', handles: ['emilian'] }),
    (e) => e instanceof DepotAuthorityError && e.code === 'workspace_required' && e.status === 400,
  );
});

test('POST /api/depot/authority/resolve-handles enforces service token and returns resolved handles', async () => {
  const app = express();
  const db = makeResolveDb();
  app.use((req, _res, next) => { req.db = db; next(); });
  app.use('/api/depot/authority', createDepotAuthorityRouter({ getExpected: () => 'svc-secret-token' }));

  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  try {
    const unauth = await fetch(`http://127.0.0.1:${port}/api/depot/authority/resolve-handles`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ workspace_id: WS_A, handles: ['emilian'] }),
    });
    assert.equal(unauth.status, 401);

    const okRes = await fetch(`http://127.0.0.1:${port}/api/depot/authority/resolve-handles`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: 'Bearer svc-secret-token',
      },
      body: JSON.stringify({ workspace_id: WS_A, handles: ['@emilian', 'outsider'] }),
    });
    assert.equal(okRes.status, 200);
    assert.deepEqual(await okRes.json(), { resolved: { emilian: `user:${USER_EMILIAN}` } });
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test('tasksSummaryForUser enforces workspace membership, per-task visibility, and 50-key cap', async () => {
  const db = makeTasksDb();

  // Non-member is rejected with 403
  await assert.rejects(
    tasksSummaryForUser(db, { id: USER_OUTSIDER, kind: 'human' }, { workspace_id: WS_A, keys: ['T-42'] }),
    (e) => e instanceof DepotAuthorityError && e.code === 'not_a_member' && e.status === 403,
  );

  // Member who is assignee on T-42 sees T-42, does NOT see cross-workspace T-99 or private T-108
  const leadRes = await tasksSummaryForUser(db, { id: USER_LEAD, kind: 'human' }, {
    workspace_id: WS_A,
    keys: ['T-42', 'T-99', 'T-108', 'bad-key'],
  });
  assert.deepEqual(Object.keys(leadRes.tasks), ['T-42']);
  assert.deepEqual(leadRes.tasks['T-42'], {
    key: 'T-42',
    title: 'Mount Depot UI kit',
    status: 'in_progress',
    assignee: 'Platform Lead',
    url: 'https://xenosystem.ai/workspace/tasks/T-42',
  });

  // Owner sees both T-42 and T-108, never cross-workspace T-99
  const ownerRes = await tasksSummaryForUser(db, { id: USER_EMILIAN, kind: 'human' }, {
    workspace_id: WS_A,
    keys: ['T-42', 'T-108', 'T-99'],
  });
  assert.deepEqual(Object.keys(ownerRes.tasks).sort(), ['T-108', 'T-42']);

  // 50-key cap: passing 70 distinct keys sends at most 50 numbers to DB
  const manyKeys = Array.from({ length: 70 }, (_, i) => `T-${i + 1}`);
  await tasksSummaryForUser(db, { id: USER_EMILIAN, kind: 'human' }, { workspace_id: WS_A, keys: manyKeys });
  const lastInWsQuery = [...db.queries].reverse().find((q) => /SELECT DISTINCT t\.number/i.test(q.sql));
  assert.equal(lastInWsQuery.params[1].length, 50);
});
