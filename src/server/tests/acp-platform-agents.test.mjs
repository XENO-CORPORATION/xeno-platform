/**
 * Unit tests for Personal ACP Platform Agent runtime validation, lending refusal,
 * prompt tooling alignment, and migration invariants.
 *
 * Run: node --test src/server/tests/acp-platform-agents.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isPersonalAcpAgent, assertAgentTransferable, AcpComplianceError } from '../utils/acpComplianceShield.js';
import { createWorkforceResource, WorkforceResourceError } from '../services/workforceResources.js';
import { reviseAgentDefinition, AgentRevisionError } from '../services/workforceAgentRevision.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UUID_A = '11111111-1111-4111-8111-111111111111';
const UUID_B = '22222222-2222-4222-8222-222222222222';
const UUID_C = '33333333-3333-4333-8333-333333333333';

test('workforceResources runtimeOf accepts valid personal_acp runtime and rejects invalid kind/provider/bridge', async () => {
  const badKind = async () => createWorkforceResource(
    { connect: async () => { throw new Error('should_not_connect'); } },
    { actorUserId: UUID_A, clientId: 'test' },
    {
      operationId: UUID_B,
      owner: { type: 'user', id: UUID_A },
      kind: 'agent',
      name: 'Test',
      description: '',
      definition: { schemaVersion: 1, instructions: 'hi', skills: [], requestedCapabilities: [], runtime: { kind: 'raw_proxy' } },
    },
  );
  await assert.rejects(badKind, (e) => e instanceof WorkforceResourceError && e.details.reason === 'invalid_runtime_kind');

  const badProvider = async () => createWorkforceResource(
    { connect: async () => { throw new Error('should_not_connect'); } },
    { actorUserId: UUID_A, clientId: 'test' },
    {
      operationId: UUID_B,
      owner: { type: 'user', id: UUID_A },
      kind: 'agent',
      name: 'Test',
      description: '',
      definition: { schemaVersion: 1, instructions: 'hi', skills: [], requestedCapabilities: [], runtime: { kind: 'personal_acp', acpProviderId: 'INVALID PROVIDER!' } },
    },
  );
  await assert.rejects(badProvider, (e) => e instanceof WorkforceResourceError && e.details.reason === 'invalid_acp_provider');

  // Valid personal_acp passes input parsing and reaches DB connect
  await assert.rejects(
    () => createWorkforceResource(
      { connect: async () => { throw new Error('reached_db_connect'); } },
      { actorUserId: UUID_A, clientId: 'test' },
      {
        operationId: UUID_B,
        owner: { type: 'user', id: UUID_A },
        kind: 'agent',
        name: 'Personal Bot',
        description: '',
        definition: {
          schemaVersion: 1,
          instructions: 'work carefully',
          skills: [],
          requestedCapabilities: [],
          runtime: {
            kind: 'personal_acp',
            acpBridgeId: UUID_C,
            acpProviderId: 'agy',
            acpModelId: 'gemini-4-neon-high',
          },
        },
      },
    ),
    /reached_db_connect/,
  );
});

test('workforceAgentRevision runtimeOf accepts valid personal_acp runtime and rejects bad fields', async () => {
  await assert.rejects(
    () => reviseAgentDefinition(
      { connect: async () => { throw new Error('should_not_connect'); } },
      { actorUserId: UUID_A, clientId: 'test' },
      {
        operationId: UUID_B,
        resourceId: UUID_C,
        baseVersion: 1,
        definition: {
          schemaVersion: 1,
          instructions: 'hi',
          skills: [],
          requestedCapabilities: [],
          runtime: { kind: 'personal_acp', acpBridgeId: 'not-a-uuid' },
        },
      },
    ),
    (e) => e instanceof AgentRevisionError && e.details.reason === 'invalid_acp_bridge_id',
  );

  await assert.rejects(
    () => reviseAgentDefinition(
      { connect: async () => { throw new Error('reached_db_connect'); } },
      { actorUserId: UUID_A, clientId: 'test' },
      {
        operationId: UUID_B,
        resourceId: UUID_C,
        baseVersion: 1,
        definition: {
          schemaVersion: 1,
          instructions: 'hi',
          skills: [],
          requestedCapabilities: [],
          runtime: {
            kind: 'personal_acp',
            acpBridgeId: UUID_C,
            acpProviderId: 'opencode',
            acpModelId: 'opencode/deepseek-v4.1-flash-free',
          },
        },
      },
    ),
    /reached_db_connect/,
  );
});

test('Compliance shield detects personal_acp runtime and blocks transfer/lending', () => {
  const agent = { id: 'agt_1234', runtime: { kind: 'personal_acp', acpProviderId: 'agy' } };
  assert.equal(isPersonalAcpAgent(agent), true);
  assert.throws(
    () => assertAgentTransferable(agent),
    (e) => e instanceof AcpComplianceError && e.status === 403 && e.code === 'personal_subscription_non_transferable',
  );
  assert.equal(isPersonalAcpAgent({ id: 'agt_1234', runtime: { kind: 'xeno_cloud', model: 'gpt-5.5' } }), false);
});

test('20261215120000-agent-personal-acp-runs.sql migration enforces 0-credit personal_acp and preserves xeno_cloud admission invariants', () => {
  const sql = fs.readFileSync(
    path.resolve(__dirname, '../database/migrations/20261215120000-agent-personal-acp-runs.sql'),
    'utf8',
  );
  assert.match(sql, /-- UP/);
  assert.match(sql, /-- DOWN/);
  assert.match(sql, /execution_backend IN \('xeno_cloud', 'personal_acp'\)/);
  assert.match(sql, /execution_backend = 'personal_acp' AND budget_credits = 0/);
  assert.match(sql, /a personal ACP run holds no cloud admission/);
  assert.match(sql, /a cloud run is admitted before it starts/);
});
