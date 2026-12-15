/**
 * Canonical `AgentDefinitionContentV1` schema validator shared by:
 *   - `workforceResources.js` (initial agent creation)
 *   - `workforceAgentRevision.js` (immutable definition revisions, OWN-03)
 *   - `platformAgents.js` (create/update/read parity on `/api/agents`)
 *   - `agentMind.js` (`.mind.xeno` export/import round-trip, D1 & D7)
 *
 * All new Persistent Agent Studio fields are strictly ADDITIVE optional keys on
 * `schemaVersion: 1`. When omitted or cleared (null / empty), they are NOT written
 * into `content`, preserving byte-identical canonical JSON and SHA-256 content hashes
 * for every existing definition.
 *
 * Portability & Security Invariants:
 *   - Never persist absolute local OS paths (C:\..., /Users/..., \\server\..., ~/..., ..)
 *     in `workspaces` or `guidance`: Desktop binds local workspace keys to local paths
 *     inside `~/.xeno/agent-bindings.json`.
 *   - Never persist secret values, emails, or tokens in `secretReferences` or `runtime.accountProfile`.
 *   - Imported `run-script` hooks are explicitly normalized to `enabled: false` in `agentMind.js`
 *     until owner-confirmed on Desktop (D7).
 */

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const IDENTIFIER_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._:/@+-]{0,127}$/;
const TOOL_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._:/@+*-]{0,127}$/;
const HASH_PATTERN = /^[a-f0-9]{64}$/;
const BUNDLE_DIGEST_PATTERN = /^sha256:[0-9a-f]{64}$/;
const SECRET_NAME_PATTERN = /^[A-Z][A-Z0-9_]{0,63}$/;
const ACP_PROVIDER_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const ACCOUNT_PROFILE_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/;
const WORKSPACE_REF_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,199}$/;

export const EFFORTS = Object.freeze(['minimal', 'low', 'medium', 'high', 'max']);
export const RUNTIME_KINDS = Object.freeze(['xeno_cloud', 'personal_acp']);
export const RUNTIME_HARNESSES = Object.freeze(['xeno-native', 'codex-local', 'claude-local', 'agy-local', 'opencode-local']);
export const HOST_PREFERENCES = Object.freeze(['pc', 'cloud', 'hybrid']);
export const PERMISSION_MODES = Object.freeze(['ask-first', 'edit-with-approval', 'full-access']);
export const MCP_POLICIES = Object.freeze(['inherit-app', 'explicit-only']);
export const MCP_SERVER_MODES = Object.freeze(['allow', 'require', 'deny']);
export const WORKSPACE_KINDS = Object.freeze(['xeno-project', 'depot-repo', 'local-workspace']);
export const WORKSPACE_MODES = Object.freeze(['read-only', 'read-write']);
export const HOOK_EVENTS = Object.freeze(['PreToolUse', 'PostToolUse', 'PreTurn', 'PostTurn', 'Stop', 'OnError']);
export const HOOK_ACTIONS = Object.freeze(['allow', 'deny', 'confirm', 'notify', 'run-script']);

export const STUDIO_FIELDS = Object.freeze([
  'specialty',
  'plugins',
  'mcpPolicy',
  'mcpServers',
  'workspaces',
  'guidance',
  'hooks',
]);

const DEFINITION_ALLOWED_KEYS = Object.freeze([
  'schemaVersion',
  'instructions',
  'persona',
  'specialty',
  'skills',
  'requestedCapabilities',
  'secretReferences',
  'runtime',
  'plugins',
  'mcpPolicy',
  'mcpServers',
  'workspaces',
  'guidance',
  'hooks',
  'provenance',
  'license',
]);

const RUNTIME_ALLOWED_KEYS = Object.freeze([
  'kind',
  'model',
  'effort',
  'tools',
  'acpBridgeId',
  'acpProviderId',
  'acpModelId',
  'harness',
  'hostPreference',
  'permissionMode',
  'accountProfile',
  'autoSwitch',
]);

const GUIDANCE_ALLOWED_KEYS = Object.freeze([
  'inheritGlobalRules',
  'inheritProjectInstructions',
  'inheritAreaGuidance',
  'inheritProjectAgentsMd',
  'inheritFiles',
  'excludedFiles',
]);

function makeRecord(fail, withFieldDetails) {
  return function rec(value, allowed, field = 'shape') {
    if (!value || typeof value !== 'object' || Array.isArray(value)
      || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) {
      fail('bad_input', withFieldDetails ? `invalid_${field}` : 'invalid_shape');
    }
    const out = Object.create(null);
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== 'string' || !allowed.includes(key)) {
        if (withFieldDetails) fail('bad_input', 'unknown_field', { field: `${field}.${String(key)}` });
        fail('bad_input', 'unknown_field');
      }
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, 'value')) {
        fail('bad_input', withFieldDetails ? `invalid_${field}` : 'invalid_shape');
      }
      out[key] = descriptor.value;
    }
    return out;
  };
}

function strictUuid(value, fail, fieldReason = 'invalid_uuid') {
  if (typeof value !== 'string' || !UUID_PATTERN.test(value)) fail('bad_input', fieldReason);
  return value.toLowerCase();
}

function strictIdentifier(value, fail, reason = 'invalid_identifier') {
  if (typeof value !== 'string' || !IDENTIFIER_PATTERN.test(value)) fail('bad_input', reason);
  return value;
}

function strictToolPattern(value, fail) {
  if (typeof value !== 'string' || !TOOL_PATTERN.test(value)) fail('bad_input', 'invalid_identifier');
  return value;
}

function strictList(value, max, normalize, keyOf, fail, listReason = 'invalid_list') {
  if (!Array.isArray(value) || value.length > max || Object.getPrototypeOf(value) !== Array.prototype) {
    fail('bad_input', listReason);
  }
  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1) fail('bad_input', listReason);
  const result = [];
  for (let i = 0; i < value.length; i++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) fail('bad_input', listReason);
    result.push(normalize(descriptor.value));
  }
  if (new Set(result.map(keyOf)).size !== result.length) fail('bad_input', 'duplicate_reference');
  return result;
}

function isAbsoluteOrTraversalPath(s) {
  if (!s || typeof s !== 'string' || s.includes('\0')) return true;
  if (/^[a-zA-Z]:/.test(s)) return true;         // Windows drive letter
  if (s.startsWith('/') || s.startsWith('\\')) return true; // POSIX root or UNC
  if (s.startsWith('~')) return true;             // Home expansion
  if (s.includes('\\')) return true;              // Backslashes (Windows OS path)
  const segments = s.split('/');
  for (const seg of segments) {
    if (seg === '..' || seg === '.') return true;
  }
  return false;
}

function normalizeRelativeFilePattern(value, fail) {
  if (typeof value !== 'string' || value.includes('\0')) fail('bad_input', 'invalid_guidance');
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 200 || isAbsoluteOrTraversalPath(trimmed)) {
    fail('bad_input', 'invalid_guidance');
  }
  if (trimmed.endsWith('/')) fail('bad_input', 'invalid_guidance');
  return trimmed;
}

function normalizeRuntime(value, rec, fail, withFieldDetails) {
  if (value === null) return null;
  const r = rec(value, RUNTIME_ALLOWED_KEYS, 'runtime');
  const out = {};
  if (Object.hasOwn(r, 'kind') && r.kind !== undefined) {
    if (!RUNTIME_KINDS.includes(r.kind)) fail('bad_input', 'invalid_runtime_kind');
    out.kind = r.kind;
  }
  if (Object.hasOwn(r, 'model') && r.model !== undefined) out.model = strictIdentifier(r.model, fail);
  if (Object.hasOwn(r, 'effort') && r.effort !== undefined) {
    if (!EFFORTS.includes(r.effort)) fail('bad_input', 'invalid_effort');
    out.effort = r.effort;
  }
  if (Object.hasOwn(r, 'acpBridgeId') && r.acpBridgeId !== undefined) {
    out.acpBridgeId = strictUuid(r.acpBridgeId, fail, withFieldDetails ? 'invalid_acp_bridge_id' : 'invalid_shape');
  }
  if (Object.hasOwn(r, 'acpProviderId') && r.acpProviderId !== undefined) {
    if (typeof r.acpProviderId !== 'string' || !ACP_PROVIDER_PATTERN.test(r.acpProviderId)) {
      fail('bad_input', 'invalid_acp_provider');
    }
    out.acpProviderId = r.acpProviderId;
  }
  if (Object.hasOwn(r, 'acpModelId') && r.acpModelId !== undefined) out.acpModelId = strictIdentifier(r.acpModelId, fail);
  if (Object.hasOwn(r, 'harness') && r.harness !== undefined) {
    if (!RUNTIME_HARNESSES.includes(r.harness)) fail('bad_input', 'invalid_runtime_harness');
    out.harness = r.harness;
  }
  if (Object.hasOwn(r, 'hostPreference') && r.hostPreference !== undefined) {
    if (!HOST_PREFERENCES.includes(r.hostPreference)) fail('bad_input', 'invalid_host_preference');
    out.hostPreference = r.hostPreference;
  }
  if (Object.hasOwn(r, 'permissionMode') && r.permissionMode !== undefined) {
    if (!PERMISSION_MODES.includes(r.permissionMode)) fail('bad_input', 'invalid_permission_mode');
    out.permissionMode = r.permissionMode;
  }
  if (Object.hasOwn(r, 'accountProfile') && r.accountProfile !== undefined && r.accountProfile !== null && r.accountProfile !== '') {
    if (typeof r.accountProfile !== 'string' || !ACCOUNT_PROFILE_PATTERN.test(r.accountProfile)) {
      fail('bad_input', 'invalid_account_profile');
    }
    out.accountProfile = r.accountProfile;
  }
  if (Object.hasOwn(r, 'autoSwitch') && r.autoSwitch !== undefined) {
    if (typeof r.autoSwitch !== 'boolean') fail('bad_input', 'invalid_runtime_auto_switch');
    out.autoSwitch = r.autoSwitch;
  }
  if (Object.hasOwn(r, 'tools') && r.tools !== undefined) {
    const t = rec(r.tools, ['allow', 'deny'], 'runtime_tools');
    out.tools = {};
    for (const k of ['allow', 'deny']) {
      if (Object.hasOwn(t, k)) {
        out.tools[k] = strictList(t[k], 128, (x) => strictToolPattern(x, fail), (x) => x, fail);
      }
    }
  }
  return Object.keys(out).length ? out : null;
}

function normalizeSpecialty(value, fail) {
  if (value === null || value === undefined || value === '') return null;
  return strictIdentifier(value, fail, 'invalid_specialty');
}

function normalizePlugins(value, fail) {
  if (value === null || value === undefined) return null;
  const arr = strictList(value, 64, (x) => strictIdentifier(x, fail), (x) => x, fail, 'invalid_plugins');
  return arr.length ? arr : null;
}

function normalizeMcpPolicy(value, fail) {
  if (value === null || value === undefined || value === '') return null;
  if (!MCP_POLICIES.includes(value)) fail('bad_input', 'invalid_mcp_policy');
  return value;
}

function normalizeMcpServers(value, rec, fail) {
  if (value === null || value === undefined) return null;
  const arr = strictList(value, 64, (item) => {
    const s = rec(item, ['id', 'mode', 'required', 'scopes'], 'mcp_server');
    const id = strictIdentifier(s.id, fail);
    const out = { id };
    if (Object.hasOwn(s, 'mode') && s.mode !== undefined) {
      if (!MCP_SERVER_MODES.includes(s.mode)) fail('bad_input', 'invalid_mcp_server');
      out.mode = s.mode;
    }
    if (Object.hasOwn(s, 'required') && s.required !== undefined) {
      if (typeof s.required !== 'boolean') fail('bad_input', 'invalid_mcp_server');
      out.required = s.required;
    }
    if (out.mode === 'deny' && out.required === true) fail('bad_input', 'invalid_mcp_server');
    if (Object.hasOwn(s, 'scopes') && s.scopes !== undefined) {
      out.scopes = strictList(s.scopes, 32, (x) => strictIdentifier(x, fail), (x) => x, fail);
    }
    return out;
  }, (s) => s.id, fail, 'invalid_mcp_servers');
  return arr.length ? arr : null;
}

function normalizeWorkspaces(value, rec, fail) {
  if (value === null || value === undefined) return null;
  const arr = strictList(value, 32, (item) => {
    const w = rec(item, ['id', 'label', 'kind', 'ref', 'mode'], 'workspace');
    const id = strictIdentifier(w.id, fail);
    if (typeof w.label !== 'string' || w.label.includes('\0') || !w.label.trim() || w.label.trim().length > 120) {
      fail('bad_input', 'invalid_workspace');
    }
    if (!WORKSPACE_KINDS.includes(w.kind)) fail('bad_input', 'invalid_workspace');
    if (!WORKSPACE_MODES.includes(w.mode)) fail('bad_input', 'invalid_workspace');
    let ref;
    if (w.kind === 'xeno-project') {
      ref = strictUuid(w.ref, fail, 'invalid_workspace_ref');
    } else {
      if (typeof w.ref !== 'string' || isAbsoluteOrTraversalPath(w.ref) || !WORKSPACE_REF_PATTERN.test(w.ref) || w.ref.endsWith('/')) {
        fail('bad_input', 'invalid_workspace_ref');
      }
      ref = w.ref;
    }
    return { id, label: w.label.trim(), kind: w.kind, ref, mode: w.mode };
  }, (w) => w.id, fail, 'invalid_workspaces');
  return arr.length ? arr : null;
}

function normalizeGuidance(value, rec, fail) {
  if (value === null || value === undefined) return null;
  const g = rec(value, GUIDANCE_ALLOWED_KEYS, 'guidance');
  const out = {};
  for (const flag of ['inheritGlobalRules', 'inheritProjectInstructions', 'inheritAreaGuidance', 'inheritProjectAgentsMd']) {
    if (Object.hasOwn(g, flag) && g[flag] !== undefined) {
      if (typeof g[flag] !== 'boolean') fail('bad_input', 'invalid_guidance');
      out[flag] = g[flag];
    }
  }
  for (const listKey of ['inheritFiles', 'excludedFiles']) {
    if (Object.hasOwn(g, listKey) && g[listKey] !== undefined) {
      const files = strictList(g[listKey], 32, (x) => normalizeRelativeFilePattern(x, fail), (x) => x, fail, 'invalid_guidance');
      if (files.length) out[listKey] = files;
    }
  }
  return Object.keys(out).length ? out : null;
}

function normalizeHooks(value, rec, fail) {
  if (value === null || value === undefined) return null;
  const arr = strictList(value, 32, (item) => {
    const h = rec(item, ['id', 'event', 'matcher', 'action', 'policyRef', 'command', 'timeoutMs', 'blocking', 'enabled'], 'hook');
    const id = strictIdentifier(h.id, fail);
    if (!HOOK_EVENTS.includes(h.event)) fail('bad_input', 'invalid_hook');
    if (typeof h.matcher !== 'string' || h.matcher.includes('\0') || !h.matcher.trim() || h.matcher.trim().length > 128) {
      fail('bad_input', 'invalid_hook');
    }
    if (!HOOK_ACTIONS.includes(h.action)) fail('bad_input', 'invalid_hook');
    const out = { id, event: h.event, matcher: h.matcher.trim(), action: h.action };
    if (Object.hasOwn(h, 'policyRef') && h.policyRef !== undefined && h.policyRef !== null && h.policyRef !== '') {
      out.policyRef = strictIdentifier(h.policyRef, fail);
    }
    if (Object.hasOwn(h, 'command') && h.command !== undefined && h.command !== null && h.command !== '') {
      if (typeof h.command !== 'string' || h.command.includes('\0') || h.command.trim().length > 512) {
        fail('bad_input', 'invalid_hook');
      }
      out.command = h.command.trim();
    }
    if (out.action === 'run-script' && !out.command) fail('bad_input', 'invalid_hook');
    if (Object.hasOwn(h, 'timeoutMs') && h.timeoutMs !== undefined) {
      if (!Number.isSafeInteger(h.timeoutMs) || h.timeoutMs < 100 || h.timeoutMs > 60000) {
        fail('bad_input', 'invalid_hook');
      }
      out.timeoutMs = h.timeoutMs;
    }
    if (Object.hasOwn(h, 'blocking') && h.blocking !== undefined) {
      if (typeof h.blocking !== 'boolean') fail('bad_input', 'invalid_hook');
      out.blocking = h.blocking;
    }
    if (Object.hasOwn(h, 'enabled') && h.enabled !== undefined) {
      if (typeof h.enabled !== 'boolean') fail('bad_input', 'invalid_hook');
      out.enabled = h.enabled;
    }
    return out;
  }, (h) => h.id, fail, 'invalid_hooks');
  return arr.length ? arr : null;
}

/**
 * Validate and normalize an `AgentDefinitionContentV1` payload.
 *
 * @param {object} value Raw definition payload (`{ schemaVersion: 1, instructions, ... }`).
 * @param {{ fail: (code: string, reason: string, extra?: object) => never, mode: 'create' | 'revise' }} opts
 */
export function parseAgentDefinition(value, { fail, mode = 'revise' }) {
  const withFieldDetails = mode === 'revise';
  const rec = makeRecord(fail, withFieldDetails);
  const input = rec(value, DEFINITION_ALLOWED_KEYS, 'definition');

  if (mode === 'revise' && (Object.hasOwn(input, 'provenance') || Object.hasOwn(input, 'license'))) {
    fail('bad_input', 'provenance_and_license_are_inherited');
  }
  if (input.schemaVersion !== 1) fail('bad_input', 'unsupported_definition_schema');

  const instructions = input.instructions;
  if (typeof instructions !== 'string' || instructions.includes('\0') || Buffer.byteLength(instructions, 'utf8') > 32768) {
    fail('bad_input', 'invalid_text');
  }

  const skills = strictList(input.skills, 64, (item) => {
    const skill = rec(item, ['id', 'version', 'hash', 'bundleDigest'], 'skill');
    if (typeof skill.hash !== 'string' || !HASH_PATTERN.test(skill.hash)) fail('bad_input', 'invalid_definition_hash');
    if (Object.hasOwn(skill, 'bundleDigest') && (typeof skill.bundleDigest !== 'string' || !BUNDLE_DIGEST_PATTERN.test(skill.bundleDigest))) {
      fail('bad_input', 'invalid_definition_hash');
    }
    return {
      id: strictIdentifier(skill.id, fail),
      version: strictIdentifier(skill.version, fail),
      hash: skill.hash,
      ...(skill.bundleDigest ? { bundleDigest: skill.bundleDigest } : {}),
    };
  }, (s) => s.id, fail);

  const requestedCapabilities = strictList(input.requestedCapabilities, 64, (x) => strictIdentifier(x, fail), (x) => x, fail);

  const secretReferences = strictList(Object.hasOwn(input, 'secretReferences') ? input.secretReferences : [], 32, (item) => {
    const ref = rec(item, ['name', 'ref'], 'secret_reference');
    if (typeof ref.name !== 'string' || !SECRET_NAME_PATTERN.test(ref.name)) fail('bad_input', 'invalid_secret_reference');
    return {
      name: ref.name,
      ref: strictUuid(ref.ref, fail, withFieldDetails ? 'invalid_secret_reference' : 'invalid_shape'),
    };
  }, (r) => r.name, fail);

  let persona = null;
  if (Object.hasOwn(input, 'persona') && input.persona !== null && input.persona !== undefined) {
    const pr = rec(input.persona, ['role', 'body'], 'persona');
    const role = Object.hasOwn(pr, 'role') ? pr.role : '';
    const body = Object.hasOwn(pr, 'body') ? pr.body : '';
    if (typeof role !== 'string' || role.includes('\0') || role.length > 200) fail('bad_input', 'invalid_persona');
    if (typeof body !== 'string' || body.includes('\0') || Buffer.byteLength(body, 'utf8') > 32768) fail('bad_input', 'invalid_persona');
    if (role.trim() || body.trim()) persona = { role: role.trim(), body: body.trim() };
  }

  const specialty = Object.hasOwn(input, 'specialty') ? normalizeSpecialty(input.specialty, fail) : null;
  const runtime = Object.hasOwn(input, 'runtime') ? normalizeRuntime(input.runtime, rec, fail, withFieldDetails) : null;
  const plugins = Object.hasOwn(input, 'plugins') ? normalizePlugins(input.plugins, fail) : null;
  const mcpPolicy = Object.hasOwn(input, 'mcpPolicy') ? normalizeMcpPolicy(input.mcpPolicy, fail) : null;
  const mcpServers = Object.hasOwn(input, 'mcpServers') ? normalizeMcpServers(input.mcpServers, rec, fail) : null;
  const workspaces = Object.hasOwn(input, 'workspaces') ? normalizeWorkspaces(input.workspaces, rec, fail) : null;
  const guidance = Object.hasOwn(input, 'guidance') ? normalizeGuidance(input.guidance, rec, fail) : null;
  const hooks = Object.hasOwn(input, 'hooks') ? normalizeHooks(input.hooks, rec, fail) : null;

  // Preserve exact key set for legacy definitions (zero extra keys when omitted -> byte-identical hash)
  const content = {
    instructions,
    ...(persona ? { persona } : {}),
    ...(specialty ? { specialty } : {}),
    skills,
    requestedCapabilities,
    secretReferences,
    ...(runtime ? { runtime } : {}),
    ...(plugins ? { plugins } : {}),
    ...(mcpPolicy ? { mcpPolicy } : {}),
    ...(mcpServers ? { mcpServers } : {}),
    ...(workspaces ? { workspaces } : {}),
    ...(guidance ? { guidance } : {}),
    ...(hooks ? { hooks } : {}),
  };

  if (mode === 'revise') return content;

  let provenance = {};
  if (Object.hasOwn(input, 'provenance')) {
    const p = rec(input.provenance, ['source', 'sourceVersion'], 'provenance');
    if (!['authored', 'imported'].includes(p.source)) fail('bad_input', 'invalid_provenance');
    provenance = { source: p.source };
    if (Object.hasOwn(p, 'sourceVersion')) provenance.sourceVersion = strictIdentifier(p.sourceVersion, fail);
  }
  let license = {};
  if (Object.hasOwn(input, 'license')) {
    const l = rec(input.license, ['identifier'], 'license');
    license = { identifier: strictIdentifier(l.identifier, fail) };
  }
  return { schemaVersion: 1, content, provenance, license };
}

/**
 * Validate a standalone Studio config block embedded in a `.mind.xeno` export/import.
 * Enforces D7 on import: `run-script` hooks are forced to `enabled: false` and machine-specific
 * `runtime.acpBridgeId` is stripped so imported Minds cannot silently bind a local PC or run scripts.
 */
export function parseMindStudioConfig(value, { fail, sanitizeForImport = false }) {
  const rec = makeRecord(fail, true);
  const input = rec(value, ['schemaVersion', 'specialty', 'runtime', 'plugins', 'mcpPolicy', 'mcpServers', 'workspaces', 'guidance', 'hooks'], 'studio_config');
  if (input.schemaVersion !== 1) fail('bad_input', 'unsupported_definition_schema');

  const out = {};
  if (Object.hasOwn(input, 'specialty')) {
    const s = normalizeSpecialty(input.specialty, fail);
    if (s) out.specialty = s;
  }
  if (Object.hasOwn(input, 'runtime')) {
    const rt = normalizeRuntime(input.runtime, rec, fail, true);
    if (rt) {
      if (sanitizeForImport) delete rt.acpBridgeId;
      if (Object.keys(rt).length) out.runtime = rt;
    }
  }
  if (Object.hasOwn(input, 'plugins')) {
    const p = normalizePlugins(input.plugins, fail);
    if (p) out.plugins = p;
  }
  if (Object.hasOwn(input, 'mcpPolicy')) {
    const mp = normalizeMcpPolicy(input.mcpPolicy, fail);
    if (mp) out.mcpPolicy = mp;
  }
  if (Object.hasOwn(input, 'mcpServers')) {
    const ms = normalizeMcpServers(input.mcpServers, rec, fail);
    if (ms) out.mcpServers = ms;
  }
  if (Object.hasOwn(input, 'workspaces')) {
    const ws = normalizeWorkspaces(input.workspaces, rec, fail);
    if (ws) out.workspaces = ws;
  }
  if (Object.hasOwn(input, 'guidance')) {
    const g = normalizeGuidance(input.guidance, rec, fail);
    if (g) out.guidance = g;
  }
  if (Object.hasOwn(input, 'hooks')) {
    const hk = normalizeHooks(input.hooks, rec, fail);
    if (hk) {
      out.hooks = sanitizeForImport
        ? hk.map((h) => (h.action === 'run-script' ? { ...h, enabled: false } : h))
        : hk;
    }
  }
  return out;
}

/** Project the additive Studio fields from a stored `workforce_agent_versions.content` jsonb object. */
export function projectStudioFields(content) {
  const c = content && typeof content === 'object' ? content : {};
  return {
    specialty: c.specialty || null,
    plugins: Array.isArray(c.plugins) ? c.plugins : [],
    mcpPolicy: c.mcpPolicy || 'inherit-app',
    mcpServers: Array.isArray(c.mcpServers) ? c.mcpServers : [],
    workspaces: Array.isArray(c.workspaces) ? c.workspaces : [],
    guidance: c.guidance && typeof c.guidance === 'object' ? c.guidance : null,
    hooks: Array.isArray(c.hooks) ? c.hooks : [],
  };
}
