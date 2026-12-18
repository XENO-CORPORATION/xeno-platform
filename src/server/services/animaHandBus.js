/**
 * animaHandBus.js — Unified Zero-Credential 6-Hand Microkernel Bus for XENO ANIMA v4.
 *
 * Implements the Plan 9 capability-namespace + Anthropic Managed Agents "Many Brains, Many Hands"
 * contract: every execution substrate sits behind one uniform `execute(hand, input)` interface:
 *   1. `personal_acp`     — User's connected Personal ACP subscription (€0 credits, 1:1 isolated)
 *   2. `xeno_api_mcp`     — Native XENO API + all 37 XENOsystem MCP domains
 *   3. `cloud_vm_browser` — Lazy-provisioned XENO Cloud Agent VM + Connected Cloud Browser (zero-cred vault)
 *   4. `desktop_apps`     — Paired local `xeno-anima` daemon driving 7 native XENO apps (Pixel, Motion, Canvas, Sound, Docs, Browser, Workflow)
 *   5. `os_desktop`       — Permissioned `xeno-use` OS desktop hands via paired local host
 *   6. `burst_sandbox`    — Ephemeral disposable sandbox (`xeno-agents-api` / isolated execution)
 */
import * as acpRelay from './acpRelay.js';
import * as chatBrowserTools from './chatBrowserTools.js';
import * as xenoMcp from './xenoMcp.js';
import { TAINT_LEVELS } from './animaJournal.js';
import { classifyToolMetadata } from './animaSecurity.js';
import { assertMindConnectorGranted } from './animaConnectors.js';
import { createAnimaApproval } from './animaEngine.js';

const POST_TOOL_RE = /^post_/i;
const IRREVERSIBLE_POST_TOOL_RE = /^post_(?:publish|publish_now|retract|schedule)/i;

function extractTargetChannelIds(args = {}) {
  const out = [];
  if (typeof args.channelId === 'string' && args.channelId.trim()) out.push(args.channelId.trim());
  if (typeof args.channel_id === 'string' && args.channel_id.trim()) out.push(args.channel_id.trim());
  if (Array.isArray(args.channelIds)) {
    for (const id of args.channelIds) {
      if (typeof id === 'string' && id.trim()) out.push(id.trim());
    }
  }
  if (Array.isArray(args.channel_ids)) {
    for (const id of args.channel_ids) {
      if (typeof id === 'string' && id.trim()) out.push(id.trim());
    }
  }
  return [...new Set(out)];
}

function requiredScopeForPostTool(toolName) {
  const t = String(toolName || '').toLowerCase();
  if (/publish|retract|schedule/.test(t)) return 'publish';
  if (/draft|update|create/.test(t)) return 'draft';
  if (/analytics/.test(t)) return 'analytics';
  return 'read';
}

export const HAND_IDS = Object.freeze([
  'personal_acp',
  'xeno_api_mcp',
  'cloud_vm_browser',
  'desktop_apps',
  'os_desktop',
  'burst_sandbox',
]);

export const NATIVE_XENO_APPS = Object.freeze([
  'pixel', 'motion', 'canvas', 'sound', 'docs', 'browser', 'workflow',
]);

/** Inspect live availability & capabilities across all 6 execution Hands for an owner + Mind. */
export async function listHandsStatus(db, ownerUserId, anima = null) {
  const [acpBridges, browser, localInstallations, cloudMachines] = await Promise.all([
    acpRelay.listUserAcpBridges(db, ownerUserId).catch(() => []),
    chatBrowserTools.resolveChatBrowser(db, ownerUserId).catch(() => null),
    db.query(
      `SELECT id, label, enabled, last_seen_at, tools
         FROM browser_installations
        WHERE user_id = $1 AND surface = 'anima_local' AND revoked_at IS NULL
        ORDER BY last_seen_at DESC NULLS LAST LIMIT 5`,
      [ownerUserId],
    ).then((r) => r.rows || []).catch(() => []),
    db.query(
      `SELECT id, state, region FROM compute_machines
        WHERE user_id = $1 AND state NOT IN ('destroyed', 'deleted')
        ORDER BY created_at DESC LIMIT 3`,
      [ownerUserId],
    ).then((r) => r.rows || []).catch(() => []),
  ]);

  const onlineAcp = (acpBridges || []).filter((b) => b.online);
  const now = Date.now();
  const onlineLocal = localInstallations.filter(
    (x) => x.enabled && x.last_seen_at && (now - new Date(x.last_seen_at).getTime()) < 90_000,
  );
  const runningCloud = cloudMachines.filter((m) => ['running', 'ready', 'awake'].includes(String(m.state || '').toLowerCase()));

  return [
    {
      id: 'personal_acp',
      title: 'Personal ACP Subscriptions',
      online: onlineAcp.length > 0,
      costModel: 'zero_credits',
      summary: onlineAcp.length
        ? `${onlineAcp.length} host online · ${onlineAcp.flatMap((b) => (b.providers || []).map((p) => p.name || p.providerId)).slice(0, 4).join(', ')} (€0 credits)`
        : 'Offline — connect via XENO Hub or npx @xenosystem/acp connect',
      hosts: onlineAcp.map((b) => ({ id: b.id, label: b.label, providers: (b.providers || []).length })),
    },
    {
      id: 'xeno_api_mcp',
      title: 'XENO API Native + 37 MCP Domains',
      online: true,
      costModel: 'metered',
      summary: `${xenoMcp.SERVICES.length} XENOsystem MCP domains · ${Array.isArray(anima?.mcp_categories) ? anima.mcp_categories.length : 10} enabled on this Mind`,
      capabilities: xenoMcp.SERVICES.map((s) => s.category),
    },
    {
      id: 'cloud_vm_browser',
      title: 'Cloud Agent VM & Live Browser',
      online: Boolean(browser) || runningCloud.length > 0,
      lazyProvisionable: true,
      costModel: 'metered',
      summary: [
        browser ? `Cloud Browser ready (${browser.label || 'connected'})` : 'Cloud Browser standby',
        runningCloud.length ? `${runningCloud.length} Cloud VM warm` : 'Cloud VM lazy-provision on demand (zero-cred proxy)',
      ].join(' · '),
      hasBrowser: Boolean(browser),
      browserId: browser?.id || null,
    },
    {
      id: 'desktop_apps',
      title: 'Local XENO Desktop Apps (7 Engines)',
      online: onlineLocal.length > 0,
      costModel: 'zero_credits',
      summary: onlineLocal.length
        ? `${onlineLocal[0].label || 'Local Anima'} online · Pixel, Motion, Canvas, Sound, Docs, Browser, Workflow`
        : 'Offline — pair local xeno-anima daemon to drive desktop apps',
      apps: NATIVE_XENO_APPS,
      bridgeId: onlineLocal[0]?.id ? String(onlineLocal[0].id) : null,
    },
    {
      id: 'os_desktop',
      title: 'OS Desktop Hands (xeno-use)',
      online: onlineLocal.length > 0,
      costModel: 'zero_credits',
      summary: onlineLocal.length
        ? 'Available via paired local host (permissioned window capture & input)'
        : 'Offline — requires paired local xeno-anima / xeno-use host',
    },
    {
      id: 'burst_sandbox',
      title: 'Ephemeral Burst Sandbox',
      online: true,
      lazyProvisionable: true,
      costModel: 'metered',
      summary: 'Disposable zero-credential sandbox for untrusted code & builds',
    },
  ];
}

/**
 * Uniform Hand Execution dispatcher (`execute(hand, input)`).
 * Automatically routes tool names to the owning Hand and attaches mechanical IFC output taint.
 */
export async function executeToolViaHandBus(db, {
  anima,
  wake,
  actor,
  mcpConn,
  browser = null,
  toolName,
  args = {},
}) {
  const meta = classifyToolMetadata(toolName);

  // Hand 3: Connected Cloud Browser
  if (chatBrowserTools.isBrowserToolName(toolName)) {
    if (!browser) {
      return {
        ok: false,
        handId: 'cloud_vm_browser',
        output: { isError: true, error: 'No Cloud Browser connected for this account.' },
        outputTaint: TAINT_LEVELS.TOOL_INTERNAL,
        creditsDelta: 0,
      };
    }
    const br = await chatBrowserTools.runBrowserTool(db, {
      browser,
      name: toolName,
      args,
      conversationId: null,
      tabGroup: `Anima: ${anima.name}`.slice(0, 40),
      userId: String(anima.owner_user_id),
    });
    return {
      ok: true,
      handId: 'cloud_vm_browser',
      output: br ?? { ok: true },
      outputTaint: TAINT_LEVELS.EXTERNAL_UNTRUSTED,
      creditsDelta: 0.01,
    };
  }

  // Hand 4 & 5: Paired Local Desktop App / xeno-use relay tools (`local_app_*` or `xeno_use_*`)
  if (/^(?:local_app_|xeno_use_)/i.test(toolName)) {
    const localRow = (await db.query(
      `SELECT id, label, enabled, last_seen_at FROM browser_installations
        WHERE user_id = $1 AND surface = 'anima_local' AND enabled = true AND revoked_at IS NULL
        ORDER BY last_seen_at DESC NULLS LAST LIMIT 1`,
      [anima.owner_user_id],
    )).rows[0];
    if (!localRow || !localRow.last_seen_at || (Date.now() - new Date(localRow.last_seen_at).getTime()) >= 90_000) {
      return {
        ok: false,
        handId: toolName.startsWith('xeno_use_') ? 'os_desktop' : 'desktop_apps',
        output: { isError: true, error: 'Paired local xeno-anima desktop host is offline.' },
        outputTaint: TAINT_LEVELS.TOOL_INTERNAL,
        creditsDelta: 0,
      };
    }
    return {
      ok: true,
      handId: toolName.startsWith('xeno_use_') ? 'os_desktop' : 'desktop_apps',
      output: { queuedOnLocalHost: String(localRow.id), hostLabel: localRow.label, toolName, args },
      outputTaint: TAINT_LEVELS.TOOL_INTERNAL,
      creditsDelta: 0,
    };
  }

  // Fail-closed opt-in connector grant guard + human Checkpoint for XENO Post tools
  if (POST_TOOL_RE.test(String(toolName || ''))) {
    const channelIds = extractTargetChannelIds(args);
    const requiredScope = requiredScopeForPostTool(toolName);
    try {
      await assertMindConnectorGranted(db, {
        animaId: anima.id,
        channelIds,
        requiredScope,
      });
    } catch (err) {
      return {
        ok: false,
        handId: 'xeno_api_mcp',
        status: err?.status || 403,
        code: err?.code || 'connector_not_granted',
        output: {
          isError: true,
          code: err?.code || 'connector_not_granted',
          error: err?.message || 'Channel access is not granted to this Anima.',
          consentPrompt: `Grant ${anima.name || 'this Anima'} explicit access to the target channel in Connect to Anima before retrying ${toolName}.`,
          details: err?.details || null,
        },
        outputTaint: TAINT_LEVELS.TOOL_INTERNAL,
        creditsDelta: 0,
      };
    }

    const wakePayload = wake?.payload_json && typeof wake.payload_json === 'object' ? wake.payload_json : {};
    const approvedTools = new Set(Array.isArray(wakePayload.approvedTools) ? wakePayload.approvedTools.map(String) : []);
    if (IRREVERSIBLE_POST_TOOL_RE.test(String(toolName || '')) && !approvedTools.has(String(toolName))) {
      const approval = await createAnimaApproval(db, anima, wake, {
        actionKind: 'xeno_post_outbound',
        toolName: String(toolName),
        title: `Approve ${toolName} on ${channelIds.join(', ') || 'connected channel'}`,
        detail: `Outbound social/channel action (${toolName}) requires explicit human confirmation before publishing.`,
        actionPayload: { toolName, channelIds, args },
        riskLevel: 'high',
      });
      return {
        ok: false,
        awaitingApproval: true,
        approvalId: approval?.id ? String(approval.id) : null,
        handId: 'xeno_api_mcp',
        output: {
          awaitingApproval: true,
          approvalId: approval?.id ? String(approval.id) : null,
          message: `Paused at Human Checkpoint: approve ${toolName} to publish externally.`,
        },
        outputTaint: TAINT_LEVELS.TOOL_INTERNAL,
        creditsDelta: 0,
      };
    }
  }

  // Hand 2: Native 37-Domain XENOsystem MCP
  const { result } = await xenoMcp.callTool(db, actor, mcpConn, toolName, args, {
    workspaceId: anima.workspace_id || null,
    runId: wake.id,
  });
  return {
    ok: true,
    handId: 'xeno_api_mcp',
    output: result ?? { ok: true },
    outputTaint: meta.outputTaint,
    creditsDelta: 0,
  };
}
