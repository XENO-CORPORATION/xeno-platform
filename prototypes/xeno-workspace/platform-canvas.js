/* platform-canvas.js — XENO Canvas Studio: infinite node-graph board for creative production and workspace collaboration.
 *
 * Server and rules: /api/canvases (services/canvases.js). Format: JSON Canvas 1.0 extended with live `xeno-ref`
 * cards (tasks, files, chats, projects, divisions, objectives, runs, tenets), `media` (AI image/video generation
 * with upstream reference wiring & multi-variant settings), `frame` (composable containers), `timeline`
 * (inline mini-NLE via canvas-timeline.js), and `director3d` (Three.js 3D Director Console via canvas-director3d.js).
 *
 * Addresses:
 *   /workspace/<area>/tasks/canvas                 canvases of this area
 *   /workspace/<area>/tasks/canvas/<canvas id>     one canvas
 *   /workspace/projects/<pid>/canvas               project canvas map
 *   /workspace/projects/<pid>/canvas/<canvas id>   another canvas of that project
 */
(() => {
  const P = window.XENO_PLATFORM;
  if (!P || !P.served) { window.XENO_CANVAS = { served: false }; return; }
  const X = () => window.XW, D = () => window.XD, H = () => window.XENO_PAGES.h, api = P.api;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = (k) => X().ic(k), toast = (m) => X()?.toast?.(m);
  const said = (r, f) => (r && r.d && typeof r.d.error === 'string' && r.d.error) || f;
  const LABEL = { raised: 'Triage', todo: 'To do', in_progress: 'In progress', blocked: 'Blocked', in_review: 'In review', done: 'Done', wont_do: 'Won’t do' };
  const LINK = { blocks: 'blocks', relates: 'relates to', duplicates: 'duplicates' };
  const uid = () => Math.random().toString(36).slice(2, 10);
  const SAVE_MS = 800, GRID = 8;
  const snap = (v) => Math.round(v / GRID) * GRID;

  const ICO = {
    scissors: '<svg class="cv-ico" viewBox="0 0 20 20"><rect x="3.5" y="4" width="4" height="4" rx="1"/><rect x="3.5" y="12" width="4" height="4" rx="1"/><path d="M7.5 7.2L16 14M7.5 12.8L16 6"/></svg>',
    director3d: '<svg class="cv-ico" viewBox="0 0 20 20"><rect x="8.2" y="2.8" width="3.6" height="3.6" rx="1"/><path d="M10 6.5v5m0-3.5l-3.5 1.3M10 8l3.5 1.3M10 11.5l-2 4.2M10 11.5l2 4.2"/><path d="M4 14.5c0 1.6 2.7 2.8 6 2.8s6-1.2 6-2.8" stroke-dasharray="2 2"/></svg>',
    cursor: '<svg class="cv-ico" viewBox="0 0 20 20"><path d="M5 3.5l10 6.2-4.6 1.1-2.1 4.4z"/></svg>',
    hand: '<svg class="cv-ico" viewBox="0 0 20 20"><path d="M7.5 10V5.2a1 1 0 1 1 2 0V9m0-4.8a1 1 0 1 1 2 0V9m0-3.8a1 1 0 1 1 2 0V10m0-2.5a1 1 0 1 1 2 0v4.3A4.5 4.5 0 0 1 11 16.5H9.6a4 4 0 0 1-3.3-1.8L4.6 12a1 1 0 0 1 1.6-1.2L7.5 12"/></svg>',
    undo: '<svg class="cv-ico" viewBox="0 0 20 20"><path d="M7 6.5L3.5 10 7 13.5"/><path d="M4 10h8a4 4 0 1 1 0 8h-1.5"/></svg>',
    redo: '<svg class="cv-ico" viewBox="0 0 20 20"><path d="M13 6.5L16.5 10 13 13.5"/><path d="M16 10H8a4 4 0 1 0 0 8h1.5"/></svg>',
    tidy: '<svg class="cv-ico" viewBox="0 0 20 20"><rect x="3" y="4" width="5.5" height="5" rx="1"/><rect x="11.5" y="4" width="5.5" height="5" rx="1"/><rect x="3" y="11" width="5.5" height="5" rx="1"/><rect x="11.5" y="11" width="5.5" height="5" rx="1"/></svg>',
    dup: '<svg class="cv-ico" viewBox="0 0 20 20"><rect x="7" y="7" width="9" height="9" rx="1"/><path d="M4 13V4h9"/></svg>',
    eye: '<svg class="cv-ico" viewBox="0 0 20 20"><path d="M2.5 10s3-5 7.5-5 7.5 5 7.5 5-3 5-7.5 5-7.5-5-7.5-5z"/><rect x="8.3" y="8.3" width="3.4" height="3.4" rx=".8"/></svg>',
    agent: '<svg class="cv-ico" viewBox="0 0 20 20"><rect x="3.5" y="5.5" width="13" height="10" rx="1.5"/><path d="M10 2.5v3M7.5 10h.5M12 10h.5M7.5 13h5"/></svg>',
    fx: '<svg class="cv-ico" viewBox="0 0 20 20"><path d="M4 6h12M4 10h12M4 14h12"/><rect x="6" y="4.5" width="3" height="3" rx=".6"/><rect x="11" y="8.5" width="3" height="3" rx=".6"/><rect x="7.5" y="12.5" width="3" height="3" rx=".6"/></svg>',
    appearance: '<svg class="cv-ico" viewBox="0 0 20 20"><rect x="3" y="3.5" width="6" height="6" rx="1"/><rect x="11" y="3.5" width="6" height="6" rx="1"/><rect x="3" y="11.5" width="6" height="5" rx="1"/><path d="M11 14h6M14 11.5v5"/></svg>',
    map: '<svg class="cv-ico" viewBox="0 0 20 20"><rect x="2.5" y="4" width="15" height="12" rx="1"/><rect x="4.5" y="6" width="4.5" height="3.5" rx=".5"/><rect x="10.5" y="10" width="5" height="4" rx=".5"/></svg>',
    send: '<svg class="cv-ico" viewBox="0 0 20 20"><path d="M17 3L9.5 10.5M17 3l-5 14-2.5-6.5L3 8l14-5z"/></svg>',
  };

  // JSON Canvas 1.0 architectural color presets (muted, calibrated for both Dark & Light surfaces)
  const NODE_COLORS = [
    ['', 'Default (Monochrome)', ''],
    ['1', 'Crimson', '#c85252'],
    ['2', 'Amber', '#c98332'],
    ['3', 'Ochre', '#b09a38'],
    ['4', 'Sage', '#3e966c'],
    ['5', 'Cobalt', '#4a7ec2'],
    ['6', 'Violet', '#8365b8'],
  ];
  const NODE_COLOR_MAP = Object.fromEntries(NODE_COLORS.filter(([k]) => k).map(([k, , hex]) => [k, hex]));
  const swatchHex = (c) => {
    if (!c) return '';
    if (NODE_COLOR_MAP[String(c)]) return NODE_COLOR_MAP[String(c)];
    return /^#[0-9a-fA-F]{6}$/.test(String(c)) ? String(c) : '';
  };

  // C: open canvas state. L: list of canvases. UI: studio drawers/popovers.
  const C = { id: null, doc: null, records: {}, refs: {}, rev: null, can: null, name: '', state: 'idle', view: { x: 0, y: 0, z: 1 }, sel: new Set(), dirty: false, timer: null, saving: false, conflict: false, undo: [], redo: [], editing: null, credits: null };
  const L = { area: undefined, list: null, state: 'idle' };
  const UI = {
    mode: 'select', railPop: false, drawer: null, drawerScope: 'storage',
    assetTab: 'all', assetQuery: '', assets: null, assetsLoading: false,
    stockQuery: '', stockItems: null, stockLoading: false,
    brandKits: null, brandLoading: false,
    wsQuery: '', wsItems: null, wsLoading: false,
    dockPop: false, dockTall: false, dockBannerOff: false,
    stylePop: null,
    minimap: true,
    agentRunning: new Set(),
    agentModels: null, acpModels: null,
  };

  // ───────────────────────── data
  async function loadList() {
    const here = P.area(); L.state = 'loading'; L.area = here;
    const r = await api('GET', '/api/canvases' + (here ? '?area=' + encodeURIComponent(here) : '')).catch(() => null);
    if (here !== P.area()) return;
    L.list = r && r.ok ? r.d.canvases : null; L.state = r && r.ok ? 'ready' : 'error'; paint();
  }
  let dirtyCanvasTimer = null;
  window.addEventListener('xeno:workspace-dirty', (ev) => {
    if (document.visibilityState !== 'visible') return;
    const src = String(ev?.detail?.source || '');
    if (src && !/^(canvas_|task_|sync|sse)/.test(src)) return;
    clearTimeout(dirtyCanvasTimer);
    dirtyCanvasTimer = setTimeout(() => {
      if (L.state === 'ready' && document.querySelector('#main [data-cv-list]')) loadList().catch(() => {});
      if (C.id && C.state === 'ready' && !C.dirty && !C.saving && !C.editing && src.startsWith('task_')) {
        api('GET', '/api/canvases/' + encodeURIComponent(C.id)).then((r) => {
          if (r && r.ok && C.id === r.d?.canvas?.id && !C.dirty) {
            C.records = r.d.canvas.records?.tasks || {};
            C.refs = refsOf(r.d.canvas.records || {});
            draw();
          }
        }).catch(() => {});
      }
    }, 400);
  });
  async function loadCredits() {
    const live = window.XENO_USAGE_LIVE?.state?.();
    if (live && Number.isFinite(live.balance)) { C.credits = live.balance; updateCreditsEl(); return; }
    const r = await api('GET', '/api/billing/overview').catch(() => null);
    const bal = r && r.ok && r.d?.overview?.credits ? Number(r.d.overview.credits.balance) : null;
    if (Number.isFinite(bal)) { C.credits = bal; updateCreditsEl(); }
  }
  function updateCreditsEl() {
    const el = document.querySelector('[data-cv-credits]');
    if (el && Number.isFinite(C.credits)) el.innerHTML = `<b>${esc(Math.round(C.credits).toLocaleString())}</b> credits`;
  }
  async function open(id) {
    if (C.id === id && C.doc) return;
    window.XENO_CANVAS_TIMELINE?.stopAll?.();
    Object.assign(C, { id, doc: null, records: {}, refs: {}, deps: null, depGraph: null, state: 'loading', sel: new Set(), undo: [], redo: [], conflict: false, dirty: false, editing: null });
    UI.dockPop = false; UI.railPop = false; UI.stylePop = null;
    const saved = store(id); C.view = saved || { x: 0, y: 0, z: 1 };
    const r = await api('GET', '/api/canvases/' + encodeURIComponent(id)).catch(() => null);
    if (C.id !== id) return;
    if (!r || !r.ok) { C.state = r && r.status === 404 ? 'missing' : 'error'; return paint(); }
    take(r.d.canvas); C.state = 'ready'; goLive(id); loadCatalog(); loadCredits();
    window.XENO_TASKS?.people?.(C.project ? C.project.id : null).then((p) => { C.people = p || []; draw(); });
    if (C.project && /\/tasks\/canvas\//.test(location.pathname)) { history.replaceState(history.state, '', `/workspace/projects/${C.project.id}/canvas/${id}${location.search}`); dispatchEvent(new PopStateEvent('popstate', { state: history.state })); }
    try { X()?.render?.(); } catch {}
    loadDeps().then((g) => { if (g && C.id === id) draw(); });
    if (!saved) fit();
    paint();
  }
  const refsOf = (rec) => ({ generation: rec.generations || {}, file: rec.files || {}, chat: rec.chats || {}, project: rec.projects || {}, division: rec.divisions || {}, objective: rec.objectives || {}, run: rec.runs || {}, tenet: rec.tenets || {}, people: rec.people || {} });
  function take(cv) { C.doc = cv.content; C.records = cv.records.tasks || {}; C.refs = refsOf(cv.records); C.rev = cv.revision; C.can = cv.can; C.name = cv.name; C.project = cv.project; C.peopleLive = !!cv.peopleLive; watchImages(); }
  const store = (id, v) => { try { if (v) localStorage.setItem('xw-canvas-view:' + id, JSON.stringify(v)); else return JSON.parse(localStorage.getItem('xw-canvas-view:' + id) || 'null'); } catch { return null; } return null; };

  function before() { if (!C.can || !C.can.edit) return; C.undo.push(JSON.stringify(C.doc)); if (C.undo.length > 100) C.undo.shift(); C.redo = []; }
  function change(label) {
    if (!C.can || !C.can.edit) return;
    pushLive(); C.dirty = true; clearTimeout(C.timer); C.timer = setTimeout(save, SAVE_MS); draw();
    if (label) status(label);
  }
  async function save() {
    if (live() && !isLead()) { C.dirty = false; return; }
    if (!C.dirty || C.saving || C.conflict || !C.id) return;
    C.saving = true; C.dirty = false; status('Saving…');
    const id = C.id, body = { content: C.doc, revision: C.rev, name: C.name };
    const r = await api('PUT', '/api/canvases/' + encodeURIComponent(id), body).catch(() => null);
    C.saving = false; if (C.id !== id) return;
    if (r && r.ok) { const keepSel = C.sel; C.rev = r.d.canvas.revision; if (NOW.meta) NOW.doc.transact(() => NOW.meta.set('rev', String(C.rev)), LOCAL); C.records = r.d.canvas.records.tasks || {}; C.refs = refsOf(r.d.canvas.records); C.sel = keepSel; status('Saved'); draw(); if (C.dirty) save(); return; }
    if (r && r.status === 409 && r.d.code === 'canvas_changed') {
      if (live()) { const g = await api('GET', '/api/canvases/' + encodeURIComponent(id)).catch(() => null); if (g && g.ok && C.id === id) { C.rev = g.d.canvas.revision; C.dirty = true; return save(); } }
      C.conflict = true; status(''); return paint();
    }
    C.dirty = true; status(said(r, 'Not saved — retrying…'), true);
    if (r && (r.status === 403 || r.status === 400 || r.status === 404)) { C.dirty = false; if (C.undo.length) { C.doc = JSON.parse(C.undo.pop()); draw(); } toast(said(r, 'That change was refused')); return; }
    clearTimeout(C.timer); C.timer = setTimeout(save, 4000);
  }
  function status(t, bad) { const el = document.querySelector('[data-cv-status]'); if (el) { el.textContent = t; el.toggleAttribute('data-bad', !!bad); } }

  // ───────────────────────── XENO Multiplayer (Yjs live sync)
  const LOCAL = Symbol('canvas-local'), clone = (v) => JSON.parse(JSON.stringify(v));
  const NOW = { id: null, conn: null, doc: null, nodes: null, edges: null, gone: null, meta: null, seeded: false, pending: false, people: [], moved: 0, pushed: 0, map: 0 };
  const live = () => !!(NOW.conn && NOW.conn.status === 'open' && NOW.seeded);
  function isLead() {
    const me = NOW.conn?.self; if (!me || me.role === 'viewer') return false;
    return !NOW.people.some((p) => p.role !== 'viewer' && p.kind === 'human' && String(p.conn) < String(me.conn));
  }
  const CLIENT_SRC = document.currentScript?.src; let client = null;
  const loadClient = () => client || (client = new Promise((ok, no) => {
    if (window.XenoLive) return ok(window.XenoLive);
    const s = document.createElement('script'); s.src = new URL('live-client.js', CLIENT_SRC || new URL('/workspace/', location.href)).href;
    s.onload = () => ok(window.XenoLive); s.onerror = () => { client = null; no(new Error('live client')); }; document.head.append(s);
  }));
  function stopLive() { try { NOW.conn?.close(); } catch {} try { NOW.doc?.destroy(); } catch {} Object.assign(NOW, { id: null, conn: null, doc: null, nodes: null, edges: null, gone: null, meta: null, seeded: false, pending: false, people: [] }); drawPeople(); }
  async function goLive(id) {
    stopLive(); NOW.id = id;
    let X_; try { X_ = await loadClient(); } catch { return; }
    if (NOW.id !== id || C.id !== id) return;
    const doc = new X_.Y.Doc();
    Object.assign(NOW, { doc, nodes: doc.getMap('nodes'), edges: doc.getMap('edges'), gone: doc.getMap('gone'), meta: doc.getMap('meta') });
    doc.on('update', (_, origin) => { if (origin !== LOCAL && NOW.seeded) pull(); });
    const conn = X_.joinLive({ type: 'workspace.canvas', id, Y: X_.Y, doc, ticket: async (resource) => {
      const r = await api('POST', '/api/live/tickets', { resource }); if (!r.ok) throw new Error(said(r, 'No ticket')); return r.d.ticket; } });
    NOW.conn = conn;
    conn.on('status', (s) => {
      if (s === 'ended' && conn.ended?.code === 4403 && NOW.conn === conn) { stopLive(); clearTimeout(C.timer); C.dirty = false; C.id = null; toast('Your access to this canvas changed'); open(id).then(paint); return; }
      if (s === 'open' && !NOW.seeded) setTimeout(() => { if (NOW.conn === conn) seed(); }, 500); drawPeople();
    });
    conn.on('participants', (p) => { NOW.people = p || []; drawPeople(); if (live() && isLead() && C.dirty) save(); });
    conn.on('signal', ({ data }) => { if (data && data.changed) changedElsewhere(); });
  }
  function seed() {
    const edit = C.can?.edit, rev = String(C.rev), alone = !NOW.conn.participants().length;
    if (edit) NOW.doc.transact(() => {
      if (alone && NOW.meta.get('rev') !== rev) { [...NOW.nodes.keys()].forEach((k) => NOW.nodes.delete(k)); [...NOW.edges.keys()].forEach((k) => NOW.edges.delete(k)); NOW.gone.clear(); NOW.meta.set('rev', rev); }
      absorb(C.doc);
    }, LOCAL);
    NOW.seeded = true;
    if (edit || NOW.nodes.size) pull({ quiet: true }); else drawPeople();
  }
  function absorb(content) {
    for (const n of content.nodes) if (!NOW.nodes.has(n.id) && !NOW.gone.has(n.id)) NOW.nodes.set(n.id, clone(n));
    for (const e of content.edges) if (!NOW.edges.has(e.id) && !NOW.gone.has(e.id)) NOW.edges.set(e.id, clone(e));
  }
  function pushLive() {
    if (!NOW.seeded || !C.can?.edit || !NOW.doc) return;
    const put = (map, rows) => { const on = new Set(); for (const x of rows) { on.add(x.id); if (JSON.stringify(map.get(x.id)) !== JSON.stringify(x)) { map.set(x.id, clone(x)); NOW.gone.delete(x.id); } }
      [...map.keys()].forEach((k) => { if (!on.has(k)) { map.delete(k); NOW.gone.set(k, 1); } }); };
    NOW.doc.transact(() => { put(NOW.nodes, C.doc.nodes); put(NOW.edges, C.doc.edges); if (NOW.meta.get('name') !== C.name) NOW.meta.set('name', C.name); }, LOCAL);
    if (NOW.pending) { NOW.pending = false; pull(); }
  }
  function pull({ quiet = false } = {}) {
    if (drag) { NOW.pending = true; return; }
    const keep = (map, rows) => { const out = []; for (const x of rows) if (x.id === C.editing) out.push(x); else if (map.has(x.id)) out.push(clone(map.get(x.id))); const had = new Set(rows.map((x) => x.id)); map.forEach((v, k) => { if (!had.has(k) && !NOW.gone.has(k)) out.push(clone(v)); }); return out; };
    const nodes = keep(NOW.nodes, C.doc.nodes), ids = new Set(nodes.map((n) => n.id));
    C.doc = { ...C.doc, nodes, edges: keep(NOW.edges, C.doc.edges).filter((e) => ids.has(e.fromNode) && ids.has(e.toNode)) };
    C.sel = new Set([...C.sel].filter((s) => s.startsWith('e:') || ids.has(s)));
    if (NOW.meta.get('name')) C.name = NOW.meta.get('name');
    if (C.doc.nodes.some((n) => n.type === 'xeno-ref' && !known(n))) records();
    if (!quiet && isLead()) { C.dirty = true; clearTimeout(C.timer); C.timer = setTimeout(save, SAVE_MS); }
    draw();
  }
  const known = (n) => (n.ref.kind === 'task' ? C.records[n.ref.id] : (C.refs[n.ref.kind] || {})[n.ref.id]);
  async function records() {
    clearTimeout(records.t);
    records.t = setTimeout(async () => {
      const id = C.id, r = await api('GET', '/api/canvases/' + encodeURIComponent(id)).catch(() => null);
      if (!r || !r.ok || C.id !== id) return;
      C.records = r.d.canvas.records.tasks || {}; C.refs = refsOf(r.d.canvas.records); draw(); watchImages();
    }, 150);
  }
  async function changedElsewhere() {
    records();
    if (!C.project || !isLead() || Date.now() - NOW.map < 1500) return;
    NOW.map = Date.now();
    const r = await api('POST', '/api/canvases/open-as', { kind: 'project', id: C.project.id }).catch(() => null);
    if (r && r.ok && r.d.canvas.id === C.id && NOW.doc) { NOW.doc.transact(() => absorb(r.d.canvas.content), LOCAL); C.rev = r.d.canvas.revision; pull(); }
  }
  function drawPeople() {
    const box = document.querySelector('[data-cv-people]'), layer = document.querySelector('[data-cv-cursors]');
    if (box) { const on = NOW.conn?.status === 'open'; box.innerHTML = !on ? '' : `<small class="tk-chip" data-cv-live>Live</small>${NOW.people.filter((p) => p.kind !== 'service').slice(0, 5).map((p) => `<span class="tk-face tk-face--sm" title="${esc(p.name)}">${esc(String(p.name || '?').slice(0, 1).toUpperCase())}</span>`).join('')}`; }
    if (!layer) return;
    layer.innerHTML = NOW.people.filter((p) => p.state && Number.isFinite(p.state.x)).map((p) => `<div class="cv-cursor" data-cv-cursor="${esc(p.conn)}" style="left:${p.state.x * C.view.z + C.view.x}px;top:${p.state.y * C.view.z + C.view.y}px"><svg width="14" height="18" viewBox="0 0 14 18" aria-hidden="true"><path d="M1 1v14l4-4 3 6 2-1-3-6h6z"/></svg><b>${esc(p.name)}</b></div>`).join('');
  }

  // ───────────────────────── geometry & Bezier curves
  const nodeById = (id) => C.doc?.nodes?.find((n) => n.id === id);
  function fit() {
    const ns = C.doc?.nodes || []; const host = document.querySelector('[data-cv-stage]');
    if (!ns.length) { C.view = { x: 110, y: 90, z: 1 }; return; }
    const minX = Math.min(...ns.map((n) => n.x)), minY = Math.min(...ns.map((n) => n.y)), maxX = Math.max(...ns.map((n) => n.x + n.width)), maxY = Math.max(...ns.map((n) => n.y + n.height));
    const w = host ? host.clientWidth : 1000, h = host ? host.clientHeight : 640;
    const z = Math.min(1.15, Math.max(0.2, Math.min((w - 180) / (maxX - minX || 1), (h - 160) / (maxY - minY || 1))));
    C.view = { z, x: (w - (maxX - minX) * z) / 2 - minX * z, y: (h - (maxY - minY) * z) / 2 - minY * z };
  }
  const toBoard = (stage, cx, cy) => { const r = stage.getBoundingClientRect(); return { x: (cx - r.left - C.view.x) / C.view.z, y: (cy - r.top - C.view.y) / C.view.z }; };
  const centre = () => { if (C.at) { const a = { ...C.at, exact: true }; C.at = null; return a; } const s = document.querySelector('[data-cv-stage]'); const r = s ? s.getBoundingClientRect() : { left: 0, top: 0, width: 800, height: 600 }; return toBoard(s || { getBoundingClientRect: () => r }, r.left + r.width / 2, r.top + r.height / 2); };

  function bezierBetween(a, b) {
    const ax = a.x + a.width / 2, ay = a.y + a.height / 2;
    const bx = b.x + b.width / 2, by = b.y + b.height / 2;
    const dx = bx - ax, dy = by - ay;
    // Prefer natural left-to-right output->input port curves
    if (dx >= -40 || Math.abs(dx) >= Math.abs(dy) * 0.65) {
      const fromRight = dx >= 0;
      const p1 = { x: fromRight ? a.x + a.width : a.x, y: ay };
      const p2 = { x: fromRight ? b.x : b.x + b.width, y: by };
      const bend = Math.max(48, Math.min(220, Math.abs(p2.x - p1.x) * 0.45 + Math.abs(p2.y - p1.y) * 0.12));
      const c1x = p1.x + (fromRight ? bend : -bend), c2x = p2.x + (fromRight ? -bend : bend);
      return { d: `M${p1.x},${p1.y} C${c1x},${p1.y} ${c2x},${p2.y} ${p2.x},${p2.y}`, mx: (p1.x + p2.x) / 2, my: (p1.y + p2.y) / 2 };
    }
    const down = dy >= 0;
    const p1 = { x: ax, y: down ? a.y + a.height : a.y };
    const p2 = { x: bx, y: down ? b.y : b.y + b.height };
    const bend = Math.max(44, Math.min(180, Math.abs(p2.y - p1.y) * 0.45));
    return { d: `M${p1.x},${p1.y} C${p1.x},${p1.y + (down ? bend : -bend)} ${p2.x},${p2.y + (down ? -bend : bend)} ${p2.x},${p2.y}`, mx: (p1.x + p2.x) / 2, my: (p1.y + p2.y) / 2 };
  }

  function bezierToPoint(a, pt) {
    const fromRight = pt.x >= a.x + a.width / 2;
    const p1 = { x: fromRight ? a.x + a.width : a.x, y: a.y + a.height / 2 };
    const bend = Math.max(44, Math.min(180, Math.abs(pt.x - p1.x) * 0.45));
    return `M${p1.x},${p1.y} C${p1.x + (fromRight ? bend : -bend)},${p1.y} ${pt.x + (fromRight ? -bend : bend)},${pt.y} ${pt.x},${pt.y}`;
  }

  // ───────────────────────── media & reference resolution
  const bareUuid = (v) => String(v || '').replace(/^(file|chat|doc|gen|asset):/i, '').toLowerCase();
  const fileOf = (id) => (C.refs.file || {})[bareUuid(id)] || {};
  const mediaOut = (m) => fileOf(m.versions[m.cur]);
  const rememberFile = (id, rec) => {
    const k = bareUuid(id);
    if (!k) return;
    C.refs.file = C.refs.file || {};
    C.refs.file[k] = { ...rec, id: k, version: bareUuid(rec.version || rec.id || k) };
  };

  function nodeDisplayName(n) {
    if (!n) return 'Item';
    if (n.type === 'media') return n.media.label || (n.media.prompt.split(/[,.]/)[0] || (n.media.kind === 'video' ? 'Video' : 'Image')).slice(0, 32);
    if (n.type === 'frame') return n.label || 'Frame';
    if (n.type === 'timeline') return n.timeline?.label || 'Timeline';
    if (n.type === 'director3d') return n.scene3d?.label || '3D Director';
    if (n.type === 'agent') return n.agent?.label || 'AI Agent';
    if (n.type === 'xeno-ref' && n.ref.kind === 'file') return fileOf(n.ref.id).name || 'File';
    if (n.type === 'xeno-ref' && n.ref.kind === 'task') return n.ref.id;
    return n.label || n.type;
  }

  /** Extract the primary playable/referenceable file record carried by any node. */
  function primaryFileOf(n) {
    if (!n) return null;
    if (n.type === 'media' && n.media.versions?.length) {
      const fid = n.media.versions[n.media.cur] || n.media.versions[0];
      const f = fileOf(fid);
      return f?.version ? { ...f, id: fid, nodeId: n.id, label: nodeDisplayName(n), kind: n.media.kind } : null;
    }
    if (n.type === 'xeno-ref' && n.ref.kind === 'file') {
      const f = fileOf(n.ref.id);
      return f?.version ? { ...f, id: n.ref.id, nodeId: n.id, label: f.name || 'File' } : null;
    }
    if (n.type === 'director3d') {
      const fid = n.scene3d?.lastVideoFileId || n.scene3d?.lastSnapshotFileId;
      if (fid) { const f = fileOf(fid); if (f?.version) return { ...f, id: fid, nodeId: n.id, label: nodeDisplayName(n) }; }
    }
    if (n.type === 'timeline' && n.timeline?.renderAssetId) {
      const f = fileOf(n.timeline.renderAssetId);
      if (f?.version) return { ...f, id: n.timeline.renderAssetId, nodeId: n.id, label: nodeDisplayName(n), kind: 'video' };
    }
    return null;
  }

  /** All upstream media references wired into node `n` (including media nested inside wired #Frames). */
  function upstreamRefsOf(n) {
    if (!n || !C.doc) return [];
    const seen = new Set(), out = [];
    const pushFile = (rec) => {
      if (!rec || !rec.version || seen.has(rec.version)) return;
      seen.add(rec.version);
      out.push(rec);
    };
    for (const e of C.doc.edges) {
      if (e.toNode !== n.id) continue;
      const src = nodeById(e.fromNode);
      if (!src) continue;
      if (src.type === 'frame' || src.type === 'group') {
        for (const child of C.doc.nodes) {
          if (child.id !== src.id && child.type !== 'frame' && child.type !== 'group' &&
              child.x >= src.x - 8 && child.y >= src.y - 8 &&
              child.x + child.width <= src.x + src.width + 8 && child.y + child.height <= src.y + src.height + 8) {
            pushFile(primaryFileOf(child));
          }
        }
      } else {
        pushFile(primaryFileOf(src));
      }
    }
    return out;
  }

  // Workforce status helpers
  const WF = { project: ['Project', 'folder'], division: ['Division', 'layers'], objective: ['Objective', 'flag'], run: ['Run', 'bot'] };
  const STATUS = { active: 'Active', archived: 'Archived', open: 'Open', completed: 'Completed', live: 'Live', admitted: 'Admitted', stopped: 'Stopped' };
  const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  function wfLine(kind, r) {
    if (r.loading) return '';
    if (kind === 'project') return `${plural(r.openTasks || 0, 'open task', 'open tasks')} · ${r.doneTasks || 0} done`;
    if (kind === 'division') return [r.head ? `Head ${r.head}` : 'No head', plural(r.agents || 0, 'agent', 'agents'), plural(r.projects || 0, 'project', 'projects')].join(' · ');
    if (kind === 'objective') return r.goals ? `${r.goalsDone} of ${plural(r.goals, 'goal', 'goals')} done` : 'No goals yet';
    if (kind === 'run') return r.admittedAt ? `Admitted ${new Date(r.admittedAt).toLocaleString()}` : '';
    return '';
  }

  /** Gather upstream readable text from wired Notes, Agent outputs, Tasks, and Media prompts. */
  function upstreamTextOf(n) {
    if (!n || !C.doc) return '';
    const seen = new Set(), out = [];
    const push = (src) => {
      if (!src || seen.has(src.id) || src.id === n.id) return;
      seen.add(src.id);
      if (src.type === 'text' && src.text?.trim()) out.push(src.text.trim());
      else if (src.type === 'agent' && (src.agent?.output || src.agent?.prompt)) out.push((src.agent.output || src.agent.prompt).trim());
      else if (src.type === 'media' && src.media?.prompt) out.push(`[${nodeDisplayName(src)}] ${src.media.prompt.trim()}`);
      else if (src.type === 'xeno-ref' && src.ref.kind === 'task') { const t = C.records[src.ref.id]; if (t?.title) out.push(`[${src.ref.id}] ${t.title} (${t.status || 'open'})`); }
      else if (src.type === 'director3d') { const s = src.scene3d || {}; out.push(`[3D Scene: ${s.label || '3D Director'}] ${(s.characters || []).map((c) => `${c.name}(${c.pose})`).join(', ')}`); }
    };
    for (const e of C.doc.edges) {
      if (e.toNode !== n.id) continue;
      const src = nodeById(e.fromNode);
      if (!src) continue;
      if (src.type === 'frame' || src.type === 'group') {
        for (const child of C.doc.nodes) {
          if (child.id !== src.id && child.type !== 'frame' && child.type !== 'group' &&
              child.x >= src.x - 8 && child.y >= src.y - 8 &&
              child.x + child.width <= src.x + src.width + 8 && child.y + child.height <= src.y + src.height + 8) push(child);
        }
      } else push(src);
    }
    return out.join('\n\n');
  }

  function upstreamCountOf(n) {
    if (!n || !C.doc) return 0;
    return C.doc.edges.filter((e) => e.toNode === n.id).length;
  }

  // ───────────────────────── shared studio bridge context for Timeline, 3D Director & Canvas Tools
  function studioCtx() {
    return {
      api, D, ic, toast, status, draw, before, change, nodeById, fileOf, rememberFile, waitAssetReady,
      primaryFileOf, nodeDisplayName, upstreamTextOf,
      doc: () => C.doc,
      name: () => C.name,
      nodes: () => C.doc?.nodes || [],
      canvasId: () => C.id,
      zoom: () => C.view.z,
      view: () => C.view,
      setView: (v) => { C.view = v; store(C.id, C.view); draw(); },
      sel: () => C.sel,
      uploadFile: uploadDeviceFile,
      openLightbox,
      spawnMediaOutput,
      addNodeAndWire: (newNode, fromId, msg) => {
        before();
        C.doc.nodes.push(newNode);
        if (fromId) C.doc.edges.push({ id: uid(), fromNode: fromId, toNode: newNode.id, toEnd: 'arrow' });
        C.sel = new Set([newNode.id]);
        change(msg || 'Added');
      },
      focusNode: (id) => {
        const n = nodeById(id), stage = document.querySelector('[data-cv-stage]');
        if (!n || !stage) return;
        const r = stage.getBoundingClientRect();
        const z = Math.max(0.75, Math.min(1.2, C.view.z));
        C.view = { x: Math.round(r.width / 2 - (n.x + n.width / 2) * z), y: Math.round(r.height / 2 - (n.y + n.height / 2) * z), z };
        C.sel = new Set([n.id]);
        store(C.id, C.view);
        draw();
      },
      ensureSaved: async () => {
        clearTimeout(C.timer);
        let guard = 0;
        while ((C.saving || C.dirty) && guard < 120) {
          if (C.dirty && !C.saving) await save();
          else await new Promise((r) => setTimeout(r, 80));
          guard += 1;
        }
      },
      setAgentRunning: (id, on) => {
        if (on) UI.agentRunning.add(id); else UI.agentRunning.delete(id);
        draw();
      },
      commitAgentOutput: (id, { output, model, ranAt }) => {
        const n = nodeById(id); if (!n || n.type !== 'agent') return;
        before();
        n.agent.output = output;
        n.agent.lastModel = model || n.agent.model || '';
        n.agent.ranAt = ranAt || new Date().toISOString();
        n.agent.runs = [...(n.agent.runs || []), { id: uid(), prompt: n.agent.prompt || '', output, model: n.agent.lastModel, at: n.agent.ranAt }].slice(-10);
        change('Agent updated');
      },
    };
  }

  function spawnMediaOutput({ fromNodeId, kind, fileId, label, ratio = '16:9', x, y }) {
    const [rw, rh] = String(ratio || '16:9').split(':').map(Number);
    const width = kind === 'video' ? 400 : 340;
    const height = Math.round(width / ((rw && rh) ? rw / rh : 16 / 9));
    const nx = freeX(x, y, width, height);
    const n = {
      id: uid(),
      type: 'media',
      x: snap(nx),
      y: snap(y),
      width,
      height,
      media: { kind, label: label || (kind === 'video' ? 'Video' : 'Image'), prompt: '', model: '', ratio, quality: '', versions: [String(fileId).toLowerCase()], cur: 0, generation: null },
    };
    C.doc.nodes.push(n);
    if (fromNodeId) C.doc.edges.push({ id: uid(), fromNode: fromNodeId, toNode: n.id, toEnd: 'arrow' });
    C.sel = new Set([n.id]);
    return n.id;
  }

  /** Wait for ClamAV ingestion scan clearance so fresh uploads/exports render immediately with zero 423 flicker. */
  async function waitAssetReady(verId, maxMs = 30000) {
    const deadline = Date.now() + maxMs;
    while (Date.now() < deadline) {
      const r = await api('GET', `/api/library/assets/${encodeURIComponent(verId)}/status`).catch(() => null);
      if (r && r.ok && r.d) {
        if (r.d.blocked) return false;
        if (r.d.ready) return true;
      }
      await new Promise((res) => setTimeout(res, 350));
    }
    return true;
  }

  // ───────────────────────── device upload (works on sovereign local storage!)
  async function uploadDeviceFile(file) {
    if (!file) return null;
    const fd = new FormData();
    fd.append('image', file, file.name);
    const headers = { 'x-xeno-surface': 'xeno-web' };
    const csrf = P?.csrf?.(); if (csrf) headers['x-xeno-csrf'] = csrf;
    const area = P?.area?.(); if (area) headers['x-xeno-area'] = area;
    const resp = await fetch('/api/upload', { method: 'POST', credentials: 'include', headers, body: fd }).catch(() => null);
    const data = resp ? await resp.json().catch(() => null) : null;
    if (!resp || !resp.ok || !data?.file) {
      toast((data && data.error) || `Upload failed for ${file.name}`);
      return null;
    }
    const f = data.file;
    const fileId = String(f.fileId || f.id).toLowerCase();
    const verId = String(f.id).toLowerCase();
    if (C.project) {
      await api('PUT', `/api/library/assets/file/${encodeURIComponent(verId)}/project`, { project: C.project.id }).catch(() => {});
    }
    const clear = await waitAssetReady(verId);
    if (!clear) { toast(`${file.name} was blocked by security scan`); return null; }
    const rec = { id: fileId, version: verId, name: f.name, type: f.type, bytes: f.size, url: `/workspace/library?sel=${verId}` };
    rememberFile(fileId, rec);
    UI.assets = null; // refresh assets drawer cache
    return rec;
  }

  async function placeUploadedFiles(files, boardAt = null) {
    const list = [...(files || [])].filter(Boolean);
    if (!list.length) return;
    toast(`Uploading ${list.length} file${list.length === 1 ? '' : 's'}…`);
    const base = boardAt || centre();
    let placed = 0;
    for (let i = 0; i < list.length; i += 1) {
      const f = await uploadDeviceFile(list[i]);
      if (!f) continue;
      const isImg = /^image\//.test(String(f.type));
      const isVid = /^video\//.test(String(f.type));
      const isAud = /^audio\//.test(String(f.type));
      const w = isVid ? 380 : isImg ? 320 : isAud ? 300 : 260;
      const h = isVid ? 214 : isImg ? 220 : isAud ? 116 : 110;
      const y = snap(base.y - h / 2 + Math.floor(i / 3) * (h + 40));
      const x = freeX(base.x - w / 2 + (i % 3) * (w + 36), y, w, h);
      before();
      if (isImg || isVid) {
        const node = {
          id: uid(), type: 'media', x, y, width: w, height: h,
          media: { kind: isVid ? 'video' : 'image', label: f.name.replace(/\.[^.]+$/, ''), prompt: '', model: '', ratio: isVid ? '16:9' : '4:3', quality: '', versions: [f.id], cur: 0, generation: null },
        };
        C.doc.nodes.push(node);
        C.sel = new Set([node.id]);
      } else {
        const node = { id: uid(), type: 'xeno-ref', ref: { kind: 'file', id: f.id }, x, y, width: w, height: h };
        C.doc.nodes.push(node);
        C.sel = new Set([node.id]);
      }
      placed += 1;
    }
    if (placed) change(`Uploaded ${placed} file${placed === 1 ? '' : 's'}`);
  }

  function triggerDeviceUpload(at = null) {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.multiple = true;
    inp.accept = 'image/*,video/*,audio/*,.glb,.gltf,.pdf,.txt,.md';
    inp.onchange = () => { if (inp.files?.length) placeUploadedFiles(inp.files, at); };
    inp.click();
  }

  // ───────────────────────── drawing nodes
  function nodeStyleAttrs(n) {
    const st = n.style || {};
    const hex = swatchHex(n.color);
    const fill = st.fill || (n.type === 'text' ? 'card' : '');
    const border = st.border || '';
    const size = st.fontSize || (n.type === 'text' ? 'md' : '');
    const align = st.align || '';
    const attrs = [];
    if (fill) attrs.push(`data-xn-fill="${esc(fill)}"`);
    if (border) attrs.push(`data-xn-border="${esc(border)}"`);
    if (size) attrs.push(`data-xn-size="${esc(size)}"`);
    if (align) attrs.push(`data-xn-align="${esc(align)}"`);
    if (hex) attrs.push('data-xn-tinted="1"');
    return {
      attr: attrs.length ? ' ' + attrs.join(' ') : '',
      cssVar: hex ? `--xn-tint:${hex};` : '',
    };
  }

  function nodeHtml(n) {
    const sel = C.sel.has(n.id) ? ' cv-n--sel' : '';
    const sa = nodeStyleAttrs(n);
    const pos = `style="${sa.cssVar}left:${n.x}px;top:${n.y}px;width:${n.width}px;height:${n.height}px"`;
    const grips = C.can?.edit ? `<i class="xn-grip xn-grip--tl" data-cv-grip="${esc(n.id)}" data-c="tl"></i><i class="xn-grip xn-grip--bl" data-cv-grip="${esc(n.id)}" data-c="bl"></i><i class="xn-grip xn-grip--br" data-cv-grip="${esc(n.id)}" data-c="br"></i><i class="cv-port-in" data-cv-port-in="${esc(n.id)}" title="Input connection">${ic('plus')}</i><i class="cv-wire" data-cv-wire="${esc(n.id)}" title="Drag to another node to connect">${ic('plus')}</i>` : '';
    const xn = (kind, label, inner, opts = {}) => `<div class="cv-n xn xn--${kind}${opts.noWho ? ' xn--plain' : ''}${opts.cls || ''}${sel}" data-cv-node="${esc(n.id)}"${sa.attr}${opts.attr || ''} ${pos}><div class="xn-label"${opts.labelAttr || ''}>${opts.rawIcon || ic(opts.icon || 'doc')}<b>${esc(label)}</b>${opts.em ? `<em>${esc(opts.em)}</em>` : ''}</div><div class="xn-edge"><div class="xn-obj">${inner}</div></div>${opts.noWho ? '' : whoOf(n)}${grips}</div>`;
    const card = ({ top = '', title = '', foot = '', url = '', titleCls = '' }) => `<div class="xn-card">${top ? `<div class="xn-card-top">${top}</div>` : ''}<b class="cv-task-t${titleCls}">${esc(title)}</b><div class="xn-card-f">${foot}<span class="tk-sp"></span>${url ? `<a class="cv-open" href="${esc(url)}" title="Open">${ic('open')}</a>` : ''}</div></div>`;
    const gone = (label, why, icon) => xn('gone', label, `<div class="xn-card"><b class="cv-task-t">Not available</b><span class="tk-dim">${esc(why)}</span></div>`, { noWho: true, icon });

    if (n.type === 'media') return mediaNode(n, xn);
    if (n.type === 'frame') {
      const inside = C.doc.nodes.some((c) => c.id !== n.id && c.type !== 'frame' && c.type !== 'group' && c.x >= n.x && c.y >= n.y && c.x + c.width <= n.x + n.width && c.y + c.height <= n.y + n.height);
      return xn('frame', n.label || 'Frame', inside ? '' : '<div class="xn-frame-empty">Drop cards or media inside frame</div>', { noWho: true, icon: 'hash', em: n.ratio || '', labelAttr: ` data-cv-edit="${esc(n.id)}"` });
    }
    if (n.type === 'timeline') {
      const inner = window.XENO_CANVAS_TIMELINE ? window.XENO_CANVAS_TIMELINE.renderNode(n, studioCtx()) : '<div class="xtl"><div class="xtl-empty">Timeline loading…</div></div>';
      return xn('timeline', n.timeline?.label || 'Timeline', inner, { noWho: true, rawIcon: ICO.scissors, em: n.timeline?.clips?.length ? `${n.timeline.clips.length} clip${n.timeline.clips.length === 1 ? '' : 's'}` : '' });
    }
    if (n.type === 'director3d') {
      const inner = window.XENO_CANVAS_DIRECTOR3D ? window.XENO_CANVAS_DIRECTOR3D.renderNode(n, studioCtx()) : '<div class="xd3-card">3D Director loading…</div>';
      return xn('director3d', n.scene3d?.label || '3D Director Console', inner, { noWho: true, rawIcon: ICO.director3d });
    }
    if (n.type === 'agent') return agentNode(n, xn);
    if (n.type === 'group') return xn('group', n.label || 'Group', '', { noWho: true, icon: 'layers', labelAttr: ` data-cv-edit="${esc(n.id)}"` });
    if (n.type === 'text') {
      const isEditing = C.editing === n.id;
      const body = isEditing
        ? `<textarea class="cv-text-ed" data-cv-text="${esc(n.id)}" aria-label="Note" placeholder="Write a note… (Markdown supported)">${esc(n.text)}</textarea>`
        : `<div class="cv-text">${n.text ? (window.XENO_TASKS?.md ? window.XENO_TASKS.md(n.text, null, {}) : esc(n.text)) : '<span class="xn-note-ph">Double-click to write a note…</span>'}</div>`;
      return `<div class="cv-n xn xn--note xn--plain${isEditing ? ' xn--editing' : ''}${sel}" data-cv-node="${esc(n.id)}"${sa.attr} ${pos}><div class="xn-label">${ic('edit')}<b>Note</b></div><div class="xn-edge"><div class="xn-obj">${body}</div></div>${grips}</div>`;
    }
    if (n.type === 'link') {
      let host = n.url; try { host = new URL(n.url).host; } catch {}
      return xn('link', host, `<div class="xn-card xn-linkc"><b class="cv-task-t">${esc(host)}</b><a href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">${esc(n.url)}</a></div>`, { noWho: true, icon: 'link' });
    }
    if (n.ref.kind === 'tenet') {
      const r = ((C.refs || {}).tenet || {})[n.ref.id] || { loading: true };
      if (r.missing) return gone('Tenet', 'Retired, or not shared with you', 'check');
      const st = r.state ? { held: 'Held', lapsed: 'Lapsed', error: 'Error' }[r.state] : 'Never assayed';
      return xn('tenet', r.key || 'Tenet', card({ top: `<span class="xn-verdict-dot"></span><small class="cv-verdict">${esc(st)}${r.at ? ' · ' + esc(new Date(r.at).toLocaleDateString()) : ''}${r.superseded ? ' · superseded' : ''}</small>`, title: r.claim || '…' }), { noWho: true, icon: 'check', cls: ` cv-n--tenet cv-n--v-${esc(r.state || 'none')}`, em: 'Verdict' });
    }
    if (n.ref.kind === 'project' && n.id === 'root-project') {
      const r = ((C.refs || {}).project || {})[n.ref.id] || {};
      if (!r.missing) return xn('project', '', `<div class="xn-title">${esc(r.name || '…')}</div><div class="xn-facts"><span><b>${r.openTasks ?? 0}</b> open</span><span><b>${r.doneTasks ?? 0}</b> done</span></div>`, { noWho: true, icon: 'folder', attr: ' data-cv-kind="project"' }).replace('<div class="xn-label">', '<div class="xn-label" hidden>');
    }
    if (WF[n.ref.kind]) {
      const r = ((C.refs || {})[n.ref.kind] || {})[n.ref.id] || { loading: true }, [label, icon] = WF[n.ref.kind];
      if (r.missing) return gone(label, 'Gone, or not shared with you', icon);
      const st = r.status || '';
      return xn(n.ref.kind, label, card({ top: `<small class="cv-st cv-st--${esc(st)}">${esc(STATUS[st] || st)}</small>`, title: r.name || r.title || r.agent || '…', foot: `<small class="tk-dim">${esc(wfLine(n.ref.kind, r))}</small>`, url: r.url }), { noWho: true, icon, cls: ` cv-n--wf cv-n--${n.ref.kind}`, attr: ` data-cv-kind="${n.ref.kind}"` });
    }
    if (n.ref.kind === 'generation') {
      const g = (C.refs.generation || {})[n.ref.id] || {}, bad = g.missing || ['failed', 'cancelled'].includes(g.state);
      return xn('media', (g.prompt || 'Image').split(/[,.]/)[0].slice(0, 34) || 'Image', `<div class="xn-media"><span class="xn-crop a"></span><span class="xn-crop b"></span><span class="xn-crop c"></span><span class="xn-crop d"></span><div class="xn-ask">${bad ? 'Didn’t finish' : 'Generating…'}</div>${bad ? '' : '<div class="xn-run"></div>'}</div>`, { icon: 'image', cls: bad ? ' xn--gone' : '', attr: ` data-cv-generation="${esc(n.ref.id)}"` });
    }
    if (n.ref.kind !== 'task') {
      const r = ((C.refs || {})[n.ref.kind] || {})[n.ref.id] || { loading: true }, isF = n.ref.kind === 'file';
      if (isF && r.doc) return xn('doc', r.name?.replace(/\.xdoc$/, '') || 'Document', docBody(n), { icon: 'doc' });
      if (n.ref.kind === 'chat' && !r.missing) return xn('chat', r.title || 'Chat', chatBody(n, r), { icon: 'chat', cls: FRAMES.has(n.id) ? ' xn--live' : '' }).replace('</div><div class="xn-edge">', FRAMES.has(n.id) ? `<button class="xn-close" data-cv-act="chat-done" data-arg="${esc(n.id)}">Done</button></div><div class="xn-edge">` : '</div><div class="xn-edge">');
      if (isF && r.version && /^image\/(jpeg|png|gif|webp)$/.test(String(r.type))) return xn('image', r.name || 'Image', `<div class="xn-media"><img alt="${esc(r.name)}" src="/api/library/assets/${esc(r.version)}/content" draggable="false"></div>`, { icon: 'image' });
      if (isF && r.version && /^video\//.test(String(r.type))) return xn('media', r.name || 'Video', `<div class="xn-media"><video src="/api/library/assets/${esc(r.version)}/content" controls preload="metadata"></video></div>`, { icon: 'play' });
      if (isF && r.version && /^audio\//.test(String(r.type))) {
        const bars = Array.from({ length: 24 }, (_, i) => `<i style="height:${24 + ((i * 37) % 72)}%"></i>`).join('');
        return xn('file', r.name || 'Audio', `<div class="xn-audio-card"><b class="cv-task-t">${esc(r.name || 'Audio')}</b><div class="xn-audio-wave">${bars}</div><audio src="/api/library/assets/${esc(r.version)}/content" controls preload="metadata"></audio></div>`, { noWho: true, icon: 'play' });
      }
      if (r.missing) return gone(isF ? 'File' : 'Chat', 'Deleted, or not shared with you', isF ? 'file' : 'chat');
      const size = r.bytes != null ? (r.bytes > 1e6 ? (r.bytes / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(r.bytes / 1e3)) + ' KB') : '';
      const ext = (String(r.name || '').match(/\.([a-z0-9]{1,6})$/i) || [, String(r.type || '').split('/')[1] || 'file'])[1].slice(0, 6).toUpperCase();
      return xn('file', r.name || 'File', `<div class="xn-card xn-filec"><div class="xn-ext">${esc(r.loading ? '' : ext)}</div><b class="cv-task-t">${esc(r.name || '…')}</b><div class="xn-card-f"><small class="tk-dim">${esc([r.type, size].filter(Boolean).join(' · '))}</small><span class="tk-sp"></span>${r.url ? `<a class="cv-open" href="${esc(r.url)}" title="Open">${ic('open')}</a>` : ''}</div></div>`, { icon: 'file' });
    }
    const t = C.records[n.ref.id] || { key: n.ref.id, loading: true };
    if (t.missing) return gone(n.ref.id, 'Deleted, or not shared with you', 'check');
    const step = STEPS.indexOf(t.status);
    return xn('task', 'Task', `<div class="xn-task"><div class="xn-tk"><span class="tk-dot tk-dot--${esc(t.status || 'todo')}"></span>${esc(LABEL[t.status] || '')}${readyBadge(t.key)}</div><b class="cv-task-t">${esc(t.title || '…')}</b><div class="xn-steps">${STEPS.map((x, i) => `<button class="${i <= step ? 'on' : ''}" data-cv-act="step" data-arg="${esc(t.key)}|${x}" title="${esc(LABEL[x])}" aria-label="${esc(LABEL[x])}"></button>`).join('')}</div></div>`, { attr: ` data-cv-task="${esc(t.key)}"`, icon: 'check', em: t.key });
  }

  const STEPS = ['todo', 'in_progress', 'in_review', 'done'];
  function itemKey(n) {
    if (n.type === 'xeno-ref' && ['file', 'chat', 'generation'].includes(n.ref.kind)) return n.ref.kind + ':' + n.ref.id;
    if (n.type === 'media') return n.media.versions.length ? 'file:' + n.media.versions[0] : n.media.generation ? 'generation:' + n.media.generation : null;
    return null;
  }
  function whoOf(n) {
    const task = n.type === 'xeno-ref' && n.ref.kind === 'task' ? C.records[n.ref.id] : null, key = C.peopleLive ? itemKey(n) : null, live = key ? ((C.refs.people || {})[key] || [])[0] : null;
    const p = task ? (task.delegate ? { name: task.delegate.name, agent: true } : task.assignee) : key ? (live ? { name: live.name, agent: live.kind === 'agent' } : null) : (C.people || []).find((x) => String(x.id) === String(n.who));
    const mark = p ? esc(String(p.name || '?').slice(0, 1).toUpperCase()) : ic('plus');
    return `<button class="xn-who ${p ? (p.agent || p.kind === 'agent' ? 'agent' : '') : 'none'}" data-cv-act="who" data-arg="${esc(n.id)}" title="${p ? 'Assigned to ' + esc(p.name) : 'Assign someone'}" aria-label="${p ? 'Assigned to ' + esc(p.name) : 'Assign someone'}"${C.can?.edit ? '' : ' disabled'}>${mark}</button>`;
  }

  function agentNode(n, xn) {
    const a = n.agent || {};
    const running = UI.agentRunning.has(n.id);
    const wired = upstreamCountOf(n);
    const modeLbl = { markdown: 'Brief', prompt: 'Prompt', storyboard: 'Storyboard', task: 'Task Spec' }[a.mode] || 'Brief';
    const modelDisp = a.lastModel || (a.model?.startsWith('acp::') ? `ACP · ${a.model.split('::').slice(2).join('/')}` : a.model) || 'Auto model';
    const body = running
      ? '<div class="xag-body"><span class="xag-empty">Running agent with wired canvas context…</span></div><div class="xn-run"></div>'
      : a.output
        ? `<div class="xag-body">${esc(a.output)}</div>`
        : `<div class="xag-body"><span class="xag-empty">${esc(a.prompt || 'Wire Notes, Tasks, Docs, or 3D Scenes into this card, write an instruction below, and click Run Agent.')}</span></div>`;
    const foot = a.output ? `<div class="xag-foot">
      <button class="xag-btn xag-btn--pri" data-cv-act="agent-run" data-arg="${esc(n.id)}"${running ? ' disabled' : ''}>Run</button>
      <button class="xag-btn" data-cv-act="agent-to-media" data-arg="${esc(n.id)}|image">→ Image</button>
      <button class="xag-btn" data-cv-act="agent-to-media" data-arg="${esc(n.id)}|video">→ Video</button>
      <button class="xag-btn" data-cv-act="agent-to-task" data-arg="${esc(n.id)}">→ Task</button>
      <button class="xag-btn" data-cv-act="agent-copy" data-arg="${esc(n.id)}">Copy</button>
    </div>` : `<div class="xag-foot">
      <button class="xag-btn xag-btn--pri" data-cv-act="agent-run" data-arg="${esc(n.id)}"${running ? ' disabled' : ''}>${running ? 'Running…' : 'Run Agent'}</button>
      <span class="xag-wired" style="margin-left:auto">${wired} wired input${wired === 1 ? '' : 's'}</span>
    </div>`;
    const inner = `<div class="xag-card">
      <div class="xag-head"><span class="xag-badge">${esc(modeLbl)}</span><span class="xag-model">${esc(modelDisp)}</span><span class="xag-wired">${wired ? `${wired} in` : ''}</span></div>
      ${body}
      ${foot}
    </div>`;
    return xn('agent', a.label || 'AI Agent', inner, { noWho: true, rawIcon: ICO.agent, em: running ? 'Running…' : a.ranAt ? 'Ready' : '' });
  }

  function mediaNode(n, xn) {
    const m = n.media;
    if (m.kind === 'audio') {
      const f = mediaOut(m);
      const bars = Array.from({ length: 28 }, (_, i) => `<i style="height:${24 + ((i * 37) % 72)}%"></i>`).join('');
      const inner = f.version
        ? `<div class="xn-audio-card"><b class="cv-task-t">${esc(m.label || f.name || 'Audio')}</b><div class="xn-audio-wave">${bars}</div><audio src="/api/library/assets/${esc(f.version)}/content" controls preload="metadata"></audio></div>`
        : '<div class="xn-audio-card"><b class="cv-task-t">Audio Track</b><small class="tk-dim">Upload audio or extract audio from a video card</small></div>';
      return xn('file', m.label || 'Audio', inner, { noWho: true, icon: 'play', attr: ' data-cv-media="audio"' });
    }
    const activeGens = [m.generation, ...(m.generationIds || [])].filter(Boolean);
    const liveGens = activeGens.map((gid) => (C.refs.generation || {})[gid]).filter((g) => g && !g.missing && !['failed', 'cancelled', 'succeeded'].includes(g.state));
    const running = activeGens.length > 0 && (liveGens.length > 0 || activeGens.some((gid) => !(C.refs.generation || {})[gid]));
    const f = mediaOut(m), isV = m.kind === 'video';
    const refs = upstreamRefsOf(n), firstRef = refs[0];
    const label = (m.label || m.prompt.split(/[,.]/)[0] || (isV ? 'Video' : 'Image')).slice(0, 34);
    const stateLabel = liveGens[0]?.state === 'queued' ? 'Queued…' : 'Creating…';
    const badge = running ? `<div class="xn-gen-badge"><span class="xn-gen-dot"></span>${esc(stateLabel)}${activeGens.length > 1 ? ` (${activeGens.length})` : ''}</div>` : '';
    const empty = `<span class="xn-crop a"></span><span class="xn-crop b"></span><span class="xn-crop c"></span><span class="xn-crop d"></span><div class="xn-ask">${running ? stateLabel : refs.length ? `${refs.length} reference${refs.length === 1 ? '' : 's'} connected` : isV ? 'Describe the shot below' : 'Describe the image below'}</div>`;
    const shown = !running && f.version
      ? (isV ? `<video src="/api/library/assets/${esc(f.version)}/content" controls preload="metadata"></video>` : `<img alt="${esc(m.prompt || label)}" src="/api/library/assets/${esc(f.version)}/content" draggable="false">`)
      : (firstRef?.version && /^image\//.test(String(firstRef.type || '')) ? `<img class="xn-media-refbg" alt="" src="/api/library/assets/${esc(firstRef.version)}/content" draggable="false">` : '') + badge + empty + (running ? '<div class="xn-run"></div>' : '');
    return xn('media', label, `<div class="xn-media">${shown}</div>`, { icon: isV ? 'play' : 'image', em: m.versions.length > 1 ? `${m.cur + 1} / ${m.versions.length}` : (m.duration && isV ? `${m.duration}s` : ''), attr: ` data-cv-media="${esc(m.kind)}"` });
  }

  // Embedded XENO Docs & Chat frames (preserved 100%)
  function docBody(n) {
    const d = docOf(n.ref.id);
    return `<div class="xn-page"><h3>${esc(d.title || '…')}</h3>${d.markdown ? (window.XENO_TASKS?.md ? window.XENO_TASKS.md(d.markdown, null, {}) : esc(d.markdown)) : ''}</div>`;
  }
  const docs = new Map(), chats = new Map();
  function docOf(id) {
    let d = docs.get(id); if (d) return d; d = {}; docs.set(id, d);
    api('GET', '/api/workspace-docs/' + encodeURIComponent(id)).then((r) => { if (r.ok) { Object.assign(d, { ready: true, title: r.d.doc.title, markdown: r.d.doc.markdown || '', versionId: r.d.doc.versionId, content: r.d.doc.content, xdoc: r.d.doc.xdoc, canEdit: !!r.d.doc.canEdit, format: r.d.doc.format }); draw(); } }).catch(() => {});
    return d;
  }
  const DOCED = new Map();
  async function docEdit(n) {
    if (DOCED.has(n.id) || !window.XENO_DOCS_LIVE) return;
    const d = docOf(n.ref.id); if (!d.ready) return;
    const Lib0 = await window.XENO_DOCS_LIVE.editorLib().catch(() => null);
    if (!Lib0 || !window.XENO_DOCS_LIVE.shareable(Lib0, d)) return toast(!d.canEdit ? 'You can read this document but not write in it' : 'Open it in Write: it has something this editor can’t write here');
    DOCED.set(n.id, { el: document.createElement('i'), opening: true, file: n.ref.id });
    const me = { id: P.user && P.user.id, name: (P.user && (P.user.display_name || P.user.username)) || 'Someone' };
    const [Lib, liveDoc] = await Promise.all([window.XENO_DOCS_LIVE.editorLib(), window.XENO_DOCS_LIVE.open(n.ref.id, { content: d.content, xdoc: d.xdoc, versionId: d.versionId, title: d.title, canEdit: true, me })]).catch(() => []);
    const slot = DOCED.get(n.id);
    if (!slot || !Lib || !liveDoc) { DOCED.delete(n.id); if (liveDoc) liveDoc.close(); return toast('The document couldn’t be opened for writing'); }
    const el = document.createElement('div'); el.className = 'xn-frame xn-docframe'; el.dataset.cvFrame = n.id; el.dataset.cvDoc = n.ref.id;
    const page = document.createElement('div'); page.className = 'xn-page xn-page--live'; el.append(page);
    const ctrl = new Lib.DocumentController({ host: { emit: (port) => { if (port === 'save') liveDoc.requestSave(); } } });
    ctrl.load({ id: n.ref.id, versionId: liveDoc.version(), title: liveDoc.title(), content: d.content });
    const unmount = Lib.mountDocumentSurface(page, ctrl, { shared: true, history: false, extensions: liveDoc.extensions(), label: 'Document text', placeholder: 'Write…' });
    DOCED.set(n.id, { el, live: liveDoc, unmount, ctrl, file: n.ref.id });
    C.editing = n.id; C.sel = new Set([n.id]); draw();
    setTimeout(() => page.querySelector('.ProseMirror')?.focus(), 0);
  }
  function docDone(id) {
    const e = DOCED.get(id); if (!e) return; DOCED.delete(id);
    if (e.unmount) e.unmount(); e.el.remove();
    if (C.editing === id) C.editing = null;
    if (e.live) e.live.close().then(() => { docs.delete(e.file); draw(); });
    draw();
  }
  function chatBody(n, r) {
    const k = n.ref.id; let c = chats.get(k);
    if (!c) { c = { msgs: [] }; chats.set(k, c); api('GET', '/api/chat/conversations/' + encodeURIComponent(k)).then((x) => { if (x.ok) { c.msgs = (x.d.messages || x.d.conversation?.messages || []).slice(-8); draw(); } }).catch(() => {}); }
    const textOf = (m) => (typeof m.content === 'string' ? m.content : (m.text || ''));
    const here = chatPathOf(r);
    return `<div class="xn-chat"><div class="xn-thread">${c.msgs.map((m) => (m.role === 'user' ? `<div class="xn-msg--me">${esc(textOf(m))}</div>` : `<div class="xn-msg"><small>${esc(m.agent_name || 'XENO')}</small>${esc(textOf(m))}</div>`)).join('') || '<span class="tk-dim">This chat stays with the project.</span>'}</div>${here ? `<div class="xn-sayrow"><button class="xn-say" data-cv-act="chat-here" data-arg="${esc(n.id)}">Reply…</button>${r.url ? `<a class="cv-open" href="${esc(r.url)}" title="Open in Chat" aria-label="Open in Chat">${ic('open')}</a>` : ''}</div>` : `<a class="xn-say" href="${esc(r.url || '#')}">Continue in Chat</a>`}</div>`;
  }
  function chatPathOf(r) {
    const u = String(r && r.url || ''); let m = u.match(/\/apps\/chat\/projects\/([\w-]+)\/c\/([\w-]+)$/);
    if (m) return `/chat/projects/${m[1]}/c/${m[2]}`;
    m = u.match(/\/apps\/chat\/([\w-]+)$/); return m ? `/chat/c/${m[1]}` : null;
  }
  const FRAMES = new Map();
  function drawFrames() {
    const layer = document.querySelector('[data-cv-frames]'); if (!layer) return;
    for (const [id, e] of DOCED) {
      if (e.opening) continue;
      const n = nodeById(id); if (!n) { docDone(id); continue; }
      if (e.el.parentNode !== layer) layer.append(e.el);
      Object.assign(e.el.style, { left: n.x + 'px', top: n.y + 'px', width: n.width + 'px', height: n.height + 'px' });
    }
    for (const [id, f] of FRAMES) {
      const n = nodeById(id), r = n && n.type === 'xeno-ref' && n.ref.kind === 'chat' ? fileOrChat(n) : null, path = r && !r.missing ? chatPathOf(r) : null;
      if (!path) { f.el.remove(); FRAMES.delete(id); continue; }
      if (f.el.parentNode !== layer || f.path !== path) {
        f.el.remove(); f.path = path;
        f.el = document.createElement('div'); f.el.className = 'xn-frame'; f.el.dataset.cvFrame = id;
        f.el.innerHTML = `<iframe title="Chat" allow="clipboard-read; clipboard-write; microphone" src="${esc(path)}"></iframe>`;
        f.el.firstChild.addEventListener('load', () => { try { const d = f.el.firstChild.contentDocument, css = document.getElementById('xw-chat-frame')?.contentDocument?.getElementById('xw-composer')?.textContent; if (d && css && !d.getElementById('xw-composer')) { const st = d.createElement('style'); st.id = 'xw-composer'; st.textContent = css; (d.head || d.documentElement).appendChild(st); } } catch {} });
        layer.append(f.el);
      }
      Object.assign(f.el.style, { left: n.x + 'px', top: n.y + 'px', width: n.width + 'px', height: n.height + 'px' });
    }
  }
  function chatHere(id) { const n = nodeById(id); if (!n || FRAMES.has(id)) return; FRAMES.set(id, { el: document.createElement('i'), path: null }); C.sel = new Set([id]); draw(); }
  function chatDone(id) { const f = FRAMES.get(id); if (!f) return; f.el.remove(); FRAMES.delete(id); const n = nodeById(id); if (n) chats.delete(n.ref.id); draw(); }

  // Dependency graph
  function readyBadge(key) {
    const n = C.deps && C.deps.get(key); if (!n || n.done) return '';
    return n.ready ? '<em class="tk-chip cv-ready" data-cv-ready="yes" title="Every blocker is done">Ready</em>' : `<em class="tk-chip cv-wait" data-cv-ready="no" title="Waiting on unfinished work">Waiting on ${n.blockedBy.length}</em>`;
  }
  async function loadDeps() {
    if (!C.project) return null;
    const r = await api('GET', '/api/orchestrator/graph?project=' + encodeURIComponent(C.project.id)).catch(() => null);
    if (!r || !r.ok) return null;
    const g = r.d.graph; C.deps = new Map(g.nodes.filter((n) => n.kind === 'task').map((n) => [n.key, n])); C.depGraph = g;
    return g;
  }
  async function layoutDeps() {
    const g = await loadDeps(); if (!g) return toast('The dependency graph couldn’t be loaded');
    const tasksOnly = g.nodes.filter((n) => n.kind === 'task'), byRef = new Map(g.nodes.map((n) => [n.ref, n]));
    const edges = g.edges.filter((e) => byRef.get(e.from)?.kind === 'task' && byRef.get(e.to)?.kind === 'task');
    if (!edges.length) { draw(); return toast('No dependencies yet — connect two tasks and pick “Blocks”'); }
    const involved = new Set(edges.flatMap((e) => [e.from, e.to]));
    const depth = new Map(); const into = new Map();
    for (const e of edges) (into.get(e.to) || into.set(e.to, []).get(e.to)).push(e.from);
    const d = (ref, seen = new Set()) => { if (depth.has(ref)) return depth.get(ref); if (seen.has(ref)) return 0; seen.add(ref); const v = Math.max(-1, ...(into.get(ref) || []).map((x) => d(x, seen))) + 1; depth.set(ref, v); return v; };
    for (const ref of involved) d(ref);
    before();
    const at = new Map(C.doc.nodes.filter((n) => n.type === 'xeno-ref' && n.ref.kind === 'task').map((n) => [n.ref.id, n]));
    const c = centre(), rows = new Map();
    for (const t of tasksOnly.filter((t) => involved.has(t.ref)).sort((a, b) => depth.get(a.ref) - depth.get(b.ref) || a.key.localeCompare(b.key, undefined, { numeric: true }))) {
      const col = depth.get(t.ref), row = rows.get(col) || 0; rows.set(col, row + 1);
      const x = snap(c.x - 300 + col * 320), y = snap(c.y - 120 + row * 150);
      const n = at.get(t.key);
      if (n) { n.x = x; n.y = y; } else { const nn = { id: uid(), type: 'xeno-ref', ref: { kind: 'task', id: t.key }, x, y, width: 260, height: 120 }; C.doc.nodes.push(nn); at.set(t.key, nn); C.records[t.key] = C.records[t.key] || { key: t.key, title: t.title, status: t.status }; }
    }
    for (const e of edges) {
      const a = at.get(byRef.get(e.from).key), b = at.get(byRef.get(e.to).key); if (!a || !b) continue;
      const have = C.doc.edges.find((x) => x.fromNode === a.id && x.toNode === b.id);
      if (have) { have.xeno = { link: 'blocks' }; have.toEnd = 'arrow'; } else C.doc.edges.push({ id: uid(), fromNode: a.id, toNode: b.id, toEnd: 'arrow', xeno: { link: 'blocks' } });
    }
    change('Dependencies laid out'); fit(); draw();
  }

  // Smooth cubic Bezier edges SVG
  function edgesSvg() {
    const out = [];
    for (const e of C.doc.edges) {
      const a = nodeById(e.fromNode), b = nodeById(e.toNode); if (!a || !b) continue;
      const { d, mx, my } = bezierBetween(a, b);
      const kind = e.xeno?.link;
      const sel = C.sel.has('e:' + e.id);
      out.push(`<g class="cv-e${kind ? ' cv-e--link' : ''}${sel ? ' cv-e--sel' : ''}" data-cv-edge="${esc(e.id)}"><path d="${d}" class="cv-e-hit"/><path d="${d}" class="cv-e-line"${e.toEnd === 'none' ? '' : ' marker-end="url(#cv-arrow)"'}/>${kind || e.label ? `<foreignObject x="${mx - 70}" y="${my - 11}" width="140" height="22"><div class="cv-e-label">${esc(kind ? LINK[kind] : e.label)}</div></foreignObject>` : ''}</g>`);
    }
    return out.join('');
  }

  function draw() {
    const world = document.querySelector('[data-cv-world]'); if (!world || !C.doc) return;
    const { x, y, z } = C.view;
    world.style.transform = `translate(${x}px,${y}px) scale(${z})`;
    const stage = document.querySelector('[data-cv-stage]');
    if (stage) {
      stage.style.backgroundPosition = `${x}px ${y}px`;
      stage.style.backgroundSize = `${24 * z}px ${24 * z}px`;
      stage.style.cursor = UI.mode === 'pan' ? 'grab' : '';
    }
    const bgNodes = C.doc.nodes.filter((n) => n.type === 'group' || n.type === 'frame');
    const rest = C.doc.nodes.filter((n) => n.type !== 'group' && n.type !== 'frame');
    const typing = world.querySelector('[data-cv-text]'), caret = typing && document.activeElement === typing ? [typing.selectionStart, typing.selectionEnd] : null;
    world.querySelector('[data-cv-nodes]').innerHTML = [...bgNodes, ...rest].map(nodeHtml).join('');
    world.querySelector('[data-cv-edges]').innerHTML = edgesSvg();
    const zl = document.querySelectorAll('[data-cv-zoom]'); zl.forEach((el) => { el.textContent = Math.round(z * 100) + '%'; });
    drawPeople(); drawActionBar(); drawDock(); drawFrames(); drawFoot(); drawDrawer();
    window.XENO_CANVAS_TOOLS?.renderMinimap?.(studioCtx());
    const ed = world.querySelector('[data-cv-text]'); if (ed && document.activeElement !== ed) { ed.focus(); const at = caret || [ed.value.length, ed.value.length]; ed.setSelectionRange(at[0], at[1]); }
    inspector();
  }

  const setHtml = (el, html) => { if (el.__html !== html) { el.innerHTML = html; el.__html = html; } };

  // ───────────────────────── Floating Action Bar & Node Appearance Popover
  function styleBtnHtml(n) {
    const open = UI.stylePop === n.id;
    const hex = swatchHex(n.color);
    return `<button class="xn-actbtn xn-actbtn--icon xn-actbtn--style${open ? ' on' : ''}" data-cv-act="node-style" data-arg="${esc(n.id)}" title="Appearance" aria-label="Appearance" aria-expanded="${open ? 'true' : 'false'}">${ICO.appearance}${hex ? `<i class="xn-style-pip" style="background:${esc(hex)}"></i>` : ''}</button>`;
  }

  function stylePopHtml(n, popPos) {
    if (UI.stylePop !== n.id) return '';
    const st = n.style || {};
    const isNote = n.type === 'text';
    const isContainer = n.type === 'frame' || n.type === 'group';
    const defFill = isNote ? 'card' : isContainer ? 'outline' : 'card';
    const defBorder = n.type === 'group' ? 'dashed' : 'solid';
    const curFill = st.fill || defFill;
    const curBorder = st.border || defBorder;
    const curSize = st.fontSize || 'md';
    const curAlign = st.align || 'left';
    const curColor = String(n.color || '');
    const fills = isNote
      ? [['card', 'Card'], ['tinted', 'Tinted'], ['outline', 'Outline'], ['plain', 'None']]
      : isContainer
        ? [['outline', 'Subtle'], ['card', 'Card'], ['tinted', 'Tinted'], ['plain', 'None']]
        : [['card', 'Card'], ['tinted', 'Tinted'], ['outline', 'Outline']];
    const hasCustom = !!(curColor || curFill !== defFill || curBorder !== defBorder || (isNote && (curSize !== 'md' || curAlign !== 'left')));
    const posCls = popPos === 'right' ? ' xn-style-pop--right' : popPos === 'left' ? ' xn-style-pop--left' : '';
    return `<div class="xn-style-pop${posCls}" data-cv-style-pop role="dialog" aria-label="Node appearance">
      <div class="xn-sp-sec">
        <span class="xn-sp-lbl">Surface</span>
        <div class="xn-seg">${fills.map(([k, l]) => `<button type="button" class="${curFill === k ? 'on' : ''}" data-cv-style-set="fill:${k}">${l}</button>`).join('')}</div>
      </div>
      <div class="xn-sp-sec">
        <span class="xn-sp-lbl">Color</span>
        <div class="xn-swatches">${NODE_COLORS.map(([k, label, hex]) => `<button type="button" class="xn-sw${curColor === k ? ' on' : ''}${!k ? ' xn-sw--none' : ''}" data-cv-style-set="color:${k}" title="${esc(label)}" aria-label="${esc(label)}" aria-pressed="${curColor === k ? 'true' : 'false'}"><i${hex ? ` style="background:${hex}"` : ''}></i></button>`).join('')}</div>
      </div>
      <div class="xn-sp-sec">
        <span class="xn-sp-lbl">Border</span>
        <div class="xn-seg">${[['solid', 'Solid'], ['dashed', 'Dashed'], ['none', 'None']].map(([k, l]) => `<button type="button" class="${curBorder === k ? 'on' : ''}" data-cv-style-set="border:${k}">${l}</button>`).join('')}</div>
      </div>
      ${isNote ? `<div class="xn-sp-sec">
        <span class="xn-sp-lbl">Text</span>
        <div class="xn-sp-row">
          <div class="xn-seg">${[['sm', 'S'], ['md', 'M'], ['lg', 'L'], ['xl', 'XL']].map(([k, l]) => `<button type="button" class="${curSize === k ? 'on' : ''}" data-cv-style-set="fontSize:${k}">${l}</button>`).join('')}</div>
          <div class="xn-seg xn-seg--align">${[['left', 'Left'], ['center', 'Center']].map(([k, l]) => `<button type="button" class="${curAlign === k ? 'on' : ''}" data-cv-style-set="align:${k}">${l}</button>`).join('')}</div>
        </div>
      </div>` : ''}
      ${hasCustom ? '<div class="xn-sp-foot"><button type="button" class="xn-sp-reset" data-cv-style-reset>Reset appearance</button></div>' : ''}
    </div>`;
  }

  function drawActionBar() {
    const bar = document.querySelector('[data-cv-actbar]'); if (!bar) return;
    const n = C.sel.size === 1 ? nodeById([...C.sel][0]) : null;
    if (UI.stylePop && (!n || n.id !== UI.stylePop)) UI.stylePop = null;
    if (!n || !C.can?.edit || UI.dockPop || (drag && drag.pushed && (drag.kind === 'size' || drag.kind === 'move'))) { bar.hidden = true; bar.__k = null; return; }
    const z = C.view.z;
    const stage = document.querySelector('[data-cv-stage]');
    let bx = n.x + n.width / 2;
    let by = n.y - 34 / z;
    let popPos = 'above';
    let popSidePx = 164;
    if (stage) {
      const sw = stage.clientWidth || 1000;
      const sx = C.view.x + bx * z;
      const sy = C.view.y + by * z;
      const clampedSx = Math.max(150, Math.min(sx, sw - 150));
      const clampedSy = Math.max(44, sy);
      bx = (clampedSx - C.view.x) / z;
      by = (clampedSy - C.view.y) / z;
      if (clampedSy < 310) {
        const rightGap = Math.max(96, Math.round((n.x + n.width) * z + C.view.x - clampedSx + 24));
        const leftGap = Math.max(96, Math.round(clampedSx - (n.x * z + C.view.x) + 24));
        if (clampedSx + rightGap + 260 <= sw - 12) { popPos = 'right'; popSidePx = rightGap; }
        else { popPos = 'left'; popSidePx = leftGap; }
      }
    }
    bar.hidden = false;
    bar.style.left = `${bx}px`;
    bar.style.top = `${by}px`;
    bar.style.setProperty('--xn-pop-side', `${popSidePx}px`);
    bar.style.transform = `translate(-50%, -100%) scale(${1 / z})`;

    const f = primaryFileOf(n);
    const key = JSON.stringify([n.id, n.type, f?.version || '', n.timeline?.clips?.length || 0, C.rev, UI.stylePop === n.id, popPos, n.color || '', n.style || null]);
    if (bar.__k === key) return;
    bar.__k = key;

    if (n.type === 'timeline' && window.XENO_CANVAS_TIMELINE) {
      const tlHtml = window.XENO_CANVAS_TIMELINE.actionBar(n, studioCtx()).replace(/(<button[^>]*data-cv-act="dup-node")/, styleBtnHtml(n) + '$1');
      bar.innerHTML = tlHtml + stylePopHtml(n, popPos);
      return;
    }
    if (n.type === 'director3d' && window.XENO_CANVAS_DIRECTOR3D) {
      const d3Html = window.XENO_CANVAS_DIRECTOR3D.actionBar(n, studioCtx()).replace(/(<button[^>]*data-cv-act="dup-node")/, styleBtnHtml(n) + '$1');
      bar.innerHTML = d3Html + stylePopHtml(n, popPos);
      return;
    }
    const items = [];
    if (n.type === 'text') {
      items.push(`<button class="xn-actbtn" data-cv-act="edit-node" data-arg="${esc(n.id)}" title="Edit note text">${ic('edit')}Edit</button>`);
      items.push('<span class="xn-actsep"></span>');
    } else if (n.type === 'agent') {
      items.push(`<button class="xn-actbtn" data-cv-act="agent-run" data-arg="${esc(n.id)}">${ICO.agent}Run Agent</button>`);
      if (n.agent?.output) {
        items.push(`<button class="xn-actbtn" data-cv-act="agent-to-media" data-arg="${esc(n.id)}|image">→ Image</button>`);
        items.push(`<button class="xn-actbtn" data-cv-act="agent-to-media" data-arg="${esc(n.id)}|video">→ Video</button>`);
        items.push(`<button class="xn-actbtn" data-cv-act="agent-to-task" data-arg="${esc(n.id)}">→ Task</button>`);
      }
      items.push('<span class="xn-actsep"></span>');
    } else if (f?.version) {
      const isImg = /^image\//.test(String(f.type || '')) || (n.type === 'media' && n.media.kind === 'image');
      const isVid = /^video\//.test(String(f.type || '')) || (n.type === 'media' && n.media.kind === 'video');
      items.push(`<button class="xn-actbtn xn-actbtn--icon" data-cv-act="preview-node" data-arg="${esc(n.id)}" title="Preview">${ICO.eye}</button>`);
      items.push(`<a class="xn-actbtn xn-actbtn--icon" href="/api/library/assets/${esc(f.version)}/content?download=1" download="${esc(f.name || 'asset')}" title="Download">${ic('download')}</a>`);
      if (isImg) {
        items.push(`<button class="xn-actbtn" data-cv-act="media-tool" data-arg="${esc(n.id)}|bg-remove-wand" title="Cut out background via XENO Edit">Cutout</button>`);
        items.push(`<button class="xn-actbtn" data-cv-act="media-fx" data-arg="${esc(n.id)}" title="Color grade, filter, resize via XENO Edit">${ICO.fx}Edit FX</button>`);
        items.push(`<button class="xn-actbtn" data-cv-act="media-tool" data-arg="${esc(n.id)}|crop-content" title="Trim transparent bounds">Trim</button>`);
        items.push(`<button class="xn-actbtn" data-cv-act="media-tool" data-arg="${esc(n.id)}|vectorize-svg" title="Convert to SVG vector via XENO Edit">SVG</button>`);
      } else if (isVid) {
        items.push(`<button class="xn-actbtn" data-cv-act="media-tool" data-arg="${esc(n.id)}|grab-frame" title="Capture still frame">Frame</button>`);
        items.push(`<button class="xn-actbtn" data-cv-act="media-tool" data-arg="${esc(n.id)}|extract-audio" title="Extract MP3 audio track">Audio</button>`);
        items.push(`<button class="xn-actbtn" data-cv-act="media-tool" data-arg="${esc(n.id)}|video-to-gif" title="Convert clip to animated GIF">GIF</button>`);
      }
      items.push(`<button class="xn-actbtn" data-cv-act="send-timeline" data-arg="${esc(n.id)}" title="Add to Timeline">${ICO.scissors}Timeline</button>`);
      if (isImg) items.push(`<button class="xn-actbtn" data-cv-act="to-video" title="Animate into video">${ic('play')}Video</button>`);
      items.push(`<button class="xn-actbtn" data-cv-act="draft-post" data-arg="${esc(n.id)}" title="Draft in XENO Post">${ICO.send}Post</button>`);
      items.push('<span class="xn-actsep"></span>');
    }
    if (n.type === 'frame') {
      items.push(`<button class="xn-actbtn" data-cv-act="frame-to-video" data-arg="${esc(n.id)}">${ic('play')}Generate from frame</button>`);
      items.push(`<button class="xn-actbtn" data-cv-act="frame-to-agent" data-arg="${esc(n.id)}">${ICO.agent}Run Agent on frame</button>`);
      items.push('<span class="xn-actsep"></span>');
    }
    if (n.id !== 'root-project') items.push(styleBtnHtml(n));
    if (n.type !== 'xeno-ref') items.push(`<button class="xn-actbtn xn-actbtn--icon" data-cv-act="dup-node" data-arg="${esc(n.id)}" title="Duplicate">${ICO.dup}</button>`);
    items.push(`<button class="xn-actbtn xn-actbtn--icon xn-actbtn--danger" data-cv-act="delete" title="Remove from canvas">${ic('trash')}</button>`);
    bar.innerHTML = items.join('') + stylePopHtml(n, popPos);
  }

  // ───────────────────────── Docked Generator Composer & Settings Popover
  function drawDock() {
    const box = document.querySelector('[data-cv-dock]'); if (!box) return;
    const n = C.sel.size === 1 ? nodeById([...C.sel][0]) : null;
    const off = !n || !C.can?.edit || (drag && drag.kind === 'size') || !(n.type === 'media' || n.type === 'agent' || (n.type === 'xeno-ref' && ['file', 'chat', 'task'].includes(n.ref.kind)));
    if (off) { box.hidden = true; box.__k = null; return; }
    const z = C.view.z;
    const stage = document.querySelector('[data-cv-stage]');
    const dockW = Math.max(n.width * z, 468);
    let leftBoard = n.x;
    if (stage) {
      const sw = stage.clientWidth || 1000;
      const sx = C.view.x + n.x * z;
      const clampedSx = Math.max(66, Math.min(sx, sw - dockW - 18));
      leftBoard = (clampedSx - C.view.x) / z;
    }
    box.hidden = false;
    box.style.left = leftBoard + 'px';
    box.style.top = n.y + n.height + 10 / z + 'px';
    box.style.width = dockW + 'px';
    box.style.transform = `scale(${1 / z})`;

    if (n.type === 'agent') {
      loadAgentModels();
      const a = n.agent, running = UI.agentRunning.has(n.id), wired = upstreamCountOf(n);
      const key = JSON.stringify(['agent', n.id, a.model, a.mode, running, wired, (UI.agentModels || []).length, (UI.acpModels || []).length]);
      if (box.__k === key) return;
      box.__k = key;
      const acpOpts = (UI.acpModels || []).map((m) => `<option value="${esc(m.id)}"${a.model === m.id ? ' selected' : ''}>ACP · ${esc(m.name)}</option>`).join('');
      const xenoOpts = (UI.agentModels || []).map((m) => `<option value="${esc(m.id)}"${a.model === m.id ? ' selected' : ''}>${esc(m.name)}</option>`).join('');
      const modes = [['markdown', 'Brief'], ['prompt', 'Prompt'], ['storyboard', 'Storyboard'], ['task', 'Task Spec']];
      box.innerHTML = `
        <div class="xn-refs" style="padding:8px 10px 4px;justify-content:space-between">
          <div class="xn-seg" style="width:100%">${modes.map(([k, l]) => `<button class="${(a.mode || 'markdown') === k ? 'on' : ''}" data-cv-agent-mode="${k}">${l}</button>`).join('')}</div>
        </div>
        <textarea class="xn-prompt" rows="3" data-cv-agent-prompt="${esc(n.id)}" aria-label="Agent instruction" placeholder="Tell the agent what to synthesize from wired Notes, Tasks, Docs, Media, or 3D scenes…">${esc(a.prompt || '')}</textarea>
        <div class="xn-prompt-meta">
          <span>${wired ? `${wired} upstream node${wired === 1 ? '' : 's'} wired as context` : 'Wire upstream cards with + to feed live context'}</span>
          <span>ACP or XENO Models</span>
        </div>
        <div class="xn-row">
          <select class="xn-sel" style="max-width:250px" data-cv-agent-model="${esc(n.id)}">
            <option value="">Auto (Fastest XENO model)</option>
            ${acpOpts ? `<optgroup label="Your Connected AI Subscriptions (ACP)">${acpOpts}</optgroup>` : ''}
            ${xenoOpts ? `<optgroup label="XENO Platform Models">${xenoOpts}</optgroup>` : ''}
          </select>
          <span class="xn-sp"></span>
          <button class="xn-go" data-cv-act="agent-run" data-arg="${esc(n.id)}"${running ? ' disabled' : ''}>${running ? 'Running…' : 'Run Agent'}</button>
        </div>
      `;
      return;
    }

    const m = n.media;
    const refs = m ? upstreamRefsOf(n) : [];
    const key = JSON.stringify([n.id, m ? [m.model, m.ratio, m.quality, m.resolution, m.refMode, m.duration, m.variants, m.versions, m.cur, m.generation, m.generationIds, !!C.catalog, refs.map((r) => r.version)] : n.ref, UI.dockPop, UI.dockTall, UI.dockBannerOff]);
    if (box.__k === key) return;
    box.__k = key;

    if (!m) {
      const r = n.ref.kind === 'task' ? { url: null } : fileOrChat(n), where = { file: 'In XENO Storage', chat: 'In Conversations', task: 'In Tasks' }[n.ref.kind];
      box.innerHTML = `<div class="xn-row" style="border-top:0"><span class="xn-cost" style="padding-left:6px">${where}</span><span class="xn-sp"></span>${r.url ? `<a class="xn-sub" href="${esc(r.url)}">${ic('open')}Open</a>` : ''}</div>`;
      return;
    }

    const d = modelOf(m), isV = m.kind === 'video';
    const models = C.catalog?.[m.kind] || [];
    const activeGens = [m.generation, ...(m.generationIds || [])].filter(Boolean);
    const running = activeGens.length > 0;
    const ratios = d?.settings?.ratio?.values || (isV ? ['16:9', '9:16'] : ['16:9', '4:3', '1:1', '3:4', '9:16']);
    const qs = d?.settings?.quality?.values || d?.settings?.resolution?.values || (isV ? ['720p'] : ['medium', 'high']);
    const curQ = m.quality || m.resolution || qs[0] || '';
    const refMode = m.refMode || (refs.length > 1 ? 'omni' : refs.length === 1 ? 'start_image' : 'omni');
    const dur = m.duration || 5;
    const variants = m.variants || 1;
    const creditsEst = d?.tariff ? Math.round(d.tariff.maxRetailCredits * variants) : null;

    const vers = m.versions.length > 1 ? `<div class="xn-vers">${m.versions.map((v, i) => { const f = fileOf(v); return `<button class="${i === m.cur ? 'on' : ''}" data-cv-act="ver" data-arg="${i}" aria-label="Version ${i + 1}">${f.version && !isV ? `<img alt="" src="/api/library/assets/${esc(f.version)}/content">` : `<span style="font-size:10px;color:var(--muted)">v${i + 1}</span>`}</button>`; }).join('')}</div>` : '';

    const refChips = refs.map((r, idx) => `<button class="xn-ref-thumb" data-cv-act="mention-ref" data-arg="${esc(r.label)}" title="Insert @${esc(r.label)} in prompt"><span class="xn-ref-idx">${idx + 1}</span>${/^image\//.test(String(r.type || '')) ? `<img alt="" src="/api/library/assets/${esc(bareUuid(r.version))}/content">` : ''}<span>@${esc(r.label)}</span></button>`).join('');

    const allRatios = ['16:9', '4:3', '1:1', '3:4', '9:16'];
    const popHtml = UI.dockPop ? `<div class="xn-pop" data-cv-pop>
      <div class="xn-pop-sec">
        <label>Model &amp; quality</label>
        <div class="xn-pop-row">
          <select class="xn-sel" data-cv-set="model">${models.map((x) => `<option value="${esc(x.id)}"${x.id === (d?.id || m.model) ? ' selected' : ''}>${esc(x.name)}</option>`).join('') || `<option>${esc(m.model || 'Default')}</option>`}</select>
          <select class="xn-sel" data-cv-set="quality">${qs.map((q) => `<option value="${esc(q)}"${q === curQ ? ' selected' : ''}>${esc(q)}</option>`).join('')}</select>
        </div>
      </div>
      ${isV ? `<div class="xn-pop-sec">
        <label>Reference mode</label>
        <div class="xn-seg">
          <button class="${refMode === 'omni' ? 'on' : ''}" data-cv-set-btn="refMode:omni">Omni reference</button>
          <button class="${refMode === 'start_end' || refMode === 'start_image' ? 'on' : ''}" data-cv-set-btn="refMode:start_end">Start &amp; end frame</button>
        </div>
      </div>` : ''}
      <div class="xn-pop-sec">
        <label>Aspect ratio</label>
        <div class="xn-ratios">${allRatios.map((rVal) => {
          const ok = ratios.includes(rVal);
          const [rw, rh] = rVal.split(':').map(Number); const ar = rw / rh;
          return `<button class="xn-ratio-btn${m.ratio === rVal ? ' on' : ''}" data-cv-set-btn="ratio:${rVal}"${ok ? '' : ' disabled title="Not supported by selected model"'}><i style="width:${ar >= 1 ? 15 : Math.round(15 * ar)}px;height:${ar >= 1 ? Math.round(15 / ar) : 15}px"></i>${rVal}</button>`;
        }).join('')}</div>
      </div>
      ${isV ? `<div class="xn-pop-sec">
        <label>Duration</label>
        <div class="xn-slider-row">
          <input type="range" min="5" max="45" step="1" value="${dur}" data-cv-set="duration">
          <span class="xn-slider-val">${dur} s</span>
        </div>
      </div>` : ''}
      <div class="xn-pop-sec">
        <label>Number of result variants</label>
        <div class="xn-seg">${[1, 2, 4].map((v) => `<button class="${variants === v ? 'on' : ''}" data-cv-set-btn="variants:${v}">${v}</button>`).join('')}</div>
      </div>
    </div>` : '';

    const summaryChips = `${esc(d?.name || m.model || 'Model')} · ${esc(m.ratio)}${isV ? ` · ${dur}s` : ''}${curQ ? ` · ${esc(curQ)}` : ''} · ${variants}`;

    box.innerHTML = `
      ${popHtml}
      ${!UI.dockBannerOff ? `<div class="xn-dock-banner"><span>Adjust model, reference mode, aspect ratio, and variants below. Wire upstream nodes to attach references.</span><button data-cv-act="dock-tall" title="Expand prompt">${ic('open')}</button><button data-cv-act="dock-banner-off" title="Dismiss tip">${ic('x')}</button></div>` : ''}
      ${vers}
      <div class="xn-refs">
        <button class="xn-ref-add" data-cv-act="pick-ref">${ic('plus')}Reference</button>
        ${refChips}
      </div>
      <textarea class="xn-prompt${UI.dockTall ? ' xn-prompt--tall' : ''}" rows="${UI.dockTall ? 5 : 3}" data-cv-prompt="${esc(n.id)}" aria-label="Prompt" placeholder="${isV ? 'Describe motion, camera movement, lighting, or reference wired clips with @Name…' : 'Describe the image or reference wired nodes with @Name…'}">${esc(m.prompt)}</textarea>
      <div class="xn-prompt-meta">
        <span>${refs.length ? `Wired: ${refs.map((r) => '@' + r.label).join(', ')}` : 'Tip: drag + from any media or 3D card into this node'}</span>
        <span data-cv-charcount>${(m.prompt || '').length}/5000</span>
      </div>
      <div class="xn-row">
        <button class="xn-chip${UI.dockPop ? ' on' : ''}" data-cv-act="dock-pop">${ic('sliders')}${summaryChips}</button>
        <span class="xn-sp"></span>
        ${running ? '<span class="xn-cost">Generating…</span>' : `${creditsEst != null ? `<span class="xn-cost">~${creditsEst} cr</span>` : ''}<button class="xn-go" data-cv-act="media-go"${d ? '' : ' disabled'}>Generate</button>`}
      </div>
    `;
  }

  const fileOrChat = (n) => ((C.refs || {})[n.ref.kind] || {})[n.ref.id] || {};
  const ratioOf = (m) => { const [a, b] = String(m.ratio).split(':').map(Number); return a && b ? a / b : 1; };
  const modelOf = (m) => (C.catalog?.[m.kind] || []).find((x) => x.id === m.model) || (C.catalog?.[m.kind] || [])[0] || null;
  async function loadCatalog() {
    if (C.catalog) return; const r = await api('GET', '/api/generations/catalog').catch(() => null); if (!r || !r.ok) return;
    C.catalog = Object.fromEntries((r.d.types || []).map((t) => [t.type, t.models || []])); drawDock();
  }

  function addMedia(kind, from) {
    const models = C.catalog?.[kind] || [], d = models[0];
    if (C.catalog && !d) return toast(`${kind === 'video' ? 'Video' : 'Image'} generation isn’t available right now`);
    const count = C.doc.nodes.filter((x) => x.type === 'media' && x.media.kind === kind).length + 1;
    const c = centre(), ratio = d?.settings?.ratio?.default || (kind === 'video' ? '16:9' : '1:1');
    const m = { kind, label: `${kind === 'video' ? 'Video' : 'Image'} ${count}`, prompt: '', model: d?.id || '', ratio, quality: d?.settings?.quality?.default || d?.settings?.resolution?.default || '', refMode: 'omni', duration: kind === 'video' ? 10 : undefined, variants: 1, versions: [], cur: 0, generation: null };
    const width = kind === 'video' ? 420 : 340, height = Math.round(width / ratioOf(m)), y = snap(c.y - height / 2);
    const n = { id: uid(), type: 'media', media: m, x: c.exact ? snap(c.x) : freeX(c.x - width / 2, y, width, height), y, width, height };
    before(); C.doc.nodes.push(n); if (from) C.doc.edges.push({ id: uid(), fromNode: from, toNode: n.id, toEnd: 'arrow' });
    C.sel = new Set([n.id]); change(); loadCatalog().then(() => { const fresh = C.catalog?.[kind]?.[0]; if (!m.model && fresh) { m.model = fresh.id; m.quality = fresh.settings?.quality?.default || fresh.settings?.resolution?.default || ''; change(); } });
    setTimeout(() => document.querySelector(`[data-cv-prompt="${n.id}"]`)?.focus(), 0);
    return n;
  }

  let agentModelsLoading = false;
  async function loadAgentModels() {
    if (agentModelsLoading || (UI.agentModels !== null && UI.acpModels !== null)) return;
    agentModelsLoading = true;
    const [mRes, acpRes] = await Promise.all([
      api('GET', '/api/canvases/agent-models').catch(() => null),
      api('GET', '/api/account/acp-bridges').catch(() => null),
    ]);
    UI.agentModels = (mRes && mRes.ok && Array.isArray(mRes.d?.models)) ? mRes.d.models : [];
    const acpOut = [];
    for (const inst of (acpRes && acpRes.ok ? acpRes.d?.installations || [] : [])) {
      if (inst.status !== 'online' && inst.connected !== true) continue;
      for (const p of (inst.providers || [])) {
        for (const m of (p.models || [])) {
          const mid = typeof m === 'string' ? m : m.id;
          const mname = typeof m === 'string' ? m : (m.name || m.id);
          if (mid) acpOut.push({ id: `acp::${inst.id}::${p.id}::${mid}`, name: `${p.label || p.id} · ${mname}` });
        }
      }
    }
    UI.acpModels = acpOut;
    agentModelsLoading = false;
    drawDock();
  }

  function addAgent(from = null, opts = {}) {
    const c = opts.at || centre();
    const count = C.doc.nodes.filter((x) => x.type === 'agent').length + 1;
    const w = 390, h = 250, y = snap(c.y - h / 2);
    const n = {
      id: uid(),
      type: 'agent',
      x: c.exact ? snap(c.x) : freeX(c.x - w / 2, y, w, h),
      y,
      width: w,
      height: h,
      agent: { label: opts.label || `AI Agent ${count}`, model: '', mode: opts.mode || 'markdown', prompt: opts.prompt || '', output: '', lastModel: '', ranAt: null, runs: [] },
    };
    before();
    C.doc.nodes.push(n);
    if (from) C.doc.edges.push({ id: uid(), fromNode: from, toNode: n.id, toEnd: 'arrow' });
    C.sel = new Set([n.id]);
    change(`Added ${n.agent.label}`);
    loadAgentModels();
    setTimeout(() => document.querySelector(`[data-cv-agent-prompt="${n.id}"]`)?.focus(), 0);
    return n;
  }

  function addFrame(at = null) {
    const c = at || centre();
    const count = C.doc.nodes.filter((x) => x.type === 'frame').length + 1;
    const w = 520, h = 340, y = snap(c.y - h / 2);
    const f = { id: uid(), type: 'frame', label: `Frame ${count}`, ratio: '16:9', x: c.exact ? snap(c.x - w / 2) : freeX(c.x - w / 2, y, w, h), y, width: w, height: h };
    before(); C.doc.nodes.unshift(f); C.sel = new Set([f.id]); change(`Added ${f.label}`);
    return f;
  }

  function addTimeline(at = null) {
    const c = at || centre();
    const count = C.doc.nodes.filter((x) => x.type === 'timeline').length + 1;
    const w = 660, h = 190, y = snap(c.y - h / 2);
    const tl = {
      id: uid(), type: 'timeline', x: c.exact ? snap(c.x - w / 2) : freeX(c.x - w / 2, y, w, h), y, width: w, height: h,
      timeline: { label: count > 1 ? `Timeline ${count}` : 'Timeline', fps: 30, ratio: '16:9', clips: [], texts: [], music: [], renderAssetId: null },
    };
    before(); C.doc.nodes.push(tl); C.sel = new Set([tl.id]); change('Timeline added');
    return tl;
  }

  function addDirector3d(at = null) {
    const c = at || centre();
    const count = C.doc.nodes.filter((x) => x.type === 'director3d').length + 1;
    const w = 440, h = 276, y = snap(c.y - h / 2);
    const scene3d = window.XENO_CANVAS_DIRECTOR3D ? window.XENO_CANVAS_DIRECTOR3D.defaultScene3d() : { label: '3D Director Console', fps: 30, duration: 5, cameras: [{ id: 'cam-1', name: 'Camera', position: [0, 1.75, 5.2], target: [0, 1.05, 0], fov: 45, visible: true, keyframes: [] }], characters: [], objects: [] };
    if (count > 1) scene3d.label = `3D Director Console ${count}`;
    const node = { id: uid(), type: 'director3d', x: c.exact ? snap(c.x - w / 2) : freeX(c.x - w / 2, y, w, h), y, width: w, height: h, scene3d };
    before(); C.doc.nodes.push(node); C.sel = new Set([node.id]); change('3D Director Console added');
    return node;
  }

  async function mediaGo() {
    const n = nodeById([...C.sel][0]), m = n?.media; if (!m) return;
    if (!m.prompt.trim()) { document.querySelector('[data-cv-prompt]')?.focus(); return toast('Describe what you want to generate first'); }
    const d = modelOf(m); if (!d) return toast('No generation model available');
    const settings = {};
    if (d.settings?.ratio) settings.ratio = d.settings.ratio.values.includes(m.ratio) ? m.ratio : d.settings.ratio.default;
    if (d.settings?.quality) settings.quality = d.settings.quality.values.includes(m.quality) ? m.quality : d.settings.quality.default;
    if (d.settings?.resolution) settings.resolution = d.settings.resolution.values.includes(m.quality) ? m.quality : d.settings.resolution.default;

    // Collect image references wired into this generator (gateway accepts PNG/JPEG/WebP up to descriptor.references.max)
    const imgRefs = upstreamRefsOf(n).filter((r) => /^image\/(png|jpeg|webp)$/i.test(String(r.type || ''))).map((r) => r.version).slice(0, d.references?.max || 0);
    if (d.settings?.mode) {
      const allowed = d.settings.mode.values;
      if (!imgRefs.length) settings.mode = 'text_to_video';
      else if ((m.refMode === 'omni' || imgRefs.length > 1) && allowed.includes('ingredients')) settings.mode = 'ingredients';
      else if (allowed.includes('start_image')) { settings.mode = 'start_image'; imgRefs.splice(1); }
      else settings.mode = d.settings.mode.default;
    }

    const count = Math.max(1, Math.min(4, Number(m.variants) || 1));
    const started = [];
    for (let i = 0; i < count; i += 1) {
      const input = { type: m.kind, model: d.id, prompt: m.prompt, settings, ...(C.project ? { projectId: C.project.id } : {}), ...(imgRefs.length ? { referenceAssetIds: imgRefs } : {}) };
      const q = await api('POST', '/api/generations/quote', input).catch(() => null);
      if (!q || !q.ok) { if (!started.length) return toast(said(q, 'Could not quote generation')); break; }
      const g = await api('POST', '/api/generations', { ...input, quoteToken: q.d.quoteToken, requestKey: `canvas:${crypto.randomUUID()}` }).catch(() => null);
      if (!g || !g.ok) { if (!started.length) return toast(said(g, 'Could not start generation')); break; }
      const id = String(g.d.generation.id).toLowerCase();
      C.refs.generation = C.refs.generation || {};
      C.refs.generation[id] = { id, state: g.d.generation.state, files: [] };
      started.push(id);
    }
    if (!started.length) return;
    before();
    m.generation = started[0];
    m.generationIds = started;
    UI.dockPop = false;
    change(`Generating ${started.length > 1 ? started.length + ' variants' : ''}`.trim());
    watchImages();
    loadCredits();
  }

  // ───────────────────────── Slide-out Assets & Workflow Templates Drawer
  async function loadStorageAssets() {
    if (UI.assetsLoading) return;
    UI.assetsLoading = true; drawDrawer();
    const r = await api('GET', '/api/library/assets?limit=160').catch(() => null);
    UI.assetsLoading = false;
    UI.assets = (r && r.ok ? r.d.items : []) || [];
    for (const item of UI.assets) {
      const ver = bareUuid(item.source_id || item.id);
      const k = bareUuid(item.file_id || ver);
      rememberFile(k, { id: k, version: ver, name: item.name, type: item.mime_type || item.type, bytes: item.file_size, url: `/workspace/library?sel=${ver}` });
    }
    drawDrawer();
  }

  async function loadStockAssets(q = '') {
    if (UI.stockLoading) return;
    UI.stockLoading = true; drawDrawer();
    const r = await api('GET', '/api/stock/search?q=' + encodeURIComponent(q || '')).catch(() => null);
    UI.stockLoading = false;
    UI.stockItems = (r && r.ok ? r.d.items : []) || [];
    drawDrawer();
  }

  async function loadBrandKits() {
    if (UI.brandLoading) return;
    UI.brandLoading = true; drawDrawer();
    const r = await api('GET', '/api/brand-kits').catch(() => null);
    const kits = (r && r.ok ? r.d.kits : []) || [];
    const detailed = await Promise.all(kits.slice(0, 12).map(async (k) => {
      const d = await api('GET', '/api/brand-kits/' + encodeURIComponent(k.id)).catch(() => null);
      return d && d.ok ? { ...k, items: d.d.items || [], logos: d.d.logos || [] } : { ...k, items: [], logos: [] };
    }));
    UI.brandLoading = false;
    UI.brandKits = detailed;
    drawDrawer();
  }

  async function loadWorkspaceEntities() {
    if (UI.wsLoading) return;
    UI.wsLoading = true; drawDrawer();
    const [tRes, pRes, cRes, dRes] = await Promise.all([
      api('GET', '/api/tasks?limit=40').catch(() => null),
      api('GET', '/api/tasks/projects').catch(() => null),
      api('GET', '/api/chat/conversations?limit=30').catch(() => null),
      api('GET', '/api/divisions').catch(() => null),
    ]);
    const list = [];
    for (const t of (tRes && tRes.ok ? (tRes.d.tasks || tRes.d.items || []) : []).slice(0, 30)) {
      list.push({ kind: 'task', id: t.key || t.id, title: `${t.key || ''} ${t.title || 'Task'}`.trim(), meta: t.status || 'task', rec: t });
    }
    for (const p of (pRes && pRes.ok ? (pRes.d.projects || []) : []).slice(0, 20)) {
      list.push({ kind: 'project', id: String(p.id), title: p.name || 'Project', meta: 'project', rec: p });
    }
    for (const c of (cRes && cRes.ok ? (cRes.d.conversations || cRes.d.items || []) : []).slice(0, 20)) {
      list.push({ kind: 'chat', id: String(c.id), title: c.title || 'Conversation', meta: 'chat', rec: c });
    }
    for (const dv of (dRes && dRes.ok ? (dRes.d.divisions || []) : []).slice(0, 15)) {
      list.push({ kind: 'division', id: String(dv.id), title: dv.name || 'Division', meta: 'division', rec: dv });
    }
    UI.wsLoading = false;
    UI.wsItems = list;
    drawDrawer();
  }

  function drawDrawer() {
    const el = document.querySelector('[data-cv-drawer]'); if (!el) return;
    if (!UI.drawer) { el.hidden = true; return; }
    el.hidden = false;
    if (UI.drawer === 'assets') {
      const scopes = [['storage', 'Storage'], ['stock', 'Stock'], ['brand', 'Brand'], ['workspace', 'Workspace']];
      const scopeBar = `<div class="cv-drawer-scope">${scopes.map(([k, l]) => `<button class="${UI.drawerScope === k ? 'on' : ''}" data-cv-drawer-scope="${k}">${l}</button>`).join('')}</div>`;
      const titles = { storage: 'XENO Storage', stock: 'XENO Stock', brand: 'Brand Kits', workspace: 'XENO Workspace' };
      const head = `<div class="cv-drawer-h"><b>${titles[UI.drawerScope] || 'XENO Library'}</b><button class="cv-drawer-x" data-cv-act="close-drawer">${ic('x')}</button></div>${scopeBar}`;

      if (UI.drawerScope === 'stock') {
        if (UI.stockItems === null && !UI.stockLoading) loadStockAssets(UI.stockQuery);
        const items = UI.stockItems || [];
        el.innerHTML = `${head}
          <div class="cv-drawer-search">${ic('search')}<input data-cv-stock-q placeholder="Search CC0 photos & video…" value="${esc(UI.stockQuery)}"></div>
          <div class="cv-drawer-body">
            ${UI.stockLoading ? '<p class="tk-dim" style="font-size:12px;text-align:center;padding:18px 0">Searching XENO Stock…</p>'
              : !items.length ? '<p class="tk-dim" style="font-size:12px;text-align:center;padding:18px 0">No matching stock assets.</p>'
              : `<div class="cv-asset-grid">${items.slice(0, 40).map((it) => `<button class="cv-asset-tile" data-cv-stock-add="${esc(it.id)}" title="Save to Library & add ${esc(it.title)}"><div class="cv-asset-thumb"><img alt="" src="${esc(it.previewUrl)}" loading="lazy" onerror="this.style.display='none'"><span class="cv-asset-kind">${it.kind === 'video' ? 'VID' : 'CC0'}</span></div><div class="cv-asset-meta"><b>${esc(it.title || 'Stock')}</b><small>${esc(it.creator || it.sourceName || '')}</small></div></button>`).join('')}</div>`}
          </div>`;
        return;
      }

      if (UI.drawerScope === 'brand') {
        if (UI.brandKits === null && !UI.brandLoading) loadBrandKits();
        const kits = UI.brandKits || [];
        el.innerHTML = `${head}
          <div class="cv-drawer-body">
            ${UI.brandLoading ? '<p class="tk-dim" style="font-size:12px;text-align:center;padding:18px 0">Loading Brand Kits…</p>'
              : !kits.length ? '<p class="tk-dim" style="font-size:12px;text-align:center;padding:18px 0">No Brand Kits yet. Create one in Studio → Libraries to reuse colors, logos, and voice across every Canvas.</p>'
              : kits.map((k) => {
                const colors = (k.items || []).filter((x) => x.kind === 'color' && x.value?.value);
                return `<div class="cv-brand-card">
                  <div class="cv-brand-h"><b>${esc(k.name)}</b><button class="xag-btn" data-cv-brand-drop="${esc(k.id)}">+ Drop Brief</button></div>
                  ${k.voice ? `<small style="font-size:11px;color:var(--muted)">${esc(k.voice.slice(0, 120))}</small>` : ''}
                  ${colors.length ? `<div class="cv-brand-swatches">${colors.slice(0, 10).map((c) => `<button class="cv-brand-sw" data-cv-copy-hex="${esc(c.value.value)}" title="Copy ${esc(c.path)}"><i style="background:${esc(c.value.value)}"></i>${esc(c.value.value)}</button>`).join('')}</div>` : '<small class="tk-dim">No color tokens yet</small>'}
                </div>`;
              }).join('')}
          </div>`;
        return;
      }

      if (UI.drawerScope === 'workspace') {
        if (UI.wsItems === null && !UI.wsLoading) loadWorkspaceEntities();
        const q = (UI.wsQuery || '').trim().toLowerCase();
        const items = (UI.wsItems || []).filter((x) => !q || `${x.title} ${x.meta} ${x.id}`.toLowerCase().includes(q));
        el.innerHTML = `${head}
          <div class="cv-drawer-search">${ic('search')}<input data-cv-ws-q placeholder="Filter tasks, projects, chats, divisions…" value="${esc(UI.wsQuery)}"></div>
          <div class="cv-drawer-body">
            ${UI.wsLoading ? '<p class="tk-dim" style="font-size:12px;text-align:center;padding:18px 0">Loading workspace…</p>'
              : !items.length ? '<p class="tk-dim" style="font-size:12px;text-align:center;padding:18px 0">No matching workspace records.</p>'
              : items.slice(0, 60).map((it) => `<button class="cv-ws-row" data-cv-ws-add="${esc(it.kind)}:${esc(it.id)}" title="Drop ${esc(it.title)} on canvas"><b>${esc(it.title)}</b><small>${esc(it.meta)}</small></button>`).join('')}
          </div>`;
        return;
      }

      // Default scope: XENO Storage
      if (UI.assets === null && !UI.assetsLoading) loadStorageAssets();
      const q = (UI.assetQuery || '').trim().toLowerCase();
      const matchTab = (mime) => {
        const t = String(mime || '');
        if (UI.assetTab === 'all') return true;
        if (UI.assetTab === 'image') return /^image\//.test(t);
        if (UI.assetTab === 'video') return /^video\//.test(t);
        if (UI.assetTab === 'audio') return /^audio\//.test(t);
        if (UI.assetTab === '3d') return /^model\/|gltf|glb/.test(t);
        return !/^(image|video|audio)\//.test(t);
      };
      const items = (UI.assets || []).filter((x) => matchTab(x.mime_type || x.type) && (!q || String(x.name || '').toLowerCase().includes(q)));
      const tabs = [['all', 'All'], ['image', 'Images'], ['video', 'Videos'], ['audio', 'Audio'], ['3d', '3D'], ['doc', 'Docs']];
      el.innerHTML = `${head}
        <div class="cv-drawer-search">${ic('search')}<input data-cv-asset-q placeholder="Filter storage files…" value="${esc(UI.assetQuery)}"></div>
        <div class="cv-drawer-tabs">${tabs.map(([k, l]) => `<button class="${UI.assetTab === k ? 'on' : ''}" data-cv-asset-tab="${k}">${l}</button>`).join('')}</div>
        <div class="cv-drawer-body">
          <button class="xd3-upload-btn" data-cv-act="upload-device" style="margin-bottom:8px">${ic('upload')}Upload from device</button>
          ${UI.assetsLoading ? '<p class="tk-dim" style="font-size:12px;text-align:center;padding:18px 0">Loading storage…</p>'
            : !items.length ? '<p class="tk-dim" style="font-size:12px;text-align:center;padding:18px 0">No matching files yet.</p>'
            : `<div class="cv-asset-grid">${items.slice(0, 60).map((it) => {
              const mime = String(it.mime_type || it.type || ''), ver = bareUuid(it.source_id || it.id), k = bareUuid(it.file_id || ver);
              const isImg = /^image\//.test(mime), isVid = /^video\//.test(mime);
              const kindTag = isImg ? 'IMG' : isVid ? 'VID' : /^audio\//.test(mime) ? 'AUD' : 'FILE';
              const thumb = isImg ? `<img alt="" src="/api/library/assets/${esc(ver)}/content?variant=thumbnail" loading="lazy">`
                : isVid ? `<video src="/api/library/assets/${esc(ver)}/content" muted preload="metadata"></video>`
                : ic('file');
              return `<button class="cv-asset-tile" data-cv-insert-asset="${esc(k)}" title="Add ${esc(it.name)} to canvas"><div class="cv-asset-thumb">${thumb}<span class="cv-asset-kind">${kindTag}</span></div><div class="cv-asset-meta"><b>${esc(it.name || 'File')}</b><small>${it.file_size ? Math.max(1, Math.round(it.file_size / 1024)) + ' KB' : ''}</small></div></button>`;
            }).join('')}</div>`}
        </div>`;
      return;
    }
    if (UI.drawer === 'templates') {
      const tpls = [
        ['agentic', 'Agentic Creative Production Pipeline', 'Brief Note wired into a live AI Agent (ACP or XENO model) that writes prompts into Image, Video, and Timeline nodes.', ['Note', 'AI Agent', 'Image', 'Video', 'Timeline']],
        ['director3d', '3D Previz → AI Render Pipeline', '3D Director Console wired into an AI Video generator and inline Timeline so 3D camera blocking drives the final render.', ['3D Director', 'AI Video', 'Timeline']],
        ['continuity', 'Shot-to-Video Continuity Graph', 'Frame + Image reference wired into an Omni Video generator and an inline Timeline for H.264 MP4 export.', ['Frame', 'Image', 'Video', 'Timeline']],
        ['timeline', 'Multi-Clip Timeline Assembly', 'Start with a Scene Frame and an inline Timeline ready for clips, text titles, music, and H.264 MP4 export.', ['Frame', 'Timeline']],
        ['planning', 'Product Launch & Workforce Board', 'Creative brief, AI Agent spec writer, and Moodboard Frame arranged for live multiplayer planning.', ['Note', 'AI Agent', 'Frame']],
      ];
      el.innerHTML = `
        <div class="cv-drawer-h"><b>Workflow Templates</b><button class="cv-drawer-x" data-cv-act="close-drawer">${ic('x')}</button></div>
        <div class="cv-drawer-body"><div class="cv-tpl-list">${tpls.map(([id, name, desc, tags]) => `<button class="cv-tpl-card" data-cv-tpl="${id}"><b>${esc(name)}</b><small>${esc(desc)}</small><div class="cv-tpl-tags">${tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div></button>`).join('')}</div></div>
      `;
    }
  }

  function applyTemplate(tplId) {
    const c = centre();
    const existing = C.doc?.nodes || [];
    const ox = existing.length ? snap(Math.max(...existing.map((n) => n.x + n.width)) + 140) : snap(c.x - 420);
    const oy = existing.length ? snap(Math.min(...existing.map((n) => n.y))) : snap(c.y - 180);
    before();
    const dImg = C.catalog?.image?.[0], dVid = C.catalog?.video?.[0];
    if (tplId === 'agentic') {
      const note = { id: uid(), type: 'text', text: '## Scene Brief\nArmored BunkerGuard emerges from an industrial steel doorway at dusk, rain catching visor reflections, 35mm anamorphic lens.', x: ox, y: oy, width: 320, height: 170 };
      const ag = { id: uid(), type: 'agent', x: ox + 380, y: oy, width: 390, height: 240, agent: { label: 'Director Agent', model: '', mode: 'prompt', prompt: 'Turn the wired scene brief into one ultra-detailed cinematic keyframe prompt.', output: '', lastModel: '', ranAt: null, runs: [] } };
      const img = { id: uid(), type: 'media', x: ox + 840, y: oy, width: 340, height: 196, media: { kind: 'image', label: 'Keyframe Render', prompt: '', model: dImg?.id || '', ratio: '16:9', quality: dImg?.settings?.quality?.default || '', variants: 1, versions: [], cur: 0, generation: null } };
      const tl = { id: uid(), type: 'timeline', x: ox + 220, y: oy + 310, width: 680, height: 190, timeline: { label: 'Master Timeline', fps: 30, ratio: '16:9', clips: [], texts: [], music: [], renderAssetId: null } };
      C.doc.nodes.push(note, ag, img, tl);
      C.doc.edges.push({ id: uid(), fromNode: note.id, toNode: ag.id, toEnd: 'arrow' }, { id: uid(), fromNode: ag.id, toNode: img.id, toEnd: 'arrow' }, { id: uid(), fromNode: img.id, toNode: tl.id, toEnd: 'arrow' });
      C.sel = new Set([ag.id]);
    } else if (tplId === 'continuity') {
      const fr = { id: uid(), type: 'frame', label: 'Scene Frame 1', ratio: '16:9', x: ox, y: oy, width: 380, height: 240 };
      const img = { id: uid(), type: 'media', x: ox + 20, y: oy + 16, width: 340, height: 200, media: { kind: 'image', label: 'Shot 1 Reference', prompt: '', model: dImg?.id || '', ratio: '16:9', quality: dImg?.settings?.quality?.default || '', variants: 1, versions: [], cur: 0, generation: null } };
      const vid = { id: uid(), type: 'media', x: ox + 460, y: oy, width: 400, height: 225, media: { kind: 'video', label: 'Video 1', prompt: 'Continue smoothly from the reference framing as a single continuous shot.', model: dVid?.id || '', ratio: '16:9', quality: '720p', refMode: 'omni', duration: 10, variants: 1, versions: [], cur: 0, generation: null } };
      const tl = { id: uid(), type: 'timeline', x: ox + 120, y: oy + 310, width: 680, height: 190, timeline: { label: 'Master Timeline', fps: 30, ratio: '16:9', clips: [], texts: [], music: [], renderAssetId: null } };
      C.doc.nodes.unshift(fr); C.doc.nodes.push(img, vid, tl);
      C.doc.edges.push({ id: uid(), fromNode: fr.id, toNode: vid.id, toEnd: 'arrow' }, { id: uid(), fromNode: vid.id, toNode: tl.id, toEnd: 'arrow' });
      C.sel = new Set([vid.id]);
    } else if (tplId === 'director3d') {
      const d3 = { id: uid(), type: 'director3d', x: ox, y: oy, width: 420, height: 264, scene3d: window.XENO_CANVAS_DIRECTOR3D ? window.XENO_CANVAS_DIRECTOR3D.defaultScene3d() : { label: '3D Director Console', fps: 30, duration: 5, cameras: [], characters: [], objects: [] } };
      const vid = { id: uid(), type: 'media', x: ox + 500, y: oy, width: 400, height: 225, media: { kind: 'video', label: 'AI Render Pass', prompt: 'Photorealistic render preserving exact 3D camera blocking, character pose, and lighting.', model: dVid?.id || '', ratio: '16:9', quality: '720p', refMode: 'omni', duration: 8, variants: 1, versions: [], cur: 0, generation: null } };
      const tl = { id: uid(), type: 'timeline', x: ox + 140, y: oy + 320, width: 660, height: 190, timeline: { label: 'Edit Timeline', fps: 30, ratio: '16:9', clips: [], texts: [], music: [], renderAssetId: null } };
      C.doc.nodes.push(d3, vid, tl);
      C.doc.edges.push({ id: uid(), fromNode: d3.id, toNode: vid.id, toEnd: 'arrow' }, { id: uid(), fromNode: vid.id, toNode: tl.id, toEnd: 'arrow' });
      C.sel = new Set([d3.id]);
    } else if (tplId === 'timeline') {
      const fr = { id: uid(), type: 'frame', label: 'Source Clips', ratio: '16:9', x: ox, y: oy, width: 440, height: 240 };
      const tl = { id: uid(), type: 'timeline', x: ox, y: oy + 290, width: 680, height: 200, timeline: { label: 'Timeline', fps: 30, ratio: '16:9', clips: [], texts: [], music: [], renderAssetId: null } };
      C.doc.nodes.unshift(fr); C.doc.nodes.push(tl);
      C.doc.edges.push({ id: uid(), fromNode: fr.id, toNode: tl.id, toEnd: 'arrow' });
      C.sel = new Set([tl.id]);
    } else {
      const note = { id: uid(), type: 'text', text: '## Launch Brief\nProduct goals, target audience, visual tone, and launch milestones.', x: ox, y: oy, width: 320, height: 180 };
      const ag = { id: uid(), type: 'agent', x: ox + 370, y: oy, width: 360, height: 220, agent: { label: 'Launch Spec Agent', model: '', mode: 'task', prompt: 'Turn the wired launch brief into a crisp actionable checklist of tasks.', output: '', lastModel: '', ranAt: null, runs: [] } };
      const fr = { id: uid(), type: 'frame', label: 'Moodboard', ratio: '16:9', x: ox + 780, y: oy, width: 420, height: 280 };
      C.doc.nodes.unshift(fr); C.doc.nodes.push(note, ag);
      C.doc.edges.push({ id: uid(), fromNode: note.id, toNode: ag.id, toEnd: 'arrow' }, { id: uid(), fromNode: ag.id, toNode: fr.id, toEnd: 'arrow' });
      C.sel = new Set([ag.id]);
    }
    UI.drawer = null;
    change('Workflow added');
    const addedSel = [...C.sel][0];
    if (existing.length && addedSel) {
      const anchor = nodeById(addedSel);
      const stage = document.querySelector('[data-cv-stage]');
      if (anchor && stage) {
        const r = stage.getBoundingClientRect();
        const z = 0.78;
        C.view = { x: Math.round(r.width / 2 - (anchor.x + anchor.width / 2) * z), y: Math.round(r.height * 0.36 - (anchor.y + anchor.height / 2) * z), z };
        store(C.id, C.view);
      }
    } else {
      fit();
    }
    draw();
  }

  function drawFoot() {
    const selBtn = document.querySelector('[data-cv-mode="select"]');
    const panBtn = document.querySelector('[data-cv-mode="pan"]');
    if (selBtn) selBtn.classList.toggle('on', UI.mode === 'select');
    if (panBtn) panBtn.classList.toggle('on', UI.mode === 'pan');
    const uBtn = document.querySelector('[data-cv-act="undo"]');
    const rBtn = document.querySelector('[data-cv-act="redo"]');
    if (uBtn) uBtn.disabled = !C.undo.length;
    if (rBtn) rBtn.disabled = !C.redo.length;
    const pop = document.querySelector('[data-cv-rail-pop]');
    if (pop) pop.hidden = !UI.railPop;
    document.querySelector('[data-cv-act="drawer-assets"]')?.classList.toggle('on', UI.drawer === 'assets');
    document.querySelector('[data-cv-act="drawer-templates"]')?.classList.toggle('on', UI.drawer === 'templates');
    document.querySelector('[data-cv-act="rail-upload"]')?.classList.toggle('on', UI.railPop);
    document.querySelector('[data-cv-act="toggle-minimap"]')?.classList.toggle('on', UI.minimap);
  }

  function openLightbox({ url, type, title }) {
    document.querySelector('.cv-lightbox')?.remove();
    const isVid = /^video\//.test(String(type || ''));
    const lb = document.createElement('div');
    lb.className = 'cv-lightbox';
    lb.innerHTML = `<div class="cv-lightbox-in">
      <div class="cv-lightbox-bar"><b>${esc(title || 'Preview')}</b><div style="display:flex;gap:6px"><a class="xd3-btn" href="${esc(url)}?download=1" download>Download</a><button class="xd3-btn" data-lb-close>Close</button></div></div>
      ${isVid ? `<video src="${esc(url)}" controls autoplay playsinline></video>` : `<img alt="${esc(title || '')}" src="${esc(url)}">`}
    </div>`;
    lb.addEventListener('click', (e) => { if (e.target === lb || e.target.closest('[data-lb-close]')) lb.remove(); });
    document.body.appendChild(lb);
  }

  function inspector() {
    const box = document.querySelector('[data-cv-insp]'); if (!box) return;
    const ids = [...C.sel]; const one = ids.length === 1 ? ids[0] : null;
    if (one && one.startsWith('e:')) {
      const e = C.doc.edges.find((x) => 'e:' + x.id === one); const a = e && nodeById(e.fromNode), b = e && nodeById(e.toNode);
      const both = a?.type === 'xeno-ref' && b?.type === 'xeno-ref' && a.ref.kind === 'task' && b.ref.kind === 'task';
      setHtml(box, !e ? '' : `<span class="cv-insp-l">Connection</span>${both ? `<span class="tk-seg" role="group" aria-label="What this connection means">${[['', 'Just a line'], ['blocks', 'Blocks'], ['relates', 'Relates'], ['duplicates', 'Duplicates']].map(([k, l]) => `<button class="${(e.xeno?.link || '') === k ? 'on' : ''}" data-cv-act="edge-kind" data-arg="${k}"${e.xeno?.link && !k ? ' disabled title="Remove the link on the task page"' : ''}>${l}</button>`).join('')}</span><small class="tk-dim">${e.xeno?.link ? 'Real task link.' : 'Pick a meaning to link both tasks.'}</small>` : '<small class="tk-dim">Live Bezier edge — feeds upstream media into downstream generators and timelines.</small>'}<span class="tk-sp"></span><button class="tk-btn" data-cv-act="delete">${ic('trash')}Remove</button>`);
      return;
    }
    const card = one ? nodeById(one) : null;
    const multi = ids.filter((x) => !x.startsWith('e:')).length >= 2;
    setHtml(box, ids.length
      ? `<span class="cv-insp-l">${ids.length} selected</span><span class="tk-sp"></span>${multi ? `<button class="tk-btn" data-cv-act="align-left">Align Left</button><button class="tk-btn" data-cv-act="align-top">Align Top</button><button class="tk-btn" data-cv-act="distribute">Distribute</button>` : ''}${card && card.type === 'xeno-ref' && card.ref.kind === 'task' ? `<button class="tk-btn" data-cv-act="assign">${ic('people')}Assign</button>` : ''}<button class="tk-btn" data-cv-act="group-sel">${ic('layers')}Group</button><button class="tk-btn" data-cv-act="delete">${ic('trash')}Remove</button>`
      : '<small class="tk-dim">Right-click or double-click canvas · N note · A agent · I image · ⇧V video · F frame · M timeline · 3 3D Director · Ctrl+K jump</small>');
  }

  // ───────────────────────── pages
  function where() { return P.area() ? P.areaName(P.area()) : 'all areas'; }
  function listPage() {
    if (L.area !== P.area() || (L.list === null && L.state !== 'loading' && L.state !== 'error')) loadList();
    const body = L.state === 'error' ? `<p class="tk-msg">The canvases couldn’t be loaded. <button class="pg-link" data-cv-act="retry-list">Try again</button></p>`
      : !L.list ? '<p class="tk-msg">Loading…</p>'
        : !L.list.length ? `<div class="tk-first"><p>No canvases in ${esc(where())} yet. XENO Canvas puts AI image &amp; video generation, 3D Director staging, inline video timelines, tasks, docs, and live multiplayer on one infinite board.</p>${H().btn('New canvas', 'data-cv-act="new"', false, 'plus')}</div>`
          : `<div class="cv-list">${L.list.map((c) => `<button class="cv-li" data-cv-open-canvas="${esc(c.id)}"><span class="cv-li-mark">${ic('grid')}</span><span><b>${esc(c.name)}</b><small>${c.project ? esc(c.project.name) + ' · ' : ''}${c.items} item${c.items === 1 ? '' : 's'} · ${esc(H().ago(c.updatedAt))}</small></span></button>`).join('')}</div>`;
    return `<div class="tk-bar">${window.XENO_TASKS?.layoutSeg ? window.XENO_TASKS.layoutSeg('canvas') : ''}<span class="tk-sp"></span>${L.list && L.list.length ? H().btn('New canvas', 'data-cv-act="new"', false, 'plus') : ''}</div>${body}`;
  }

  function canvasPage(id) {
    if (C.id !== id) open(id);
    if (C.state === 'loading' || C.id !== id) return '<p class="tk-msg">Opening the canvas…</p>';
    if (C.state === 'ready' && NOW.id !== id) goLive(id);
    if (C.state === 'missing') return `<p class="tk-msg">This canvas doesn’t exist, or it hasn’t been shared with you. <button class="pg-link" data-cv-act="back">All canvases</button></p>`;
    if (C.state === 'error') return `<p class="tk-msg">The canvas couldn’t be opened. <button class="pg-link" data-cv-act="reopen">Try again</button></p>`;
    const ro = !C.can.edit;
    return `<div class="cv" data-cv>
      <div class="cv-bar">
        ${!C.project && window.XENO_TASKS?.layoutSeg ? window.XENO_TASKS.layoutSeg('canvas') : ''}
        <button class="cv-name" data-cv-act="rename"${ro ? ' disabled' : ''} title="Rename canvas">${esc(C.name)}</button>
        ${ro ? '<small class="tk-chip">View only</small>' : ''}
        <span class="tk-sp"></span>
        <span class="cv-people" data-cv-people></span>
        <small class="cv-status" data-cv-status aria-live="polite"></small>
        <span class="cv-credits" data-cv-credits>${Number.isFinite(C.credits) ? `<b>${esc(Math.round(C.credits).toLocaleString())}</b> credits` : 'XENO Credits'}</span>
        <button class="cv-export-btn" data-cv-act="smart-export" title="Export Timeline MP4 or JSON Canvas">${ic('download')}Export</button>
        <button class="tk-ib" data-cv-act="menu" aria-label="Canvas actions">${ic('more')}</button>
      </div>
      ${C.conflict ? `<div class="cv-conflict" role="alert">Someone else saved this canvas while you were editing. Your last change wasn’t saved. <button class="tk-btn tk-btn--main" data-cv-act="reload">Load their version</button></div>` : ''}
      <div class="cv-stage" data-cv-stage tabindex="0" aria-label="Canvas ${esc(C.name)}">
        ${ro ? '' : `<div class="cv-rail" data-cv-rail>
          <button class="cv-rail-add" data-cv-act="add" title="Add to canvas (+)">${ic('plus')}</button>
          <div class="cv-rail-sep"></div>
          <button class="cv-rail-btn" data-cv-act="add-note" data-tip="Note (N)">${ic('edit')}</button>
          <button class="cv-rail-btn" data-cv-act="rail-upload" data-tip="Upload media (U)">${ic('upload')}</button>
          <button class="cv-rail-btn" data-cv-act="add-frame" data-tip="Frame (F)">${ic('hash')}</button>
          <button class="cv-rail-btn" data-cv-act="add-timeline" data-tip="Timeline (M)">${ICO.scissors}</button>
          <button class="cv-rail-btn" data-cv-act="add-director3d" data-tip="3D Director Console (3)">${ICO.director3d}</button>
          <button class="cv-rail-btn" data-cv-act="add-agent" data-tip="AI Agent / ACP Node (A)">${ICO.agent}</button>
          <div class="cv-rail-sep"></div>
          <button class="cv-rail-btn" data-cv-act="drawer-assets" data-tip="Library · Storage / Stock / Brand / Workspace">${ic('folder')}</button>
          <button class="cv-rail-btn" data-cv-act="drawer-templates" data-tip="Workflow Templates">${ic('spark')}</button>
        </div>
        <div class="cv-rail-pop" data-cv-rail-pop hidden>
          <button class="cv-pop-item" data-cv-act="upload-device">${ic('upload')}Upload from device</button>
          <button class="cv-pop-item" data-cv-act="drawer-assets">${ic('folder')}Browse XENO Storage &amp; Stock</button>
        </div>`}
        <aside class="cv-drawer" data-cv-drawer hidden></aside>
        <div class="cv-foot" data-cv-foot>
          <button class="cv-foot-btn on" data-cv-mode="select" title="Select · Shift+drag box select (V)">${ICO.cursor}</button>
          <button class="cv-foot-btn" data-cv-mode="pan" title="Pan (H or Space)">${ICO.hand}</button>
          <span class="cv-foot-sep"></span>
          <button class="cv-foot-btn" data-cv-act="quick-jump" title="Find &amp; jump to node (Ctrl+K)">${ic('search')}</button>
          <span class="cv-foot-sep"></span>
          <button class="cv-foot-btn" data-cv-act="zoom-out" aria-label="Zoom out">&minus;</button>
          <button class="cv-foot-btn" data-cv-act="fit" data-cv-zoom title="Fit everything">100%</button>
          <button class="cv-foot-btn" data-cv-act="zoom-in" aria-label="Zoom in">&plus;</button>
          <span class="cv-foot-sep"></span>
          <button class="cv-foot-btn" data-cv-act="auto-layout" title="Auto-arrange nodes">${ICO.tidy}</button>
          <button class="cv-foot-btn${UI.minimap ? ' on' : ''}" data-cv-act="toggle-minimap" title="Toggle Minimap">${ICO.map}</button>
          <button class="cv-foot-btn" data-cv-act="undo" title="Undo (Ctrl+Z)" disabled>${ICO.undo}</button>
          <button class="cv-foot-btn" data-cv-act="redo" title="Redo (Ctrl+Y)" disabled>${ICO.redo}</button>
        </div>
        <div class="cv-minimap" data-cv-minimap${UI.minimap ? '' : ' hidden'}>
          <div class="cv-mm-head"><span>Minimap</span><button data-cv-act="toggle-minimap" title="Hide minimap">&times;</button></div>
          <canvas class="cv-mm-canvas" data-cv-mm-canvas></canvas>
        </div>
        <div class="cv-marquee" data-cv-marquee hidden></div>
        <div class="cv-drop-veil">Drop images, videos, audio, or 3D models (.glb) onto canvas</div>
        <div class="cv-cursors" data-cv-cursors></div>
        <div class="cv-world" data-cv-world>
          <div class="xn-actbar" data-cv-actbar hidden></div>
          <div class="xn-dock" data-cv-dock hidden></div>
          <svg class="cv-svg" width="1" height="1"><defs><marker id="cv-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z"/></marker></defs><g data-cv-edges></g><path data-cv-ghost class="cv-e-ghost"/></svg>
          <div data-cv-nodes></div><div class="xn-frames" data-cv-frames></div>
        </div>
      </div>
      <div class="cv-insp" data-cv-insp></div>
    </div>`;
  }

  function route(rest) {
    const id = rest && rest[0];
    const head = H().head({ eyebrow: '<a data-tk="board">Tasks</a>', title: id ? (C.id === id && C.name ? C.name : 'Canvas') : 'Canvases', sub: id ? undefined : `${where()} · AI studio, 3D staging, timelines, and live tasks` });
    const html = H().page(head + `<div data-cv-root="${esc(id || '')}">${id ? canvasPage(id) : listPage()}</div>`, id ? 'pg--canvas' : '');
    if (id) setTimeout(draw, 0);
    return html;
  }
  function paint() {
    const root = document.querySelector('#main [data-cv-root]'); if (!root) return;
    const id = root.dataset.cvRoot;
    root.innerHTML = id ? canvasPage(id) : listPage();
    if (id && root.hasAttribute('data-cv-project')) draw();
    else if (id) { draw(); const b = document.querySelector('#main .crumbs b'); if (b && C.name) b.textContent = C.name; const h1 = document.querySelector('#main .pg-h h1'); if (h1 && C.name) h1.textContent = C.name; }
  }
  const projectItem = (p, tab) => `${(window.XENO_PG_PROJECTS?.items || []).find((x) => String(x.id) === String(p.id))?.name || p.id}${tab ? '/' + tab : ''}`;
  const projectOf = (id) => (C.id === id && C.project) || (L.list || []).find((c) => c.id === id)?.project || null;
  const goCanvas = (id) => { const p = id && projectOf(id); if (p) return X().go('global', { global: 'projects', item: projectItem(p, `Canvas/${id}`), zoneOf: 'overview' }); X().go('global', { global: 'tasks', item: id ? `canvas/${id}` : 'canvas' }); };
  const leave = (p) => (p ? X().go('global', { global: 'projects', item: projectItem(p), zoneOf: 'overview' }) : goCanvas(null));

  const PM = { project: null, id: null, state: 'idle', error: null, at: 0 };
  function mapOf(pid) {
    const arriving = PM.state === 'ready' && !document.querySelector('#main [data-cv-root]') && Date.now() - PM.at > 2000;
    if (PM.project === pid && !arriving) return PM;
    Object.assign(PM, { id: PM.project === pid ? PM.id : null, project: pid, state: 'loading', error: null });
    api('POST', '/api/canvases/open-as', { kind: 'project', id: pid }).catch(() => null).then((r) => {
      if (PM.project !== pid) return;
      PM.at = Date.now();
      if (!r || !r.ok) Object.assign(PM, { state: 'error', error: said(r, 'The canvas couldn’t be opened.') });
      else { Object.assign(PM, { id: r.d.canvas.id, state: 'ready' }); if (C.id === PM.id && !C.dirty && String(C.rev) !== String(r.d.canvas.revision)) C.id = null; }
      L.list = null; try { X()?.render?.(); } catch {}
    });
    return PM;
  }
  function projectTab(sub, rec) {
    const named = /^[0-9a-f-]{36}$/i.test(String(sub || '')) ? String(sub) : null, m = named ? null : mapOf(String(rec.id)), id = named || m.id;
    if (!id) return `<p class="tk-msg">${m.state === 'error' ? esc(m.error) : 'Opening the canvas…'}</p>`;
    setTimeout(draw, 0);
    return `<div data-cv-root="${esc(id)}" data-cv-project>${canvasPage(id)}</div>`;
  }
  if (window.XENO_PROJECT_TABS && !window.XENO_PROJECT_TABS.includes('Canvas')) window.XENO_PROJECT_TABS.splice(window.XENO_PROJECT_TABS.indexOf('Tasks') + 1, 0, 'Canvas');

  // ───────────────────────── actions
  async function addTask() {
    const r = await api('GET', '/api/tasks' + (C.project ? '?projectId=' + encodeURIComponent(C.project.id) : (P.area() ? '?area=' + encodeURIComponent(P.area()) : ''))).catch(() => null);
    if (!r || !r.ok) return toast('The tasks couldn’t be loaded');
    const on = new Set(C.doc.nodes.filter((n) => n.type === 'xeno-ref' && n.ref.kind === 'task').map((n) => n.ref.id));
    const free = r.d.tasks.filter((t) => !on.has(t.key));
    if (!free.length) return toast(r.d.tasks.length ? 'Every task here is already on the canvas' : 'No tasks to add yet — use New task');
    const v = await D().form({ title: 'Put tasks on the canvas', sub: 'They stay live: a change anywhere shows here.', submit: 'Add', size: 'md', fields: [{ id: 'keys', label: 'Tasks', type: 'checks', required: true, options: free.slice(0, 300).map((t) => [t.key, `${t.key} · ${t.title}`, t.project ? t.project.name : '']) }] });
    if (!v) return;
    const keys = [].concat(v.keys || []).filter(Boolean); const c = centre();
    before(); keys.forEach((k, i) => { const t = free.find((x) => x.key === k); if (t) C.records[k] = t; C.doc.nodes.push({ id: uid(), type: 'xeno-ref', ref: { kind: 'task', id: k }, x: snap(c.x - 130 + (i % 4) * 280), y: snap(c.y - 60 + Math.floor(i / 4) * 150), width: 260, height: 120 }); });
    change(`Added ${keys.length} task${keys.length === 1 ? '' : 's'}`);
  }
  async function addRef(kind) {
    const isF = kind === 'file';
    const r = await api('GET', isF ? '/api/library/assets?limit=200' : '/api/chat/conversations?limit=200').catch(() => null);
    if (!r || !r.ok) return toast(isF ? 'The library couldn’t be loaded' : 'The chats couldn’t be loaded');
    const on = new Set(C.doc.nodes.filter((n) => n.type === 'xeno-ref' && n.ref.kind === kind).map((n) => n.ref.id));
    const all = (isF ? r.d.items : r.d.conversations) || [], free = all.filter((x) => !on.has(String(x.id).toLowerCase()));
    if (!free.length) return toast(all.length ? `Every ${kind} here is already on the canvas` : `No ${isF ? 'files' : 'chats'} yet`);
    const v = await D().form({ title: isF ? 'Put files on the canvas' : 'Put chats on the canvas', sub: C.project ? 'They join this project, so people on it can use them.' : 'They stay live, and each person sees only what they may open.', submit: 'Add', size: 'md', fields: [{ id: 'ids', label: isF ? 'Files' : 'Chats', type: 'checks', required: true, options: free.slice(0, 300).map((x) => [String(x.id), String((isF ? x.name : x.title) || 'Untitled'), '']) }] });
    if (!v) return;
    let ids = [].concat(v.ids || []).filter(Boolean); const c = centre(); C.refs = C.refs || { file: {}, chat: {} };
    if (C.project) { ids = await joinProject(kind, ids, C.project.id); if (!ids.length) return; }
    before(); ids.forEach((id, i) => { const x = free.find((y) => String(y.id) === id); const ver = bareUuid(x?.source_id || id), k = bareUuid(x?.file_id || ver);
      if (x) C.refs[kind][k] = isF ? { id: k, version: ver, name: x.name, type: x.mime_type || x.type, url: '/workspace/library?sel=' + ver } : { id: k, title: x.title, url: '/workspace/apps/chat/' + k };
      const isVid = isF && /^video\//.test(String(x?.mime_type || x?.type || ''));
      const isImg = isF && /^image\//.test(String(x?.mime_type || x?.type || ''));
      const w = isVid ? 380 : isImg ? 320 : 260, h = isVid ? 214 : isImg ? 220 : 100;
      C.doc.nodes.push({ id: uid(), type: 'xeno-ref', ref: { kind, id: k }, x: snap(c.x - 130 + (i % 4) * (w + 32)), y: snap(c.y - 50 + Math.floor(i / 4) * (h + 36)), width: w, height: h }); });
    change(`Added ${ids.length} ${isF ? 'file' : 'chat'}${ids.length === 1 ? '' : 's'}`);
  }
  async function addTenet() {
    if (!C.project) return;
    const r = await api('GET', `/api/corpus/project/${encodeURIComponent(C.project.id)}`).catch(() => null);
    if (!r || !r.ok) return toast('The corpus couldn’t be loaded');
    const on = new Set(C.doc.nodes.filter((n) => n.type === 'xeno-ref' && n.ref.kind === 'tenet').map((n) => n.ref.id));
    const free = (r.d.tenets || []).filter((t) => t.kind === 'tenet' && !on.has(String(t.id).toLowerCase()));
    if (!free.length) return toast((r.d.tenets || []).length ? 'Every tenet here is already on the canvas' : 'This project has no tenets yet');
    const v = await D().form({ title: 'Put verdicts on the canvas', sub: 'Each card shows the tenet’s latest signed verdict.', submit: 'Add', size: 'md', fields: [{ id: 'ids', label: 'Tenets', type: 'checks', required: true, options: free.slice(0, 300).map((t) => [String(t.id), String(t.key), String(t.claim || '').slice(0, 80)]) }] });
    if (!v) return;
    const ids = [].concat(v.ids || []).filter(Boolean); const c = centre(); C.refs = C.refs || {}; C.refs.tenet = C.refs.tenet || {};
    before(); ids.forEach((id, i) => { const t = free.find((y) => String(y.id) === id); const k = id.toLowerCase();
      if (t) C.refs.tenet[k] = { key: t.key, claim: t.claim, state: t.latest ? t.latest.state : null, at: t.latest ? t.latest.at : null, freshness: t.freshness };
      C.doc.nodes.push({ id: uid(), type: 'xeno-ref', ref: { kind: 'tenet', id: k }, x: snap(c.x - 130 + (i % 4) * 280), y: snap(c.y - 50 + Math.floor(i / 4) * 140), width: 260, height: 120 }); });
    change(`Added ${ids.length} verdict${ids.length === 1 ? '' : 's'}`);
  }
  async function newTaskHere() {
    const v = await D().form({ title: 'New task on this canvas', submit: 'Create', size: 'sm', fields: [{ id: 'title', label: 'Title', required: true, max: 300 }] });
    if (!v) return;
    const r = await api('POST', '/api/tasks', { title: v.title, ...(C.project ? { projectId: C.project.id } : P.area() ? { area: P.area() } : {}) }).catch(() => null);
    if (!r || !r.ok) return toast(said(r, 'The task couldn’t be created'));
    const t = r.d.task, c = centre(); C.records[t.key] = t; before();
    C.doc.nodes.push({ id: uid(), type: 'xeno-ref', ref: { kind: 'task', id: t.key }, x: snap(c.x - 130), y: snap(c.y - 60), width: 260, height: 120 });
    change(`${t.key} created`); try { window.XENO_TASKS?.load?.(); } catch {}
  }
  async function joinProject(kind, ids, project) {
    const joined = [];
    for (const id of ids) {
      if (kind === 'file') {
        const r = await api('POST', `/api/chat/projects/${encodeURIComponent(project)}/files`, { storage_key: id }).catch(() => null);
        if (r && r.ok) joined.push(id); else toast(said(r, 'That file couldn’t join the project'));
        continue;
      }
      const p = await api('POST', `/api/chat/conversations/${encodeURIComponent(id)}/move/preview`, { project_id: project }).catch(() => null);
      if (!p || !p.ok) { toast(said(p, 'That chat couldn’t join the project')); continue; }
      if (!(await D().confirm({ title: 'Move this chat into the project?', body: 'People on the project will be able to read it.', action: 'Move', danger: false }))) continue;
      const m = await api('POST', `/api/chat/conversations/${encodeURIComponent(id)}/move`, { project_id: project, consent_revision: p.d.move.consentRevision }).catch(() => null);
      if (m && m.ok) joined.push(id); else toast(said(m, 'That chat couldn’t join the project'));
    }
    return joined;
  }
  function freeX(x, y, w, h) {
    for (let i = 0; i < 60; i++) {
      const hit = C.doc.nodes.filter((n) => n.type !== 'group' && n.type !== 'frame' && x < n.x + n.width + 32 && x + w + 32 > n.x && y < n.y + n.height + 48 && y + h + 48 > n.y);
      if (!hit.length) break;
      x = Math.max(...hit.map((n) => n.x + n.width)) + 32;
    }
    return snap(x);
  }
  function place(kind, id, w, h) { const c = centre(), y = snap(c.y - h / 2); before(); C.doc.nodes.push({ id: uid(), type: 'xeno-ref', ref: { kind, id }, x: c.exact ? snap(c.x - w / 2) : freeX(c.x - w / 2, y, w, h), y, width: w, height: h }); }
  async function newDocHere() {
    const v = await D().form({ title: 'New document in this project', sub: 'It opens in Write and lives in the project’s Files.', submit: 'Create', size: 'sm', fields: [{ id: 'title', label: 'Title', required: true, max: 200 }] });
    if (!v) return;
    const r = await api('POST', '/api/workspace-docs', { kind: 'doc', title: v.title, workspace: window.XENO_SCOPE?.served ? window.XENO_SCOPE.uuid() : null }).catch(() => null);
    if (!r || !r.ok) return toast(said(r, 'The document couldn’t be created'));
    const d = r.d.doc, k = String(d.id).toLowerCase();
    if (C.project) await api('PUT', `/api/library/assets/file/${encodeURIComponent(d.versionId)}/project`, { project: C.project.id }).catch(() => null);
    C.refs.file[k] = { id: k, doc: true, name: d.title, type: 'Document', url: `/workspace/office/spaces/write/${k}` };
    place('file', k, 340, 440); change('Document created');
  }
  async function newChatHere() {
    const v = await D().form({ title: 'New chat', submit: 'Create', size: 'sm', fields: [{ id: 'title', label: 'Title', required: true, max: 200 }] });
    if (!v) return;
    const r = await api('POST', '/api/chat/conversations', { title: v.title, ...(C.project ? { project_id: C.project.id } : {}) }).catch(() => null);
    const cv = r && r.ok && (r.d.conversation || r.d);
    if (!cv || !cv.id) return toast(said(r, 'The chat couldn’t be started'));
    const k = String(cv.id).toLowerCase();
    C.refs.chat[k] = { id: k, title: v.title, url: C.project ? `/workspace/apps/chat/projects/${C.project.id}/c/${k}` : `/workspace/apps/chat/${k}` };
    place('chat', k, 360, 440); change('Chat started');
  }

  function watchImages() {
    clearTimeout(C.imgTimer);
    const open = (C.doc?.nodes || []).filter((n) => (n.type === 'xeno-ref' && n.ref.kind === 'generation') || (n.type === 'media' && (n.media.generation || n.media.generationIds?.length)));
    if (!open.length || !C.can?.edit) return;
    C.imgTimer = setTimeout(async () => {
      const id = C.id; let changed = false;
      const r = await api('GET', '/api/canvases/' + encodeURIComponent(id)).catch(() => null);
      if (C.id !== id) return;
      if (!r || !r.ok) return watchImages();
      C.refs = refsOf(r.d.canvas.records);
      for (const n of open) {
        if (n.type === 'media') {
          const m = n.media;
          const pending = [...new Set([m.generation, ...(m.generationIds || [])].filter(Boolean))];
          const stillRunning = [];
          for (const gid of pending) {
            const g = C.refs.generation[gid];
            if (!g) { stillRunning.push(gid); continue; }
            if (g.files && g.files.length) {
              if (!changed) before(); changed = true;
              for (const fid of g.files) if (!m.versions.includes(fid)) m.versions.push(fid);
              m.cur = m.versions.length - 1;
            } else if (g.missing || ['failed', 'cancelled'].includes(g.state)) {
              if (!changed) before(); changed = true;
              toast('A generation did not finish');
            } else {
              stillRunning.push(gid);
            }
          }
          if (stillRunning.length !== pending.length) {
            m.generation = stillRunning[0] || null;
            m.generationIds = stillRunning.length ? stillRunning : undefined;
          }
          continue;
        }
        const g = C.refs.generation[n.ref.id];
        if (!g || !g.files || !g.files.length) continue;
        const k = g.files[0], taken = C.doc.nodes.some((x) => x.type === 'xeno-ref' && x.ref.kind === 'file' && x.ref.id === k);
        if (!changed) before(); changed = true;
        C.doc.nodes = taken ? C.doc.nodes.filter((x) => x.id !== n.id) : C.doc.nodes.map((x) => (x.id === n.id ? { ...x, ref: { kind: 'file', id: k } } : x));
      }
      if (changed) { change('Generation ready'); loadCredits(); } else draw();
      watchImages();
    }, 3000);
  }

  async function pickReferenceForSelected() {
    const target = nodeById([...C.sel][0]);
    if (!target || target.type !== 'media') return;
    const wired = new Set(C.doc.edges.filter((e) => e.toNode === target.id).map((e) => e.fromNode));
    const candidates = C.doc.nodes.filter((n) => n.id !== target.id && !wired.has(n.id) && (primaryFileOf(n) || n.type === 'frame'));
    if (!candidates.length) {
      UI.drawer = 'assets';
      drawDrawer();
      return toast('Add or upload media on the canvas, then wire its + port into this node');
    }
    const v = await D().form({
      title: 'Attach canvas reference',
      sub: 'Selected nodes will be wired as live upstream references.',
      submit: 'Connect',
      size: 'sm',
      fields: [{ id: 'ids', label: 'Canvas nodes', type: 'checks', required: true, options: candidates.map((c) => [c.id, nodeDisplayName(c), c.type]) }],
    });
    if (!v) return;
    before();
    for (const fromId of [].concat(v.ids || []).filter(Boolean)) {
      if (!C.doc.edges.some((e) => e.fromNode === fromId && e.toNode === target.id)) {
        C.doc.edges.push({ id: uid(), fromNode: fromId, toNode: target.id, toEnd: 'arrow' });
      }
    }
    change('References connected');
  }

  function autoLayout() {
    if (!C.doc?.nodes?.length) return;
    const fg = C.doc.nodes.filter((n) => n.type !== 'group' && n.type !== 'frame');
    if (!fg.length) return;
    before();
    const cols = Math.max(2, Math.ceil(Math.sqrt(fg.length)));
    let col = 0, x = 80, y = 80, rowH = 0;
    for (const n of fg) {
      n.x = snap(x); n.y = snap(y);
      x += n.width + 64;
      rowH = Math.max(rowH, n.height);
      col += 1;
      if (col >= cols) { col = 0; x = 80; y += rowH + 72; rowH = 0; }
    }
    change('Nodes arranged'); fit(); draw();
  }

  function dupNode(id) {
    const n = nodeById(id); if (!n || n.type === 'xeno-ref') return toast('Reference cards can only appear once per canvas');
    before();
    const copy = clone(n);
    copy.id = uid(); copy.x = snap(n.x + 48); copy.y = snap(n.y + 48);
    if (copy.type === 'media' && copy.media) { copy.media.generation = null; delete copy.media.generationIds; }
    C.doc.nodes.push(copy); C.sel = new Set([copy.id]); change('Duplicated');
  }

  function sendNodeToTimeline(nodeId) {
    const src = nodeById(nodeId), f = primaryFileOf(src);
    if (!f) return toast('This node does not have a media asset yet');
    let tl = C.doc.nodes.find((n) => n.type === 'timeline');
    if (!tl) tl = addTimeline({ x: src.x + src.width / 2, y: src.y + src.height + 160, exact: true });
    if (!C.doc.edges.some((e) => e.fromNode === src.id && e.toNode === tl.id)) {
      C.doc.edges.push({ id: uid(), fromNode: src.id, toNode: tl.id, toEnd: 'arrow' });
    }
    window.XENO_CANVAS_TIMELINE?.appendFile(tl, f, studioCtx(), { nodeId: src.id, name: f.label });
    C.sel = new Set([tl.id]);
    draw();
  }

  async function assignHere(key) {
    const list = await window.XENO_TASKS.people(C.project ? C.project.id : null);
    const t = C.records[key] || {};
    const v = await D().form({ title: `Assign ${esc(key)}`, submit: 'Assign', size: 'sm', fields: [{ id: 'who', label: 'Who', type: 'select', value: t.assignee ? String(t.assignee.id) : '', options: [['', 'Nobody'], ...(list || []).map((p) => [String(p.id), p.name])] }] });
    if (!v) return;
    const r = await api('PATCH', `/api/tasks/${encodeURIComponent(key)}`, { assigneeId: v.who || null }).catch(() => null);
    if (!r || !r.ok) return toast(said(r, 'It couldn’t be assigned'));
    if (r.d.task) C.records[key] = r.d.task; draw(); status(v.who ? 'Assigned' : 'Unassigned');
  }
  function addNote(at) { const c = at || centre(); const n = { id: uid(), type: 'text', text: '', x: snap(c.x - 140), y: snap(c.y - 80), width: 280, height: 160 }; before(); C.doc.nodes.push(n); C.sel = new Set([n.id]); C.editing = n.id; UI.stylePop = null; change(); }
  async function addLink() {
    const v = await D().form({ title: 'Add a link', submit: 'Add', size: 'sm', fields: [{ id: 'url', label: 'Address', required: true, max: 2000, placeholder: 'https://…' }] });
    if (!v) return; const url = /^https?:\/\//i.test(v.url) ? v.url : 'https://' + v.url; const c = centre();
    before(); C.doc.nodes.push({ id: uid(), type: 'link', url, x: snap(c.x - 140), y: snap(c.y - 40), width: 280, height: 80 }); change('Link added');
  }
  function addGroup(around) {
    const sel = C.doc.nodes.filter((n) => around && C.sel.has(n.id));
    let g;
    if (sel.length) { const minX = Math.min(...sel.map((n) => n.x)) - 32, minY = Math.min(...sel.map((n) => n.y)) - 48, maxX = Math.max(...sel.map((n) => n.x + n.width)) + 32, maxY = Math.max(...sel.map((n) => n.y + n.height)) + 32; g = { id: uid(), type: 'group', label: 'Group', x: minX, y: minY, width: maxX - minX, height: maxY - minY }; }
    else { const c = centre(); g = { id: uid(), type: 'group', label: 'Group', x: snap(c.x - 300), y: snap(c.y - 200), width: 600, height: 400 }; }
    before(); C.doc.nodes.unshift(g); C.sel = new Set([g.id]); change('Group added'); rename(g.id);
  }
  async function rename(nodeId) {
    if (nodeId) { const n = nodeById(nodeId); const v = await D().form({ title: n.type === 'frame' ? 'Rename frame' : 'Name the group', submit: 'Save', size: 'sm', fields: [{ id: 'label', label: 'Name', value: n.label, max: 200 }] }); if (v) { before(); n.label = v.label; change(); } return; }
    const v = await D().form({ title: 'Rename canvas', submit: 'Rename', size: 'sm', fields: [{ id: 'name', label: 'Name', value: C.name, required: true, max: 120 }] });
    if (v) { C.name = v.name; C.dirty = true; save(); paint(); }
  }
  function removeSel() {
    if (!C.sel.size) return;
    const ids = new Set([...C.sel].filter((s) => !s.startsWith('e:'))), eids = new Set([...C.sel].filter((s) => s.startsWith('e:')).map((s) => s.slice(2)));
    if ([...eids].some((id) => C.doc.edges.find((e) => e.id === id)?.xeno?.link)) toast('The task link stays on the task pages; only the line is removed from this canvas');
    before(); C.doc.nodes = C.doc.nodes.filter((n) => !ids.has(n.id));
    C.doc.edges = C.doc.edges.filter((e) => !eids.has(e.id) && !ids.has(e.fromNode) && !ids.has(e.toNode));
    C.sel.clear(); change('Removed from canvas');
  }
  function undo() { if (!C.undo.length) return; C.redo.push(JSON.stringify(C.doc)); C.doc = JSON.parse(C.undo.pop()); C.sel.clear(); pushLive(); C.dirty = true; clearTimeout(C.timer); C.timer = setTimeout(save, SAVE_MS); draw(); status('Undone'); }
  function redo() { if (!C.redo.length) return; C.undo.push(JSON.stringify(C.doc)); C.doc = JSON.parse(C.redo.pop()); C.sel.clear(); pushLive(); C.dirty = true; clearTimeout(C.timer); C.timer = setTimeout(save, SAVE_MS); draw(); status('Redone'); }
  function zoomAt(f, cx, cy) {
    const stage = document.querySelector('[data-cv-stage]'); if (!stage) return;
    const r = stage.getBoundingClientRect(); const px = cx ?? r.left + r.width / 2, py = cy ?? r.top + r.height / 2;
    const z = Math.min(3, Math.max(0.1, C.view.z * f)); const k = z / C.view.z;
    C.view = { z, x: px - r.left - (px - r.left - C.view.x) * k, y: py - r.top - (py - r.top - C.view.y) * k };
    store(C.id, C.view); draw();
  }

  async function whoPick(id, el) {
    const n = nodeById(id); if (!n) return; const list = C.people || [], r = el.getBoundingClientRect(), task = n.type === 'xeno-ref' && n.ref.kind === 'task';
    const key = !task && C.peopleLive ? itemKey(n) : null;
    const set = async (v) => { if (key) { const [kind, id] = key.split(':'); const x = await api('PUT', `/api/projects/${encodeURIComponent(C.project.id)}/items/${kind}/${encodeURIComponent(id)}/people`, { principalId: v }).catch(() => null); if (!x || !x.ok) return toast(said(x, 'It couldn’t be assigned')); C.refs.people = { ...(C.refs.people || {}), [key]: x.d.people }; draw(); status(v ? 'Assigned' : 'Unassigned'); return; } if (task) { const x = await api('PATCH', `/api/tasks/${encodeURIComponent(n.ref.id)}`, { assigneeId: v }).catch(() => null); if (!x || !x.ok) return toast(said(x, 'It couldn’t be assigned')); if (x.d.task) C.records[n.ref.id] = x.d.task; draw(); return; } before(); if (v) n.who = v; else delete n.who; change(); };
    window.XCM?.show([list.map((p) => ({ label: p.name, icon: p.kind === 'agent' ? 'bot' : 'people', run: () => set(String(p.id)) })), [{ label: 'Nobody', run: () => set(null) }]], { x: r.left - 176, y: r.bottom + 4, opener: el });
  }
  async function stepTo(arg) {
    const [key, to] = arg.split('|'), t = C.records[key]; if (!t || t.status === to) return;
    let at = t.status, last = null;
    for (const s of STEPS.slice(STEPS.indexOf(at) < 0 ? 0 : STEPS.indexOf(at) + 1, STEPS.indexOf(to) + 1).concat(STEPS.indexOf(to) < STEPS.indexOf(at) ? [to] : [])) {
      last = await api('POST', `/api/tasks/${encodeURIComponent(key)}/transition`, { to: s, from: at }).catch(() => null);
      if (!last || !last.ok) { toast(said(last, 'That move isn’t allowed')); break; }
      at = s; C.records[key] = last.d.task;
    }
    draw();
  }

  // Add menu (categorized On the canvas + Creative Studio + Workspace)
  let addMenuCleanup = null, addMenuToggleSkip = 0;
  function closeAdd() {
    if (addMenuCleanup) addMenuCleanup();
    document.querySelector('.xn-menu')?.remove();
  }
  function openAdd(cx, cy, { from = null } = {}) {
    closeAdd();
    if (UI.stylePop || UI.dockPop || UI.railPop) { UI.stylePop = null; UI.dockPop = false; UI.railPop = false; drawActionBar(); drawDock(); drawFoot(); }
    const stage = document.querySelector('[data-cv-stage]'); if (!stage || !C.doc) return;
    const at = toBoard(stage, cx, cy), P_ = !!C.project;
    const rows = from ? [['Connect into', [
      ['add-agent-from', 'AI Agent / ACP Node', 'bot', '', 'agent ai acp prompt'],
      ['media-image', 'Generate Image', 'image', '', 'image art photo'],
      ['media-video', 'Generate Video', 'play', '', 'video clip motion'],
      ['add-timeline-from', 'New Timeline', 'film', '', 'timeline edit mp4'],
      ['add-note', 'Note', 'edit', '', 'note text card'],
    ]]] : [
      ['On the canvas', [
        ['add-note', 'Note', 'edit', 'N', 'note text sticky card write markdown'],
        ['add-frame', 'Frame', 'hash', 'F', 'frame artboard container'],
        ['add-group', 'Group', 'layers', 'G', 'group section cluster'],
        ['add-link', 'Link', 'link', 'L', 'link url web bookmark'],
      ]],
      ['Creative Studio', [
        ['add-agent', 'AI Agent / ACP Node', 'bot', 'A', 'agent ai acp claude codex'],
        ['media-image', 'Image Generator', 'image', 'I', 'image photo art picture'],
        ['media-video', 'Video Generator', 'play', '⇧V', 'video clip film motion'],
        ['add-timeline', 'Timeline', 'film', 'M', 'timeline sequence nle mp4'],
        ['add-director3d', '3D Director Console', 'box', '3', '3d director camera scene'],
        ['upload-device', 'Upload from device', 'upload', 'U', 'upload import file local'],
      ]],
      ...(P_ ? [['In this project', [
        ['new-task', 'Task', 'check', 'T', 'task issue todo'],
        ['new-doc', 'Document', 'doc', 'D', 'document doc write'],
        ['new-chat', 'Chat', 'chat', 'C', 'chat conversation'],
      ]]] : [['Workspace', [
        ['new-task', 'Task', 'check', 'T', 'task issue todo'],
        ['new-doc', 'Document', 'doc', 'D', 'document doc write'],
        ['new-chat', 'Chat', 'chat', 'C', 'chat conversation'],
      ]]]),
      ['Bring in', [
        ['add-task', 'Existing task', 'grid', '', 'existing task import'],
        ['add-file', 'File from XENO Storage', 'file', '', 'file storage library'],
        ['add-chat', 'Existing chat', 'chat', '', 'existing chat conversation'],
        ...(P_ ? [['add-tenet', 'Verdict', 'flag', '', 'verdict tenet corpus']] : []),
      ]],
    ];
    const m = document.createElement('div');
    m.className = 'xcm xn-menu on';
    m.setAttribute('role', 'menu');
    m.innerHTML = `<label class="xn-find">${ic('search')}<input aria-label="Find a node" placeholder="${from ? 'Connect to…' : 'Add to canvas…'}"></label><div class="xn-menu-list" data-l></div>${from ? '' : '<div class="xn-menu-foot"><button type="button" class="xn-menu-ftbtn" data-menu-util="fit" title="Fit all nodes (Ctrl+0)">Fit view</button><button type="button" class="xn-menu-ftbtn" data-menu-util="auto-layout" title="Auto-arrange nodes">Arrange</button><button type="button" class="xn-menu-ftbtn" data-menu-util="select-all" title="Select all (Ctrl+A)">Select all</button></div>'}`;
    document.body.append(m);
    const list = m.querySelector('[data-l]'), q = m.querySelector('input');
    const highlight = (el) => {
      if (!el || el.classList.contains('hl')) return;
      list.querySelectorAll('.xcm-i.hl').forEach((x) => x.classList.remove('hl'));
      el.classList.add('hl');
    };
    const fill = (t = '') => {
      const term = t.trim().toLowerCase();
      const hit = rows
        .map(([h, r]) => [h, r.filter((x) => !term || x[1].toLowerCase().includes(term) || (x[4] || '').includes(term))])
        .filter(([, r]) => r.length);
      list.innerHTML = hit.map(([h, r]) => `<div class="xn-grp">${esc(h)}</div>` + r.map(([k, l, i, key]) => `<button type="button" class="xcm-i" role="menuitem" data-add="${k}">${ic(i)}<span class="xcm-l">${esc(l)}</span>${key ? `<kbd>${esc(key)}</kbd>` : ''}</button>`).join('')).join('') || '<div class="xn-none">Nothing by that name</div>';
      list.querySelector('.xcm-i')?.classList.add('hl');
    };
    fill();
    const placeMenu = () => {
      const w = m.offsetWidth || 272, h = m.offsetHeight || 420;
      m.style.left = Math.max(8, Math.min(cx, innerWidth - w - 8)) + 'px';
      m.style.top = Math.max(8, Math.min(cy, innerHeight - h - 8)) + 'px';
    };
    placeMenu();
    q.focus({ preventScroll: true });

    q.addEventListener('input', () => fill(q.value));
    q.addEventListener('keydown', (e) => {
      const b = [...list.querySelectorAll('.xcm-i')];
      if (!b.length) { if (e.key === 'Escape') { e.preventDefault(); closeAdd(); } return; }
      const i = Math.max(0, b.findIndex((x) => x.classList.contains('hl')));
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const next = b[(i + (e.key === 'ArrowDown' ? 1 : -1) + b.length) % b.length];
        highlight(next);
        next?.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter' && b[i]) {
        e.preventDefault();
        b[i].click();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeAdd();
        stage.focus({ preventScroll: true });
      }
    });
    const onHover = (e) => { const item = e.target.closest('.xcm-i'); if (item) highlight(item); };
    list.addEventListener('pointermove', onHover);
    list.addEventListener('mouseover', onHover);
    m.addEventListener('mousedown', (e) => { if (e.target.closest('.xcm-i, .xn-menu-ftbtn')) e.preventDefault(); });
    m.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); });
    list.addEventListener('click', (e) => {
      const b = e.target.closest('[data-add]'); if (!b) return;
      e.preventDefault(); e.stopPropagation();
      const key = b.dataset.add;
      closeAdd(); C.at = at;
      if (key.startsWith('media-')) addMedia(key.slice(6), from);
      else if (key === 'add-agent-from' && from) { addAgent(from, { at }); }
      else if (key === 'add-timeline-from' && from) {
        const tl = addTimeline(at);
        C.doc.edges.push({ id: uid(), fromNode: from, toNode: tl.id, toEnd: 'arrow' });
        const f = primaryFileOf(nodeById(from));
        if (f) window.XENO_CANVAS_TIMELINE?.appendFile(tl, f, studioCtx(), { nodeId: from, name: f.label });
        draw();
      } else ACT[key]?.();
    });
    m.querySelector('.xn-menu-foot')?.addEventListener('click', (e) => {
      const u = e.target.closest('[data-menu-util]'); if (!u) return;
      e.preventDefault(); e.stopPropagation();
      closeAdd();
      ACT[u.dataset.menuUtil]?.();
    });

    const onDocDown = (e) => {
      if (e.target.closest?.('.xn-menu')) return;
      if (e.target.closest?.('[data-cv-act="add"]')) addMenuToggleSkip = Date.now() + 350;
      closeAdd();
    };
    const onDocKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeAdd(); stage.focus({ preventScroll: true }); } };
    const onResize = () => closeAdd();
    document.addEventListener('pointerdown', onDocDown, true);
    document.addEventListener('keydown', onDocKey, true);
    window.addEventListener('resize', onResize);
    addMenuCleanup = () => {
      document.removeEventListener('pointerdown', onDocDown, true);
      document.removeEventListener('keydown', onDocKey, true);
      window.removeEventListener('resize', onResize);
      addMenuCleanup = null;
    };
  }
  function nodeMenu(n, x, y) {
    if (!n) return;
    closeAdd();
    if (UI.stylePop || UI.dockPop || UI.railPop) { UI.stylePop = null; UI.dockPop = false; UI.railPop = false; drawActionBar(); drawDock(); drawFoot(); }
    const f = primaryFileOf(n);
    const primary = [];
    if (n.type === 'text') primary.push({ label: 'Edit note', icon: 'edit', run: () => writeOn(n) });
    if (n.type === 'frame' || n.type === 'group') primary.push({ label: 'Rename', icon: 'edit', run: () => rename(n.id) });
    if (n.type === 'director3d') primary.push({ label: 'Open 3D Director Console', icon: 'box', run: () => window.XENO_CANVAS_DIRECTOR3D?.openModal(n.id, studioCtx()) });
    if (n.id !== 'root-project') primary.push({ label: 'Appearance…', icon: 'palette', run: () => { C.sel = new Set([n.id]); C.editing = null; UI.dockPop = false; UI.stylePop = n.id; draw(); } });
    if (f?.version) primary.push({ label: 'Send to Timeline', icon: 'film', run: () => sendNodeToTimeline(n.id) });
    const arrange = [];
    if (n.type !== 'xeno-ref') arrange.push({ label: 'Duplicate', icon: 'duplicate', kbd: 'Ctrl D', run: () => dupNode(n.id) });
    arrange.push({ label: 'Bring to front', icon: 'up', run: () => reorderNode(n.id, 'front') });
    arrange.push({ label: 'Send to back', icon: 'down', run: () => reorderNode(n.id, 'back') });
    arrange.push({ label: 'Assign…', icon: 'people', run: () => whoPick(n.id, { getBoundingClientRect: () => ({ left: x + 176, bottom: y }) }) });
    window.XCM?.show([primary, arrange, [{ label: 'Remove from canvas', icon: 'trash', danger: true, kbd: 'Del', run: () => { C.sel = new Set([n.id]); removeSel(); } }]].filter((s) => s.length), { x, y });
  }
  function reorderNode(id, dir) {
    const idx = C.doc?.nodes?.findIndex((x) => x.id === id);
    if (idx == null || idx < 0) return;
    before();
    const [item] = C.doc.nodes.splice(idx, 1);
    if (dir === 'front') C.doc.nodes.push(item);
    else C.doc.nodes.unshift(item);
    change(dir === 'front' ? 'Brought to front' : 'Sent to back');
  }
  async function canvasMenu(el) {
    const r = el.getBoundingClientRect();
    window.XCM?.show([[
      { label: 'Copy link to this canvas', icon: 'link', run: () => window.XCM.H.copy(location.href, 'Link copied') },
      { label: 'Auto-arrange nodes', icon: 'grid', run: autoLayout },
      ...(C.project ? [{ label: 'Lay out dependencies', icon: 'link', run: () => layoutDeps() }] : []),
      { label: 'Export as JSON Canvas (.canvas)', icon: 'download', run: exportCanvas },
    ], C.can?.delete ? [{ label: 'Delete canvas', icon: 'trash', danger: true, run: delCanvas }] : []].filter((s) => s.length), { x: r.left, y: r.bottom + 4, opener: el });
  }
  function exportCanvas() {
    const nodes = C.doc.nodes.map((n) => n.type !== 'xeno-ref' || n.ref.kind !== 'task' ? n : { ...n, type: 'text', text: `**${n.ref.id}** ${C.records[n.ref.id]?.title || ''}\n${location.origin}/workspace/tasks/${n.ref.id}`, xeno: { ref: n.ref } });
    const blob = new Blob([JSON.stringify({ nodes: nodes.map(({ ref, ...rest }) => rest), edges: C.doc.edges }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${C.name.replace(/[^\w .-]+/g, '_')}.canvas`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function smartExport(_, el) {
    const selOne = C.sel.size === 1 ? nodeById([...C.sel][0]) : null;
    const f = selOne ? primaryFileOf(selOne) : null;
    const tl = (selOne && selOne.type === 'timeline' && selOne.timeline?.clips?.length) ? selOne : C.doc?.nodes?.find((n) => n.type === 'timeline' && n.timeline?.clips?.length);
    if (!el || !window.XCM?.show) {
      if (tl && window.XENO_CANVAS_TIMELINE) return window.XENO_CANVAS_TIMELINE.exportTimeline(tl, studioCtx());
      return exportCanvas();
    }
    const r = el.getBoundingClientRect();
    const items = [];
    if (tl && window.XENO_CANVAS_TIMELINE) items.push({ label: `Render Timeline MP4 (${tl.timeline.label || 'Timeline'})`, icon: 'film', run: () => window.XENO_CANVAS_TIMELINE.exportTimeline(tl, studioCtx()) });
    if (f?.version) items.push({ label: `Download selected (${f.name || 'asset'})`, icon: 'download', run: () => { const a = document.createElement('a'); a.href = `/api/library/assets/${f.version}/content?download=1`; a.download = f.name || 'asset'; a.click(); } });
    items.push({ label: 'Export board as PNG snapshot', icon: 'image', run: () => window.XENO_CANVAS_TOOLS?.exportBoardPng(studioCtx()) });
    items.push({ label: 'Draft in XENO Post', icon: 'open', run: () => window.XENO_CANVAS_TOOLS?.openPublishModal(selOne || tl || null, studioCtx()) });
    items.push({ label: 'Export JSON Canvas (.canvas)', icon: 'download', run: exportCanvas });
    window.XCM.show([items], { x: r.right - 220, y: r.bottom + 4, opener: el });
  }
  async function delCanvas() {
    if (!(await D().confirm({ title: `Delete “${C.name}”?`, body: 'The canvas goes away for everyone who can see it. Tasks and Storage files are untouched.', action: 'Delete canvas' }))) return;
    const r = await api('DELETE', '/api/canvases/' + encodeURIComponent(C.id)).catch(() => null);
    if (!r || !r.ok) return toast(said(r, 'It couldn’t be deleted'));
    const was = C.project; if (was) PM.project = null;
    toast('Canvas deleted'); L.list = null; C.id = null; leave(was);
  }
  async function newCanvas() {
    const projs = await api('GET', '/api/tasks/projects').catch(() => null);
    const here = (projs && projs.ok ? projs.d.projects : []).filter((p) => !P.area() || p.area === P.area());
    const divs = ((window.XENO_HOME_LIVE?.snapshot?.()?.divisions) || []).filter((d) => d && d.id);
    const v = await D().form({ title: 'New canvas', sub: 'Infinite creative studio & live workspace board.', submit: 'Create', size: 'sm', fields: [
      { id: 'name', label: 'Name', required: true, max: 120, placeholder: 'e.g. Launch film or Sprint map' },
      ...(divs.length ? [{ id: 'divisionId', label: 'Division (optional)', type: 'choice', value: '', options: [['', 'Whole workspace', 'Not scoped to one division'], ...divs.map((d) => [String(d.id), d.name, 'Scope to this division'])] }] : []),
      { id: 'projectId', label: 'Who sees it', type: 'choice', value: '', options: [['', 'Only me', 'A personal canvas'], ...here.map((p) => [p.id, p.divisionName ? `${p.name} · ${p.divisionName}` : p.name, 'Everyone on this project'])] }] });
    if (!v) return;
    const r = await api('POST', '/api/canvases', { name: v.name, ...(v.divisionId ? { divisionId: v.divisionId } : {}), ...(v.projectId ? { projectId: v.projectId } : P.area() ? { area: P.area() } : {}) }).catch(() => null);
    if (!r || !r.ok) return toast(said(r, 'The canvas couldn’t be created'));
    L.list = null; goCanvas(r.d.canvas.id);
  }
  function edgeKind(k) {
    const id = [...C.sel][0].slice(2); const e = C.doc.edges.find((x) => x.id === id); if (!e) return;
    if (!k && e.xeno?.link) return; before();
    if (!k) delete e.xeno; else e.xeno = { link: k };
    e.toEnd = 'arrow'; change(k ? `Linked: ${LINK[k]}` : null);
  }

  // ───────────────────────── pointer, drag-to-timeline, desktop file drop
  let drag = null, space = false, lastDown = null, lastNode = null, hover = null, dropPill = null;
  const clearDropPill = () => { if (dropPill) { dropPill.remove(); dropPill = null; } document.querySelectorAll('.cv-n--drop-ok').forEach((el) => el.classList.remove('cv-n--drop-ok')); };

  const ADDKEY = {
    n: () => addNote(),
    t: () => (C.project ? newTaskHere() : addTask()),
    d: () => newDocHere(),
    c: () => newChatHere(),
    i: () => addMedia('image'),
    v: () => { UI.mode = 'select'; draw(); },
    h: () => { UI.mode = 'pan'; draw(); },
    f: () => addFrame(),
    g: () => addGroup(C.sel.size > 0),
    l: () => addLink(),
    m: () => addTimeline(),
    a: () => addAgent(),
    '3': () => addDirector3d(),
    u: () => triggerDeviceUpload(),
    '/': () => window.XENO_CANVAS_TOOLS?.openQuickJump(studioCtx()),
  };

  addEventListener('pointermove', (e) => { if (e.target.closest?.('[data-cv-stage]')) hover = { x: e.clientX, y: e.clientY }; });
  addEventListener('contextmenu', (e) => {
    const stage = e.target.closest?.('[data-cv-stage]'); if (!stage || !C.doc || !C.can?.edit || e.target.closest('textarea, input, .cv-rail, .cv-drawer, .cv-foot')) return;
    e.preventDefault(); e.stopPropagation();
    const node = e.target.closest('[data-cv-node]'); if (node) return nodeMenu(nodeById(node.dataset.cvNode), e.clientX, e.clientY);
    openAdd(e.clientX, e.clientY);
  }, true);

  function writeOn(n) { C.editing = n.id; C.sel = new Set([n.id]); draw(); setTimeout(() => document.querySelector('[data-cv-text]')?.focus(), 0); }
  function openNode(n) {
    if (!n) return;
    if (n.type === 'director3d') return window.XENO_CANVAS_DIRECTOR3D?.openModal(n.id, studioCtx());
    if (n.type === 'xeno-ref' && n.ref.kind === 'file' && fileOf(n.ref.id).doc && docOf(n.ref.id).ready) return docEdit(n);
    if (n.type === 'text') writeOn(n);
    else if (n.type === 'group' || n.type === 'frame') rename(n.id);
    else if (n.type === 'xeno-ref' && n.ref.kind !== 'task') { const r = ((C.refs || {})[n.ref.kind] || {})[n.ref.id]; if (r && r.url) location.assign(r.url); }
    else if (n.type === 'xeno-ref') X().go('global', { global: 'tasks', item: n.ref.id });
    else if (n.type === 'link') window.open(n.url, '_blank', 'noopener');
  }

  addEventListener('pointerdown', (e) => {
    const stage = e.target.closest?.('[data-cv-stage]'); if (!stage || !C.doc || e.button > 1) return;
    for (const id of [...DOCED.keys()]) if (!e.target.closest(`[data-cv-frame="${id}"]`)) docDone(id);
    if (e.target.closest('textarea, input, select, a, video, audio, button.cv-open, .xn-who, .xn-steps button, .xn-dock, .xn-actbar, .xn-say, .xn-close, .xn-frame, .cv-rail, .cv-rail-pop, .cv-drawer, .cv-foot, .cv-minimap, .xag-foot, [data-xtl-act], [data-xtl-ruler], [data-xtl-trim], [data-xd3-open]')) return;
    closeAdd(); UI.railPop = false; UI.dockPop = false; UI.stylePop = null; C.at = null;
    if (!e.target.closest('[data-cv-text]')) stage.focus({ preventScroll: true });
    const at = toBoard(stage, e.clientX, e.clientY), edit = C.can?.edit;
    const grip = e.target.closest('[data-cv-grip]'), wire = e.target.closest('[data-cv-wire]'), node = e.target.closest('[data-cv-node]'), edge = e.target.closest('[data-cv-edge]');
    if (!node && !edge && !grip && !wire && e.button === 0 && !space && UI.mode === 'select' && e.shiftKey) {
      drag = { kind: 'marquee', sx: e.clientX, sy: e.clientY, at };
      try { stage.setPointerCapture(e.pointerId); } catch {}
      return;
    }
    if (!node && !edge && !grip && !wire && e.button === 0 && !space && UI.mode === 'select') {
      const t = Date.now(), last = lastDown; lastDown = { t, x: e.clientX, y: e.clientY };
      if (last && t - last.t < 400 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 6) { lastDown = null; e.preventDefault(); if (edit) { addNote(at); setTimeout(() => document.querySelector('[data-cv-text]')?.focus(), 0); } return; }
    }
    if (e.button === 1 || space || UI.mode === 'pan' || (!node && !edge && !grip && !wire)) {
      if (!node && !edge && !e.shiftKey && C.sel.size && e.button === 0 && !space && UI.mode === 'select') { C.sel.clear(); C.editing = null; draw(); }
      drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, vx: C.view.x, vy: C.view.y }; try { stage.setPointerCapture(e.pointerId); } catch {} stage.dataset.cvPanning = ''; drawFoot(); return;
    }
    if (edge) { const id = 'e:' + edge.dataset.cvEdge; C.sel = e.shiftKey ? new Set([...C.sel, id]) : new Set([id]); C.editing = null; draw(); return; }
    if (!edit) { if (node) { C.sel = new Set([node.dataset.cvNode]); draw(); } return; }
    if (wire) { drag = { kind: 'wire', from: wire.dataset.cvWire }; stage.dataset.cvWiring = ''; try { stage.setPointerCapture(e.pointerId); } catch {} e.preventDefault(); return; }
    if (grip) {
      const n = nodeById(grip.dataset.cvGrip), f = n.type === 'xeno-ref' && n.ref.kind === 'file' ? fileOf(n.ref.id) : null;
      const bound = n.type === 'media' || (f && !f.doc && /^image\//.test(String(f.type)));
      drag = { kind: 'size', n, sw: n.width, sh: n.height, x0: n.x, y0: n.y, at, c: grip.dataset.c || 'br', lock: bound ? n.width / n.height : null, pushed: false };
      try { stage.setPointerCapture(e.pointerId); } catch {} e.preventDefault(); drawDock(); drawActionBar(); return;
    }
    const id = node.dataset.cvNode;
    if (C.editing === id) return;
    { const t = Date.now(), last = lastNode; lastNode = { t, id };
      if (last && last.id === id && t - last.t < 400) { lastNode = null; return openNode(nodeById(id)); } }
    if (e.shiftKey) { C.sel.has(id) ? C.sel.delete(id) : C.sel.add(id); } else if (!C.sel.has(id)) C.sel = new Set([id]);
    C.editing = null;
    const moving = new Set(C.sel);
    for (const g of C.doc.nodes.filter((n) => (n.type === 'group' || n.type === 'frame') && moving.has(n.id))) {
      for (const n of C.doc.nodes) if (n.id !== g.id && n.x >= g.x && n.y >= g.y && n.x + n.width <= g.x + g.width && n.y + n.height <= g.y + g.height) moving.add(n.id);
    }
    const leadNode = nodeById(id);
    drag = { kind: 'move', at, leadId: id, leadFile: primaryFileOf(leadNode), items: C.doc.nodes.filter((n) => moving.has(n.id)).map((n) => [n, n.x, n.y]), pushed: false, overTimeline: null };
    try { stage.setPointerCapture(e.pointerId); } catch {} draw();
  });

  addEventListener('pointermove', (e) => {
    if (!drag) return; const stage = document.querySelector('[data-cv-stage]'); if (!stage) return;
    if (drag.kind === 'pan') { C.view.x = drag.vx + e.clientX - drag.sx; C.view.y = drag.vy + e.clientY - drag.sy; draw(); return; }
    if (drag.kind === 'marquee') {
      const sr = stage.getBoundingClientRect();
      const mq = document.querySelector('[data-cv-marquee]');
      if (mq) {
        const l = Math.min(drag.sx, e.clientX) - sr.left, t = Math.min(drag.sy, e.clientY) - sr.top;
        const w = Math.abs(e.clientX - drag.sx), h = Math.abs(e.clientY - drag.sy);
        mq.hidden = false; mq.style.left = `${l}px`; mq.style.top = `${t}px`; mq.style.width = `${w}px`; mq.style.height = `${h}px`;
      }
      return;
    }
    const at = toBoard(stage, e.clientX, e.clientY);
    if (drag.kind === 'move') {
      const dx = at.x - drag.at.x, dy = at.y - drag.at.y; if (!drag.pushed && Math.hypot(dx, dy) < 3) return;
      if (!drag.pushed) { C.undo.push(JSON.stringify(C.doc)); C.redo = []; drag.pushed = true; }
      for (const [n, x0, y0] of drag.items) { n.x = snap(x0 + dx); n.y = snap(y0 + dy); }
      // Check if dragging a media card over a Timeline node (show floating clip pill!)
      clearDropPill();
      drag.overTimeline = null;
      if (drag.leadFile && drag.items.length === 1) {
        const overTl = C.doc.nodes.find((t) => t.type === 'timeline' && t.id !== drag.leadId && at.x >= t.x && at.x <= t.x + t.width && at.y >= t.y && at.y <= t.y + t.height);
        if (overTl) {
          drag.overTimeline = overTl;
          document.querySelector(`[data-cv-node="${CSS.escape(overTl.id)}"]`)?.classList.add('cv-n--drop-ok');
          dropPill = document.createElement('div');
          dropPill.className = 'xtl-drop-pill';
          dropPill.style.left = `${e.clientX + 14}px`; dropPill.style.top = `${e.clientY - 12}px`;
          dropPill.innerHTML = `${/^image\//.test(String(drag.leadFile.type || '')) ? `<img alt="" src="/api/library/assets/${esc(drag.leadFile.version)}/content">` : ''}+ ${esc(drag.leadFile.label || 'Clip')}`;
          document.body.appendChild(dropPill);
        }
      }
      draw(); return;
    }
    if (drag.kind === 'size') {
      if (!drag.pushed) { C.undo.push(JSON.stringify(C.doc)); C.redo = []; drag.pushed = true; }
      const d = drag, dx = at.x - d.at.x, dy = at.y - d.at.y, left = d.c !== 'br', top = d.c === 'tl'; let w = d.sw + (left ? -dx : dx), h = d.sh + (top ? -dy : dy);
      if (d.lock) { const byH = h * d.lock; w = Math.max(160, snap(Math.abs(w - d.sw) >= Math.abs(byH - d.sw) ? w : byH)); h = Math.round(w / d.lock); } else { w = Math.max(120, snap(w)); h = Math.max(60, snap(h)); }
      d.n.width = w; d.n.height = h; d.n.x = left ? d.x0 + d.sw - w : d.x0; d.n.y = top ? d.y0 + d.sh - h : d.y0; draw(); return;
    }
    if (drag.kind === 'wire') {
      const a = nodeById(drag.from), g = document.querySelector('[data-cv-ghost]');
      if (a && g) g.setAttribute('d', bezierToPoint(a, at));
    }
  });

  addEventListener('pointerup', (e) => {
    if (!drag) return; const d = drag; drag = null;
    clearDropPill();
    const stage = document.querySelector('[data-cv-stage]');
    if (stage) { delete stage.dataset.cvPanning; delete stage.dataset.cvWiring; }
    if (d.kind === 'pan') { store(C.id, C.view); if (NOW.pending) { NOW.pending = false; pull(); } return; }
    if (d.kind === 'marquee') {
      const mq = document.querySelector('[data-cv-marquee]'); if (mq) mq.hidden = true;
      if (stage) {
        const p2 = toBoard(stage, e.clientX, e.clientY);
        const x1 = Math.min(d.at.x, p2.x), y1 = Math.min(d.at.y, p2.y), x2 = Math.max(d.at.x, p2.x), y2 = Math.max(d.at.y, p2.y);
        const hits = C.doc.nodes.filter((n) => n.x + n.width >= x1 && n.x <= x2 && n.y + n.height >= y1 && n.y <= y2).map((n) => n.id);
        C.sel = new Set(hits);
        draw();
      }
      return;
    }
    if (d.kind === 'move' && d.overTimeline && d.leadFile) {
      // Snap card back to original spot and append clip into timeline!
      for (const [n, x0, y0] of d.items) { n.x = x0; n.y = y0; }
      C.undo.pop();
      if (!C.doc.edges.some((x) => x.fromNode === d.leadId && x.toNode === d.overTimeline.id)) {
        C.doc.edges.push({ id: uid(), fromNode: d.leadId, toNode: d.overTimeline.id, toEnd: 'arrow' });
      }
      window.XENO_CANVAS_TIMELINE?.appendFile(d.overTimeline, d.leadFile, studioCtx(), { nodeId: d.leadId, name: d.leadFile.label });
      C.sel = new Set([d.overTimeline.id]);
      draw();
      return;
    }
    if (d.kind === 'move' || d.kind === 'size') {
      if (d.pushed) change();
      else { drawActionBar(); drawDock(); }
      return;
    }
    if (d.kind === 'wire') {
      const g = document.querySelector('[data-cv-ghost]'); if (g) g.setAttribute('d', '');
      const over = document.elementsFromPoint(e.clientX, e.clientY).find((el) => el.dataset && el.dataset.cvNode && el.dataset.cvNode !== d.from);
      if (!over) { openAdd(e.clientX, e.clientY, { from: d.from }); return; }
      const to = over.dataset.cvNode;
      if (C.doc.edges.some((x) => (x.fromNode === d.from && x.toNode === to) || (x.fromNode === to && x.toNode === d.from))) return toast('Already connected');
      const ed = { id: uid(), fromNode: d.from, toNode: to, toEnd: 'arrow' };
      before(); C.doc.edges.push(ed);
      const toNode = nodeById(to), fromNode = nodeById(d.from);
      if (toNode?.type === 'timeline') {
        const f = primaryFileOf(fromNode);
        if (f) window.XENO_CANVAS_TIMELINE?.appendFile(toNode, f, studioCtx(), { nodeId: d.from, name: f.label });
        C.sel = new Set([to]);
      } else if (toNode?.type === 'media') {
        C.sel = new Set([to]);
      } else {
        C.sel = new Set(['e:' + ed.id]);
      }
      change('Connected');
    }
  });

  // Desktop file drag & drop onto Canvas stage
  let dragDepth = 0;
  addEventListener('dragenter', (e) => {
    const stage = e.target.closest?.('[data-cv-stage]'); if (!stage || !C.can?.edit || !e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault(); dragDepth += 1; stage.dataset.cvFiledrag = '';
  });
  addEventListener('dragover', (e) => {
    const stage = e.target.closest?.('[data-cv-stage]'); if (!stage || !C.can?.edit || !e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
  });
  addEventListener('dragleave', (e) => {
    const stage = e.target.closest?.('[data-cv-stage]'); if (!stage) return;
    dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) delete stage.dataset.cvFiledrag;
  });
  addEventListener('drop', (e) => {
    const stage = e.target.closest?.('[data-cv-stage]'); if (!stage || !C.can?.edit || !e.dataTransfer?.files?.length) return;
    e.preventDefault(); dragDepth = 0; delete stage.dataset.cvFiledrag;
    placeUploadedFiles(e.dataTransfer.files, toBoard(stage, e.clientX, e.clientY));
  });

  addEventListener('pointermove', (e) => {
    if (!NOW.conn || NOW.conn.status !== 'open') return;
    const now = Date.now(), stage = e.target.closest?.('[data-cv-stage]');
    if (stage && now - NOW.moved > 50) { NOW.moved = now; NOW.conn.setPresence(toBoard(stage, e.clientX, e.clientY)); }
    if (drag && drag.pushed && now - NOW.pushed > 80) { NOW.pushed = now; pushLive(); }
  });
  setInterval(() => { if (NOW.id && !document.querySelector('[data-cv-stage]')) stopLive(); }, 5000);
  addEventListener('wheel', (e) => {
    const stage = e.target.closest?.('[data-cv-stage]'); if (!stage || !C.doc || e.target.closest('textarea, .cv-drawer-body, .xtl-strip-wrap')) return;
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY);
    else { C.view.x -= e.deltaX; C.view.y -= e.deltaY; store(C.id, C.view); draw(); }
  }, { passive: false });

  // Input listeners for notes, prompts, settings popover, and asset drawer search
  addEventListener('input', (e) => {
    const pr = e.target.closest?.('[data-cv-prompt]');
    if (pr) {
      const x = nodeById(pr.dataset.cvPrompt);
      if (x) {
        x.media.prompt = pr.value;
        const cc = document.querySelector('[data-cv-charcount]');
        if (cc) cc.textContent = `${pr.value.length}/5000`;
        pushLive(); C.dirty = true; clearTimeout(C.timer); C.timer = setTimeout(save, SAVE_MS);
      }
      return;
    }
    const aq = e.target.closest?.('[data-cv-asset-q]');
    if (aq) { UI.assetQuery = aq.value; drawDrawer(); return; }
    const sq = e.target.closest?.('[data-cv-stock-q]');
    if (sq) { UI.stockQuery = sq.value; clearTimeout(sq.__t); sq.__t = setTimeout(() => loadStockAssets(UI.stockQuery), 260); return; }
    const wq = e.target.closest?.('[data-cv-ws-q]');
    if (wq) { UI.wsQuery = wq.value; drawDrawer(); return; }
    const agPr = e.target.closest?.('[data-cv-agent-prompt]');
    if (agPr) {
      const n = nodeById(agPr.dataset.cvAgentPrompt);
      if (n?.agent) { n.agent.prompt = agPr.value; pushLive(); C.dirty = true; clearTimeout(C.timer); C.timer = setTimeout(save, SAVE_MS); }
      return;
    }
    const agMod = e.target.closest?.('[data-cv-agent-model]');
    if (agMod) {
      const n = nodeById(agMod.dataset.cvAgentModel);
      if (n?.agent) { before(); n.agent.model = agMod.value; change(); }
      return;
    }
    const setEl = e.target.closest?.('[data-cv-set]');
    if (setEl) {
      const n = nodeById([...C.sel][0]), m = n?.media; if (!m) return;
      const k = setEl.dataset.cvSet;
      before();
      if (k === 'model') {
        m.model = setEl.value;
        const nd = modelOf(m);
        if (nd?.settings?.ratio && !nd.settings.ratio.values.includes(m.ratio)) m.ratio = nd.settings.ratio.default;
        m.quality = nd?.settings?.quality?.default || nd?.settings?.resolution?.default || '';
        n.height = Math.round(n.width / ratioOf(m));
      } else if (k === 'quality') {
        m.quality = setEl.value; m.resolution = setEl.value;
      } else if (k === 'duration') {
        m.duration = Number(setEl.value) || 5;
      }
      change();
      return;
    }
    const t = e.target.closest?.('[data-cv-text]');
    if (t) { const n = nodeById(t.dataset.cvText); if (n) { if (!t.__snap) { t.__snap = 1; before(); } n.text = t.value; C.dirty = true; clearTimeout(C.timer); C.timer = setTimeout(save, SAVE_MS); } }
  });

  addEventListener('focusout', (e) => {
    const t = e.target.closest?.('[data-cv-text]'); if (!t) return;
    if (e.relatedTarget?.closest?.('.xn-actbar')) return;
    setTimeout(() => { if (C.editing === t.dataset.cvText && !document.activeElement?.closest?.('[data-cv-text], .xn-actbar')) { C.editing = null; draw(); } }, 0);
  });

  addEventListener('keydown', (e) => {
    if (document.querySelector('.xd3-modal, .xct-modal, .xn-menu')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && document.querySelector('[data-cv-stage]') && C.doc) {
      e.preventDefault(); e.stopImmediatePropagation();
      window.XENO_CANVAS_TOOLS?.openQuickJump(studioCtx());
      return;
    }
    if (e.code === 'Space' && document.querySelector('[data-cv-stage]') && !e.target.closest?.('input, textarea')) { space = true; }
    if (!document.querySelector('[data-cv-stage]') || !C.doc || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (!e.target.closest?.('[data-cv]') && e.target !== document.body) return;
    const edit = C.can?.edit;
    if ((e.key === 'Delete' || e.key === 'Backspace') && edit && C.sel.size) { e.preventDefault(); removeSel(); }
    else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'a') { e.preventDefault(); e.stopImmediatePropagation(); ACT['select-all'](); }
    else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'd' && edit && C.sel.size === 1) { e.preventDefault(); e.stopImmediatePropagation(); dupNode([...C.sel][0]); }
    else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && edit) { e.preventDefault(); e.stopImmediatePropagation(); undo(); }
    else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z')) && edit) { e.preventDefault(); e.stopImmediatePropagation(); redo(); }
    else if (e.key === 'Escape') { C.sel.clear(); C.editing = null; UI.dockPop = false; UI.railPop = false; UI.stylePop = null; draw(); }
    else if (edit && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'v') { e.preventDefault(); if (hover) C.at = toBoard(document.querySelector('[data-cv-stage]'), hover.x, hover.y); addMedia('video'); }
    else if (edit && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && ADDKEY[e.key.toLowerCase()]) { e.preventDefault(); if (hover) C.at = toBoard(document.querySelector('[data-cv-stage]'), hover.x, hover.y); ADDKEY[e.key.toLowerCase()](); }
    else if (e.key === '0' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); fit(); store(C.id, C.view); draw(); }
    else if ((e.key === '=' || e.key === '+') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); zoomAt(1.2); }
    else if (e.key === '-' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); zoomAt(1 / 1.2); }
  }, true);
  addEventListener('keyup', (e) => { if (e.code === 'Space') space = false; });
  addEventListener('keydown', (e) => { const fr = e.key === 'Escape' && e.target.closest?.('.xn-docframe'); if (fr) { e.preventDefault(); docDone(fr.dataset.cvFrame); document.querySelector('[data-cv-stage]')?.focus({ preventScroll: true }); } }, true);

  const ACT = {
    'add-task': addTask, 'chat-here': (id) => chatHere(id), 'chat-done': (id) => chatDone(id),
    'new-task': newTaskHere, 'new-doc': newDocHere, 'new-chat': newChatHere,
    add: (_, el) => { if (Date.now() < addMenuToggleSkip) { addMenuToggleSkip = 0; return; } const r = el.getBoundingClientRect(); openAdd(r.right + 8, r.top); },
    'rail-upload': () => { UI.railPop = !UI.railPop; drawFoot(); },
    'upload-device': () => { UI.railPop = false; drawFoot(); triggerDeviceUpload(); },
    'add-frame': () => addFrame(),
    'add-timeline': () => addTimeline(),
    'add-director3d': () => addDirector3d(),
    'add-agent': () => addAgent(),
    'quick-jump': () => window.XENO_CANVAS_TOOLS?.openQuickJump(studioCtx()),
    'toggle-minimap': () => { UI.minimap = !UI.minimap; const mm = document.querySelector('[data-cv-minimap]'); if (mm) mm.hidden = !UI.minimap; draw(); },
    'media-tool': (arg) => {
      const [id, op] = String(arg || '').split('|');
      const n = nodeById(id);
      if (n) window.XENO_CANVAS_TOOLS?.runMediaOp(n, op, {}, studioCtx());
    },
    'media-fx': (id) => { const n = nodeById(id); if (n) window.XENO_CANVAS_TOOLS?.openFilterStudio(n, studioCtx()); },
    'draft-post': (id) => { const n = nodeById(id); window.XENO_CANVAS_TOOLS?.openPublishModal(n || null, studioCtx()); },
    'agent-run': (id) => { const n = nodeById(id); if (n && n.type === 'agent') window.XENO_CANVAS_TOOLS?.runAgentNode(n, studioCtx()); },
    'agent-copy': (id) => { const n = nodeById(id); if (n?.agent?.output) { navigator.clipboard?.writeText(n.agent.output).catch(() => {}); toast('Copied agent output'); } },
    'agent-to-media': (arg) => {
      const [id, kind] = String(arg || '').split('|');
      const n = nodeById(id); if (!n || !n.agent?.output) return;
      C.at = { x: n.x + n.width + 72, y: n.y };
      const m = addMedia(kind === 'video' ? 'video' : 'image', n.id);
      if (m) { m.media.prompt = n.agent.output.slice(0, 4800); change('Prompt wired to generator'); }
    },
    'agent-to-task': async (id) => {
      const n = nodeById(id); if (!n || !n.agent?.output) return;
      const lines = n.agent.output.split('\n').map((s) => s.replace(/^[#*\s-]+/, '').trim()).filter(Boolean);
      const title = (lines[0] || n.agent.label || 'Canvas Task').slice(0, 120);
      const r = await api('POST', '/api/tasks', { title, description: n.agent.output.slice(0, 8000), ...(C.project ? { projectId: C.project.id } : {}) }).catch(() => null);
      if (!r || !r.ok || !r.d?.task?.key) return toast(said(r, 'Could not create task'));
      const tk = r.d.task; C.records[tk.key] = tk;
      const tn = { id: uid(), type: 'xeno-ref', ref: { kind: 'task', id: tk.key }, x: snap(n.x + n.width + 72), y: snap(n.y), width: 260, height: 130 };
      before(); C.doc.nodes.push(tn); C.doc.edges.push({ id: uid(), fromNode: n.id, toNode: tn.id, toEnd: 'arrow' });
      C.sel = new Set([tn.id]); change(`Created ${tk.key}`);
    },
    'frame-to-agent': (id) => { const f = nodeById(id); if (f) addAgent(f.id, { at: { x: f.x + f.width + 80, y: f.y }, label: `${f.label || 'Frame'} Agent` }); },
    'align-left': () => {
      const ns = [...C.sel].map(nodeById).filter(Boolean); if (ns.length < 2) return;
      const minX = Math.min(...ns.map((n) => n.x));
      before(); ns.forEach((n) => { n.x = minX; }); change('Aligned left');
    },
    'align-top': () => {
      const ns = [...C.sel].map(nodeById).filter(Boolean); if (ns.length < 2) return;
      const minY = Math.min(...ns.map((n) => n.y));
      before(); ns.forEach((n) => { n.y = minY; }); change('Aligned top');
    },
    distribute: () => {
      const ns = [...C.sel].map(nodeById).filter(Boolean).sort((a, b) => a.x - b.x); if (ns.length < 2) return;
      before();
      let x = ns[0].x;
      for (const n of ns) { n.x = snap(x); x += n.width + 48; }
      change('Distributed');
    },
    'drawer-assets': () => { UI.railPop = false; UI.drawer = UI.drawer === 'assets' ? null : 'assets'; draw(); },
    'drawer-templates': () => { UI.railPop = false; UI.drawer = UI.drawer === 'templates' ? null : 'templates'; draw(); },
    'close-drawer': () => { UI.drawer = null; draw(); },
    'dock-pop': () => { UI.stylePop = null; UI.dockPop = !UI.dockPop; drawDock(); drawActionBar(); },
    'node-style': (id) => {
      const target = id || [...C.sel][0];
      if (!target) return;
      C.editing = null;
      UI.dockPop = false;
      UI.stylePop = UI.stylePop === target ? null : target;
      draw();
    },
    'edit-node': (id) => { const n = nodeById(id || [...C.sel][0]); if (n?.type === 'text') { UI.stylePop = null; writeOn(n); } },
    'select-all': () => {
      if (!C.doc?.nodes?.length) return;
      C.sel = new Set(C.doc.nodes.map((n) => n.id));
      C.editing = null; UI.stylePop = null;
      draw();
    },
    'bring-front': (id) => reorderNode(id || [...C.sel][0], 'front'),
    'send-back': (id) => reorderNode(id || [...C.sel][0], 'back'),
    'dock-tall': () => { UI.dockTall = !UI.dockTall; drawDock(); },
    'dock-banner-off': () => { UI.dockBannerOff = true; drawDock(); },
    'pick-ref': pickReferenceForSelected,
    'mention-ref': (label) => {
      const pr = document.querySelector('[data-cv-prompt]'); if (!pr) return;
      const n = nodeById(pr.dataset.cvPrompt); if (!n) return;
      const token = `@${label} `;
      const pos = pr.selectionStart ?? pr.value.length;
      pr.value = pr.value.slice(0, pos) + token + pr.value.slice(pos);
      n.media.prompt = pr.value;
      pr.focus();
      pr.setSelectionRange(pos + token.length, pos + token.length);
      change();
    },
    'preview-node': (id) => { const f = primaryFileOf(nodeById(id)); if (f?.version) openLightbox({ url: `/api/library/assets/${f.version}/content`, type: f.type, title: f.label }); },
    'send-timeline': (id) => sendNodeToTimeline(id),
    'dup-node': (id) => dupNode(id),
    'frame-to-video': (id) => { const f = nodeById(id); if (f) { C.at = { x: f.x + f.width + 80, y: f.y }; addMedia('video', f.id); } },
    who: (id, el) => whoPick(id, el), step: (a) => stepTo(a), 'media-go': () => mediaGo(),
    ver: (i) => { const m = nodeById([...C.sel][0])?.media; if (m) { before(); m.cur = Number(i); change(); } },
    'to-video': () => { const n = nodeById([...C.sel][0]); if (n) { C.at = { x: n.x + n.width + 80, y: n.y }; addMedia('video', n.id); } },
    assign: () => { const n = nodeById([...C.sel][0]); if (n && n.ref) assignHere(n.ref.id); },
    'add-file': () => addRef('file'), 'add-chat': () => addRef('chat'), 'add-tenet': addTenet,
    'add-note': () => addNote(), 'add-link': addLink, 'add-group': () => addGroup(false), 'group-sel': () => addGroup(true),
    delete: removeSel, rename: () => rename(), undo, redo, 'auto-layout': autoLayout, 'smart-export': smartExport,
    'zoom-in': () => zoomAt(1.2), 'zoom-out': () => zoomAt(1 / 1.2), fit: () => { fit(); store(C.id, C.view); draw(); },
    menu: (_, el) => canvasMenu(el), reload: () => { const id = C.id; C.id = null; open(id); }, reopen: () => { const id = C.id; C.id = null; open(id); paint(); },
    deps: () => layoutDeps(), back: () => leave(C.project), new: newCanvas, 'retry-list': () => { L.list = null; paint(); }, 'edge-kind': (k) => edgeKind(k),
  };

  addEventListener('click', (e) => {
    const stSet = e.target.closest?.('[data-cv-style-set]');
    if (stSet) {
      e.preventDefault(); e.stopPropagation();
      const [k, v] = stSet.dataset.cvStyleSet.split(':');
      const n = nodeById(UI.stylePop || [...C.sel][0]);
      if (n) {
        before();
        if (k === 'color') {
          if (v) n.color = v; else delete n.color;
        } else {
          n.style = { ...(n.style || {}), [k]: v };
        }
        change();
      }
      return;
    }
    const stReset = e.target.closest?.('[data-cv-style-reset]');
    if (stReset) {
      e.preventDefault(); e.stopPropagation();
      const n = nodeById(UI.stylePop || [...C.sel][0]);
      if (n) {
        before();
        delete n.color;
        delete n.style;
        change('Appearance reset');
      }
      return;
    }
    const modeBtn = e.target.closest?.('[data-cv-mode]');
    if (modeBtn) { UI.mode = modeBtn.dataset.cvMode; draw(); return; }
    const setBtn = e.target.closest?.('[data-cv-set-btn]');
    if (setBtn) {
      const [k, v] = setBtn.dataset.cvSetBtn.split(':');
      const n = nodeById([...C.sel][0]), m = n?.media;
      if (m) {
        before();
        if (k === 'variants') m.variants = Number(v);
        else if (k === 'ratio') { m.ratio = v; n.height = Math.round(n.width / ratioOf(m)); }
        else m[k] = v;
        change();
      }
      return;
    }
    const scopeBtn = e.target.closest?.('[data-cv-drawer-scope]');
    if (scopeBtn) { UI.drawerScope = scopeBtn.dataset.cvDrawerScope; drawDrawer(); return; }
    const agMode = e.target.closest?.('[data-cv-agent-mode]');
    if (agMode) { const n = nodeById([...C.sel][0]); if (n?.agent) { before(); n.agent.mode = agMode.dataset.cvAgentMode; change(); } return; }
    const stockBtn = e.target.closest?.('[data-cv-stock-add]');
    if (stockBtn) {
      const sid = stockBtn.dataset.cvStockAdd;
      status('Saving from XENO Stock…');
      api('POST', '/api/stock/saved', { id: sid }).then(async (r) => {
        if (!r || !r.ok || !r.d?.fileId) return toast(said(r, 'Could not save stock item'));
        const fid = bareUuid(r.d.fileId), ver = bareUuid(r.d.versionId || r.d.fileId);
        await waitAssetReady(ver, 15000);
        const item = (UI.stockItems || []).find((x) => x.id === sid);
        const isVid = item?.kind === 'video';
        rememberFile(fid, { id: fid, version: ver, name: item?.title || 'Stock', type: isVid ? 'video/webm' : 'image/jpeg', url: `/workspace/library?sel=${ver}` });
        const c = centre(), w = isVid ? 380 : 320, h = isVid ? 214 : 220, y = snap(c.y - h / 2);
        const node = { id: uid(), type: 'media', x: freeX(c.x - w / 2, y, w, h), y, width: w, height: h, media: { kind: isVid ? 'video' : 'image', label: item?.title || 'Stock Media', prompt: '', model: '', ratio: isVid ? '16:9' : '4:3', quality: '', versions: [ver], cur: 0, generation: null } };
        before(); C.doc.nodes.push(node); C.sel = new Set([node.id]); change(`Added ${item?.title || 'Stock'}`);
      }).catch(() => toast('Stock import failed'));
      return;
    }
    const brandDrop = e.target.closest?.('[data-cv-brand-drop]');
    if (brandDrop) {
      const k = (UI.brandKits || []).find((x) => String(x.id) === brandDrop.dataset.cvBrandDrop);
      if (k) {
        const cols = (k.items || []).filter((x) => x.kind === 'color' && x.value?.value).map((x) => `- ${x.path}: ${x.value.value}`).join('\n');
        const txt = `## Brand Kit: ${k.name}\n${k.voice ? `${k.voice}\n\n` : ''}${cols ? `### Palette\n${cols}` : ''}`.trim();
        const c = centre(), w = 320, h = 210, y = snap(c.y - h / 2);
        const node = { id: uid(), type: 'text', text: txt, x: freeX(c.x - w / 2, y, w, h), y, width: w, height: h };
        before(); C.doc.nodes.push(node); C.sel = new Set([node.id]); change(`Dropped ${k.name}`);
      }
      return;
    }
    const copyHex = e.target.closest?.('[data-cv-copy-hex]');
    if (copyHex) { navigator.clipboard?.writeText(copyHex.dataset.cvCopyHex).catch(() => {}); toast(`Copied ${copyHex.dataset.cvCopyHex}`); return; }
    const wsAdd = e.target.closest?.('[data-cv-ws-add]');
    if (wsAdd) {
      const [kind, id] = wsAdd.dataset.cvWsAdd.split(':');
      const key = kind === 'task' ? id.toUpperCase() : id.toLowerCase();
      if (C.doc.nodes.some((n) => n.type === 'xeno-ref' && n.ref.kind === kind && n.ref.id === key)) return toast('Already on this canvas');
      const hit = (UI.wsItems || []).find((x) => x.kind === kind && String(x.id) === id);
      if (kind === 'task' && hit?.rec) C.records[key] = hit.rec;
      else if (hit?.rec) { C.refs[kind] = C.refs[kind] || {}; C.refs[kind][key] = hit.rec; }
      const c = centre(), w = 270, h = kind === 'chat' ? 280 : 124, y = snap(c.y - h / 2);
      const node = { id: uid(), type: 'xeno-ref', ref: { kind, id: key }, x: freeX(c.x - w / 2, y, w, h), y, width: w, height: h };
      before(); C.doc.nodes.push(node); C.sel = new Set([node.id]); change(`Added ${hit?.title || key}`);
      return;
    }
    const atab = e.target.closest?.('[data-cv-asset-tab]');
    if (atab) { UI.assetTab = atab.dataset.cvAssetTab; drawDrawer(); return; }
    const ins = e.target.closest?.('[data-cv-insert-asset]');
    if (ins) {
      const k = ins.dataset.cvInsertAsset, f = fileOf(k);
      if (f) {
        const isImg = /^image\//.test(String(f.type || '')), isVid = /^video\//.test(String(f.type || ''));
        const w = isVid ? 380 : isImg ? 320 : 260, h = isVid ? 214 : isImg ? 220 : 110;
        const c = centre(), y = snap(c.y - h / 2), x = freeX(c.x - w / 2, y, w, h);
        before();
        if (isImg || isVid) {
          const node = { id: uid(), type: 'media', x, y, width: w, height: h, media: { kind: isVid ? 'video' : 'image', label: (f.name || 'Media').replace(/\.[^.]+$/, ''), prompt: '', model: '', ratio: isVid ? '16:9' : '4:3', quality: '', versions: [k], cur: 0, generation: null } };
          C.doc.nodes.push(node); C.sel = new Set([node.id]);
        } else {
          if (C.doc.nodes.some((n) => n.type === 'xeno-ref' && n.ref.kind === 'file' && n.ref.id === k)) return toast('That file is already on the canvas');
          const node = { id: uid(), type: 'xeno-ref', ref: { kind: 'file', id: k }, x, y, width: w, height: h };
          C.doc.nodes.push(node); C.sel = new Set([node.id]);
        }
        change(`Added ${f.name}`);
      }
      return;
    }
    const tpl = e.target.closest?.('[data-cv-tpl]');
    if (tpl) { applyTemplate(tpl.dataset.cvTpl); return; }
    const o = e.target.closest?.('[data-cv-open]'); if (o) { e.preventDefault(); return X().go('global', { global: 'tasks', item: o.dataset.cvOpen }); }
    const oc = e.target.closest?.('[data-cv-open-canvas]'); if (oc) return goCanvas(oc.dataset.cvOpenCanvas);
    const a = e.target.closest?.('[data-cv-act]'); if (!a || a.disabled) return;
    const f = ACT[a.dataset.cvAct]; if (f) { e.preventDefault(); f(a.dataset.arg, a); }
  });

  // Bind companion Timeline & 3D Director modules
  const ctx = studioCtx();
  window.XENO_CANVAS_TIMELINE?.bindEvents?.(ctx);
  window.XENO_CANVAS_DIRECTOR3D?.bindEvents?.(ctx);

  addEventListener('beforeunload', (e) => { if (C.dirty || C.saving) { save(); e.preventDefault(); } });
  setInterval(async () => {
    if (!C.id || !C.doc || !document.querySelector('[data-cv-stage]') || document.visibilityState !== 'visible' || C.dirty || C.saving || drag) return;
    const id = C.id; const r = await api('GET', '/api/canvases/' + encodeURIComponent(id)).catch(() => null);
    if (!r || !r.ok || C.id !== id || C.dirty || drag) return;
    if (r.d.canvas.revision !== C.rev) { take(r.d.canvas); C.sel = new Set([...C.sel].filter((s) => s.startsWith('e:') ? C.doc.edges.some((x) => 'e:' + x.id === s) : nodeById(s))); draw(); status('Updated'); }
    else { C.records = r.d.canvas.records.tasks || {}; C.refs = refsOf(r.d.canvas.records); await loadDeps(); if (C.id === id) draw(); }
  }, 15000);

  const nameOf = (id) => (C.id === id && C.name ? C.name : (L.list || []).find((c) => c.id === id)?.name || null);
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-xcv-open]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    if (b.dataset.busy) return; b.dataset.busy = '1';
    const r = await api('POST', '/api/canvases/open-as', { kind: b.dataset.xcvOpen, id: b.dataset.id }).catch(() => null);
    delete b.dataset.busy;
    if (!r || !r.ok) return toast(said(r, 'It could not be opened as a canvas.'));
    L.list = null; goCanvas(r.d.canvas.id);
  }, true);

  window.XENO_CANVAS = {
    served: true,
    act: (k, a) => { ACT[k]?.(a); },
    nameOf, route, open, projectTab, save,
    state: () => ({ id: C.id, state: C.state, nodes: C.doc ? C.doc.nodes.length : 0, edges: C.doc ? C.doc.edges.length : 0, rev: C.rev, dirty: C.dirty, conflict: C.conflict, view: { ...C.view } }),
  };
})();
