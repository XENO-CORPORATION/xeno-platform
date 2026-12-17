import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyToolRisk,
  checkToolApprovalPolicy,
  resolveExecutionEngine,
  parseAnimaStructuredOutput,
  executeWakeViaPersonalAcp,
  executeWakeViaXenoApi,
  recallRelevantSoulEntries,
  listAnimaAvailableModels,
  pickAnimaTextModel,
} from '../services/animaEngine.js';
import { deliverWakeToChannels } from '../workers/animaWakeWorker.js';

const OWNER_ID = '11111111-1111-4111-8111-111111111111';
const ANIMA_ID = '22222222-2222-4222-8222-222222222222';
const WAKE_ID = '33333333-3333-4333-8333-333333333333';
const DIV_ID = '44444444-4444-4444-8444-444444444444';

test('classifyToolRisk and checkToolApprovalPolicy mechanically enforce ask/within/act and mail/spend flags', () => {
  assert.equal(classifyToolRisk('tasks_list_my_tasks').kind, 'read');
  assert.equal(classifyToolRisk('tasks_create_task').kind, 'mutate');
  assert.equal(classifyToolRisk('mail_send_message').kind, 'external_sensitive');
  assert.equal(classifyToolRisk('publish_post_now').kind, 'external_sensitive');

  const askAnima = { autonomy_mode: 'ask', allowed_tools: { web: true, files: true, mail: true, spend: false } };
  assert.equal(checkToolApprovalPolicy(askAnima, 'tasks_list_my_tasks').allowed, true);
  assert.equal(checkToolApprovalPolicy(askAnima, 'tasks_create_task').requiresApproval, true);

  const withinAnima = { autonomy_mode: 'within', allowed_tools: { web: true, files: true, mail: false, spend: false } };
  assert.equal(checkToolApprovalPolicy(withinAnima, 'tasks_create_task').allowed, true);
  assert.equal(checkToolApprovalPolicy(withinAnima, 'publish_post_now').requiresApproval, true);
  assert.equal(checkToolApprovalPolicy(withinAnima, 'mail_list_inbox').requiresApproval, true);

  // Explicitly approved tool bypasses pause on resume
  assert.equal(checkToolApprovalPolicy(withinAnima, 'publish_post_now', { approvedTools: new Set(['publish_post_now']) }).allowed, true);
});

test('resolveExecutionEngine follows auto waterfall (Personal ACP -> Cloud VM -> XENO API) and fails honestly when pinned offline', async () => {
  const baseAnima = { id: ANIMA_ID, owner_user_id: OWNER_ID, execution_engine: 'auto' };
  const onlineBridges = async () => [{ id: 'b1', label: 'Workstation', online: true, providers: [{ providerId: 'agy', models: [{ id: 'gemini-4-neon-low' }] }] }];
  const offlineBridges = async () => [];

  const r1 = await resolveExecutionEngine({}, baseAnima, { listBridges: onlineBridges, shellCheck: async () => true });
  assert.equal(r1.engine, 'personal_acp');
  assert.equal(r1.acp.providerId, 'agy');

  const r2 = await resolveExecutionEngine({}, baseAnima, { listBridges: offlineBridges, shellCheck: async () => true });
  assert.equal(r2.engine, 'cloud_agent');

  const r3 = await resolveExecutionEngine({}, baseAnima, { listBridges: offlineBridges, shellCheck: async () => false });
  assert.equal(r3.engine, 'xeno_api');

  await assert.rejects(
    () => resolveExecutionEngine({}, { ...baseAnima, execution_engine: 'personal_acp' }, { listBridges: offlineBridges }),
    (err) => err.code === 'personal_acp_offline',
  );
});

test('parseAnimaStructuredOutput extracts direct JSON, fenced JSON, and plain text cleanly', () => {
  const a = parseAnimaStructuredOutput('```json\n{"summary":"All clear","proposedMemories":[{"title":"Pref","body":"Short"}],"proposedSkills":[],"channelReply":"Morning!"}\n```');
  assert.equal(a.summary, 'All clear');
  assert.equal(a.proposedMemories.length, 1);
  assert.equal(a.channelReply, 'Morning!');

  const b = parseAnimaStructuredOutput('Plain text fallback brief');
  assert.equal(b.summary, 'Plain text fallback brief');
  assert.deepEqual(b.proposedMemories, []);
});

test('executeWakeViaPersonalAcp runs at 0 credits via owner ACP bridge', async () => {
  const anima = { id: ANIMA_ID, owner_user_id: OWNER_ID, name: 'Brief Mind', model_pref: 'auto' };
  const wake = { id: WAKE_ID, prompt: 'Morning brief' };
  const acpTarget = { bridge: { id: 'b1' }, providerId: 'agy', defaultModelId: 'gemini-4-neon-low' };

  const out = await executeWakeViaPersonalAcp({}, anima, wake, 'System prompt', acpTarget, {
    dispatchSubagent: async (_db, opts) => {
      assert.equal(opts.mcpConfigHint.platformSurface, 'anima');
      assert.equal(opts.mcpConfigHint.workspaceScope, 'platform_only');
      return {
        ok: true,
        turnId: 'turn-123',
        output: { text: JSON.stringify({ summary: '3 priorities today', proposedMemories: [], proposedSkills: [], channelReply: 'Top 3 ready' }) },
      };
    },
  });

  assert.equal(out.engineUsed, 'personal_acp');
  assert.equal(out.creditsUsed, 0);
  assert.equal(out.summary, '3 priorities today');
  assert.equal(out.channelReply, 'Top 3 ready');
});

test('executeWakeViaXenoApi mechanically pauses into anima_approvals when Mind attempts external_sensitive tool', async () => {
  const prevKey = process.env.XENO_API_KEY;
  process.env.XENO_API_KEY = 'test-key';
  const insertedApprovals = [];
  const fakeDb = {
    async query(sql, params) {
      if (String(sql).includes('INSERT INTO anima_approvals')) {
        const row = { id: '99999999-9999-4999-8999-999999999999', tool_name: params[4], state: 'pending' };
        insertedApprovals.push(row);
        return { rows: [row] };
      }
      return { rows: [] };
    },
  };
  const anima = {
    id: ANIMA_ID,
    owner_user_id: OWNER_ID,
    name: 'Growth Mind',
    autonomy_mode: 'within',
    model_pref: 'claude-sonnet-4-6',
    allowed_tools: { web: true, files: true, mail: false, code: false, spend: false },
    mcp_categories: ['publish', 'tasks'],
  };
  const wake = { id: WAKE_ID, prompt: 'Publish launch post' };

  try {
    const out = await executeWakeViaXenoApi(fakeDb, anima, wake, 'System prompt', {
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({
          usage: { total_tokens: 500 },
          choices: [{
            message: {
              content: null,
              tool_calls: [{ id: 'tc_1', function: { name: 'publish_send_post', arguments: JSON.stringify({ text: 'Launching XENO!' }) } }],
            },
          }],
        }),
      }),
    });

    assert.equal(out.awaitingApproval, true);
    assert.equal(insertedApprovals.length, 1);
    assert.equal(insertedApprovals[0].tool_name, 'publish_send_post');
  } finally {
    if (prevKey === undefined) delete process.env.XENO_API_KEY;
    else process.env.XENO_API_KEY = prevKey;
  }
});

test('recallRelevantSoulEntries prioritizes pinned, semantically matching, and Division Collective Skills', async () => {
  const fakeDb = {
    async query(sql) {
      if (String(sql).includes('SELECT id, anima_id, entry_kind')) {
        return {
          rows: [
            { id: 'a1', anima_id: ANIMA_ID, entry_kind: 'memory', title: 'Coffee order', body: 'Likes espresso', tags: [], pinned: false, enabled: true, state: 'kept', shared_division_id: null },
            { id: 'a2', anima_id: 'other-mind', entry_kind: 'skill', title: 'Gate release checklist', body: 'Check depot verdict and sign release', tags: ['release', 'gate'], pinned: false, enabled: true, state: 'kept', shared_division_id: DIV_ID },
            { id: 'a3', anima_id: ANIMA_ID, entry_kind: 'memory', title: 'Tone rule', body: 'Always be concise', tags: [], pinned: true, enabled: true, state: 'kept', shared_division_id: null },
          ],
        };
      }
      return { rows: [] };
    },
  };
  const recalled = await recallRelevantSoulEntries(fakeDb, { id: ANIMA_ID, division_id: DIV_ID }, 'Check gate release verdict', { limit: 2 });
  assert.equal(recalled.length, 2);
  assert.equal(recalled[0].id, 'a3'); // pinned first
  assert.equal(recalled[1].id, 'a2'); // Division Collective Skill matches query!
});

test('deliverWakeToChannels delivers to Telegram, Discord, Slack, and Comms while refusing unsafe URLs', async () => {
  const sent = [];
  const prevTg = process.env.TELEGRAM_BOT_TOKEN;
  process.env.TELEGRAM_BOT_TOKEN = '12345:TEST_TOKEN';
  const fakeDb = {
    async query() {
      return {
        rows: [
          { id: 'c1', kind: 'telegram', external_chat_id: '987654', config_json: {}, enabled: true },
          { id: 'c2', kind: 'discord', config_json: { url: 'https://discord.com/api/webhooks/1/abc' }, enabled: true },
          { id: 'c3', kind: 'slack', config_json: { url: 'http://127.0.0.1/internal' }, enabled: true },
        ],
      };
    },
  };
  try {
    const deliveries = await deliverWakeToChannels(
      fakeDb,
      { id: ANIMA_ID, owner_user_id: OWNER_ID, name: 'Ops Sentinel' },
      { id: WAKE_ID, source_kind: 'cron' },
      {
        summary: 'All systems nominal',
        httpRequest: async (url, opts) => {
          sent.push({ url, body: opts.body });
          return { status: 200 };
        },
      },
    );
    assert.equal(deliveries.find((d) => d.channelId === 'c1')?.status, 'delivered');
    assert.equal(deliveries.find((d) => d.channelId === 'c2')?.status, 'delivered');
    assert.equal(deliveries.find((d) => d.channelId === 'c3')?.status, 'refused');
    assert.ok(sent.some((s) => s.url.includes('api.telegram.org/bot')));
    assert.ok(sent.some((s) => s.url.includes('discord.com/api/webhooks')));
  } finally {
    if (prevTg === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = prevTg;
  }
});

test('listAnimaAvailableModels & pickAnimaTextModel filter out media models and never leak acp:: ids', async () => {
  const fakeDb = {
    async query() {
      return { rows: [{ settings: { models: { defaultModel: 'acp::bridge-1::agy::gemini-4-neon' } } }] };
    },
  };
  const fakeFetch = async () => ({
    ok: true,
    async json() {
      return {
        data: [
          { id: 'nano_banana_3', name: 'Nano Banana 3' },
          { id: 'veo_31_lite', name: 'Veo 3.1 Lite' },
          { id: 'gpt-6.2-astra', display_name: 'GPT-6.2 Astra', execution: { endpoint: '/v1/chat/completions' } },
          { id: 'grok-4.6', display_name: 'Grok 4.6', execution: { endpoint: '/v1/chat/completions' } },
        ],
      };
    },
  });

  const picked = await pickAnimaTextModel(fakeDb, OWNER_ID, 'auto', { fetchImpl: fakeFetch });
  assert.equal(picked, 'gpt-6.2-astra');

  const catalog = await listAnimaAvailableModels(fakeDb, OWNER_ID, {
    fetchImpl: fakeFetch,
    listBridges: async () => [],
  });
  const ids = catalog.xenoModels.map((m) => m.id);
  assert.ok(ids.includes('gpt-6.2-astra'));
  assert.ok(ids.includes('grok-4.6'));
  assert.ok(!ids.includes('nano_banana_3'));
  assert.ok(!ids.includes('veo_31_lite'));
  assert.ok(!catalog.xenoModels[0].label.includes('acp::'));
});
