/**
 * XENO MCP rows for XENO Depot (phase4-shared-mcp; xeno-depot/crates/depot-api/src/mcp.rs).
 *
 * Exposes all 20 Depot MCP tools through the platform's single hosted MCP endpoint (`/api/mcp`).
 * Each tool call mints a short-lived (120 s) least-privilege `xeno-depot` JWT for the acting caller
 * via `depotAuthority.mcpDepotToken` (enforcing `product_access_policy = 'depot'` and agent owner-capping),
 * then forwards JSON-RPC `tools/call` to `POST ${depotOrigin(env)}/mcp` with `MCP-Protocol-Version: 2025-06-18`.
 *
 * Unprefixed tool names here are prefixed with `depot_` by `xenoMcp.js`, so every wire name matches Depot's
 * own MCP server 1:1 (`depot_repo_list` … `depot_review_merge`), alongside canonical `depot__*` capability names.
 */
import { DepotAuthorityError, depotOrigin, mcpDepotToken } from './depotAuthority.js';
import { issuer } from '../config/hosts.js';

const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const RW = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };
const REPO_PROP = { type: 'string', description: 'Repository id (32 lowercase hex).' };
const REV_PROP = { type: 'string', description: 'Revision hash (64 lowercase hex).' };

export class DepotMcpError extends Error {
  constructor(message, code = 'depot_error') {
    super(message);
    this.name = 'DepotMcpError';
    this.code = code;
  }
}

export const TOOLS = Object.freeze([
  // 13 read-only tools
  {
    name: 'repo_list',
    title: 'List Depot repositories',
    annotations: RO,
    description: 'List repositories in a workspace the caller can read.',
    inputSchema: {
      type: 'object',
      properties: {
        workspace_id: { type: 'string', description: 'Workspace UUID.' },
        cursor: { type: 'string' },
        limit: { type: 'integer', minimum: 1, maximum: 500 },
      },
      required: ['workspace_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'repo_view',
    title: 'View a Depot repository',
    annotations: RO,
    description: 'View one repository’s metadata and caller permissions.',
    inputSchema: {
      type: 'object',
      properties: { repo: REPO_PROP },
      required: ['repo'],
      additionalProperties: false,
    },
  },
  {
    name: 'branches',
    title: 'List Depot branches',
    annotations: RO,
    description: 'List branches and tips for a repository.',
    inputSchema: {
      type: 'object',
      properties: { repo: REPO_PROP },
      required: ['repo'],
      additionalProperties: false,
    },
  },
  {
    name: 'rev_list',
    title: 'List Depot revisions',
    annotations: RO,
    description: 'List revisions (newest first), optionally filtered by branch or path.',
    inputSchema: {
      type: 'object',
      properties: {
        repo: REPO_PROP,
        branch: { type: 'string' },
        path: { type: 'string' },
        cursor: { type: 'string' },
        limit: { type: 'integer', minimum: 1, maximum: 100 },
      },
      required: ['repo'],
      additionalProperties: false,
    },
  },
  {
    name: 'rev_view',
    title: 'View a Depot revision',
    annotations: RO,
    description: 'View one revision’s tree_sha256, size, parents, author, committed_at, and metadata.',
    inputSchema: {
      type: 'object',
      properties: { repo: REPO_PROP, rev: REV_PROP },
      required: ['repo', 'rev'],
      additionalProperties: false,
    },
  },
  {
    name: 'tree',
    title: 'List a Depot directory tree',
    annotations: RO,
    description: 'List directory entries at a revision (with lock holder annotations).',
    inputSchema: {
      type: 'object',
      properties: {
        repo: REPO_PROP,
        rev: REV_PROP,
        path: { type: 'string', description: 'Directory path (empty for root).' },
      },
      required: ['repo', 'rev'],
      additionalProperties: false,
    },
  },
  {
    name: 'read_file',
    title: 'Read a Depot file',
    annotations: RO,
    description: 'Read one UTF-8 file at a revision (pre-checked <= 1 MiB; larger or binary files are refused without reading payload).',
    inputSchema: {
      type: 'object',
      properties: {
        repo: REPO_PROP,
        rev: REV_PROP,
        path: { type: 'string', description: 'Relative file path.' },
      },
      required: ['repo', 'rev', 'path'],
      additionalProperties: false,
    },
  },
  {
    name: 'diff',
    title: 'Diff Depot revisions',
    annotations: RO,
    description: 'Diff two revisions (format=paths or format=patch for UTF-8 text <= 2 MiB).',
    inputSchema: {
      type: 'object',
      properties: {
        repo: REPO_PROP,
        to: REV_PROP,
        from: { type: 'string' },
        format: { type: 'string', enum: ['paths', 'patch'] },
        path: { type: 'string' },
      },
      required: ['repo', 'to'],
      additionalProperties: false,
    },
  },
  {
    name: 'locks_list',
    title: 'List Depot file locks',
    annotations: RO,
    description: 'List active file locks on a repository.',
    inputSchema: {
      type: 'object',
      properties: {
        repo: REPO_PROP,
        path: { type: 'string' },
        owner: { type: 'string' },
        branch: { type: 'string' },
      },
      required: ['repo'],
      additionalProperties: false,
    },
  },
  {
    name: 'checks_list',
    title: 'List Gate CI checks for a revision',
    annotations: RO,
    description: 'Read XENO Gate CI check runs for a revision.',
    inputSchema: {
      type: 'object',
      properties: { repo: REPO_PROP, rev: REV_PROP },
      required: ['repo', 'rev'],
      additionalProperties: false,
    },
  },
  {
    name: 'review_list',
    title: 'List Depot reviews',
    annotations: RO,
    description: 'List reviews (pull requests) for a repository.',
    inputSchema: {
      type: 'object',
      properties: {
        repo: REPO_PROP,
        state: { type: 'string', enum: ['open', 'merged', 'closed', 'all'] },
        cursor: { type: 'string' },
        limit: { type: 'integer', minimum: 1, maximum: 100 },
      },
      required: ['repo'],
      additionalProperties: false,
    },
  },
  {
    name: 'review_view',
    title: 'View a Depot review',
    annotations: RO,
    description: 'View one review by review_id (rvw_*) or positive integer number.',
    inputSchema: {
      type: 'object',
      properties: {
        repo: REPO_PROP,
        review_id: { type: 'string', description: 'rvw_<32hex> or positive integer number.' },
      },
      required: ['repo', 'review_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'api',
    title: 'Read a Depot API path',
    annotations: RO,
    description: 'GET any read path under /api/v1 and return its JSON.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Path under /api/v1, e.g. repos/<id>/branches.' },
      },
      required: ['path'],
      additionalProperties: false,
    },
  },
  // 7 mutating tools
  {
    name: 'repo_create',
    title: 'Create a Depot repository',
    annotations: RW,
    description: 'Create a new repository in a workspace (requires depot:admin).',
    inputSchema: {
      type: 'object',
      properties: {
        workspace_id: { type: 'string' },
        name: { type: 'string' },
        description: { type: 'string' },
      },
      required: ['workspace_id', 'name'],
      additionalProperties: false,
    },
  },
  {
    name: 'lock_acquire',
    title: 'Acquire Depot file locks',
    annotations: RW,
    description: 'Acquire exclusive file locks on paths in a repository (all-or-nothing).',
    inputSchema: {
      type: 'object',
      properties: {
        repo: REPO_PROP,
        paths: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 500 },
        branch: { type: 'string' },
      },
      required: ['repo', 'paths'],
      additionalProperties: false,
    },
  },
  {
    name: 'lock_release',
    title: 'Release Depot file locks',
    annotations: RW,
    description: 'Release file locks on paths (force=true requires admin).',
    inputSchema: {
      type: 'object',
      properties: {
        repo: REPO_PROP,
        paths: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 500 },
        branch: { type: 'string' },
        force: { type: 'boolean' },
      },
      required: ['repo', 'paths'],
      additionalProperties: false,
    },
  },
  {
    name: 'review_create',
    title: 'Create a Depot review',
    annotations: RW,
    description: 'Open a new review from source_branch into target_branch.',
    inputSchema: {
      type: 'object',
      properties: {
        repo: REPO_PROP,
        source_branch: { type: 'string' },
        target_branch: { type: 'string' },
        title: { type: 'string' },
        body: { type: 'string' },
      },
      required: ['repo', 'source_branch', 'target_branch', 'title'],
      additionalProperties: false,
    },
  },
  {
    name: 'review_comment',
    title: 'Comment on a Depot review',
    annotations: RW,
    description: 'Add a comment to a review.',
    inputSchema: {
      type: 'object',
      properties: {
        repo: REPO_PROP,
        review_id: { type: 'string' },
        body: { type: 'string' },
        path: { type: 'string' },
        rev: { type: 'string' },
      },
      required: ['repo', 'review_id', 'body'],
      additionalProperties: false,
    },
  },
  {
    name: 'review_approve',
    title: 'Approve a Depot review',
    annotations: RW,
    description: 'Approve a review (self-approval is refused with 403).',
    inputSchema: {
      type: 'object',
      properties: {
        repo: REPO_PROP,
        review_id: { type: 'string' },
      },
      required: ['repo', 'review_id'],
      additionalProperties: false,
    },
  },
  {
    name: 'review_merge',
    title: 'Merge a Depot review',
    annotations: RW,
    description: 'Fast-forward merge a review (enforces passing Gate CI checks, ancestry, and locks).',
    inputSchema: {
      type: 'object',
      properties: {
        repo: REPO_PROP,
        review_id: { type: 'string' },
      },
      required: ['repo', 'review_id'],
      additionalProperties: false,
    },
  },
]);

const TOOL_NAMES = new Set(TOOLS.map((t) => t.name));

function scopesForTool(name, args = {}) {
  if (name === 'repo_create') return ['depot:read', 'depot:write', 'depot:admin'];
  if (name === 'lock_release') return args && args.force ? ['depot:read', 'depot:write', 'depot:admin'] : ['depot:read', 'depot:write'];
  if (['lock_acquire', 'review_create', 'review_comment', 'review_approve', 'review_merge'].includes(name)) {
    return ['depot:read', 'depot:write'];
  }
  return ['depot:read'];
}

let customTransport = null;
/** Override the HTTP transport in tests (receives `{ url, headers, body }` -> `{ status, json }`). */
export function setDepotMcpTransport(fn) {
  customTransport = typeof fn === 'function' ? fn : null;
}

async function defaultTransport({ url, headers, body }) {
  const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
  let json = null;
  try { json = await res.json(); } catch { json = null; }
  return { status: res.status, json };
}

function tryParseStructured(result) {
  if (result && result.structuredContent && typeof result.structuredContent === 'object') {
    return result.structuredContent;
  }
  const firstText = Array.isArray(result?.content) ? result.content.find((c) => c && c.type === 'text' && typeof c.text === 'string')?.text : null;
  if (!firstText) return null;
  try {
    const parsed = JSON.parse(firstText);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export async function callTool(db, actor, name, args = {}, { env = process.env } = {}) {
  if (!TOOL_NAMES.has(name)) throw new DepotMcpError(`Unknown Depot tool ${name}`, 'unknown_tool');
  let minted;
  try {
    minted = await mcpDepotToken(db, actor, { scopes: scopesForTool(name, args), iss: issuer(), env });
  } catch (e) {
    if (e instanceof DepotAuthorityError) throw new DepotMcpError(e.message, e.code);
    throw e;
  }

  const origin = depotOrigin(env);
  const url = `${origin}/mcp`;
  const headers = {
    Authorization: `Bearer ${minted.access_token}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'MCP-Protocol-Version': '2025-06-18',
    Origin: issuer(),
  };
  const body = {
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: { name: `depot_${name}`, arguments: args && typeof args === 'object' ? args : {} },
  };

  let resp;
  try {
    resp = await (customTransport || defaultTransport)({ url, headers, body });
  } catch (e) {
    throw new DepotMcpError(`XENO Depot MCP unreachable: ${e?.message || 'network error'}`, 'depot_unavailable');
  }

  if (resp.status === 401) throw new DepotMcpError('XENO Depot refused authentication', 'unauthorized');
  if (resp.status === 403) throw new DepotMcpError(resp.json?.error?.message || resp.json?.message || 'XENO Depot refused this request', 'forbidden');
  if (resp.status === 404) throw new DepotMcpError(resp.json?.error?.message || resp.json?.message || 'Not found', 'not_found');
  if (resp.status >= 400) {
    const msg = resp.json?.error?.message || resp.json?.message || `XENO Depot returned HTTP ${resp.status}`;
    throw new DepotMcpError(msg, resp.status === 429 ? 'rate_limited' : 'depot_error');
  }

  const rpc = resp.json;
  if (!rpc || typeof rpc !== 'object') throw new DepotMcpError('XENO Depot returned an invalid MCP response', 'depot_error');
  if (rpc.error) {
    const code = rpc.error.code === -32602 ? 'invalid_arguments' : 'depot_error';
    throw new DepotMcpError(String(rpc.error.message || 'XENO Depot MCP error'), code);
  }
  const result = rpc.result && typeof rpc.result === 'object' ? rpc.result : {};
  const structured = tryParseStructured(result);
  const content = Array.isArray(result.content)
    ? result.content
    : [{ type: 'text', text: JSON.stringify(structured ?? result, null, 2) }];

  if (result.isError) {
    const text = content[0]?.text || 'Depot refused the call';
    const errCode = (structured && typeof structured.error === 'string') ? structured.error : 'depot_error';
    return {
      isError: true,
      content,
      structuredContent: structured || { error: text, code: errCode },
    };
  }
  return structured ? { content, structuredContent: structured } : { content };
}
