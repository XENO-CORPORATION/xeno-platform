/**
 * Client service for the XENO ACP Platform Bridge (`/api/account/acp-bridges/*`).
 * Contract: XENO ACP PLATFORM BRIDGE - SPEC.md (LOCKED 2026-12-14).
 *
 * Manages the signed-in user's own connected local ACP hosts (Antigravity, Claude Code,
 * Codex, Gemini CLI, Kimi, OpenCode) at €0 XENO credits, strictly 1:1 personal ownership.
 */
import { getAccessToken } from '../lib/authSession';

export interface AcpDisclosureDetail {
  code: string;
  title: string;
  body: string;
}

export interface AcpProviderModel {
  id: string;
  label: string;
}

export interface AcpProviderInfo {
  providerId: string;
  displayName: string;
  complianceMode: 'native_acp' | 'official_headless';
  models: AcpProviderModel[];
  supportsMcp: boolean;
  supportsPermissions: boolean;
  disclosures: string[];
  disclosureDetails?: AcpDisclosureDetail[];
}

export interface AcpBridgeRecord {
  id: string;
  installationId: string;
  label: string;
  os: string | null;
  enabled: boolean;
  connected: boolean;
  bridgeVersion: string | null;
  lastSeenAt: string | null;
  createdAt: string;
  compliancePosture: string;
  creditCost: number;
  providers: AcpProviderInfo[];
}

export interface AcpBridgesResponse {
  bridges: AcpBridgeRecord[];
  disclosures: Record<string, AcpDisclosureDetail>;
  compliance: {
    model: string;
    creditCost: number;
    allowedExecutionModes: string[];
  };
}

export const ACP_MODEL_ID_PREFIX = 'acp::';
export const ACP_TURNS_ENDPOINT = '/api/account/acp-bridges/turns';

/** Encode a personal ACP host + provider (+ optional submodel) into a stable selector ID. */
export function encodeAcpModelId(bridgeId: string, providerId: string, modelId?: string | null): string {
  const base = `${ACP_MODEL_ID_PREFIX}${bridgeId}::${providerId}`;
  return modelId ? `${base}::${modelId}` : base;
}

/** Parse an `acp::<bridgeId>::<providerId>[::<modelId>]` selector ID, or null if not personal ACP. */
export function parseAcpModelId(raw: string | null | undefined): {
  bridgeId: string;
  providerId: string;
  modelId: string | null;
} | null {
  if (typeof raw !== 'string' || !raw.startsWith(ACP_MODEL_ID_PREFIX)) return null;
  const parts = raw.slice(ACP_MODEL_ID_PREFIX.length).split('::');
  if (parts.length < 2 || !parts[0] || !parts[1]) return null;
  return {
    bridgeId: parts[0],
    providerId: parts[1],
    modelId: parts.slice(2).join('::') || null,
  };
}

export const isPersonalAcpModelId = (raw: string | null | undefined): boolean =>
  parseAcpModelId(raw) !== null;

function authHeaders(): Record<string, string> {
  const token = getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchUserAcpBridges(): Promise<AcpBridgesResponse> {
  const res = await fetch('/api/account/acp-bridges', {
    credentials: 'same-origin',
    headers: authHeaders(),
  });
  if (!res.ok) {
    throw new Error(`Could not load connected ACP hosts (${res.status})`);
  }
  return res.json();
}

/**
 * Subscribe to real-time updates of the signed-in user's connected personal ACP hosts
 * via `GET /api/account/acp-bridges/stream` (SSE over Postgres LISTEN/NOTIFY across replicas).
 * Uses `fetch` streaming so both HttpOnly session cookies and Bearer tokens work across origins.
 */
export function subscribeUserAcpBridges(
  onUpdate: (data: AcpBridgesResponse) => void,
  onError?: (err: Error) => void,
): () => void {
  let stopped = false;
  let controller: AbortController | null = null;
  let reconnectTimer: number | null = null;
  let backoffMs = 1500;

  const scheduleReconnect = () => {
    if (stopped) return;
    if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null;
      void connect();
    }, backoffMs);
    backoffMs = Math.min(backoffMs * 2, 10_000);
  };

  const connect = async () => {
    if (stopped) return;
    controller = new AbortController();
    try {
      const res = await fetch('/api/account/acp-bridges/stream', {
        credentials: 'same-origin',
        headers: { Accept: 'text/event-stream', ...authHeaders() },
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        if (res.status === 401 || res.status === 403) return;
        throw new Error(`ACP stream failed (${res.status})`);
      }
      backoffMs = 1500;
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      while (!stopped) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
        let idx = buf.indexOf('\n\n');
        while (idx !== -1) {
          const chunk = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          const dataLines = chunk
            .split('\n')
            .filter((line) => line.startsWith('data:'))
            .map((line) => line.slice(5).trim());
          if (dataLines.length > 0) {
            try {
              const parsed = JSON.parse(dataLines.join('\n')) as AcpBridgesResponse;
              if (parsed && Array.isArray(parsed.bridges)) {
                onUpdate(parsed);
              }
            } catch {
              // Ignore malformed frames.
            }
          }
          idx = buf.indexOf('\n\n');
        }
      }
    } catch (err) {
      if (!stopped && onError && err instanceof Error && err.name !== 'AbortError') {
        onError(err);
      }
    }
    if (!stopped) scheduleReconnect();
  };

  void connect();

  return () => {
    stopped = true;
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    try { controller?.abort(); } catch {}
    controller = null;
  };
}

export async function updateAcpBridge(
  id: string,
  patch: { enabled?: boolean; label?: string },
): Promise<{ id: string; label: string; enabled: boolean }> {
  const res = await fetch(`/api/account/acp-bridges/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(patch),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `Update failed (${res.status})`);
  return data.bridge;
}

export async function revokeAcpBridge(id: string): Promise<void> {
  const res = await fetch(`/api/account/acp-bridges/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'same-origin',
    headers: authHeaders(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `Revoke failed (${res.status})`);
}

export async function respondAcpPermission(
  turnId: string,
  permissionId: string,
  decision: 'allow' | 'deny',
  optionId?: string | null,
): Promise<void> {
  const res = await fetch(`/api/account/acp-bridges/turns/${encodeURIComponent(turnId)}/permission`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ permissionId, decision, ...(optionId ? { optionId } : {}) }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `Permission response failed (${res.status})`);
}

export async function cancelAcpTurn(turnId: string, reason = 'user_cancelled'): Promise<void> {
  await fetch(`/api/account/acp-bridges/turns/${encodeURIComponent(turnId)}/cancel`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ reason }),
  }).catch(() => {});
}
