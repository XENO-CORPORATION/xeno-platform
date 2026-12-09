import { embedArea } from './workspaceEmbed';
const LEGACY_TOKEN_KEY = 'xenoos_auth_token';
const CSRF_COOKIE_NAMES = ['__Host-xeno_csrf', 'xeno_csrf'];

let accessToken: string | null = null;
let authenticated = false;
const COOKIE_SESSION_MARKER = '__xeno_cookie_session__';

// One-release migration: rescue an existing signed-in tab, then remove the
// bearer from persistent browser storage immediately. New sessions never write
// it there.
try {
  accessToken = localStorage.getItem(LEGACY_TOKEN_KEY);
  localStorage.removeItem(LEGACY_TOKEN_KEY);
} catch { /* storage may be unavailable */ }

// Compatibility for code paths that use token presence as an authenticated
// predicate. The marker is not a credential and the fetch interceptor removes
// it from outgoing headers.
export function getAccessToken(): string | null { return accessToken || (authenticated ? COOKIE_SESSION_MARKER : null); }
export function getLegacyAccessToken(): string | null { return accessToken; }
export function setAccessToken(token: string | null): void { accessToken = token; }
export function hasAuthSession(): boolean { return authenticated || Boolean(accessToken); }
export function setAuthSession(value: boolean): void { authenticated = value; }
export function clearAuthSession(): void { accessToken = null; authenticated = false; }

function readCsrfCookie(): string | null {
  if (typeof document === 'undefined') return null;
  for (const name of CSRF_COOKIE_NAMES) {
    const prefix = `${name}=`;
    const match = document.cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith(prefix));
    if (match) return decodeURIComponent(match.slice(prefix.length));
  }
  return null;
}

let installed = false;
const GET_DEDUP_MS = 2500;
const inflightGets = new Map<string, Promise<Response>>();
const recentGets = new Map<string, { at: number; status: number; contentType: string; body: string }>();

function clearGetCache(): void {
  recentGets.clear();
  try {
    const parentPlatform = window.parent && window.parent !== window
      ? (window.parent as unknown as { XENO_PLATFORM?: { forgetReads?: () => void } }).XENO_PLATFORM
      : null;
    parentPlatform?.forgetReads?.();
  } catch { /* cross-origin parent */ }
}

function isDeduplicableGet(url: URL, method: string, init: RequestInit): boolean {
  if (method !== 'GET') return false;
  if (init.cache === 'no-store' || init.cache === 'reload') return false;
  if (url.pathname.includes('/stream') || url.pathname.includes('/events') || url.pathname.includes('/sse')) return false;
  if (url.pathname.includes('/content') || url.pathname.includes('/download') || url.pathname.includes('/export')) return false;
  return true;
}

export function installAuthenticatedFetch(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  const nativeFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const requestUrl = input instanceof Request ? input.url : String(input);
    const url = new URL(requestUrl, window.location.href);
    if (url.origin !== window.location.origin || !url.pathname.startsWith('/api/')) {
      return nativeFetch(input, init);
    }
    const headers = new Headers(input instanceof Request ? input.headers : undefined);
    new Headers(init.headers).forEach((value, key) => headers.set(key, value));
    const method = String(init.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
    const legacy = getLegacyAccessToken();
    const existingAuth = headers.get('authorization');
    if (existingAuth === 'Bearer null' || existingAuth === 'Bearer undefined'
        || existingAuth === `Bearer ${COOKIE_SESSION_MARKER}`) headers.delete('authorization');
    if (!headers.has('authorization') && legacy) headers.set('authorization', `Bearer ${legacy}`);
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      const csrf = readCsrfCookie();
      if (csrf && !headers.has('x-xeno-csrf')) headers.set('x-xeno-csrf', csrf);
      clearGetCache();
    }
    // Product identity (INFERENCE ROUTING spec D6). The server falls back to
    // `legacy:xeno_api` when nothing names the caller, and that bucket holds
    // 99.95% of historical rows — so per-product routing and the usage page
    // cannot tell this app's traffic from anyone else's until it says who it is.
    // `xeno-web` is this client's registered `oauth_clients.surface`.
    //
    // Stamped HERE rather than per-service for the same reason auth and CSRF
    // are: a header added at each call site is one a new call site forgets.
    if (!headers.has('x-xeno-surface')) headers.set('x-xeno-surface', 'xeno-web');
    // AREA: inside the XENO workspace, the area this chat is in (Studio, Dev…), so a picture or file it makes
    // lands in that area's library. A label on the person's own items, never an authority.
    if (!headers.has('x-xeno-area')) { const area = embedArea(); if (area) headers.set('x-xeno-area', area); }

    const dedupKey = `${url.pathname}${url.search}`;
    if (isDeduplicableGet(url, method, init) && !init.signal) {
      const now = Date.now();
      const hit = recentGets.get(dedupKey);
      if (hit && (now - hit.at) < GET_DEDUP_MS) {
        return new Response(hit.body, { status: hit.status, headers: { 'content-type': hit.contentType } });
      }
      // Reuse in-flight or freshly-landed parent workspace boot GET across the same-origin iframe boundary.
      try {
        const parentPlatform = window.parent && window.parent !== window
          ? (window.parent as unknown as { XENO_PLATFORM?: { _sharedRead?: (k: string) => Promise<{ status: number; okHttp: boolean; text: string }> | null } }).XENO_PLATFORM
          : null;
        const sharedPromise = parentPlatform?._sharedRead?.(dedupKey);
        if (sharedPromise) {
          const shared = await sharedPromise;
          if (shared && shared.okHttp) {
            return new Response(shared.text, { status: shared.status, headers: { 'content-type': 'application/json' } });
          }
        }
      } catch { /* ignore cross-origin or unavailable parent */ }

      const pending = inflightGets.get(dedupKey);
      if (pending) {
        const res = await pending;
        return res.clone();
      }
      const req = nativeFetch(input, { ...init, credentials: init.credentials || 'same-origin', headers })
        .then(async (res) => {
          const ct = res.headers.get('content-type') || '';
          if (res.ok && ct.includes('application/json')) {
            const text = await res.clone().text();
            if (recentGets.size > 64) recentGets.clear();
            recentGets.set(dedupKey, { at: Date.now(), status: res.status, contentType: ct, body: text });
          }
          return res;
        })
        .finally(() => {
          if (inflightGets.get(dedupKey) === req) inflightGets.delete(dedupKey);
        });
      inflightGets.set(dedupKey, req);
      const res = await req;
      return res.clone();
    }

    return nativeFetch(input, { ...init, credentials: init.credentials || 'same-origin', headers });
  };
}
