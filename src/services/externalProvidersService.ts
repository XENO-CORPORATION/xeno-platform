/**
 * Client service for BYO Storage & BYO Compute External Providers (`/api/providers/*`).
 *
 * Security contract: plaintext secrets are NEVER returned by any endpoint.
 * Users can switch freely between their own infrastructure (€0 XENO credits)
 * and built-in XENO Cloud / XENO Compute (all-in-one).
 */
import { getAccessToken } from '../lib/authSession';

export type ExternalProviderCategory = 'storage' | 'compute';

export interface ProviderFieldSpec {
  name: string;
  label: string;
  type?: 'text' | 'url' | 'number';
  required: boolean;
  placeholder?: string;
}

export interface ExternalProviderDef {
  key: string;
  category: ExternalProviderCategory;
  name: string;
  providersLabel: string;
  description: string;
  requiresEndpoint: boolean;
  requiresSecret: boolean;
  configFields: ProviderFieldSpec[];
  secretFields: Array<{ name: string; label: string; required: boolean }>;
}

export interface BuiltinProviderDef {
  key: string;
  category: ExternalProviderCategory;
  name: string;
  tagline: string;
  builtin: true;
  creditsLabel: string;
}

export interface ProviderCatalogResponse {
  builtins: Record<ExternalProviderCategory, BuiltinProviderDef>;
  storage: ExternalProviderDef[];
  compute: ExternalProviderDef[];
}

export interface ExternalProviderRecord {
  id: string;
  workspaceId: string;
  category: ExternalProviderCategory;
  providerKey: string;
  providerName: string;
  label: string;
  endpointUrl: string | null;
  config: Record<string, string | number>;
  secretFingerprint: string | null;
  secretLast4: string | null;
  isActive: boolean;
  status: 'active' | 'invalid' | 'pending';
  lastVerifiedAt: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ActiveProviderSummary {
  mode: 'xeno' | 'byo';
  id?: string;
  providerKey: string;
  label: string;
  status: string;
}

export interface ExternalProvidersListResponse {
  workspaceId: string;
  providers: ExternalProviderRecord[];
  active: {
    storage: ActiveProviderSummary;
    compute: ActiveProviderSummary;
  };
}

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const token = getAccessToken();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

async function parseJsonOrThrow<T>(res: Response, fallback: string): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || data?.error || fallback);
  }
  return data as T;
}

export async function fetchProviderCatalog(): Promise<ProviderCatalogResponse> {
  const res = await fetch('/api/providers/catalog', {
    credentials: 'include',
    headers: authHeaders(),
  });
  return parseJsonOrThrow<ProviderCatalogResponse>(res, 'Could not load external provider catalog.');
}

export async function fetchExternalProviders(
  workspaceId?: string | null,
  category?: ExternalProviderCategory,
): Promise<ExternalProvidersListResponse> {
  const qs = new URLSearchParams();
  if (workspaceId) qs.set('workspaceId', workspaceId);
  if (category) qs.set('category', category);
  const res = await fetch(`/api/providers${qs.toString() ? `?${qs.toString()}` : ''}`, {
    credentials: 'include',
    headers: authHeaders(),
  });
  return parseJsonOrThrow<ExternalProvidersListResponse>(res, 'Could not load workspace providers.');
}

export async function createExternalProvider(input: {
  workspaceId?: string | null;
  category: ExternalProviderCategory;
  providerKey: string;
  label: string;
  endpointUrl?: string | null;
  config?: Record<string, string | number>;
  secret?: Record<string, string> | null;
  activate?: boolean;
}): Promise<{ provider: ExternalProviderRecord }> {
  const res = await fetch('/api/providers', {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(input),
  });
  return parseJsonOrThrow<{ provider: ExternalProviderRecord }>(res, 'Could not verify and save provider.');
}

export async function verifyExternalProvider(
  id: string,
  workspaceId?: string | null,
): Promise<{ ok: boolean; reason: string | null; provider: ExternalProviderRecord }> {
  const res = await fetch(`/api/providers/${encodeURIComponent(id)}/verify`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(workspaceId ? { workspaceId } : {}),
  });
  return parseJsonOrThrow(res, 'Could not verify provider.');
}

export async function activateExternalProvider(
  id: string,
  workspaceId?: string | null,
): Promise<{ provider: ExternalProviderRecord }> {
  const res = await fetch(`/api/providers/${encodeURIComponent(id)}/activate`, {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(workspaceId ? { workspaceId } : {}),
  });
  return parseJsonOrThrow(res, 'Could not activate provider.');
}

export async function useBuiltinXenoProvider(
  category: ExternalProviderCategory,
  workspaceId?: string | null,
): Promise<{ active: ActiveProviderSummary }> {
  const res = await fetch('/api/providers/use-xeno', {
    method: 'POST',
    credentials: 'include',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ category, ...(workspaceId ? { workspaceId } : {}) }),
  });
  return parseJsonOrThrow(res, 'Could not switch to built-in XENO provider.');
}

export async function deleteExternalProvider(
  id: string,
  workspaceId?: string | null,
): Promise<{ deleted: true; id: string }> {
  const qs = workspaceId ? `?workspaceId=${encodeURIComponent(workspaceId)}` : '';
  const res = await fetch(`/api/providers/${encodeURIComponent(id)}${qs}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: authHeaders(),
  });
  return parseJsonOrThrow(res, 'Could not remove provider.');
}
