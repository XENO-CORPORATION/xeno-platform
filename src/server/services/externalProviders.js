/**
 * externalProviders — encrypted, SSRF-guarded BYO Storage & BYO Compute provider vault and resolver.
 *
 * Implements the open-source zero-vendor-lock-in boundary (`XENO OPEN-SOURCE & MONETIZATION CHARTER.md`):
 *   - Every workspace can run 100% standalone on its own Storage and Compute providers at €0 XENO credits.
 *   - Choosing XENO Cloud (Storage) or XENO Compute (Cloud Machines, Spot GPUs, Snapshots & XENO API)
 *     remains the 1-click all-in-one default with zero extra configuration.
 *
 * Security invariants (mirroring services/providerCredentials.js):
 *   1. NOTHING HERE EVER RETURNS PLAINTEXT SECRETS TO A CALLER. `listExternalProviders` and
 *      `getExternalProvider` exclude `secret_encrypted` at the SQL SELECT level.
 *   2. EVERY OUTBOUND PROBE IS SSRF-GUARDED through `safeRequest` (TLS-only, connect-time DNS rebinding
 *      guard, zero redirects, bounded size and timeout). Non-HTTP targets (SSH host) reject loopback,
 *      RFC1918, link-local/metadata, and XENO hostnames.
 *   3. VERIFY BEFORE ACTIVE. Credentials are verified live before storing active; invalid credentials
 *      are refused with 422 rather than silently stored broken.
 *   4. FAIL CLOSED ON INVALID ACTIVE BYO PROVIDER. If a workspace explicitly activates a BYO provider
 *      and that provider later becomes `invalid`, routing refuses with `external_provider_invalid`
 *      rather than silently falling back to paid XENO Cloud / XENO Compute credits.
 */

import crypto from 'node:crypto';
import net from 'node:net';
import { encrypt, decrypt, isConfigured } from '../utils/secretBox.js';
import { safeRequest, assertSafeEndpointUrl, isForbiddenAddress, isXenoHost } from '../utils/safeEndpoint.js';

export class ExternalProviderError extends Error {
  constructor(code, message, http = 400, extra = {}) {
    super(message);
    this.name = 'ExternalProviderError';
    this.code = code;
    this.http = http;
    this.statusCode = http;
    Object.assign(this, extra);
  }
}

export const CATEGORIES = Object.freeze(['storage', 'compute']);

export const BUILTIN_PROVIDERS = Object.freeze({
  storage: {
    key: 'xeno-cloud',
    category: 'storage',
    name: 'XENO Cloud Storage',
    tagline: 'All-in-one managed workspace storage, sync, and encrypted snapshots.',
    builtin: true,
    creditsLabel: 'Included in plan',
  },
  compute: {
    key: 'xeno-compute',
    category: 'compute',
    name: 'XENO Compute (All-in-One)',
    tagline: 'Managed Cloud CPU/GPU machines, Spot GPU pools, Layer 2 Snapshots, and XENO API on one credit wallet.',
    builtin: true,
    creditsLabel: 'Unified XENO wallet',
  },
});

export const PROVIDER_CATALOG = Object.freeze({
  storage: [
    {
      key: 's3-compatible',
      category: 'storage',
      name: 'S3-Compatible Object Storage',
      providersLabel: 'AWS S3 · Cloudflare R2 · MinIO · Backblaze B2',
      description: 'Store project files, media, and snapshots directly in your own S3-compatible bucket using SigV4 signing.',
      requiresEndpoint: true,
      requiresSecret: true,
      configFields: [
        { name: 'endpointUrl', label: 'S3 Endpoint URL', type: 'url', required: true, placeholder: 'https://<account>.r2.cloudflarestorage.com' },
        { name: 'bucket', label: 'Bucket name', type: 'text', required: true, placeholder: 'my-xeno-workspace' },
        { name: 'region', label: 'Region', type: 'text', required: false, placeholder: 'auto (or us-east-1)' },
        { name: 'prefix', label: 'Path prefix (optional)', type: 'text', required: false, placeholder: 'xeno/' },
      ],
      secretFields: [
        { name: 'accessKeyId', label: 'Access Key ID', required: true },
        { name: 'secretAccessKey', label: 'Secret Access Key', required: true },
      ],
    },
    {
      key: 'google-drive',
      category: 'storage',
      name: 'Google Drive',
      providersLabel: 'Personal or Google Workspace Drive',
      description: 'Connect your Google Drive storage so workspace files and exports live directly in your Drive.',
      requiresEndpoint: false,
      requiresSecret: true,
      configFields: [
        { name: 'folderId', label: 'Root Folder ID (optional)', type: 'text', required: false, placeholder: 'root' },
      ],
      secretFields: [
        { name: 'accessToken', label: 'Google OAuth Access Token', required: true },
      ],
    },
    {
      key: 'onedrive',
      category: 'storage',
      name: 'Microsoft OneDrive / SharePoint',
      providersLabel: 'Microsoft 365 Graph Drive',
      description: 'Mount your Microsoft OneDrive or SharePoint document library as workspace storage.',
      requiresEndpoint: false,
      requiresSecret: true,
      configFields: [
        { name: 'folderPath', label: 'Folder path (optional)', type: 'text', required: false, placeholder: '/XENO' },
      ],
      secretFields: [
        { name: 'accessToken', label: 'Microsoft Graph Access Token', required: true },
      ],
    },
    {
      key: 'webdav',
      category: 'storage',
      name: 'WebDAV / Nextcloud',
      providersLabel: 'Nextcloud · OwnCloud · Self-Hosted WebDAV',
      description: 'Connect any HTTPS WebDAV endpoint (Nextcloud, OwnCloud, Synology, or custom server).',
      requiresEndpoint: true,
      requiresSecret: true,
      configFields: [
        { name: 'endpointUrl', label: 'WebDAV Endpoint URL', type: 'url', required: true, placeholder: 'https://cloud.example.com/remote.php/dav/files/user/' },
        { name: 'username', label: 'Username', type: 'text', required: true, placeholder: 'alice' },
      ],
      secretFields: [
        { name: 'password', label: 'App Password', required: true },
      ],
    },
    {
      key: 'github-repo',
      category: 'storage',
      name: 'GitHub Repository Storage',
      providersLabel: 'GitHub · Private or Public Repos',
      description: 'Persist project artifacts, docs, and knowledge packs directly to your own GitHub repository.',
      requiresEndpoint: false,
      requiresSecret: true,
      configFields: [
        { name: 'owner', label: 'Repository owner / org', type: 'text', required: true, placeholder: 'my-org' },
        { name: 'repo', label: 'Repository name', type: 'text', required: true, placeholder: 'xeno-workspace-data' },
        { name: 'branch', label: 'Branch (optional)', type: 'text', required: false, placeholder: 'main' },
      ],
      secretFields: [
        { name: 'token', label: 'GitHub Fine-Grained PAT', required: true },
      ],
    },
  ],
  compute: [
    {
      key: 'byo-pc-node',
      category: 'compute',
      name: 'Local PC / Anima Local PC Hand',
      providersLabel: 'Your own Windows · macOS · Linux workstation (€0 credits)',
      description: 'Route compute and agent tasks directly to your own machine via an enrolled BYO node or Personal ACP bridge.',
      requiresEndpoint: false,
      requiresSecret: false,
      configFields: [
        { name: 'nodeLabel', label: 'Machine label', type: 'text', required: true, placeholder: 'Studio RTX Workstation' },
        { name: 'nodeId', label: 'Enrolled Node ID (optional)', type: 'text', required: false, placeholder: 'nd_...' },
      ],
      secretFields: [],
    },
    {
      key: 'custom-xeno-compute',
      category: 'compute',
      name: 'Custom Compute Backend (Self-Hosted)',
      providersLabel: 'Open ComputeBackend HTTP protocol',
      description: 'Point this workspace at your own self-hosted or third-party ComputeBackend HTTPS server. Dispatches machines directly.',
      requiresEndpoint: true,
      requiresSecret: true,
      configFields: [
        { name: 'endpointUrl', label: 'Backend HTTPS URL', type: 'url', required: true, placeholder: 'https://compute.my-infra.example.com' },
      ],
      secretFields: [
        { name: 'apiToken', label: 'Bearer API Token', required: true },
      ],
    },
    {
      key: 'runpod',
      category: 'compute',
      name: 'RunPod GPU Cloud',
      providersLabel: 'RunPod Serverless & Dedicated GPU Pods',
      description: 'Run GPU workloads and agent sandboxes directly on your own RunPod account and billing.',
      requiresEndpoint: false,
      requiresSecret: true,
      configFields: [
        { name: 'templateId', label: 'Default Pod Template ID (optional)', type: 'text', required: false, placeholder: 'runpod-pytorch' },
      ],
      secretFields: [
        { name: 'apiKey', label: 'RunPod API Key', required: true },
      ],
    },
    {
      key: 'hetzner-cloud',
      category: 'compute',
      name: 'Hetzner Cloud',
      providersLabel: 'Hetzner EU/US Cloud Servers',
      description: 'Provision low-cost CPU agent VMs directly in your own Hetzner Cloud project.',
      requiresEndpoint: false,
      requiresSecret: true,
      configFields: [
        { name: 'location', label: 'Default location (optional)', type: 'text', required: false, placeholder: 'fsn1' },
        { name: 'serverType', label: 'Default server type (optional)', type: 'text', required: false, placeholder: 'cpx31' },
      ],
      secretFields: [
        { name: 'apiToken', label: 'Hetzner Cloud API Token', required: true },
      ],
    },
    {
      key: 'aws-ec2',
      category: 'compute',
      name: 'AWS EC2 (Bring Your Own AWS)',
      providersLabel: 'Spot & On-Demand CPU/GPU in your own AWS account',
      description: 'Verify via AWS STS GetCallerIdentity (SigV4) and target your own AWS account for EC2 compute.',
      requiresEndpoint: false,
      requiresSecret: true,
      configFields: [
        { name: 'region', label: 'AWS Region', type: 'text', required: true, placeholder: 'eu-central-1' },
        { name: 'instanceType', label: 'Default Instance Type (optional)', type: 'text', required: false, placeholder: 'g5.xlarge' },
      ],
      secretFields: [
        { name: 'accessKeyId', label: 'AWS Access Key ID', required: true },
        { name: 'secretAccessKey', label: 'AWS Secret Access Key', required: true },
      ],
    },
    {
      key: 'modal',
      category: 'compute',
      name: 'Modal Serverless GPUs',
      providersLabel: 'Modal Web Endpoint & Serverless Workers',
      description: 'Dispatch burst GPU jobs to your own Modal workspace endpoint using your Modal credentials.',
      requiresEndpoint: true,
      requiresSecret: true,
      configFields: [
        { name: 'endpointUrl', label: 'Modal Health / Gateway HTTPS URL', type: 'url', required: true, placeholder: 'https://my-workspace--xeno-worker.modal.run' },
        { name: 'environment', label: 'Modal Environment (optional)', type: 'text', required: false, placeholder: 'main' },
      ],
      secretFields: [
        { name: 'tokenId', label: 'Modal Token ID', required: true },
        { name: 'tokenSecret', label: 'Modal Token Secret', required: true },
      ],
    },
    {
      key: 'ssh-host',
      category: 'compute',
      name: 'SSH Linux / GPU Server',
      providersLabel: 'Any public VPS, bare-metal, or colocation GPU box',
      description: 'Store encrypted SSH key credentials for your own public Linux or GPU host (private/local IPs rejected).',
      requiresEndpoint: false,
      requiresSecret: true,
      configFields: [
        { name: 'host', label: 'Public Hostname or IP', type: 'text', required: true, placeholder: 'gpu01.example.com' },
        { name: 'port', label: 'SSH Port', type: 'number', required: false, placeholder: '22' },
        { name: 'username', label: 'SSH Username', type: 'text', required: true, placeholder: 'xeno' },
      ],
      secretFields: [
        { name: 'privateKey', label: 'SSH Private Key (PEM)', required: true },
      ],
    },
  ],
});

const PROVIDER_INDEX = new Map();
for (const cat of CATEGORIES) {
  for (const def of PROVIDER_CATALOG[cat]) {
    PROVIDER_INDEX.set(`${cat}:${def.key}`, def);
  }
}

export function getProviderCatalog() {
  return {
    builtins: BUILTIN_PROVIDERS,
    storage: PROVIDER_CATALOG.storage,
    compute: PROVIDER_CATALOG.compute,
  };
}

export function lookupProviderDef(category, providerKey) {
  return PROVIDER_INDEX.get(`${category}:${providerKey}`) || null;
}

export function fingerprintSecret(secretPayload) {
  const raw = typeof secretPayload === 'string' ? secretPayload : JSON.stringify(secretPayload || {});
  return crypto.createHash('sha256').update(raw, 'utf8').digest('hex').slice(0, 16);
}

function extractLast4(secretObj) {
  if (!secretObj || typeof secretObj !== 'object') return null;
  for (const k of ['apiToken', 'apiKey', 'token', 'accessToken', 'accessKeyId', 'tokenId', 'password', 'secretAccessKey']) {
    const v = secretObj[k];
    if (typeof v === 'string' && v.trim().length > 4) {
      return v.trim().slice(-4);
    }
  }
  if (typeof secretObj.privateKey === 'string' && secretObj.privateKey.trim().length > 8) {
    return 'PEM';
  }
  return null;
}

/**
 * Pure Node crypto AWS Signature Version 4 (SigV4) request signer — zero external SDK.
 * Supports S3-compatible buckets (AWS S3, Cloudflare R2, MinIO, Backblaze B2) and AWS STS.
 */
export function buildAwsSigV4Headers({
  method,
  url,
  region = 'us-east-1',
  service = 's3',
  accessKeyId,
  secretAccessKey,
  body = '',
  contentType = null,
  now = new Date(),
}) {
  const parsed = new URL(url);
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = crypto.createHash('sha256').update(body, 'utf8').digest('hex');

  const headerMap = {
    host: parsed.host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (contentType) headerMap['content-type'] = contentType;

  const sortedNames = Object.keys(headerMap).sort();
  const canonicalHeaders = sortedNames.map((k) => `${k}:${String(headerMap[k]).trim()}\n`).join('');
  const signedHeaders = sortedNames.join(';');

  const queryPairs = [...parsed.searchParams.entries()]
    .map(([k, v]) => [encodeURIComponent(k), encodeURIComponent(v)])
    .sort((a, b) => (a[0] === b[0] ? a[1].localeCompare(b[1]) : a[0].localeCompare(b[0])));
  const canonicalQuery = queryPairs.map(([k, v]) => `${k}=${v}`).join('&');

  const canonicalPath = parsed.pathname
    .split('/')
    .map((seg) => encodeURIComponent(decodeURIComponent(seg)))
    .join('/') || '/';

  const canonicalRequest = [
    method.toUpperCase(),
    canonicalPath,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const scope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    scope,
    crypto.createHash('sha256').update(canonicalRequest, 'utf8').digest('hex'),
  ].join('\n');

  const hmac = (key, data) => crypto.createHmac('sha256', key).update(data, 'utf8').digest();
  const kDate = hmac(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  const kSigning = hmac(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');

  const outHeaders = {
    'x-amz-date': amzDate,
    'x-amz-content-sha256': payloadHash,
    Authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
  if (contentType) outHeaders['content-type'] = contentType;
  return outHeaders;
}

const VALID_REGION = /^[a-z0-9-]{2,32}$/i;
const VALID_BUCKET = /^[a-z0-9][a-z0-9._-]{1,62}$/i;
const VALID_GH_SEG = /^[a-zA-Z0-9._-]{1,100}$/;

function sanitizeConfig(def, rawConfig, endpointUrl) {
  const src = rawConfig && typeof rawConfig === 'object' ? rawConfig : {};
  const clean = {};
  for (const field of def.configFields) {
    if (field.name === 'endpointUrl') continue;
    const raw = src[field.name];
    if (raw === undefined || raw === null || String(raw).trim() === '') {
      if (field.required) {
        throw new ExternalProviderError('config_field_required', `${field.label} is required`, 400);
      }
      continue;
    }
    if (field.type === 'number') {
      const n = Number(raw);
      if (!Number.isInteger(n) || n < 1 || n > 65535) {
        throw new ExternalProviderError('config_field_invalid', `${field.label} must be a valid port (1–65535)`, 400);
      }
      clean[field.name] = n;
    } else {
      clean[field.name] = String(raw).trim().slice(0, 256);
    }
  }

  let normalizedEndpoint = null;
  if (def.requiresEndpoint) {
    const rawEp = endpointUrl || src.endpointUrl;
    if (!rawEp || !String(rawEp).trim()) {
      throw new ExternalProviderError('endpoint_required', `${def.name} requires an HTTPS endpoint URL`, 400);
    }
    assertSafeEndpointUrl(String(rawEp).trim());
    normalizedEndpoint = String(rawEp).trim().replace(/\/+$/, '');
  }

  // Provider-specific structural validation
  if (def.key === 's3-compatible') {
    if (!VALID_BUCKET.test(clean.bucket || '')) {
      throw new ExternalProviderError('invalid_bucket', 'Bucket name must be 2–63 alphanumeric, dot, underscore, or hyphen characters', 400);
    }
    if (clean.region && !VALID_REGION.test(clean.region)) {
      throw new ExternalProviderError('invalid_region', 'Region must be a valid region slug (e.g. auto, us-east-1, eu-central-1)', 400);
    }
  } else if (def.key === 'github-repo') {
    if (!VALID_GH_SEG.test(clean.owner || '') || !VALID_GH_SEG.test(clean.repo || '')) {
      throw new ExternalProviderError('invalid_repo', 'GitHub owner and repo must be valid repository identifiers', 400);
    }
  } else if (def.key === 'aws-ec2') {
    if (!VALID_REGION.test(clean.region || '')) {
      throw new ExternalProviderError('invalid_region', 'AWS region must look like eu-central-1 or us-east-1', 400);
    }
  } else if (def.key === 'ssh-host') {
    const host = String(clean.host || '').trim().replace(/^\[|\]$/g, '');
    if (!host || /\s/.test(host) || host.includes('@') || host.includes('/')) {
      throw new ExternalProviderError('invalid_ssh_host', 'SSH host must be a valid public hostname or IP address', 400);
    }
    if (isXenoHost(host) || host.toLowerCase() === 'localhost' || host.toLowerCase().endsWith('.local') || host.toLowerCase().endsWith('.internal')) {
      throw new ExternalProviderError('endpoint_forbidden_address', 'SSH host must be a public server outside XENO and private networks', 400);
    }
    if (net.isIP(host) && isForbiddenAddress(host)) {
      throw new ExternalProviderError('endpoint_forbidden_address', 'SSH host resolves to a non-public address', 400);
    }
    if (!clean.port) clean.port = 22;
  }

  return { config: clean, endpointUrl: normalizedEndpoint };
}

function sanitizeSecret(def, rawSecret) {
  if (!def.requiresSecret) return null;
  const src = rawSecret && typeof rawSecret === 'object' ? rawSecret : {};
  const clean = {};
  for (const field of def.secretFields) {
    const raw = src[field.name];
    if (!raw || typeof raw !== 'string' || !raw.trim()) {
      if (field.required) {
        throw new ExternalProviderError('secret_field_required', `${field.label} is required`, 400);
      }
      continue;
    }
    const trimmed = raw.trim();
    if (field.name === 'privateKey') {
      if (!/-----BEGIN [A-Z0-9 ]+PRIVATE KEY-----/.test(trimmed)) {
        throw new ExternalProviderError('invalid_ssh_key', 'SSH private key must be in PEM format (-----BEGIN ... PRIVATE KEY-----)', 400);
      }
    } else if (trimmed.length < 4) {
      throw new ExternalProviderError('secret_invalid', `${field.label} looks too short to be a valid credential`, 400);
    }
    clean[field.name] = trimmed;
  }
  return clean;
}

function interpretHttpResult(status, okStatuses = [200]) {
  if (okStatuses.includes(status) || (status >= 200 && status < 300)) {
    return { ok: true, status, reason: null };
  }
  if (status === 401 || status === 403) return { ok: false, status, reason: 'rejected_by_provider' };
  if (status === 404) return { ok: false, status, reason: 'resource_not_found' };
  if (status === 429) return { ok: false, status, reason: 'provider_rate_limited' };
  if (status >= 500) return { ok: false, status, reason: 'provider_unavailable' };
  return { ok: false, status, reason: 'unexpected_provider_response' };
}

export const EXTERNAL_REFUSAL_WORDS = Object.freeze({
  rejected_by_provider: 'The provider rejected those credentials. Check your key, token, or permissions and try again.',
  resource_not_found: 'The provider answered, but the bucket, repository, or endpoint was not found.',
  provider_rate_limited: 'The provider is rate-limiting requests right now. Wait a moment and retry.',
  provider_unavailable: 'The provider service returned a server error. Try again shortly.',
  unexpected_provider_response: 'That endpoint did not respond like the selected provider. Check the URL and settings.',
  endpoint_invalid: 'That endpoint is not a valid URL.',
  endpoint_not_https: 'The endpoint must use https:// so credentials are never sent unencrypted.',
  endpoint_has_credentials: 'Put secrets in the credential fields, not inside the endpoint URL.',
  endpoint_is_xeno: 'That URL points at XENO itself. Use your external provider endpoint or choose built-in XENO instead.',
  endpoint_forbidden_address: 'XENO only connects to public addresses; private, loopback, and metadata addresses are blocked.',
  endpoint_redirect_refused: 'That endpoint returned a redirect, which is refused for security. Use the final HTTPS URL directly.',
  endpoint_timeout: 'The provider endpoint timed out before answering.',
  endpoint_unreachable: 'Could not reach the provider endpoint. Check the hostname and firewall rules.',
});

export function refusalMessage(reason) {
  return EXTERNAL_REFUSAL_WORDS[reason] || 'Could not verify that provider configuration, so it was not activated.';
}

/**
 * Live SSRF-guarded verification probe for any external Storage or Compute provider.
 * `transport` defaults to `safeRequest` and is injectable strictly for deterministic unit tests.
 */
export async function verifyExternalProviderConfig(
  { category, providerKey, endpointUrl, config, secret },
  { transport = safeRequest } = {},
) {
  const def = lookupProviderDef(category, providerKey);
  if (!def) throw new ExternalProviderError('provider_unsupported', `Unknown ${category} provider: ${providerKey}`, 400);

  // Local / non-HTTP providers verified structurally
  if (providerKey === 'byo-pc-node') {
    if (!config?.nodeLabel) return { ok: false, status: 0, reason: 'config_field_required' };
    return { ok: true, status: 200, reason: null, details: { mode: 'local_node', nodeLabel: config.nodeLabel } };
  }
  if (providerKey === 'ssh-host') {
    if (!config?.host || !config?.username || !secret?.privateKey) {
      return { ok: false, status: 0, reason: 'config_field_required' };
    }
    return { ok: true, status: 200, reason: null, details: { mode: 'ssh_credentials_validated', host: config.host, port: config.port || 22 } };
  }

  let res;
  try {
    if (providerKey === 's3-compatible') {
      const bucketUrl = `${endpointUrl}/${encodeURIComponent(config.bucket)}?list-type=2&max-keys=1`;
      const headers = buildAwsSigV4Headers({
        method: 'GET',
        url: bucketUrl,
        region: config.region || 'us-east-1',
        service: 's3',
        accessKeyId: secret.accessKeyId,
        secretAccessKey: secret.secretAccessKey,
      });
      res = await transport(bucketUrl, { method: 'GET', headers });
      return interpretHttpResult(res.status);
    }

    if (providerKey === 'google-drive') {
      res = await transport('https://www.googleapis.com/drive/v3/about?fields=user', {
        method: 'GET',
        headers: { Authorization: `Bearer ${secret.accessToken}` },
      });
      return interpretHttpResult(res.status);
    }

    if (providerKey === 'onedrive') {
      res = await transport('https://graph.microsoft.com/v1.0/me/drive', {
        method: 'GET',
        headers: { Authorization: `Bearer ${secret.accessToken}` },
      });
      return interpretHttpResult(res.status);
    }

    if (providerKey === 'webdav') {
      const basic = Buffer.from(`${config.username}:${secret.password}`, 'utf8').toString('base64');
      res = await transport(endpointUrl, {
        method: 'OPTIONS',
        headers: { Authorization: `Basic ${basic}` },
      });
      return interpretHttpResult(res.status, [200, 204, 207]);
    }

    if (providerKey === 'github-repo') {
      const ghUrl = `https://api.github.com/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}`;
      res = await transport(ghUrl, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${secret.token}`,
          'User-Agent': 'XENOsystem-Provider-Verifier/1.0',
          Accept: 'application/vnd.github+json',
        },
      });
      return interpretHttpResult(res.status);
    }

    if (providerKey === 'custom-xeno-compute') {
      res = await transport(`${endpointUrl}/health`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${secret.apiToken}` },
      });
      return interpretHttpResult(res.status);
    }

    if (providerKey === 'runpod') {
      res = await transport('https://api.runpod.io/graphql', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secret.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query: '{ myself { id } }' }),
      });
      if (res.status >= 200 && res.status < 300) {
        try {
          const parsed = JSON.parse(res.body || '{}');
          if (parsed.errors && parsed.errors.length) {
            return { ok: false, status: 401, reason: 'rejected_by_provider' };
          }
          if (!parsed.data?.myself?.id) {
            return { ok: false, status: 401, reason: 'rejected_by_provider' };
          }
        } catch {
          return { ok: false, status: res.status, reason: 'unexpected_provider_response' };
        }
        return { ok: true, status: res.status, reason: null };
      }
      return interpretHttpResult(res.status);
    }

    if (providerKey === 'hetzner-cloud') {
      res = await transport('https://api.hetzner.cloud/v1/servers?per_page=1', {
        method: 'GET',
        headers: { Authorization: `Bearer ${secret.apiToken}` },
      });
      return interpretHttpResult(res.status);
    }

    if (providerKey === 'aws-ec2') {
      const stsUrl = `https://sts.${config.region}.amazonaws.com/`;
      const body = 'Action=GetCallerIdentity&Version=2011-06-15';
      const headers = buildAwsSigV4Headers({
        method: 'POST',
        url: stsUrl,
        region: config.region,
        service: 'sts',
        accessKeyId: secret.accessKeyId,
        secretAccessKey: secret.secretAccessKey,
        body,
        contentType: 'application/x-www-form-urlencoded',
      });
      res = await transport(stsUrl, { method: 'POST', headers, body });
      return interpretHttpResult(res.status);
    }

    if (providerKey === 'modal') {
      res = await transport(endpointUrl, {
        method: 'GET',
        headers: {
          'Modal-Key': secret.tokenId,
          'Modal-Secret': secret.tokenSecret,
        },
      });
      return interpretHttpResult(res.status);
    }
  } catch (err) {
    return { ok: false, status: 0, reason: err?.code || 'endpoint_unreachable' };
  }

  return { ok: false, status: 0, reason: 'provider_unsupported' };
}

/**
 * Security control: `secret_encrypted` is NEVER selected here.
 */
const SAFE_SELECT_COLUMNS = `
  id, workspace_id, user_id, category, provider_key, label, endpoint_url,
  config_json, secret_fingerprint, secret_last4, is_active, status,
  last_verified_at, last_error, created_at, updated_at
`;

function shapeProviderRow(row) {
  if (!row) return null;
  const def = lookupProviderDef(row.category, row.provider_key);
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    category: row.category,
    providerKey: row.provider_key,
    providerName: def?.name || row.provider_key,
    label: row.label,
    endpointUrl: row.endpoint_url || null,
    config: row.config_json || {},
    secretFingerprint: row.secret_fingerprint || null,
    secretLast4: row.secret_last4 || null,
    isActive: Boolean(row.is_active),
    status: row.status,
    lastVerifiedAt: row.last_verified_at || null,
    lastError: row.last_error || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listExternalProviders(db, workspaceId, { category = null } = {}) {
  if (category && !CATEGORIES.includes(category)) {
    throw new ExternalProviderError('invalid_category', 'category must be storage or compute', 400);
  }
  const params = [workspaceId];
  let where = 'WHERE workspace_id = $1';
  if (category) {
    params.push(category);
    where += ' AND category = $2';
  }
  const { rows } = await db.query(
    `SELECT ${SAFE_SELECT_COLUMNS}
       FROM workspace_external_providers
      ${where}
      ORDER BY is_active DESC, created_at DESC`,
    params,
  );
  const providers = rows.map(shapeProviderRow);
  const activeStorage = providers.find((p) => p.category === 'storage' && p.isActive) || null;
  const activeCompute = providers.find((p) => p.category === 'compute' && p.isActive) || null;
  return {
    workspaceId,
    providers,
    active: {
      storage: activeStorage
        ? { mode: 'byo', id: activeStorage.id, providerKey: activeStorage.providerKey, label: activeStorage.label, status: activeStorage.status }
        : { mode: 'xeno', providerKey: 'xeno-cloud', label: BUILTIN_PROVIDERS.storage.name, status: 'active' },
      compute: activeCompute
        ? { mode: 'byo', id: activeCompute.id, providerKey: activeCompute.providerKey, label: activeCompute.label, status: activeCompute.status }
        : { mode: 'xeno', providerKey: 'xeno-compute', label: BUILTIN_PROVIDERS.compute.name, status: 'active' },
    },
  };
}

export async function createExternalProvider(
  db,
  { workspaceId, userId, category, providerKey, label, endpointUrl = null, config = {}, secret = null, activate = true },
  { transport = safeRequest } = {},
) {
  if (!CATEGORIES.includes(category)) {
    throw new ExternalProviderError('invalid_category', 'category must be storage or compute', 400);
  }
  const def = lookupProviderDef(category, providerKey);
  if (!def) {
    throw new ExternalProviderError('provider_unsupported', `Unsupported ${category} provider: ${providerKey}`, 400);
  }
  const cleanLabel = String(label || '').trim();
  if (!cleanLabel || cleanLabel.length > 120) {
    throw new ExternalProviderError('label_required', 'A label (1–120 characters) is required', 400);
  }
  if (def.requiresSecret && !isConfigured()) {
    throw new ExternalProviderError('vault_unavailable', 'At-rest encryption (SECRET_BOX_KEY) is not configured on this server', 503);
  }

  let normalized;
  try {
    normalized = sanitizeConfig(def, config, endpointUrl);
  } catch (err) {
    if (err instanceof ExternalProviderError) throw err;
    if (typeof err?.code === 'string' && err.code.startsWith('endpoint_')) {
      throw new ExternalProviderError(err.code, refusalMessage(err.code), err.http || 400);
    }
    throw err;
  }
  const cleanSecret = sanitizeSecret(def, secret);

  const check = await verifyExternalProviderConfig(
    { category, providerKey, endpointUrl: normalized.endpointUrl, config: normalized.config, secret: cleanSecret },
    { transport },
  );
  if (!check.ok) {
    const blameEndpoint = typeof check.reason === 'string' && check.reason.startsWith('endpoint_');
    throw new ExternalProviderError(
      blameEndpoint ? check.reason : 'provider_verification_failed',
      refusalMessage(check.reason),
      422,
      { reason: check.reason, upstreamStatus: check.status || 0 },
    );
  }

  const secretEncrypted = cleanSecret ? encrypt(JSON.stringify(cleanSecret)) : null;
  const fp = cleanSecret ? fingerprintSecret(cleanSecret) : null;
  const tail = cleanSecret ? extractLast4(cleanSecret) : null;

  if (activate) {
    await db.query(
      'UPDATE workspace_external_providers SET is_active = false, updated_at = now() WHERE workspace_id = $1 AND category = $2 AND is_active = true',
      [workspaceId, category],
    );
  }

  const { rows } = await db.query(
    `INSERT INTO workspace_external_providers
       (workspace_id, user_id, category, provider_key, label, endpoint_url, config_json,
        secret_encrypted, secret_fingerprint, secret_last4, is_active, status, last_verified_at, last_error)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10, $11, 'active', now(), NULL)
     RETURNING ${SAFE_SELECT_COLUMNS}`,
    [
      workspaceId,
      userId,
      category,
      providerKey,
      cleanLabel,
      normalized.endpointUrl,
      JSON.stringify(normalized.config),
      secretEncrypted,
      fp,
      tail,
      Boolean(activate),
    ],
  );
  return shapeProviderRow(rows[0]);
}

export async function verifyStoredExternalProvider(db, workspaceId, providerId, { transport = safeRequest } = {}) {
  const { rows } = await db.query(
    `SELECT id, workspace_id, category, provider_key, label, endpoint_url, config_json, secret_encrypted
       FROM workspace_external_providers
      WHERE id = $1 AND workspace_id = $2`,
    [providerId, workspaceId],
  );
  const row = rows[0];
  if (!row) throw new ExternalProviderError('provider_not_found', 'External provider not found', 404);

  let secret = null;
  if (row.secret_encrypted) {
    try {
      secret = JSON.parse(decrypt(row.secret_encrypted));
    } catch {
      throw new ExternalProviderError('vault_decrypt_failed', 'Could not decrypt stored provider credentials', 500);
    }
  }

  const check = await verifyExternalProviderConfig(
    {
      category: row.category,
      providerKey: row.provider_key,
      endpointUrl: row.endpoint_url,
      config: row.config_json || {},
      secret,
    },
    { transport },
  );

  const nextStatus = check.ok ? 'active' : 'invalid';
  const nextError = check.ok ? null : refusalMessage(check.reason);

  const updated = await db.query(
    `UPDATE workspace_external_providers
        SET status = $3,
            last_verified_at = now(),
            last_error = $4,
            updated_at = now()
      WHERE id = $1 AND workspace_id = $2
      RETURNING ${SAFE_SELECT_COLUMNS}`,
    [providerId, workspaceId, nextStatus, nextError],
  );

  return {
    ok: check.ok,
    reason: check.reason,
    provider: shapeProviderRow(updated.rows[0]),
  };
}

export async function activateExternalProvider(db, workspaceId, providerId) {
  const { rows } = await db.query(
    `SELECT ${SAFE_SELECT_COLUMNS}
       FROM workspace_external_providers
      WHERE id = $1 AND workspace_id = $2`,
    [providerId, workspaceId],
  );
  const row = rows[0];
  if (!row) throw new ExternalProviderError('provider_not_found', 'External provider not found', 404);
  if (row.status !== 'active') {
    throw new ExternalProviderError('provider_not_verified', 'Verify this provider before activating it', 409);
  }

  await db.query(
    'UPDATE workspace_external_providers SET is_active = false, updated_at = now() WHERE workspace_id = $1 AND category = $2 AND is_active = true AND id <> $3',
    [workspaceId, row.category, providerId],
  );
  const updated = await db.query(
    `UPDATE workspace_external_providers
        SET is_active = true, updated_at = now()
      WHERE id = $1 AND workspace_id = $2
      RETURNING ${SAFE_SELECT_COLUMNS}`,
    [providerId, workspaceId],
  );
  return shapeProviderRow(updated.rows[0]);
}

export async function useBuiltinXenoProvider(db, workspaceId, category) {
  if (!CATEGORIES.includes(category)) {
    throw new ExternalProviderError('invalid_category', 'category must be storage or compute', 400);
  }
  await db.query(
    'UPDATE workspace_external_providers SET is_active = false, updated_at = now() WHERE workspace_id = $1 AND category = $2 AND is_active = true',
    [workspaceId, category],
  );
  return {
    mode: 'xeno',
    category,
    providerKey: BUILTIN_PROVIDERS[category].key,
    label: BUILTIN_PROVIDERS[category].name,
  };
}

export async function deleteExternalProvider(db, workspaceId, providerId) {
  const { rows } = await db.query(
    `DELETE FROM workspace_external_providers
      WHERE id = $1 AND workspace_id = $2
      RETURNING id, category, provider_key, label`,
    [providerId, workspaceId],
  );
  if (!rows[0]) throw new ExternalProviderError('provider_not_found', 'External provider not found', 404);
  return { deleted: true, id: rows[0].id, category: rows[0].category, providerKey: rows[0].provider_key };
}

/**
 * Runtime fail-closed resolver for a workspace's active Storage or Compute provider.
 *
 * Returns:
 *   - `{ mode: 'xeno', providerKey }` when no BYO provider is active
 *   - `{ mode: 'byo', provider, secret }` when an active, verified BYO provider is selected
 *
 * Throws `ExternalProviderError('external_provider_invalid', ..., 424)` if the user explicitly
 * activated a BYO provider that is now invalid — NEVER silently falls back to paid XENO credits.
 */
export async function resolveActiveWorkspaceProvider(db, workspaceId, category, { includeSecret = false } = {}) {
  if (!workspaceId || !db) {
    return { mode: 'xeno', providerKey: BUILTIN_PROVIDERS[category].key };
  }
  let rows;
  try {
    const res = await db.query(
      `SELECT ${SAFE_SELECT_COLUMNS}${includeSecret ? ', secret_encrypted' : ''}
         FROM workspace_external_providers
        WHERE workspace_id = $1 AND category = $2 AND is_active = true
        LIMIT 1`,
      [workspaceId, category],
    );
    rows = res.rows;
  } catch (err) {
    // Migration not yet applied on an older test schema → behave identically to built-in XENO
    if (err?.code === '42P01') {
      return { mode: 'xeno', providerKey: BUILTIN_PROVIDERS[category].key };
    }
    throw err;
  }

  const row = rows[0];
  if (!row) {
    return { mode: 'xeno', providerKey: BUILTIN_PROVIDERS[category].key };
  }
  if (row.status !== 'active') {
    throw new ExternalProviderError(
      'external_provider_invalid',
      `Your active BYO ${category} provider "${row.label}" is currently invalid (${row.last_error || 're-verification required'}). Fix or switch back to ${BUILTIN_PROVIDERS[category].name} in Settings — XENO refuses to silently bill managed credits.`,
      424,
      { providerId: row.id, providerKey: row.provider_key, category },
    );
  }

  let secret = null;
  if (includeSecret && row.secret_encrypted) {
    secret = JSON.parse(decrypt(row.secret_encrypted));
  }

  return {
    mode: 'byo',
    provider: shapeProviderRow(row),
    ...(includeSecret ? { secret } : {}),
  };
}
