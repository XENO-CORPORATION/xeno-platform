/**
 * Vendored browser-safe @xenosystem/depot-sdk/api (xeno-depot@c52c6be).
 * Source: xeno-depot/packages/depot-sdk/dist/api/{validate.js,client.js} (zero node:* imports).
 * Exposes window.XenoDepotSdk for prototypes/xeno-workspace/platform-depot.js.
 */
(() => {
class DepotSchemaError extends Error {
    schema;
    field;
    constructor(schema, field, detail) {
        super(`Depot schema mismatch in ${schema}.${field}: ${detail}`);
        this.name = 'DepotSchemaError';
        this.schema = schema;
        this.field = field;
    }
}
function asObj(v, schema) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) {
        throw new DepotSchemaError(schema, '$', 'expected JSON object');
    }
    return v;
}
function reqStr(o, schema, field) {
    const v = o[field];
    if (typeof v !== 'string' || v.length === 0) {
        throw new DepotSchemaError(schema, field, `expected non-empty string, got ${typeof v}`);
    }
    return v;
}
function reqStrAllowEmpty(o, schema, field) {
    const v = o[field];
    if (typeof v !== 'string') {
        throw new DepotSchemaError(schema, field, `expected string, got ${typeof v}`);
    }
    return v;
}
function reqInt(o, schema, field) {
    const v = o[field];
    if (typeof v !== 'number' || !Number.isInteger(v)) {
        throw new DepotSchemaError(schema, field, `expected integer, got ${typeof v}`);
    }
    return v;
}
function assertErrorBody(v) {
    const o = asObj(v, 'Error');
    reqStr(o, 'Error', 'error');
    reqStrAllowEmpty(o, 'Error', 'message');
    return o;
}
function assertActor(v, schema = 'Actor') {
    const o = asObj(v, schema);
    const kind = reqStr(o, schema, 'kind');
    if (kind !== 'human' && kind !== 'agent' && kind !== 'service') {
        throw new DepotSchemaError(schema, 'kind', `unexpected actor kind "${kind}"`);
    }
    reqStr(o, schema, 'id');
    return o;
}
function assertRepo(v) {
    const o = asObj(v, 'Repo');
    reqStr(o, 'Repo', 'repo_id');
    reqStr(o, 'Repo', 'workspace_id');
    reqStr(o, 'Repo', 'name');
    reqStr(o, 'Repo', 'default_branch');
    reqStr(o, 'Repo', 'created_at');
    return o;
}
function assertBranch(v) {
    const o = asObj(v, 'Branch');
    reqStr(o, 'Branch', 'branch_id');
    reqStr(o, 'Branch', 'name');
    reqStrAllowEmpty(o, 'Branch', 'tip');
    return o;
}
function assertRevision(v) {
    const o = asObj(v, 'Revision');
    reqStr(o, 'Revision', 'rev');
    reqStr(o, 'Revision', 'repo_id');
    return o;
}
function assertTreeEntry(v) {
    const o = asObj(v, 'TreeEntry');
    reqStr(o, 'TreeEntry', 'name');
    reqStr(o, 'TreeEntry', 'path');
    const kind = reqStr(o, 'TreeEntry', 'kind');
    if (kind !== 'file' && kind !== 'directory' && kind !== 'symlink') {
        throw new DepotSchemaError('TreeEntry', 'kind', `unexpected kind "${kind}"`);
    }
    return o;
}
function assertChange(v) {
    const o = asObj(v, 'Change');
    reqStr(o, 'Change', 'path');
    const action = reqStr(o, 'Change', 'action');
    if (action !== 'added' && action !== 'modified' && action !== 'deleted' && action !== 'moved') {
        throw new DepotSchemaError('Change', 'action', `unexpected action "${action}"`);
    }
    return o;
}
function assertReview(v) {
    const o = asObj(v, 'Review');
    reqStr(o, 'Review', 'review_id');
    reqStr(o, 'Review', 'repo_id');
    const num = reqInt(o, 'Review', 'number');
    if (num < 1)
        throw new DepotSchemaError('Review', 'number', 'expected >= 1');
    const state = reqStr(o, 'Review', 'state');
    if (state !== 'open' && state !== 'merged' && state !== 'closed') {
        throw new DepotSchemaError('Review', 'state', `unexpected state "${state}"`);
    }
    reqStr(o, 'Review', 'source_branch');
    reqStr(o, 'Review', 'target_branch');
    reqStr(o, 'Review', 'head_rev');
    return o;
}
function assertReviewComment(v) {
    const o = asObj(v, 'ReviewComment');
    reqStr(o, 'ReviewComment', 'comment_id');
    reqStr(o, 'ReviewComment', 'review_id');
    reqStr(o, 'ReviewComment', 'repo_id');
    assertActor(o['author'], 'ReviewComment.author');
    reqStrAllowEmpty(o, 'ReviewComment', 'body');
    reqStr(o, 'ReviewComment', 'created_at');
    return o;
}
function assertCheckRun(v) {
    const o = asObj(v, 'CheckRun');
    reqStr(o, 'CheckRun', 'run_id');
    reqStr(o, 'CheckRun', 'repo_id');
    reqStr(o, 'CheckRun', 'rev');
    reqStr(o, 'CheckRun', 'status');
    return o;
}
function assertLock(v) {
    const o = asObj(v, 'Lock');
    reqStr(o, 'Lock', 'path');
    reqStr(o, 'Lock', 'branch');
    const owner = o['owner'];
    if (typeof owner === 'string') {
        if (!owner)
            throw new DepotSchemaError('Lock', 'owner', 'expected non-empty owner string');
    }
    else {
        assertActor(owner, 'Lock.owner');
    }
    const lockedAt = o['locked_at'];
    if (typeof lockedAt !== 'number' && typeof lockedAt !== 'string') {
        throw new DepotSchemaError('Lock', 'locked_at', `expected number or string, got ${typeof lockedAt}`);
    }
    return o;
}
function assertEvent(v) {
    const o = asObj(v, 'Event');
    if (o['v'] !== 1)
        throw new DepotSchemaError('Event', 'v', `expected 1, got ${String(o['v'])}`);
    reqStr(o, 'Event', 'id');
    reqStr(o, 'Event', 'type');
    reqStr(o, 'Event', 'at');
    reqStr(o, 'Event', 'workspace_id');
    reqStr(o, 'Event', 'repo_id');
    assertActor(o['actor'], 'Event.actor');
    asObj(o['data'], 'Event.data');
    return o;
}
const DEFAULT_DEPOT_HOST = 'https://depot.xenosystem.ai';
const DEFAULT_TOKEN_ENDPOINT = 'https://xenostudio.ai/api/oauth2/token';
const DEFAULT_REFRESH_SKEW_SECONDS = 60;
async function exchangeCredentialToken(credential, opts = {}) {
    const fetchImpl = opts.fetch ?? globalThis.fetch.bind(globalThis);
    const body = new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:token-exchange',
        subject_token: credential,
        subject_token_type: 'urn:lore:params:oauth:token-type:api-key',
        client_id: opts.clientId ?? 'xeno-depot-cli',
    });
    const headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
    if (opts.userAgent && typeof window === 'undefined')
        headers['User-Agent'] = opts.userAgent;
    const res = await fetchImpl(opts.tokenEndpoint ?? DEFAULT_TOKEN_ENDPOINT, { method: 'POST', headers, body: body.toString() });
    if (!res.ok)
        throw new DepotApiError(res.status, { error: 'token_exchange_failed', message: await res.text() });
    return (await res.json());
}
async function exchangeRepoToken(sessionToken, repoId, opts = {}) {
    const fetchImpl = opts.fetch ?? globalThis.fetch.bind(globalThis);
    const host = (opts.host ?? DEFAULT_DEPOT_HOST).replace(/\/+$/, '');
    const body = new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:token-exchange',
        subject_token: sessionToken,
        subject_token_type: 'urn:ietf:params:oauth:token-type:access_token',
        resource: `${host}/repos/${repoId}`,
        client_id: opts.clientId ?? 'xeno-depot-cli',
    });
    const headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
    if (opts.userAgent && typeof window === 'undefined')
        headers['User-Agent'] = opts.userAgent;
    const res = await fetchImpl(opts.tokenEndpoint ?? DEFAULT_TOKEN_ENDPOINT, { method: 'POST', headers, body: body.toString() });
    if (!res.ok)
        throw new DepotApiError(res.status, { error: 'token_exchange_failed', message: await res.text() });
    return (await res.json());
}
class DepotApiError extends Error {
    status;
    code;
    details;
    constructor(status, body) {
        super(body.message || `${body.error} (${status})`);
        this.name = 'DepotApiError';
        this.status = status;
        this.code = body.error || `http_${status}`;
        this.details = body.details;
    }
}
/** Decode JWT `exp` (seconds since Unix epoch) without verifying signature (server verifies). */
function decodeJwtExpirySeconds(token) {
    const parts = token.split('.');
    if (parts.length < 2 || !parts[1])
        return null;
    try {
        const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
        const json = typeof atob === 'function'
            ? atob(padded)
            : Buffer.from(padded, 'base64').toString('utf8');
        const payload = JSON.parse(json);
        return typeof payload.exp === 'number' && Number.isFinite(payload.exp) ? payload.exp : null;
    }
    catch {
        return null;
    }
}
/**
 * In-memory token cache with automatic proactive refresh 60 s before JWT expiry
 * and single-flight deduplication across concurrent requests.
 */
class CachingTokenProvider {
    fetchToken;
    skewSec;
    nowMs;
    cache = new Map();
    inflight = new Map();
    constructor(opts) {
        this.fetchToken = opts.fetchToken;
        this.skewSec = opts.refreshSkewSeconds ?? DEFAULT_REFRESH_SKEW_SECONDS;
        this.nowMs = opts.nowMs ?? (() => Date.now());
    }
    invalidate(repoId) {
        if (repoId === undefined) {
            this.cache.clear();
        }
        else {
            this.cache.delete(repoId);
        }
    }
    async getToken(ctx = {}) {
        const key = ctx.repoId ?? '__session__';
        const nowSec = Math.floor(this.nowMs() / 1000);
        const hit = this.cache.get(key);
        if (hit && (hit.expSec === null || hit.expSec - this.skewSec > nowSec)) {
            return hit.token;
        }
        const existing = this.inflight.get(key);
        if (existing)
            return existing;
        const task = (async () => {
            const res = await this.fetchToken(ctx);
            const token = typeof res === 'string' ? res : res.token;
            const expSec = typeof res === 'string'
                ? decodeJwtExpirySeconds(token)
                : (res.expiresAtSeconds ?? decodeJwtExpirySeconds(token));
            this.cache.set(key, { token, expSec });
            return token;
        })();
        this.inflight.set(key, task);
        try {
            return await task;
        }
        finally {
            this.inflight.delete(key);
        }
    }
}
/** Exact mapping of every OpenAPI operationId in docs/api/openapi.yaml to DepotApiClient methods. */
const OPENAPI_OPERATIONS = Object.freeze({
    repoCreateDirect: 'repoCreateDirect',
    repoList: 'repoList',
    repoCreate: 'repoCreate',
    repoView: 'repoView',
    repoUpdate: 'repoUpdate',
    repoDelete: 'repoDelete',
    branchList: 'branchList',
    revList: 'revList',
    revView: 'revView',
    treeList: 'treeList',
    blobGet: 'blobGet',
    revArchive: 'revArchive',
    revChecks: 'revChecks',
    runEvents: 'runEvents',
    diffRevs: 'diffRevs',
    reviewList: 'reviewList',
    reviewCreate: 'reviewCreate',
    reviewView: 'reviewView',
    reviewUpdate: 'reviewUpdate',
    reviewDiff: 'reviewDiff',
    reviewComments: 'reviewComments',
    reviewComment: 'reviewComment',
    reviewApprove: 'reviewApprove',
    reviewMerge: 'reviewMerge',
    reviewClose: 'reviewClose',
    lockList: 'lockList',
    lockAcquire: 'lockAcquire',
    lockRelease: 'lockRelease',
    eventFeed: 'eventFeed',
    hookList: 'hookList',
    hookCreate: 'hookCreate',
    hookDelete: 'hookDelete',
});
function buildQuery(params) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && v !== '') {
            qs.set(k, String(v));
        }
    }
    const s = qs.toString();
    return s ? `?${s}` : '';
}
class DepotApiClient {
    host;
    apiBase;
    tokenSource;
    fetchImpl;
    userAgent;
    constructor(opts) {
        this.host = (opts.host ?? DEFAULT_DEPOT_HOST).replace(/\/+$/, '');
        this.apiBase = `${this.host}/api/v1`;
        this.tokenSource = opts.token;
        this.fetchImpl = opts.fetch ?? globalThis.fetch.bind(globalThis);
        this.userAgent = opts.userAgent;
    }
    async resolveToken(repoId) {
        if (typeof this.tokenSource === 'string')
            return this.tokenSource;
        if (typeof this.tokenSource === 'function')
            return this.tokenSource({ repoId });
        return this.tokenSource.getToken({ repoId });
    }
    async request(method, path, opts = {}) {
        const token = await this.resolveToken(opts.repoId);
        const headers = {
            Authorization: `Bearer ${token}`,
            ...(opts.headers ?? {}),
        };
        if (this.userAgent && typeof window === 'undefined') {
            headers['User-Agent'] = this.userAgent;
        }
        let body;
        if (opts.body !== undefined) {
            headers['Content-Type'] = 'application/json';
            body = JSON.stringify(opts.body);
        }
        const url = opts.absoluteUrl ?? `${this.apiBase}${path.startsWith('/') ? path : `/${path}`}`;
        const res = await this.fetchImpl(url, { method, headers, body, signal: opts.signal });
        if (!res.ok) {
            let errBody = { error: `http_${res.status}`, message: res.statusText || `HTTP ${res.status}` };
            try {
                const parsed = (await res.json());
                if (parsed && typeof parsed === 'object') {
                    errBody = {
                        error: typeof parsed.error === 'string' ? parsed.error : errBody.error,
                        message: typeof parsed.message === 'string' ? parsed.message : errBody.message,
                        details: parsed.details && typeof parsed.details === 'object' ? parsed.details : undefined,
                    };
                }
            }
            catch {
                // Keep HTTP fallback body.
            }
            throw new DepotApiError(res.status, errBody);
        }
        return res;
    }
    async requestJson(method, path, opts = {}) {
        const res = await this.request(method, path, {
            ...opts,
            headers: { Accept: 'application/json' },
        });
        return (await res.json());
    }
    // ── Repositories ────────────────────────────────────────────────────────────
    async repoCreateDirect(input, signal) {
        const data = await this.requestJson('POST', '/repos', { body: input, signal });
        return assertRepo(data);
    }
    async repoList(workspaceId, params = {}, signal) {
        const q = buildQuery(params);
        const data = await this.requestJson('GET', `/w/${encodeURIComponent(workspaceId)}/repos${q}`, { signal });
        return { ...data, repos: (data.repos ?? []).map(assertRepo) };
    }
    async repoCreate(workspaceId, input, signal) {
        const data = await this.requestJson('POST', `/w/${encodeURIComponent(workspaceId)}/repos`, { body: input, signal });
        return assertRepo(data);
    }
    async repoView(repoId, signal) {
        const data = await this.requestJson('GET', `/repos/${encodeURIComponent(repoId)}`, { repoId, signal });
        return assertRepo(data);
    }
    async repoUpdate(repoId, patch, signal) {
        const data = await this.requestJson('PATCH', `/repos/${encodeURIComponent(repoId)}`, { repoId, body: patch, signal });
        return assertRepo(data);
    }
    async repoDelete(repoId, signal) {
        await this.request('DELETE', `/repos/${encodeURIComponent(repoId)}`, { repoId, signal });
    }
    // ── Branches, Revisions, Trees, Blobs, Archives, Diffs ──────────────────────
    async branchList(repoId, signal) {
        const data = await this.requestJson('GET', `/repos/${encodeURIComponent(repoId)}/branches`, { repoId, signal });
        return { ...data, branches: (data.branches ?? []).map(assertBranch) };
    }
    async revList(repoId, params = {}, signal) {
        const q = buildQuery(params);
        const data = await this.requestJson('GET', `/repos/${encodeURIComponent(repoId)}/revs${q}`, { repoId, signal });
        return { ...data, revs: (data.revs ?? []).map(assertRevision) };
    }
    async revView(repoId, rev, signal) {
        const data = await this.requestJson('GET', `/repos/${encodeURIComponent(repoId)}/revs/${encodeURIComponent(rev)}`, { repoId, signal });
        return assertRevision(data);
    }
    async treeList(repoId, rev, params = {}, signal) {
        const q = buildQuery(params);
        const data = await this.requestJson('GET', `/repos/${encodeURIComponent(repoId)}/revs/${encodeURIComponent(rev)}/tree${q}`, { repoId, signal });
        return { ...data, entries: (data.entries ?? []).map(assertTreeEntry) };
    }
    async blobGet(repoId, rev, path, opts = {}) {
        const q = buildQuery({ path });
        const headers = {};
        if (opts.range)
            headers['Range'] = opts.range;
        const res = await this.request('GET', `/repos/${encodeURIComponent(repoId)}/revs/${encodeURIComponent(rev)}/blob${q}`, { repoId, headers, signal: opts.signal });
        const buf = new Uint8Array(await res.arrayBuffer());
        return {
            status: res.status,
            bytes: buf,
            contentType: res.headers.get('content-type'),
            contentRange: res.headers.get('content-range'),
        };
    }
    async blobText(repoId, rev, path, signal) {
        const blob = await this.blobGet(repoId, rev, path, { signal });
        return new TextDecoder('utf-8', { fatal: false }).decode(blob.bytes);
    }
    async revArchive(repoId, rev, params = {}, signal) {
        const q = buildQuery(params);
        const res = await this.request('GET', `/repos/${encodeURIComponent(repoId)}/revs/${encodeURIComponent(rev)}/archive${q}`, { repoId, signal });
        return {
            bytes: new Uint8Array(await res.arrayBuffer()),
            rev: res.headers.get('x-depot-rev'),
            treeSha256: res.headers.get('x-depot-tree-sha256'),
        };
    }
    async revChecks(repoId, rev, signal) {
        const data = await this.requestJson('GET', `/repos/${encodeURIComponent(repoId)}/revs/${encodeURIComponent(rev)}/checks`, { repoId, signal });
        return { ...data, runs: (data.runs ?? []).map(assertCheckRun) };
    }
    async *runEvents(repoId, runId, opts = {}) {
        const headers = { Accept: 'text/event-stream' };
        if (opts.lastEventId)
            headers['Last-Event-ID'] = opts.lastEventId;
        const res = await this.request('GET', `/repos/${encodeURIComponent(repoId)}/runs/${encodeURIComponent(runId)}/events`, { repoId, headers, signal: opts.signal });
        if (!res.body)
            return;
        const reader = res.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';
        let curId;
        let curEvent;
        let curData = [];
        const flush = () => {
            if (curData.length === 0 && !curEvent && !curId)
                return null;
            const frame = {
                ...(curId !== undefined ? { id: curId } : {}),
                ...(curEvent !== undefined ? { event: curEvent } : {}),
                data: curData.join('\n'),
            };
            curId = undefined;
            curEvent = undefined;
            curData = [];
            return frame;
        };
        try {
            while (true) {
                const { done, value } = await reader.read();
                if (done)
                    break;
                buffer += decoder.decode(value, { stream: true });
                let idx;
                while ((idx = buffer.indexOf('\n')) >= 0) {
                    const rawLine = buffer.slice(0, idx).replace(/\r$/, '');
                    buffer = buffer.slice(idx + 1);
                    if (rawLine === '') {
                        const frame = flush();
                        if (frame)
                            yield frame;
                        continue;
                    }
                    if (rawLine.startsWith(':'))
                        continue;
                    const colon = rawLine.indexOf(':');
                    const field = colon >= 0 ? rawLine.slice(0, colon) : rawLine;
                    let val = colon >= 0 ? rawLine.slice(colon + 1) : '';
                    if (val.startsWith(' '))
                        val = val.slice(1);
                    if (field === 'id')
                        curId = val;
                    else if (field === 'event')
                        curEvent = val;
                    else if (field === 'data')
                        curData.push(val);
                }
            }
            const tail = flush();
            if (tail)
                yield tail;
        }
        finally {
            reader.releaseLock();
        }
    }
    async diffRevs(repoId, params, signal) {
        const q = buildQuery(params);
        const data = await this.requestJson('GET', `/repos/${encodeURIComponent(repoId)}/diff${q}`, { repoId, signal });
        return { ...data, changes: (data.changes ?? []).map(assertChange) };
    }
    // ── Reviews ─────────────────────────────────────────────────────────────────
    async reviewList(repoId, params = {}, signal) {
        const q = buildQuery(params);
        const data = await this.requestJson('GET', `/repos/${encodeURIComponent(repoId)}/reviews${q}`, { repoId, signal });
        return { ...data, reviews: (data.reviews ?? []).map(assertReview) };
    }
    async reviewCreate(repoId, input, signal) {
        const data = await this.requestJson('POST', `/repos/${encodeURIComponent(repoId)}/reviews`, { repoId, body: input, signal });
        return assertReview(data);
    }
    async reviewView(repoId, reviewIdOrNumber, signal) {
        const data = await this.requestJson('GET', `/repos/${encodeURIComponent(repoId)}/reviews/${encodeURIComponent(String(reviewIdOrNumber))}`, { repoId, signal });
        return assertReview(data);
    }
    async reviewUpdate(repoId, reviewIdOrNumber, patch, signal) {
        const data = await this.requestJson('PATCH', `/repos/${encodeURIComponent(repoId)}/reviews/${encodeURIComponent(String(reviewIdOrNumber))}`, { repoId, body: patch, signal });
        return assertReview(data);
    }
    async reviewDiff(repoId, reviewIdOrNumber, params = {}, signal) {
        const q = buildQuery(params);
        const data = await this.requestJson('GET', `/repos/${encodeURIComponent(repoId)}/reviews/${encodeURIComponent(String(reviewIdOrNumber))}/diff${q}`, { repoId, signal });
        return { changes: (data.changes ?? []).map(assertChange) };
    }
    async reviewComments(repoId, reviewIdOrNumber, signal) {
        const data = await this.requestJson('GET', `/repos/${encodeURIComponent(repoId)}/reviews/${encodeURIComponent(String(reviewIdOrNumber))}/comments`, { repoId, signal });
        return { comments: (data.comments ?? []).map(assertReviewComment) };
    }
    async reviewComment(repoId, reviewIdOrNumber, input, signal) {
        const data = await this.requestJson('POST', `/repos/${encodeURIComponent(repoId)}/reviews/${encodeURIComponent(String(reviewIdOrNumber))}/comments`, { repoId, body: input, signal });
        return assertReviewComment(data);
    }
    async reviewApprove(repoId, reviewIdOrNumber, signal) {
        const data = await this.requestJson('POST', `/repos/${encodeURIComponent(repoId)}/reviews/${encodeURIComponent(String(reviewIdOrNumber))}/approve`, { repoId, body: {}, signal });
        return assertReview(data);
    }
    async reviewMerge(repoId, reviewIdOrNumber, signal) {
        const data = await this.requestJson('POST', `/repos/${encodeURIComponent(repoId)}/reviews/${encodeURIComponent(String(reviewIdOrNumber))}/merge`, { repoId, body: {}, signal });
        return assertReview(data);
    }
    async reviewClose(repoId, reviewIdOrNumber, signal) {
        const data = await this.requestJson('POST', `/repos/${encodeURIComponent(repoId)}/reviews/${encodeURIComponent(String(reviewIdOrNumber))}/close`, { repoId, body: {}, signal });
        return assertReview(data);
    }
    // ── Locks ───────────────────────────────────────────────────────────────────
    async lockList(repoId, params = {}, signal) {
        const q = buildQuery(params);
        const data = await this.requestJson('GET', `/repos/${encodeURIComponent(repoId)}/locks${q}`, { repoId, signal });
        return { ...data, locks: (data.locks ?? []).map(assertLock) };
    }
    async lockAcquire(repoId, input, signal) {
        const data = await this.requestJson('POST', `/repos/${encodeURIComponent(repoId)}/locks`, {
            repoId,
            body: input,
            signal,
        });
        return { ...data, locks: (data.locks ?? []).map(assertLock) };
    }
    async lockRelease(repoId, params, signal) {
        const pathsStr = Array.isArray(params.paths) ? params.paths.join(',') : params.paths;
        const q = buildQuery({ paths: pathsStr, branch: params.branch, force: params.force });
        return this.requestJson('DELETE', `/repos/${encodeURIComponent(repoId)}/locks${q}`, { repoId, signal });
    }
    // ── Events & Hooks ──────────────────────────────────────────────────────────
    async eventFeed(params = {}, signal) {
        const types = Array.isArray(params.types) ? params.types.join(',') : params.types;
        const q = buildQuery({ after: params.after, limit: params.limit, types, workspace_id: params.workspace_id });
        const data = await this.requestJson('GET', `/events${q}`, { signal });
        return { events: (data.events ?? []).map(assertEvent), next_after: data.next_after ?? null };
    }
    async hookList(params = {}, signal) {
        const q = buildQuery(params);
        return this.requestJson('GET', `/hooks${q}`, { signal });
    }
    async hookCreate(input, signal) {
        return this.requestJson('POST', '/hooks', { body: input, signal });
    }
    async hookDelete(hookId, params = {}, signal) {
        const q = buildQuery(params);
        await this.request('DELETE', `/hooks/${encodeURIComponent(hookId)}${q}`, { signal });
    }
    // ── Streamable HTTP MCP ─────────────────────────────────────────────────────
    async mcpCall(method, params = {}, id = 1, signal) {
        const res = await this.request('POST', '/mcp', {
            absoluteUrl: `${this.host}/mcp`,
            headers: {
                Accept: 'application/json',
                'MCP-Protocol-Version': '2025-06-18',
            },
            body: { jsonrpc: '2.0', id, method, params },
            signal,
        });
        return (await res.json());
    }
}
  window.XenoDepotSdk = Object.freeze({
    DEFAULT_DEPOT_HOST, DEFAULT_TOKEN_ENDPOINT, DEFAULT_REFRESH_SKEW_SECONDS,
    DepotApiClient, DepotApiError, DepotSchemaError, CachingTokenProvider,
    decodeJwtExpirySeconds, OPENAPI_OPERATIONS, exchangeCredentialToken, exchangeRepoToken,
    assertErrorBody, assertActor, assertRepo, assertBranch, assertRevision,
    assertTreeEntry, assertChange, assertReview, assertReviewComment, assertCheckRun, assertLock, assertEvent,
  });
})();
