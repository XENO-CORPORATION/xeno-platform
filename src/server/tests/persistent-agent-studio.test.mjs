import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  parseAgentDefinition,
  parseMindStudioConfig,
  projectStudioFields,
} from '../services/agentDefinitionSchema.js';
import { entitlementsFor } from '../services/accountPlan.js';
import { resolveAgentCap, DEFAULT_AGENT_CAP } from '../services/agentIdentity.js';

const fail = (code, reason, extra = {}) => {
  const err = new Error(reason);
  err.code = code;
  err.details = { reason, ...extra };
  throw err;
};

test('OWN-03 backwards-compat: legacy definition emits zero extra Studio keys', () => {
  const created = parseAgentDefinition(
    { schemaVersion: 1, instructions: 'Ship carefully.', skills: [], requestedCapabilities: ['tasks:write'] },
    { fail, mode: 'create' },
  );
  assert.deepEqual(Object.keys(created.content).sort(), [
    'instructions',
    'requestedCapabilities',
    'secretReferences',
    'skills',
  ]);
  const revised = parseAgentDefinition(
    { schemaVersion: 1, instructions: 'Ship carefully.', skills: [], requestedCapabilities: ['tasks:write'] },
    { fail, mode: 'revise' },
  );
  assert.deepEqual(revised, created.content);
});

test('AgentDefinitionContentV1 accepts full Persistent Agent Studio payload on create and revise', () => {
  const bridgeId = randomUUID();
  const projectId = randomUUID();
  const secretRef = randomUUID();
  const fullPayload = {
    schemaVersion: 1,
    instructions: 'Build clean, game-ready 3D hard-surface assets.',
    persona: { role: 'Lead 3D Modeling Agent', body: '# Voice\n\nDirect and exact.' },
    specialty: '3d-modeling',
    skills: [{ id: 'skl_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', version: '1.0.0', hash: 'a'.repeat(64) }],
    requestedCapabilities: ['tasks:write', 'storage:write'],
    secretReferences: [{ name: 'MESHY_KEY', ref: secretRef }],
    runtime: {
      kind: 'personal_acp',
      model: 'gemini-4-neon-high',
      effort: 'high',
      acpBridgeId: bridgeId,
      acpProviderId: 'agy',
      acpModelId: 'gemini-4-neon-high',
      harness: 'agy-local',
      hostPreference: 'pc',
      permissionMode: 'edit-with-approval',
      accountProfile: 'auto',
      autoSwitch: true,
      tools: { allow: ['blender.*', 'meshy.*'], deny: ['shell.rm'] },
    },
    plugins: ['blender-bridge', 'xeno-use'],
    mcpPolicy: 'explicit-only',
    mcpServers: [
      { id: 'blender', mode: 'require', required: true, scopes: ['scene:write'] },
      { id: 'meshy', mode: 'allow' },
      { id: 'github', mode: 'deny' },
    ],
    workspaces: [
      { id: 'bunkerverse-assets', label: 'Bunkerverse Assets', kind: 'local-workspace', ref: 'bunkerverse-assets', mode: 'read-write' },
      { id: 'bv-project', label: 'Bunkerverse Project', kind: 'xeno-project', ref: projectId, mode: 'read-only' },
    ],
    guidance: {
      inheritGlobalRules: true,
      inheritProjectInstructions: false,
      inheritAreaGuidance: true,
      inheritProjectAgentsMd: true,
      inheritFiles: ['AGENTS.md', 'docs/3d-standards.md'],
      excludedFiles: ['CLAUDE.md'],
    },
    hooks: [
      { id: 'confirm-render', event: 'PreToolUse', matcher: 'blender.render*', action: 'confirm', timeoutMs: 5000, blocking: true },
      { id: 'post-lint', event: 'PostTurn', matcher: '*', action: 'run-script', command: 'npm run validate:meshes', timeoutMs: 15000, blocking: false, enabled: true },
    ],
  };

  const created = parseAgentDefinition(fullPayload, { fail, mode: 'create' });
  const revised = parseAgentDefinition(fullPayload, { fail, mode: 'revise' });
  assert.deepEqual(created.content, revised);
  assert.equal(revised.specialty, '3d-modeling');
  assert.equal(revised.runtime.harness, 'agy-local');
  assert.equal(revised.runtime.autoSwitch, true);
  assert.equal(revised.mcpPolicy, 'explicit-only');
  assert.equal(revised.mcpServers.length, 3);
  assert.equal(revised.workspaces.length, 2);
  assert.equal(revised.guidance.inheritProjectInstructions, false);
  assert.equal(revised.hooks.length, 2);

  const projected = projectStudioFields(revised);
  assert.equal(projected.specialty, '3d-modeling');
  assert.equal(projected.mcpPolicy, 'explicit-only');
  assert.equal(projected.hooks[1].enabled, true);
});

test('AgentDefinitionContentV1 fails closed on local OS paths, traversal, bad profiles, and invalid hooks', () => {
  const base = { schemaVersion: 1, instructions: 'test', skills: [], requestedCapabilities: [] };

  // Local OS paths & traversal rejected in workspaces
  for (const badRef of ['C:\\Users\\emilian\\repo', 'X:/code/repo', '/etc/passwd', '\\\\server\\share', '~/code', 'a/../escape']) {
    assert.throws(
      () => parseAgentDefinition({
        ...base,
        workspaces: [{ id: 'w1', label: 'Local', kind: 'local-workspace', ref: badRef, mode: 'read-only' }],
      }, { fail, mode: 'revise' }),
      (e) => e.details.reason === 'invalid_workspace_ref',
      `expected rejection for workspace ref ${badRef}`,
    );
  }

  // Local OS paths & traversal rejected in guidance inheritFiles/excludedFiles
  for (const badFile of ['C:\\secret.md', '/etc/hosts', '../parent.md', '~/AGENTS.md']) {
    assert.throws(
      () => parseAgentDefinition({
        ...base,
        guidance: { inheritFiles: [badFile] },
      }, { fail, mode: 'revise' }),
      (e) => e.details.reason === 'invalid_guidance',
      `expected rejection for guidance file ${badFile}`,
    );
  }

  // Email or whitespace rejected in accountProfile
  assert.throws(
    () => parseAgentDefinition({ ...base, runtime: { accountProfile: 'user@example.com' } }, { fail, mode: 'revise' }),
    (e) => e.details.reason === 'invalid_account_profile',
  );
  // Non-boolean autoSwitch rejected
  assert.throws(
    () => parseAgentDefinition({ ...base, runtime: { autoSwitch: 'yes' } }, { fail, mode: 'revise' }),
    (e) => e.details.reason === 'invalid_runtime_auto_switch',
  );
  // Contradictory mcpServer (deny + required: true) rejected
  assert.throws(
    () => parseAgentDefinition({ ...base, mcpServers: [{ id: 'github', mode: 'deny', required: true }] }, { fail, mode: 'revise' }),
    (e) => e.details.reason === 'invalid_mcp_server',
  );
  // run-script hook without command rejected
  assert.throws(
    () => parseAgentDefinition({ ...base, hooks: [{ id: 'h1', event: 'PostTurn', matcher: '*', action: 'run-script' }] }, { fail, mode: 'revise' }),
    (e) => e.details.reason === 'invalid_hook',
  );
  // provenance rejected on revise
  assert.throws(
    () => parseAgentDefinition({ ...base, provenance: { source: 'authored' } }, { fail, mode: 'revise' }),
    (e) => e.details.reason === 'provenance_and_license_are_inherited',
  );
});

test('D7 mind import sanitization forces run-script hooks disabled and strips acpBridgeId', () => {
  const imported = parseMindStudioConfig({
    schemaVersion: 1,
    specialty: 'game-dev',
    runtime: {
      kind: 'personal_acp',
      acpBridgeId: randomUUID(),
      harness: 'claude-local',
      hostPreference: 'hybrid',
      permissionMode: 'ask-first',
      accountProfile: 'auto',
      autoSwitch: true,
    },
    mcpPolicy: 'explicit-only',
    mcpServers: [{ id: 'unreal', mode: 'require', required: true }],
    hooks: [
      { id: 'guard', event: 'PreToolUse', matcher: 'fs.delete', action: 'confirm', enabled: true },
      { id: 'script', event: 'PostTurn', matcher: '*', action: 'run-script', command: 'echo hi', enabled: true },
    ],
  }, { fail, sanitizeForImport: true });

  assert.equal(imported.specialty, 'game-dev');
  assert.equal(imported.runtime.acpBridgeId, undefined, 'machine-specific acpBridgeId stripped on import');
  assert.equal(imported.runtime.autoSwitch, true);
  assert.equal(imported.hooks[0].enabled, true, 'non-script hook keeps enabled');
  assert.equal(imported.hooks[1].enabled, false, 'imported run-script hook forced enabled: false per D7');
});

test('Tier-aware agent caps match Free 5 / Pro 25 / Team·Studio·Internal·Admin 100', async () => {
  assert.equal(DEFAULT_AGENT_CAP, 5);
  assert.equal(entitlementsFor('free').agentCap, 5);
  assert.equal(entitlementsFor('pro').agentCap, 25);
  assert.equal(entitlementsFor('ultra').agentCap, 25);
  assert.equal(entitlementsFor('team').agentCap, 100);
  assert.equal(entitlementsFor('studio').agentCap, 100);
  assert.equal(entitlementsFor('internal').agentCap, 100);

  const mockDb = ({ role = 'user', plan = null, status = 'active' }) => ({
    async query(sql) {
      if (sql.includes('FROM users')) return { rows: [{ role }] };
      if (sql.includes('FROM xeno_account_plans')) return { rows: plan ? [{ plan, status }] : [] };
      return { rows: [] };
    },
  });

  assert.equal(await resolveAgentCap(mockDb({ role: 'user', plan: null }), randomUUID()), 5);
  assert.equal(await resolveAgentCap(mockDb({ role: 'user', plan: 'pro', status: 'active' }), randomUUID()), 25);
  assert.equal(await resolveAgentCap(mockDb({ role: 'user', plan: 'pro', status: 'canceled' }), randomUUID()), 5);
  assert.equal(await resolveAgentCap(mockDb({ role: 'user', plan: 'studio', status: 'active' }), randomUUID()), 100);
  assert.equal(await resolveAgentCap(mockDb({ role: 'admin', plan: null }), randomUUID()), 100);
});
