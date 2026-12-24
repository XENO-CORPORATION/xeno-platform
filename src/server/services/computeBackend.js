/**
 * The platform's door to xeno-compute — the service that places, starts and stops real machines (xeno-compute/SPEC.md
 * §6). The platform owns the record and the money; it never runs a machine itself.
 *
 * xeno-compute is docs-first and has no running service yet. So the default backend REFUSES every call with
 * `compute_unavailable` unless XENO_COMPUTE_API_URL is set: nothing pretends a machine started, and no time is billed
 * for a machine that does not exist. Tests (and, later, the real client) are injected with setComputeBackend().
 */

import { assertSafeEndpointUrl } from '../utils/safeEndpoint.js';
import { resolveActiveWorkspaceProvider } from './externalProviders.js';

export class ComputeUnavailable extends Error {
  constructor(message = 'XENO Compute is not available yet') { super(message); this.name = 'ComputeUnavailable'; this.code = 'compute_unavailable'; this.statusCode = 503; }
}

/** The calls the platform makes. Each takes the platform's machine id, so a retry is idempotent on the other side. */
const unavailable = {
  name: 'unavailable',
  async create() { throw new ComputeUnavailable(); },
  async start() { throw new ComputeUnavailable(); },
  async stop() { throw new ComputeUnavailable(); },
  async remove() { throw new ComputeUnavailable(); },
  async save() { throw new ComputeUnavailable(); },
  async exec() { throw new ComputeUnavailable(); },
  async readFile() { throw new ComputeUnavailable(); },
  async writeFile() { throw new ComputeUnavailable(); },
  async escalate() { throw new ComputeUnavailable(); },
  async enrollNode() { throw new ComputeUnavailable(); },
  async listNodes() { throw new ComputeUnavailable(); },
  async getNode() { throw new ComputeUnavailable(); },
  async setNodePool() { throw new ComputeUnavailable(); },
  async revokeNode() { throw new ComputeUnavailable(); },
  async launchWave() { throw new ComputeUnavailable(); },
  async reapWave() { throw new ComputeUnavailable(); },
  async getBootLog() { throw new ComputeUnavailable(); },
  async buildSnapshot() { throw new ComputeUnavailable(); },
  async listSnapshots() { throw new ComputeUnavailable(); },
  async getSnapshot() { throw new ComputeUnavailable(); },
  async getSnapshotLog() { throw new ComputeUnavailable(); },
  async cancelSnapshot() { throw new ComputeUnavailable(); },
  portSocket() { throw new ComputeUnavailable(); },
};

function httpBackend(baseUrl, token) {
  // start and stop move the machine's home folder (put back on start, saved on stop), which can take minutes
  const call = async (path, body, timeoutMs = 30_000) => {
    const res = await fetch(new URL(path, baseUrl), {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    }).catch((e) => { throw new ComputeUnavailable(`XENO Compute did not answer: ${e.message}`); });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const status = (res.status === 400 || res.status === 403 || res.status === 404 || res.status === 409) ? res.status : 502;
      throw Object.assign(new Error(data.error || `XENO Compute refused (${res.status})`), { code: data.code || 'compute_refused', statusCode: status });
    }
    return data;
  };
  const auth = token ? { authorization: `Bearer ${token}` } : {};
  const refused = async (res) => {
    const data = await res.json().catch(() => ({}));
    const status = (res.status === 400 || res.status === 403 || res.status === 404 || res.status === 409) ? res.status : 502;
    return Object.assign(new Error(data.error || `XENO Compute refused (${res.status})`), { code: data.code || 'compute_refused', statusCode: status });
  };
  const io = async (path, init, timeoutMs) => {
    const res = await fetch(new URL(path, baseUrl), { ...init, headers: { ...auth, ...(init.headers || {}) }, signal: AbortSignal.timeout(timeoutMs) })
      .catch((e) => { throw new ComputeUnavailable(`XENO Compute did not answer: ${e.message}`); });
    if (!res.ok) throw await refused(res);
    return res;
  };
  return {
    name: 'http',
    /** Run one command; resolves to the machine's streaming NDJSON Response. */
    exec: (m, body) => io(`/v1/machines/${m.id}/exec`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }, body.timeoutMs + 30_000),
    readFile: async (m, path) => Buffer.from(await (await io(`/v1/machines/${m.id}/files?path=${encodeURIComponent(path)}`, { method: 'GET' }, 120_000)).arrayBuffer()),
    writeFile: async (m, path, buf) => (await io(`/v1/machines/${m.id}/files?path=${encodeURIComponent(path)}`, { method: 'PUT', body: buf }, 120_000)).json(),
    create: (m) => call('/v1/machines', {
      machineId: m.id,
      workspaceId: m.workspaceId,
      size: m.size,
      image: m.image,
      ...(m.snapshotId ? { snapshotId: m.snapshotId } : {}),
      ...(m.blueprintId ? { blueprintId: m.blueprintId } : {}),
      ...(m.nodeId ? { nodeId: m.nodeId } : {}),
      ...(m.os ? { os: m.os } : {}),
      ...(m.volume ? { volume: m.volume } : {}),
      ...(m.volumePackUrl ? { volumePackUrl: m.volumePackUrl } : {}),
      ...(m.idleShutdownMinutes != null ? { idleShutdownMinutes: m.idleShutdownMinutes } : {}),
      ...(Array.isArray(m.knowledge) && m.knowledge.length ? { knowledge: m.knowledge } : {}),
      ...(m.gitAuthor ? { gitAuthor: m.gitAuthor } : {}),
      ...(m.rental ? { rental: true } : {}),
    }),
    start: (m) => call(`/v1/machines/${m.id}/start`, {
      ...(m.image ? { image: m.image } : {}),
      ...(m.os ? { os: m.os } : {}),
      ...(m.volume ? { volume: m.volume } : {}),
      ...(m.volumePackUrl ? { volumePackUrl: m.volumePackUrl } : {}),
      ...(m.idleShutdownMinutes != null ? { idleShutdownMinutes: m.idleShutdownMinutes } : {}),
      ...(m.secrets && Object.keys(m.secrets).length ? { secrets: m.secrets } : {}),
      ...(Array.isArray(m.knowledge) && m.knowledge.length ? { knowledge: m.knowledge } : {}),
      ...(m.gitAuthor ? { gitAuthor: m.gitAuthor } : {}),
    }, 15 * 60_000),
    stop: (m) => call(`/v1/machines/${m.id}/stop`, {}, 15 * 60_000),
    remove: (m) => call(`/v1/machines/${m.id}/delete`, {}),
    /** Save a running machine's home folder now (it keeps running). */
    save: (m) => call(`/v1/machines/${m.id}/save`, {}, 15 * 60_000),
    /** Promote a running machine onto a GPU or BYO target (atomic save -> copy -> target start -> source stop). */
    escalate: (m, body) => call(`/v1/machines/${m.id}/escalate`, body, 15 * 60_000),
    /** Batch-launch 1..12 isolated managed Cloud AWS VMs in parallel. Preserves per-machine results even on 503 all-failed responses. */
    launchWave: async (body) => {
      const res = await fetch(new URL('/v1/waves', baseUrl), {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...auth },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15 * 60_000),
      }).catch((e) => { throw new ComputeUnavailable(`XENO Compute did not answer: ${e.message}`); });
      const data = await res.json().catch(() => ({}));
      if (!res.ok && !(res.status === 503 && Array.isArray(data.results))) {
        const status = (res.status === 400 || res.status === 403 || res.status === 404 || res.status === 409) ? res.status : (res.status === 503 ? 503 : 502);
        throw Object.assign(new Error(data.error || `XENO Compute refused (${res.status})`), { code: data.code || 'wave_launch_failed', statusCode: status });
      }
      return data;
    },
    /** Trigger orphan AWS Spot VM reaper sweep on the managed GPU orchestrator. */
    reapWave: (body = {}) => call('/v1/waves/reap', body, 60_000),
    /** Fetch the latest boot transcript log uploaded by a Cloud AWS VM. */
    getBootLog: async (m) => (await io(`/v1/machines/${m.id}/boot-log`, { method: 'GET' }, 30_000)).json(),
    /** Layer 2 Blueprint Snapshot builds (Worker /v1/snapshots/*). */
    buildSnapshot: (body) => call('/v1/snapshots/build', body, 120_000),
    listSnapshots: async (workspaceId) => (await io(`/v1/snapshots${workspaceId ? `?workspaceId=${encodeURIComponent(workspaceId)}` : ''}`, { method: 'GET' }, 30_000)).json(),
    getSnapshot: async (snapshotId) => (await io(`/v1/snapshots/${encodeURIComponent(snapshotId)}`, { method: 'GET' }, 30_000)).json(),
    getSnapshotLog: async (snapshotId) => (await io(`/v1/snapshots/${encodeURIComponent(snapshotId)}/log`, { method: 'GET' }, 30_000)).json(),
    cancelSnapshot: (snapshotId) => call(`/v1/snapshots/${encodeURIComponent(snapshotId)}/cancel`, {}, 60_000),
    /** Workspace BYO GPU nodes (outbound WSS tunnel enrolled per workspace). */
    enrollNode: (body) => call('/v1/nodes/enroll', body),
    listNodes: async (workspaceId) => (await io(`/v1/nodes?workspaceId=${encodeURIComponent(workspaceId)}`, { method: 'GET' }, 30_000)).json(),
    getNode: async (nodeId) => (await io(`/v1/nodes/${encodeURIComponent(nodeId)}`, { method: 'GET' }, 30_000)).json(),
    setNodePool: async (nodeId, body) => (await io(`/v1/nodes/${encodeURIComponent(nodeId)}/pool`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }, 30_000)).json(),
    revokeNode: async (nodeId) => (await io(`/v1/nodes/${encodeURIComponent(nodeId)}`, { method: 'DELETE' }, 30_000)).json(),
    /** Where to open a WebSocket to a named port on the machine (path = '/<rest>?<query>' for the server behind it). */
    portSocket: (m, name, path = '/') => ({ url: new URL(`/v1/machines/${m.id}/ports/${name}${path}`, baseUrl).toString().replace(/^http/, 'ws'), headers: { ...auth } }),
  };
}

let override = null;
export function setComputeBackend(b) { override = b; }
export function createHttpComputeBackend(baseUrl, token = '') {
  return httpBackend(baseUrl, token);
}
export function computeBackend() {
  if (override) return override;
  const url = process.env.XENO_COMPUTE_API_URL;
  return url ? httpBackend(url, process.env.XENO_COMPUTE_API_TOKEN || '') : unavailable;
}

/**
 * Workspace-aware compute backend resolver (BYO Compute / zero vendor lock-in).
 * - Test overrides (`setComputeBackend`) always win when set.
 * - If the workspace has an active verified `custom-xeno-compute` provider, dispatches
 *   directly to that SSRF-validated HTTPS ComputeBackend with its decrypted Bearer token.
 * - If the workspace has an active BYO compute provider whose status is `invalid`,
 *   throws fail-closed (`external_provider_invalid`, HTTP 424) rather than silently
 *   falling back to paid XENO Compute credits.
 * - Otherwise falls through to the workspace's default built-in `computeBackend()`.
 */
export async function resolveWorkspaceComputeBackend(db, workspaceId) {
  if (override) return override;
  if (!db || !workspaceId) return computeBackend();
  const active = await resolveActiveWorkspaceProvider(db, workspaceId, 'compute', { includeSecret: true });
  if (active.mode === 'byo' && active.provider?.providerKey === 'custom-xeno-compute') {
    const endpoint = active.provider.endpointUrl;
    assertSafeEndpointUrl(endpoint);
    return httpBackend(endpoint, active.secret?.apiToken || '');
  }
  return computeBackend();
}
