/**
 * Platform-wide Chat & Agent Subagent Delegation helper for Personal ACP Bridges.
 * Contract: XENO ACP PLATFORM BRIDGE - SPEC.md (LOCKED 2026-12-14).
 *
 * Mirrors `services/chatBrowserTools.js`:
 *   - Offered ONLY when the signed-in caller has at least one enabled, live personal ACP host
 *     with declared providers.
 *   - Strictly 1:1 bound to `userId` — teammates and workspace admins never see or invoke it.
 *   - Executes in `subagent_tool` mode ("calling the unmodified harness as a tool or subagent
 *     from another harness"), NEVER as a raw model proxy, and costs €0 XENO credits.
 */
import * as acpRelay from './acpRelay.js';

export const ACP_DELEGATE_TOOL_NAME = 'acp_delegate';
export const ACP_SUBAGENT_STEP_BUDGET = 6;

/** Resolve the signed-in user's enabled, currently online ACP hosts that have >= 1 provider. */
export async function resolveUserAcpTargets(db, userId, preferredBridgeId = null) {
  const bridges = await acpRelay.listUserAcpBridges(db, userId);
  const ready = bridges.filter((b) => b.enabled && b.connected && b.providers.length > 0);
  if (!ready.length) return null;
  const preferred = preferredBridgeId ? ready.find((b) => b.id === String(preferredBridgeId)) : null;
  const ordered = preferred ? [preferred, ...ready.filter((b) => b.id !== preferred.id)] : ready;
  const providers = [];
  for (const b of ordered) {
    for (const p of b.providers) {
      providers.push({
        bridgeId: b.id,
        bridgeLabel: b.label,
        providerId: p.providerId,
        displayName: p.displayName,
        models: p.models,
      });
    }
  }
  return { bridges: ordered, providers };
}

/** Tool declaration offered to XENO Chat / Agents when the person has live local ACP harnesses. */
export function acpSubagentToolDeclaration(targets) {
  if (!targets || !targets.providers.length) return null;
  const choices = targets.providers.map((p) => `${p.providerId} on "${p.bridgeLabel}"`).join(', ');
  const providerIds = [...new Set(targets.providers.map((p) => p.providerId))];
  return {
    type: 'function',
    function: {
      name: ACP_DELEGATE_TOOL_NAME,
      description:
        `Delegate a self-contained coding, workspace, or research task to one of the user's own connected local ACP agents (${choices}) running unmodified on their own device. ` +
        `Never use this as a raw text completion proxy — delegate a real subagent task with clear objective and expected output. Strictly private to this user; €0 XENO credits.`,
      parameters: {
        type: 'object',
        properties: {
          providerId: {
            type: 'string',
            enum: providerIds,
            description: 'Which connected local ACP agent to delegate the task to.',
          },
          task: {
            type: 'string',
            description: 'Clear, self-contained task description for the delegated ACP agent.',
          },
          bridgeId: {
            type: 'string',
            description: 'Optional specific ACP host id if the same provider is online on multiple devices.',
          },
          modelId: {
            type: 'string',
            description: 'Optional submodel id advertised by that provider.',
          },
        },
        required: ['providerId', 'task'],
      },
    },
  };
}

/** Execute one `acp_delegate` tool call safely on the owning user's personal ACP host. */
export async function runAcpSubagentTool(db, { targets, args, userId, conversationId = null, signal = null, onEvent = null }) {
  const providerId = typeof args?.providerId === 'string' ? args.providerId.trim().toLowerCase() : '';
  const task = typeof args?.task === 'string' ? args.task.trim() : '';
  const requestedBridgeId = typeof args?.bridgeId === 'string' ? args.bridgeId.trim() : null;
  const modelId = typeof args?.modelId === 'string' ? args.modelId.trim() : null;

  if (!providerId || !task) {
    return { ok: false, error: { code: 'bad_args', message: 'acp_delegate requires providerId and task.' } };
  }
  const match = (requestedBridgeId
    ? targets.providers.find((p) => p.bridgeId === requestedBridgeId && p.providerId === providerId)
    : null) || targets.providers.find((p) => p.providerId === providerId);

  if (!match) {
    return { ok: false, error: { code: 'provider_unavailable', message: `No online personal ACP host offers '${providerId}'.` } };
  }

  try {
    return await acpRelay.dispatchSubagentTurn(db, {
      actorUserId: userId,
      installationId: match.bridgeId,
      providerId: match.providerId,
      modelId,
      surface: 'agent_subagent',
      conversationId,
      prompt: task,
      signal,
      onEvent,
    });
  } catch (err) {
    return {
      ok: false,
      error: {
        code: err?.code || 'acp_delegate_failed',
        message: err?.message || 'Could not delegate task to personal ACP agent.',
      },
    };
  }
}
