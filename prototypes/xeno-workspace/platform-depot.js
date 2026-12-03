/**
 * XENO Depot on the web — thin DepotHostAdapter mounting shared React 19 @xenosystem/depot-ui.
 * Auth: CachingTokenProvider -> POST /api/auth/depot-token (same-origin, CSRF-checked, memory-only).
 * Lifecycle: unmount() tears down the React root, listeners, SSE streams, and Shiki worker.
 */
(() => {
  const P = window.XENO_PLATFORM, SDK = window.XenoDepotSdk;
  if (!P || !P.served || !SDK) return;

  const X = () => window.XW;
  const ON_HOST = window.XENO_ADDR?.product === 'depot';
  const WS_PREFIX = '/workspace/dev/apps/depot';
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let closed = null, tokenPresent = false, tokenScopes = new Set(['depot:read']);
  let mountedEl = null, mountHandle = null, mountSeq = 0, themeOverride = null;
  const routeListeners = new Set(), themeListeners = new Set();
  const sidebar = { ws: null, status: 'idle', repos: [] };

  const tokenProvider = new SDK.CachingTokenProvider({
    refreshSkewSeconds: 60,
    fetchToken: async () => {
      const r = await P.api('POST', '/api/auth/depot-token', {});
      if (r.ok && r.d?.access_token) {
        closed = null;
        tokenPresent = true;
        tokenScopes = new Set(String(r.d.scope || 'depot:read').split(/\s+/).filter(Boolean));
        return { token: r.d.access_token, expiresAtSeconds: Math.floor(Date.now() / 1000) + (Number(r.d.expires_in) || 300) };
      }
      tokenPresent = false;
      if (r.status === 403) {
        closed = r.d?.message || 'XENO Depot is not open to this account yet.';
        throw new SDK.DepotApiError(403, { error: 'depot_closed', message: closed });
      }
      throw new SDK.DepotApiError(r.status || 401, { error: 'unauthorized', message: r.d?.message || 'Sign in again to open Depot.' });
    },
  });

  const sdkClient = new SDK.DepotApiClient({ host: location.origin, token: tokenProvider });

  async function rawFetchJson(method, path, opts = {}) {
    const attempt = async (retry) => {
      const tok = await tokenProvider.getToken({ repoId: opts.repoId });
      const headers = { Authorization: 'Bearer ' + tok, Accept: 'application/json' };
      if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
      const res = await fetch(location.origin + '/api/v1' + path, {
        method, headers, body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      });
      if (res.status === 401 && retry) { tokenProvider.invalidate(opts.repoId); return attempt(false); }
      if (res.status === 204) return undefined;
      const text = await res.text();
      let data = null; try { data = text ? JSON.parse(text) : null; } catch {}
      if (!res.ok) throw new SDK.DepotApiError(res.status, (data && typeof data === 'object') ? data : { error: 'http_' + res.status, message: text || res.statusText });
      return data;
    };
    return attempt(true);
  }

  function stripPrefix(raw) {
    let p = String(raw || '/');
    if (p.startsWith(WS_PREFIX)) p = p.slice(WS_PREFIX.length) || '/';
    else if (p.startsWith('/workspace/depot')) p = p.slice('/workspace/depot'.length) || '/';
    return p.startsWith('/') ? p : '/' + p;
  }

  function defaultWorkspaceId() {
    const m = /^\/w\/([^/?#]+)/.exec(stripPrefix(location.pathname));
    if (m && UUID.test(m[1])) return m[1];
    const scoped = window.XENO_SCOPE?.uuid?.();
    if (scoped && UUID.test(scoped)) return scoped;
    const hit = (window.XENO_SCOPE?.list?.() || []).find((w) => w?.uuid && UUID.test(w.uuid));
    return hit ? hit.uuid : '';
  }

  function emitRoute() {
    const cur = stripPrefix(location.pathname + location.search + location.hash);
    for (const cb of routeListeners) { try { cb(cur); } catch {} }
  }

  function navigate(path, opts = {}) {
    const rel = stripPrefix(path);
    const full = ON_HOST ? rel : (WS_PREFIX + (rel === '/' ? '' : rel));
    if (full !== location.pathname + location.search + location.hash) {
      try { opts.replace ? history.replaceState(null, '', full) : history.pushState(null, '', full); } catch {}
    }
    if (X()?.S?.view === 'product' && X().S.product === 'depot') X().S.item = rel.split(/[?#]/)[0].replace(/^\/+/, '') || null;
    emitRoute();
    X()?.refreshPanel?.();
  }

  const currentTheme = () => themeOverride || (document.documentElement.dataset.themeLight === '1' ? 'light' : 'dark');
  function setTheme(t) {
    const next = (t === 'light' || t === 'high-contrast' || t === 'dark') ? t : 'dark';
    themeOverride = next === 'high-contrast' ? 'high-contrast' : null;
    if (next === 'light' || next === 'dark') window.XENO_THEME?.set?.(next);
    for (const cb of themeListeners) { try { cb(next); } catch {} }
  }

  addEventListener('popstate', emitRoute);
  addEventListener('xeno_platform_theme_change', () => {
    if (themeOverride === 'high-contrast') return;
    const t = currentTheme();
    for (const cb of themeListeners) { try { cb(t); } catch {} }
  });

  async function loadSidebarRepos(ws) {
    if (!ws || !UUID.test(ws) || (sidebar.ws === ws && sidebar.status === 'loading')) return;
    sidebar.ws = ws; sidebar.status = 'loading';
    try {
      const res = await rawFetchJson('GET', `/w/${encodeURIComponent(ws)}/repos?limit=100`);
      if (sidebar.ws === ws) { sidebar.repos = Array.isArray(res?.repos) ? res.repos : []; sidebar.status = 'ready'; X()?.refreshPanel?.(); }
    } catch {
      if (sidebar.ws === ws) { sidebar.status = 'error'; X()?.refreshPanel?.(); }
    }
  }

  async function waitForUi(ms = 5000) {
    const end = Date.now() + ms;
    while (!window.XenoDepotUi && Date.now() < end) await new Promise((r) => setTimeout(r, 15));
    return window.XenoDepotUi || null;
  }

  function unmount() {
    mountSeq++;
    if (mountHandle) { try { mountHandle.unmount(); } catch {} mountHandle = null; }
    mountedEl = null;
  }

  async function mountInto(container) {
    if (!container) return;
    if (mountedEl === container && mountHandle) { emitRoute(); return; }
    unmount();
    const seq = ++mountSeq;
    mountedEl = container;
    container.innerHTML = '<div style="display:grid;place-items:center;height:100%;color:var(--muted,#9aa1b0);font:13px/1.4 Inter,system-ui,sans-serif">Loading XENO Depot…</div>';

    await Promise.resolve(P.ready).catch(() => null);
    if (seq !== mountSeq || !container.isConnected) return;
    if (window.XENO_SCOPE?.status?.() === 'loading') {
      await window.XENO_SCOPE.load?.().catch(() => null);
      if (seq !== mountSeq || !container.isConnected) return;
    }

    try { await tokenProvider.getToken(); } catch (err) {
      if (seq !== mountSeq || !container.isConnected) return;
      const msg = closed || err?.message || 'XENO Depot is not available for this account.';
      container.innerHTML = `<div data-dp-closed="1" style="display:grid;place-items:center;height:100%;padding:24px"><div style="max-width:440px;padding:18px 20px;border:1px solid var(--border,#252830);border-radius:4px;background:var(--panel,#13151a)"><b style="display:block;font-size:14px;margin-bottom:6px">XENO Depot</b><p style="margin:0;color:var(--muted,#9aa1b0);font-size:13px">${esc(msg)}</p></div></div>`;
      return;
    }
    if (seq !== mountSeq || !container.isConnected) return;

    const ui = await waitForUi();
    if (seq !== mountSeq || !container.isConnected || !ui) return;

    const ws = defaultWorkspaceId();
    container.innerHTML = '';
    mountHandle = ui.mount(container, {
      kind: 'web',
      defaultWorkspaceId: ws,
      client: ui.createSdkUiClient(sdkClient, rawFetchJson),
      currentUser: () => (P.user ? { id: String(P.user.id), handle: P.user.username || undefined, name: P.user.display_name || P.user.username || undefined } : null),
      scopes: () => new Set(tokenScopes),
      getRoute: () => stripPrefix(location.pathname + location.search + location.hash),
      navigate,
      onRouteChange: (cb) => { routeListeners.add(cb); return () => routeListeners.delete(cb); },
      resolveTaskSummaries: (wsId, keys) => P.api('POST', '/api/depot/tasks-summary', { workspace_id: wsId, keys }).then((r) => (r.ok && r.d?.tasks ? r.d.tasks : {})),
      openExternal: (url) => { window.open(url, '_blank', 'noopener,noreferrer'); },
      theme: currentTheme,
      setTheme,
      onThemeChange: (cb) => { themeListeners.add(cb); return () => themeListeners.delete(cb); },
    });
    void loadSidebarRepos(ws);
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest?.('[data-dp-nav]');
    if (!btn) return;
    e.preventDefault();
    if (X()?.S && (X().S.view !== 'product' || X().S.product !== 'depot')) X().go('product', { product: 'depot' });
    navigate(btn.dataset.dpNav);
  });

  window.XENO_DEPOT = {
    page: () => '<div id="xeno-depot-root" class="xeno-depot-host"></div>',
    mountInto, unmount, syncRoute: emitRoute, navigate,
    sidebarRepos: () => ({ ws: sidebar.ws || defaultWorkspaceId(), status: sidebar.status, repos: sidebar.repos.slice() }),
    state: () => ({ token: tokenPresent, scopes: [...tokenScopes], closed: !!closed, mounted: !!mountHandle, repos: sidebar.repos.length }),
  };
})();
