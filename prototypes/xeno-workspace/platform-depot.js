/**
 * XENO Depot on the web (xeno-depot docs/design/0006-web-ui.md; addresses in decision 0001 §1, phase 5 complete).
 *
 * Where it runs: depot.xenosystem.ai. Depot's Worker keeps /api/v1, /mcp and /health and sends every other path to the
 * platform's depot-web server block (nginx/default.conf), which serves /workspace/depot.html.
 *
 * All 9 Design 0006 screens:
 *   1. /w/<ws>/repos                             Workspace repo list + Create repo
 *   2. /w/<ws>/repos/<repo>                      Repo home (branch switcher, root tree w/ locks, README.md)
 *   3. /w/<ws>/repos/<repo>/tree/<rev>/<path>    Tree browser + breadcrumbs + lock badges
 *   4. /w/<ws>/repos/<repo>/blob/<rev>/<path>    Blob viewer (<=1 MiB text) + large/binary asset facts card & download
 *   5. /w/<ws>/repos/<repo>/revs                 Revision history (branch/path filters + cursor pagination)
 *   6. /w/<ws>/repos/<repo>/revs/<rev>           Revision detail + changed files + inline unified diff
 *   7. /w/<ws>/repos/<repo>/revs/<rev>/checks    Gate CI checks + live SSE log stream (Last-Event-ID)
 *   8. /w/<ws>/repos/<repo>/locks                Locks list + acquire / release / force-release
 *   9. /w/<ws>/repos/<repo>/reviews[/<id>]       Reviews list + create + review detail (diff, comments, approve, merge, close)
 *
 * Auth: Uses @xenosystem/depot-sdk/api (vendored browser-safe depot-sdk-api.js) with CachingTokenProvider backed by
 * POST /api/auth/depot-token (same-origin, CSRF-checked, bsid-bound, 5-minute TTL, memory-only, never in storage).
 */
(() => {
  const P = window.XENO_PLATFORM;
  const SDK = window.XenoDepotSdk;
  if (!P || !P.served || !SDK) return;
  const X = () => window.XW;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ON_HOST = window.XENO_ADDR?.product === 'depot';
  const HOST = 'https://depot.xenosystem.ai';
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const REPO = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
  const MAX_TEXT_BYTES = 1024 * 1024;
  const BINARY_EXT = /\.(uasset|umap|uexp|ubulk|pak|png|jpe?g|webp|gif|bmp|ico|psd|tga|exr|hdr|mp4|mov|webm|mkv|avi|wav|ogg|mp3|flac|fbx|glb|gltf|obj|blend|usd|usdz|zip|tar|gz|7z|rar|pdf|exe|dll|so|dylib|wasm|bin|dat|ttf|otf|woff2?)$/i;

  // ── inline scoped stylesheet (flat, crisp small corners, dark XENO tokens, desktop + 390px mobile) ────────────
  (function injectStyles() {
    if (document.getElementById('xeno-depot-css')) return;
    const st = document.createElement('style');
    st.id = 'xeno-depot-css';
    st.textContent = `
      :root{--dp-ok:#4ade80;--dp-ok-tx:#bbf7d0;--dp-ok-bg:rgba(74,222,128,.12);--dp-ok-bd:rgba(74,222,128,.35);--dp-fail:#f87171;--dp-fail-tx:#fecaca;--dp-fail-bg:rgba(248,113,113,.12);--dp-fail-bd:rgba(248,113,113,.38);--dp-warn:#fbbf24;--dp-warn-bg:rgba(251,191,36,.10);--dp-warn-bd:rgba(251,191,36,.35);--dp-info:#60a5fa;--dp-info-tx:#93c5fd;--dp-info-bg:rgba(96,165,250,.10);--dp-info-bd:rgba(96,165,250,.35)}
      html[data-theme-light="1"]{--dp-ok:#15803d;--dp-ok-tx:#14532d;--dp-ok-bg:rgba(22,163,74,.11);--dp-ok-bd:rgba(22,163,74,.38);--dp-fail:#b91c1c;--dp-fail-tx:#7f1d1d;--dp-fail-bg:rgba(220,38,38,.10);--dp-fail-bd:rgba(220,38,38,.36);--dp-warn:#b45309;--dp-warn-bg:rgba(217,119,6,.11);--dp-warn-bd:rgba(217,119,6,.36);--dp-info:#1d4ed8;--dp-info-tx:#1e40af;--dp-info-bg:rgba(37,99,235,.09);--dp-info-bd:rgba(37,99,235,.32)}
      .dp-wrap{display:flex;flex-direction:column;gap:12px;width:100%;max-width:100%;margin:0;padding:0 0 28px;min-width:0}
      .pg-head h1,.dp-wrap h1{overflow-wrap:anywhere;word-break:break-word;max-width:100%}
      .dp-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;justify-content:space-between;padding:8px 12px;background:var(--panel);border:1px solid var(--border);border-radius:4px}
      .dp-bar-left,.dp-bar-right{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-width:0}
      .dp-tabs{display:flex;flex-wrap:wrap;gap:4px;border-bottom:1px solid var(--border);padding-bottom:6px}
      .dp-tab{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:3px;font-size:12.5px;color:var(--muted);border:1px solid transparent;text-decoration:none;cursor:pointer;background:transparent}
      .dp-tab:hover{color:var(--text);background:var(--hover)}
      .dp-tab[aria-current="page"]{color:var(--text);background:var(--control);border-color:var(--border);font-weight:500}
      .dp-card{background:var(--panel);border:1px solid var(--border);border-radius:4px;overflow:hidden}
      .dp-card-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px;border-bottom:1px solid var(--border);background:var(--n14);font-size:12.5px}
      .dp-card-body{padding:12px}
      .dp-table-wrap{width:100%;overflow-x:auto}
      .dp-table{width:100%;border-collapse:collapse;font-size:12.5px}
      .dp-table th{text-align:left;font-weight:500;color:var(--dim);padding:7px 12px;border-bottom:1px solid var(--border);font-size:11.5px;white-space:nowrap}
      .dp-table td{padding:8px 12px;border-bottom:1px solid var(--border);vertical-align:middle}
      .dp-table tr:last-child td{border-bottom:0}
      .dp-table tbody tr:hover{background:var(--hover)}
      .dp-link{color:var(--text);text-decoration:none;cursor:pointer;background:none;border:0;padding:0;font:inherit;text-align:left}
      .dp-link:hover{text-decoration:underline}
      .dp-mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px}
      .dp-dim{color:var(--dim);font-size:12px}
      .dp-muted{color:var(--muted);font-size:12.5px}
      .dp-badge{display:inline-flex;align-items:center;gap:4px;padding:1px 7px;border-radius:3px;font-size:11px;font-weight:500;border:1px solid var(--border);background:var(--control);color:var(--muted);white-space:nowrap}
      .dp-badge.ok{color:var(--dp-ok);border-color:var(--dp-ok-bd);background:var(--dp-ok-bg)}
      .dp-badge.fail{color:var(--dp-fail);border-color:var(--dp-fail-bd);background:var(--dp-fail-bg)}
      .dp-badge.warn{color:var(--dp-warn);border-color:var(--dp-warn-bd);background:var(--dp-warn-bg)}
      .dp-badge.info{color:var(--dp-info);border-color:var(--dp-info-bd);background:var(--dp-info-bg)}
      .dp-btn{display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:3px;font-size:12.5px;font-weight:500;border:1px solid var(--border);background:var(--control);color:var(--text);cursor:pointer;white-space:nowrap}
      .dp-btn:hover:not(:disabled){background:var(--hover-strong)}
      .dp-btn:disabled{opacity:.45;cursor:not-allowed}
      .dp-btn.primary{background:var(--text);color:var(--canvas);border-color:var(--text)}
      .dp-btn.primary:hover:not(:disabled){opacity:.9}
      .dp-btn.danger{color:var(--dp-fail);border-color:var(--dp-fail-bd);background:var(--dp-fail-bg)}
      .dp-btn.danger:hover:not(:disabled){opacity:.88}
      .dp-input,.dp-select,.dp-textarea{background:var(--canvas);color:var(--text);border:1px solid var(--border);border-radius:3px;padding:6px 9px;font:12.5px/1.4 Inter,system-ui,sans-serif}
      .dp-textarea{width:100%;min-height:80px;resize:vertical}
      .dp-form{display:flex;flex-direction:column;gap:8px;padding:12px;background:var(--n14);border:1px solid var(--border);border-radius:4px}
      .dp-form-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
      .dp-crumbs{display:flex;flex-wrap:wrap;align-items:center;gap:4px;font-size:12.5px}
      .dp-crumbs .sep{color:var(--dim)}
      .dp-code{margin:0;padding:10px 0;overflow-x:auto;font:12px/1.55 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:var(--canvas)}
      .dp-code-line{display:flex;padding:0 12px;white-space:pre}
      .dp-code-line .ln{width:46px;flex:none;color:var(--dim);user-select:none;text-align:right;padding-right:12px}
      .dp-code-line .tx{flex:1;min-width:0}
      .dp-diff{margin:0;padding:8px 0;overflow-x:auto;font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:var(--canvas)}
      .dp-diff-line{padding:0 12px;white-space:pre}
      .dp-diff-line.add{background:var(--dp-ok-bg);color:var(--dp-ok-tx)}
      .dp-diff-line.del{background:var(--dp-fail-bg);color:var(--dp-fail-tx)}
      .dp-diff-line.hunk{background:var(--dp-info-bg);color:var(--dp-info-tx)}
      .dp-md{font-size:13.5px;line-height:1.6;color:var(--text)}
      .dp-md h1,.dp-md h2,.dp-md h3{margin:12px 0 6px;font-weight:600;line-height:1.3}
      .dp-md h1{font-size:18px;border-bottom:1px solid var(--border);padding-bottom:6px}
      .dp-md h2{font-size:15px}
      .dp-md h3{font-size:13.5px}
      .dp-md pre{background:var(--canvas);border:1px solid var(--border);border-radius:3px;padding:10px;overflow-x:auto;font:12px/1.5 ui-monospace,monospace}
      .dp-md code{background:var(--control);padding:1px 4px;border-radius:2px;font:12px ui-monospace,monospace}
      .dp-md pre code{background:transparent;padding:0}
      .dp-md ul{margin:6px 0;padding-left:20px}
      .dp-md a{color:var(--dp-info)}
      .dp-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;padding:12px}
      .dp-fact{background:var(--canvas);border:1px solid var(--border);border-radius:3px;padding:8px 10px}
      .dp-fact label{display:block;font-size:11px;color:var(--dim);margin-bottom:2px}
      .dp-fact div{font-size:12.5px;word-break:break-all}
      .dp-log{background:var(--canvas);border:1px solid var(--border);border-radius:3px;padding:10px 12px;max-height:360px;overflow:auto;font:12px/1.5 ui-monospace,monospace;white-space:pre-wrap;word-break:break-word}
      .dp-alert{padding:8px 12px;border-radius:3px;font-size:12.5px;border:1px solid var(--dp-fail-bd);background:var(--dp-fail-bg);color:var(--dp-fail-tx)}
      .dp-notice{padding:8px 12px;border-radius:3px;font-size:12.5px;border:1px solid var(--dp-ok-bd);background:var(--dp-ok-bg);color:var(--dp-ok-tx)}
      .dp-chips{display:flex;flex-wrap:wrap;gap:6px}
      .dp-chip{display:inline-flex;align-items:center;gap:6px;padding:4px 8px;border:1px solid var(--border);border-radius:3px;background:var(--control);font-size:12px;color:var(--text)}
      .dp-chip.active{border-color:var(--text);background:var(--hover-strong)}
      .dp-comment{padding:10px 12px;border-bottom:1px solid var(--border)}
      .dp-comment:last-child{border-bottom:0}
      @media (max-width:640px){
        .dp-bar{padding:8px}
        .dp-table th,.dp-table td{padding:7px 8px}
        .dp-hide-sm{display:none}
      }
    `;
    document.head.appendChild(st);
  })();

  // ── auth token provider (memory only, proactive 60s refresh, single-flight via CachingTokenProvider) ──────────
  let closed = null, tokenPresent = false, tokenScopes = new Set(['depot:read']);
  const tokenProvider = new SDK.CachingTokenProvider({
    refreshSkewSeconds: 60,
    fetchToken: async () => {
      const r = await P.api('POST', '/api/auth/depot-token', {});
      if (r.ok && r.d && r.d.access_token) {
        closed = null;
        tokenPresent = true;
        tokenScopes = new Set(String(r.d.scope || 'depot:read').split(/\s+/).filter(Boolean));
        const ttl = Number(r.d.expires_in) || 300;
        return { token: r.d.access_token, expiresAtSeconds: Math.floor(Date.now() / 1000) + ttl };
      }
      tokenPresent = false;
      if (r.status === 403) {
        closed = (r.d && r.d.message) || 'XENO Depot is not open to this account yet.';
        throw new SDK.DepotApiError(403, { error: 'depot_closed', message: closed });
      }
      throw new SDK.DepotApiError(r.status || 401, { error: 'unauthorized', message: (r.d && r.d.message) || 'Sign in again to open Depot.' });
    },
  });

  const api = () => new SDK.DepotApiClient({ host: location.origin, token: tokenProvider });

  // ── formatting helpers ────────────────────────────────────────────────────────────────────────────────────────
  const repoIdOf = (r) => String(r?.repo_id || r?.id || r?.repoId || '');
  const branchIdOf = (b) => String(b?.branch_id || b?.id || b?.name || '');
  const branchTipOf = (b) => String(b?.tip ?? b?.latest ?? '');
  const shortRev = (rev) => String(rev || '').slice(0, 12);
  const humanBytes = (n) => {
    const v = Number(n);
    if (!Number.isFinite(v) || v < 0) return '—';
    if (v < 1024) return `${v} B`;
    const u = ['KiB', 'MiB', 'GiB', 'TiB'];
    let i = -1, x = v;
    while (x >= 1024 && i < u.length - 1) { x /= 1024; i++; }
    return `${x >= 100 ? Math.round(x) : x.toFixed(1)} ${u[i]}`;
  };
  const fmtTime = (t) => {
    if (t == null || t === '') return '—';
    const d = typeof t === 'number' ? new Date(t > 1e12 ? t : t * 1000) : new Date(t);
    if (Number.isNaN(d.getTime())) return String(t);
    return d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  };
  const fmtActor = (a) => {
    if (!a) return '—';
    if (typeof a === 'string') return a;
    const label = a.handle || a.name || a.id || 'unknown';
    return a.kind && a.kind !== 'human' ? `${a.kind}:${label}` : String(label);
  };
  const meUserId = () => String(P.user?.id || X()?.S?.me?.id || window.XENO_USER?.id || '');

  function renderMarkdown(md) {
    const lines = String(md || '').replace(/\r\n/g, '\n').split('\n');
    let out = '', inCode = false, inList = false, codeBuf = [];
    const inline = (s) => esc(s)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    const closeList = () => { if (inList) { out += '</ul>'; inList = false; } };
    for (const line of lines) {
      if (line.trim().startsWith('```')) {
        closeList();
        if (inCode) { out += `<pre><code>${esc(codeBuf.join('\n'))}</code></pre>`; codeBuf = []; inCode = false; }
        else { inCode = true; codeBuf = []; }
        continue;
      }
      if (inCode) { codeBuf.push(line); continue; }
      const h = /^(#{1,3})\s+(.*)$/.exec(line);
      if (h) { closeList(); out += `<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`; continue; }
      const li = /^\s*[-*]\s+(.*)$/.exec(line);
      if (li) { if (!inList) { out += '<ul>'; inList = true; } out += `<li>${inline(li[1])}</li>`; continue; }
      closeList();
      if (line.trim() === '') continue;
      out += `<p>${inline(line)}</p>`;
    }
    if (inCode) out += `<pre><code>${esc(codeBuf.join('\n'))}</code></pre>`;
    closeList();
    return `<div class="dp-md">${out || '<p class="dp-dim">Empty file.</p>'}</div>`;
  }

  function renderPatch(patch) {
    if (!patch) return '';
    const html = String(patch).replace(/\r\n/g, '\n').split('\n').map((line) => {
      const cls = line.startsWith('@@') ? 'hunk' : line.startsWith('+') && !line.startsWith('+++') ? 'add' : line.startsWith('-') && !line.startsWith('---') ? 'del' : '';
      return `<div class="dp-diff-line ${cls}">${esc(line)}</div>`;
    }).join('');
    return `<div class="dp-diff">${html}</div>`;
  }

  function statusBadge(status) {
    const s = String(status || 'none').toLowerCase();
    const cls = ['passed', 'merged', 'ok'].includes(s) ? 'ok'
      : ['failed', 'error', 'timed_out', 'closed'].includes(s) ? 'fail'
      : ['running', 'queued', 'pending', 'open'].includes(s) ? 'warn'
      : '';
    return `<span class="dp-badge ${cls}">${esc(status || 'none')}</span>`;
  }

  // ── address parser (all 9 screens) ───────────────────────────────────────────────────────────────────────────
  function parse(item, search = location.search) {
    const rawPath = String(item || '').split('?')[0];
    const parts = rawPath.split('/').filter(Boolean).map((s) => { try { return decodeURIComponent(s); } catch { return s; } });
    let ws = null;
    if (parts[0] === 'w' && UUID.test(parts[1] || '')) { ws = parts[1].toLowerCase(); parts.splice(0, 2); }
    if (parts[0] === 'repos') parts.shift();
    const repo = parts[0] && REPO.test(parts[0]) ? parts[0] : null;
    const bad = !!parts[0] && !repo;
    const rest = repo ? parts.slice(1) : [];
    const qs = new URLSearchParams(search || '');

    let screen = repo ? 'home' : 'list';
    let rev = null, subPath = '', reviewId = null;
    if (repo && rest.length) {
      const head = rest[0];
      if (head === 'tree' && rest[1]) {
        screen = 'tree'; rev = rest[1]; subPath = rest.slice(2).join('/');
      } else if (head === 'blob' && rest[1]) {
        screen = 'blob'; rev = rest[1]; subPath = rest.slice(2).join('/');
      } else if (head === 'revs') {
        if (!rest[1]) { screen = 'revs'; }
        else if (rest[2] === 'checks') { screen = 'checks'; rev = rest[1]; }
        else { screen = 'rev'; rev = rest[1]; }
      } else if (head === 'locks') {
        screen = 'locks';
      } else if (head === 'reviews') {
        if (rest[1]) { screen = 'review'; reviewId = rest[1]; }
        else { screen = 'reviews'; }
      } else {
        screen = 'missing';
      }
    }
    return { ws, repo, rest, bad, screen, rev, subPath, reviewId, qs };
  }

  const scopeWs = () => {
    const q = new URLSearchParams(location.search).get('ws');
    return q && UUID.test(q) ? q.toLowerCase() : window.XENO_SCOPE?.uuid?.() || null;
  };
  const encodePathSegs = (p) => String(p || '').split('/').filter(Boolean).map(encodeURIComponent).join('/');
  const hostPath = (ws, repo, rest = [], query = null) => {
    let base = `/w/${ws}/repos`;
    if (repo) {
      base += '/' + encodeURIComponent(repo);
      if (rest && rest.length) base += '/' + rest.map(encodeURIComponent).join('/');
    }
    if (query) {
      const sp = new URLSearchParams();
      for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
      const qs = sp.toString();
      if (qs) base += '?' + qs;
    }
    return base;
  };
  const go = (path) => {
    stopSse();
    const clean = String(path || '').replace(/^\/+/, '');
    if (window.XENO_ADDR?.go) return window.XENO_ADDR.go('#/overview/p/depot/' + clean);
    return X()?.go?.('product', { product: 'depot', item: clean.split('?')[0] });
  };

  // ── state cache & SSE stream controller ──────────────────────────────────────────────────────────────────────
  const cache = {
    lists: new Map(),      // ws -> { status, repos, next_cursor, error, code }
    repos: new Map(),      // repo -> { status, repo, branches, error, code }
    homes: new Map(),      // `${repo}@${rev}` -> { status, entries, revInfo, readme, error, code }
    trees: new Map(),      // `${repo}@${rev}:${path}` -> { status, entries, error, code }
    blobs: new Map(),      // `${repo}@${rev}:${path}` -> { status, entry, isBinary, text, bytes, contentType, error, code }
    revs: new Map(),       // `${repo}|${branch}|${path}` -> { status, revs, next_cursor, loadingMore, error, code }
    revDetail: new Map(),  // `${repo}@${rev}` -> { status, rev, changes, error, code }
    checks: new Map(),     // `${repo}@${rev}` -> { status, runs, error, code }
    locks: new Map(),      // repo -> { status, locks, error, code }
    reviews: new Map(),    // `${repo}|${state}` -> { status, reviews, next_cursor, error, code }
    review: new Map(),     // `${repo}#${id}` -> { status, review, changes, comments, checks, error, code }
  };
  const ui = {
    createRepoOpen: false,
    createReviewOpen: false,
    acquireLockOpen: false,
    busy: false,
    flashError: null,
    flashNotice: null,
    copied: false,
    activeRunId: null,
    sseLines: [],
    sseLastId: null,
    sseState: 'idle',
    sseKey: null,
    sseAbort: null,
  };

  function stopSse() {
    if (ui.sseAbort) { try { ui.sseAbort.abort(); } catch {} ui.sseAbort = null; }
    ui.sseState = 'idle';
  }
  const repaint = () => {
    try {
      const s = X()?.S;
      if (s && s.view === 'product' && s.product === 'depot') X().render();
    } catch {}
  };
  const errOf = (e) => {
    if (e instanceof SDK.DepotApiError) return { code: e.status, error: e.message || e.code };
    return { code: 500, error: e?.message || 'Depot could not be reached.' };
  };

  // ── loaders ──────────────────────────────────────────────────────────────────────────────────────────────────
  function loadList(ws) {
    const e = { status: 'loading', repos: [], next_cursor: null, error: null, code: null };
    cache.lists.set(ws, e);
    api().repoList(ws, { limit: 100 }).then((r) => {
      e.status = 'ready';
      e.repos = Array.isArray(r.repos) ? r.repos : [];
      e.next_cursor = r.next_cursor || null;
      repaint();
    }, (err) => {
      Object.assign(e, { status: 'error' }, errOf(err));
      repaint();
    });
  }

  function loadRepoMeta(repo) {
    const e = { status: 'loading', repo: null, branches: [], default_branch: null, error: null, code: null };
    cache.repos.set(repo, e);
    Promise.all([
      api().repoView(repo).catch((err) => {
        if (err instanceof SDK.DepotApiError && (err.status === 404 || err.status === 403)) throw err;
        return null;
      }),
      api().branchList(repo),
    ]).then(([repoInfo, br]) => {
      e.status = 'ready';
      e.repo = repoInfo;
      e.branches = Array.isArray(br.branches) ? br.branches : [];
      e.default_branch = br.default_branch || repoInfo?.default_branch || (e.branches[0]?.name || 'main');
      repaint();
    }, (err) => {
      Object.assign(e, { status: 'error' }, errOf(err));
      repaint();
    });
  }

  function loadHomeTip(repo, rev) {
    const key = `${repo}@${rev}`;
    const e = { status: 'loading', entries: [], revInfo: null, readme: null, error: null, code: null };
    cache.homes.set(key, e);
    Promise.all([
      api().treeList(repo, rev, { path: '' }),
      api().revView(repo, rev).catch(() => null),
    ]).then(async ([tree, revInfo]) => {
      e.entries = Array.isArray(tree.entries) ? tree.entries : [];
      e.revInfo = revInfo;
      const rm = e.entries.find((x) => x.kind === 'file' && /^readme(\.md|\.txt)?$/i.test(x.name) && (x.size == null || x.size <= MAX_TEXT_BYTES));
      if (rm) {
        try { e.readme = { name: rm.name, text: await api().blobText(repo, rev, rm.path) }; } catch { e.readme = null; }
      }
      e.status = 'ready';
      repaint();
    }, (err) => {
      Object.assign(e, { status: 'error' }, errOf(err));
      repaint();
    });
  }

  function loadTree(ws, repo, rev, subPath) {
    const key = `${repo}@${rev}:${subPath}`;
    const e = { status: 'loading', entries: [], error: null, code: null };
    cache.trees.set(key, e);
    api().treeList(repo, rev, { path: subPath }).then((r) => {
      e.status = 'ready';
      e.entries = Array.isArray(r.entries) ? r.entries : [];
      // If user landed on /tree/<rev>/<file> and it matches a single exact file entry, redirect to /blob/<rev>/<file>
      if (subPath && e.entries.length === 1 && e.entries[0].path === subPath && e.entries[0].kind === 'file') {
        go(hostPath(ws, repo, ['blob', rev, ...subPath.split('/')]));
        return;
      }
      repaint();
    }, (err) => {
      Object.assign(e, { status: 'error' }, errOf(err));
      repaint();
    });
  }

  function loadBlob(repo, rev, subPath) {
    const key = `${repo}@${rev}:${subPath}`;
    const e = { status: 'loading', entry: null, isBinary: false, text: null, size: null, contentType: null, error: null, code: null };
    cache.blobs.set(key, e);
    const segs = subPath.split('/').filter(Boolean);
    const parentPath = segs.slice(0, -1).join('/');
    api().treeList(repo, rev, { path: parentPath }).then(async (tree) => {
      const entry = (tree.entries || []).find((x) => x.path === subPath || x.name === segs[segs.length - 1]) || null;
      e.entry = entry;
      e.size = entry?.size ?? null;
      const tooLarge = e.size != null && e.size > MAX_TEXT_BYTES;
      const extBinary = BINARY_EXT.test(subPath);
      if (tooLarge || extBinary) {
        e.isBinary = true;
        e.status = 'ready';
        repaint();
        return;
      }
      const blob = await api().blobGet(repo, rev, subPath);
      e.size = blob.bytes.byteLength;
      e.contentType = blob.contentType;
      let hasNul = false;
      const scan = Math.min(blob.bytes.byteLength, 8192);
      for (let i = 0; i < scan; i++) if (blob.bytes[i] === 0) { hasNul = true; break; }
      if (hasNul || blob.bytes.byteLength > MAX_TEXT_BYTES) {
        e.isBinary = true;
      } else {
        e.isBinary = false;
        e.text = new TextDecoder('utf-8', { fatal: false }).decode(blob.bytes);
      }
      e.status = 'ready';
      repaint();
    }, (err) => {
      Object.assign(e, { status: 'error' }, errOf(err));
      repaint();
    });
  }

  function loadRevs(repo, branch, pathFilter, cursor = null) {
    const key = `${repo}|${branch || ''}|${pathFilter || ''}`;
    let e = cache.revs.get(key);
    if (!cursor || !e) {
      e = { status: 'loading', revs: [], next_cursor: null, loadingMore: false, error: null, code: null };
      cache.revs.set(key, e);
    } else {
      e.loadingMore = true;
      repaint();
    }
    api().revList(repo, { branch: branch || undefined, path: pathFilter || undefined, cursor: cursor || undefined, limit: 30 }).then((r) => {
      e.status = 'ready';
      e.loadingMore = false;
      e.revs = cursor ? [...e.revs, ...(r.revs || [])] : (r.revs || []);
      e.next_cursor = r.next_cursor || null;
      repaint();
    }, (err) => {
      e.loadingMore = false;
      Object.assign(e, { status: 'error' }, errOf(err));
      repaint();
    });
  }

  function loadRevDetail(repo, rev) {
    const key = `${repo}@${rev}`;
    const e = { status: 'loading', rev: null, changes: [], error: null, code: null };
    cache.revDetail.set(key, e);
    Promise.all([
      api().revView(repo, rev),
      api().diffRevs(repo, { to: rev, format: 'patch' }).catch(() => api().diffRevs(repo, { to: rev, format: 'paths' }).catch(() => ({ changes: [] }))),
    ]).then(([revInfo, diff]) => {
      e.status = 'ready';
      e.rev = revInfo;
      e.changes = Array.isArray(diff.changes) ? diff.changes : [];
      repaint();
    }, (err) => {
      Object.assign(e, { status: 'error' }, errOf(err));
      repaint();
    });
  }

  function loadChecks(repo, rev) {
    const key = `${repo}@${rev}`;
    const e = { status: 'loading', runs: [], source: null, error: null, code: null };
    cache.checks.set(key, e);
    api().revChecks(repo, rev).then((r) => {
      e.status = 'ready';
      e.runs = Array.isArray(r.runs) ? r.runs : [];
      e.source = r.source || null;
      if (e.runs.length && !e.runs.some((x) => x.run_id === ui.activeRunId)) {
        startRunStream(repo, rev, e.runs[0].run_id);
      }
      repaint();
    }, (err) => {
      Object.assign(e, { status: 'error' }, errOf(err));
      repaint();
    });
  }

  function startRunStream(repo, rev, runId, resume = false) {
    const key = `${repo}@${rev}:${runId}`;
    if (ui.sseKey === key && ui.sseState === 'streaming' && !resume) return;
    stopSse();
    ui.activeRunId = runId;
    ui.sseKey = key;
    if (!resume) { ui.sseLines = []; ui.sseLastId = null; }
    ui.sseState = 'streaming';
    const ac = new AbortController();
    ui.sseAbort = ac;
    (async () => {
      try {
        for await (const frame of api().runEvents(repo, runId, { lastEventId: ui.sseLastId || undefined, signal: ac.signal })) {
          if (ac.signal.aborted) break;
          if (frame.id) ui.sseLastId = frame.id;
          const prefix = frame.event ? `[${frame.event}] ` : '';
          ui.sseLines.push(prefix + frame.data);
          if (ui.sseLines.length > 500) ui.sseLines.shift();
          repaint();
        }
        if (!ac.signal.aborted) { ui.sseState = 'done'; repaint(); }
      } catch (err) {
        if (!ac.signal.aborted) {
          ui.sseState = 'error';
          ui.sseLines.push(`[stream error] ${err?.message || 'disconnected'}`);
          repaint();
        }
      }
    })();
  }

  function loadLocks(repo) {
    const e = { status: 'loading', locks: [], error: null, code: null };
    cache.locks.set(repo, e);
    api().lockList(repo).then((r) => {
      e.status = 'ready';
      e.locks = Array.isArray(r.locks) ? r.locks : [];
      repaint();
    }, (err) => {
      Object.assign(e, { status: 'error' }, errOf(err));
      repaint();
    });
  }

  function loadReviews(repo, stateFilter) {
    const st = stateFilter || 'open';
    const key = `${repo}|${st}`;
    const e = { status: 'loading', reviews: [], next_cursor: null, error: null, code: null };
    cache.reviews.set(key, e);
    api().reviewList(repo, { state: st, limit: 50 }).then((r) => {
      e.status = 'ready';
      e.reviews = Array.isArray(r.reviews) ? r.reviews : [];
      e.next_cursor = r.next_cursor || null;
      repaint();
    }, (err) => {
      Object.assign(e, { status: 'error' }, errOf(err));
      repaint();
    });
  }

  function loadReviewDetail(repo, reviewId) {
    const key = `${repo}#${reviewId}`;
    const e = { status: 'loading', review: null, changes: [], comments: [], checks: null, error: null, code: null };
    cache.review.set(key, e);
    Promise.all([
      api().reviewView(repo, reviewId),
      api().reviewDiff(repo, reviewId, { format: 'patch' }).catch(() => api().reviewDiff(repo, reviewId, { format: 'paths' }).catch(() => ({ changes: [] }))),
      api().reviewComments(repo, reviewId).catch(() => ({ comments: [] })),
    ]).then(async ([review, diff, comments]) => {
      e.review = review;
      e.changes = Array.isArray(diff.changes) ? diff.changes : [];
      e.comments = Array.isArray(comments.comments) ? comments.comments : [];
      if (review.head_rev) {
        try { e.checks = await api().revChecks(repo, review.head_rev); } catch { e.checks = null; }
      }
      e.status = 'ready';
      repaint();
    }, (err) => {
      Object.assign(e, { status: 'error' }, errOf(err));
      repaint();
    });
  }

  // ── shell & shared repo chrome ───────────────────────────────────────────────────────────────────────────────
  // Note: XENO_PAGES.h.head HTML-escapes `sub` (plain text) and renders HTML in `eyebrow` (clickable breadcrumbs).
  const shell = (title, sub, body, state, eyebrow = '') => {
    const h = window.XENO_PAGES.h;
    const flash = (ui.flashError ? `<div class="dp-alert" data-dp-flash-error>${esc(ui.flashError)}</div>` : '')
      + (ui.flashNotice ? `<div class="dp-notice" data-dp-flash-notice>${esc(ui.flashNotice)}</div>` : '');
    return h.page(h.head({ ...(eyebrow ? { eyebrow } : {}), title, sub }) + `<div class="wrap pj" data-dp-page="${esc(state)}"><div class="dp-wrap">${flash}${body}</div></div>`);
  };
  const empty = (html, attr = '') => `<div class="pj-empty" ${attr}>${html}</div>`;
  const notFound = () => shell('Not found', '', empty('There is no repository at this address, or you cannot open it.', 'data-dp-missing'), 'missing');
  const failed = (e, retry) => (e.code === 404 ? notFound()
    : (e.code === 403 && closed) ? shell('Depot', '', empty(esc(closed), 'data-dp-closed'), 'closed')
    : shell('Depot', '', empty(`${esc(e.error)} <button class="dp-btn" data-dp-retry="${esc(retry)}">Try again</button>`, 'data-dp-error'), 'error'));

  function ensureRepoMeta(repo) {
    let m = cache.repos.get(repo);
    if (!m) { loadRepoMeta(repo); return { loading: true }; }
    if (m.status === 'loading') return { loading: true };
    if (m.status === 'error') return { error: m };
    return { meta: m };
  }

  function activeBranchOf(meta, qsBranch) {
    const branches = meta.branches || [];
    if (qsBranch) {
      const hit = branches.find((b) => b.name === qsBranch || branchIdOf(b) === qsBranch);
      if (hit) return hit;
    }
    if (meta.default_branch) {
      const def = branches.find((b) => b.name === meta.default_branch);
      if (def) return def;
    }
    return branches[0] || null;
  }

  function repoChrome(ws, repo, meta, activeTab, currentRev) {
    const name = meta.repo?.name || repo;
    const tip = currentRev || (activeBranchOf(meta, null) ? branchTipOf(activeBranchOf(meta, null)) : '');
    const tabs = [
      { id: 'files', label: 'Files', href: hostPath(ws, repo) },
      { id: 'revs', label: 'Revisions', href: hostPath(ws, repo, ['revs']) },
      { id: 'locks', label: 'Locks', href: hostPath(ws, repo, ['locks']) },
      { id: 'reviews', label: 'Reviews', href: hostPath(ws, repo, ['reviews']) },
      ...(tip ? [{ id: 'checks', label: 'Checks', href: hostPath(ws, repo, ['revs', tip, 'checks']) }] : []),
    ];
    const nav = `<nav class="dp-tabs" aria-label="Repository navigation" data-dp-tabs>${tabs.map((t) =>
      `<a class="dp-tab" href="${esc(t.href)}" data-dp-nav="${esc(t.href)}"${activeTab === t.id ? ' aria-current="page"' : ''}>${esc(t.label)}</a>`
    ).join('')}</nav>`;
    const eyebrow = `<a href="${esc(hostPath(ws))}" data-dp-back>Repositories</a> · ${esc(name)}`;
    const sub = meta.repo?.description ? String(meta.repo.description) : '';
    return { title: name, eyebrow, sub, nav };
  }

  // ── Screen 1: Workspace Repos List (/w/<ws>/repos) ───────────────────────────────────────────────────────────
  function listPage(ws) {
    const e = cache.lists.get(ws);
    if (!e) { loadList(ws); return shell('Repositories', '', empty('Loading…'), 'loading'); }
    if (e.status === 'loading') return shell('Repositories', '', empty('Loading…'), 'loading');
    if (e.status === 'error') return failed(e, 'list');

    const canCreate = tokenScopes.has('depot:admin');
    const createBar = `<div class="dp-bar">
      <div class="dp-bar-left"><span class="dp-muted">${e.repos.length} ${e.repos.length === 1 ? 'repository' : 'repositories'}</span></div>
      <div class="dp-bar-right">
        ${canCreate ? `<button class="dp-btn primary" data-dp-toggle-create-repo>${ui.createRepoOpen ? 'Cancel' : 'New repository'}</button>` : ''}
      </div>
    </div>`;

    const createForm = ui.createRepoOpen ? `<form class="dp-form" data-dp-form="create-repo">
      <div class="dp-form-row">
        <input class="dp-input" name="name" placeholder="Repository name (e.g. citadel-assets)" required maxlength="64" style="flex:1;min-width:200px">
        <input class="dp-input" name="description" placeholder="Optional description" maxlength="200" style="flex:2;min-width:220px">
        <button type="submit" class="dp-btn primary" ${ui.busy ? 'disabled' : ''}>Create repository</button>
      </div>
    </form>` : '';

    const rows = e.repos.map((r) => {
      const id = repoIdOf(r);
      if (!REPO.test(id)) return '';
      return `<tr>
        <td><button class="dp-link" data-dp-repo="${esc(id)}"><b>${esc(r.name || id)}</b></button>${r.description ? `<div class="dp-dim">${esc(r.description)}</div>` : ''}</td>
        <td class="dp-mono dp-dim dp-hide-sm">${esc(r.default_branch || 'main')}</td>
        <td class="dp-mono dp-dim dp-hide-sm">${esc(id.slice(0, 12))}</td>
        <td class="dp-dim">${esc(fmtTime(r.created_at))}</td>
      </tr>`;
    }).join('');

    const body = createBar + createForm + (rows
      ? `<div class="dp-card" data-dp-list><div class="dp-table-wrap"><table class="dp-table">
          <thead><tr><th>Repository</th><th class="dp-hide-sm">Default branch</th><th class="dp-hide-sm">ID</th><th>Created</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div></div>`
      : empty('No repositories you can open in this workspace yet.', 'data-dp-none'));

    return shell('Repositories', 'Repositories you can open in this workspace', body, 'ready');
  }

  // ── Shared directory table (Screens 2 & 3) ───────────────────────────────────────────────────────────────────
  function renderTreeTable(ws, repo, rev, entries, parentHref = null) {
    const sorted = [...entries].sort((a, b) => (a.kind === 'directory' ? 0 : 1) - (b.kind === 'directory' ? 0 : 1) || String(a.name).localeCompare(String(b.name)));
    const parentRow = parentHref ? `<tr><td colspan="4"><a class="dp-link dp-mono" href="${esc(parentHref)}" data-dp-nav="${esc(parentHref)}">..</a></td></tr>` : '';
    const rows = sorted.map((en) => {
      const segs = String(en.path || en.name).split('/').filter(Boolean);
      const href = en.kind === 'directory' ? hostPath(ws, repo, ['tree', rev, ...segs]) : hostPath(ws, repo, ['blob', rev, ...segs]);
      const icon = en.kind === 'directory' ? 'dir' : en.kind === 'symlink' ? 'link' : 'file';
      const lockBadge = en.locked_by ? `<span class="dp-badge warn" data-dp-entry-lock>Locked: ${esc(fmtActor(en.locked_by))}</span>` : '<span class="dp-dim">—</span>';
      return `<tr data-dp-entry="${esc(en.path)}">
        <td><a class="dp-link" href="${esc(href)}" data-dp-nav="${esc(href)}"><span class="dp-badge">${icon}</span> <b>${esc(en.name)}</b></a></td>
        <td class="dp-dim dp-hide-sm">${en.kind === 'directory' ? '—' : esc(humanBytes(en.size))}</td>
        <td>${lockBadge}</td>
      </tr>`;
    }).join('');
    if (!rows && !parentRow) return empty('This directory is empty.', 'data-dp-none');
    return `<div class="dp-card" data-dp-tree><div class="dp-table-wrap"><table class="dp-table">
      <thead><tr><th>Name</th><th class="dp-hide-sm">Size</th><th>Lock</th></tr></thead>
      <tbody>${parentRow}${rows}</tbody>
    </table></div></div>`;
  }

  // ── Screen 2: Repo Home (/w/<ws>/repos/<repo>?branch=) ───────────────────────────────────────────────────────
  function homePage(ws, repo, it) {
    const m = ensureRepoMeta(repo);
    if (m.loading) return shell(repo, '', empty('Loading…'), 'loading');
    if (m.error) return failed(m.error, 'home');
    const meta = m.meta;
    const active = activeBranchOf(meta, it.qs.get('branch'));
    const tip = active ? branchTipOf(active) : '';
    const chrome = repoChrome(ws, repo, meta, 'files', tip);

    const branchSelect = meta.branches.length
      ? `<select class="dp-select" aria-label="Switch branch" data-dp-branch-select>${meta.branches.map((b) =>
          `<option value="${esc(b.name)}"${active && b.name === active.name ? ' selected' : ''}>${esc(b.name)}${b.protected ? ' (protected)' : ''}</option>`
        ).join('')}</select>`
      : '<span class="dp-dim">No branches</span>';

    const branchChips = meta.branches.length
      ? `<div class="dp-chips" data-dp-branches>${meta.branches.map((b) => {
          const bid = branchIdOf(b);
          const btip = branchTipOf(b);
          const href = hostPath(ws, repo, [], { branch: b.name });
          return `<a class="dp-chip${active && b.name === active.name ? ' active' : ''}" href="${esc(href)}" data-dp-nav="${esc(href)}" data-dp-branch="${esc(bid)}">
            <b>${esc(b.name)}</b><span class="dp-mono dp-dim">${esc(shortRev(btip) || 'empty')}</span>
          </a>`;
        }).join('')}</div>`
      : '';

    const topBar = `<div class="dp-bar">
      <div class="dp-bar-left">${branchSelect}${tip ? `<a class="dp-link dp-mono dp-dim" href="${esc(hostPath(ws, repo, ['revs', tip]))}" data-dp-nav="${esc(hostPath(ws, repo, ['revs', tip]))}">tip ${esc(shortRev(tip))}</a>` : ''}</div>
      <div class="dp-bar-right">
        ${tip ? `<a class="dp-btn" href="${esc(hostPath(ws, repo, ['revs', tip, 'checks']))}" data-dp-nav="${esc(hostPath(ws, repo, ['revs', tip, 'checks']))}">Gate checks</a>` : ''}
        <button class="dp-btn" data-dp-copy-link>${ui.copied ? 'Copied' : 'Copy permalink'}</button>
      </div>
    </div>`;

    if (!tip) {
      const emptyBody = `${chrome.nav}${topBar}${branchChips}${empty('This repository has no revisions yet. Push the first revision with the XENO Depot CLI (`xeno depot push`).', 'data-dp-none')}`;
      return shell(chrome.title, chrome.sub, emptyBody, 'ready', chrome.eyebrow);
    }

    const tipKey = `${repo}@${tip}`;
    const tipData = cache.homes.get(tipKey);
    if (!tipData) { loadHomeTip(repo, tip); return shell(chrome.title, chrome.sub, `${chrome.nav}${topBar}${branchChips}${empty('Loading files…')}`, 'loading', chrome.eyebrow); }
    if (tipData.status === 'loading') return shell(chrome.title, chrome.sub, `${chrome.nav}${topBar}${branchChips}${empty('Loading files…')}`, 'loading', chrome.eyebrow);
    if (tipData.status === 'error') return failed(tipData, 'home');

    const tipBar = tipData.revInfo ? `<div class="dp-card"><div class="dp-card-head">
      <div><b>${esc(tipData.revInfo.message || 'Latest revision')}</b> <span class="dp-dim">by ${esc(fmtActor(tipData.revInfo.author))}</span></div>
      <div class="dp-mono dp-dim"><a class="dp-link" href="${esc(hostPath(ws, repo, ['revs', tip]))}" data-dp-nav="${esc(hostPath(ws, repo, ['revs', tip]))}">${esc(shortRev(tip))}</a> · ${esc(fmtTime(tipData.revInfo.committed_at))}</div>
    </div></div>` : '';

    const treeHtml = renderTreeTable(ws, repo, tip, tipData.entries);
    const readmeHtml = tipData.readme
      ? `<div class="dp-card" data-dp-readme><div class="dp-card-head"><b>${esc(tipData.readme.name)}</b></div><div class="dp-card-body">${renderMarkdown(tipData.readme.text)}</div></div>`
      : '';

    return shell(chrome.title, chrome.sub, `${chrome.nav}${topBar}${branchChips}${tipBar}${treeHtml}${readmeHtml}`, 'ready', chrome.eyebrow);
  }

  // ── Screen 3: Tree Browser (/w/<ws>/repos/<repo>/tree/<rev>/<path>) ──────────────────────────────────────────
  function treePage(ws, repo, it) {
    const m = ensureRepoMeta(repo);
    if (m.loading) return shell(repo, '', empty('Loading…'), 'loading');
    if (m.error) return failed(m.error, 'tree');
    const chrome = repoChrome(ws, repo, m.meta, 'files', it.rev);
    const key = `${repo}@${it.rev}:${it.subPath}`;
    const e = cache.trees.get(key);
    if (!e) { loadTree(ws, repo, it.rev, it.subPath); return shell(chrome.title, chrome.sub, `${chrome.nav}${empty('Loading directory…')}`, 'loading', chrome.eyebrow); }
    if (e.status === 'loading') return shell(chrome.title, chrome.sub, `${chrome.nav}${empty('Loading directory…')}`, 'loading', chrome.eyebrow);
    if (e.status === 'error') return failed(e, 'tree');

    const segs = it.subPath ? it.subPath.split('/').filter(Boolean) : [];
    const rootHref = hostPath(ws, repo, ['tree', it.rev]);
    const crumbs = [`<a class="dp-link" href="${esc(rootHref)}" data-dp-nav="${esc(rootHref)}">${esc(chrome.title)}</a>`];
    segs.forEach((seg, idx) => {
      const h = hostPath(ws, repo, ['tree', it.rev, ...segs.slice(0, idx + 1)]);
      crumbs.push(`<span class="sep">/</span>` + (idx === segs.length - 1 ? `<b>${esc(seg)}</b>` : `<a class="dp-link" href="${esc(h)}" data-dp-nav="${esc(h)}">${esc(seg)}</a>`));
    });
    const parentHref = segs.length > 0 ? hostPath(ws, repo, ['tree', it.rev, ...segs.slice(0, -1)]) : null;

    const bar = `<div class="dp-bar">
      <div class="dp-bar-left"><div class="dp-crumbs" data-dp-breadcrumbs>${crumbs.join(' ')}</div><span class="dp-badge dp-mono">${esc(shortRev(it.rev))}</span></div>
      <div class="dp-bar-right"><button class="dp-btn" data-dp-copy-link>${ui.copied ? 'Copied' : 'Copy permalink'}</button></div>
    </div>`;

    return shell(chrome.title, chrome.sub, `${chrome.nav}${bar}${renderTreeTable(ws, repo, it.rev, e.entries, parentHref)}`, 'ready', chrome.eyebrow);
  }

  // ── Screen 4: Blob Viewer (/w/<ws>/repos/<repo>/blob/<rev>/<path>) ───────────────────────────────────────────
  function blobPage(ws, repo, it) {
    const m = ensureRepoMeta(repo);
    if (m.loading) return shell(repo, '', empty('Loading…'), 'loading');
    if (m.error) return failed(m.error, 'blob');
    const chrome = repoChrome(ws, repo, m.meta, 'files', it.rev);
    const key = `${repo}@${it.rev}:${it.subPath}`;
    const e = cache.blobs.get(key);
    if (!e) { loadBlob(repo, it.rev, it.subPath); return shell(chrome.title, chrome.sub, `${chrome.nav}${empty('Loading file…')}`, 'loading', chrome.eyebrow); }
    if (e.status === 'loading') return shell(chrome.title, chrome.sub, `${chrome.nav}${empty('Loading file…')}`, 'loading', chrome.eyebrow);
    if (e.status === 'error') return failed(e, 'blob');

    const segs = it.subPath.split('/').filter(Boolean);
    const rootHref = hostPath(ws, repo, ['tree', it.rev]);
    const crumbs = [`<a class="dp-link" href="${esc(rootHref)}" data-dp-nav="${esc(rootHref)}">${esc(chrome.title)}</a>`];
    segs.forEach((seg, idx) => {
      if (idx === segs.length - 1) crumbs.push(`<span class="sep">/</span><b>${esc(seg)}</b>`);
      else {
        const h = hostPath(ws, repo, ['tree', it.rev, ...segs.slice(0, idx + 1)]);
        crumbs.push(`<span class="sep">/</span><a class="dp-link" href="${esc(h)}" data-dp-nav="${esc(h)}">${esc(seg)}</a>`);
      }
    });

    const bar = `<div class="dp-bar">
      <div class="dp-bar-left"><div class="dp-crumbs" data-dp-breadcrumbs>${crumbs.join(' ')}</div><span class="dp-badge dp-mono">${esc(shortRev(it.rev))}</span></div>
      <div class="dp-bar-right">
        <button class="dp-btn" data-dp-download-blob data-rev="${esc(it.rev)}" data-path="${esc(it.subPath)}">Download</button>
        <button class="dp-btn" data-dp-copy-link>${ui.copied ? 'Copied' : 'Copy permalink'}</button>
      </div>
    </div>`;

    let contentCard;
    if (e.isBinary) {
      contentCard = `<div class="dp-card" data-dp-binary-card>
        <div class="dp-card-head"><b>Binary / Large Asset</b><span class="dp-badge">${esc(humanBytes(e.size))}</span></div>
        <div class="dp-facts">
          <div class="dp-fact"><label>Path</label><div class="dp-mono">${esc(it.subPath)}</div></div>
          <div class="dp-fact"><label>Size</label><div>${esc(humanBytes(e.size))}</div></div>
          <div class="dp-fact"><label>Kind</label><div>${esc(e.entry?.kind || 'file')}</div></div>
          <div class="dp-fact"><label>Content Hash (SHA-256)</label><div class="dp-mono">${esc(e.entry?.content_address || '—')}</div></div>
          <div class="dp-fact"><label>Lock Holder</label><div>${e.entry?.locked_by ? esc(fmtActor(e.entry.locked_by)) : 'Unlocked'}</div></div>
        </div>
      </div>`;
    } else {
      const lines = String(e.text ?? '').replace(/\r\n/g, '\n').split('\n');
      contentCard = `<div class="dp-card" data-dp-blob-text>
        <div class="dp-card-head">
          <span class="dp-mono">${esc(it.subPath)}</span>
          <span class="dp-dim">${lines.length} lines · ${esc(humanBytes(e.size))}</span>
        </div>
        <div class="dp-code">${lines.map((l, i) => `<div class="dp-code-line"><span class="ln">${i + 1}</span><span class="tx">${esc(l)}</span></div>`).join('')}</div>
      </div>`;
    }

    return shell(chrome.title, chrome.sub, `${chrome.nav}${bar}${contentCard}`, 'ready', chrome.eyebrow);
  }

  // ── Screen 5: Revisions List (/w/<ws>/repos/<repo>/revs?branch=&path=) ───────────────────────────────────────
  function revsPage(ws, repo, it) {
    const m = ensureRepoMeta(repo);
    if (m.loading) return shell(repo, '', empty('Loading…'), 'loading');
    if (m.error) return failed(m.error, 'revs');
    const meta = m.meta;
    const branch = it.qs.get('branch') || '';
    const pathFilter = it.qs.get('path') || '';
    const chrome = repoChrome(ws, repo, meta, 'revs', null);
    const key = `${repo}|${branch}|${pathFilter}`;
    const e = cache.revs.get(key);
    if (!e) { loadRevs(repo, branch, pathFilter); return shell(chrome.title, chrome.sub, `${chrome.nav}${empty('Loading revisions…')}`, 'loading', chrome.eyebrow); }
    if (e.status === 'loading') return shell(chrome.title, chrome.sub, `${chrome.nav}${empty('Loading revisions…')}`, 'loading', chrome.eyebrow);
    if (e.status === 'error') return failed(e, 'revs');

    const filterBar = `<form class="dp-bar" data-dp-form="revs-filter">
      <div class="dp-bar-left">
        <select class="dp-select" name="branch" aria-label="Filter by branch">
          <option value="">All branches</option>
          ${meta.branches.map((b) => `<option value="${esc(b.name)}"${b.name === branch ? ' selected' : ''}>${esc(b.name)}</option>`).join('')}
        </select>
        <input class="dp-input" name="path" value="${esc(pathFilter)}" placeholder="Filter by path (e.g. src/)" style="min-width:180px">
        <button type="submit" class="dp-btn">Filter</button>
      </div>
      <div class="dp-bar-right"><span class="dp-dim">${e.revs.length} revisions shown</span></div>
    </form>`;

    const rows = e.revs.map((rv) => {
      const revHref = hostPath(ws, repo, ['revs', rv.rev]);
      const chkHref = hostPath(ws, repo, ['revs', rv.rev, 'checks']);
      return `<tr data-dp-rev="${esc(rv.rev)}">
        <td><a class="dp-link" href="${esc(revHref)}" data-dp-nav="${esc(revHref)}"><b>${esc(rv.message || '(no message)')}</b></a></td>
        <td class="dp-mono"><a class="dp-link" href="${esc(revHref)}" data-dp-nav="${esc(revHref)}">${esc(shortRev(rv.rev))}</a></td>
        <td class="dp-dim dp-hide-sm">${esc(fmtActor(rv.author))}</td>
        <td class="dp-dim dp-hide-sm">${esc(fmtTime(rv.committed_at))}</td>
        <td><a class="dp-btn" href="${esc(chkHref)}" data-dp-nav="${esc(chkHref)}">Checks</a></td>
      </tr>`;
    }).join('');

    const table = rows
      ? `<div class="dp-card" data-dp-revs><div class="dp-table-wrap"><table class="dp-table">
          <thead><tr><th>Message</th><th>Revision</th><th class="dp-hide-sm">Author</th><th class="dp-hide-sm">Committed</th><th>Gate</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div></div>`
      : empty('No revisions match these filters.', 'data-dp-none');

    const more = e.next_cursor
      ? `<div><button class="dp-btn" data-dp-revs-more data-branch="${esc(branch)}" data-path="${esc(pathFilter)}" data-cursor="${esc(e.next_cursor)}" ${e.loadingMore ? 'disabled' : ''}>${e.loadingMore ? 'Loading…' : 'Load more revisions'}</button></div>`
      : '';

    return shell(chrome.title, chrome.sub, `${chrome.nav}${filterBar}${table}${more}`, 'ready', chrome.eyebrow);
  }

  // ── Screen 6: Revision Detail + Diff (/w/<ws>/repos/<repo>/revs/<rev>) ───────────────────────────────────────
  function revDetailPage(ws, repo, it) {
    const m = ensureRepoMeta(repo);
    if (m.loading) return shell(repo, '', empty('Loading…'), 'loading');
    if (m.error) return failed(m.error, 'rev');
    const chrome = repoChrome(ws, repo, m.meta, 'revs', it.rev);
    const key = `${repo}@${it.rev}`;
    const e = cache.revDetail.get(key);
    if (!e) { loadRevDetail(repo, it.rev); return shell(chrome.title, chrome.sub, `${chrome.nav}${empty('Loading revision…')}`, 'loading', chrome.eyebrow); }
    if (e.status === 'loading') return shell(chrome.title, chrome.sub, `${chrome.nav}${empty('Loading revision…')}`, 'loading', chrome.eyebrow);
    if (e.status === 'error') return failed(e, 'rev');

    const rv = e.rev;
    const browseHref = hostPath(ws, repo, ['tree', rv.rev]);
    const checksHref = hostPath(ws, repo, ['revs', rv.rev, 'checks']);
    const parentsHtml = (rv.parents || []).length
      ? rv.parents.map((p) => `<a class="dp-link dp-mono" href="${esc(hostPath(ws, repo, ['revs', p]))}" data-dp-nav="${esc(hostPath(ws, repo, ['revs', p]))}">${esc(shortRev(p))}</a>`).join(', ')
      : '<span class="dp-dim">root</span>';

    const headerCard = `<div class="dp-card" data-dp-rev-detail>
      <div class="dp-card-head">
        <div><b>${esc(rv.message || 'Revision ' + shortRev(rv.rev))}</b></div>
        <div class="dp-bar-right">
          <a class="dp-btn" href="${esc(browseHref)}" data-dp-nav="${esc(browseHref)}">Browse files</a>
          <a class="dp-btn" href="${esc(checksHref)}" data-dp-nav="${esc(checksHref)}">Gate checks</a>
        </div>
      </div>
      <div class="dp-facts">
        <div class="dp-fact"><label>Revision</label><div class="dp-mono">${esc(rv.rev)}</div></div>
        <div class="dp-fact"><label>Author</label><div>${esc(fmtActor(rv.author))}</div></div>
        <div class="dp-fact"><label>Committed</label><div>${esc(fmtTime(rv.committed_at))}</div></div>
        <div class="dp-fact"><label>Parents</label><div>${parentsHtml}</div></div>
        <div class="dp-fact"><label>Tree SHA-256</label><div class="dp-mono">${esc(rv.tree_sha256 || '—')}</div></div>
        <div class="dp-fact"><label>Total Size</label><div>${esc(humanBytes(rv.size_bytes))}</div></div>
      </div>
    </div>`;

    const diffCards = e.changes.length
      ? e.changes.map((c) => `<div class="dp-card" data-dp-change="${esc(c.path)}">
          <div class="dp-card-head">
            <div><span class="dp-badge ${c.action === 'added' ? 'ok' : c.action === 'deleted' ? 'fail' : 'info'}">${esc(c.action)}</span> <span class="dp-mono">${esc(c.path)}</span>${c.from_path ? ` <span class="dp-dim">← ${esc(c.from_path)}</span>` : ''}</div>
            <div class="dp-dim">${c.binary ? `Binary · ${esc(humanBytes(c.size_before))} → ${esc(humanBytes(c.size_after))}` : ''}</div>
          </div>
          ${c.patch ? renderPatch(c.patch) : (c.binary ? '<div class="dp-card-body dp-dim">Binary file changed (no text patch).</div>' : '')}
        </div>`).join('')
      : empty('No changed files reported for this revision.', 'data-dp-none');

    return shell(chrome.title, chrome.sub, `${chrome.nav}${headerCard}${diffCards}`, 'ready', chrome.eyebrow);
  }

  // ── Screen 7: Gate CI Checks + Live SSE Stream (/w/<ws>/repos/<repo>/revs/<rev>/checks) ──────────────────────
  function checksPage(ws, repo, it) {
    const m = ensureRepoMeta(repo);
    if (m.loading) return shell(repo, '', empty('Loading…'), 'loading');
    if (m.error) return failed(m.error, 'checks');
    const chrome = repoChrome(ws, repo, m.meta, 'checks', it.rev);
    const key = `${repo}@${it.rev}`;
    const e = cache.checks.get(key);
    if (!e) { loadChecks(repo, it.rev); return shell(chrome.title, chrome.sub, `${chrome.nav}${empty('Loading Gate CI checks…')}`, 'loading', chrome.eyebrow); }
    if (e.status === 'loading') return shell(chrome.title, chrome.sub, `${chrome.nav}${empty('Loading Gate CI checks…')}`, 'loading', chrome.eyebrow);
    if (e.status === 'error') return failed(e, 'checks');

    const bar = `<div class="dp-bar">
      <div class="dp-bar-left"><b>Gate CI Checks</b> <span class="dp-badge dp-mono">${esc(shortRev(it.rev))}</span></div>
      <div class="dp-bar-right"><a class="dp-btn" href="${esc(hostPath(ws, repo, ['revs', it.rev]))}" data-dp-nav="${esc(hostPath(ws, repo, ['revs', it.rev]))}">Back to revision</a></div>
    </div>`;

    const runsList = e.runs.length
      ? `<div class="dp-card" data-dp-checks-list><div class="dp-table-wrap"><table class="dp-table">
          <thead><tr><th>Run</th><th>Status</th><th class="dp-hide-sm">Started</th><th class="dp-hide-sm">Finished</th><th>Logs</th></tr></thead>
          <tbody>${e.runs.map((r) => `<tr data-dp-run="${esc(r.run_id)}">
            <td class="dp-mono">${esc(r.run_id)}</td>
            <td>${statusBadge(r.status)}</td>
            <td class="dp-dim dp-hide-sm">${esc(fmtTime(r.created_at))}</td>
            <td class="dp-dim dp-hide-sm">${esc(fmtTime(r.finished_at))}</td>
            <td><button class="dp-btn" data-dp-select-run="${esc(r.run_id)}" data-rev="${esc(it.rev)}">${ui.activeRunId === r.run_id ? 'Viewing' : 'Stream logs'}</button></td>
          </tr>`).join('')}</tbody>
        </table></div></div>`
      : empty('No Gate CI check runs recorded for this revision yet.', 'data-dp-none');

    const streamCard = ui.activeRunId ? `<div class="dp-card" data-dp-sse-panel>
      <div class="dp-card-head">
        <div><b>Live Log Stream</b> · <span class="dp-mono">${esc(ui.activeRunId)}</span> ${statusBadge(ui.sseState)}</div>
        <div class="dp-bar-right">
          ${ui.sseLastId ? `<span class="dp-dim dp-mono">Last-Event-ID: ${esc(ui.sseLastId)}</span>` : ''}
          <button class="dp-btn" data-dp-resume-sse="${esc(ui.activeRunId)}" data-rev="${esc(it.rev)}">Reconnect</button>
        </div>
      </div>
      <div class="dp-card-body"><div class="dp-log" data-dp-sse-log>${esc(ui.sseLines.length ? ui.sseLines.join('\n') : (ui.sseState === 'streaming' ? 'Waiting for log events…' : 'No log events.'))}</div></div>
    </div>` : '';

    return shell(chrome.title, chrome.sub, `${chrome.nav}${bar}${runsList}${streamCard}`, 'ready', chrome.eyebrow);
  }

  // ── Screen 8: Locks Manager (/w/<ws>/repos/<repo>/locks) ─────────────────────────────────────────────────────
  function locksPage(ws, repo, it) {
    const m = ensureRepoMeta(repo);
    if (m.loading) return shell(repo, '', empty('Loading…'), 'loading');
    if (m.error) return failed(m.error, 'locks');
    const meta = m.meta;
    const chrome = repoChrome(ws, repo, meta, 'locks', null);
    const e = cache.locks.get(repo);
    if (!e) { loadLocks(repo); return shell(chrome.title, chrome.sub, `${chrome.nav}${empty('Loading locks…')}`, 'loading', chrome.eyebrow); }
    if (e.status === 'loading') return shell(chrome.title, chrome.sub, `${chrome.nav}${empty('Loading locks…')}`, 'loading', chrome.eyebrow);
    if (e.status === 'error') return failed(e, 'locks');

    const canWrite = tokenScopes.has('depot:write') || tokenScopes.has('depot:admin');
    const canAdmin = tokenScopes.has('depot:admin');

    const bar = `<div class="dp-bar">
      <div class="dp-bar-left"><b>File Locks</b> <span class="dp-dim">${e.locks.length} active</span></div>
      <div class="dp-bar-right">
        ${canWrite ? `<button class="dp-btn primary" data-dp-toggle-acquire-lock>${ui.acquireLockOpen ? 'Cancel' : 'Acquire lock'}</button>` : ''}
      </div>
    </div>`;

    const acquireForm = ui.acquireLockOpen ? `<form class="dp-form" data-dp-form="acquire-lock">
      <div class="dp-form-row">
        <input class="dp-input" name="paths" placeholder="File paths (comma-separated, e.g. Content/Maps/L3.umap)" required style="flex:2;min-width:240px">
        <select class="dp-select" name="branch">
          ${meta.branches.map((b) => `<option value="${esc(b.name)}">${esc(b.name)}</option>`).join('')}
        </select>
        <button type="submit" class="dp-btn primary" ${ui.busy ? 'disabled' : ''}>Lock paths</button>
      </div>
    </form>` : '';

    const rows = e.locks.map((lk) => `<tr data-dp-lock="${esc(lk.path)}">
      <td class="dp-mono">${esc(lk.path)}</td>
      <td class="dp-mono dp-dim">${esc(lk.branch)}</td>
      <td>${esc(fmtActor(lk.owner))}</td>
      <td class="dp-dim dp-hide-sm">${esc(fmtTime(lk.locked_at))}</td>
      <td>
        ${canWrite ? `<button class="dp-btn" data-dp-release-lock="${esc(lk.path)}" data-branch="${esc(lk.branch)}" ${ui.busy ? 'disabled' : ''}>Release</button>` : ''}
        ${canAdmin ? ` <button class="dp-btn danger" data-dp-force-release-lock="${esc(lk.path)}" data-branch="${esc(lk.branch)}" ${ui.busy ? 'disabled' : ''}>Force release</button>` : ''}
      </td>
    </tr>`).join('');

    const table = rows
      ? `<div class="dp-card" data-dp-locks-table><div class="dp-table-wrap"><table class="dp-table">
          <thead><tr><th>Path</th><th>Branch</th><th>Owner</th><th class="dp-hide-sm">Locked at</th><th>Actions</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div></div>`
      : empty('No active file locks in this repository.', 'data-dp-none');

    return shell(chrome.title, chrome.sub, `${chrome.nav}${bar}${acquireForm}${table}`, 'ready', chrome.eyebrow);
  }

  // ── Screen 9a: Reviews List (/w/<ws>/repos/<repo>/reviews?state=) ────────────────────────────────────────────
  function reviewsListPage(ws, repo, it) {
    const m = ensureRepoMeta(repo);
    if (m.loading) return shell(repo, '', empty('Loading…'), 'loading');
    if (m.error) return failed(m.error, 'reviews');
    const meta = m.meta;
    const stateFilter = ['open', 'merged', 'closed', 'all'].includes(it.qs.get('state')) ? it.qs.get('state') : 'open';
    const chrome = repoChrome(ws, repo, meta, 'reviews', null);
    const key = `${repo}|${stateFilter}`;
    const e = cache.reviews.get(key);
    if (!e) { loadReviews(repo, stateFilter); return shell(chrome.title, chrome.sub, `${chrome.nav}${empty('Loading reviews…')}`, 'loading', chrome.eyebrow); }
    if (e.status === 'loading') return shell(chrome.title, chrome.sub, `${chrome.nav}${empty('Loading reviews…')}`, 'loading', chrome.eyebrow);
    if (e.status === 'error') return failed(e, 'reviews');

    const canWrite = tokenScopes.has('depot:write') || tokenScopes.has('depot:admin');
    const filters = ['open', 'merged', 'closed', 'all'].map((st) => {
      const href = hostPath(ws, repo, ['reviews'], { state: st });
      return `<a class="dp-chip${stateFilter === st ? ' active' : ''}" href="${esc(href)}" data-dp-nav="${esc(href)}">${esc(st[0].toUpperCase() + st.slice(1))}</a>`;
    }).join('');

    const bar = `<div class="dp-bar">
      <div class="dp-bar-left"><div class="dp-chips">${filters}</div></div>
      <div class="dp-bar-right">
        ${canWrite ? `<button class="dp-btn primary" data-dp-toggle-create-review>${ui.createReviewOpen ? 'Cancel' : 'New review'}</button>` : ''}
      </div>
    </div>`;

    const branchOpts = meta.branches.map((b) => `<option value="${esc(b.name)}">${esc(b.name)}</option>`).join('');
    const createForm = ui.createReviewOpen ? `<form class="dp-form" data-dp-form="create-review">
      <div class="dp-form-row">
        <label class="dp-dim">Source <select class="dp-select" name="source_branch" required>${branchOpts}</select></label>
        <label class="dp-dim">Target <select class="dp-select" name="target_branch" required>${branchOpts}</select></label>
      </div>
      <input class="dp-input" name="title" placeholder="Review title (reference T-123 to auto-link XENO Tasks)" required maxlength="200">
      <textarea class="dp-textarea" name="body" placeholder="Optional description"></textarea>
      <div class="dp-form-row"><button type="submit" class="dp-btn primary" ${ui.busy ? 'disabled' : ''}>Open review</button></div>
    </form>` : '';

    const rows = e.reviews.map((rv) => {
      const href = hostPath(ws, repo, ['reviews', rv.review_id]);
      return `<tr data-dp-review="${esc(rv.review_id)}">
        <td><a class="dp-link" href="${esc(href)}" data-dp-nav="${esc(href)}"><b>#${esc(rv.number)} ${esc(rv.title || '(untitled)')}</b></a>
          <div class="dp-dim dp-mono">${esc(rv.source_branch)} → ${esc(rv.target_branch)}</div></td>
        <td>${statusBadge(rv.state)}</td>
        <td class="dp-hide-sm">${statusBadge(rv.checks || 'none')}</td>
        <td class="dp-dim dp-hide-sm">${(rv.approvals || []).length} approvals</td>
        <td class="dp-dim dp-hide-sm">${esc(fmtActor(rv.author))}</td>
      </tr>`;
    }).join('');

    const table = rows
      ? `<div class="dp-card" data-dp-reviews-list><div class="dp-table-wrap"><table class="dp-table">
          <thead><tr><th>Review</th><th>State</th><th class="dp-hide-sm">Gate CI</th><th class="dp-hide-sm">Approvals</th><th class="dp-hide-sm">Author</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div></div>`
      : empty(`No ${stateFilter === 'all' ? '' : stateFilter + ' '}reviews yet.`, 'data-dp-none');

    return shell(chrome.title, chrome.sub, `${chrome.nav}${bar}${createForm}${table}`, 'ready', chrome.eyebrow);
  }

  // ── Screen 9b: Review Detail (/w/<ws>/repos/<repo>/reviews/<review-id>) ──────────────────────────────────────
  function reviewDetailPage(ws, repo, it) {
    const m = ensureRepoMeta(repo);
    if (m.loading) return shell(repo, '', empty('Loading…'), 'loading');
    if (m.error) return failed(m.error, 'review');
    const chrome = repoChrome(ws, repo, m.meta, 'reviews', null);
    const key = `${repo}#${it.reviewId}`;
    const e = cache.review.get(key);
    if (!e) { loadReviewDetail(repo, it.reviewId); return shell(chrome.title, chrome.sub, `${chrome.nav}${empty('Loading review…')}`, 'loading', chrome.eyebrow); }
    if (e.status === 'loading') return shell(chrome.title, chrome.sub, `${chrome.nav}${empty('Loading review…')}`, 'loading', chrome.eyebrow);
    if (e.status === 'error') return failed(e, 'review');

    const rv = e.review;
    const me = meUserId();
    const isAuthor = me && rv.author && String(rv.author.id) === me;
    const alreadyApproved = me && (rv.approvals || []).some((a) => String(a.id) === me);
    const canWrite = tokenScopes.has('depot:write') || tokenScopes.has('depot:admin');
    const checksHref = hostPath(ws, repo, ['revs', rv.head_rev, 'checks']);

    const actions = rv.state === 'open' && canWrite ? `<div class="dp-bar-right">
      <button class="dp-btn" data-dp-approve-review="${esc(rv.review_id)}" ${(ui.busy || isAuthor || alreadyApproved) ? 'disabled' : ''} title="${isAuthor ? 'Authors cannot approve their own review' : alreadyApproved ? 'Already approved' : 'Approve this review'}">${alreadyApproved ? 'Approved' : 'Approve'}</button>
      <button class="dp-btn primary" data-dp-merge-review="${esc(rv.review_id)}" ${ui.busy ? 'disabled' : ''}>Merge</button>
      <button class="dp-btn danger" data-dp-close-review="${esc(rv.review_id)}" ${ui.busy ? 'disabled' : ''}>Close</button>
    </div>` : '';

    const headCard = `<div class="dp-card" data-dp-review-detail>
      <div class="dp-card-head">
        <div class="dp-bar-left">
          ${statusBadge(rv.state)}
          <b>#${esc(rv.number)} ${esc(rv.title || '(untitled)')}</b>
          <span class="dp-mono dp-dim">${esc(rv.source_branch)} → ${esc(rv.target_branch)}</span>
        </div>
        ${actions}
      </div>
      <div class="dp-card-body">
        <div class="dp-form-row" style="margin-bottom:8px">
          <span class="dp-dim">Author: <b>${esc(fmtActor(rv.author))}</b></span>
          <span class="dp-dim">Head: <a class="dp-link dp-mono" href="${esc(hostPath(ws, repo, ['revs', rv.head_rev]))}" data-dp-nav="${esc(hostPath(ws, repo, ['revs', rv.head_rev]))}">${esc(shortRev(rv.head_rev))}</a></span>
          <a class="dp-link" href="${esc(checksHref)}" data-dp-nav="${esc(checksHref)}">Gate CI: ${statusBadge(rv.checks || 'none')}</a>
          <span class="dp-dim">Approvals: ${(rv.approvals || []).length ? esc(rv.approvals.map(fmtActor).join(', ')) : 'none'}</span>
        </div>
        ${rv.body ? renderMarkdown(rv.body) : '<div class="dp-dim">No description provided.</div>'}
      </div>
    </div>`;

    const diffHtml = e.changes.length
      ? e.changes.map((c) => `<div class="dp-card" data-dp-review-change="${esc(c.path)}">
          <div class="dp-card-head">
            <div><span class="dp-badge ${c.action === 'added' ? 'ok' : c.action === 'deleted' ? 'fail' : 'info'}">${esc(c.action)}</span> <span class="dp-mono">${esc(c.path)}</span></div>
            <div class="dp-dim">${c.binary ? `Binary · ${esc(humanBytes(c.size_before))} → ${esc(humanBytes(c.size_after))}` : ''}</div>
          </div>
          ${c.patch ? renderPatch(c.patch) : (c.binary ? '<div class="dp-card-body dp-dim">Binary file changed.</div>' : '')}
        </div>`).join('')
      : `<div class="dp-card"><div class="dp-card-body dp-dim">No file changes in this review.</div></div>`;

    const commentsHtml = `<div class="dp-card" data-dp-review-comments>
      <div class="dp-card-head"><b>Comments (${e.comments.length})</b></div>
      ${e.comments.length ? e.comments.map((cm) => `<div class="dp-comment" data-dp-comment="${esc(cm.comment_id)}">
        <div class="dp-form-row" style="justify-content:space-between;margin-bottom:4px">
          <b>${esc(fmtActor(cm.author))}</b>
          <span class="dp-dim">${cm.path ? `<span class="dp-mono">${esc(cm.path)}</span> · ` : ''}${esc(fmtTime(cm.created_at))}</span>
        </div>
        <div>${renderMarkdown(cm.body)}</div>
      </div>`).join('') : '<div class="dp-card-body dp-dim">No comments yet.</div>'}
      ${canWrite ? `<form class="dp-form" style="border:0;border-top:1px solid var(--border);border-radius:0" data-dp-form="review-comment" data-review-id="${esc(rv.review_id)}">
        <textarea class="dp-textarea" name="body" placeholder="Write a comment…" required></textarea>
        <div class="dp-form-row">
          <input class="dp-input" name="path" placeholder="Optional file path" style="flex:1;min-width:160px">
          <button type="submit" class="dp-btn primary" ${ui.busy ? 'disabled' : ''}>Add comment</button>
        </div>
      </form>` : ''}
    </div>`;

    return shell(chrome.title, chrome.sub, `${chrome.nav}${headCard}${diffHtml}${commentsHtml}`, 'ready', chrome.eyebrow);
  }

  // ── top-level page router ────────────────────────────────────────────────────────────────────────────────────
  function page() {
    const s = X()?.S || {};
    const it = parse(s.item, location.search);
    if (it.bad || it.screen === 'missing') return notFound();
    const ws = it.ws || scopeWs();
    if (!ON_HOST) {
      if (ws) location.assign(HOST + hostPath(ws, it.repo, it.rest));
      return shell('Depot', '', empty('Opening Depot…'), 'leaving');
    }
    if (!ws) return shell('Depot', '', empty('Loading…'), 'loading');
    if (!it.ws) {
      queueMicrotask(() => window.XENO_ADDR?.replace?.('#/overview/p/depot/' + hostPath(ws, it.repo, it.rest).slice(1)));
    }
    if (closed) return shell('Depot', '', empty(esc(closed), 'data-dp-closed'), 'closed');
    if (it.screen !== 'checks') stopSse();

    switch (it.screen) {
      case 'list': return listPage(ws);
      case 'home': return homePage(ws, it.repo, it);
      case 'tree': return treePage(ws, it.repo, it);
      case 'blob': return blobPage(ws, it.repo, it);
      case 'revs': return revsPage(ws, it.repo, it);
      case 'rev': return revDetailPage(ws, it.repo, it);
      case 'checks': return checksPage(ws, it.repo, it);
      case 'locks': return locksPage(ws, it.repo, it);
      case 'reviews': return reviewsListPage(ws, it.repo, it);
      case 'review': return reviewDetailPage(ws, it.repo, it);
      default: return notFound();
    }
  }

  // ── interactive handlers (clicks, selects, forms) ────────────────────────────────────────────────────────────
  function currentCtx() {
    const it = parse(X()?.S?.item, location.search);
    return { it, ws: it.ws || scopeWs() };
  }

  async function runAction(fn) {
    ui.busy = true; ui.flashError = null; ui.flashNotice = null; repaint();
    try { await fn(); }
    catch (err) { ui.flashError = errOf(err).error; }
    finally { ui.busy = false; repaint(); }
  }

  document.addEventListener('click', (ev) => {
    const nav = ev.target.closest('[data-dp-nav]');
    if (nav) {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      ev.preventDefault(); ui.flashError = null; ui.flashNotice = null;
      return go(nav.dataset.dpNav || nav.getAttribute('href'));
    }
    const r = ev.target.closest('[data-dp-repo]');
    if (r) { const { ws } = currentCtx(); ui.flashError = null; ui.flashNotice = null; return go(hostPath(ws, r.dataset.dpRepo)); }
    const back = ev.target.closest('[data-dp-back]');
    if (back) { ev.preventDefault(); ui.flashError = null; ui.flashNotice = null; return go(back.getAttribute('href')); }
    const retry = ev.target.closest('[data-dp-retry]');
    if (retry) {
      const { it, ws } = currentCtx();
      const k = retry.dataset.dpRetry;
      if (k === 'list') cache.lists.delete(ws);
      else if (k === 'home') { cache.repos.delete(it.repo); cache.homes.clear(); }
      else if (k === 'tree') cache.trees.clear();
      else if (k === 'blob') cache.blobs.clear();
      else if (k === 'revs') cache.revs.clear();
      else if (k === 'rev') cache.revDetail.clear();
      else if (k === 'checks') cache.checks.clear();
      else if (k === 'locks') cache.locks.delete(it.repo);
      else if (k === 'reviews') cache.reviews.clear();
      else if (k === 'review') cache.review.clear();
      repaint(); return;
    }
    if (ev.target.closest('[data-dp-copy-link]')) {
      navigator.clipboard?.writeText?.(location.href).catch(() => {});
      ui.copied = true; repaint();
      setTimeout(() => { ui.copied = false; repaint(); }, 1500);
      return;
    }
    if (ev.target.closest('[data-dp-toggle-create-repo]')) { ui.createRepoOpen = !ui.createRepoOpen; ui.flashError = null; repaint(); return; }
    if (ev.target.closest('[data-dp-toggle-create-review]')) { ui.createReviewOpen = !ui.createReviewOpen; ui.flashError = null; repaint(); return; }
    if (ev.target.closest('[data-dp-toggle-acquire-lock]')) { ui.acquireLockOpen = !ui.acquireLockOpen; ui.flashError = null; repaint(); return; }

    const moreRevs = ev.target.closest('[data-dp-revs-more]');
    if (moreRevs) {
      const { it } = currentCtx();
      loadRevs(it.repo, moreRevs.dataset.branch || '', moreRevs.dataset.path || '', moreRevs.dataset.cursor);
      return;
    }
    const selRun = ev.target.closest('[data-dp-select-run]');
    if (selRun) {
      const { it } = currentCtx();
      startRunStream(it.repo, selRun.dataset.rev || it.rev, selRun.dataset.dpSelectRun, false);
      repaint(); return;
    }
    const resSse = ev.target.closest('[data-dp-resume-sse]');
    if (resSse) {
      const { it } = currentCtx();
      startRunStream(it.repo, resSse.dataset.rev || it.rev, resSse.dataset.dpResumeSse, true);
      repaint(); return;
    }
    const dl = ev.target.closest('[data-dp-download-blob]');
    if (dl) {
      const { it } = currentCtx();
      const rev = dl.dataset.rev || it.rev, path = dl.dataset.path || it.subPath;
      runAction(async () => {
        const blob = await api().blobGet(it.repo, rev, path);
        const url = URL.createObjectURL(new Blob([blob.bytes], { type: blob.contentType || 'application/octet-stream' }));
        const a = document.createElement('a');
        a.href = url; a.download = path.split('/').pop() || 'download';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      });
      return;
    }
    const relLk = ev.target.closest('[data-dp-release-lock]');
    if (relLk) {
      const { it } = currentCtx();
      runAction(async () => {
        await api().lockRelease(it.repo, { paths: [relLk.dataset.dpReleaseLock], branch: relLk.dataset.branch || undefined });
        cache.locks.delete(it.repo);
        ui.flashNotice = `Released lock on ${relLk.dataset.dpReleaseLock}`;
        loadLocks(it.repo);
      });
      return;
    }
    const forceLk = ev.target.closest('[data-dp-force-release-lock]');
    if (forceLk) {
      const { it } = currentCtx();
      runAction(async () => {
        await api().lockRelease(it.repo, { paths: [forceLk.dataset.dpForceReleaseLock], branch: forceLk.dataset.branch || undefined, force: true });
        cache.locks.delete(it.repo);
        ui.flashNotice = `Force-released lock on ${forceLk.dataset.dpForceReleaseLock}`;
        loadLocks(it.repo);
      });
      return;
    }
    const appRv = ev.target.closest('[data-dp-approve-review]');
    if (appRv) {
      const { it } = currentCtx();
      runAction(async () => {
        await api().reviewApprove(it.repo, appRv.dataset.dpApproveReview);
        cache.review.delete(`${it.repo}#${it.reviewId}`);
        ui.flashNotice = 'Review approved.';
        loadReviewDetail(it.repo, it.reviewId);
      });
      return;
    }
    const mrgRv = ev.target.closest('[data-dp-merge-review]');
    if (mrgRv) {
      const { it } = currentCtx();
      runAction(async () => {
        await api().reviewMerge(it.repo, mrgRv.dataset.dpMergeReview);
        cache.review.delete(`${it.repo}#${it.reviewId}`);
        cache.reviews.clear();
        cache.repos.delete(it.repo);
        ui.flashNotice = 'Review merged.';
        loadReviewDetail(it.repo, it.reviewId);
      });
      return;
    }
    const clsRv = ev.target.closest('[data-dp-close-review]');
    if (clsRv) {
      const { it } = currentCtx();
      runAction(async () => {
        await api().reviewClose(it.repo, clsRv.dataset.dpCloseReview);
        cache.review.delete(`${it.repo}#${it.reviewId}`);
        cache.reviews.clear();
        ui.flashNotice = 'Review closed.';
        loadReviewDetail(it.repo, it.reviewId);
      });
      return;
    }
  });

  document.addEventListener('change', (ev) => {
    const sel = ev.target.closest('[data-dp-branch-select]');
    if (sel) {
      const { it, ws } = currentCtx();
      if (it.repo) go(hostPath(ws, it.repo, [], { branch: sel.value }));
    }
  });

  document.addEventListener('submit', (ev) => {
    const form = ev.target.closest('[data-dp-form]');
    if (!form) return;
    ev.preventDefault();
    const kind = form.dataset.dpForm;
    const fd = new FormData(form);
    const { it, ws } = currentCtx();

    if (kind === 'create-repo') {
      const name = String(fd.get('name') || '').trim();
      const description = String(fd.get('description') || '').trim() || undefined;
      if (!name) return;
      runAction(async () => {
        const created = await api().repoCreate(ws, { name, description });
        ui.createRepoOpen = false;
        cache.lists.delete(ws);
        go(hostPath(ws, repoIdOf(created)));
      });
    } else if (kind === 'revs-filter') {
      const branch = String(fd.get('branch') || '').trim();
      const path = String(fd.get('path') || '').trim();
      go(hostPath(ws, it.repo, ['revs'], { branch: branch || undefined, path: path || undefined }));
    } else if (kind === 'acquire-lock') {
      const rawPaths = String(fd.get('paths') || '').split(/[,\n]+/).map((s) => s.trim()).filter(Boolean);
      const branch = String(fd.get('branch') || '').trim() || undefined;
      if (!rawPaths.length) return;
      runAction(async () => {
        await api().lockAcquire(it.repo, { paths: rawPaths, branch });
        ui.acquireLockOpen = false;
        cache.locks.delete(it.repo);
        ui.flashNotice = `Locked ${rawPaths.length} path${rawPaths.length === 1 ? '' : 's'}.`;
        loadLocks(it.repo);
      });
    } else if (kind === 'create-review') {
      const source_branch = String(fd.get('source_branch') || '').trim();
      const target_branch = String(fd.get('target_branch') || '').trim();
      const title = String(fd.get('title') || '').trim();
      const body = String(fd.get('body') || '').trim() || undefined;
      if (!source_branch || !target_branch || !title) return;
      runAction(async () => {
        const created = await api().reviewCreate(it.repo, { source_branch, target_branch, title, body });
        ui.createReviewOpen = false;
        cache.reviews.clear();
        go(hostPath(ws, it.repo, ['reviews', created.review_id]));
      });
    } else if (kind === 'review-comment') {
      const reviewId = form.dataset.reviewId || it.reviewId;
      const body = String(fd.get('body') || '').trim();
      const path = String(fd.get('path') || '').trim() || undefined;
      if (!body) return;
      runAction(async () => {
        await api().reviewComment(it.repo, reviewId, { body, path });
        cache.review.delete(`${it.repo}#${it.reviewId}`);
        ui.flashNotice = 'Comment added.';
        loadReviewDetail(it.repo, it.reviewId);
      });
    }
  });

  window.XENO_DEPOT = {
    page,
    parse,
    state: () => ({ token: tokenPresent, scopes: [...tokenScopes], closed: !!closed, lists: cache.lists.size, homes: cache.homes.size, repos: cache.repos.size }),
  };
})();
