/* XENO_STORAGE — XENO Storage (codename Arca): the account's files, as a drive. Corpo product, real platform API.
 *
 * One store for everything an account holds. Drive-grade file manager: folders, files, List & Grid views,
 * shared XCM right-click context menus, Details inspector pane, WAI-ARIA role="grid" keyboard navigation,
 * pagination beyond 200 items + windowed list rendering for large folders, in-place upload rows, drag-and-drop
 * move & upload, preview, sharing, versions, trash, search, and storage usage.
 *
 *   My files   /workspace/corpo/apps/storage            the top folder
 *   a folder   /workspace/corpo/apps/storage/f/<id>     by id, so a rename never breaks the address
 *   a team     /workspace/corpo/apps/storage/t/<workspace id>   that workspace's shared folders and files
 *   Recent · Starred · Shared · Trash · Usage            the sidebar views
 *   …/storage/connections[/<connection id>[/folders/<id>][/items/drive/<id>]]   Connected clouds (platform-storage-clouds.js)
 *   a file's preview                                      ?view=<source>:<id> on the page's own address
 *
 * Nothing is invented: from disk (no platform) it says it needs the platform. Spec: XENO STORAGE - SPEC.md. */
(() => {
  const P = window.XENO_PLATFORM;
  const X = () => window.XW;
  const ic = (k, cls = '') => {
    const raw = window.XW?.ic?.(k) || '';
    if (!raw) return '';
    return cls ? raw.replace('class="i"', `class="i ${cls}"`) : raw;
  };
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const VIEWS = ['Recent', 'Starred', 'Shared', 'Trash', 'Usage'];
  const PAGE_LIMIT = 200;
  const VIRTUAL_THRESHOLD = 40;
  const ROW_H = 40;
  const OVERSCAN = 10;
  const pref = (k, def) => { try { return localStorage.getItem(k) || def; } catch { return def; } };
  const savePref = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

  const S = {
    key: null, status: 'idle', folders: [], path: [], items: [], total: 0, hasMore: false, loadingMore: false,
    meter: null, largest: [], q: '', note: '', edit: null, moving: null, all: [], busy: 0,
    sel: new Set(), anchor: null, focusKey: null, preview: null, sharing: null, versions: null,
    scope: null, guest: false, teams: null,
    view: pref('xeno.storage.view', 'list') === 'grid' ? 'grid' : 'list',
    sort: ['name', 'updated', 'size'].includes(pref('xeno.storage.sort', 'name')) ? pref('xeno.storage.sort', 'name') : 'name',
    dir: pref('xeno.storage.dir', 'asc') === 'desc' ? 'desc' : 'asc',
    details: pref('xeno.storage.details', '0') === '1',
    inspect: null, // { kind: 'item' | 'folder', id: string } | null
    vStart: 0, vEnd: VIRTUAL_THRESHOLD,
  };

  const UNITS = ['bytes', 'KB', 'MB', 'GB', 'TB'];
  const size = (n) => { let v = Number(n) || 0, i = 0; while (v >= 1024 && i < UNITS.length - 1) { v /= 1024; i += 1; } return `${i === 0 ? v : v >= 100 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, '')} ${UNITS[i]}`; };
  const when = (iso) => { const d = new Date(iso); if (Number.isNaN(d.getTime())) return ''; const days = Math.floor((Date.now() - d.getTime()) / 86400000); return days < 1 ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : days < 7 ? `${days} d ago` : d.toLocaleDateString([], { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); };
  const fullDate = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }); };
  const KIND = { image: 'Images', video: 'Video', audio: 'Audio', '3d': '3D models', document: 'Documents', machine: 'Saved machines', depot: 'Depot objects' };
  const tag = (i) => { const m = String(i.mime_type || ''); const ext = (String(i.name).match(/\.([a-z0-9]{1,5})$/i) || [])[1]; return (m.startsWith('image/') ? 'IMG' : m.startsWith('video/') ? 'VID' : m.startsWith('audio/') ? 'AUD' : m === 'application/pdf' ? 'PDF' : ext ? ext.toUpperCase().slice(0, 4) : 'FILE'); };
  const glyphFor = (i) => {
    const m = String(i.mime_type || '');
    if (m.startsWith('image/')) return 'image';
    if (m.startsWith('video/')) return 'film';
    if (m === 'application/pdf' || /^text\//.test(m)) return 'doc';
    if (/\.(js|ts|tsx|jsx|py|rs|go|json|yml|yaml|sql|css|html|md)$/i.test(String(i.name || ''))) return 'code';
    return 'file';
  };
  const keyOf = (i) => `${i.source}:${(i.source === 'file' && i.file_id) || i.source_id}`;
  const isText = (i) => /^text\//.test(String(i.mime_type || '')) || /\.(txt|md|csv|json|log|xml|yml|yaml|js|ts|py|css|html|sql)$/i.test(String(i.name)) || ['application/json', 'application/xml'].includes(String(i.mime_type));
  const here = () => { const it = X()?.S?.item || ''; const f = /^f\/([0-9a-f-]{36})$/i.exec(it), t = /^t\/([0-9a-f-]{36})$/i.exec(it); return t ? { kind: 'folder', id: null, team: t[1].toLowerCase() } : f ? { kind: 'folder', id: f[1].toLowerCase() } : VIEWS.includes(it) ? { kind: it.toLowerCase() } : { kind: 'folder', id: null }; };
  const go = (item) => X()?.go?.('product', { product: 'storage', item: item || null });
  const api = (...a) => P.api(...a).catch(() => ({ ok: false, d: {} }));
  const whyNot = (r, fallback) => (r && r.d && (r.d.error || r.d.message)) || fallback;

  let paintTimers = [];
  const paint = () => {
    try { X()?.render?.(); } catch {}
    paintTimers.forEach(clearTimeout);
    paintTimers = [80, 320].map((ms) => setTimeout(() => { try { fillDoc(); bindScroll(); patchUploads(); } catch {} }, ms));
  };
  const say = (text) => { S.note = text; paint(); clearTimeout(say.t); say.t = setTimeout(() => { S.note = ''; paint(); }, 4200); };

  function sortParamFor(at) {
    if (at.kind === 'usage') return 'size';
    if (at.kind === 'recent') return 'updated';
    return S.sort;
  }
  function assetsUrl(at, offset = 0) {
    const q = S.q ? `&query=${encodeURIComponent(S.q)}` : '';
    const s = sortParamFor(at);
    const off = offset > 0 ? `&offset=${offset}` : '';
    if (at.kind === 'usage') return '/api/library/assets?sort=size&limit=8';
    if (at.kind === 'recent') return `/api/library/assets?sort=updated&limit=60${off}${q}`;
    if (at.kind === 'starred') return `/api/library/assets?view=starred&sort=${s}&limit=${PAGE_LIMIT}${off}${q}`;
    if (at.kind === 'shared') return `/api/library/assets?owned=shared&sort=${s}&limit=${PAGE_LIMIT}${off}${q}`;
    if (at.kind === 'trash') return `/api/library/assets?view=trash&sort=${s}&limit=${PAGE_LIMIT}${off}${q}`;
    if (S.q) return `/api/library/assets?sort=${s}&limit=${PAGE_LIMIT}${off}${q}`;
    if (at.team) return `/api/library/assets?folder=root&place=${at.team}&sort=${s}&limit=${PAGE_LIMIT}${off}`;
    return at.id ? `/api/library/assets?folder=${at.id}&sort=${s}&limit=${PAGE_LIMIT}${off}` : `/api/library/assets?folder=root&owned=mine&place=personal&sort=${s}&limit=${PAGE_LIMIT}${off}`;
  }
  function applyClientSort(folders, items, at) {
    const mul = S.dir === 'desc' ? -1 : 1;
    const cmpStr = (a, b) => String(a || '').localeCompare(String(b || ''), undefined, { numeric: true, sensitivity: 'base' });
    const cmpTime = (a, b) => (Date.parse(a || '') || 0) - (Date.parse(b || '') || 0);
    const sortedFolders = [...folders].sort((a, b) => {
      if (S.sort === 'updated') return mul * cmpTime(a.updated_at || a.created_at, b.updated_at || b.created_at);
      return mul * cmpStr(a.name, b.name);
    });
    const sortedItems = [...items].sort((a, b) => {
      if (S.sort === 'size') return mul * ((Number(a.size_bytes) || 0) - (Number(b.size_bytes) || 0));
      if (S.sort === 'updated') {
        const ta = at.kind === 'trash' ? a.trashed_at : a.updated_at || a.created_at;
        const tb = at.kind === 'trash' ? b.trashed_at : b.updated_at || b.created_at;
        return mul * cmpTime(ta, tb);
      }
      return mul * cmpStr(a.name, b.name);
    });
    return { folders: sortedFolders, items: sortedItems };
  }

  async function load({ fresh = false } = {}) {
    if (!P || !P.served) { S.status = 'offline'; return; }
    const at = here(), key = `${at.kind}:${at.id || at.team || ''}:${S.q}:${S.sort}:${S.dir}`;
    S.key = key;
    S.inFlightLoad = (S.inFlightLoad || 0) + 1;
    const mySeq = S.inFlightLoad;
    if (S.status !== 'ready' && !S.items.length && !S.folders.length) S.status = 'loading';
    if (S.teams === null) {
      S.teams = [];
      api('GET', '/api/workspaces').then((r) => {
        S.teams = ((r.ok && r.d.workspaces) || []).filter((w) => w.workspace_type !== 'personal').map((w) => ({ id: w.id, name: w.name }));
        paint();
      });
    }
    const bust = fresh ? `&_t=${Date.now()}` : '';
    const withBust = (u) => (bust ? `${u}${u.includes('?') ? '' : '?_'}${bust}` : u);
    const meter = api('GET', withBust('/api/library/storage'));
    let folders = { ok: true, d: { folders: [], path: [] } };
    if (at.kind === 'shared' && !S.q) folders = api('GET', withBust('/api/library/folders?shared=true'));
    else if (at.kind === 'folder' && !S.q) folders = at.team ? api('GET', withBust(`/api/library/folders?workspace=${at.team}`)) : api('GET', withBust(`/api/library/folders?parent=${at.id || 'root'}`));
    const list = api('GET', withBust(assetsUrl(at, 0)));
    const [m, f, l] = await Promise.all([meter, folders, list]);
    if (S.key !== key || mySeq !== S.inFlightLoad) return;
    if (m.ok && m.d.storage) S.meter = m.d.storage;
    if (!l.ok || f.ok === false) { S.status = f.status === 404 || (f.d && f.d.code === 'not_found') ? 'missing' : 'error'; return paint(); }
    S.scope = at.kind === 'folder' ? (f.d.workspace || at.team || null) : null;
    S.guest = at.kind === 'folder' && f.d.shared === true;
    const rawFolders = (f.d.folders || []).filter((x) => x.name !== '.xeno-store');
    S.path = f.d.path || [];
    const rawItems = at.kind === 'shared' && !S.q ? (l.d.items || []).filter((i) => !i.folder_id) : (l.d.items || []);
    const sorted = applyClientSort(rawFolders, rawItems, at);
    S.folders = sorted.folders;
    S.items = sorted.items;
    S.total = Number(l.d.total) || S.items.length;
    S.hasMore = Boolean(l.d.has_more) || (S.items.length < S.total && rawItems.length >= PAGE_LIMIT);
    S.loadingMore = false;
    S.vStart = 0; S.vEnd = VIRTUAL_THRESHOLD;
    if (at.kind === 'usage') S.largest = S.items.filter((i) => Number(i.size_bytes) > 0);
    S.sel = new Set([...S.sel].filter((k) => S.items.some((i) => keyOf(i) === k)));
    const wanted = new URLSearchParams(location.search).get('view');
    const hit = wanted && !S.preview && S.items.find((i) => keyOf(i) === wanted || `${i.source}:${i.source_id}` === wanted);
    if (hit) { S.preview = keyOf(hit); if (wanted !== S.preview) setTimeout(() => setView(S.preview), 0); }
    S.status = 'ready';
    paint();
  }

  async function loadMore() {
    if (S.loadingMore || !S.hasMore || !P || !P.served) return;
    const at = here(), key = S.key;
    S.loadingMore = true; paint();
    const r = await api('GET', assetsUrl(at, S.items.length));
    if (S.key !== key) return;
    S.loadingMore = false;
    if (!r.ok) { say(whyNot(r, 'More files could not be loaded.')); return paint(); }
    const incoming = (at.kind === 'shared' && !S.q ? (r.d.items || []).filter((i) => !i.folder_id) : (r.d.items || []));
    const seen = new Set(S.items.map(keyOf));
    const merged = [...S.items, ...incoming.filter((i) => !seen.has(keyOf(i)))];
    S.items = applyClientSort([], merged, at).items;
    S.total = Number(r.d.total) || S.items.length;
    S.hasMore = Boolean(r.d.has_more) && incoming.length > 0 && S.items.length < S.total;
    paint();
  }
  const reload = (opts = {}) => { P?.forgetReads?.(); S.key = null; return load({ fresh: true, ...opts }); };

  // ---- styles: flat, plain, small corners (3-6px), full-screen density matching XENO Files / Arca ----
  const style = () => {
    if (document.getElementById('xst-css')) return;
    const s = document.createElement('style'); s.id = 'xst-css';
    s.textContent = ''
      + '.xst{display:flex;flex-direction:column;min-height:100%;padding:14px 20px 44px;box-sizing:border-box}'
      + '.xst.xst-tb{display:flex;flex-direction:row;align-items:center;gap:6px;min-height:0;padding:0}'
      + '.xst-tb .xst-find{width:220px}'
      + '.pg-top-sep{width:1px;height:16px;background:var(--border);margin:0 10px;flex:none}'
      + '.xst-top{display:flex;align-items:center;gap:8px;min-height:34px;flex-wrap:wrap}'
      + '.xst-path{display:flex;align-items:center;gap:2px;min-width:0;flex:1;font-size:16px;font-weight:600;letter-spacing:-.015em}'
      + '.xst-path button{border:0;background:none;color:var(--muted);font:inherit;padding:3px 6px;border-radius:4px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:240px}'
      + '.xst-path button:hover,.xst-path button[data-over]{background:var(--hover);color:var(--text)}'
      + '.xst-path button:last-of-type{color:var(--text)}'
      + '.xst-path i{color:var(--dim);font-style:normal;font-weight:400}'
      + '.xst-controls{display:flex;align-items:center;gap:6px;flex:none}'
      + '.xst-seg{display:inline-flex;border:1px solid var(--border);border-radius:4px;overflow:hidden;background:var(--panel)}'
      + '.xst-seg button{height:28px;padding:0 9px;border:0;border-left:1px solid var(--border);background:none;color:var(--muted);font:inherit;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:5px}'
      + '.xst-seg button:first-child{border-left:0}'
      + '.xst-seg button:hover{color:var(--text);background:var(--hover)}'
      + '.xst-seg button[aria-pressed="true"]{background:color-mix(in srgb,var(--text) 10%,transparent);color:var(--text);font-weight:500}'
      + '.xst-seg svg,.xst-btn svg,.xst-r .ic svg,.xst-card .ic svg,.xst-more svg{width:14px;height:14px;display:block;flex:none}'
      + '.xst-find{width:220px;height:30px;padding:0 10px;border:1px solid var(--border);border-radius:4px;background:var(--control);color:var(--text);font:inherit;font-size:12.5px;outline:none}'
      + '.xst-find:focus{border-color:color-mix(in srgb,var(--text) 35%,transparent)}'
      + '.xst-btn{height:30px;padding:0 10px;border:1px solid var(--border);border-radius:4px;background:none;color:var(--text);font:inherit;font-size:12.5px;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;gap:5px}'
      + '.xst-btn:hover{background:var(--hover)}'
      + '.xst-btn[aria-pressed="true"]{background:color-mix(in srgb,var(--text) 10%,transparent);border-color:color-mix(in srgb,var(--text) 28%,transparent)}'
      + '.xst-btn.xst-go{background:var(--text);color:var(--canvas);border-color:transparent;font-weight:500}'
      + '.xst-btn.xst-go:hover{opacity:.9}'
      + '.xst-btn.xst-sm{height:26px;padding:0 8px;font-size:12px}'
      + '.xst-mini{display:flex;align-items:center;gap:8px;margin:0;white-space:nowrap;font-size:12px;color:var(--muted);border:0;background:none;padding:0;cursor:pointer;font:inherit}'
      + '.xst-mini .bar{width:130px;height:4px;border-radius:2px;background:var(--control);overflow:hidden}'
      + '.xst-mini .bar i{display:block;height:100%;background:var(--text);border-radius:2px}'
      + '.xst-mini:hover{color:var(--text)}'
      + '.xst-note{margin:10px 0 0;padding:8px 11px;border:1px solid var(--border);border-radius:4px;font-size:12.5px;color:var(--text);background:var(--panel)}'
      + '.xst-layout{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;margin-top:12px;align-items:start}'
      + '.xst-layout[data-details]{grid-template-columns:minmax(0,1fr) 296px}'
      + '.xst-main{min-width:0}'
      + '.xst-list{border:1px solid var(--border);border-radius:4px;background:var(--panel);overflow:hidden}'
      + '.xst-list[data-drop]{border-color:color-mix(in srgb,var(--text) 40%,transparent)}'
      + '.xst[data-drop]{position:relative}'
      + '.xst[data-drop]::after{content:"Drop to upload";position:absolute;inset:0;display:flex;align-items:center;justify-content:center;border:1.5px dashed color-mix(in srgb,var(--text) 45%,transparent);border-radius:4px;background:color-mix(in srgb,var(--canvas) 84%,transparent);color:var(--text);font-size:14px;pointer-events:none;z-index:5}'
      + '.xst-hd,.xst-r{display:grid;grid-template-columns:30px minmax(0,1fr) 118px 92px 34px;gap:8px;align-items:center;padding:0 12px}'
      + '.xst-hd{height:32px;font-size:11.5px;color:var(--dim);border-bottom:1px solid var(--border);user-select:none}'
      + '.xst-hd button.xst-sort{border:0;background:none;color:inherit;font:inherit;padding:2px 4px;margin-left:-4px;border-radius:3px;cursor:pointer;display:inline-flex;align-items:center;gap:4px;text-align:left}'
      + '.xst-hd button.xst-sort:hover,.xst-hd button.xst-sort[data-on]{color:var(--text)}'
      + '.xst-r{height:40px;border-top:1px solid var(--border);font-size:13px;cursor:default;user-select:none;position:relative;outline:none}'
      + '.xst-r:first-child{border-top:0}'
      + '.xst-r:hover,.xst-r[data-over]{background:var(--hover)}'
      + '.xst-r:focus-visible{box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--text) 38%,transparent);background:var(--hover)}'
      + '.xst-r[data-over]{box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--text) 42%,transparent)}'
      + '.xst-r[data-sel]{background:color-mix(in srgb,var(--text) 8%,transparent);box-shadow:inset 2px 0 0 var(--text)}'
      + '.xst-r .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:flex;align-items:center;gap:6px;min-width:0}'
      + '.xst-r .nm > span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
      + '.xst-r .nm em{font-style:normal;font-size:11px;color:var(--dim);flex:none}'
      + '.xst-r .star-dot{color:var(--text);font-size:11px;flex:none;opacity:.8}'
      + '.xst-r small{color:var(--muted);font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}'
      + '.xst-r .ic{width:24px;height:24px;border-radius:4px;background:var(--control);display:grid;place-items:center;font-size:8px;font-weight:600;letter-spacing:.02em;color:var(--muted);overflow:hidden}'
      + '.xst-r .ic.fd{background:var(--text);color:var(--canvas)}'
      + '.xst-r .ic.tm{background:none;border:1px solid var(--border);color:var(--text)}'
      + '.xst-r .ic img{width:100%;height:100%;object-fit:cover;display:block}'
      + '.xst-r .acts{position:absolute;right:40px;top:6px;display:none;gap:2px;justify-content:flex-end;background:var(--hover);padding:0 4px 0 12px;border-radius:3px}'
      + '.xst-r[data-sel] .acts{background:color-mix(in srgb,var(--text) 8%,var(--panel))}'
      + '.xst-r:hover .acts,.xst-r:has(.acts button:focus-visible) .acts{display:flex}'
      + '.xst-r:hover:has(.acts button) > small,.xst-r:has(.acts button:focus-visible) > small{visibility:hidden}'
      + '.xst-r .acts button{height:26px;padding:0 7px;border:0;border-radius:3px;background:none;color:var(--muted);font:inherit;font-size:11.5px;cursor:pointer}'
      + '.xst-r .acts button:hover{background:color-mix(in srgb,var(--text) 10%,transparent);color:var(--text)}'
      + '.xst-r .acts button[data-on]{color:var(--text)}'
      + '.xst-more{width:26px;height:26px;border:0;border-radius:4px;background:none;color:var(--muted);cursor:pointer;display:grid;place-items:center;padding:0;justify-self:end}'
      + '.xst-more:hover,.xst-more[data-menu-open]{background:color-mix(in srgb,var(--text) 10%,transparent);color:var(--text)}'
      + '.xst-r input{width:100%;height:26px;padding:0 7px;border:1px solid color-mix(in srgb,var(--text) 35%,transparent);border-radius:3px;background:var(--control);color:var(--text);font:inherit;font-size:13px;outline:none}'
      + '.xst-r.xst-up{background:rgba(255,255,255,.025)}'
      + '.xst-up-meta{display:flex;flex-direction:column;gap:3px;min-width:0}'
      + '.xst-up-bar{height:3px;border-radius:2px;background:var(--control);overflow:hidden;width:100%}'
      + '.xst-up-bar i{display:block;height:100%;background:var(--text);transition:width .16s}'
      + '.xst-sec{padding:8px 12px 5px;font-size:11px;font-weight:500;letter-spacing:.04em;text-transform:uppercase;color:var(--dim);border-top:1px solid var(--border);background:var(--panel)}'
      + '.xst-grid-wrap{display:flex;flex-direction:column;gap:12px}'
      + '.xst-grid-sec{font-size:11px;font-weight:500;letter-spacing:.04em;text-transform:uppercase;color:var(--dim);margin:2px 0 -4px}'
      + '.xst-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(172px,1fr));gap:8px}'
      + '.xst-card{border:1px solid var(--border);border-radius:4px;background:var(--panel);overflow:hidden;display:flex;flex-direction:column;cursor:default;user-select:none;position:relative;outline:none}'
      + '.xst-card:hover,.xst-card[data-over]{background:var(--hover);border-color:color-mix(in srgb,var(--text) 24%,transparent)}'
      + '.xst-card:focus-visible{box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--text) 42%,transparent)}'
      + '.xst-card[data-sel]{background:color-mix(in srgb,var(--text) 8%,transparent);border-color:color-mix(in srgb,var(--text) 40%,transparent)}'
      + '.xst-card.fd{flex-direction:row;align-items:center;gap:8px;padding:8px 10px;height:44px;box-sizing:border-box}'
      + '.xst-card.fd .ic{width:24px;height:24px;border-radius:4px;background:var(--text);color:var(--canvas);display:grid;place-items:center;flex:none}'
      + '.xst-card.fd .ic.tm{background:none;border:1px solid var(--border);color:var(--text)}'
      + '.xst-card.fd .meta{min-width:0;flex:1;display:flex;flex-direction:column;gap:1px}'
      + '.xst-card.fd .nm{font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
      + '.xst-card.fd small{font-size:11px;color:var(--muted)}'
      + '.xst-card .thumb{height:108px;background:var(--control);display:grid;place-items:center;position:relative;overflow:hidden;border-bottom:1px solid var(--border)}'
      + '.xst-card .thumb img{width:100%;height:100%;object-fit:cover;display:block}'
      + '.xst-card .thumb .badge{display:flex;flex-direction:column;align-items:center;gap:4px;color:var(--muted);font-size:10px;font-weight:600;letter-spacing:.05em}'
      + '.xst-card .thumb .badge svg{width:22px;height:22px;opacity:.75}'
      + '.xst-card .foot{padding:7px 8px 8px;display:grid;grid-template-columns:minmax(0,1fr) 24px;gap:2px 4px;align-items:center}'
      + '.xst-card .foot .nm{font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
      + '.xst-card .foot small{grid-column:1/3;font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
      + '.xst-card input{width:100%;height:24px;padding:0 6px;border:1px solid rgba(255,255,255,.32);border-radius:3px;background:var(--control);color:var(--text);font:inherit;font-size:12.5px;outline:none}'
      + '.xst-inspector{border:1px solid var(--border);border-radius:4px;background:var(--panel);padding:14px;display:flex;flex-direction:column;gap:12px;position:sticky;top:12px}'
      + '.xst-ins-h{display:flex;align-items:center;gap:8px}'
      + '.xst-ins-h b{flex:1;min-width:0;font-size:13.5px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
      + '.xst-ins-pv{height:140px;border:1px solid var(--border);border-radius:4px;background:var(--control);display:grid;place-items:center;overflow:hidden;color:var(--muted)}'
      + '.xst-ins-pv img{width:100%;height:100%;object-fit:contain;display:block}'
      + '.xst-ins-pv svg{width:30px;height:30px;opacity:.7}'
      + '.xst-ins-dl{margin:0;display:grid;grid-template-columns:86px minmax(0,1fr);gap:6px 10px;font-size:12px}'
      + '.xst-ins-dl dt{color:var(--dim)}'
      + '.xst-ins-dl dd{margin:0;color:var(--text);word-break:break-word}'
      + '.xst-ins-dl dd.mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;color:var(--muted)}'
      + '.xst-ins-acts{display:flex;flex-wrap:wrap;gap:6px;padding-top:6px;border-top:1px solid var(--border)}'
      + '.xst-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 12px;border-top:1px solid var(--border);font-size:12px;color:var(--muted);background:var(--panel)}'
      + '.xst-bulk{display:flex;align-items:center;gap:6px;margin-top:10px;padding:7px 10px 7px 12px;border:1px solid rgba(255,255,255,.22);border-radius:4px;background:var(--elevated,var(--panel));font-size:12.5px;flex-wrap:wrap}'
      + '.xst-bulk b{font-weight:500;margin-right:auto}'
      + '.xst-share{margin-top:10px;padding:12px 14px;border:1px solid var(--border);border-radius:4px;background:var(--panel)}'
      + '.xst-share h3{margin:0 0 8px;font-size:13.5px;font-weight:600}'
      + '.xst-share .line{display:flex;gap:6px;align-items:center;margin-top:8px;flex-wrap:wrap}'
      + '.xst-share input,.xst-share select{height:30px;padding:0 9px;border:1px solid var(--border);border-radius:4px;background:var(--control);color:var(--text);font:inherit;font-size:12.5px;outline:none}'
      + '.xst-share input{flex:1;min-width:160px}'
      + '.xst-share .who{display:flex;align-items:center;gap:8px;padding:7px 0;border-top:1px solid var(--border);font-size:12.5px}'
      + '.xst-share .who span{flex:1}.xst-share .who small{color:var(--muted)}'
      + '.xst-share .url{font-size:12px;color:var(--muted);word-break:break-all;margin-top:8px}'
      + '.xst-pv{position:fixed;inset:0;z-index:900;display:grid;grid-template-rows:auto 1fr;background:rgba(8,8,8,.94);animation:xst-in .14s ease-out}'
      + '@keyframes xst-in{from{opacity:0}to{opacity:1}}'
      + '.xst-pv header{display:flex;align-items:center;gap:8px;padding:10px 16px;border-bottom:1px solid var(--border)}'
      + '.xst-pv header b{flex:1;font-size:13.5px;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
      + '.xst-pv header small{color:var(--muted);font-size:12px}'
      + '.xst-pv .stage{display:grid;place-items:center;min-height:0;padding:16px 56px 24px;position:relative}'
      + '.xst-pv .stage img,.xst-pv .stage video{max-width:100%;max-height:calc(100vh - 104px);border-radius:4px;object-fit:contain}'
      + '.xst-pv .stage audio{width:min(520px,90%)}'
      + '.xst-pv .none{text-align:center;color:var(--muted);font-size:13px}'
      + '.xst-pv .none b{display:block;color:var(--text);font-size:15px;font-weight:500;margin:12px 0 6px}'
      + '.xst-pv .none .big{width:76px;height:76px;margin:0 auto;border-radius:6px;background:var(--control);display:grid;place-items:center;font-size:14px;font-weight:600;color:var(--muted)}'
      + '.xst-pv .doc{width:min(1000px,100%);height:calc(100vh - 104px);border:1px solid var(--border);border-radius:4px;background:var(--panel);overflow:auto;display:grid}'
      + '.xst-pv .doc embed{width:100%;height:100%;border:0}'
      + '.xst-pv .doc pre{margin:0;padding:16px 18px;font:12.5px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:var(--text);white-space:pre-wrap;word-break:break-word;align-self:start}'
      + '.xst-pv .nav{position:absolute;top:50%;width:36px;height:52px;margin-top:-26px;border:1px solid var(--border);border-radius:4px;background:var(--panel);color:var(--text);font:inherit;font-size:18px;cursor:pointer}'
      + '.xst-pv .nav:hover{background:var(--elevated,var(--hover))}'
      + '.xst-pv .nav.prev{left:10px}.xst-pv .nav.next{right:10px}'
      + '.xst-empty{padding:48px 20px;text-align:center;color:var(--muted);font-size:13px}'
      + '.xst-empty b{display:block;color:var(--text);font-size:14.5px;font-weight:500;margin-bottom:6px}'
      + '.xst-move{margin-top:10px;padding:12px;border:1px solid var(--border);border-radius:4px;background:var(--panel)}'
      + '.xst-move p{margin:0 0 8px;font-size:12.5px;color:var(--muted)}.xst-move div{display:flex;flex-wrap:wrap;gap:6px}'
      + '.xst-meter{margin:14px 0 0;padding:18px;border:1px solid var(--border);border-radius:4px;background:var(--panel)}'
      + '.xst-nums{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}'
      + '.xst-nums b{font-size:28px;font-weight:600;letter-spacing:-.02em}.xst-nums span{color:var(--muted);font-size:13.5px}.xst-nums em{margin-left:auto;font-style:normal;color:var(--muted);font-size:12.5px}'
      + '.xst-bar{display:flex;height:8px;margin-top:14px;border-radius:3px;overflow:hidden;background:var(--control)}.xst-bar i{display:block;height:100%;min-width:2px}'
      + '.xst-p{margin:12px 0 0;font-size:12.5px;color:var(--muted)}.xst-h{margin:22px 0 6px;font-size:11.5px;text-transform:uppercase;letter-spacing:.04em;color:var(--dim)}'
      + '.xst-k{display:grid;grid-template-columns:12px 1fr auto auto;gap:12px;align-items:center;padding:10px 14px;border-top:1px solid var(--border);font-size:13px}'
      + '.xst-k:first-child{border-top:0}.xst-k .sw{width:10px;height:10px;border-radius:2px}.xst-k small{color:var(--muted);font-size:12px}.xst-k b{font-weight:500;font-variant-numeric:tabular-nums}'
      + '@media (max-width:860px){.xst{padding:12px 12px 44px}.xst-layout[data-details]{grid-template-columns:minmax(0,1fr)}.xst-inspector{position:static}.xst-hd,.xst-r{grid-template-columns:28px minmax(0,1fr) 82px 30px}.xst-hd>:nth-child(3),.xst-r>:nth-child(3){display:none}.xst-tb .xst-find{width:130px}}'
      + '@media (max-width:560px){.xst-mini{display:none}.xst-tb [data-xst="upload-folder"],.xst-tb [data-xst="new"]{display:none}.xst-tb .xst-find{width:140px}}';
    document.head.appendChild(s);
  };

  const SHADES = ['var(--text)', '#bdbdbd', '#8f8f8f', '#6b6b6b', '#4c4c4c'];
  const mini = () => {
    const m = S.meter; if (!m) return '';
    const lim = m.allowanceBytes;
    return `<button type="button" class="xst-mini" data-xst="usage" title="See what is using your storage"><span class="bar"><i style="width:${lim ? Math.min(100, Math.max(1, (m.usedBytes / lim) * 100)) : 0}%"></i></span>${esc(size(m.usedBytes))}${lim === null ? ' used' : ` of ${esc(size(lim))} used`}${m.full ? ' · full' : ''}</button>`;
  };

  function usage() {
    const m = S.meter; if (!m) return '<div class="xst-empty" role="status">Reading your storage</div>';
    const lim = m.allowanceBytes, kinds = m.byKind || [], total = lim ?? Math.max(m.usedBytes, 1), pct = lim ? Math.min(100, (m.usedBytes / lim) * 100) : 0;
    const note = m.full ? 'Your storage is full. New uploads are refused until you free some space or change your plan. Nothing is deleted, and everything you have stays readable.' : lim === null ? 'This account has no storage limit.' : `${size(m.remainingBytes)} free. Generated results are always kept, even if the account is full.`;
    const pools = Array.isArray(m.pools) && m.pools.length ? `<div class="xst-h">Workspace pools</div><div class="xst-list">${m.pools.map((p) => `<div class="xst-k"><span class="sw" style="background:var(--text)"></span><span>${esc(p.name)}</span><small>${esc(p.role || 'member')}</small><b>${esc(size(p.usedBytes))} / ${p.allowanceBytes === null ? 'Unlimited' : esc(size(p.allowanceBytes))}</b></div>`).join('')}</div>` : '';
    return `<div class="xst-meter"><div class="xst-nums"><b>${esc(size(m.usedBytes))}</b><span>${lim === null ? 'used' : `of ${esc(size(lim))} used`}</span><em>${m.files} ${m.files === 1 ? 'file' : 'files'}${lim ? ` · ${pct < 0.1 && m.usedBytes ? '<0.1' : pct.toFixed(pct < 10 ? 1 : 0)}%` : ''}</em></div>
      <div class="xst-bar">${kinds.map((k, i) => `<i style="width:${Math.max(0.4, (k.bytes / total) * 100)}%;background:${SHADES[i % SHADES.length]}"></i>`).join('')}</div><p class="xst-p">${esc(note)}</p></div>
      <div class="xst-h">What is using it</div><div class="xst-list">${kinds.length ? kinds.map((k, i) => `<div class="xst-k"><span class="sw" style="background:${SHADES[i % SHADES.length]}"></span><span>${esc(KIND[k.kind] || k.kind)}</span><small>${k.files} ${k.files === 1 ? 'file' : 'files'}</small><b>${esc(size(k.bytes))}</b></div>`).join('') : '<div class="xst-k"><span></span><span>Nothing stored yet</span><small></small><b></b></div>'}${m.trashBytes > 0 ? `<div class="xst-k"><span></span><span>In the trash</span><small>counts until it is deleted for good</small><b>${esc(size(m.trashBytes))}</b></div>` : ''}</div>
      ${pools}
      ${S.largest.length ? `<div class="xst-h">Largest files</div><div class="xst-list">${S.largest.map((f) => `<div class="xst-k"><span></span><span>${esc(f.name)}</span><small></small><b>${esc(size(f.size_bytes))}</b></div>`).join('')}</div>` : ''}`;
  }

  // ---- in-place upload rows (live progress inside the active folder) ----
  const U = () => window.XENO_STORAGE_UPLOADS;
  function uploadsHere(at) {
    if (!U() || at.kind !== 'folder' || S.q) return [];
    const curFolder = at.id || null, curWs = S.scope || null, now = Date.now();
    const listedIds = new Set(S.items.flatMap((i) => [i.source_id, i.file_id, i.asset_id].filter(Boolean)));
    return U().jobs().filter((j) => {
      if ((j.folder || null) !== curFolder || (j.workspace || null) !== curWs) return false;
      if (['queued', 'starting', 'uploading', 'checking', 'conflict', 'failed'].includes(j.state)) return true;
      // Keep newly completed uploads visible until the refreshed folder list actually contains them (fixes T-84 disappear flash)
      if (j.state === 'done' && now - (j.finished || 0) < 10000) {
        const landed = (j.fileId && listedIds.has(j.fileId)) || (j.logicalFileId && listedIds.has(j.logicalFileId));
        return !landed;
      }
      return false;
    });
  }
  function uploadRowHTML(j, grid) {
    const pct = j.state === 'checking' || j.state === 'done' ? 100 : j.size ? Math.min(100, Math.round((100 * Math.min(j.sent, j.size)) / j.size)) : 0;
    const label = j.state === 'done' ? 'Added · refreshing…'
      : j.state === 'checking' ? 'Checking…'
      : j.state === 'conflict' ? 'Name conflict — choose in uploads'
      : j.state === 'failed' ? (j.error || 'Upload failed')
      : j.state === 'queued' || j.state === 'starting' ? 'Queued…'
      : `${pct}% · ${size(j.sent)} / ${size(j.size)}${j.rate > 0 ? ` · ${size(j.rate)}/s` : ''}`;
    const btn = ['queued', 'starting', 'uploading'].includes(j.state)
      ? `<button type="button" class="xst-btn xst-sm" data-xst="up-cancel" data-id="${j.id}">Cancel</button>`
      : j.state === 'failed' ? `<button type="button" class="xst-btn xst-sm" data-xst="up-retry" data-id="${j.id}">Retry</button>` : '';
    if (grid) {
      return `<div class="xst-card xst-up" role="gridcell" data-xst-up="${j.id}"><div class="thumb"><div class="badge">${ic('upload')}<span>${j.state === 'done' ? 'ADDED' : j.state === 'checking' ? 'SCAN' : `${pct}%`}</span></div></div><div class="foot"><span class="nm" title="${esc(j.name)}">${esc(j.name)}</span>${btn}<small>${esc(label)}</small><div class="xst-up-bar" style="grid-column:1/3;margin-top:4px"><i style="width:${pct}%"></i></div></div></div>`;
    }
    return `<div class="xst-r xst-up" role="row" data-xst-up="${j.id}"><span class="ic" role="gridcell">${ic('upload') || 'UP'}</span><div class="xst-up-meta" role="gridcell"><span class="nm" title="${esc(j.name)}"><span>${esc(j.name)}</span><em>${esc(label)}</em></span><span class="xst-up-bar"><i style="width:${pct}%"></i></span></div><small role="gridcell">${j.state === 'done' ? 'Added' : j.state === 'checking' ? 'Checking' : `${pct}%`}</small><small role="gridcell">${esc(size(j.size))}</small><span role="gridcell" style="justify-self:end">${btn}</span></div>`;
  }
  function patchUploads() {
    const hosts = document.querySelectorAll('.xst [data-xst-uploads]');
    const host = hosts[hosts.length - 1];
    if (!host) return;
    const at = here(), jobs = uploadsHere(at);
    const grid = host.dataset.xstUploads === 'grid';
    host.innerHTML = jobs.map((j) => uploadRowHTML(j, grid)).join('');
    host.hidden = jobs.length === 0;
    const listWrap = host.closest('[data-xst-list]');
    const empty = listWrap?.querySelector('.xst-empty');
    if (empty) empty.hidden = jobs.length > 0;
  }

  // ---- rendering rows / cards (with WAI-ARIA role="grid" and list windowing) ----
  const editing = (kind, id) => S.edit && S.edit.kind === kind && S.edit.id === id;
  const pic = (i, trash) => (!trash && i.asset_id && /^image\/(jpeg|png|gif|webp)$/.test(String(i.mime_type))
    ? `<img src="/api/library/assets/${esc(i.asset_id)}/content?variant=thumbnail" alt="" loading="lazy" decoding="async">`
    : (ic(glyphFor(i)) || esc(tag(i))));
  const folderRowHTML = (f, guestFolders) => `<div class="xst-r" role="row" data-xst-folder="${f.id}" data-xst-key="folder:${f.id}" draggable="true" tabindex="0"><span class="ic fd" role="gridcell">${ic('folder') || 'DIR'}</span><span class="nm" role="gridcell">${editing('folder', f.id) ? `<input data-xst-name value="${esc(f.name)}" aria-label="Folder name">` : `<span title="${esc(f.name)}">${esc(f.name)}</span>`}</span><small role="gridcell">${f.owner ? `from ${esc(f.owner)}` : Number.isFinite(f.items + f.folders) ? `${f.items + f.folders} ${f.items + f.folders === 1 ? 'item' : 'items'}` : ''}</small><small role="gridcell">—</small><span role="gridcell" style="display:contents"><span class="acts">${guestFolders ? '' : `<button type="button" data-xst="rename">Rename</button><button type="button" data-xst="move">Move</button>${S.scope ? '' : '<button type="button" data-xst="share">Share</button>'}<button type="button" data-xst="remove">Delete</button>`}</span><button type="button" class="xst-more" data-xst="menu" aria-label="Actions for ${esc(f.name)}" aria-haspopup="menu">${ic('more') || '⋯'}</button></span></div>`;
  const fileRowHTML = (i, trash) => {
    const k = keyOf(i);
    return `<div class="xst-r" role="row" data-xst-item="${esc(k)}" data-xst-key="${esc(k)}" data-xst-rev="${esc(i.source_id)}"${S.sel.has(k) ? ' data-sel aria-selected="true"' : ' aria-selected="false"'} draggable="${trash ? 'false' : 'true'}" tabindex="0"><span class="ic" role="gridcell">${pic(i, trash)}</span><span class="nm" role="gridcell">${editing('item', i.source_id) ? `<input data-xst-name value="${esc(i.name)}" aria-label="File name">` : `<span title="${esc(i.name)}">${esc(i.name)}</span>${i.starred ? '<span class="star-dot" title="Starred">★</span>' : ''}${i.shared && i.mine !== false ? '<em>Shared</em>' : ''}${i.mine === false ? `<em>Shared with you${i.shared_role === 'editor' ? ' · can edit' : ''}</em>` : ''}`}</span><small role="gridcell">${esc(when(trash ? i.trashed_at : i.updated_at || i.created_at))}</small><small role="gridcell">${Number(i.size_bytes) ? esc(size(i.size_bytes)) : '—'}</small><span role="gridcell" style="display:contents"><span class="acts">${trash
      ? '<button type="button" data-xst="restore">Restore</button><button type="button" data-xst="purge">Delete forever</button>'
      : `<button type="button" data-xst="star"${i.starred ? ' data-on' : ''}>${i.starred ? 'Starred' : 'Star'}</button>${i.mine === false && i.shared_role !== 'editor' ? '' : '<button type="button" data-xst="rename">Rename</button>'}${i.mine === false ? '' : '<button type="button" data-xst="move">Move</button>'}${i.mine !== false && i.source === 'file' ? '<button type="button" data-xst="share">Share</button>' : ''}${i.asset_id ? '<button type="button" data-xst="download">Download</button>' : ''}`}</span><button type="button" class="xst-more" data-xst="menu" aria-label="Actions for ${esc(i.name)}" aria-haspopup="menu">${ic('more') || '⋯'}</button></span></div>`;
  };
  const folderCardHTML = (f) => `<div class="xst-card fd" role="gridcell" data-xst-folder="${f.id}" data-xst-key="folder:${f.id}" draggable="true" tabindex="0"><span class="ic">${ic('folder') || 'DIR'}</span><div class="meta">${editing('folder', f.id) ? `<input data-xst-name value="${esc(f.name)}" aria-label="Folder name">` : `<span class="nm" title="${esc(f.name)}">${esc(f.name)}</span>`}<small>${f.owner ? `from ${esc(f.owner)}` : Number.isFinite(f.items + f.folders) ? `${f.items + f.folders} ${f.items + f.folders === 1 ? 'item' : 'items'}` : 'Folder'}</small></div><button type="button" class="xst-more" data-xst="menu" aria-label="Actions for ${esc(f.name)}" aria-haspopup="menu">${ic('more') || '⋯'}</button></div>`;
  const fileCardHTML = (i, trash) => {
    const k = keyOf(i);
    const hasImg = !trash && i.asset_id && /^image\/(jpeg|png|gif|webp)$/.test(String(i.mime_type));
    const thumb = hasImg
      ? `<img src="/api/library/assets/${esc(i.asset_id)}/content?variant=thumbnail" alt="" loading="lazy" decoding="async">`
      : `<div class="badge">${ic(glyphFor(i))}<span>${esc(tag(i))}</span></div>`;
    return `<div class="xst-card" role="gridcell" data-xst-item="${esc(k)}" data-xst-key="${esc(k)}" data-xst-rev="${esc(i.source_id)}"${S.sel.has(k) ? ' data-sel aria-selected="true"' : ' aria-selected="false"'} draggable="${trash ? 'false' : 'true'}" tabindex="0"><div class="thumb">${thumb}</div><div class="foot">${editing('item', i.source_id) ? `<input data-xst-name value="${esc(i.name)}" aria-label="File name">` : `<span class="nm" title="${esc(i.name)}">${i.starred ? '★ ' : ''}${esc(i.name)}</span>`}<button type="button" class="xst-more" data-xst="menu" aria-label="Actions for ${esc(i.name)}" aria-haspopup="menu">${ic('more') || '⋯'}</button><small>${Number(i.size_bytes) ? esc(size(i.size_bytes)) : esc(tag(i))} · ${esc(when(trash ? i.trashed_at : i.updated_at || i.created_at))}</small></div></div>`;
  };

  function sortIndicator(col) { return S.sort === col ? (S.dir === 'asc' ? ' ↑' : ' ↓') : ''; }
  function ariaSort(col) { return S.sort === col ? (S.dir === 'asc' ? 'ascending' : 'descending') : 'none'; }

  function renderEntries(at) {
    const trash = at.kind === 'trash', inFolder = at.kind === 'folder' && !S.q;
    const guestFolders = at.kind === 'shared' || S.guest;
    const showFolders = inFolder || (at.kind === 'shared' && !S.q);
    const folders = showFolders ? S.folders : [];
    const teams = inFolder && !at.id && !at.team && (S.teams || []).length ? S.teams : [];
    const ups = uploadsHere(at);
    const fresh = S.edit && S.edit.kind === 'new';

    if (!folders.length && !S.items.length && !fresh && !teams.length && !ups.length) {
      return `<div class="xst-list" data-xst-list><div data-xst-uploads="${S.view}" hidden></div><div class="xst-empty"><b>${S.q ? 'Nothing matches' : trash ? 'The trash is empty' : at.kind === 'starred' ? 'Nothing starred yet' : at.kind === 'shared' ? 'Nothing has been shared with you' : at.kind === 'recent' ? 'Nothing here yet' : 'This folder is empty'}</b>${S.q ? 'Try another word.' : trash ? 'Deleted files stay here for 30 days, then they are gone for good.' : inFolder ? 'Drop files or folders here, right-click for actions, or use Upload.' : ''}</div></div>`;
    }

    const foot = (S.hasMore || S.total > S.items.length || S.items.length > VIRTUAL_THRESHOLD)
      ? `<div class="xst-foot"><span>Showing ${S.items.length} of ${Math.max(S.total, S.items.length)} ${Math.max(S.total, S.items.length) === 1 ? 'file' : 'files'}</span>${S.hasMore ? `<button type="button" class="xst-btn xst-sm" data-xst="load-more"${S.loadingMore ? ' disabled' : ''}>${S.loadingMore ? 'Loading…' : 'Load more'}</button>` : ''}</div>`
      : '';

    if (S.view === 'grid') {
      const freshCard = fresh ? `<div class="xst-card fd"><span class="ic">${ic('folder') || 'DIR'}</span><div class="meta"><input data-xst-name value="" placeholder="Folder name" aria-label="New folder name"></div></div>` : '';
      const upSec = `<div class="xst-grid" data-xst-uploads="grid"${ups.length ? '' : ' hidden'}>${ups.map((j) => uploadRowHTML(j, true)).join('')}</div>`;
      const fSec = (folders.length || fresh) ? `<div class="xst-grid-sec">Folders</div><div class="xst-grid" role="row">${freshCard}${folders.map(folderCardHTML).join('')}</div>` : '';
      const iSec = S.items.length ? `<div class="xst-grid-sec">Files</div><div class="xst-grid" role="row">${S.items.map((i) => fileCardHTML(i, trash)).join('')}</div>` : '';
      const tSec = teams.length ? `<div class="xst-grid-sec">Teams</div><div class="xst-grid" role="row">${teams.map((t) => `<div class="xst-card fd" role="gridcell" data-xst-team="${t.id}" data-xst-key="team:${t.id}" tabindex="0"><span class="ic tm">${ic('people') || 'TM'}</span><div class="meta"><span class="nm">${esc(t.name)}</span><small>Shared folders</small></div></div>`).join('')}</div>` : '';
      return `<div class="xst-grid-wrap" role="grid" aria-label="Storage items" data-xst-list data-xst-grid="grid">${upSec}${fSec}${iSec}${tSec}${foot ? `<div class="xst-list">${foot}</div>` : ''}</div>`;
    }

    // List view (with virtualised windowing when total rows exceed VIRTUAL_THRESHOLD)
    const freshRow = fresh ? `<div class="xst-r" role="row"><span class="ic fd" role="gridcell">${ic('folder') || 'DIR'}</span><span class="nm" role="gridcell"><input data-xst-name value="" placeholder="Folder name" aria-label="New folder name"></span><small role="gridcell"></small><small role="gridcell"></small><span role="gridcell"></span></div>` : '';
    const allRows = [
      ...folders.map((f) => ({ kind: 'folder', data: f })),
      ...S.items.map((i) => ({ kind: 'item', data: i })),
    ];
    const virtual = allRows.length > VIRTUAL_THRESHOLD;
    let bodyHTML;
    if (virtual) {
      const start = Math.max(0, Math.min(S.vStart, Math.max(0, allRows.length - 1)));
      const end = Math.min(allRows.length, Math.max(start + 40, S.vEnd));
      const slice = allRows.slice(start, end).map((e) => e.kind === 'folder' ? folderRowHTML(e.data, guestFolders) : fileRowHTML(e.data, trash)).join('');
      const topPad = start * ROW_H, botPad = Math.max(0, (allRows.length - end) * ROW_H);
      bodyHTML = `<div data-xst-vlist data-total="${allRows.length}" style="padding-top:${topPad}px;padding-bottom:${botPad}px">${slice}</div>`;
    } else {
      bodyHTML = allRows.map((e) => e.kind === 'folder' ? folderRowHTML(e.data, guestFolders) : fileRowHTML(e.data, trash)).join('');
    }
    const teamHTML = teams.length ? `<div class="xst-sec">Teams</div>${teams.map((t) => `<div class="xst-r" role="row" data-xst-team="${t.id}" data-xst-key="team:${t.id}" tabindex="0"><span class="ic tm" role="gridcell">${ic('people') || 'TM'}</span><span class="nm" role="gridcell"><span>${esc(t.name)}</span></span><small role="gridcell">Shared folders</small><small role="gridcell">—</small><span role="gridcell"></span></div>`).join('')}` : '';
    const hd = `<div class="xst-hd" role="row"><span role="columnheader"></span><span role="columnheader" aria-sort="${ariaSort('name')}"><button type="button" class="xst-sort" data-xst="sort" data-col="name"${S.sort === 'name' ? ' data-on' : ''}>Name${sortIndicator('name')}</button></span><span role="columnheader" aria-sort="${ariaSort('updated')}"><button type="button" class="xst-sort" data-xst="sort" data-col="updated"${S.sort === 'updated' ? ' data-on' : ''}>${trash ? 'Deleted' : 'Changed'}${sortIndicator('updated')}</button></span><span role="columnheader" aria-sort="${ariaSort('size')}"><button type="button" class="xst-sort" data-xst="sort" data-col="size"${S.sort === 'size' ? ' data-on' : ''}>Size${sortIndicator('size')}</button></span><span role="columnheader"></span></div>`;
    return `<div class="xst-list" role="grid" aria-label="Storage files" aria-rowcount="${allRows.length}" data-xst-list data-xst-grid="list">${hd}<div data-xst-uploads="list"${ups.length ? '' : ' hidden'}>${ups.map((j) => uploadRowHTML(j, false)).join('')}</div>${freshRow}${bodyHTML}${teamHTML}${foot}</div>`;
  }

  // ---- Details / Properties inspector pane ----
  function inspectedTarget(at) {
    if (S.sel.size === 1) {
      const k = [...S.sel][0];
      const item = S.items.find((i) => keyOf(i) === k);
      if (item) return { kind: 'item', row: item };
    }
    if (S.inspect) {
      if (S.inspect.kind === 'folder') {
        const f = S.folders.find((x) => x.id === S.inspect.id);
        if (f) return { kind: 'folder', row: f };
      }
      if (S.inspect.kind === 'item') {
        const item = S.items.find((i) => keyOf(i) === S.inspect.id);
        if (item) return { kind: 'item', row: item };
      }
    }
    return { kind: 'location', at };
  }
  function inspectorHTML(at) {
    if (!S.details || at.kind === 'usage') return '';
    const t = inspectedTarget(at);
    const trash = at.kind === 'trash';
    const crumbPath = ['My files', ...S.path.map((p) => p.name)].join(' / ');
    if (t.kind === 'item') {
      const i = t.row;
      const hasImg = !trash && i.asset_id && /^image\/(jpeg|png|gif|webp)$/.test(String(i.mime_type));
      const pv = hasImg
        ? `<img src="/api/library/assets/${esc(i.asset_id)}/content?variant=thumbnail" alt="${esc(i.name)}">`
        : (ic(glyphFor(i)) || `<span>${esc(tag(i))}</span>`);
      const access = i.mine === false ? `Shared with you (${i.shared_role === 'editor' ? 'can edit' : 'can view'})` : i.shared ? 'Shared' : 'Private';
      return `<aside class="xst-inspector" aria-label="Details" data-xst-inspector>
        <div class="xst-ins-h"><b>${esc(i.name)}</b><button type="button" class="xst-btn xst-sm" data-xst="details-toggle" aria-label="Close details">×</button></div>
        <div class="xst-ins-pv">${pv}</div>
        <dl class="xst-ins-dl">
          <dt>Type</dt><dd>${esc(i.mime_type || tag(i))}</dd>
          <dt>Size</dt><dd>${Number(i.size_bytes) ? esc(size(i.size_bytes)) : '—'}</dd>
          <dt>${trash ? 'Deleted' : 'Modified'}</dt><dd>${esc(fullDate(trash ? i.trashed_at : i.updated_at || i.created_at))}</dd>
          <dt>Created</dt><dd>${esc(fullDate(i.created_at))}</dd>
          <dt>Location</dt><dd>${esc(crumbPath)}</dd>
          <dt>Access</dt><dd>${esc(access)}</dd>
          <dt>File ID</dt><dd class="mono">${esc((i.source === 'file' && i.file_id) || i.source_id)}</dd>
        </dl>
        <div class="xst-ins-acts">${trash
          ? `<button type="button" class="xst-btn xst-sm" data-xst="ins-restore">Restore</button>`
          : `<button type="button" class="xst-btn xst-sm xst-go" data-xst="ins-open">Open</button>${i.asset_id ? '<button type="button" class="xst-btn xst-sm" data-xst="ins-download">Download</button>' : ''}${i.mine !== false && i.source === 'file' ? '<button type="button" class="xst-btn xst-sm" data-xst="ins-share">Share</button><button type="button" class="xst-btn xst-sm" data-xst="ins-versions">Versions</button>' : ''}${i.mine === false ? '' : '<button type="button" class="xst-btn xst-sm" data-xst="ins-rename">Rename</button><button type="button" class="xst-btn xst-sm" data-xst="ins-move">Move</button><button type="button" class="xst-btn xst-sm" data-xst="ins-trash">Trash</button>'}`}</div>
      </aside>`;
    }
    if (t.kind === 'folder') {
      const f = t.row;
      return `<aside class="xst-inspector" aria-label="Details" data-xst-inspector>
        <div class="xst-ins-h"><b>${esc(f.name)}</b><button type="button" class="xst-btn xst-sm" data-xst="details-toggle" aria-label="Close details">×</button></div>
        <div class="xst-ins-pv">${ic('folder') || '<span>DIR</span>'}</div>
        <dl class="xst-ins-dl">
          <dt>Type</dt><dd>Folder</dd>
          <dt>Contents</dt><dd>${Number.isFinite(f.items + f.folders) ? `${f.folders} folders · ${f.items} files` : '—'}</dd>
          <dt>Location</dt><dd>${esc(crumbPath)}</dd>
          <dt>Folder ID</dt><dd class="mono">${esc(f.id)}</dd>
        </dl>
        <div class="xst-ins-acts"><button type="button" class="xst-btn xst-sm xst-go" data-xst="ins-open-folder" data-id="${f.id}">Open</button>${S.guest ? '' : `<button type="button" class="xst-btn xst-sm" data-xst="ins-rename-folder" data-id="${f.id}">Rename</button><button type="button" class="xst-btn xst-sm" data-xst="ins-move-folder" data-id="${f.id}">Move</button>${S.scope ? '' : `<button type="button" class="xst-btn xst-sm" data-xst="ins-share-folder" data-id="${f.id}">Share</button>`}`}</div>
      </aside>`;
    }
    const label = S.path.length ? S.path[S.path.length - 1].name : (at.kind === 'folder' ? 'My files' : at.kind[0].toUpperCase() + at.kind.slice(1));
    return `<aside class="xst-inspector" aria-label="Details" data-xst-inspector>
      <div class="xst-ins-h"><b>${esc(label)}</b><button type="button" class="xst-btn xst-sm" data-xst="details-toggle" aria-label="Close details">×</button></div>
      <div class="xst-ins-pv">${ic('folder') || '<span>DIR</span>'}</div>
      <dl class="xst-ins-dl">
        <dt>Selection</dt><dd>${S.sel.size > 1 ? `${S.sel.size} files selected` : 'Folder overview'}</dd>
        <dt>Folders</dt><dd>${S.folders.length}</dd>
        <dt>Files</dt><dd>${Math.max(S.total, S.items.length)}</dd>
        <dt>Location</dt><dd>${esc(crumbPath)}</dd>
      </dl>
    </aside>`;
  }

  // ---- virtual scroll binding + infinite load-more observer ----
  let boundScroller = null, loadObs = null;
  function bindScroll() {
    const main = document.querySelector('#main') || window;
    const scroller = main === window ? window : main;
    if (boundScroller !== scroller) {
      if (boundScroller) boundScroller.removeEventListener('scroll', onScroll);
      boundScroller = scroller;
      scroller.addEventListener('scroll', onScroll, { passive: true });
    }
    if (loadObs) { loadObs.disconnect(); loadObs = null; }
    const btn = document.querySelector('.xst [data-xst="load-more"]');
    if (btn && window.IntersectionObserver && S.hasMore) {
      loadObs = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) loadMore(); }, { rootMargin: '240px' });
      loadObs.observe(btn);
    }
  }
  let scrollRaf = 0;
  function onScroll() {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = 0;
      const vlist = document.querySelector('.xst [data-xst-vlist]');
      if (!vlist || S.view !== 'list') return;
      const total = Number(vlist.dataset.total) || 0;
      if (total <= VIRTUAL_THRESHOLD) return;
      const rect = vlist.getBoundingClientRect();
      const vpH = window.innerHeight || 900;
      const topHidden = Math.max(0, -rect.top);
      const nextStart = Math.max(0, Math.floor(topHidden / ROW_H) - OVERSCAN);
      const visibleCount = Math.ceil(vpH / ROW_H) + OVERSCAN * 2;
      const nextEnd = Math.min(total, nextStart + visibleCount);
      if (Math.abs(nextStart - S.vStart) >= 8 || Math.abs(nextEnd - S.vEnd) >= 8) {
        S.vStart = nextStart; S.vEnd = nextEnd;
        const at = here(), trash = at.kind === 'trash', guestFolders = at.kind === 'shared' || S.guest;
        const showFolders = (at.kind === 'folder' && !S.q) || (at.kind === 'shared' && !S.q);
        const allRows = [
          ...(showFolders ? S.folders : []).map((f) => ({ kind: 'folder', data: f })),
          ...S.items.map((i) => ({ kind: 'item', data: i })),
        ];
        vlist.style.paddingTop = `${nextStart * ROW_H}px`;
        vlist.style.paddingBottom = `${Math.max(0, (allRows.length - nextEnd) * ROW_H)}px`;
        vlist.innerHTML = allRows.slice(nextStart, nextEnd).map((e) => e.kind === 'folder' ? folderRowHTML(e.data, guestFolders) : fileRowHTML(e.data, trash)).join('');
      }
    });
  }

  // ---- page shell ----
  const clouds = () => window.XENO_STORAGE_CLOUDS && window.XENO_STORAGE_CLOUDS.route();
  function page() {
    style();
    if (clouds()) return window.XENO_STORAGE_CLOUDS.page();
    const at = here(), key = `${at.kind}:${at.id || at.team || ''}:${S.q}:${S.sort}:${S.dir}`;
    if (S.key !== key) {
      S.versions = null; S.items = []; S.folders = []; S.path = []; S.edit = null; S.moving = null; S.sharing = null;
      S.sel = new Set(); S.inspect = null; S.hasMore = false; S.loadingMore = false;
      if (S.key !== null) S.preview = null;
      S.status = 'loading'; S.key = key; setTimeout(load, 0);
    }
    if (!P || !P.served) return '<div class="xst"><div class="xst-top"><div class="xst-path"><button type="button">Storage</button></div></div><div class="xst-list"><div class="xst-empty"><b>Storage is read from the platform</b>Open the workspace on xenosystem.ai to see your files.</div></div></div>';

    const teamName = S.scope ? ((S.teams || []).find((t) => t.id === S.scope)?.name || 'Team') : null;
    const title = at.kind === 'folder'
      ? [S.guest ? { id: 'v:Shared', name: 'Shared' } : { id: null, name: 'My files' }, ...(S.scope ? [{ id: `t:${S.scope}`, name: teamName }] : []), ...S.path]
      : [{ id: null, name: at.kind[0].toUpperCase() + at.kind.slice(1) }];
    const path = title.map((p, i) => `${i ? '<i>/</i>' : ''}<button type="button" data-xst="crumb" data-id="${p.id || ''}"${at.kind === 'folder' ? ' data-xst-crumb' : ''}>${esc(p.name)}</button>`).join('');

    const tools = at.kind === 'usage' ? ''
      : `<input class="xst-find" type="search" placeholder="Search your storage" value="${esc(S.q)}" data-xst-find aria-label="Search your storage">${at.kind === 'folder' && !S.guest ? '<button type="button" class="xst-btn" data-xst="new">New folder</button><button type="button" class="xst-btn" data-xst="upload-folder">Upload folder</button><input type="file" webkitdirectory multiple hidden data-xst-dir><button type="button" class="xst-btn xst-go" data-xst="upload">Upload</button><input type="file" multiple hidden data-xst-files>' : ''}`;

    const controls = at.kind === 'usage' ? '' : `<div class="xst-controls">
      ${S.view === 'grid' ? `<button type="button" class="xst-btn xst-sm" data-xst="cycle-sort" title="Change sort order">Sort: ${S.sort === 'name' ? 'Name' : S.sort === 'updated' ? 'Changed' : 'Size'}${S.dir === 'asc' ? ' ↑' : ' ↓'}</button>` : ''}
      <div class="xst-seg" role="group" aria-label="View mode">
        <button type="button" data-xst="view-list" aria-pressed="${S.view === 'list'}" title="List view (V)">${ic('layers')}<span>List</span></button>
        <button type="button" data-xst="view-grid" aria-pressed="${S.view === 'grid'}" title="Grid view (V)">${ic('grid')}<span>Grid</span></button>
      </div>
      <button type="button" class="xst-btn xst-sm" data-xst="details-toggle" aria-pressed="${S.details}" title="Toggle details pane (I)">${ic('side')}<span>Details</span></button>
    </div>`;

    const mainBody = S.status === 'missing' ? '<div class="xst-list"><div class="xst-empty"><b>This folder is gone</b>It may have been deleted. <button type="button" class="xst-btn" data-xst="crumb" data-id="">Back to My files</button></div></div>'
      : S.status === 'error' ? '<div class="xst-list"><div class="xst-empty"><b>Your storage could not be read just now</b><button type="button" class="xst-btn" data-xst="retry">Try again</button></div></div>'
      : at.kind === 'usage' ? usage()
      : S.status === 'loading' ? '<div class="xst-list"><div class="xst-empty" role="status">Loading</div></div>'
      : renderEntries(at);

    const body = at.kind === 'usage'
      ? mainBody
      : `<div class="xst-layout"${S.details ? ' data-details' : ''}><div class="xst-main">${mainBody}</div>${inspectorHTML(at)}</div>`;

    const mover = S.moving ? `<div class="xst-move"><p>Move “${esc(S.moving.name)}” to</p><div><button type="button" class="xst-btn" data-xst="moveto" data-id="">My files</button>${S.all.filter((f) => f.id !== S.moving.id).map((f) => `<button type="button" class="xst-btn" data-xst="moveto" data-id="${f.id}">${esc(f.name)}</button>`).join('')}<button type="button" class="xst-btn" data-xst="movecancel">Cancel</button></div></div>` : '';
    const picked = S.items.filter((i) => S.sel.has(keyOf(i)));
    const bulk = picked.length > 1 || (picked.length === 1 && !S.preview)
      ? `<div class="xst-bulk" role="toolbar" aria-label="Selected files"><b>${picked.length} selected</b>${at.kind === 'trash' ? '<button type="button" class="xst-btn xst-sm" data-xst="bulk-restore">Restore</button>' : `${picked.length === 1 ? '<button type="button" class="xst-btn xst-sm" data-xst="bulk-open">Open</button>' : ''}<button type="button" class="xst-btn xst-sm" data-xst="bulk-move">Move</button><button type="button" class="xst-btn xst-sm" data-xst="bulk-star">Star</button><button type="button" class="xst-btn xst-sm" data-xst="bulk-download">Download</button><button type="button" class="xst-btn xst-sm" data-xst="bulk-trash">Trash</button>`}<button type="button" class="xst-btn xst-sm" data-xst="bulk-clear">Clear</button></div>`
      : '';
    const sh = S.sharing ? `<div class="xst-share"><h3>Share “${esc(S.sharing.name)}”</h3>
      <div class="line"><input type="text" data-xst-who placeholder="Email or username of a XENO account" aria-label="Email or username"><select data-xst-role aria-label="What they can do"><option value="viewer">Can view</option><option value="editor">Can edit</option></select><button type="button" class="xst-btn xst-go" data-xst="share-person">Share</button></div>
      ${S.sharing.folder ? '<p class="url">Everything in this folder, and in the folders inside it, is shared: what is there now and what is added later. Can edit means rename a file and upload a new version of it.</p><div class="line"><select data-xst-ldays aria-label="How long the sign-in link lasts"><option value="">Sign-in link with no end</option><option value="30">Sign-in link for 30 days</option><option value="90">Sign-in link for 90 days</option></select><button type="button" class="xst-btn" data-xst="share-signin-link">Create sign-in link</button><button type="button" class="xst-btn" data-xst="share-close" style="margin-left:auto">Done</button></div>' : ''}
      ${S.sharing.folder && S.sharing.url ? `<p class="url">Anyone with this link can open the folder, read-only, after signing in to (or creating) a XENO account. You see who opened it. It is shown once: <br><span data-xst-url>${esc(S.sharing.url)}</span> <button type="button" class="xst-btn" data-xst="share-copy">Copy</button></p>` : ''}
      ${(S.sharing.links || []).map((l) => `<div class="who"><span>Sign-in link</span><small>${l.opens} ${l.opens === 1 ? 'open' : 'opens'} · ${l.viewers} ${l.viewers === 1 ? 'person' : 'people'}${l.expiresAt ? ` · until ${esc(new Date(l.expiresAt).toLocaleDateString())}` : ''}</small><button type="button" class="xst-btn xst-sm" data-xst="link-off" data-id="${l.id}">Turn off</button></div>`).join('')}
      <div class="line"${S.sharing.folder ? ' hidden' : ''}><select data-xst-days aria-label="How long the link lasts"><option value="7">Link for 7 days</option><option value="30">Link for 30 days</option><option value="">Link with no end</option></select><button type="button" class="xst-btn" data-xst="share-link">Create link</button><button type="button" class="xst-btn" data-xst="share-close" style="margin-left:auto">Done</button></div>
      ${S.sharing.url && !S.sharing.folder ? `<p class="url">Anyone with this link can open the file. It is shown once: <br><span data-xst-url>${esc(S.sharing.url)}</span> <button type="button" class="xst-btn" data-xst="share-copy">Copy</button></p>` : ''}
      ${(S.sharing.shares || []).map((x) => `<div class="who"><span>${x.kind === 'person' ? esc(x.person.name || x.person.username) : 'A link'}</span><small>${x.kind === 'person' ? (x.role === 'editor' ? 'can edit' : 'can view') : x.expiresAt ? `until ${esc(new Date(x.expiresAt).toLocaleDateString())}` : 'no end'}</small><button type="button" class="xst-btn xst-sm" data-xst="share-off" data-id="${x.id}">Remove</button></div>`).join('')}</div>` : '';

    S.top = { tools, meter: at.kind === 'usage' ? '' : mini() };
    return `<div class="xst"><div class="xst-top"><div class="xst-path">${path}</div>${controls}</div>${S.note ? `<div class="xst-note" role="status">${esc(S.note)}</div>` : ''}${bulk}${mover}${sh}${versionsPane()}${body}${previewPane()}</div>`;
  }

  function versionsPane() {
    const v = S.versions; if (!v) return '';
    return `<div class="xst-share"><h3>Versions of “${esc(v.name)}”</h3>
      <div class="line"><button type="button" class="xst-btn xst-go" data-xst="ver-upload">Upload a new version</button><input type="file" hidden data-xst-verfile><span style="font-size:12px;color:var(--muted)">A new version is checked like any upload. Every version counts toward your storage.</span><button type="button" class="xst-btn" data-xst="ver-close" style="margin-left:auto">Done</button></div>
      ${(v.list || []).map((x, i) => `<div class="who"><span>${x.current ? 'Current version' : `Version ${v.list.length - i}`}</span><small>${esc(when(x.createdAt))} · ${esc(size(x.sizeBytes))}</small>${x.current ? '' : `<button type="button" class="xst-btn xst-sm" data-xst="ver-get" data-id="${x.id}">Download</button><button type="button" class="xst-btn xst-sm" data-xst="ver-restore" data-id="${x.id}">Restore</button>`}</div>`).join('')}</div>`;
  }
  const loadVersions = async () => { const r = await api('GET', `/api/library/assets/file/${S.versions.id}/versions`); if (S.versions) { S.versions.list = (r.ok && r.d.versions) || []; paint(); } };

  function previewPane() {
    const i = S.preview && S.items.find((x) => keyOf(x) === S.preview); if (!i) return '';
    const m = String(i.mime_type || ''), src = i.asset_id ? `/api/library/assets/${esc(i.asset_id)}/content` : i.preview_url ? esc(i.preview_url) : '';
    const body = src && /^image\/(jpeg|png|gif|webp)$/.test(m) ? `<img src="${src}" alt="${esc(i.name)}">`
      : src && m.startsWith('video/') ? `<video src="${src}" controls autoplay playsinline></video>`
      : src && m.startsWith('audio/') ? `<audio src="${src}" controls autoplay></audio>`
      : i.asset_id && (m === 'application/pdf' || isText(i)) ? `<div class="doc" data-xst-doc="${esc(i.asset_id)}" data-kind="${m === 'application/pdf' ? 'pdf' : 'text'}"><div class="none" role="status">Opening</div></div>`
      : `<div class="none"><div class="big">${esc(tag(i))}</div><b>${esc(i.name)}</b>This kind of file is not shown here. ${i.asset_id ? 'Download it to open it.' : ''}</div>`;
    const many = S.items.length > 1;
    return `<div class="xst-pv" role="dialog" aria-modal="true" aria-label="${esc(i.name)}"><header><b>${esc(i.name)}</b><small>${Number(i.size_bytes) ? esc(size(i.size_bytes)) : ''}</small>${i.asset_id ? '<button type="button" class="xst-btn" data-xst="pv-download">Download</button>' : ''}<button type="button" class="xst-btn" data-xst="pv-close">Close</button></header><div class="stage">${many ? '<button type="button" class="nav prev" data-xst="pv-prev" aria-label="Previous file">‹</button>' : ''}${body}${many ? '<button type="button" class="nav next" data-xst="pv-next" aria-label="Next file">›</button>' : ''}</div></div>`;
  }

  const TEXT_LIMIT = 1024 * 1024;
  let docUrl = null;
  async function fillDoc() {
    const all = document.querySelectorAll('.xst-pv [data-xst-doc]'), host = all[all.length - 1];
    if (!host || host.hasAttribute('data-done')) return;
    host.setAttribute('data-done', '');
    const fail = (why) => { host.innerHTML = `<div class="none"><b>This file could not be shown</b>${esc(why)}</div>`; };
    let r; try { r = await fetch(`/api/library/assets/${host.dataset.xstDoc}/content`, { credentials: 'same-origin', headers: { 'x-xeno-surface': 'xeno-web' } }); } catch { return fail('XENO could not be reached.'); }
    if (r.status === 423) return fail('It is still being checked. Try again in a moment.');
    if (!r.ok) return fail('Download it to open it.');
    const blob = await r.blob(); if (!host.isConnected) return;
    if (host.dataset.kind === 'pdf') { if (docUrl) URL.revokeObjectURL(docUrl); docUrl = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' })); host.innerHTML = '<embed type="application/pdf">'; host.firstChild.src = docUrl; return; }
    if (blob.size > TEXT_LIMIT) return fail('It is too large to show here. Download it to open it.');
    const pre = document.createElement('pre'); pre.textContent = await blob.text(); host.replaceChildren(pre);
  }

  const setView = (key) => { S.preview = key; if (!key && docUrl) { URL.revokeObjectURL(docUrl); docUrl = null; } try { const u = new URL(location.href); if (key) u.searchParams.set('view', key); else u.searchParams.delete('view'); history.replaceState(history.state, '', u); } catch {} paint(); };
  const step = (d) => { const n = S.items.findIndex((x) => keyOf(x) === S.preview); if (n < 0 || !S.items.length) return; setView(keyOf(S.items[(n + d + S.items.length) % S.items.length])); };
  const download = async (i) => { const r = await api('POST', `/api/library/assets/${i.asset_id}/link`, { download: true }); const url = r.ok && (r.d.url || r.d.link); if (!url) return say(whyNot(r, `“${i.name}” can’t be downloaded yet.`)); const a = document.createElement('a'); a.href = url; a.download = ''; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); };
  const shareBase = () => (S.sharing.folder ? `/api/library/folders/${S.sharing.id}/shares` : `/api/library/assets/file/${S.sharing.id}/shares`);
  const loadShares = async () => { const r = await api('GET', shareBase()); const l = S.sharing?.folder ? await api('GET', `/api/library/folders/${S.sharing.id}/links`) : null; if (S.sharing) { S.sharing.shares = (r.ok && r.d.shares) || []; S.sharing.links = (l && l.ok && l.d.links) || []; paint(); } };
  const pickedItems = () => S.items.filter((i) => S.sel.has(keyOf(i)));
  const done = async (r, fail) => { if (!r.ok) say(whyNot(r, fail)); await reload(); };

  const refOf = (el) => {
    const r = el.closest('[data-xst-item]');
    if (r) { const source = r.dataset.xstItem.split(':')[0], id = r.dataset.xstRev; return { kind: 'item', source, id, key: r.dataset.xstItem, row: S.items.find((i) => i.source === source && i.source_id === id) }; }
    const f = el.closest('[data-xst-folder]');
    return f ? { kind: 'folder', id: f.dataset.xstFolder, key: `folder:${f.dataset.xstFolder}`, row: S.folders.find((x) => x.id === f.dataset.xstFolder) } : null;
  };
  async function moveTo(ref, folderId) {
    if (ref.kind === 'folder') { if (ref.id === folderId) return; return done(await api('PATCH', `/api/library/folders/${ref.id}`, { parent: folderId }), 'The folder wasn’t moved.'); }
    return done(await api('PUT', `/api/library/assets/${ref.source}/${ref.id}/folder`, { folder: folderId }), 'The file wasn’t moved.');
  }
  async function openMove(ref) {
    const all = await api('GET', `/api/library/folders?all=true${S.scope ? `&workspace=${S.scope}` : ''}`);
    S.all = ((all.d && all.d.folders) || []).filter((x) => x.name !== '.xeno-store');
    S.moving = { ...ref, name: ref.row.name };
    paint();
  }
  async function openBulkMove() {
    const all = await api('GET', `/api/library/folders?all=true${S.scope ? `&workspace=${S.scope}` : ''}`);
    S.all = ((all.d && all.d.folders) || []).filter((x) => x.name !== '.xeno-store');
    const items = pickedItems();
    S.moving = { kind: 'many', items, name: `${items.length} ${items.length === 1 ? 'file' : 'files'}` };
    paint();
  }
  async function runBulk(verb) {
    const items = pickedItems(); if (!items.length) return;
    if (verb === 'download') { for (const i of items) if (i.asset_id) await download(i); return; }
    let failed = 0;
    for (const i of items) {
      const base = `/api/library/assets/${i.source}/${i.source_id}`;
      const res = verb === 'star' ? await api('PUT', `${base}/star`) : verb === 'trash' ? await api('POST', `${base}/trash`) : await api('POST', `${base}/restore`);
      if (!res.ok) failed += 1;
    }
    S.sel.clear();
    say(failed ? `${failed} of ${items.length} could not be changed.` : `${items.length} ${items.length === 1 ? 'file' : 'files'} ${verb === 'star' ? 'starred' : verb === 'trash' ? 'moved to the trash' : 'restored'}`);
    return reload();
  }
  function setViewMode(v) { if (S.view === v) return; S.view = v; savePref('xeno.storage.view', v); paint(); }
  function setSort(col) {
    if (S.sort === col) S.dir = S.dir === 'asc' ? 'desc' : 'asc';
    else { S.sort = col; S.dir = col === 'updated' || col === 'size' ? 'desc' : 'asc'; }
    savePref('xeno.storage.sort', S.sort); savePref('xeno.storage.dir', S.dir);
    paint();
  }
  function toggleDetails(force) {
    S.details = typeof force === 'boolean' ? force : !S.details;
    savePref('xeno.storage.details', S.details ? '1' : '0');
    paint();
  }

  // ---- uploads ----
  const uploadTarget = () => { const at = here(); return at.kind === 'folder' ? { folder: at.id || null, workspace: S.scope || null } : { folder: null, workspace: null }; };
  function upload(files) {
    if (!U()) return say('Uploads are not available on this page.');
    if (S.guest) return say('You can’t add files to a folder someone shared with you.');
    if (here().kind !== 'folder') say('Added to My files.');
    U().add([...files], uploadTarget());
  }
  let refreshSoon = 0;
  U()?.setOnDone(() => { clearTimeout(refreshSoon); refreshSoon = setTimeout(() => { reload({ fresh: true }); }, 40); });
  U()?.setOnChange(() => { patchUploads(); });

  async function commitName(input) {
    const edit = S.edit, name = input.value.trim(); S.edit = null;
    if (!edit) return; if (!name) return paint();
    const at = here();
    if (edit.kind === 'new') return done(await api('POST', '/api/library/folders', { name, parent: at.id, ...(at.id ? {} : S.scope ? { workspace: S.scope } : {}) }), 'The folder wasn’t created.');
    if (edit.kind === 'folder') return done(await api('PATCH', `/api/library/folders/${edit.id}`, { name }), 'The folder wasn’t renamed.');
    return done(await api('PATCH', `/api/library/assets/${edit.source}/${edit.id}`, { name }), 'The file wasn’t renamed.');
  }
  const focusName = (tries = 12) => setTimeout(() => {
    const all = document.querySelectorAll('.xst [data-xst-name]'), i = all[all.length - 1];
    if (i && document.activeElement !== i) { i.focus(); const dot = i.value.lastIndexOf('.'); try { i.setSelectionRange(0, dot > 0 ? dot : i.value.length); } catch {} }
    if (tries > 0 && (!i || document.activeElement !== i || all.length > 1)) focusName(tries - 1);
  }, 60);

  // ---- shared XCM context-menu resolvers (right-click, Shift+F10, long-press, "…" button, F2/Delete/Ctrl+D/s) ----
  function registerMenus() {
    if (!window.XCM) return;
    const H = window.XCM.H;
    window.XCM.register({
      id: 'storage-item', priority: 6, sel: '.xst [data-xst-item]',
      build(node) {
        const ref = refOf(node); if (!ref || !ref.row) return [];
        const i = ref.row, at = here(), trash = at.kind === 'trash';
        const k = keyOf(i);
        // Multi-selection context menu when right-clicking a selected item in a multi-select
        if (S.sel.size > 1 && S.sel.has(k)) {
          const n = S.sel.size;
          return trash
            ? [[{ label: `Restore ${n} files`, icon: 'reset', run: () => runBulk('restore') }]]
            : [[
              { label: `Download ${n} files`, icon: 'download', run: () => runBulk('download') },
              { label: `Move ${n} files…`, icon: 'folder', run: () => openBulkMove() },
              { label: `Star ${n} files`, icon: 'star', run: () => runBulk('star') },
            ], [
              { label: `Move ${n} files to trash`, icon: 'trash', danger: true, key: 'Delete', kbd: 'Del', run: () => runBulk('trash') },
            ]];
        }
        if (trash) {
          return [[
            { label: 'Restore', icon: 'reset', run: () => done(api('POST', `/api/library/assets/${ref.source}/${ref.id}/restore`).then((r) => r), 'The file wasn’t restored.') },
            { label: 'Details', icon: 'side', run: () => { S.sel = new Set([k]); S.inspect = { kind: 'item', id: k }; toggleDetails(true); } },
          ], [
            { label: 'Delete forever', icon: 'trash', danger: true, key: 'Delete', kbd: 'Del', run: async () => done(await api('DELETE', `/api/library/trash/${ref.source}/${ref.id}`), 'The file wasn’t deleted.') },
          ]];
        }
        const canEdit = !(i.mine === false && i.shared_role !== 'editor');
        const linkUrl = (() => { const u = new URL(location.href); u.searchParams.set('view', k); return u.toString(); })();
        return [
          [
            { label: 'Open preview', icon: 'open', key: 'Enter', kbd: '↵', run: () => setView(k) },
            { label: 'Details', icon: 'side', kbd: 'I', run: () => { S.sel = new Set([k]); S.inspect = { kind: 'item', id: k }; toggleDetails(true); } },
            ...(i.asset_id ? [{ label: 'Download', icon: 'download', key: 'Ctrl+d', kbd: 'Ctrl D', run: () => download(i) }] : []),
          ],
          [
            { label: i.starred ? 'Remove star' : 'Add star', icon: 'star', key: 's', kbd: 'S', checked: !!i.starred, run: async () => done(await api(i.starred ? 'DELETE' : 'PUT', `/api/library/assets/${ref.source}/${ref.id}/star`), 'That didn’t work.') },
            ...(canEdit ? [{ label: 'Rename', icon: 'edit', key: 'F2', kbd: 'F2', run: () => { S.edit = { kind: 'item', id: ref.id, source: ref.source }; paint(); focusName(); } }] : []),
            ...(i.mine === false ? [] : [{ label: 'Move…', icon: 'folder', run: () => openMove(ref) }]),
            ...(i.mine !== false && i.source === 'file' ? [
              { label: 'Share…', icon: 'share', run: () => { S.sharing = { id: ref.id, name: i.name, shares: [], url: '', folder: false }; paint(); loadShares(); } },
              { label: 'Versions…', icon: 'clock', run: () => { S.versions = { id: ref.id, name: i.name, list: [] }; paint(); loadVersions(); } },
            ] : i.mine === false && i.shared_role === 'editor' && i.source === 'file' ? [
              { label: 'New version…', icon: 'clock', run: () => { S.versions = { id: ref.id, name: i.name, list: [] }; paint(); loadVersions(); } },
            ] : []),
          ],
          [
            { label: 'Copy link', icon: 'share', run: () => H.copy(linkUrl, 'Link copied') },
            { label: 'Copy name', icon: 'doc', run: () => H.copy(i.name, 'Name copied') },
            ...(i.mine === false ? [] : [{ label: 'Move to trash', icon: 'trash', danger: true, key: 'Delete', kbd: 'Del', run: async () => { const r = await api('POST', `/api/library/assets/${ref.source}/${ref.id}/trash`); if (r.ok) say(`“${i.name}” moved to the trash`); return done(r, 'The file wasn’t moved to the trash.'); } }]),
          ],
        ];
      },
    });
    window.XCM.register({
      id: 'storage-folder', priority: 6, sel: '.xst [data-xst-folder]',
      build(node) {
        const ref = refOf(node); if (!ref || !ref.row) return [];
        const f = ref.row, guest = here().kind === 'shared' || S.guest;
        return [
          [
            { label: 'Open folder', icon: 'folder', key: 'Enter', kbd: '↵', run: () => go(`f/${f.id}`) },
            { label: 'Details', icon: 'side', kbd: 'I', run: () => { S.sel.clear(); S.inspect = { kind: 'folder', id: f.id }; toggleDetails(true); } },
          ],
          guest ? [] : [
            { label: 'Rename', icon: 'edit', key: 'F2', kbd: 'F2', run: () => { S.edit = { kind: 'folder', id: f.id }; paint(); focusName(); } },
            { label: 'Move…', icon: 'folder', run: () => openMove(ref) },
            ...(S.scope ? [] : [{ label: 'Share…', icon: 'share', run: () => { S.sharing = { id: f.id, name: f.name, shares: [], url: '', folder: true }; paint(); loadShares(); } }]),
          ],
          [
            { label: 'Copy name', icon: 'doc', run: () => H.copy(f.name, 'Name copied') },
            ...(guest ? [] : [{ label: 'Delete folder', icon: 'trash', danger: true, key: 'Delete', kbd: 'Del', run: async () => done(await api('DELETE', `/api/library/folders/${f.id}`), 'The folder wasn’t deleted.') }]),
          ],
        ];
      },
    });
    window.XCM.register({
      id: 'storage-canvas', priority: -1, sel: '.xst',
      build() {
        const at = here();
        if (at.kind === 'usage') return [[{ label: 'Refresh', icon: 'reset', run: () => reload() }]];
        const canAdd = at.kind === 'folder' && !S.guest;
        return [
          canAdd ? [
            { label: 'New folder', icon: 'folder', run: () => { S.edit = { kind: 'new' }; paint(); focusName(); } },
            { label: 'Upload files…', icon: 'upload', run: () => document.querySelector('.xst [data-xst-files]')?.click() },
            { label: 'Upload folder…', icon: 'upload', run: () => document.querySelector('.xst [data-xst-dir]')?.click() },
          ] : [],
          [
            { label: 'List view', icon: 'layers', checked: S.view === 'list', run: () => setViewMode('list') },
            { label: 'Grid view', icon: 'grid', checked: S.view === 'grid', run: () => setViewMode('grid') },
            { label: 'Details pane', icon: 'side', checked: S.details, kbd: 'I', run: () => toggleDetails() },
          ],
          [
            { label: 'Sort by Name', checked: S.sort === 'name', run: () => setSort('name') },
            { label: 'Sort by Changed', checked: S.sort === 'updated', run: () => setSort('updated') },
            { label: 'Sort by Size', checked: S.sort === 'size', run: () => setSort('size') },
            { label: 'Refresh', icon: 'reset', run: () => reload() },
          ],
        ];
      },
    });
  }
  registerMenus();

  // ---- grid keyboard navigation helpers ----
  function gridNodes() { return [...document.querySelectorAll('.xst [data-xst-list] [data-xst-key]')]; }
  function gridCols(nodes) {
    if (S.view !== 'grid' || nodes.length < 2) return 1;
    const top0 = nodes[0].getBoundingClientRect().top;
    let cols = 0;
    for (const n of nodes) { if (Math.abs(n.getBoundingClientRect().top - top0) < 6) cols += 1; else break; }
    return Math.max(1, cols);
  }
  function focusEntry(node) {
    if (!node) return;
    S.focusKey = node.dataset.xstKey || null;
    node.focus({ preventScroll: false });
    node.scrollIntoView({ block: 'nearest' });
  }

  // ---- event listeners ----
  document.addEventListener('click', async (e) => {
    if (e.target.closest('#panel [data-xl-new="storage"], #rail [data-xl-new="storage"]')) { e.preventDefault(); e.stopImmediatePropagation(); go(null); setTimeout(() => document.querySelector('.xst [data-xst-files]')?.click(), 250); return; }
    const b = e.target.closest('.xst [data-xst]');
    if (!b) {
      const team = e.target.closest('.xst [data-xst-team]'); if (team) return go(`t/${team.dataset.xstTeam}`);
      const f = e.target.closest('.xst [data-xst-folder]');
      if (f && !e.target.closest('input') && !editing('folder', f.dataset.xstFolder)) {
        if (S.details && (e.ctrlKey || e.metaKey)) { S.sel.clear(); S.inspect = { kind: 'folder', id: f.dataset.xstFolder }; return paint(); }
        return go(`f/${f.dataset.xstFolder}`);
      }
      const row = e.target.closest('.xst [data-xst-item]'); if (!row || e.target.closest('input')) return;
      const key = row.dataset.xstItem, order = S.items.map(keyOf);
      if (e.shiftKey && S.anchor && order.includes(S.anchor)) { const a = order.indexOf(S.anchor), z = order.indexOf(key); S.sel = new Set(order.slice(Math.min(a, z), Math.max(a, z) + 1)); }
      else if (e.ctrlKey || e.metaKey) { if (S.sel.has(key)) S.sel.delete(key); else S.sel.add(key); S.anchor = key; }
      else { S.sel = S.sel.size === 1 && S.sel.has(key) ? new Set() : new Set([key]); S.anchor = key; }
      S.inspect = S.sel.size === 1 ? { kind: 'item', id: [...S.sel][0] } : null;
      return paint();
    }
    const act = b.dataset.xst, ref = refOf(b);
    if (act === 'menu') { e.stopPropagation(); const host = b.closest('[data-xst-item], [data-xst-folder]') || b; return window.XCM?.open(host, { fromButton: b }); }
    if (act === 'view-list') return setViewMode('list');
    if (act === 'view-grid') return setViewMode('grid');
    if (act === 'details-toggle') return toggleDetails();
    if (act === 'sort') return setSort(b.dataset.col || 'name');
    if (act === 'cycle-sort') { const order = ['name', 'updated', 'size']; return setSort(order[(order.indexOf(S.sort) + 1) % order.length]); }
    if (act === 'load-more') return loadMore();
    if (act === 'up-cancel') return U()?.cancel?.(b.dataset.id);
    if (act === 'up-retry') return U()?.retry?.(b.dataset.id);
    if (act === 'retry') return reload();
    if (act === 'usage') return go('Usage');
    if (act === 'crumb') { const at = here(); if (at.kind !== 'folder') return; const id = b.dataset.id; return go(!id ? null : id.startsWith('v:') ? id.slice(2) : id.startsWith('t:') ? `t/${id.slice(2)}` : `f/${id}`); }
    if (act === 'new') { S.edit = { kind: 'new' }; paint(); return focusName(); }
    if (act === 'upload') return document.querySelector('.xst [data-xst-files]')?.click();
    if (act === 'upload-folder') return document.querySelector('.xst [data-xst-dir]')?.click();
    if (act === 'movecancel') { S.moving = null; return paint(); }
    if (act === 'moveto') { const m = S.moving; S.moving = null; if (m.kind === 'many') { for (const i of m.items) await api('PUT', `/api/library/assets/${i.source}/${i.source_id}/folder`, { folder: b.dataset.id || null }); S.sel.clear(); return reload(); } return moveTo(m, b.dataset.id || null); }
    if (act === 'pv-close') return setView(null);
    if (act === 'pv-prev') return step(-1);
    if (act === 'pv-next') return step(1);
    if (act === 'pv-download') { const i = S.items.find((x) => keyOf(x) === S.preview); return i && download(i); }
    if (act === 'bulk-clear') { S.sel.clear(); return paint(); }
    if (act === 'bulk-open') { const i = pickedItems()[0]; return i && setView(keyOf(i)); }
    if (act === 'bulk-move') return openBulkMove();
    if (act.startsWith('bulk-')) return runBulk(act.slice(5));
    // inspector quick actions
    if (act.startsWith('ins-')) {
      const t = inspectedTarget(here());
      if (act === 'ins-open-folder' && b.dataset.id) return go(`f/${b.dataset.id}`);
      if (act === 'ins-rename-folder' && b.dataset.id) { S.edit = { kind: 'folder', id: b.dataset.id }; paint(); return focusName(); }
      if (act === 'ins-move-folder' && b.dataset.id) { const f = S.folders.find((x) => x.id === b.dataset.id); return f && openMove({ kind: 'folder', id: f.id, row: f }); }
      if (act === 'ins-share-folder' && b.dataset.id) { const f = S.folders.find((x) => x.id === b.dataset.id); if (!f) return; S.sharing = { id: f.id, name: f.name, shares: [], url: '', folder: true }; paint(); return loadShares(); }
      if (t.kind !== 'item') return;
      const i = t.row;
      if (act === 'ins-open') return setView(keyOf(i));
      if (act === 'ins-download') return download(i);
      if (act === 'ins-share') { S.sharing = { id: i.source_id, name: i.name, shares: [], url: '', folder: false }; paint(); return loadShares(); }
      if (act === 'ins-versions') { S.versions = { id: i.source_id, name: i.name, list: [] }; paint(); return loadVersions(); }
      if (act === 'ins-rename') { S.edit = { kind: 'item', id: i.source_id, source: i.source }; paint(); return focusName(); }
      if (act === 'ins-move') return openMove({ kind: 'item', source: i.source, id: i.source_id, row: i });
      if (act === 'ins-trash') { const r = await api('POST', `/api/library/assets/${i.source}/${i.source_id}/trash`); if (r.ok) say(`“${i.name}” moved to the trash`); return done(r, 'The file wasn’t moved to the trash.'); }
      if (act === 'ins-restore') return done(await api('POST', `/api/library/assets/${i.source}/${i.source_id}/restore`), 'The file wasn’t restored.');
      return;
    }
    if (act === 'ver-close') { S.versions = null; return reload(); }
    if (act === 'ver-upload') return document.querySelector('.xst [data-xst-verfile]')?.click();
    if (act === 'ver-get') return download({ asset_id: b.dataset.id, name: S.versions.name });
    if (act === 'ver-restore') { const res = await api('POST', `/api/library/assets/file/${S.versions.id}/versions/${b.dataset.id}/restore`); if (!res.ok) return say(whyNot(res, 'It was not restored.')); S.versions.id = res.d.file.id; say('Restored as the newest version'); return loadVersions(); }
    if (act === 'share-close') { S.sharing = null; await reload(); return; }
    if (act === 'share-person') { const who = document.querySelector('.xst [data-xst-who]')?.value.trim(); if (!who) return; const res = await api('POST', shareBase(), { with: who, role: document.querySelector('.xst [data-xst-role]')?.value || 'viewer' }); if (!res.ok) return say(whyNot(res, 'It was not shared.')); say(`Shared with ${res.d.share.person.name || res.d.share.person.username}`); return loadShares(); }
    if (act === 'share-link') { const days = document.querySelector('.xst [data-xst-days]')?.value; const res = await api('POST', `/api/library/assets/file/${S.sharing.id}/shares`, { link: true, ...(days ? { expiresInDays: Number(days) } : {}) }); if (!res.ok) return say(whyNot(res, 'The link was not created.')); S.sharing.url = res.d.url; return loadShares(); }
    if (act === 'share-copy') { try { await navigator.clipboard.writeText(S.sharing.url); say('Link copied'); } catch { say('Copy it from the page.'); } return; }
    if (act === 'share-signin-link') { const days = document.querySelector('.xst [data-xst-ldays]')?.value; const res = await api('POST', `/api/library/folders/${S.sharing.id}/links`, days ? { expiresInDays: Number(days) } : {}); if (!res.ok) return say(whyNot(res, 'The link was not created.')); S.sharing.url = res.d.url; return loadShares(); }
    if (act === 'link-off') { const res = await api('DELETE', `/api/library/folder-links/${b.dataset.id}`); if (!res.ok) say(whyNot(res, 'It was not turned off.')); else S.sharing.url = ''; return loadShares(); }
    if (act === 'share-off') { const res = await api('DELETE', `/api/library/shares/${b.dataset.id}`); if (!res.ok) say(whyNot(res, 'It was not removed.')); return loadShares(); }
    if (!ref || !ref.row) return;
    if (act === 'share') { S.sharing = { id: ref.id, name: ref.row.name, shares: [], url: '', folder: ref.kind === 'folder' }; paint(); return loadShares(); }
    if (act === 'versions') { S.versions = { id: ref.id, name: ref.row.name, list: [] }; paint(); return loadVersions(); }
    if (act === 'rename') { S.edit = ref.kind === 'folder' ? { kind: 'folder', id: ref.id } : { kind: 'item', id: ref.id, source: ref.source }; paint(); return focusName(); }
    if (act === 'move') return openMove(ref);
    if (act === 'remove') return done(await api('DELETE', `/api/library/folders/${ref.id}`), 'The folder wasn’t deleted.');
    const base = `/api/library/assets/${ref.source}/${ref.id}`;
    if (act === 'star') return done(await api(ref.row.starred ? 'DELETE' : 'PUT', `${base}/star`), 'That didn’t work.');
    if (act === 'trash') { const r = await api('POST', `${base}/trash`); if (r.ok) say(`“${ref.row.name}” moved to the trash`); return done(r, 'The file wasn’t moved to the trash.'); }
    if (act === 'restore') return done(await api('POST', `${base}/restore`), 'The file wasn’t restored.');
    if (act === 'purge') { if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Click again to delete'; return; } return done(await api('DELETE', `/api/library/trash/${ref.source}/${ref.id}`), 'The file wasn’t deleted.'); }
    if (act === 'download') return download(ref.row);
  }, true);

  document.addEventListener('dblclick', (e) => {
    if (e.target.closest('.xst .acts, .xst .xst-more, .xst input')) return;
    const i = e.target.closest('.xst [data-xst-item]');
    if (i && here().kind !== 'trash') setView(i.dataset.xstItem);
  });

  document.addEventListener('keydown', (e) => {
    if (window.XCM?.isOpen?.()) return;
    const name = e.target.closest?.('.xst [data-xst-name]');
    if (name) { if (e.key === 'Enter') { e.preventDefault(); commitName(name); } else if (e.key === 'Escape') { S.edit = null; paint(); } return; }
    const find = e.target.closest?.('.xst [data-xst-find]');
    if (find && e.key === 'Enter') { S.q = find.value.trim(); paint(); return; }
    if (!document.querySelector('.xst') || e.target.closest?.('input, textarea, select')) return;

    if (S.preview) {
      if (e.key === 'Escape') { e.preventDefault(); setView(null); }
      else if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
      return;
    }

    const row = e.target.closest?.('.xst [data-xst-key]');
    if (row && e.key === 'Enter') {
      if (row.dataset.xstTeam) return go(`t/${row.dataset.xstTeam}`);
      if (row.dataset.xstFolder) return go(`f/${row.dataset.xstFolder}`);
      if (row.dataset.xstItem && here().kind !== 'trash') return setView(row.dataset.xstItem);
    }
    if (row && e.key === ' ' && row.dataset.xstItem) {
      e.preventDefault();
      const k = row.dataset.xstItem;
      if (S.sel.has(k)) S.sel.delete(k); else S.sel.add(k);
      S.anchor = k; S.inspect = S.sel.size === 1 ? { kind: 'item', id: [...S.sel][0] } : null;
      return paint();
    }

    // WAI-ARIA grid arrow navigation (1D in List view, 2D in Grid view)
    if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const nodes = gridNodes();
      if (nodes.length) {
        const cur = row ? nodes.indexOf(row) : -1;
        const cols = gridCols(nodes);
        let next = cur;
        if (e.key === 'ArrowDown') next = cur < 0 ? 0 : Math.min(nodes.length - 1, cur + cols);
        else if (e.key === 'ArrowUp') next = cur < 0 ? nodes.length - 1 : Math.max(0, cur - cols);
        else if (e.key === 'ArrowRight' && S.view === 'grid') next = cur < 0 ? 0 : Math.min(nodes.length - 1, cur + 1);
        else if (e.key === 'ArrowLeft' && S.view === 'grid') next = cur < 0 ? 0 : Math.max(0, cur - 1);
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = nodes.length - 1;
        else return;
        e.preventDefault();
        const target = nodes[next];
        focusEntry(target);
        if (target?.dataset.xstItem) {
          const k = target.dataset.xstItem;
          if (e.shiftKey && S.anchor) {
            const order = S.items.map(keyOf), a = order.indexOf(S.anchor), z = order.indexOf(k);
            if (a >= 0 && z >= 0) { S.sel = new Set(order.slice(Math.min(a, z), Math.max(a, z) + 1)); paint(); setTimeout(() => focusEntry(document.querySelector(`.xst [data-xst-key="${CSS.escape(k)}"]`)), 30); }
          } else if (S.details) {
            S.inspect = { kind: 'item', id: k };
          }
        } else if (target?.dataset.xstFolder && S.details) {
          S.inspect = { kind: 'folder', id: target.dataset.xstFolder };
        }
        return;
      }
    }

    if (e.key === 'Backspace' && !e.ctrlKey && !e.metaKey && here().kind === 'folder' && S.path.length) {
      e.preventDefault();
      const parent = S.path.length >= 2 ? `f/${S.path[S.path.length - 2].id}` : (S.scope ? `t/${S.scope}` : null);
      return go(parent);
    }
    if (e.key === '/' && !e.ctrlKey && !e.metaKey) {
      const box = document.querySelector('.xst [data-xst-find]');
      if (box) { e.preventDefault(); box.focus(); box.select(); }
      return;
    }
    if (e.key.toLowerCase() === 'i' && !e.ctrlKey && !e.metaKey && !e.altKey && here().kind !== 'usage') {
      e.preventDefault(); return toggleDetails();
    }
    if (e.key.toLowerCase() === 'v' && !e.ctrlKey && !e.metaKey && !e.altKey && here().kind !== 'usage') {
      e.preventDefault(); return setViewMode(S.view === 'list' ? 'grid' : 'list');
    }
    if (e.key === 'Escape') {
      if (S.edit) { S.edit = null; return paint(); }
      if (S.sharing) { S.sharing = null; return paint(); }
      if (S.moving) { S.moving = null; return paint(); }
      if (S.versions) { S.versions = null; return paint(); }
      if (S.sel.size) { S.sel.clear(); return paint(); }
      if (S.details) { return toggleDetails(false); }
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && S.items.length && here().kind !== 'usage') {
      e.preventDefault(); S.sel = new Set(S.items.map(keyOf)); paint();
    }
  });

  document.addEventListener('focusout', (e) => { const name = e.target.closest?.('.xst [data-xst-name]'); if (name && S.edit && name.isConnected && name.value.trim()) commitName(name); });
  document.addEventListener('input', (e) => { const find = e.target.closest?.('.xst [data-xst-find]'); if (find && !find.value && S.q) { S.q = ''; paint(); } });
  document.addEventListener('change', async (e) => {
    const input = e.target.closest?.('.xst [data-xst-verfile]'); if (!input || !input.files.length || !S.versions) return;
    const file = input.files[0]; input.value = ''; const body = new FormData(); body.append('image', file, file.name);
    const headers = { 'x-xeno-surface': 'xeno-web' }; const t = P.csrf?.(); if (t) headers['x-xeno-csrf'] = t;
    let r, d = null; try { r = await fetch(`/api/library/assets/file/${S.versions.id}/versions`, { method: 'POST', credentials: 'same-origin', headers, body }); d = await r.json().catch(() => null); } catch { return say('XENO could not be reached.'); }
    if (!r.ok || !d || d.success === false) return say(`The new version wasn’t added: ${(d && d.error) || 'XENO refused it'}.`);
    S.versions.id = d.file.id; say('New version added. It is being checked and will open in a moment.'); loadVersions();
  });
  document.addEventListener('change', (e) => { const input = e.target.closest?.('.xst [data-xst-files]'); if (input && input.files.length) { const files = [...input.files]; input.value = ''; upload(files); } });
  document.addEventListener('change', (e) => {
    const input = e.target.closest?.('.xst [data-xst-dir]'); if (!input || !input.files.length) return;
    const files = [...input.files]; input.value = '';
    if (S.guest) return say('You can’t add files to a folder someone shared with you.');
    U()?.addPicked(files, uploadTarget());
  });

  // drag: a row/card onto a folder or a breadcrumb moves it; files from the computer onto the list upload
  let held = null;
  document.addEventListener('dragstart', (e) => { const row = e.target.closest?.('.xst [draggable="true"]'); if (!row) return; held = refOf(row); e.dataTransfer.effectAllowed = 'all'; e.dataTransfer.setData('text/plain', held?.row?.name || ''); });
  document.addEventListener('dragend', () => { held = null; document.querySelectorAll('.xst [data-over],.xst [data-drop]').forEach((n) => { n.removeAttribute('data-over'); n.removeAttribute('data-drop'); }); });
  const target = (e) => e.target.closest?.('.xst [data-xst-folder], .xst [data-xst-crumb]');
  const fromDiskDrag = (e) => !held && [...(e.dataTransfer?.types || [])].includes('Files');
  const clearDrop = () => document.querySelectorAll('.xst[data-drop],.xst [data-drop],.xst [data-over]').forEach((n) => { n.removeAttribute('data-drop'); n.removeAttribute('data-over'); });
  document.addEventListener('dragleave', (e) => { if (fromDiskDrag(e) && !e.relatedTarget?.closest?.('.xst')) clearDrop(); });
  document.addEventListener('dragover', (e) => {
    const zone = e.target.closest?.('.xst');
    if (fromDiskDrag(e) && document.querySelector('.xst')) {
      e.preventDefault();
      if (zone && !S.guest) {
        e.dataTransfer.dropEffect = 'copy';
        const folderRow = e.target.closest?.('.xst [data-xst-folder]');
        document.querySelectorAll('.xst [data-over]').forEach((n) => { if (n !== folderRow) n.removeAttribute('data-over'); });
        if (folderRow) {
          zone.removeAttribute('data-drop');
          folderRow.setAttribute('data-over', '');
        } else {
          zone.setAttribute('data-drop', '');
        }
      } else { e.dataTransfer.dropEffect = 'none'; clearDrop(); }
      return;
    }
    const t = held && target(e); if (!t || (held.kind === 'folder' && t.dataset.xstFolder === held.id)) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'move'; document.querySelectorAll('.xst [data-over]').forEach((n) => n.removeAttribute('data-over')); t.setAttribute('data-over', '');
  });
  document.addEventListener('dragenter', (e) => { if (held && target(e)) e.preventDefault(); });
  document.addEventListener('drop', (e) => {
    if (fromDiskDrag(e) && document.querySelector('.xst')) {
      e.preventDefault(); clearDrop();
      if (!e.target.closest?.('.xst')) return;
      if (S.guest) return say('You can’t add files to a folder someone shared with you.');
      if (!U()) return say('Uploads are not available on this page.');
      const dropFolder = e.target.closest?.('.xst [data-xst-folder]');
      if (dropFolder && dropFolder.dataset.xstFolder) {
        const f = S.folders.find((x) => x.id === dropFolder.dataset.xstFolder);
        if (f?.name) say(`Uploading into “${f.name}”…`);
        return void U().addDrop(e.dataTransfer, { folder: dropFolder.dataset.xstFolder, workspace: S.scope || null });
      }
      const dropCrumb = e.target.closest?.('.xst [data-xst-crumb]');
      if (dropCrumb && here().kind === 'folder') {
        const cid = dropCrumb.dataset.id || null;
        const folder = cid && !cid.startsWith('v:') && !cid.startsWith('t:') ? cid : null;
        return void U().addDrop(e.dataTransfer, { folder, workspace: S.scope || null });
      }
      if (here().kind !== 'folder') say('Added to My files.');
      return void U().addDrop(e.dataTransfer, uploadTarget());
    }
    const t = held && target(e); if (!t) return; e.preventDefault(); const ref = held; held = null;
    moveTo(ref, t.dataset.xstFolder || t.dataset.id || null);
  });

  // the Library shows the same store: its header carries the account's storage and a way here
  let chipAsked = false;
  const chip = () => {
    if (!P || !P.served) return '';
    if (!S.meter && !chipAsked) { chipAsked = true; api('GET', '/api/library/storage').then((r) => { if (r.ok && r.d.storage) { S.meter = r.d.storage; paint(); } }); }
    const m = S.meter; if (!m) return '';
    return `${size(m.usedBytes)}${m.allowanceBytes === null ? ' used' : ` / ${size(m.allowanceBytes)}`}`;
  };
  document.addEventListener('click', (e) => { if (e.target.closest('[data-xst-open]')) { e.preventDefault(); if (window.XW?.go) window.XW.go('product', { product: 'storage', item: null }); else if (window.XENO_ADDR?.go) window.XENO_ADDR.go('#/corpo/p/storage'); else window.location.assign('/workspace/corpo/apps/storage'); } });

  const top = () => clouds() ? window.XENO_STORAGE_CLOUDS.top() : ({ left: S.top ? S.top.meter : '', right: S.top ? `<div class="xst xst-tb">${S.top.tools}</div>` : '' });
  window.XENO_STORAGE = { chip, page, reload, top, say, state: () => ({ status: S.status, view: S.view, sort: S.sort, dir: S.dir, details: S.details, hasMore: S.hasMore, meter: S.meter, folders: S.folders.length, items: S.items.length, total: S.total }) };
})();
