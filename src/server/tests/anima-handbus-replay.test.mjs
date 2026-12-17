import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { executeWakeViaXenoApi } from '../services/animaEngine.js';
import { listHandsStatus, HAND_IDS, NATIVE_XENO_APPS } from '../services/animaHandBus.js';

function createReplayFakeDb() {
  const events = [];
  const outbox = new Map();
  const approvals = [];

  return {
    events,
    outbox,
    approvals,
    async query(sql, params = []) {
      const s = String(sql).trim();
      if (/SELECT \* FROM anima_session_events WHERE anima_id = \$1 AND operation_id = \$2/i.test(s)) {
        const hit = events.find((e) => e.anima_id === params[0] && e.operation_id === params[1]);
        return { rows: hit ? [hit] : [], rowCount: hit ? 1 : 0 };
      }
      if (/SELECT COALESCE\(MAX\(seq\), 0\)/i.test(s)) {
        const maxSeq = events.filter((e) => e.wake_id === params[0]).reduce((m, e) => Math.max(m, e.seq), 0);
        return { rows: [{ max_seq: maxSeq }], rowCount: 1 };
      }
      if (/INSERT INTO anima_session_events/i.test(s)) {
        const [animaId, workstreamId, wakeId, seq, eventType, taintLevel, opId, payload, tokensIn, tokensOut, creditsDelta] = params;
        const row = {
          id: crypto.randomUUID(),
          anima_id: animaId,
          workstream_id: workstreamId,
          wake_id: wakeId,
          seq: Number(seq),
          event_type: eventType,
          taint_level: Number(taintLevel || 0),
          operation_id: opId || null,
          payload_json: typeof payload === 'string' ? JSON.parse(payload) : (payload || {}),
          tokens_in: Number(tokensIn || 0),
          tokens_out: Number(tokensOut || 0),
          credits_delta: Number(creditsDelta || 0),
          created_at: new Date().toISOString(),
        };
        events.push(row);
        return { rows: [row], rowCount: 1 };
      }
      if (/FROM anima_session_events/i.test(s) && /WHERE wake_id/i.test(s)) {
        const wakeId = params[0];
        const rows = events.filter((e) => e.wake_id === wakeId).sort((a, b) => a.seq - b.seq);
        return { rows, rowCount: rows.length };
      }
      if (/INSERT INTO anima_outbox_operations/i.test(s)) {
        const [opId, animaId, wakeId, hand, toolName, argsHash] = params;
        if (outbox.has(opId)) return { rows: [], rowCount: 0 };
        const row = {
          operation_id: opId,
          anima_id: animaId,
          wake_id: wakeId,
          hand,
          tool_name: toolName,
          args_hash: argsHash,
          status: 'pending',
          result_json: null,
        };
        outbox.set(opId, row);
        return { rows: [row], rowCount: 1 };
      }
      if (/SELECT \* FROM anima_outbox_operations WHERE operation_id/i.test(s)) {
        const row = outbox.get(params[0]);
        return { rows: row ? [row] : [], rowCount: row ? 1 : 0 };
      }
      if (/UPDATE anima_outbox_operations/i.test(s)) {
        const [opId, status, resultJson] = params;
        const row = outbox.get(opId);
        if (row) {
          row.status = status;
          row.result_json = typeof resultJson === 'string' ? JSON.parse(resultJson) : resultJson;
        }
        return { rows: row ? [row] : [], rowCount: row ? 1 : 0 };
      }
      if (/INSERT INTO anima_approvals/i.test(s)) {
        const [animaId, ownerId, wakeId, toolName, summary, payload] = params;
        const row = {
          id: crypto.randomUUID(),
          anima_id: animaId,
          owner_user_id: ownerId,
          wake_id: wakeId,
          tool_name: toolName,
          action_summary: summary,
          action_payload: typeof payload === 'string' ? JSON.parse(payload) : payload,
          state: 'pending',
        };
        approvals.push(row);
        return { rows: [row], rowCount: 1 };
      }
      if (/FROM compute_machines/i.test(s)) {
        return { rows: [{ id: 'mch_11112222333344445555666677778888', state: 'running', region: 'eu' }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    },
  };
}

test('Phase 2: 6-Hand Bus exposes all 6 hands & native XENO apps cleanly', async () => {
  const db = createReplayFakeDb();
  const ownerId = crypto.randomUUID();
  const hands = await listHandsStatus(db, ownerId, {
    id: crypto.randomUUID(),
    owner_user_id: ownerId,
    allowed_tools: { read: true, write: true, web: true, code: true },
    mcp_categories: ['tasks', 'projects', 'depot'],
  });

  assert.equal(hands.length, 6);
  assert.deepEqual(hands.map((h) => h.id), HAND_IDS);
  assert.equal(hands.find((h) => h.id === 'xeno_api_mcp').online, true);
  assert.equal(hands.find((h) => h.id === 'cloud_vm_browser').online, true);
  assert.deepEqual(hands.find((h) => h.id === 'desktop_apps').apps, NATIVE_XENO_APPS);
});

test('Phase 2 (C3): exact-checkpoint crash replay executes 0 duplicate LLM turns & 0 duplicate side effects', async () => {
  const db = createReplayFakeDb();
  const animaId = crypto.randomUUID();
  const wakeId = crypto.randomUUID();
  const ownerId = crypto.randomUUID();
  const anima = {
    id: animaId,
    owner_user_id: ownerId,
    name: 'ReplayMind',
    autonomy_mode: 'act',
    allowed_tools: { read: true, write: true, web: false, code: false },
    model_pref: 'xeno-fast',
    mcp_categories: ['tasks'],
  };
  const wake = { id: wakeId, anima_id: animaId, prompt: 'Check tasks and summarize', source_kind: 'manual' };

  let llmCalls = 0;
  let crashOnce = true;

  const fakeFetch = async (_url, init) => {
    const body = JSON.parse(init?.body || '{}');
    llmCalls += 1;
    const hasToolReply = (body.messages || []).some((m) => m.role === 'tool');
    if (!hasToolReply) {
      return {
        ok: true,
        status: 200,
        async json() {
          return {
            choices: [{
              message: {
                role: 'assistant',
                content: '',
                tool_calls: [{
                  id: 'call_1',
                  type: 'function',
                  function: { name: 'tasks_list_projects', arguments: '{}' },
                }],
              },
            }],
            usage: { prompt_tokens: 120, completion_tokens: 30, total_tokens: 150 },
          };
        },
      };
    }
    if (crashOnce) {
      crashOnce = false;
      throw new Error('simulated_worker_oom_crash');
    }
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          choices: [{
            message: {
              role: 'assistant',
              content: JSON.stringify({
                summary: 'Recovered cleanly from checkpoint without replaying turn 0.',
                proposedMemories: [],
                proposedSkills: [],
                channelReply: null,
              }),
            },
          }],
          usage: { prompt_tokens: 150, completion_tokens: 45, total_tokens: 195 },
        };
      },
    };
  };

  process.env.XENO_API_KEY = process.env.XENO_API_KEY || 'test-key-local';
  await assert.rejects(
    () => executeWakeViaXenoApi(db, anima, wake, 'Check tasks', { fetchImpl: fakeFetch }),
    /simulated_worker_oom_crash/,
  );

  const journaledTypes = db.events.map((e) => e.event_type);
  assert.ok(journaledTypes.includes('llm_response'), `expected llm_response in ${journaledTypes.join(',')}`);
  assert.ok(journaledTypes.includes('tool_result'), `expected tool_result in ${journaledTypes.join(',')}`);
  const llmCallsBeforeCrash = llmCalls;

  const resumed = await executeWakeViaXenoApi(db, anima, wake, 'Check tasks', { fetchImpl: fakeFetch });
  assert.equal(resumed.llmCallsReplayed, 1, 'Turn 0 MUST be replayed from durable event journal');
  assert.equal(resumed.llmCallsExecuted, 1, 'Only turn 1 should hit the LLM after crash recovery');
  assert.equal(llmCalls, llmCallsBeforeCrash + 1, 'Total new LLM calls after crash must be exactly 1');
  assert.match(resumed.summary, /Recovered cleanly/);
});

test('Phase 2 (INV-4): readOnlyMode strips all mutating tools before model invocation', async () => {
  const db = createReplayFakeDb();
  const anima = {
    id: crypto.randomUUID(),
    owner_user_id: crypto.randomUUID(),
    name: 'ReadOnlyMind',
    autonomy_mode: 'act',
    allowed_tools: { read: true, write: true, web: true, code: true },
    model_pref: 'xeno-fast',
    mcp_categories: ['tasks', 'projects', 'depot'],
    read_only_mode: true,
  };
  const wake = { id: crypto.randomUUID(), anima_id: anima.id, prompt: 'Inspect only' };

  let seenToolNames = [];
  process.env.XENO_API_KEY = process.env.XENO_API_KEY || 'test-key-local';
  const fakeFetch = async (_url, init) => {
    const body = JSON.parse(init?.body || '{}');
    seenToolNames = (body.tools || []).map((t) => t.function?.name || '');
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          choices: [{
            message: {
              role: 'assistant',
              content: JSON.stringify({ summary: 'Read-only check ok', proposedMemories: [], proposedSkills: [] }),
            },
          }],
          usage: { prompt_tokens: 50, completion_tokens: 20, total_tokens: 70 },
        };
      },
    };
  };

  await executeWakeViaXenoApi(db, anima, wake, 'Inspect only', { fetchImpl: fakeFetch, readOnlyMode: true });
  const mutating = seenToolNames.filter((n) => /(create|update|delete|remove|move|merge|publish|exec|send|post|push|write)/i.test(n));
  assert.deepEqual(mutating, [], `Read-only mode leaked mutating tools: ${mutating.join(', ')}`);
});
