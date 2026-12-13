// XENO Compute Web Console & GPU Rental Marketplace Pool API client.
// Calls /api/compute/* and /api/compute/pool/* with cookie + Bearer auth and active workspace scoping.

import { getAccessToken } from '../lib/authSession';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class ComputeApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ComputeApiError';
    this.status = status;
    this.code = code;
  }
}

async function computeFetch<T>(path: string, options: RequestInit = {}, workspaceId?: string | null): Promise<T> {
  const token = typeof localStorage !== 'undefined' ? getAccessToken() : null;
  const activeWs =
    workspaceId ||
    (typeof localStorage !== 'undefined' ? localStorage.getItem('xeno_active_workspace_id') : null);

  const res = await fetch(`/api/compute${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(activeWs && UUID_RE.test(activeWs) ? { 'x-xeno-workspace': activeWs } : {}),
      ...options.headers,
    },
    credentials: 'include',
  });

  const raw = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    throw new ComputeApiError(`API error ${res.status}`, res.status);
  }

  if (!res.ok || data.success === false) {
    throw new ComputeApiError(
      (typeof data.error === 'string' && data.error) || `API error ${res.status}`,
      res.status,
      typeof data.code === 'string' ? data.code : undefined,
    );
  }
  return data as T;
}

function wsQuery(workspaceId?: string | null, extra: Record<string, string | number | undefined | null> = {}): string {
  const params = new URLSearchParams();
  if (workspaceId && UUID_RE.test(workspaceId)) params.set('workspace', workspaceId);
  for (const [k, v] of Object.entries(extra)) {
    if (v !== undefined && v !== null && String(v).trim() !== '') params.set(k, String(v));
  }
  const s = params.toString();
  return s ? `?${s}` : '';
}

// ─── Types ──────────────────────────────────────────────────────────────────

export interface ComputeSize {
  size: string;
  vcpus: number | null;
  memoryGb: number | null;
  diskGb: number | null;
  billingMode: 'metered' | 'byo_free';
  gpuModel: string | null;
  gpuVramGb: number | null;
  driver: string;
  priced: boolean;
  creditsPerHour: number | null;
}

export interface ComputeMachine {
  id: string;
  workspaceId: string;
  name: string;
  size: string;
  purpose: string | null;
  image: string | null;
  nodeId: string | null;
  os: 'linux' | 'windows' | null;
  escalatedFrom: string | null;
  volume: string | null;
  volumePackUrl: string | null;
  snapshotId?: string | null;
  blueprintId?: string | null;
  poolListingId: string | null;
  isRental: boolean;
  state: 'creating' | 'running' | 'stopped' | 'deleted' | 'failed';
  failure: string | null;
  unfundedSince: string | null;
  idleStopMinutes: number | null;
  lastActiveAt: string | null;
  homeBytes: number | null;
  homeSavedAt: string | null;
  agent: { id: string; name: string } | null;
  costSoFarCredits: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  url: string;
}

export interface NodeGpuInfo {
  name: string;
  vramGb: number | null;
}

export interface NodeIsolationInfo {
  method: string;
  kvm: boolean;
  iommu: boolean;
  vfio: boolean;
  isolationClass: 'strong' | 'weak' | 'none';
  rentalPoolEligible: boolean;
  reportHash: string | null;
  reasons: string[];
}

export interface ComputeNode {
  nodeId: string;
  workspaceId: string;
  enrolledByUserId: string;
  label: string;
  capabilities: {
    os?: string;
    gpus?: NodeGpuInfo[];
    nvencCodecs?: string[];
    captureModes?: string[];
    isolation?: Partial<NodeIsolationInfo>;
  };
  state: 'enrolled' | 'online' | 'reconnecting' | 'offline' | 'revoked';
  lastSeenAt: string | null;
  activeMachineId: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface ComputeUsageSplit {
  from: string;
  aiCredits: number;
  machineCredits: number;
}

export interface ComputeCap {
  scope: 'workspace' | 'division' | 'agent';
  scopeId: string;
  maxMachines: number | null;
  maxSize: string | null;
  monthlyCredits: number | null;
  updatedAt: string;
}

export type PoolMode = 'private' | 'listed' | 'draining' | 'paused';

export interface PublicPoolListing {
  listingId: string;
  label: string;
  gpus: NodeGpuInfo[];
  totalVramGb: number;
  nvencCodecs: string[];
  captureModes: string[];
  region: string | null;
  rateCreditsPerHour: number;
  rateMicroPerHour: number;
  maxSessionHours: number;
  platformFeeBps: number;
  isolationVerified: boolean;
  isolationClass: 'strong';
  totalRentalHours: number;
  online: boolean;
  busy: boolean;
  available: boolean;
}

export interface HostPoolListing {
  listingId: string | null;
  nodeId: string;
  workspaceId: string;
  label: string;
  state: string;
  online: boolean;
  lastSeenAt: string | null;
  activeRental: boolean;
  busy: boolean;
  poolMode: PoolMode;
  rateMicroPerHour: number | null;
  rateCreditsPerHour: number | null;
  platformFeeBps: number;
  maxSessionHours: number;
  region: string | null;
  payoutMode: 'credits' | 'stripe_connect';
  workerId: string | null;
  workerTrust: 'untrusted' | 'qualified';
  qualified: boolean;
  qualifiedAt: string | null;
  hardware: {
    os: string | null;
    gpus: NodeGpuInfo[];
    totalVramGb: number;
    nvencCodecs: string[];
    captureModes: string[];
    isolation: NodeIsolationInfo;
  };
  totalRentalSeconds: number;
  totalRentalHours: number;
  totalEarnedMicro: number;
  totalEarnedCredits: number;
  updatedAt: string;
}

export interface HostPoolSummary {
  totalNodes: number;
  listedCount: number;
  activeRentals: number;
  totalRentalSeconds: number;
  totalRentalHours: number;
  totalEarnedMicro: number;
  totalEarnedCredits: number;
  platformFeeBps: number;
  payoutMode: 'credits' | 'stripe_connect';
  stripeConnectAvailable: boolean;
}

export interface ComputeBootLog {
  machineId: string;
  available: boolean;
  log: string;
  bytes: number | null;
  updatedAt: string | null;
}

export interface WaveMachineSpec {
  name?: string;
  size: string;
  os?: 'linux' | 'windows';
  volume?: string;
  volumePackUrl?: string;
  snapshotId?: string;
  blueprintId?: string;
  purpose?: string;
  idleShutdownMinutes?: number;
}

export interface ComputeWaveResult {
  ok: boolean;
  machineId: string;
  volume: string | null;
  machine?: ComputeMachine;
  vm?: {
    instanceId?: string;
    instanceType?: string;
    market?: string;
    estimatedUsdPerHour?: number;
  } | null;
  code?: string;
  error?: string;
}

export interface ComputeWaveResponse {
  requested: number;
  launchedCount: number;
  failedCount: number;
  estimatedWaveUsdPerHour: number;
  estimatedWaveCreditsPerHour: number;
  machines: ComputeMachine[];
  results: ComputeWaveResult[];
}

export interface PoolEarningRow {
  id: string;
  listingId: string;
  nodeId: string;
  nodeLabel: string;
  machineId: string;
  billedSeconds: number;
  billedMinutes: number;
  grossMicro: number;
  grossCredits: number;
  platformFeeMicro: number;
  platformFeeCredits: number;
  hostNetMicro: number;
  hostNetCredits: number;
  payoutMode: 'credits' | 'stripe_connect';
  creditGrantId: string | null;
  settledAt: string;
}

export interface PoolEarningsSummary {
  settlementCount: number;
  totalBilledSeconds: number;
  totalBilledHours: number;
  totalGrossMicro: number;
  totalGrossCredits: number;
  totalPlatformFeeMicro: number;
  totalPlatformFeeCredits: number;
  totalEarnedMicro: number;
  totalEarnedCredits: number;
  platformFeeBps: number;
  payoutMode: 'credits' | 'stripe_connect';
  stripeConnectAvailable: boolean;
}

export interface ComputeBootLog {
  machineId: string;
  available: boolean;
  log: string;
  bytes: number | null;
  updatedAt: string | null;
}

export interface WaveMachineSpec {
  name?: string;
  size: string;
  os?: 'linux' | 'windows';
  volume?: string;
  volumePackUrl?: string;
  snapshotId?: string;
  blueprintId?: string;
  purpose?: string;
  idleShutdownMinutes?: number;
}

export interface ComputeWaveResult {
  ok: boolean;
  machineId: string;
  volume: string | null;
  machine?: ComputeMachine;
  vm?: {
    instanceId?: string;
    instanceType?: string;
    market?: string;
    estimatedUsdPerHour?: number;
  } | null;
  code?: string;
  error?: string;
}

export interface ComputeWaveResponse {
  requested: number;
  launchedCount: number;
  failedCount: number;
  estimatedWaveUsdPerHour: number;
  estimatedWaveCreditsPerHour: number;
  machines: ComputeMachine[];
  results: ComputeWaveResult[];
}

export interface ComputePortTicket {
  ticket: string;
  path: string;
  protocols: [string, string];
  expiresAt: string;
}

export interface ComputeGitAuthor {
  name: string;
  email: string;
  custom: boolean;
  fallbackName: string;
  fallbackEmail: string;
}

export interface ComputeWorkspaceSecret {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ComputeBlueprintKnowledge {
  name: string;
  contents: string;
}

export interface ComputeBlueprintTemplate {
  id: string;
  name: string;
  os: 'windows' | 'linux';
  size: string;
  summary: string;
  yaml: string;
}

export interface ComputeBlueprint {
  id: string;
  workspaceId: string;
  name: string;
  slug: string;
  yaml: string;
  os: 'windows' | 'linux';
  size: string;
  minFreeGiB: number;
  knowledge: ComputeBlueprintKnowledge[];
  latestSnapshotId: string | null;
  latestAmiId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ComputeSnapshot {
  snapshotId: string;
  blueprintId: string | null;
  workspaceId: string;
  blueprintName: string | null;
  blueprintSlug: string | null;
  os: 'windows' | 'linux' | null;
  size: string | null;
  state: 'building' | 'ready' | 'failed' | 'cancelled';
  stage: string;
  amiId: string | null;
  amiName: string | null;
  manifest: Record<string, unknown> | null;
  freeGiB: number | null;
  error: string | null;
  secretKeys: string[];
  estimatedBuildUsd: number | null;
  startedAt: string;
  finishedAt: string | null;
  updatedAt: string;
}

export interface ComputeSnapshotLog {
  snapshotId: string;
  available: boolean;
  log: string;
  bytes: number | null;
  updatedAt: string | null;
  manifest: Record<string, unknown> | null;
}

// ─── API Calls ──────────────────────────────────────────────────────────────

export const getComputeSizes = () =>
  computeFetch<{ success: true; sizes: ComputeSize[] }>('/sizes');

export const listComputeMachines = (workspaceId?: string | null) =>
  computeFetch<{ success: true; machines: ComputeMachine[] }>(`/machines${wsQuery(workspaceId)}`, {}, workspaceId);

export const createComputeMachine = (payload: {
  workspace?: string;
  name: string;
  size: string;
  purpose?: string;
  nodeId?: string;
  os?: 'linux' | 'windows';
  volume?: string;
  volumePackUrl?: string;
  snapshotId?: string;
  blueprintId?: string;
  idleStopMinutes?: number | null;
  idleShutdownMinutes?: number;
}) =>
  computeFetch<{ success: true; machine: ComputeMachine }>(
    '/machines',
    { method: 'POST', body: JSON.stringify(payload) },
    payload.workspace,
  );

export const startComputeMachine = (
  id: string,
  workspace?: string,
  opts?: {
    os?: 'linux' | 'windows';
    volume?: string;
    volumePackUrl?: string;
    snapshotId?: string;
    blueprintId?: string;
    idleShutdownMinutes?: number;
  },
) =>
  computeFetch<{ success: true; machine: ComputeMachine }>(
    `/machines/${encodeURIComponent(id)}/start`,
    { method: 'POST', body: JSON.stringify({ workspace, ...(opts || {}) }) },
    workspace,
  );

export const launchComputeWave = (payload: {
  workspace?: string;
  machines: WaveMachineSpec[];
  snapshotId?: string;
  blueprintId?: string;
  idleShutdownMinutes?: number;
}) =>
  computeFetch<{ success: true; wave: ComputeWaveResponse }>(
    '/waves',
    { method: 'POST', body: JSON.stringify(payload) },
    payload.workspace,
  );

export const reapComputeWave = (graceMs?: number) =>
  computeFetch<{ success: true; reap: Record<string, unknown> }>(
    '/waves/reap',
    { method: 'POST', body: JSON.stringify(graceMs != null ? { graceMs } : {}) },
  );

export const getMachineBootLog = (id: string, workspace?: string | null) =>
  computeFetch<{ success: true; bootLog: ComputeBootLog }>(
    `/machines/${encodeURIComponent(id)}/boot-log${wsQuery(workspace)}`,
    {},
    workspace,
  );

export const createMachinePortTicket = (id: string, port: string, workspace?: string | null) =>
  computeFetch<{ success: true; connect: ComputePortTicket } & ComputePortTicket>(
    `/machines/${encodeURIComponent(id)}/ports/${encodeURIComponent(port)}/ticket${wsQuery(workspace)}`,
    { method: 'POST', body: JSON.stringify({}) },
    workspace,
  );

export const stopComputeMachine = (id: string, workspace?: string) =>
  computeFetch<{ success: true; machine: ComputeMachine }>(
    `/machines/${encodeURIComponent(id)}/stop`,
    { method: 'POST', body: JSON.stringify({ workspace }) },
    workspace,
  );

export const deleteComputeMachine = (id: string, workspace?: string) =>
  computeFetch<{ success: true; machine: ComputeMachine }>(
    `/machines/${encodeURIComponent(id)}${wsQuery(workspace)}`,
    { method: 'DELETE' },
    workspace,
  );

export const escalateComputeMachine = (
  id: string,
  payload: { workspace?: string; targetSize: string; targetNodeId?: string; os?: 'linux' | 'windows'; name?: string },
) =>
  computeFetch<{ success: true; escalation: { source: ComputeMachine; target: ComputeMachine } }>(
    `/machines/${encodeURIComponent(id)}/escalate`,
    { method: 'POST', body: JSON.stringify(payload) },
    payload.workspace,
  );

export const setMachineIdleStop = (id: string, idleStopMinutes: number | null, workspace?: string) =>
  computeFetch<{ success: true; machine: ComputeMachine }>(
    `/machines/${encodeURIComponent(id)}/idle-stop`,
    { method: 'PUT', body: JSON.stringify({ idleStopMinutes, workspace }) },
    workspace,
  );

export const getComputeUsageSplit = () =>
  computeFetch<{ success: true; split: ComputeUsageSplit }>('/usage/split');

export const listComputeCaps = (workspaceId?: string | null) =>
  computeFetch<{ success: true; caps: ComputeCap[] }>(`/caps${wsQuery(workspaceId)}`, {}, workspaceId);

export const setComputeCap = (payload: {
  workspace?: string;
  scope?: 'workspace' | 'division' | 'agent';
  scopeId?: string;
  maxMachines?: number | null;
  maxSize?: string | null;
  monthlyCredits?: number | null;
}) =>
  computeFetch<{ success: true; caps: ComputeCap[] }>(
    '/caps',
    { method: 'PUT', body: JSON.stringify(payload) },
    payload.workspace,
  );

export const listComputeNodes = (workspaceId?: string | null) =>
  computeFetch<{ success: true; nodes: ComputeNode[] }>(`/nodes${wsQuery(workspaceId)}`, {}, workspaceId);

export const revokeComputeNode = (nodeId: string, workspace?: string) =>
  computeFetch<{ success: true; node: ComputeNode }>(
    `/nodes/${encodeURIComponent(nodeId)}${wsQuery(workspace)}`,
    { method: 'DELETE' },
    workspace,
  );

export const listPoolListings = (filters: {
  gpu?: string;
  minVramGb?: number | '';
  maxCreditsPerHour?: number | '';
  region?: string;
} = {}) =>
  computeFetch<{ success: true; listings: PublicPoolListing[] }>(
    `/pool/listings${wsQuery(null, filters)}`,
  );

export const rentPoolListing = (
  listingId: string,
  payload: { workspace?: string; name?: string; purpose?: string; idleStopMinutes?: number | null },
) =>
  computeFetch<{ success: true; machine: ComputeMachine; listingId: string; rateCreditsPerHour: number }>(
    `/pool/listings/${encodeURIComponent(listingId)}/rent`,
    { method: 'POST', body: JSON.stringify(payload) },
    payload.workspace,
  );

export const getMyPoolListings = (workspaceId?: string | null) =>
  computeFetch<{ success: true; listings: HostPoolListing[]; summary: HostPoolSummary }>(
    `/pool/my-listings${wsQuery(workspaceId)}`,
    {},
    workspaceId,
  );

export const updateNodePoolListing = (
  nodeId: string,
  payload: {
    workspace?: string;
    poolMode: PoolMode;
    creditsPerHour?: number;
    maxSessionHours?: number;
    region?: string | null;
    payoutMode?: 'credits' | 'stripe_connect';
  },
) =>
  computeFetch<{ success: true; listing: HostPoolListing }>(
    `/pool/nodes/${encodeURIComponent(nodeId)}`,
    { method: 'PUT', body: JSON.stringify(payload) },
    payload.workspace,
  );

export const getPoolEarnings = (limit = 50) =>
  computeFetch<{ success: true; earnings: PoolEarningRow[]; summary: PoolEarningsSummary }>(
    `/pool/earnings?limit=${encodeURIComponent(String(limit))}`,
  );

// ─── Layer 2: Git Author, Encrypted Secrets (Write-Only), Blueprints & Snapshots ───

export const getComputeGitAuthor = () =>
  computeFetch<{ success: true; gitAuthor: ComputeGitAuthor }>('/git-author');

export const setComputeGitAuthor = (payload: { name: string | null; email: string | null }) =>
  computeFetch<{ success: true; gitAuthor: ComputeGitAuthor }>('/git-author', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });

export const listComputeSecrets = (workspaceId?: string | null) =>
  computeFetch<{ success: true; secrets: ComputeWorkspaceSecret[] }>(
    `/secrets${wsQuery(workspaceId)}`,
    {},
    workspaceId,
  );

export const upsertComputeSecret = (payload: {
  workspace?: string;
  name: string;
  value: string;
  description?: string | null;
}) =>
  computeFetch<{ success: true; secret: ComputeWorkspaceSecret }>(
    '/secrets',
    { method: 'POST', body: JSON.stringify(payload) },
    payload.workspace,
  );

export const deleteComputeSecret = (name: string, workspace?: string) =>
  computeFetch<{ success: true; name: string; deleted: boolean }>(
    `/secrets/${encodeURIComponent(name)}${wsQuery(workspace)}`,
    { method: 'DELETE' },
    workspace,
  );

export const listComputeBlueprints = (workspaceId?: string | null) =>
  computeFetch<{ success: true; blueprints: ComputeBlueprint[]; templates: ComputeBlueprintTemplate[] }>(
    `/blueprints${wsQuery(workspaceId)}`,
    {},
    workspaceId,
  );

export const saveComputeBlueprint = (payload: {
  workspace?: string;
  id?: string | null;
  name?: string;
  slug?: string;
  yaml: string;
}) =>
  computeFetch<{ success: true; blueprint: ComputeBlueprint }>(
    payload.id ? `/blueprints/${encodeURIComponent(payload.id)}` : '/blueprints',
    { method: payload.id ? 'PUT' : 'POST', body: JSON.stringify(payload) },
    payload.workspace,
  );

export const deleteComputeBlueprint = (id: string, workspace?: string) =>
  computeFetch<{ success: true; id: string; deleted: boolean }>(
    `/blueprints/${encodeURIComponent(id)}${wsQuery(workspace)}`,
    { method: 'DELETE' },
    workspace,
  );

export const listComputeSnapshots = (workspaceId?: string | null, blueprintId?: string | null) =>
  computeFetch<{ success: true; snapshots: ComputeSnapshot[] }>(
    `/snapshots${wsQuery(workspaceId, { blueprintId: blueprintId || undefined })}`,
    {},
    workspaceId,
  );

export const buildComputeSnapshot = (payload: {
  workspace?: string;
  blueprintId?: string | null;
  yaml?: string;
}) =>
  computeFetch<{ success: true; snapshot: ComputeSnapshot }>(
    '/snapshots/build',
    { method: 'POST', body: JSON.stringify(payload) },
    payload.workspace,
  );

export const getComputeSnapshot = (snapshotId: string, workspaceId?: string | null) =>
  computeFetch<{ success: true; snapshot: ComputeSnapshot }>(
    `/snapshots/${encodeURIComponent(snapshotId)}${wsQuery(workspaceId)}`,
    {},
    workspaceId,
  );

export const getComputeSnapshotLog = (snapshotId: string, workspaceId?: string | null) =>
  computeFetch<{ success: true; snapshotLog: ComputeSnapshotLog }>(
    `/snapshots/${encodeURIComponent(snapshotId)}/log${wsQuery(workspaceId)}`,
    {},
    workspaceId,
  );

export const cancelComputeSnapshot = (snapshotId: string, workspaceId?: string | null) =>
  computeFetch<{ success: true; snapshot: ComputeSnapshot }>(
    `/snapshots/${encodeURIComponent(snapshotId)}/cancel`,
    { method: 'POST', body: JSON.stringify({ workspace: workspaceId || undefined }) },
    workspaceId,
  );
