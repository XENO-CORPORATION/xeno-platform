import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isOwnerPrivateUser,
  findOwnerPrivateModel,
  appendOwnerPrivateModelsGrouped,
  appendOwnerPrivateModelsFlat,
  extractWebSearchQuery,
  streamOwnerPrivateChat,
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

  // Shared cache MUST remain untouched for the next non-owner caller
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

test('streamOwnerPrivateChat relays OpenAI SSE into normalized ChatStreamEvent frames', async () => {
  const frames = [];
  const res = {
    statusCode: 200,
    headers: {},
    writableEnded: false,
    status(c) { this.statusCode = c; return this; },
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
    flushHeaders() {},
    write(chunk) { frames.push(String(chunk)); return true; },
    end() { this.writableEnded = true; },
    json(b) { this.jsonBody = b; this.writableEnded = true; return this; },
  };

  let capturedAuth = '';
  let capturedBody = null;
  const fakeFetch = async (_url, init) => {
    capturedAuth = init.headers.Authorization;
    capturedBody = JSON.parse(init.body);
    const sse = [
      'data: {"id":"1","object":"chat.completion.chunk","choices":[{"index":0,"delta":{"role":"assistant","content":""},"finish_reason":null}]}\n\n',
      'data: {"id":"1","object":"chat.completion.chunk","choices":[{"index":0,"delta":{"content":"Hello "},"finish_reason":null}]}\n\n',
      'data: {"id":"1","object":"chat.completion.chunk","choices":[{"index":0,"delta":{"content":"world."},"finish_reason":null}]}\n\n',
      'data: [DONE]\n\n',
    ].join('');
    return new Response(sse, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
  };

  await streamOwnerPrivateChat({
    res,
    model: 'xeno-preview-alpha',
    messages: [{ role: 'user', content: 'hi' }],
    conversationId: 'conv-123',
    userId: OWNER,
    env: ENV,
    fetchImpl: fakeFetch,
  });

  assert.equal(capturedAuth, 'Bearer xeno-owner-test-key');
  assert.equal(capturedBody.conversation_id, 'conv-123');
  assert.equal(capturedBody.stream, true);
  const events = frames
    .map((f) => f.trim())
    .filter((f) => f.startsWith('data: ') && f !== 'data: [DONE]')
    .map((f) => JSON.parse(f.slice(6)));
  assert.deepEqual(events.filter((e) => e.type === 'delta').map((e) => e.text), ['Hello ', 'world.']);
  const result = events.find((e) => e.type === 'result');
  assert.equal(result.text, 'Hello world.');
  assert.equal(result.modelIdUsed, 'xeno-preview-alpha');
  assert.ok(events.some((e) => e.type === 'done'));
  assert.ok(frames.some((f) => f.includes('data: [DONE]')));
});

test('extractWebSearchQuery detects online/latest asks and streams search_start + sources + web_results', async () => {
  assert.equal(extractWebSearchQuery([{ role: 'user', content: 'hello' }]), null);
  assert.equal(extractWebSearchQuery([{ role: 'user', content: 'solve 2*x + 5 = 17' }]), null);
  const q = extractWebSearchQuery([{ role: 'user', content: 'can you search online what is the lastest survival game launched?' }]);
  assert.equal(q, 'what is the latest survival game launched');

  const frames = [];
  const res = {
    statusCode: 200,
    headers: {},
    writableEnded: false,
    status(c) { this.statusCode = c; return this; },
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
    flushHeaders() {},
    write(chunk) { frames.push(String(chunk)); return true; },
    end() { this.writableEnded = true; },
    json(b) { this.jsonBody = b; this.writableEnded = true; return this; },
  };

  let sentBody = null;
  const fakeSearch = {
    async searchAndFetch({ query }) {
      assert.equal(query, 'what is the latest survival game launched');
      return {
        sources: [
          { title: 'New Survival Game', url: 'https://example.com/survival', description: 'Launched Dec 2026.', content: 'Full article.', rank: 1 },
        ],
      };
    },
  };
  const fakeFetch = async (_url, init) => {
    sentBody = JSON.parse(init.body);
    return new Response(
      'data: {"id":"1","object":"chat.completion.chunk","choices":[{"index":0,"delta":{"content":"Launched Dec 2026."},"finish_reason":null}]}\n\ndata: [DONE]\n\n',
      { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
    );
  };

  await streamOwnerPrivateChat({
    res,
    model: 'xeno-preview-alpha',
    messages: [{ role: 'user', content: 'can you search online what is the lastest survival game launched?' }],
    conversationId: 'conv-web',
    userId: OWNER,
    env: ENV,
    fetchImpl: fakeFetch,
    webSearchService: fakeSearch,
  });

  assert.equal(sentBody.web_results.length, 1);
  assert.equal(sentBody.web_results[0].url, 'https://example.com/survival');
  const events = frames
    .map((f) => f.trim())
    .filter((f) => f.startsWith('data: ') && f !== 'data: [DONE]')
    .map((f) => JSON.parse(f.slice(6)));
  assert.ok(events.some((e) => e.type === 'search_start'));
  assert.ok(events.some((e) => e.type === 'search_result' && e.count === 1));
  assert.ok(events.some((e) => e.type === 'sources' && e.sources.length === 1));
  assert.equal(events.find((e) => e.type === 'result')?.toolSources?.length, 1);
});
