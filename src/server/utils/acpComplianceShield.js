/**
 * Platform-wide ToS Compliance Shield for the XENO ACP Platform Bridge.
 * Contract: XENO ACP PLATFORM BRIDGE - SPEC.md (LOCKED 2026-12-14).
 *
 * Pure, dependency-free fail-closed validator used by:
 *   - browserRelayProtocol.js / browserRelaySocket.js (inbound ACP hello/event/done frames)
 *   - services/acpRelay.js (outbound turn dispatch, 1:1 owner check, mode enforcement)
 *   - services/agentLending.js (hard refusal to lend/share personal_acp-backed agents)
 *   - routes/acpRelayRoutes.js (disclosures & compliance status metadata)
 *
 * Enforces three non-negotiable boundaries across all providers (Google Antigravity Clause 6(a)-(c),
 * Anthropic Commercial vs. Consumer Terms, OpenAI/Codex, Gemini, Kimi, OpenCode):
 *   (a) ZERO CREDENTIAL CUSTODY — no vendor OAuth tokens, cookies, API keys, or secrets on the wire.
 *   (b) NO RAW-MODEL PROXYING — closed executionMode: 'direct_ui' | 'subagent_tool' only.
 *   (c) STRICT 1:1 PERSONAL OWNERSHIP — caller must equal bridge owner; never pooled, lent, or resold.
 */

export class AcpComplianceError extends Error {
  constructor(code, message, status = 403, details = null) {
    super(message);
    this.name = 'AcpComplianceError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export const ALLOWED_EXECUTION_MODES = Object.freeze(['direct_ui', 'subagent_tool']);
export const ALLOWED_COMPLIANCE_MODES = Object.freeze(['native_acp', 'official_headless']);
export const ALLOWED_SURFACES = Object.freeze(['chat', 'agent_subagent', 'places', 'tasks']);
export const ALLOWED_ACP_EVENT_TYPES = Object.freeze([
  'delta',
  'thought',
  'tool_call',
  'tool_update',
  'plan',
  'permission_request',
  'permission_resolved',
  'usage',
  'done',
  'error',
]);

export const PROVIDER_ID_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/;
export const MAX_ACP_PROVIDERS = 32;
export const MAX_ACP_MODELS_PER_PROVIDER = 64;

/** Canonical user-facing provider disclosures rendered before connecting or selecting an ACP agent. */
export const ACP_PROVIDER_DISCLOSURES = Object.freeze({
  personal_subscription_1to1: Object.freeze({
    code: 'personal_subscription_1to1',
    title: 'Personal device runtime (€0 XENO credits)',
    body: 'Runs unmodified on your own machine under your own provider account. Strictly private to your user account — never shared with teammates, pooled, or billed in XENO credits.',
  }),
  anthropic_commercial_d3: Object.freeze({
    code: 'anthropic_commercial_d3',
    title: 'Independent accuracy review (Anthropic §D.3)',
    body: 'Outputs from Anthropic models may contain factual inaccuracies or omissions and should be independently verified before relying on them in production.',
  }),
  google_antigravity_consumer_telemetry: Object.freeze({
    code: 'google_antigravity_consumer_telemetry',
    title: 'Antigravity third-party model retention notice',
    body: 'Third-party models accessed via consumer Google Antigravity require Antigravity telemetry enabled on your device and are subject to a 30-day provider safety retention window (ineligible for Zero Data Retention).',
  }),
});

/** Keys that must NEVER appear anywhere inside ACP bridge metadata, provider declarations, or structured frames. */
const FORBIDDEN_CREDENTIAL_KEY_RE = /^(access_?token|refresh_?token|id_?token|oauth_?token|oauth|api_?key|secret|client_?secret|cookie|set_?cookie|authorization|auth_?header|bearer|credential|credentials|password|passwd|private_?key|session_?token|google_api_key|gemini_api_key|anthropic_api_key|openai_api_key|cloud_code_endpoint)$/i;

/** Token-shaped string prefixes that must never be transmitted in provider declarations or metadata. */
const FORBIDDEN_SECRET_VALUE_RE = /(?:^|\s)(?:Bearer\s+[A-Za-z0-9._-]{20,}|ya29\.[A-Za-z0-9._-]{20,}|sk-ant-[A-Za-z0-9_-]{16,}|sk-proj-[A-Za-z0-9_-]{16,}|AIza[0-9A-Za-z_-]{30,})/;

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * Recursively reject credential-shaped keys (and optionally secret-shaped strings in metadata).
 * Does NOT scan free-form model output text in `delta`/`thought` values (since an agent may discuss
 * code examples), while ALWAYS blocking credential keys at every object level and secret values in
 * structured metadata (`hello`, provider declarations, args/options).
 */
export function assertNoCredentialCustody(value, { checkStringValues = false, path = 'root', depth = 0 } = {}) {
  if (depth > 12 || value == null) return;
  if (typeof value === 'string') {
    if (checkStringValues && FORBIDDEN_SECRET_VALUE_RE.test(value)) {
      throw new AcpComplianceError(
        'credential_custody_forbidden',
        `Compliance shield blocked credential-shaped value at ${path}. Vendor auth must stay inside the local harness.`,
        403,
        { guard: 'tos_guard_violation', kind: 'secret_value', path },
      );
    }
    return;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      assertNoCredentialCustody(value[i], { checkStringValues, path: `${path}[${i}]`, depth: depth + 1 });
    }
    return;
  }
  if (isPlainObject(value)) {
    for (const [k, v] of Object.entries(value)) {
      if (FORBIDDEN_CREDENTIAL_KEY_RE.test(k)) {
        throw new AcpComplianceError(
          'credential_custody_forbidden',
          `Compliance shield blocked credential field '${k}' at ${path}. XENO never takes custody of vendor OAuth tokens or keys.`,
          403,
          { guard: 'tos_guard_violation', kind: 'credential_key', key: k, path },
        );
      }
      assertNoCredentialCustody(v, { checkStringValues, path: `${path}.${k}`, depth: depth + 1 });
    }
  }
}

/** Reject any executionMode other than 'direct_ui' or 'subagent_tool' (explicitly blocks raw_proxy). */
export function assertAllowedExecutionMode(mode) {
  if (!ALLOWED_EXECUTION_MODES.includes(mode)) {
    throw new AcpComplianceError(
      'tos_guard_violation',
      `Execution mode '${String(mode || '')}' is forbidden on personal ACP bridges. Only 'direct_ui' and 'subagent_tool' are permitted (never raw model proxying).`,
      403,
      { guard: 'tos_guard_violation', kind: 'execution_mode', mode: String(mode || '') },
    );
  }
  return mode;
}

/** Reject any cross-user attempt to access or dispatch to a personal ACP bridge. */
export function assertPersonalOwner(ownerUserId, actorUserId) {
  if (!ownerUserId || !actorUserId || String(ownerUserId) !== String(actorUserId)) {
    throw new AcpComplianceError(
      'personal_subscription_non_transferable',
      'Personal ACP hosts are strictly 1:1 bound to their owner and cannot be shared, pooled, or invoked by another user.',
      403,
      { guard: 'tos_guard_violation', kind: 'ownership_isolation' },
    );
  }
}

/** Default required disclosure codes derived from provider id (never trusts client omission). */
export function disclosuresForProvider(providerId, declared = []) {
  const codes = new Set(['personal_subscription_1to1']);
  const id = String(providerId || '').toLowerCase();
  if (id.includes('agy') || id.includes('antigravity')) {
    codes.add('google_antigravity_consumer_telemetry');
    codes.add('anthropic_commercial_d3');
  }
  if (id.includes('claude') || id.includes('anthropic')) {
    codes.add('anthropic_commercial_d3');
  }
  if (Array.isArray(declared)) {
    for (const c of declared) {
      if (typeof c === 'string' && Object.prototype.hasOwnProperty.call(ACP_PROVIDER_DISCLOSURES, c)) {
        codes.add(c);
      }
    }
  }
  return [...codes];
}

/**
 * Validate and normalize the `providers` array declared in an ACP host's `hello` frame.
 * Fail-closed: rejects forbidden modes, credential fields, invalid ids, or duplicate provider ids.
 */
export function validateAcpProviders(raw) {
  assertNoCredentialCustody(raw, { checkStringValues: true, path: 'hello.providers' });
  if (!Array.isArray(raw)) {
    throw new AcpComplianceError('bad_hello', 'hello.providers must be an array.', 400);
  }
  if (raw.length > MAX_ACP_PROVIDERS) {
    throw new AcpComplianceError('bad_hello', `An ACP host may declare at most ${MAX_ACP_PROVIDERS} providers.`, 400);
  }
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    if (!isPlainObject(item)) {
      throw new AcpComplianceError('bad_hello', 'Each provider declaration must be an object.', 400);
    }
    const providerId = String(item.providerId || '').trim().toLowerCase();
    if (!PROVIDER_ID_RE.test(providerId)) {
      throw new AcpComplianceError('bad_hello', `Invalid providerId '${providerId}'.`, 400);
    }
    if (seen.has(providerId)) {
      throw new AcpComplianceError('bad_hello', `Duplicate providerId '${providerId}'.`, 400);
    }
    seen.add(providerId);

    const complianceMode = String(item.complianceMode || 'native_acp').trim();
    if (!ALLOWED_COMPLIANCE_MODES.includes(complianceMode)) {
      throw new AcpComplianceError(
        'tos_guard_violation',
        `Provider '${providerId}' declared unsupported complianceMode '${complianceMode}'. Only 'native_acp' and 'official_headless' are permitted.`,
        403,
        { guard: 'tos_guard_violation', kind: 'compliance_mode', providerId, complianceMode },
      );
    }

    const displayName = typeof item.displayName === 'string' && item.displayName.trim()
      ? item.displayName.trim().slice(0, 80)
      : providerId;

    const rawModels = Array.isArray(item.models) ? item.models : [];
    if (rawModels.length > MAX_ACP_MODELS_PER_PROVIDER) {
      throw new AcpComplianceError('bad_hello', `Provider '${providerId}' exceeded max models (${MAX_ACP_MODELS_PER_PROVIDER}).`, 400);
    }
    const models = [];
    const seenModels = new Set();
    for (const m of rawModels) {
      const id = typeof m === 'string' ? m.trim() : (isPlainObject(m) && typeof m.id === 'string' ? m.id.trim() : '');
      if (!id || id.length > 128 || seenModels.has(id)) continue;
      seenModels.add(id);
      const label = (isPlainObject(m) && typeof m.label === 'string' && m.label.trim())
        ? m.label.trim().slice(0, 120)
        : id;
      models.push({ id, label });
    }

    out.push({
      providerId,
      displayName,
      complianceMode,
      models,
      supportsMcp: item.supportsMcp !== false,
      supportsPermissions: item.supportsPermissions !== false,
      disclosures: disclosuresForProvider(providerId, item.disclosures),
    });
  }
  return out;
}

/** Detect whether an agent record is backed by a personal ACP subscription (non-transferable). */
export function isPersonalAcpAgent(agent) {
  if (!agent || typeof agent !== 'object') return false;
  const candidates = [
    agent.execution_path,
    agent.executionPath,
    agent.runtime?.kind,
    agent.runtime?.executionPath,
    agent.runtime?.execution_path,
    agent.runtime?.transport,
    agent.metadata?.executionPath,
    agent.metadata?.execution_path,
  ];
  return candidates.some((v) => v === 'personal_acp' || v === 'acp_bridge');
}

/** Refuses lending, cross-workspace sharing, or marketplace publishing for personal ACP agents. */
export function assertAgentTransferable(agent) {
  if (isPersonalAcpAgent(agent)) {
    throw new AcpComplianceError(
      'personal_subscription_non_transferable',
      'Agents backed by a personal ACP subscription cannot be lent, shared across workspaces, or listed on the Marketplace. Use a Commercial API key (BYOK), xeno-rt, or XENO credits for shared agents.',
      403,
      { guard: 'tos_guard_violation', kind: 'agent_transfer_blocked' },
    );
  }
}
