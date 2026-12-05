import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isOwnerPrivateUser,
  findOwnerPrivateModel,
  appendOwnerPrivateModelsGrouped,
  appendOwnerPrivateModelsFlat,
  completeOwnerPrivateChat,
} from '../src/server/utils/ownerPrivateModels.js';

const OWNER = '632a7e87-b0f6-41f9-9008-62b9ad8ec227';
const OTHER = '11111111-2222-3333-4444-555555555555';

const ENV = {
  XENO_OWNER_PRIVATE_USER_IDS: OWNER,
  XENO_OWNER_PRIVATE_MODELS_JSON: JSON.stringify([
    { id: 'xeno-preview-alpha', name: 'Preview Alpha', company: 'XENO', description: 'Internal preview' },
  ]),
  XENO_OWNER_PRIVATE_API_KEY: 'xeno-owner-test-key',
  XENO_API_BASE_URL: 'https://api.example.test/v1',
};

test('fail-closed user allowlist and model lookup', () => {
  assert.equal(isOwnerPrivateUser(OWNER, ENV), true);
  assert.equal(isOwnerPrivateUser(OTHER, ENV), false);
  assert.equal(isOwnerPrivateUser(null, ENV), false);
  assert.equal(isOwnerPrivateUser(OWNER, {}), false);
  assert.equal(findOwnerPrivateModel('xeno-preview-alpha', ENV)?.id, 'xeno-preview-alpha');
  assert.equal(findOwnerPrivateModel('xeno/xeno-preview-alpha', ENV)?.id, 'xeno-preview-alpha');
  assert.equal(findOwnerPrivateModel('gpt-6-astra', ENV), null);
});

test('appendOwnerPrivateModelsGrouped never mutates shared modelsCache and hides from non-owners', () => {
  const sharedCache = {
    success: true,
    totalCompanies: 1,
    companies: {
      OpenAI: [{ id: 'gpt-6-astra', name: 'GPT-6 Astra' }],
    },
  };

  const nonOwnerRes = appendOwnerPrivateModelsGrouped(sharedCache, OTHER, ENV);
  assert.equal(nonOwnerRes.companies.XENO, undefined);
  assert.equal(nonOwnerRes.totalCompanies, 1);

  const ownerRes = appendOwnerPrivateModelsGrouped(sharedCache, OWNER, ENV);
  assert.equal(ownerRes.totalCompanies, 2);
  assert.equal(ownerRes.companies.XENO.length, 1);
  assert.equal(ownerRes.companies.XENO[0].id, 'xeno-preview-alpha');
  assert.equal(ownerRes.companies.XENO[0].available, true);

  assert.equal(sharedCache.companies.XENO, undefined);
  assert.equal(sharedCache.totalCompanies, 1);
  const nonOwnerAfter = appendOwnerPrivateModelsGrouped(sharedCache, OTHER, ENV);
  assert.equal(nonOwnerAfter.companies.XENO, undefined);
});

test('appendOwnerPrivateModelsFlat isolates owner vs non-owner without mutation', () => {
  const base = [{ id: 'gpt-6-astra', name: 'GPT-6 Astra', provider: 'OpenAI' }];
  assert.equal(appendOwnerPrivateModelsFlat(base, OTHER, ENV).length, 1);
  const ownerList = appendOwnerPrivateModelsFlat(base, OWNER, ENV);
  assert.equal(ownerList.length, 2);
  assert.equal(ownerList[0].id, 'xeno-preview-alpha');
  assert.equal(base.length, 1);
});

test('completeOwnerPrivateChat forwards OpenAI tools and owner bearer key cleanly', async () => {
  let capturedAuth = '';
  let capturedBody = null;
  const fakeFetch = async (_url, init) => {
    capturedAuth = init.headers.Authorization;
    capturedBody = JSON.parse(init.body);
    return new Response(
      JSON.stringify({
        choices: [{ message: { role: 'assistant', content: 'Hello world.' }, finish_reason: 'stop' }],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const tools = [{ type: 'function', function: { name: 'web_search', parameters: { type: 'object', properties: { query: { type: 'string' } } } } }];
  const data = await completeOwnerPrivateChat({
    model: 'xeno-preview-alpha',
    messages: [{ role: 'user', content: 'hi' }],
    conversationId: 'conv-123',
    userId: OWNER,
    tools,
    env: ENV,
    fetchImpl: fakeFetch,
  });

  assert.equal(capturedAuth, 'Bearer xeno-owner-test-key');
  assert.equal(capturedBody.conversation_id, 'conv-123');
  assert.equal(capturedBody.tools.length, 1);
  assert.equal(capturedBody.tool_choice, 'auto');
  assert.equal(data.choices[0].message.content, 'Hello world.');
});
