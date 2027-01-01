/* platform-tasks.js — XENO Tasks (codename Telos) in the workspace. Product spec: XENO-CORPORATION/xeno-tasks.
 *
 * One page, in every area and on Overview (#/<area>/g/tasks, #/overview/g/tasks):
 *   Board          the tasks of this area (Overview: all): search, filters, sort, board or list, saved views;
 *                  drag a card to move it; select several (x, Ctrl/Shift-click) to change them at once
 *   My tasks · Needs triage · In review     the lists people use every day
 *   T-123          one task: actions, a markdown description with checklists and inline images, sub-tasks, links,
 *                  images, activity (with what changed, from what, to what) and comments; its properties on the right,
 *                  one row each, changed in place. Watch it to hear about it.
 * and a project's Tasks tab (XENO_TASKS.projectTab), and the New task window (newTask).
 *
 * Refreshing is LOCAL: every page draws one region (`[data-tk-root]`), and an action, a poll or another person's
 * change re-draws only that region, never the workspace around it. Drafts survive it.
 * Right-click, the ⋯ button and Shift+F10 give a task's menu through XCM. Every change can be undone (XENO_HIST).
 * The platform decides who may do what; the page offers only what each task's `can` allows.
 */
(() => {
  const P = window.XENO_PLATFORM;
  if (!P || !P.served) { window.XENO_TASKS = { served: false }; return; }
  const X = () => window.XW, D = () => window.XD, H = () => window.XENO_PAGES.h, api = P.api;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = (k) => X().ic(k), toast = (m) => X()?.toast?.(m);
  const said = (r, fallback) => (r && r.d && typeof r.d.error === 'string' && r.d.error) || fallback;
  const COLS = [['raised', 'Triage'], ['todo', 'To do'], ['in_progress', 'In progress'], ['blocked', 'Blocked'], ['in_review', 'In review'], ['done', 'Done']];
  const LABEL = { raised: 'Triage', todo: 'To do', in_progress: 'In progress', blocked: 'Blocked', in_review: 'In review', done: 'Done', wont_do: 'Won’t do' };
  const MOVE = { todo: 'Accept', in_progress: 'Start', blocked: 'Blocked', in_review: 'Send to review', done: 'Done', wont_do: 'Won’t do', raised: 'Reopen' };
  const KIND = { task: ['check', 'Task'], bug: ['bolt', 'Bug'], feature: ['spark', 'Feature'], question: ['help', 'Question'] };
  const PRI = { urgent: 'Urgent', high: 'High', medium: 'Medium', low: 'Low', none: 'No priority' };
  const PRI_ORDER = ['urgent', 'high', 'medium', 'low', 'none'];
  const LINKS = [['blocks', 'Blocks'], ['blocked_by', 'Blocked by'], ['relates', 'Relates to'], ['duplicates', 'Duplicates'], ['duplicated_by', 'Duplicated by']];
  const CLOSED = ['done', 'wont_do'];
  const POLL_MS = 12000, INBOX_MS = 45000, MAX_IMG = 8 * 1024 * 1024;
  const COL_PAGE = 15, LIST_PAGE = 45;
  const F0 = () => ({ q: '', assignee: [], priority: [], label: [], project: [], kind: [], due: '', sort: 'priority', layout: 'board' });
  const store = { get: (k, d) => { try { const v = localStorage.getItem('xw-tasks:' + k); return v ? JSON.parse(v) : d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('xw-tasks:' + k, JSON.stringify(v)); } catch {} } };
  const T = { list: null, area: undefined, loading: null, task: new Map(), status: 'loading', byProject: new Map(), people: new Map(), f: { ...F0(), ...store.get('filters', {}) }, sel: new Set(), editing: null, editComment: null, views: null, viewId: null, colCap: new Map(), listCap: LIST_PAGE };
  const me = () => (P.user ? String(P.user.id) : '');
  const myName = () => (P.user && (P.user.display_name || P.user.username)) || 'Me';
  const initials = (n) => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
  const face = (p, sm) => (p ? `<span class="tk-face${sm ? ' tk-face--sm' : ''}${p.kind === 'agent' ? ' tk-face--agent' : ''}" title="${esc(p.name)}${p.kind === 'agent' ? ' (agent)' : ''}">${p.kind === 'agent' ? ic('bot') : esc(initials(p.name))}</span>` : `<span class="tk-face tk-face--none${sm ? ' tk-face--sm' : ''}" title="Unassigned">${ic('user')}</span>`);
  const when = (iso) => { const a = H().ago(iso); return a === 'just now' ? a : a + ' ago'; };
  const day = (iso) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const imgUrl = (key, id) => `/api/tasks/${encodeURIComponent(key)}/attachments/${encodeURIComponent(id)}`;
  const allLists = () => [T.list, ...T.byProject.values()].filter(Array.isArray);
  const findTask = (key) => T.task.get(key) || allLists().flat().find((x) => x.key === key) || null;
  const pkey = (t) => (t && t.project ? t.project.id : 'personal');
  const late = (t) => t.dueAt && !CLOSED.includes(t.status) && Date.parse(t.dueAt) < Date.now();
  const hist = (label, undo) => { try { window.XENO_HIST?.record(label, undo); } catch { toast(label); } };

  // ───────────────────────── data
  function load() {
    const here = P.area();
    if (T.loading && T.loadingFor === here) return T.loading;
    T.loadingFor = here;
    T.loading = (async () => {
      const r = await api('GET', '/api/tasks' + (here ? '?area=' + encodeURIComponent(here) : '')).catch(() => null);
      if (here !== P.area()) { T.loading = null; return load(); }
      T.area = here; T.loading = null;
      const good = !!(r && r.ok && Array.isArray(r.d.tasks));
      if (good) { T.list = r.d.tasks; T.status = 'ready'; } else if (!T.list) T.status = 'error';
      // the status bar says whether this load worked; a failed refresh over a list already shown says so, with when it last did
      H().fresh('tasks', { ok: good, reload: () => load() });
      patch();
    })();
    return T.loading;
  }
  async function loadTask(key) {
    const r = await api('GET', '/api/tasks/' + encodeURIComponent(key)).catch(() => null);
    const had = T.task.get(key);
    T.task.set(key, r && r.ok ? r.d.task : (had && !had.missing && r && r.status !== 404 ? had : { missing: true, error: !r || r.status !== 404 }));
    patch();
  }
  async function loadProject(id) {
    const r = await api('GET', '/api/tasks?projectId=' + encodeURIComponent(id)).catch(() => null);
    T.byProject.set(id, r && r.ok ? r.d.tasks : (Array.isArray(T.byProject.get(id)) ? T.byProject.get(id) : 'error'));
    patch();
  }
  // One request per project at a time, and a failed load is not cached as an empty list (that left
  // "Assign to" empty for the rest of the session); the next menu open retries.
  const peopleInflight = new Map();
  async function people(projectId) {
    const k = projectId || 'personal';
    if (T.people.has(k)) return T.people.get(k);
    if (!peopleInflight.has(k)) {
      peopleInflight.set(k, api('GET', '/api/tasks/assignees' + (projectId ? '?projectId=' + encodeURIComponent(projectId) : '')).catch(() => null)
        .then((r) => { peopleInflight.delete(k); if (r && r.ok) T.people.set(k, r.d.assignees); return r && r.ok ? r.d.assignees : []; }));
    }
    return peopleInflight.get(k);
  }
  async function loadViews() { const r = await api('GET', '/api/tasks/views').catch(() => null); T.views = r && r.ok ? r.d.views : []; patch(); }
  const sync = () => { if (T.area !== undefined && !T.loading && P.area() !== T.area) { T.list = null; T.status = 'loading'; T.sel.clear(); load(); } };
  async function markRead(ids) { if (!ids || !ids.length) return; await api('POST', '/api/notifications/read', { ids }).catch(() => null); try { window.XENO_AREA_LIVE?.loadNeeds?.(); } catch {} }

  // ───────────────────────── local refresh
  // Only the region redraws. Drafts (comment, description, search), the focused field and the scroll survive it.
  function swap(root, html) {
    if (root.__html === html) return;
    const main = document.getElementById('main'), top = main ? main.scrollTop : 0;
    const a = document.activeElement, keepId = a && root.contains(a) ? a.dataset.tkKeep : null;
    const drafts = [...root.querySelectorAll('[data-tk-keep]')].map((el) => [el.dataset.tkKeep, el.value, el.selectionStart, el.selectionEnd]);
    root.innerHTML = html; root.__html = html;
    for (const [k, v, s, e] of drafts) { const el = root.querySelector(`[data-tk-keep="${CSS.escape(k)}"]`); if (el && v != null && el.value !== v && (v || el.dataset.tkKeepEmpty !== undefined)) el.value = v; if (el && k === keepId) { el.focus(); try { el.setSelectionRange(s, e); } catch {} } }
    if (keepId && !root.contains(document.activeElement)) root.querySelector(`[data-tk-keep="${CSS.escape(keepId)}"]`)?.focus();
    if (main) main.scrollTop = top;
  }
  function patch() {
    let done = false;
    for (const root of document.querySelectorAll('#main [data-tk-root]')) { swap(root, region(root.dataset.tkRoot)); done = true; }
    for (const root of document.querySelectorAll('#main [data-tk-proot]')) { swap(root, projectRegion(root.dataset.tkProot)); done = true; }
    const open = document.querySelector('#main [data-tk-root^="task:"]');
    if (open) { const t = T.task.get(open.dataset.tkRoot.slice(5)); const b = document.querySelector('.crumbs b'); if (t && !t.missing && b && b.textContent !== `${t.key} · ${t.title}`) b.textContent = `${t.key} · ${t.title}`; }
    return done;
  }
  let polling = false;
  async function poll() {
    if (polling || document.visibilityState !== 'visible') return;
    const roots = [...document.querySelectorAll('#main [data-tk-root], #main [data-tk-proot]')];
    if (!roots.length) return;
    polling = true;
    try {
      for (const r of roots) {
        if (r.dataset.tkProot) { await loadProject(r.dataset.tkProot); continue; }
        const v = r.dataset.tkRoot || '';
        if (v.startsWith('task:')) { const k = v.slice(5), before = T.task.get(k)?.updatedAt; const res = await api('GET', '/api/tasks/' + encodeURIComponent(k)).catch(() => null); if (res && res.ok && res.d.task.updatedAt !== before) { T.task.set(k, res.d.task); patch(); } }
        else await load();
      }
    } finally { polling = false; }
  }
  setInterval(() => { poll().catch(() => {}); }, POLL_MS);
  setInterval(() => { if (document.visibilityState === 'visible') { try { window.XENO_AREA_LIVE?.loadNeeds?.(); } catch {} } }, INBOX_MS);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') poll().catch(() => {}); });
  let dirtyTaskTimer = null;
  window.addEventListener('xeno:workspace-dirty', (ev) => {
    if (document.visibilityState !== 'visible') return;
    const src = String(ev?.detail?.source || '');
    if (src && !/^(task_|inbox_|anima|sync|sse)/.test(src)) return;
    clearTimeout(dirtyTaskTimer);
    dirtyTaskTimer = setTimeout(() => { poll().catch(() => {}); }, 300);
  });

  // ───────────────────────── markdown (a safe subset: everything is escaped first; links are http(s) only)
  const CHECK = /^(\s*)[-*] \[( |x|X)\] (.*)$/;
  function inline(src, key) {
    const keep = []; const hold = (h) => `\u0000${keep.push(h) - 1}\u0000`;
    let x = String(src).replace(/`([^`\n]+)`/g, (_, c) => hold(`<code>${esc(c)}</code>`));
    x = x.replace(/!\[([^\]\n]*)\]\(attachment:([0-9a-f-]{36})\)/gi, (_, alt, id) => hold(key ? `<a class="tk-md-imgl" href="${imgUrl(key, id)}" target="_blank" rel="noopener"><img class="tk-md-img" src="${imgUrl(key, id)}" alt="${esc(alt)}" loading="lazy"></a>` : `<span class="tk-dim">[image]</span>`));
    x = x.replace(/!\[([^\]\n]*)\]\(pending:(\d+)\)/g, (_, alt, n) => hold(`<span class="tk-chip">${ic('image')}${esc(alt || 'image ' + n)}</span>`));
    x = x.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, txt, u) => hold(`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(txt)}</a>`));
    x = x.replace(/(^|[\s(])(https?:\/\/[^\s<)]+[^\s<).,;:!?])/g, (_, pre, u) => pre + hold(`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u)}</a>`));
    x = esc(x);
    x = x.replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*\w])\*([^*\s][^*\n]*?)\*(?!\w)/g, '$1<i>$2</i>').replace(/(^|[^\w])_([^_\n]+)_(?!\w)/g, '$1<i>$2</i>').replace(/~~([^~\n]+)~~/g, '<s>$1</s>');
    x = x.replace(/(^|[^\w-])(T-\d{1,9})\b/g, '$1<a class="tk-ref" data-tk="open" data-arg="$2">$2</a>');
    x = x.replace(/(^|[^\w@.&;-])@([A-Za-z0-9][A-Za-z0-9_.-]{0,48}[A-Za-z0-9_])/g, '$1<span class="tk-mention">@$2</span>');
    return x.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[+i]);
  }
  function md(src, key, { checks = false } = {}) {
    const lines = String(src || '').split('\n'); let out = '', list = null, code = null, para = [], ci = 0;
    const flushP = () => { if (para.length) { out += `<p>${para.map((l) => inline(l, key)).join('<br>')}</p>`; para = []; } };
    const flushL = () => { if (list) { out += `<${list.tag}${list.tag === 'ul' && list.check ? ' class="tk-md-checks"' : ''}>${list.items.join('')}</${list.tag}>`; list = null; } };
    for (const line of lines) {
      if (code) { if (/^```/.test(line)) { out += `<pre><code>${esc(code.join('\n'))}</code></pre>`; code = null; } else code.push(line); continue; }
      if (/^```/.test(line)) { flushP(); flushL(); code = []; continue; }
      let m;
      if ((m = CHECK.exec(line))) { flushP(); const on = m[2] !== ' ', i = ci++; if (!list || list.tag !== 'ul' || !list.check) { flushL(); list = { tag: 'ul', check: true, items: [] }; }
        list.items.push(`<li class="tk-md-check${on ? ' on' : ''}"><button class="tk-md-box" ${checks ? `data-tk="check" data-arg="${esc(key)}|${i}"` : 'disabled'} role="checkbox" aria-checked="${on}" aria-label="${on ? 'Done' : 'Not done'}">${on ? ic('check') : ''}</button><span>${inline(m[3], key)}</span></li>`); continue; }
      if ((m = /^\s*[-*] (.*)$/.exec(line))) { flushP(); if (!list || list.tag !== 'ul' || list.check) { flushL(); list = { tag: 'ul', items: [] }; } list.items.push(`<li>${inline(m[1], key)}</li>`); continue; }
      if ((m = /^\s*\d+[.)] (.*)$/.exec(line))) { flushP(); if (!list || list.tag !== 'ol') { flushL(); list = { tag: 'ol', items: [] }; } list.items.push(`<li>${inline(m[1], key)}</li>`); continue; }
      flushL();
      if ((m = /^(#{1,3}) (.*)$/.exec(line))) { flushP(); out += `<h${m[1].length + 3}>${inline(m[2], key)}</h${m[1].length + 3}>`; continue; }
      if ((m = /^> ?(.*)$/.exec(line))) { flushP(); out += `<blockquote>${inline(m[1], key)}</blockquote>`; continue; }
      if (/^(-{3,}|\*{3,})$/.test(line.trim())) { flushP(); out += '<hr>'; continue; }
      if (!line.trim()) { flushP(); continue; }
      para.push(line);
    }
    if (code) out += `<pre><code>${esc(code.join('\n'))}</code></pre>`;
    flushP(); flushL();
    return out;
  }
  const checkCount = (src) => { let n = 0, d = 0, inCode = false; for (const l of String(src || '').split('\n')) { if (/^```/.test(l)) inCode = !inCode; else if (!inCode) { const m = CHECK.exec(l); if (m) { n++; if (m[2] !== ' ') d++; } } } return { n, d }; };
  function toggleCheck(src, idx) {
    let i = 0, inCode = false;
    return String(src || '').split('\n').map((l) => { if (/^```/.test(l)) { inCode = !inCode; return l; } if (inCode) return l; const m = CHECK.exec(l); if (!m) return l; if (i++ !== idx) return l; return `${m[1]}- [${m[2] === ' ' ? 'x' : ' '}] ${m[3]}`; }).join('\n');
  }

  // the markdown editor, used for a task's description, a comment, and the New task window
  const FMT = [['bold', 'B', 'Bold (Ctrl+B)'], ['italic', 'I', 'Italic (Ctrl+I)'], ['code', '‹›', 'Code'], ['h', 'H', 'Heading'], ['ul', '•', 'List'], ['check', '☐', 'Checklist'], ['link', '↗', 'Link'], ['image', 'img', 'Add an image']];
  const editor = ({ keep, value = '', placeholder, rows = 6, project, foot = '' }) => `<div class="tk-editor"><div class="tk-ed-bar" role="toolbar" aria-label="Formatting">${FMT.map(([k, l, t]) => `<button type="button" class="tk-ed-b" data-tk-fmt="${k}" title="${t}" aria-label="${t}">${k === 'image' ? ic('image') : esc(l)}</button>`).join('')}</div><textarea rows="${rows}" data-tk-keep="${esc(keep)}" data-tk-mention="${esc(project || '')}" data-tk-ed placeholder="${esc(placeholder || '')}" spellcheck="true">${esc(value)}</textarea>${foot}</div>`;
  function insertAt(ta, before, after = '', fallback = '') {
    const s = ta.selectionStart, e = ta.selectionEnd, sel = ta.value.slice(s, e) || fallback;
    ta.setRangeText(before + sel + after, s, e, 'end');
    if (!ta.value.slice(s, e).length && fallback) { ta.selectionStart = s + before.length; ta.selectionEnd = s + before.length + sel.length; }
    ta.dispatchEvent(new Event('input', { bubbles: true })); ta.focus();
  }
  function linePrefix(ta, prefix) {
    const s = ta.selectionStart, start = ta.value.lastIndexOf('\n', s - 1) + 1, e = ta.selectionEnd;
    const block = ta.value.slice(start, e) || '';
    const lines = (block || '').split('\n').map((l) => (l.startsWith(prefix) ? l.slice(prefix.length) : prefix + l));
    ta.setRangeText(lines.join('\n'), start, e, 'end'); ta.dispatchEvent(new Event('input', { bubbles: true })); ta.focus();
  }
  function format(ta, k) {
    if (k === 'bold') insertAt(ta, '**', '**', 'bold');
    else if (k === 'italic') insertAt(ta, '_', '_', 'italic');
    else if (k === 'code') insertAt(ta, '`', '`', 'code');
    else if (k === 'h') linePrefix(ta, '## ');
    else if (k === 'ul') linePrefix(ta, '- ');
    else if (k === 'check') linePrefix(ta, '- [ ] ');
    else if (k === 'link') { const u = (prompt('Link address (https://…)') || '').trim(); if (/^https?:\/\//.test(u)) insertAt(ta, '[', `](${u})`, 'link'); }
    else if (k === 'image') ta.dispatchEvent(new CustomEvent('tk-image-pick', { bubbles: true }));
  }

  /** Pick task folders (Linear-style picker, multi): your folders and your teams', each "can view" or "can add". */
  async function pickFolders(anchor, current, done) {
    const r = await api('GET', '/api/tasks/folders/linkable').catch(() => null);
    const all = r && r.ok ? r.d.folders || [] : [];
    if (!all.length) return toast('You have no folders yet. Make one in Storage, then add it here.');
    const role = new Map(current.map((f) => [f.id, f.role || 'viewer']));
    return pick({ anchor, multi: true, placeholder: 'Folders in Storage…', footer: 'Whoever works the task can open these · Enter adds',
      items: all.map((f) => ({ id: f.id, label: f.name, sub: (f.team ? f.team + ' · ' : '') + f.path, lead: ic('folder'), checked: role.has(f.id) })),
      onPick: (_it, sel) => done((sel || []).map((x) => { const f = all.find((y) => y.id === x.id) || { id: x.id, name: x.label }; return { id: f.id, name: f.name, role: role.get(f.id) || 'viewer' }; })) });
  }

  // @mention suggestions under any editor textarea
  const pop = document.createElement('div'); pop.className = 'tk-mpop'; pop.setAttribute('role', 'listbox'); pop.hidden = true; document.body.appendChild(pop);
  let popFor = null, popItems = [], popIdx = 0;
  const closePop = () => { pop.hidden = true; popFor = null; };
  // #folder: your Storage folders (taskFolders.js). Picking one writes `#Name` and links it to the task, so whoever
  // works the task can open it. A heading's "## " never opens it: the # must follow a space and start a word.
  let foldersAt = 0, foldersList = [];
  const linkable = async () => { if (Date.now() - foldersAt > 30000) { const r = await api('GET', '/api/tasks/folders/linkable').catch(() => null); foldersList = r && r.ok ? r.d.folders || [] : []; foldersAt = Date.now(); } return foldersList; };
  async function mentionCheck(ta) {
    const upto = ta.value.slice(0, ta.selectionStart);
    const h = /(^|[\s(])#([^\s#][^\n#]{0,60})?$/.exec(upto);
    if (h && !/^#+ /.test(upto.slice(upto.lastIndexOf('\n') + 1))) {
      const q = String(h[2] || '').toLowerCase();
      const list = (await linkable()).filter((f) => !q || f.name.toLowerCase().startsWith(q) || f.name.toLowerCase().split(/\s+/).some((w) => w.startsWith(q))).slice(0, 7);
      if (!list.length) return closePop();
      popFor = ta; popIdx = 0; popItems = list.map((f) => ({ folder: f }));
      pop.innerHTML = list.map((f, i) => `<button type="button" class="tk-mpop-i${i === 0 ? ' on' : ''}" role="option" data-i="${i}"><span class="tk-face tk-face--sm" aria-hidden="true">${ic('folder')}</span><b>${esc(f.name)}</b><small>${esc(f.team ? f.team + ' · ' : '')}${esc(f.path)}</small></button>`).join('');
      const r = ta.getBoundingClientRect(); pop.style.left = `${Math.round(r.left + 8)}px`; pop.style.top = `${Math.round(Math.min(r.bottom + 4, innerHeight - 260))}px`; pop.style.width = `${Math.min(320, r.width - 16)}px`; pop.hidden = false;
      return;
    }
    const m = /(^|[\s(])@([A-Za-z0-9_.-]{0,40})$/.exec(upto);
    if (!m) return closePop();
    const list = await people(ta.dataset.tkMention || null);
    const q = m[2].toLowerCase();
    popItems = list.filter((p) => p.username && (p.username.toLowerCase().startsWith(q) || p.name.toLowerCase().split(/\s+/).some((w) => w.startsWith(q)))).slice(0, 7);
    if (!popItems.length) return closePop();
    popFor = ta; popIdx = 0;
    pop.innerHTML = popItems.map((p, i) => `<button type="button" class="tk-mpop-i${i === 0 ? ' on' : ''}" role="option" data-i="${i}">${face(p, true)}<b>${esc(p.name)}</b><small>@${esc(p.username)}${p.kind === 'agent' ? ' · agent' : ''}</small></button>`).join('');
    const r = ta.getBoundingClientRect(); pop.style.left = `${Math.round(r.left + 8)}px`; pop.style.top = `${Math.round(Math.min(r.bottom + 4, innerHeight - 260))}px`; pop.style.width = `${Math.min(300, r.width - 16)}px`; pop.hidden = false;
  }
  function mentionPick(i) {
    const ta = popFor, p = popItems[i]; if (!ta || !p) return closePop();
    if (p.folder) {
      const s = ta.selectionStart, at = ta.value.slice(0, s).lastIndexOf('#');
      ta.setRangeText(`#${p.folder.name} `, at, s, 'end'); closePop(); ta.focus(); ta.dispatchEvent(new Event('input', { bubbles: true }));
      // the folder rides with the editor: linked now on a saved task, or at Create on a new one
      ta.dispatchEvent(new CustomEvent('tk-folder-pick', { bubbles: true, detail: p.folder }));
      return;
    }
    const s = ta.selectionStart, upto = ta.value.slice(0, s), at = upto.lastIndexOf('@');
    ta.setRangeText(`@${p.username} `, at, s, 'end'); closePop(); ta.focus(); ta.dispatchEvent(new Event('input', { bubbles: true }));
  }
  pop.addEventListener('mousedown', (e) => { const b = e.target.closest('[data-i]'); if (b) { e.preventDefault(); mentionPick(+b.dataset.i); } });
  document.addEventListener('input', (e) => { if (e.target.matches?.('textarea[data-tk-ed], textarea[data-tk-mention]')) mentionCheck(e.target).catch(() => {}); }, true);
  // `#folder` in a SAVED task's description or comment links the folder at once (a new task links it at Create)
  document.addEventListener('tk-folder-pick', async (e) => {
    const keep = e.target.dataset?.tkKeep || ''; const m = /^(?:desc|comment):(T-\d+)$/.exec(keep);
    const key = m && m[1]; if (!key) return;
    const t = findTask(key); if (t && (t.folders || []).some((f) => f.id === e.detail.id)) return;
    const r = await api('POST', `/api/tasks/${encodeURIComponent(key)}/folders`, { folderId: e.detail.id, role: 'viewer' }).catch(() => null);
    if (!r || !r.ok) return toast(said(r, `“${e.detail.name}” couldn’t be added to ${key}`));
    toast(`${e.detail.name} added to ${key}: whoever works it can open the folder`); T.task.delete(key); loadTask(key);
  });
  document.addEventListener('keydown', (e) => {
    if (pop.hidden || e.target !== popFor) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); popIdx = (popIdx + (e.key === 'ArrowDown' ? 1 : popItems.length - 1)) % popItems.length; pop.querySelectorAll('.tk-mpop-i').forEach((b, i) => b.classList.toggle('on', i === popIdx)); }
    else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); mentionPick(popIdx); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closePop(); }
  }, true);
  document.addEventListener('focusout', (e) => { if (e.target === popFor) setTimeout(() => { if (document.activeElement !== popFor) closePop(); }, 120); }, true);


  // ───────────────────────── pickers (Linear-style: search, groups, faces, keyboard, number keys)
  // One popover for every property: pick({ anchor, items, multi, placeholder, onPick, onCreate, footer }).
  // items: { id, label, sub?, lead? (html), group?, checked?, disabled? (reason), kbd? }
  const PRI_SVG = (p) => {
    if (p === 'urgent') return '<svg class="tk-pri-i" viewBox="0 0 14 14" aria-hidden="true"><rect x="1" y="1" width="12" height="12" rx="3" fill="currentColor"/><rect x="6.2" y="3.4" width="1.6" height="4.8" rx=".8" fill="var(--canvas)"/><rect x="6.2" y="9.4" width="1.6" height="1.6" rx=".8" fill="var(--canvas)"/></svg>';
    if (p === 'none') return '<svg class="tk-pri-i" viewBox="0 0 14 14" aria-hidden="true"><rect x="1.5" y="6.3" width="2.4" height="1.4" rx=".5" fill="currentColor" opacity=".5"/><rect x="5.8" y="6.3" width="2.4" height="1.4" rx=".5" fill="currentColor" opacity=".5"/><rect x="10.1" y="6.3" width="2.4" height="1.4" rx=".5" fill="currentColor" opacity=".5"/></svg>';
    const n = { high: 3, medium: 2, low: 1 }[p] || 0;
    return `<svg class="tk-pri-i" viewBox="0 0 14 14" aria-hidden="true">${[[1.5, 8, 4.5], [5.8, 5, 7.5], [10.1, 2, 10.5]].map(([x, y, h], i) => `<rect x="${x}" y="${y}" width="2.4" height="${h}" rx=".6" fill="currentColor" opacity="${i < n ? 1 : 0.28}"/>`).join('')}</svg>`;
  };
  const priChip = (p) => (p === 'none' ? `${PRI_SVG('none')}<span class="tk-dim">No priority</span>` : `${PRI_SVG(p)}<span>${PRI[p]}</span>`);
  const pickEl = document.createElement('div'); pickEl.className = 'tk-pick'; pickEl.hidden = true; pickEl.setAttribute('role', 'dialog'); document.body.appendChild(pickEl);
  let PK = null;
  function closePick(focusBack = true) { if (!PK) return; const a = PK.anchor; pickEl.hidden = true; a?.removeAttribute('data-menu-open'); PK = null; if (focusBack && a && document.body.contains(a)) a.focus({ preventScroll: true }); }
  function drawPick() {
    const q = PK.q.trim().toLowerCase();
    const shown = PK.items.filter((it) => !q || `${it.label} ${it.sub || ''}`.toLowerCase().includes(q));
    PK.shown = shown; if (PK.idx >= shown.length) PK.idx = Math.max(0, shown.length - 1);
    let html = '', grp = null;
    shown.forEach((it, i) => {
      if (it.group && it.group !== grp) { grp = it.group; html += `<div class="tk-pick-g">${esc(grp)}</div>`; }
      html += `<button type="button" class="tk-pick-i${i === PK.idx ? ' on' : ''}${it.checked ? ' sel' : ''}" data-pi="${i}" role="option" aria-selected="${!!it.checked}"${it.disabled ? ` aria-disabled="true" title="${esc(it.disabled)}"` : ''}><span class="tk-pick-lead">${it.lead || ''}</span><span class="tk-pick-l"><b>${esc(it.label)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</span>${it.kbd ? `<kbd>${esc(it.kbd)}</kbd>` : ''}<span class="tk-pick-c">${it.checked ? ic('check') : ''}</span></button>`;
    });
    if (!shown.length) html = PK.onCreate && q ? '' : '<p class="tk-pick-none">No matches</p>';
    if (PK.onCreate && q && !PK.items.some((it) => it.label.toLowerCase() === q)) html += `<button type="button" class="tk-pick-i tk-pick-new${shown.length ? '' : ' on'}" data-pnew>${ic('plus')}<span class="tk-pick-l"><b>Create “${esc(PK.q.trim())}”</b></span></button>`;
    pickEl.querySelector('.tk-pick-list').innerHTML = html;
  }
  function pick(o) {
    closePick(false);
    PK = { ...o, q: '', idx: Math.max(0, (o.items || []).findIndex((x) => x.checked)) };
    pickEl.innerHTML = `${o.search === false ? '' : `<div class="tk-pick-s">${ic('search')}<input placeholder="${esc(o.placeholder || 'Search…')}" aria-label="${esc(o.placeholder || 'Search')}"></div>`}${o.top || ''}<div class="tk-pick-list" role="listbox"${o.multi ? ' aria-multiselectable="true"' : ''}></div>${o.footer ? `<div class="tk-pick-f">${o.footer}</div>` : ''}`;
    drawPick(); pickEl.hidden = false; o.anchor?.setAttribute('data-menu-open', '');
    const r = o.anchor.getBoundingClientRect(), w = o.width || 280; pickEl.style.width = w + 'px';
    const h = pickEl.offsetHeight, left = Math.min(Math.max(8, r.left), innerWidth - w - 8), top = r.bottom + 6 + h > innerHeight - 8 ? Math.max(8, r.top - h - 6) : r.bottom + 6;
    pickEl.style.left = left + 'px'; pickEl.style.top = top + 'px';
    (pickEl.querySelector('.tk-pick-s input') || pickEl.querySelector('.tk-pick-i'))?.focus();
    o.onOpen?.(pickEl);
  }
  function choose(i) {
    const it = PK && PK.shown[i]; if (!it || it.disabled) { if (it && it.disabled) toast(it.disabled); return; }
    if (PK.multi) { it.checked = !it.checked; PK.onPick(it, PK.items.filter((x) => x.checked)); drawPick(); return; }
    const fn = PK.onPick; closePick(); fn(it);
  }
  pickEl.addEventListener('input', (e) => { if (!PK || !e.target.matches('.tk-pick-s input')) return; PK.q = e.target.value; PK.idx = 0; drawPick(); });
  pickEl.addEventListener('mousedown', (e) => { if (e.target.closest('.tk-pick-i, [data-pnew], .tk-cal button')) e.preventDefault(); });
  pickEl.addEventListener('click', (e) => {
    if (!PK) return;
    if (e.target.closest('[data-pnew]')) { const v = PK.q.trim(), fn = PK.onCreate; if (PK.multi) { PK.items.push({ id: v.toLowerCase(), label: v.toLowerCase(), checked: true, lead: ic('hash') }); PK.q = ''; const s = pickEl.querySelector('.tk-pick-s input'); if (s) s.value = ''; fn(v, PK.items.filter((x) => x.checked)); drawPick(); } else { closePick(); fn(v); } return; }
    const b = e.target.closest('[data-pi]'); if (b) choose(+b.dataset.pi);
  });
  pickEl.addEventListener('keydown', (e) => {
    if (!PK) return;
    const n = PK.shown.length;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); PK.onClose?.(); closePick(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!n) return; PK.idx = (PK.idx + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; drawPick(); pickEl.querySelector('.tk-pick-i.on')?.scrollIntoView({ block: 'nearest' }); return; }
    if (e.key === 'Enter') { e.preventDefault(); if (!n && PK.onCreate && PK.q.trim()) pickEl.querySelector('[data-pnew]')?.click(); else choose(PK.idx); return; }
    if (/^[0-9]$/.test(e.key) && !PK.q) { const i = PK.shown.findIndex((x) => x.kbd === e.key); if (i >= 0) { e.preventDefault(); choose(i); } }
  });
  document.addEventListener('mousedown', (e) => { if (PK && !pickEl.contains(e.target) && !e.target.closest('[data-menu-open]')) { PK.onClose?.(); closePick(false); } }, true);
  addEventListener('resize', () => closePick(false));
  document.addEventListener('scroll', (e) => { if (PK && !pickEl.contains(e.target)) closePick(false); }, true);

  // the items each property offers
  const pickStatus = (t) => [...new Set([t.status, ...((t.can && t.can.moves) || [])])].map((s, i) => ({ id: s, label: LABEL[s], lead: `<span class="tk-dot tk-dot--${s}"></span>`, checked: s === t.status, kbd: String(i + 1), ...(s === t.status ? {} : {}) }));
  const pickPriority = (cur) => PRI_ORDER.map((p, i) => ({ id: p, label: PRI[p], lead: PRI_SVG(p), checked: p === cur, kbd: String(i === 4 ? 0 : i + 1) }));
  const pickKind = (cur) => Object.entries(KIND).map(([k, [i, l]], n) => ({ id: k, label: l, lead: ic(i), checked: k === cur, kbd: String(n + 1) }));
  function pickPeople(list, cur, { noneLabel, exclude } = {}) {
    const meP = list.find((p) => p.me);
    const items = [{ id: '', label: noneLabel || 'Nobody', lead: `<span class="tk-face tk-face--none tk-face--sm">${ic('user')}</span>`, checked: !cur, kbd: '0' }];
    if (meP && meP.id !== exclude) items.push({ id: meP.id, label: `${meP.name} (you)`, sub: meP.username ? '@' + meP.username : '', lead: face(meP, true), checked: cur === meP.id, group: 'People' });
    for (const p of list) if (!p.me && p.kind !== 'agent' && p.id !== exclude) items.push({ id: p.id, label: p.name, sub: p.username ? '@' + p.username : '', lead: face(p, true), checked: cur === p.id, group: 'People' });
    for (const p of list) if (p.kind === 'agent' && p.id !== exclude) items.push({ id: p.id, label: p.name, sub: p.needsShare ? 'Not on this project yet' : (p.username ? '@' + p.username : 'Agent'), lead: face(p, true), checked: cur === p.id, group: 'Agents', ...(p.needsShare ? { disabled: 'Share the project with this agent first' } : {}) });
    return items;
  }
  const knownLabels = () => [...new Set(allLists().flat().flatMap((x) => x.labels || []))].sort();
  const pickLabels = (cur) => [...new Set([...knownLabels(), ...cur])].map((l) => ({ id: l, label: l, lead: ic('hash'), checked: cur.includes(l) }));
  /** A month calendar plus quick choices, for due dates. onPick(iso | null). */
  function pickDue(anchor, cur, onPick) {
    const at17 = (d) => { const x = new Date(d); x.setHours(17, 0, 0, 0); return x.toISOString(); };
    const today = new Date(); today.setHours(0, 0, 0, 0);
    let view = cur ? new Date(cur) : new Date(today); view.setDate(1);
    const quick = [['Today', 0], ['Tomorrow', 1], ['In 3 days', 3], ['Next week', 7], ['In 2 weeks', 14]];
    const cal = () => {
      const y = view.getFullYear(), m = view.getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
      const sel = cur ? new Date(cur).toDateString() : null;
      let cells = ''; for (let i = 0; i < first; i++) cells += '<span></span>';
      for (let d = 1; d <= days; d++) { const dt = new Date(y, m, d), past = dt < today; cells += `<button type="button" data-day="${dt.toISOString()}" class="${dt.toDateString() === today.toDateString() ? 'today ' : ''}${dt.toDateString() === sel ? 'sel ' : ''}${past ? 'past' : ''}">${d}</button>`; }
      return `<div class="tk-cal"><div class="tk-cal-h"><button type="button" data-cal="-1" aria-label="Previous month">‹</button><b>${view.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</b><button type="button" data-cal="1" aria-label="Next month">›</button></div><div class="tk-cal-w">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x) => `<span>${x}</span>`).join('')}</div><div class="tk-cal-d">${cells}</div></div>`;
    };
    pick({ anchor, search: false, width: 268, items: [...quick.map(([l, d]) => { const x = new Date(today); x.setDate(x.getDate() + d); return { id: at17(x), label: l, sub: x.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }), lead: ic('calendar') }; }), ...(cur ? [{ id: '', label: 'No due date', lead: ic('x') }] : [])],
      top: '<div data-calwrap></div>', onPick: (it) => onPick(it.id || null),
      onOpen: (el) => { const w = el.querySelector('[data-calwrap]'); const paint = () => { w.innerHTML = cal(); }; paint();
        w.addEventListener('click', (e) => { const c = e.target.closest('[data-cal]'); if (c) { view.setMonth(view.getMonth() + +c.dataset.cal); paint(); return; } const d = e.target.closest('[data-day]'); if (d) { closePick(); onPick(at17(d.dataset.day)); } }); } });
  }

  // ───────────────────────── filters, sort, views
  const saveF = () => store.set('filters', T.f);
  const activeCount = () => ['assignee', 'priority', 'label', 'project', 'kind'].reduce((n, k) => n + T.f[k].length, 0) + (T.f.due ? 1 : 0) + (T.f.q ? 1 : 0);
  function applyF(list) {
    const f = T.f, q = f.q.trim().toLowerCase(), now = Date.now(), week = now + 7 * 864e5;
    let out = list.filter((t) => {
      if (q && !(`${t.key} ${t.title} ${(t.labels || []).join(' ')}`.toLowerCase().includes(q))) return false;
      if (f.assignee.length && !f.assignee.some((a) => (a === 'me' ? t.assignee && t.assignee.id === me() : a === 'none' ? !t.assignee : a === 'agents' ? t.assignee && t.assignee.kind === 'agent' : t.assignee && t.assignee.id === a))) return false;
      if (f.priority.length && !f.priority.includes(t.priority)) return false;
      if (f.kind.length && !f.kind.includes(t.kind)) return false;
      if (f.label.length && !f.label.some((l) => (t.labels || []).includes(l))) return false;
      if (f.project.length && !f.project.includes(pkey(t))) return false;
      if (f.due === 'overdue' && !late(t)) return false;
      if (f.due === 'week' && !(t.dueAt && Date.parse(t.dueAt) <= week && !CLOSED.includes(t.status))) return false;
      if (f.due === 'none' && t.dueAt) return false;
      return true;
    });
    const pr = (t) => PRI_ORDER.indexOf(t.priority);
    const by = { priority: (a, b) => pr(a) - pr(b) || Date.parse(b.updatedAt) - Date.parse(a.updatedAt), due: (a, b) => (a.dueAt ? Date.parse(a.dueAt) : Infinity) - (b.dueAt ? Date.parse(b.dueAt) : Infinity), updated: (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt), created: (a, b) => b.number - a.number, title: (a, b) => a.title.localeCompare(b.title) }[f.sort] || (() => 0);
    return out.sort(by);
  }
  function filterMenu(anchor) {
    const L = T.list || [], toggle = (k, v) => () => { const a = T.f[k]; const i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); T.viewId = null; saveF(); patch(); };
    const ppl = new Map(); for (const t of L) if (t.assignee) ppl.set(t.assignee.id, t.assignee);
    const labels = [...new Set(L.flatMap((t) => t.labels || []))].sort();
    const projs = new Map(); for (const t of L) projs.set(pkey(t), t.project ? t.project.name : 'Personal');
    const r = anchor.getBoundingClientRect();
    window.XCM?.show([[
      { label: 'Assignee', icon: 'people', sub: [['me', 'Me'], ['none', 'Unassigned'], ['agents', 'Any agent'], ...[...ppl.values()].filter((p) => p.id !== me()).map((p) => [p.id, p.name])].map(([v, l]) => ({ label: l, checked: T.f.assignee.includes(v), run: toggle('assignee', v) })) },
      { label: 'Priority', icon: 'up', sub: PRI_ORDER.map((p) => ({ label: PRI[p], checked: T.f.priority.includes(p), run: toggle('priority', p) })) },
      { label: 'Type', icon: 'check', sub: Object.entries(KIND).map(([k, [i, l]]) => ({ label: l, icon: i, checked: T.f.kind.includes(k), run: toggle('kind', k) })) },
      { label: 'Label', icon: 'hash', ...(labels.length ? { sub: labels.map((l) => ({ label: l, checked: T.f.label.includes(l), run: toggle('label', l) })) } : { disabled: 'No labels yet' }) },
      { label: 'Project', icon: 'folder', sub: [...projs].map(([v, l]) => ({ label: l, checked: T.f.project.includes(v), run: toggle('project', v) })) },
      { label: 'Due', icon: 'calendar', sub: [['overdue', 'Overdue'], ['week', 'Due within a week'], ['none', 'No due date']].map(([v, l]) => ({ label: l, checked: T.f.due === v, run: () => { T.f.due = T.f.due === v ? '' : v; T.viewId = null; saveF(); patch(); } })) },
    ], activeCount() ? [{ label: 'Clear all filters', icon: 'x', run: () => { T.f = { ...F0(), sort: T.f.sort, layout: T.f.layout }; T.viewId = null; saveF(); patch(); } }] : []], { x: r.left, y: r.bottom + 4, opener: anchor });
  }
  function sortMenu(anchor) {
    const r = anchor.getBoundingClientRect();
    window.XCM?.show([[['priority', 'Priority'], ['due', 'Due date'], ['updated', 'Last updated'], ['created', 'Newest first'], ['title', 'Title']].map(([v, l]) => ({ label: l, checked: T.f.sort === v, run: () => { T.f.sort = v; saveF(); patch(); } }))], { x: r.left, y: r.bottom + 4, opener: anchor });
  }
  function chipsHtml() {
    const f = T.f, chips = [];
    const name = (id) => (id === 'me' ? 'Me' : id === 'none' ? 'Unassigned' : id === 'agents' ? 'Any agent' : ((T.list || []).find((t) => t.assignee && t.assignee.id === id) || {}).assignee?.name || 'Someone');
    for (const v of f.assignee) chips.push(['assignee', v, `Assignee: ${name(v)}`]);
    for (const v of f.priority) chips.push(['priority', v, `Priority: ${PRI[v]}`]);
    for (const v of f.kind) chips.push(['kind', v, `Type: ${KIND[v][1]}`]);
    for (const v of f.label) chips.push(['label', v, `Label: ${v}`]);
    for (const v of f.project) chips.push(['project', v, `Project: ${v === 'personal' ? 'Personal' : ((T.list || []).find((t) => pkey(t) === v) || {}).project?.name || 'Project'}`]);
    if (f.due) chips.push(['due', f.due, { overdue: 'Overdue', week: 'Due this week', none: 'No due date' }[f.due]]);
    return chips.map(([k, v, l]) => `<button class="tk-fchip" data-tk="unfilter" data-arg="${k}|${esc(v)}" title="Remove this filter">${esc(l)}${ic('x')}</button>`).join('');
  }
  async function saveViewNow() {
    const v = await D().form({ title: 'Save this view', sub: 'Keeps the search, filters, sort and layout. Only you see your views.', submit: 'Save view', size: 'sm', fields: [{ id: 'name', label: 'Name', required: true, max: 80, placeholder: 'e.g. My open bugs' }] });
    if (!v) return;
    const r = await api('POST', '/api/tasks/views', { name: v.name.trim(), area: P.area() || null, filters: T.f }).catch(() => null);
    if (!r || !r.ok) return toast(said(r, 'The view couldn’t be saved.'));
    T.views = r.d.views; T.viewId = (T.views.at(-1) || {}).id || null; patch(); toast('View saved');
  }
  function applyView(id) { const v = (T.views || []).find((x) => x.id === id); if (!v) return; T.f = { ...F0(), ...v.filters, assignee: [].concat(v.filters.assignee || []), priority: [].concat(v.filters.priority || []), label: [].concat(v.filters.label || []), project: [].concat(v.filters.project || []), kind: [].concat(v.filters.kind || []) }; T.viewId = id; saveF(); patch(); }
  async function deleteView(id) { const r = await api('DELETE', `/api/tasks/views/${encodeURIComponent(id)}`).catch(() => null); if (!r || !r.ok) return toast(said(r, 'It couldn’t be deleted.')); T.views = r.d.views; if (T.viewId === id) T.viewId = null; patch(); toast('View deleted'); }

  // ───────────────────────── regions
  const where = () => (P.area() ? P.areaName(P.area()) : 'every area');
  const head = (title, sub, quiet) => H().head({ eyebrow: '<a data-tk="board">Tasks</a>', title, sub, acts: quiet ? `<button class="tk-link tk-head-new" data-tk="new" title="New task · C">${ic('plus')}New task</button>` : H().btn('New task', 'data-tk="new"', false, 'plus') });
  const shell = (view, title, sub) => H().page(head(title, sub) + `<div data-tk-root="${esc(view)}">${region(view)}</div>` + H().foot('tasks', 'GET /api/tasks'));
  const loadingOrError = (status, list) => (!list ? (status === 'error' ? `<p class="tk-msg" data-tk-state="error">Tasks couldn’t be loaded. <button class="pg-link" data-tk="retry">Try again</button></p>` : '<p class="tk-msg" data-tk-state="loading">Loading tasks…</p>') : null);
  const dueChip = (t) => (t.dueAt ? `<small class="tk-due${late(t) ? ' tk-due--late' : ''}" title="Due ${esc(new Date(t.dueAt).toLocaleDateString())}">${ic('calendar')}${esc(day(t.dueAt))}</small>` : '');
  const subChip = (t) => (t.subtasks && t.subtasks.total ? `<small class="tk-subc" title="${t.subtasks.done} of ${t.subtasks.total} sub-tasks done">${ic('layers')}${t.subtasks.done}/${t.subtasks.total}</small>` : '');
  const selBox = (t) => `<button class="tk-sel${T.sel.has(t.key) ? ' on' : ''}" data-tk="select" data-arg="${esc(t.key)}" role="checkbox" aria-checked="${T.sel.has(t.key)}" aria-label="Select ${esc(t.key)}">${T.sel.has(t.key) ? ic('check') : ''}</button>`;
  // On Overview every task names the area it belongs to, so nothing from one area is mistaken for another's
  const areaChip = (t) => (!P.area() && t.area ? `<small class="tk-chip tk-chip--area" data-tk-area="${esc(t.area)}">${esc(P.areaName(t.area))}</small>` : '');
  // Outside its project a task always names the project it lives in (owner, 2026-10-14): a personal task
  // says Personal, so nobody mistakes one for the other. Inside the project's own board it is implied.
  const projChip = (t) => (T.inProject ? '' : t.project
    ? `<small class="tk-chip tk-chip--proj" data-tk-proj="${esc(t.project.id)}" title="In the project ${esc(t.project.name)}">${ic('folder')}${esc(t.project.name)}</small>`
    : `<small class="tk-chip tk-chip--proj tk-chip--personal" data-tk-proj="" title="A personal task — only you see it">${ic('user')}Personal</small>`);
  function card(t) {
    const k = KIND[t.kind] || KIND.task;
    return `<div class="tk-card${T.sel.has(t.key) ? ' tk-card--sel' : ''}" role="button" tabindex="0" draggable="${t.can && t.can.moves.length ? 'true' : 'false'}" data-tk="open" data-arg="${esc(t.key)}" data-tk-card="${esc(t.key)}">
      <div class="tk-card-top">${selBox(t)}<span class="tk-kind" title="${k[1]}">${ic(k[0])}</span><small>${esc(t.key)}</small>${t.priority !== 'none' ? `<em class="tk-pri tk-pri--${esc(t.priority)}">${esc(PRI[t.priority])}</em>` : ''}<span class="tk-sp"></span><button class="tk-more" data-tk="menu" data-arg="${esc(t.key)}" aria-label="Actions for ${esc(t.key)}">${ic('more')}</button></div>
      ${t.parent ? `<small class="tk-card-parent" title="Sub-task of ${esc(t.parent.key)}">↳ ${esc(t.parent.key)} ${esc(t.parent.title)}</small>` : ''}
      <b class="tk-card-t">${esc(t.title)}</b>
      <div class="tk-card-f">${projChip(t)}${areaChip(t)}${(t.labels || []).slice(0, 2).map((l) => `<small class="tk-chip">${esc(l)}</small>`).join('')}${subChip(t)}${dueChip(t)}<span class="tk-sp"></span>${t.delegate ? `<span class="tk-deleg" title="${esc(t.delegate.name)} is working on it${t.session ? ' · ' + esc(SESSION[t.session.state] || '') : ''}" data-tk-deleg="${esc(t.session ? t.session.state : 'pending')}">${face(t.delegate, true)}</span>` : ''}${face(t.assignee, true)}</div></div>`;
  }
  const row = (t) => `<div class="tk-row${T.sel.has(t.key) ? ' tk-row--sel' : ''}" role="button" tabindex="0" data-tk="open" data-arg="${esc(t.key)}" data-tk-rowkey="${esc(t.key)}">${selBox(t)}<span class="tk-kind">${ic((KIND[t.kind] || KIND.task)[0])}</span><small class="tk-key">${esc(t.key)}</small><b>${esc(t.title)}</b><span class="tk-row-x">${projChip(t)}${areaChip(t)}${(t.labels || []).slice(0, 2).map((l) => `<small class="tk-chip">${esc(l)}</small>`).join('')}${subChip(t)}${dueChip(t)}</span><span class="tk-status"><span class="tk-dot tk-dot--${esc(t.status)}"></span>${esc(LABEL[t.status])}</span>${t.priority !== 'none' ? `<em class="tk-pri tk-pri--${esc(t.priority)}">${esc(PRI[t.priority])}</em>` : '<span></span>'}${face(t.assignee, true)}<button class="tk-more" data-tk="menu" data-arg="${esc(t.key)}" aria-label="Actions for ${esc(t.key)}">${ic('more')}</button></div>`;
  function boardOf(list, small) {
    return `<div class="tk-board${small ? ' tk-board--sm' : ''}" data-tk-board>${COLS.map(([k, l]) => {
      const cs = list.filter((t) => t.status === k);
      const cap = T.colCap.get(k) || COL_PAGE;
      const vis = cs.length > cap ? cs.slice(0, cap) : cs;
      const rest = cs.length - vis.length;
      const more = rest > 0 ? `<button type="button" class="tk-more-col" data-tk="col-more" data-arg="${k}">Show ${Math.min(40, rest)} more (${rest} left)</button>` : '';
      return `<section class="tk-col" data-tk-col="${k}"><h3><span class="tk-dot tk-dot--${k}"></span>${l}<em>${cs.length}</em></h3><div class="tk-col-b">${vis.map(card).join('') + more || '<p class="tk-empty">No tasks</p>'}</div></section>`;
    }).join('')}</div>`;
  }
  function listOf(list) {
    const groups = [...COLS, ['wont_do', 'Won’t do']].map(([k, l]) => [k, l, list.filter((t) => t.status === k)]).filter(([, , g]) => g.length);
    return groups.length ? `<div class="tk-list" data-tk-list>${groups.map(([k, l, g]) => {
      const cap = T.colCap.get('list:' + k) || 25;
      const vis = g.length > cap ? g.slice(0, cap) : g;
      const rest = g.length - vis.length;
      const more = rest > 0 ? `<button type="button" class="tk-more-col tk-more-col--row" data-tk="col-more" data-arg="list:${k}">Show ${Math.min(50, rest)} more in ${esc(l)} (${rest} left)</button>` : '';
      return `<div class="tk-list-h" data-tk-col="${k}"><span class="tk-dot tk-dot--${k}"></span>${l}<em>${g.length}</em></div>${vis.map(row).join('')}${more}`;
    }).join('')}</div>` : '';
  }
  function bulkBar(scope) {
    const keys = [...T.sel].filter((k) => scope.some((t) => t.key === k)); if (!keys.length) return '';
    return `<div class="tk-bulk" role="toolbar" aria-label="Selected tasks"><b>${keys.length} selected</b><button class="tk-bulk-b" data-tk="bulk" data-arg="move">${ic('flow')}Move</button><button class="tk-bulk-b" data-tk="bulk" data-arg="assign">${ic('people')}Assign</button><button class="tk-bulk-b" data-tk="bulk" data-arg="priority">${ic('up')}Priority</button><button class="tk-bulk-b tk-bulk-b--danger" data-tk="bulk" data-arg="delete">${ic('trash')}Delete</button><span class="tk-sp"></span><button class="tk-bulk-b" data-tk="unselect">Clear <kbd>Esc</kbd></button></div>`;
  }
  // Board | List | Canvas — Canvas is its own page (platform-canvas.js) with its own address, so it is a link, not a filter
  function layoutSeg(on) {
    const b = (k, icon, l) => `<button class="${on === k ? 'on' : ''}" data-tk="layout" data-arg="${k}" aria-pressed="${on === k}">${ic(icon)}${l}</button>`;
    return `<span class="tk-seg" role="group" aria-label="Layout">${b('board', 'grid', 'Board')}${b('list', 'layers', 'List')}${window.XENO_CANVAS?.served ? b('canvas', 'flow', 'Canvas') : ''}</span>`;
  }
  function toolbar(L, shown) {
    const n = activeCount() - (T.f.q ? 1 : 0);
    return `<div class="tk-bar">
      <label class="tk-search">${ic('search')}<input type="search" data-tk-keep="q" data-tk-keep-empty data-tk-search placeholder="Search tasks  /" value="${esc(T.f.q)}" aria-label="Search tasks"></label>
      <button class="tk-tool${n ? ' on' : ''}" data-tk="filters">${ic('sliders')}Filter${n ? `<em>${n}</em>` : ''}</button>
      <button class="tk-tool" data-tk="sort">${ic('up')}${esc({ priority: 'Priority', due: 'Due date', updated: 'Updated', created: 'Newest', title: 'Title' }[T.f.sort])}</button>
      ${layoutSeg(T.f.layout)}
      <span class="tk-sp"></span><small class="tk-dim">${shown} of ${L.length}</small>${activeCount() ? `<button class="tk-tool" data-tk="save-view">${ic('star')}Save view</button>` : ''}</div>
      ${(T.views && T.views.length) || chipsHtml() ? `<div class="tk-bar tk-bar--2">${(T.views || []).filter((v) => !v.area || v.area === (P.area() || null) || !P.area()).map((v) => `<button class="tk-view${T.viewId === v.id ? ' on' : ''}" data-tk="view" data-arg="${esc(v.id)}" data-tk-view="${esc(v.id)}">${ic('star')}${esc(v.name)}</button>`).join('')}${chipsHtml()}</div>` : ''}`;
  }
  function region(view) {
    if (view.startsWith('task:')) return taskRegion(view.slice(5));
    if (view === 'agents') return agentsRegion();
    const s = loadingOrError(T.status, T.list); if (s) return s;
    const L = T.list;
    if (T.views === null) { T.views = []; loadViews(); }
    if (view === 'board') {
      if (!L.length) return `<div class="tk-first" data-tk-state="empty"><p>No tasks in ${esc(where())} yet. Raise one for yourself, or add tasks to a project so the people and agents on it can pick them up.</p>${H().btn('New task', 'data-tk="new"', false, 'plus')}<p class="tk-dim tk-keys-hint">Press <kbd>C</kbd> anywhere in Tasks to create one, <kbd>?</kbd> for all shortcuts.</p></div>`;
      const shown = applyF(L);
      const body = shown.length ? (T.f.layout === 'list' ? listOf(shown) : boardOf(shown)) : `<p class="tk-msg" data-tk-state="filtered">No task matches. <button class="pg-link" data-tk="clear-filters">Clear the filters</button></p>`;
      return toolbar(L, shown.length) + body + bulkBar(shown);
    }
    const pick = { mine: (t) => t.assignee && t.assignee.id === me() && !CLOSED.includes(t.status), triage: (t) => t.status === 'raised', review: (t) => t.status === 'in_review' }[view] || (() => true);
    const rows = L.filter(pick);
    const visRows = rows.length > T.listCap ? rows.slice(0, T.listCap) : rows;
    const restRows = rows.length - visRows.length;
    const moreRows = restRows > 0 ? `<button type="button" class="tk-more-col tk-more-col--row" data-tk="list-more">Show ${Math.min(60, restRows)} more (${restRows} left)</button>` : '';
    return rows.length ? `<div class="tk-list" data-tk-list>${visRows.map(row).join('')}${moreRows}</div>${bulkBar(rows)}` : '<p class="tk-msg" data-tk-state="empty">Nothing here.</p>';
  }

  // the readable history: who changed what, from what, to what
  function activity(t) {
    const out = []; let run = null;
    for (const e of t.events || []) {
      if (e.kind === 'status' && !e.note && run && run.actor?.id === e.actor?.id && Date.parse(e.at) - Date.parse(run.last) < 600000) { run.path.push(e.to); run.last = e.at; continue; }
      if (e.kind === 'status' && !e.note) { run = { kind: 'run', actor: e.actor, path: [e.from, e.to], at: e.at, last: e.at }; out.push(run); continue; }
      run = null; out.push(e);
    }
    const who = (a) => `<b>${esc(a ? a.name : 'XENO')}</b>${a && a.kind === 'agent' ? '<em class="pg-kind">Agent</em>' : ''}`;
    const st = (s) => `<span class="tk-st"><span class="tk-dot tk-dot--${esc(s)}"></span>${esc(LABEL[s] || s)}</span>`;
    const val = (f, v) => (v == null || v === '' ? '<span class="tk-dim">none</span>' : `<b>${esc(f === 'priority' ? PRI[v] || v : f === 'kind' ? (KIND[v] || [0, v])[1] : f === 'due' ? new Date(v).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : String(v).slice(0, 120))}</b>`);
    const edited = (e) => {
      if (e.field === 'description') return 'edited the description';
      if (e.field === 'title') return `renamed it from ${val('title', e.from)}`;
      if (e.field === 'reviewer') return e.to ? `made <b>${esc(e.toName || 'someone')}</b> the reviewer` : 'removed the reviewer';
      if (e.field === 'parent') return e.to ? `made it a sub-task of <a class="tk-ref" data-tk="open" data-arg="${esc(e.to)}">${esc(e.to)}</a>` : 'made it a top-level task';
      if (e.field === 'labels') return e.to ? `set the labels to ${val('labels', e.to)}` : 'removed the labels';
      if (e.field) return `changed ${esc(e.field === 'kind' ? 'the type' : e.field === 'due' ? 'the due date' : 'the ' + e.field)} from ${val(e.field, e.from)} to ${val(e.field, e.to)}`;
      return `changed the ${esc(e.from || 'task')}`;
    };
    const ACTV = { thought: ['is thinking', 'star'], action: ['is working', 'flow'], ask: ['asks', 'bell'], result: ['reports', 'check'], error: ['hit a problem', 'x'],
      plan: ['made a plan', 'flow'], question: ['asks', 'bell'], handover: ['handed over', 'flow'], done: ['finished', 'check'] };
    // typed activity (plan | action | question | handover | done) carries structured fields: draw each as what it is
    const list = (xs, ordered) => (xs && xs.length ? `<${ordered ? 'ol' : 'ul'} class="tk-act-list">${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</${ordered ? 'ol' : 'ul'}>` : '');
    const typed = (e) => {
      const d = e.data || {};
      if (e.from === 'plan') return list(d.steps, true);
      if (e.from === 'question') return `<p class="tk-act-q">${esc(d.question || '')}</p>${d.options ? `<div class="tk-act-opts">${d.options.map((o) => `<span class="tk-act-opt">${esc(o)}</span>`).join('')}</div>` : ''}`;
      if (e.from === 'handover') return `<dl class="tk-act-dl"><dt>Where it stands</dt><dd>${esc(d.state || '')}</dd><dt>Next step</dt><dd>${esc(d.nextStep || '')}</dd>${d.openQuestions && d.openQuestions.length ? `<dt>Open questions</dt><dd>${list(d.openQuestions)}</dd>` : ''}</dl>`;
      if (e.from === 'done') return `<dl class="tk-act-dl"><dt>Summary</dt><dd>${esc(d.summary || '')}</dd><dt>How it was checked</dt><dd>${esc(d.verification || '')}</dd></dl>`;
      return null;
    };
    return out.map((e) => {
      if (e.kind === 'activity') { const a = ACTV[e.from] || ACTV.action; return `<div class="tk-act-ev tk-act-ev--${esc(e.from || 'action')}" data-tk-ev="activity" data-tk-activity="${esc(e.from || '')}">${face(e.actor, true)}<div class="tk-act-ev-b"><header>${who(e.actor)} <span class="tk-act-ev-k">${ic(a[1])}${esc(a[0])}</span><small>${when(e.at)}</small></header>${(e.data && typed(e)) || (e.note ? `<div class="tk-md">${md(e.note, t.key, {})}</div>` : '')}</div></div>`; }
      if (e.kind === 'comment') {
        if (e.removed) return `<p class="tk-ev tk-ev--removed" data-tk-ev="comment-removed"><span class="tk-ev-dot"></span><span>${who(e.actor)} removed a comment</span><small>${when(e.at)}</small></p>`;
        const mine = e.actor && e.actor.id === me();
        if (T.editComment === e.id) return `<article class="tk-comment" data-tk-ev="comment">${face(e.actor, true)}<form class="tk-cedit" data-tk-cedit="${esc(t.key)}|${esc(e.id)}">${editor({ keep: 'cedit:' + e.id, value: e.note, rows: 3, project: t.project && t.project.id, foot: `<div class="tk-ed-f"><small class="tk-dim">Ctrl+Enter to save · Esc to cancel</small><span class="tk-sp"></span><button type="button" class="tk-btn" data-tk="cedit-cancel">Cancel</button><button type="submit" class="tk-btn tk-btn--main">Save</button></div>` })}</form></article>`;
        return `<article class="tk-comment" data-tk-ev="comment" data-tk-comment-id="${esc(e.id)}">${face(e.actor, true)}<div class="tk-comment-b"><header>${who(e.actor)}<small>${when(e.at)}${e.editedAt ? ' · edited' : ''}</small>${mine || (t.can && t.can.edit) ? `<span class="tk-sp"></span><button class="tk-more tk-more--sm" data-tk="cmenu" data-arg="${esc(t.key)}|${esc(e.id)}" aria-label="Comment actions">${ic('more')}</button>` : ''}</header><div class="tk-md">${md(e.note, t.key)}</div></div></article>`;
      }
      const what = e.kind === 'run' ? `moved it ${e.path.map(st).join(' → ')}`
        : e.kind === 'status' ? `moved it ${st(e.from)} → ${st(e.to)}${e.note ? ` — “${esc(e.note)}”` : ''}`
        : e.kind === 'created' ? 'raised this task'
        : e.kind === 'claimed' ? 'took it'
        : e.kind === 'released' ? 'let go of it; it is back in the queue'
        : e.kind === 'lease_expired' ? 'stopped answering, so its claim ended and the task went back to the queue'
        : e.kind === 'assigned' ? (e.to ? (e.to === e.actor?.id ? 'assigned it to themselves' : `assigned it to <b>${esc(e.toName || 'someone')}</b>`) : `unassigned <b>${esc(e.fromName || 'it')}</b>`)
        : e.kind === 'edited' ? edited(e)
        : e.kind === 'attached' ? `added <i>${esc(e.note || 'an image')}</i>` : e.kind === 'detached' ? `removed <i>${esc(e.note || 'an image')}</i>`
        : e.kind === 'linked' ? `linked it: ${esc((LINKS.find(([k]) => k === e.from) || [0, e.from])[1].toLowerCase())} <a class="tk-ref" data-tk="open" data-arg="${esc(e.to)}">${esc(e.to)}</a>`
        : e.kind === 'unlinked' ? `removed the link to <a class="tk-ref" data-tk="open" data-arg="${esc(e.to)}">${esc(e.to)}</a>`
        : e.kind === 'parent' ? `added the sub-task <a class="tk-ref" data-tk="open" data-arg="${esc(e.to)}">${esc(e.to)}</a>`
        : e.kind === 'delegated' ? (e.to ? `handed it to <b>${esc(e.toName || 'an agent')}</b><em class="pg-kind">Agent</em>${e.note === 'handed off' ? ' with a one-task credential' : ''}` : `took <b>${esc(e.fromName || 'the agent')}</b> off it`)
        : e.kind === 'restored' ? 'restored it' : e.kind === 'deleted' ? 'deleted it' : esc(e.kind);
      return `<p class="tk-ev" data-tk-ev="${esc(e.kind === 'run' ? 'status' : e.kind)}"><span class="tk-ev-dot"></span><span>${who(e.actor)} ${what}</span><small>${when(e.at)}</small></p>`;
    }).join('');
  }
  // what to do next, decided by the workflow and what the caller may do (one primary step, the rest secondary)
  const moveLabel = (from, to) => (to === 'todo' ? (from === 'raised' ? 'Accept' : CLOSED.includes(from) ? 'Reopen' : 'Back to To do') : to === 'raised' ? 'Reopen' : to === 'in_progress' ? (from === 'in_review' ? 'Ask for changes' : from === 'blocked' ? 'Resume' : 'Start') : to === 'done' ? (from === 'in_review' ? 'Accept and close' : 'Done') : MOVE[to] || LABEL[to]);
  function nextStep(t) {
    const moves = (t.can && t.can.moves) || [], mine = !!(t.assignee && t.assignee.id === me()), reviewer = !!(t.reviewer && t.reviewer.id === me());
    const pref = { raised: ['todo', 'in_progress'], todo: ['in_progress'], in_progress: [t.reviewRequired || t.reviewer ? 'in_review' : 'done', 'in_review', 'done'], blocked: ['in_progress'], in_review: ['done', 'in_progress'], done: ['todo'], wont_do: ['raised'] }[t.status] || [];
    const primary = pref.find((m) => moves.includes(m)) || null;
    const hint = {
      raised: moves.length ? 'Raised and waiting for triage. Accept it to put it on the board, or close it.' : 'Waiting for someone who manages the project to accept it.',
      todo: t.assignee ? (mine ? 'Assigned to you. Start when you pick it up.' : `Assigned to ${t.assignee.name}.`) : 'Accepted and unassigned. Take it, or assign someone.',
      in_progress: t.reviewer ? (mine ? `When it’s done, send it to ${t.reviewer.name} for review.` : `${t.assignee ? t.assignee.name : 'Someone'} is on it. ${t.reviewer.name} reviews it.`) : (mine ? (t.can && t.can.creator ? 'When it’s done, mark it done — or name a reviewer to have it checked.' : `When it’s done, send it for review. ${t.reporter ? t.reporter.name : 'Whoever raised it'} accepts it.`) : `${t.assignee ? t.assignee.name + ' is on it.' : 'In progress.'}`),
      blocked: 'Blocked. Resume it when what it waits on is resolved.',
      in_review: reviewer ? 'Waiting for your review: accept it, or ask for changes.' : t.reviewer ? `Waiting for ${t.reviewer.name} to review it.` : 'In review.',
      done: 'Done. Reopen it if something comes back.', wont_do: 'Closed without doing it. Reopen it if that changes.',
    }[t.status];
    return { primary, rest: moves.filter((m) => m !== primary), hint };
  }
  function taskRegion(key) {
    const t = T.task.get(key);
    if (!t) {
      loadTask(key);
      const bar = (w, h = 12) => `<span class="tk-sk" style="width:${w};height:${h}px"></span>`;
      return `<div class="tk-page tk-page--sk" data-tk-state="loading" aria-busy="true"><span class="tk-vh" role="status">Loading the task…</span>
        <div class="tk-main"><div class="tk-main-in">${bar('64px', 12)}${bar('58%', 26)}<div class="tk-sk-lines">${bar('100%')}${bar('92%')}${bar('74%')}</div><div class="tk-sk-lines">${bar('40%')}${bar('86%')}</div></div></div>
        <aside class="tk-side"><div class="tk-side-in">${bar('100%', 92)}<div class="tk-sk-lines">${['70%', '60%', '80%', '50%', '66%'].map((w) => bar(w)).join('')}</div></div></aside></div>`;
    }
    if (t.missing) {
      const err = !!t.error;
      return `<div class="tk-state" data-tk-state="${err ? 'error' : 'missing'}" role="${err ? 'alert' : 'status'}"><span class="tk-state-i">${ic(err ? 'reset' : 'search')}</span>
        <h3>${err ? 'This task didn’t load' : `${esc(key)} isn’t here`}</h3>
        <p>${err ? 'The connection dropped or the server didn’t answer. Nothing was lost.' : 'It doesn’t exist, was deleted, or belongs to a project you’re not on.'}</p>
        <div class="tk-state-a">${err ? `<button class="tk-act tk-act--main" data-tk="refresh" data-arg="${esc(key)}">Try again</button>` : ''}<button class="tk-act" data-tk="board">Back to tasks</button></div></div>`;
    }
    const can = t.can || { moves: [] }, k = KIND[t.kind] || KIND.task;
    // owner, 2026-10-23: only whoever holds a task (or manages it) works on it; everyone else reads it and may take
    // it, or ask to be assigned. `can` is the server's answer, so the page offers exactly what will be accepted.
    const editAny = !!can.work;
    const canClaim = can.take !== undefined ? !!can.take : !t.assignee && !CLOSED.includes(t.status);
    const canAsk = !can.work && !canClaim && !!t.assignee && !CLOSED.includes(t.status) && !(t.reviewer && t.reviewer.id === me());
    const ns = nextStep(t);
    const mv = (m, main) => `<button class="tk-act${main ? ' tk-act--main' : ''}" data-tk="move" data-arg="${esc(t.key)}|${m}|${t.status}" data-tk-move="${m}">${m === 'done' ? ic('check') : ''}${esc(moveLabel(t.status, m))}</button>`;
    const prop = (id, label, value, editable, kbd) => `<div class="tk-prop"><span class="tk-prop-l">${label}</span>${editable ? `<button class="tk-prop-v" data-tk="prop" data-arg="${esc(t.key)}|${id}" data-tk-prop="${id}"${kbd ? ` title="${label} · ${kbd}"` : ''}>${value}</button>` : `<span class="tk-prop-v tk-prop-v--ro">${value}</span>`}</div>`;
    const person = (p) => (p ? `${face(p, true)}<span>${esc(p.name)}</span>` : '<span class="tk-unset">Nobody</span>');
    const unset = (s) => `<span class="tk-unset">${s}</span>`;
    const imgs = t.attachments || [], cc = checkCount(t.body), kids = t.children || [], kd = kids.filter((c) => CLOSED.includes(c.status)).length;
    const desc = T.editing === t.key
      ? `<form class="tk-dedit" data-tk-dedit="${esc(t.key)}">${editor({ keep: 'desc:' + t.key, value: t.body, rows: 12, placeholder: 'What needs doing, and how will we know it is done? Markdown, checklists (- [ ]), @mentions, paste images.', project: t.project && t.project.id, foot: `<div class="tk-ed-f"><small class="tk-dim">Markdown · paste or drop images · @ to mention · Ctrl+Enter saves · Esc cancels</small><span class="tk-sp"></span><button type="button" class="tk-btn" data-tk="desc-cancel">Cancel</button><button type="submit" class="tk-btn tk-btn--main">Save</button></div>` })}</form>`
      : t.body ? `<div class="tk-md tk-desc${can.edit ? ' tk-desc--edit' : ''}" ${can.edit ? `data-tk-desc="${esc(t.key)}" title="Click to edit · E"` : ''}>${md(t.body, t.key, { checks: editAny })}</div>${cc.n ? `<div class="tk-checkline"><div class="tk-prog"><span style="width:${Math.round((cc.d / cc.n) * 100)}%"></span></div><small class="tk-dim">${cc.d} of ${cc.n} checklist items done</small></div>` : ''}`
      : can.edit ? `<button class="tk-add" data-tk="describe" data-arg="${esc(t.key)}">Add a description…</button>` : '<p class="tk-dim">No description.</p>';
    const linkGroups = {}; for (const l of t.links || []) (linkGroups[l.label] = linkGroups[l.label] || []).push(l);
    const watchers = t.watchers || [];
    return `<div class="tk-page">
      <div class="tk-main"><div class="tk-main-in">
        ${t.parent ? `<a class="tk-parent" data-tk="open" data-arg="${esc(t.parent.key)}">${ic('layers')}<span>Sub-task of <b>${esc(t.parent.key)}</b> ${esc(t.parent.title)}</span></a>` : ''}
        <div class="tk-titlerow"><span class="tk-kind" title="${k[1]}">${ic(k[0])}</span><small class="tk-key">${esc(t.key)}</small>${t.project ? `<span class="tk-crumb">${esc(t.project.name)}</span>` : ''}<span class="tk-sp"></span><span class="tk-tools">${can.work ? `<button class="tk-ib" data-tk="prompt" data-arg="${esc(t.key)}" title="Copy for agent — hands the task to your agent with a credential for this task only" aria-label="Copy for agent">${ic('bot')}</button>` : ''}<button class="tk-ib" data-tk="copylink" data-arg="${esc(t.key)}" title="Copy link" aria-label="Copy link">${ic('share')}</button><button class="tk-ib" data-tk="menu" data-arg="${esc(t.key)}" title="More actions" aria-label="More actions">${ic('more')}</button></span></div>
        ${can.edit ? `<h2 class="tk-title tk-title--edit" role="button" tabindex="0" data-tk="rename" data-arg="${esc(t.key)}" title="Rename · F2">${esc(t.title)}</h2>` : `<h2 class="tk-title">${esc(t.title)}</h2>`}
        ${t.readiness && !['done', 'wont_do'].includes(t.status) && (t.links || []).some((l) => l.kind === 'blocks') ? `<p class="tk-ready" data-tk-ready="${t.readiness.ready ? 'yes' : 'no'}">${t.readiness.ready ? `${ic('check')}Ready — every task blocking this one is done` : `${ic('clock')}Waiting on ${t.readiness.openBlockers} unfinished blocker${t.readiness.openBlockers === 1 ? '' : 's'}`}</p>` : ''}
        <section class="tk-sec tk-sec--desc">${desc}</section>
        ${(!kids.length && editAny && T.kidOpen !== t.key) || (!imgs.length && can.attach) ? `<div class="tk-addrow">${!kids.length && editAny && T.kidOpen !== t.key ? `<button class="tk-link" data-tk="kid-open" data-arg="${esc(t.key)}">${ic('plus')}Sub-task</button>` : ''}${!imgs.length && can.attach ? `<button class="tk-link" data-tk="attach" data-arg="${esc(t.key)}">${ic('image')}Image</button><small class="tk-dim">or paste images anywhere</small>` : ''}</div>` : ''}
        <section class="tk-sec${kids.length || T.kidOpen === t.key ? '' : ' tk-sec--hide'}" data-tk-subtasks><h3>Sub-tasks${kids.length ? `<em>${kd}/${kids.length}</em>` : ''}</h3>
          ${kids.length ? `<div class="tk-kids">${kids.map((c) => `<div class="tk-kid" role="button" tabindex="0" data-tk="open" data-arg="${esc(c.key)}" data-tk-rowkey="${esc(c.key)}"><span class="tk-dot tk-dot--${esc(c.status)}"></span><small class="tk-key">${esc(c.key)}</small><span class="tk-kid-t${CLOSED.includes(c.status) ? ' tk-kid-t--done' : ''}">${esc(c.title)}</span>${c.priority !== 'none' ? PRI_SVG(c.priority) : ''}${face(c.assignee, true)}</div>`).join('')}</div>` : ''}
          ${editAny ? `<form class="tk-kid-add" data-tk-kidadd="${esc(t.key)}">${ic('plus')}<input data-tk-keep="kid:${esc(t.key)}" placeholder="Add a sub-task — Enter to create" maxlength="300" aria-label="New sub-task title"></form>` : (kids.length ? '' : '<p class="tk-dim">None.</p>')}</section>
        <section class="tk-sec${imgs.length ? '' : ' tk-sec--hide'}" data-tk-images="${esc(t.key)}"><h3>Images${imgs.length ? `<em>${imgs.length}</em>` : ''}<span class="tk-sp"></span>${can.attach ? `<button class="tk-link" data-tk="attach" data-arg="${esc(t.key)}">${ic('upload')}Add</button>` : ''}</h3>
          ${imgs.length ? `<div class="tk-imgs">${imgs.map((a) => `<figure class="tk-img" data-tk-img="${esc(a.id)}"><a href="${imgUrl(t.key, a.id)}" target="_blank" rel="noopener" title="${esc(a.filename)}"><img src="${imgUrl(t.key, a.id)}" alt="${esc(a.filename)}" loading="lazy"></a><figcaption>${esc(a.filename)}</figcaption>${can.edit || (a.uploader && a.uploader.id === me()) ? `<button class="tk-img-x" data-tk="unattach" data-arg="${esc(t.key)}|${esc(a.id)}" aria-label="Remove ${esc(a.filename)}">${ic('x')}</button>` : ''}</figure>`).join('')}</div>` : ''}
          ${can.attach ? `<div class="tk-drop${imgs.length ? ' tk-drop--slim' : ''}" data-tk="attach" data-arg="${esc(t.key)}" role="button" tabindex="0">${ic('image')}<span>Drop images here, paste them anywhere on the page, or <u>choose files</u></span></div>` : (imgs.length ? '' : '<p class="tk-dim">No images.</p>')}</section>
        <section class="tk-sec"><h3>Activity</h3><div class="tk-activity" data-tk-history>${activity(t)}</div>
          ${can.comment === false ? `<p class="tk-dim tk-locked" data-tk-locked="${esc(t.key)}">${ic('user')}<span>${canClaim ? 'Take this task to comment and work on it.' : 'Take this task or ask to be assigned to work on it.'}</span></p>` : `<form class="tk-compose" data-tk-comment="${esc(t.key)}">${face({ name: myName() }, true)}<div class="tk-compose-b"><textarea rows="2" data-tk-keep="comment:${esc(t.key)}" data-tk-mention="${esc(t.project ? t.project.id : '')}" placeholder="Leave a comment — @ to mention, paste images, Ctrl+Enter to send" aria-label="Comment"></textarea><div class="tk-compose-f"><small class="tk-dim">Markdown works. Everyone on the task sees this.</small><span class="tk-sp"></span><button class="pg-btn" type="submit">${ic('send')}<span>Comment</span></button></div></div></form>`}</section>
      </div></div>
      <aside class="tk-side" aria-label="Task details"><div class="tk-side-in">
        <section class="tk-next" data-tk-next><p class="tk-next-h">${esc(ns.hint || '')}</p>
          ${ns.primary || canClaim || canAsk ? `<div class="tk-next-main">${canClaim ? `<button class="tk-act${ns.primary ? '' : ' tk-act--main'}" data-tk="claim" data-arg="${esc(t.key)}">${ic('user')}Take it</button>` : ''}${canAsk ? `<button class="tk-act${ns.primary ? '' : ' tk-act--main'}" data-tk="ask-assign" data-arg="${esc(t.key)}">${ic('user')}Ask to be assigned</button>` : ''}${ns.primary ? mv(ns.primary, true) : ''}</div>` : ''}
          ${ns.rest.length ? `<div class="tk-next-rest"><small class="tk-dim">Or</small>${ns.rest.map((m) => mv(m, false)).join('')}</div>` : ''}</section>
        ${t.delegate ? sessionCard(t) : ''}
        <section class="tk-sgroup"><h4>Properties</h4>
          ${prop('status', 'Status', `<span class="tk-dot tk-dot--${esc(t.status)}"></span><span>${esc(LABEL[t.status])}</span>`, can.moves.length > 0, 'S')}
          ${prop('assignee', 'Assignee', person(t.assignee), editAny, 'I')}
          ${prop('delegate', 'Agent', t.delegate ? person(t.delegate) : unset('None'), can.edit, 'A')}
          ${prop('reviewer', 'Reviewer', person(t.reviewer) + (t.reviewRequired ? '<small class="tk-req">required</small>' : ''), can.edit)}
          ${prop('priority', 'Priority', priChip(t.priority), editAny, 'P')}
          ${prop('kind', 'Type', `${ic(k[0])}<span>${k[1]}</span>`, editAny)}
          ${prop('due', 'Due date', t.dueAt ? `<span class="${late(t) ? 'tk-late' : ''}">${esc(new Date(t.dueAt).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))}${late(t) ? ' · overdue' : ''}</span>` : unset('None'), editAny, 'D')}
          ${prop('labels', 'Labels', (t.labels || []).length ? t.labels.map((l) => `<small class="tk-chip">${esc(l)}</small>`).join('') : unset('None'), editAny, 'L')}
          ${prop('folders', 'Folders', (t.folders || []).length ? t.folders.map((f) => `<a class="tk-chip tk-chip--folder" href="${esc(f.url)}" data-tk-folder="${esc(f.id)}" title="${f.role === 'editor' ? 'Whoever works it can open this folder and add results to it' : 'Whoever works it can open this folder'}">${ic('folder')}${esc(f.name)}${f.role === 'editor' ? '<i class="tk-dim"> · can add</i>' : ''}</a>`).join('') : unset('None'), editAny)}</section>
        <section class="tk-sgroup" data-tk-links><h4>Relations${t.canLink ? `<button class="tk-link" data-tk="add-link" data-arg="${esc(t.key)}">${ic('plus')}Link</button>` : ''}</h4>
          ${prop('parent', 'Parent', t.parent ? `<span>${esc(t.parent.key)} · ${esc(t.parent.title)}</span>` : unset('None'), editAny)}
          <div class="tk-prop"><span class="tk-prop-l">Sub-tasks</span><span class="tk-prop-v tk-prop-v--ro">${kids.length ? `<span class="tk-mini"><span style="width:${Math.round((kd / kids.length) * 100)}%"></span></span><span>${kd} of ${kids.length} done</span>` : '<span class="tk-dim">None</span>'}</span></div>
          ${Object.entries(linkGroups).map(([label, ls]) => `<div class="tk-prop tk-prop--top"><span class="tk-prop-l">${esc(label[0].toUpperCase() + label.slice(1))}</span><div class="tk-side-links">${ls.map((l) => `<span class="tk-linkc"><a data-tk="open" data-arg="${esc(l.task.key)}"><span class="tk-dot tk-dot--${esc(l.task.status)}"></span><small>${esc(l.task.key)}</small>${esc(l.task.title)}</a>${t.canLink ? `<button class="tk-linkx" data-tk="unlink" data-arg="${esc(t.key)}|${esc(l.id)}" aria-label="Remove this link">${ic('x')}</button>` : ''}</span>`).join('')}</div></div>`).join('')}</section>
        <section class="tk-sgroup"><h4>People</h4>
          ${prop('reporter', 'Reported by', person(t.reporter), false)}
          <div class="tk-prop"><span class="tk-prop-l">Watching</span><span class="tk-prop-v tk-prop-v--ro tk-faces">${watchers.slice(0, 5).map((w) => face({ name: w.name }, true)).join('')}${watchers.length > 5 ? `<small>+${watchers.length - 5}</small>` : ''}<button class="tk-watch${t.watching ? ' on' : ''}" data-tk="watch" data-arg="${esc(t.key)}" aria-pressed="${!!t.watching}" title="${t.watching ? 'You hear about every change. Click to stop.' : 'Hear about every change'} · W">${ic('bell')}${t.watching ? 'Watching' : 'Watch'}</button></span></div></section>
        <section class="tk-sgroup"><h4>Details</h4>
          ${prop('project', 'Project', t.project ? esc(t.project.name) : 'Personal', false)}
          ${t.area ? prop('area', 'Area', esc(P.areaName(t.area)), false) : ''}
          ${prop('created', 'Created', `<span title="${esc(new Date(t.createdAt).toLocaleString())}">${esc(when(t.createdAt))}</span>`, false)}
          ${when(t.updatedAt) !== when(t.createdAt) ? prop('updated', 'Updated', `<span title="${esc(new Date(t.updatedAt).toLocaleString())}">${esc(when(t.updatedAt))}</span>`, false) : ''}</section>
        <section class="tk-sgroup tk-side-acts">
          <p class="tk-props-hint"><kbd>?</kbd> keyboard shortcuts</p></section>
      </div></aside></div>`;
  }
  function agentsRegion() {
    if (T.agents === undefined) { T.agents = null; loadAgents(); }
    if (T.agents === null) return '<p class="tk-msg" data-tk-state="loading">Loading agents…</p>';
    if (T.agents === 'error') return '<p class="tk-msg" data-tk-state="error">The agents couldn’t be loaded. <button class="pg-link" data-tk="agents-retry">Try again</button></p>';
    const top = `<div class="tk-bar">${H().btn('New agent', 'data-tk="agent-new"', false, 'plus')}<span class="tk-sp"></span><small class="tk-dim">An agent works through its own credential, never yours. Delegate a task to it from the task’s Agent field.</small></div>`;
    const connect = connectPanel();
    if (!T.agents.length) return top + connect + `<div class="tk-first" data-tk-state="empty"><p>No agents yet. Create one, give it a credential, and point your agent CLI at XENO Tasks over MCP or the API. Or open any task and use <b>Copy for agent</b>: that makes a hand-off agent with a credential for that one task.</p></div>`;
    const fmt = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
    return top + connect + `<div class="tk-agents">${T.agents.map((a) => `<article class="tk-agent" data-tk-agent="${esc(a.id)}">
      <header>${face({ name: a.name, kind: 'agent' }, true)}<div><b>${esc(a.name)}</b><small>@${esc(a.username)}${a.origin === 'handoff' ? ' · hand-off agent' : ''} · ${a.openTasks || 0} open task${a.openTasks === 1 ? '' : 's'}</small></div><span class="tk-sp"></span>${H().btn('New credential', `data-tk="agent-token" data-arg="${esc(a.id)}"`, false, 'plus')}</header>
      <div class="tk-agent-sec" data-tk-agent-projects><h4>Projects<button class="tk-link" data-tk="agent-addproj" data-arg="${esc(a.id)}">${ic('plus')}Add</button></h4>${(a.projects || []).length ? `<div class="tk-chips">${a.projects.map((p) => `<span class="tk-pchip" data-tk-proj="${esc(p.id)}">${ic('folder')}${esc(p.name)}<small>${p.canEdit ? 'can work' : 'can read'}</small><button class="tk-x" data-tk="agent-rmproj" data-arg="${esc(a.id)}|${esc(p.id)}" aria-label="Remove ${esc(p.name)}">${ic('x')}</button></span>`).join('')}</div>` : `<p class="tk-dim">${a.origin === 'mcp' ? 'Not on any project yet, so it only sees tasks delegated to it.' : 'None. It only sees tasks delegated to it.'} Add a project to let it find and take work there.</p>`}</div>
      <div class="tk-agent-sec"><h4>Credentials</h4>${a.tokens.length ? a.tokens.map((k) => `<div class="tk-tok" data-tk-tok="${esc(k.id)}"><code>${esc(k.hint)}</code><span>${esc(k.label || (k.task ? 'One task: ' + k.task : 'All delegated work'))}</span><small>${k.scopes.includes('tasks:write') ? 'Read and write' : 'Read only'} · ${k.lastUsedAt ? 'used ' + esc(when(k.lastUsedAt)) : 'never used'} · expires ${esc(fmt(k.expiresAt))}</small><button class="tk-link tk-link--danger" data-tk="agent-revoke" data-arg="${esc(k.id)}">Revoke</button></div>`).join('') : '<p class="tk-dim">None. Without a credential this agent can’t reach XENO Tasks.</p>'}</div>
      <div class="tk-agent-sec"><h4>Webhook</h4>${a.webhook ? `<div class="tk-tok"><code>${esc(a.webhook)}</code><small>Every delivery is signed (HMAC-SHA256) and retried if it fails</small><button class="tk-link" data-tk="agent-hook" data-arg="${esc(a.id)}">Change</button><button class="tk-link tk-link--danger" data-tk="agent-unhook" data-arg="${esc(a.id)}">Remove</button></div>` : `<p class="tk-dim">None. The agent can still poll its events. <button class="pg-link" data-tk="agent-hook" data-arg="${esc(a.id)}">Add a webhook</button></p>`}</div>
    </article>`).join('')}</div>`;
  }
  // how a person connects an agent CLI: one hosted MCP server, signed in with XENO (OAuth); nothing to install
  function connectPanel() {
    const url = location.origin + '/api/tasks/mcp';
    const rows = [
      ['Claude Code', `claude mcp add --transport http xeno-tasks ${url}`],
      ['Codex', `codex mcp add xeno-tasks --url ${url}`],
      ['Cursor / VS Code', JSON.stringify({ mcpServers: { 'xeno-tasks': { url } } })],
      ['Link a folder to a project', 'npx @xenosystem/tasks link --project <id from the project’s Tasks tab>'],
    ];
    return `<section class="tk-connect" data-tk-connect><header><b>Connect an agent CLI</b><small>Add XENO Tasks as an MCP server, then sign in with XENO when the CLI asks. It works as its own agent, named after the app; add it to a project below so it can find work.</small></header>
      ${rows.map(([l, c], i) => `<div class="tk-cmd"><span>${esc(l)}</span><code>${esc(c)}</code><button class="tk-link" data-tk="copy-cmd" data-arg="${i}">${ic('share')}Copy</button></div>`).join('')}</section>`;
  }
  async function agentProject(what, arg, el) {
    if (what === 'add') {
      const res = await api('GET', '/api/tasks/projects').catch(() => null);
      if (!res || !res.ok) return toast(said(res, 'Your projects couldn’t be loaded.'));
      const a = (T.agents || []).find((x) => x.id === arg), have = new Set((a && a.projects || []).map((p) => p.id));
      const items = res.d.projects.filter((p) => !have.has(p.id)).map((p) => ({ id: p.id, label: p.name, sub: p.area ? P.areaName(p.area) : '', lead: ic('folder') }));
      if (!items.length) return toast('It is already on every project you have');
      return pick({ anchor: el, placeholder: 'Add to project…', items, footer: 'It can take tasks there, comment and send work for review. Needs you to be a project admin.', onPick: async (it) => {
        const r2 = await api('PUT', `/api/tasks/agents/${encodeURIComponent(arg)}/projects/${encodeURIComponent(it.id)}`, {}).catch(() => null);
        if (!r2 || !r2.ok) return toast(said(r2, 'It couldn’t be added.'));
        T.agents = undefined; patch(); toast(`Added to ${it.label}`);
      } });
    }
    const [agentId, projectId] = String(arg).split('|');
    const r3 = await api('DELETE', `/api/tasks/agents/${encodeURIComponent(agentId)}/projects/${encodeURIComponent(projectId)}`).catch(() => null);
    if (!r3 || !r3.ok) return toast(said(r3, 'It couldn’t be removed.'));
    T.agents = undefined; patch(); toast('Removed from the project');
  }
  async function loadAgents() { const res = await api('GET', '/api/tasks/agents').catch(() => null); T.agents = res && res.ok ? res.d.agents : 'error'; patch(); }
  // how to connect, given a credential: MCP config for agent CLIs, plain HTTP for everything else
  function connectText(token, key) {
    const base = location.origin + '/api/tasks';
    const mcp = JSON.stringify({ mcpServers: { 'xeno-tasks': { type: 'http', url: base + '/mcp', headers: { Authorization: 'Bearer ' + token } } } }, null, 2);
    return [
      '## Connect to XENO Tasks', '',
      key ? `This credential works for ${key} only, and expires in 7 days. Treat it like a password.` : 'Treat this credential like a password. It is shown once.', '',
      '**MCP** (Claude Code, Codex, Cursor and other agent CLIs) — add this server:', '', '```json', mcp, '```', '',
      `**HTTP** — every call sends \`Authorization: Bearer ${token}\` to ${base}`,
      `- Read: \`GET ${base}/${key || 'T-12'}\`${key ? '' : ` · your queue: \`GET ${base}/agent/me\``}`,
      `- Show what you are doing: \`POST ${base}/${key || 'T-12'}/activity\` with \`{"type":"action","body":"…"}\` (types: thought, action, ask, result, error; \`ask\` waits for the assignee)`,
      `- Comment: \`POST ${base}/${key || 'T-12'}/comments\` with \`{"body":"…"}\``,
      `- Hand it in: \`POST ${base}/${key || 'T-12'}/transition\` with \`{"to":"in_review","from":"in_progress"}\``,
      `- Replies and decisions for you: \`GET ${base}/agent/events?after=<cursor>\``,
    ].join('\n');
  }
  function showSecret({ title, sub, secret, extra, copyAll }) {
    return D().info({ title, sub, size: 'md', html: `<div class="tk-secret"><p class="tk-secret-warn">${ic('bell')}Copy it now. It is shown once and can’t be retrieved again; revoke it and make a new one if it’s lost.</p><code class="tk-secret-v" data-tk-secret>${esc(secret)}</code>${extra ? `<pre class="tk-secret-pre">${esc(extra)}</pre>` : ''}</div>`,
      actions: [{ label: 'Copy', close: false, run: () => window.XCM.H.copy(copyAll || secret, 'Copied') }] });
  }
  async function agentAct(what, arg) {
    if (what === 'new') {
      const v = await D().form({ title: 'New agent', sub: 'An agent is its own account, owned by you. It works through credentials you give it, and you can revoke them at any time.', submit: 'Create agent', size: 'sm', fields: [{ id: 'name', label: 'Name', required: true, max: 60, placeholder: 'Release bot' }] });
      if (!v) return;
      const res = await api('POST', '/api/tasks/agents', { name: v.name }).catch(() => null);
      if (res && res.d && res.d.error === 'plan_upgrade_required') return toast(res.d.message || 'Agents are part of a paid plan.');
      if (!res || !res.ok) return toast(said(res, 'The agent couldn’t be created.'));
      T.agents = undefined; patch(); toast(`${res.d.agent.name} created — give it a credential next`);
    } else if (what === 'token') {
      const a = (T.agents || []).find((x) => x.id === arg);
      const v = await D().form({ title: `New credential for ${a ? a.name : 'this agent'}`, sub: 'It reaches only the tasks delegated to this agent, and the projects it is on.', submit: 'Create credential', size: 'sm', fields: [
        { id: 'label', label: 'Where it will be used', max: 80, placeholder: 'Claude Code on my laptop' },
        { id: 'access', type: 'seg', label: 'Access', value: 'rw', options: [['rw', 'Read and write'], ['r', 'Read only']] },
        { id: 'days', type: 'seg', label: 'Expires', value: '90', options: [['7', '7 days'], ['30', '30 days'], ['90', '90 days'], ['365', '1 year']] }] });
      if (!v) return;
      const res = await api('POST', '/api/tasks/agents/tokens', { agentId: arg, label: v.label, days: +v.days, scopes: v.access === 'r' ? ['tasks:read'] : ['tasks:read', 'tasks:write'] }).catch(() => null);
      if (!res || !res.ok) return toast(said(res, 'The credential couldn’t be created.'));
      T.agents = undefined; patch();
      const conn = connectText(res.d.token, null);
      await showSecret({ title: 'Credential created', sub: `For ${res.d.agent.name}`, secret: res.d.token, extra: conn, copyAll: conn });
    } else if (what === 'revoke') {
      if (!(await D().confirm({ title: 'Revoke this credential?', body: 'Anything using it stops working at once. This can’t be undone.', action: 'Revoke' }))) return;
      const res = await api('DELETE', `/api/tasks/agents/tokens/${encodeURIComponent(arg)}`).catch(() => null);
      if (!res || !res.ok) return toast(said(res, 'It couldn’t be revoked.'));
      T.agents = undefined; patch(); toast('Credential revoked');
    } else if (what === 'hook' || what === 'unhook') {
      let url = '';
      if (what === 'hook') { const v = await D().form({ title: 'Webhook', sub: 'XENO posts each event for this agent here: delegated, mentioned, a reply, changes requested, accepted. Failed deliveries are retried with backoff.', submit: 'Save', size: 'sm', fields: [{ id: 'url', label: 'HTTPS address', required: true, max: 500, placeholder: 'https://agent.example.com/xeno' }] }); if (!v) return; url = v.url; }
      const res = await api('PUT', '/api/tasks/agents/webhook', { agentId: arg, url: url || null }).catch(() => null);
      if (!res || !res.ok) return toast(said(res, 'The webhook couldn’t be saved.'));
      T.agents = undefined; patch();
      if (res.d.secret) await showSecret({ title: 'Webhook saved', sub: 'Verify each delivery with this signing secret', secret: res.d.secret, extra: 'Header: X-Xeno-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<raw body>">\nRefuse a delivery whose t is more than 5 minutes old.' });
      else toast('Webhook removed');
    }
  }
  const SESSION = { pending: 'Waiting to start', working: 'Working', awaiting_input: 'Waiting for you', done: 'Finished', error: 'Hit a problem' };
  // the delegate's session: what the agent is doing, in one glance (Linear's agent session, GitHub's Copilot status)
  function sessionCard(t) {
    const s = t.session || { state: 'pending', note: '' }, ask = s.state === 'awaiting_input';
    return `<section class="tk-sess tk-sess--${esc(s.state)}" data-tk-session="${esc(s.state)}" aria-live="polite">
      <header>${face(t.delegate, true)}<div><b>${esc(t.delegate.name)}</b><small>Agent · ${t.assignee ? 'for ' + esc(t.assignee.name) : 'working on it'}</small></div><span class="tk-sess-st"><span class="tk-sess-dot"></span>${esc(SESSION[s.state] || s.state)}</span></header>
      ${s.note ? `<p class="tk-sess-note">${esc(s.note)}</p>` : ''}
      <footer>${s.updatedAt ? `<small>${esc(when(s.updatedAt))}</small>` : '<small>Hasn’t connected yet</small>'}<span class="tk-sp"></span>${ask ? `<button class="tk-link" data-tk="reply" data-arg="${esc(t.key)}">Reply</button>` : ''}</footer></section>`;
  }
  function route(it) {
    if (T.list === null && T.status !== 'error' && !T.loading) load();
    if (!it || it === 'Board') return shell('board', 'Tasks', `${where()} · raised, accepted, worked on, reviewed and done — by people and agents`);
    if (it === 'My tasks') return shell('mine', 'My tasks', 'Assigned to you and still open');
    if (it === 'Needs triage') return shell('triage', 'Needs triage', 'Raised and not yet accepted');
    if (it === 'In review') return shell('review', 'In review', 'Waiting for a reviewer');
    // ONE Agents page: on the platform, agents live in Workspace › Agents (their division, projects, credentials, webhook)
    if (it === 'Agents') { if (window.XENO_AGENTS?.served) { setTimeout(() => X()?.go?.('global', { global: 'workspace', item: 'Agents' }), 0); return H().page('<div class="tk-msg" role="status">Opening Agents…</div>'); } return shell('agents', 'Agents', 'The agents that work your tasks: their credentials, and where they hear about new work'); }
    // canvases: /workspace/<area>/tasks/canvas[/<id>]
    if (/^canvas(\/|$)/.test(it) && window.XENO_CANVAS?.served) return window.XENO_CANVAS.route(it.split('/').slice(1).filter(Boolean));
    if (/^T-\d+$/i.test(it)) { const key = it.toUpperCase(); return H().page(head(key, undefined, true) + `<div class="tk-root-task" data-tk-root="task:${esc(key)}">${taskRegion(key)}</div>`, 'pg--task'); }
    return shell('board', 'Tasks', where());
  }
  function projectRegion(id) {
    const got = T.byProject.get(id);
    // the header carries New task and (in ⋯) Connect an agent CLI; the board needs no toolbar of its own
    const top = '';
    if (!got || got === 'loading') return top + '<p class="tk-msg" data-tk-state="loading">Loading tasks…</p>';
    if (got === 'error') return top + `<p class="tk-msg" data-tk-state="error">The tasks couldn’t be loaded. <button class="pg-link" data-tk="retry-project" data-arg="${esc(id)}">Try again</button></p>`;
    T.inProject = true; // the cards are inside their own project here, so they need not name it
    try { return top + (got.length ? boardOf(got, true) + bulkBar(got) : '<p class="tk-msg" data-tk-state="empty">No tasks in this project yet.</p>'); } finally { T.inProject = false; }
  }
  function projectTab(rec) {
    if (!rec || !rec.id) return null;
    if (!T.byProject.has(rec.id)) { T.byProject.set(rec.id, 'loading'); loadProject(rec.id); }
    return `<div data-tk-proot="${esc(rec.id)}">${projectRegion(rec.id)}</div>`;
  }

  // ───────────────────────── actions
  const go = (item) => X().go('global', { global: 'tasks', item });
  const fresh = (t) => { if (!t || !t.key) return; T.task.set(t.key, t); for (const arr of allLists()) { const i = arr.findIndex((x) => x.key === t.key); if (i >= 0) arr[i] = { ...arr[i], ...t }; } patch(); };
  async function after(key, task) {
    if (task) fresh(task);
    try { window.XENO_AREA_LIVE?.loadNeeds?.(); } catch {}
    await Promise.all([task ? null : loadTask(key), load(), ...[...T.byProject.keys()].map(loadProject)]);
  }
  const INVERSE = { title: 'title', body: 'body', priority: 'priority', kind: 'kind', dueAt: 'dueAt', labels: 'labels' };
  async function patchTask(key, body, ok, { undo = true } = {}) {
    const before = findTask(key);
    let r = await api('PATCH', `/api/tasks/${encodeURIComponent(key)}`, body).catch(() => null);
    // time off (People): the server refuses an absent assignee until the assigner says so explicitly
    if (r && !r.ok && r.d && r.d.code === 'assignee_away' && !body.overrideAway) {
      if (!(await D().confirm({ title: 'They are on time off', body: esc(r.d.error || 'This person is away.'), action: 'Assign anyway' }))) return loadTask(key);
      body = { ...body, overrideAway: true };
      r = await api('PATCH', `/api/tasks/${encodeURIComponent(key)}`, body).catch(() => null);
    }
    if (!r || !r.ok) { toast(said(r, 'That couldn’t be saved. The task is as it was.')); return loadTask(key); }
    await after(key, r.d.task);
    if (undo && before) {
      const inv = {};
      for (const k of Object.keys(body)) {
        if (INVERSE[k]) inv[k] = before[INVERSE[k]] ?? (k === 'labels' ? [] : null);
        else if (k === 'assigneeId') inv.assigneeId = before.assignee ? before.assignee.id : null;
        else if (k === 'reviewerId') { inv.reviewerId = before.reviewer ? before.reviewer.id : null; inv.reviewRequired = !!before.reviewRequired; }
        else if (k === 'parentKey') inv.parentKey = before.parent ? before.parent.key : null;
      }
      if (Object.keys(inv).length) hist(`${ok || 'Changed'} · ${key}`, () => patchTask(key, inv, 'Undone', { undo: false }));
      else if (ok) toast(ok);
    } else if (ok) toast(ok);
  }
  async function move(key, to, from, { undo = true } = {}) {
    let note;
    if (to === 'blocked' || to === 'wont_do') { const v = await D().form({ title: to === 'blocked' ? 'What is it waiting on?' : 'Why won’t it be done?', submit: LABEL[to], size: 'sm', fields: [{ id: 'note', label: 'Note', type: 'textarea', rows: 3, max: 2000 }] }); if (!v) return false; note = v.note || undefined; }
    const r = await api('POST', `/api/tasks/${encodeURIComponent(key)}/transition`, { to, from, note }).catch(() => null);
    if (!r || !r.ok) { toast(said(r, 'That move couldn’t be made.')); await after(key); return false; }
    await after(key, r.d.task);
    const back = r.d.task.can && r.d.task.can.moves.includes(from);
    if (undo && back) hist(`${key} → ${LABEL[to]}`, () => move(key, from, to, { undo: false })); else toast(`${key} → ${LABEL[to]}`);
    return true;
  }
  async function claim(key) {
    const r = await api('POST', `/api/tasks/${encodeURIComponent(key)}/claim`).catch(() => null);
    if (!r || !r.ok) { toast(said(r, 'It couldn’t be taken.')); return after(key); }
    await after(key, r.d.task);
    hist(`You took ${key}`, () => patchTask(key, { assigneeId: null }, 'Undone', { undo: false }));
  }
  async function askAssign(key) {
    const r = await api('POST', `/api/tasks/${encodeURIComponent(key)}/ask-assignment`).catch(() => null);
    if (!r || !r.ok) return toast(said(r, 'The request couldn’t be sent.'));
    toast(r.d.repeated ? 'You already asked today' : 'Asked to be assigned');
  }
  async function remove(key, { confirm = true } = {}) {
    const t = findTask(key);
    if (confirm && !(await D().confirm({ title: `Delete ${key}?`, body: `<b>${esc(t ? t.title : key)}</b> disappears from every board. You can undo this, and its history is kept.`, action: 'Delete task' }))) return false;
    const r = await api('DELETE', `/api/tasks/${encodeURIComponent(key)}`).catch(() => null);
    if (!r || !r.ok) { toast(said(r, `${key} couldn’t be deleted.`)); return false; }
    T.task.delete(key); T.sel.delete(key); if (T.list) T.list = T.list.filter((x) => x.key !== key);
    for (const [id, arr] of T.byProject) if (Array.isArray(arr)) T.byProject.set(id, arr.filter((x) => x.key !== key));
    if (document.querySelector(`#main [data-tk-root="task:${CSS.escape(key)}"]`)) go(null); else patch();
    try { window.XENO_AREA_LIVE?.loadNeeds?.(); } catch {}
    hist(`Deleted ${key}`, () => restore(key));
    return true;
  }
  async function restore(key) {
    const r = await api('POST', `/api/tasks/${encodeURIComponent(key)}/restore`).catch(() => null);
    if (!r || !r.ok) return toast(said(r, `${key} couldn’t be restored.`));
    await after(key, r.d.task); toast(`Restored ${key}`);
  }
  async function rename(key) {
    const t = findTask(key); if (!t) return;
    const v = await D().form({ title: `Rename ${key}`, submit: 'Save', size: 'sm', fields: [{ id: 'title', label: 'Title', required: true, max: 300, value: t.title }] });
    if (v && v.title.trim() !== t.title) patchTask(key, { title: v.title.trim() }, 'Renamed');
  }
  function editDescription(key) { T.editing = key; patch(); setTimeout(() => { const ta = document.querySelector(`[data-tk-dedit="${CSS.escape(key)}"] textarea`); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } }, 0); }
  async function labels(key) {
    const t = findTask(key); if (!t) return;
    const known = [...new Set(allLists().flat().flatMap((x) => x.labels || []))].sort().slice(0, 30);
    const v = await D().form({ title: `Labels on ${key}`, sub: known.length ? `In use: ${known.join(', ')}` : 'Short words that group tasks, like “launch” or “ui”.', submit: 'Save', size: 'sm', fields: [{ id: 'labels', label: 'Labels', type: 'chips', value: t.labels || [], placeholder: 'Type a label, Enter to add' }] });
    if (v) patchTask(key, { labels: v.labels || [] }, 'Labels saved');
  }
  async function pickDate(key) {
    const t = findTask(key);
    const v = await D().form({ title: `Due date for ${key}`, submit: 'Set', size: 'sm', fields: [{ id: 'd', label: 'Date (YYYY-MM-DD)', required: true, max: 10, value: t && t.dueAt ? new Date(t.dueAt).toISOString().slice(0, 10) : '', placeholder: '2026-12-31' }] });
    if (!v) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.d) || Number.isNaN(Date.parse(v.d))) return toast('Use a date like 2026-12-31');
    patchTask(key, { dueAt: new Date(v.d + 'T17:00:00').toISOString() }, 'Due date set');
  }
  async function pickParent(key) {
    const t = findTask(key); if (!t) return;
    const cands = allLists().flat().filter((x, i, a) => a.findIndex((y) => y.key === x.key) === i && x.key !== key && pkey(x) === pkey(t) && !(x.parent && x.parent.key === key)).slice(0, 40);
    if (!cands.length && !t.parent) return toast('No other task in this place to put it under');
    const v = await D().form({ title: `Parent of ${key}`, sub: 'A sub-task lives under its parent, in the same project.', submit: 'Set parent', fields: [{ id: 'p', label: 'Parent task', type: 'choice', cols: 1, value: t.parent ? t.parent.key : 'none', options: [['none', 'None — a top-level task'], ...cands.map((c) => [c.key, `${c.key} · ${c.title}`])] }] });
    if (v) patchTask(key, { parentKey: v.p === 'none' ? null : v.p }, v.p === 'none' ? 'Now a top-level task' : `Now under ${v.p}`);
  }
  async function addLink(key) {
    const t = findTask(key); if (!t) return;
    const cands = allLists().flat().filter((x, i, a) => a.findIndex((y) => y.key === x.key) === i && x.key !== key).slice(0, 60);
    const v = await D().form({ title: `Link ${key} to another task`, submit: 'Link', fields: [
      { id: 'kind', label: 'This task…', type: 'seg', value: 'relates', options: LINKS.map(([k, l]) => [k, l]) },
      { id: 'to', label: 'Task (key like T-12, or pick below)', max: 20, placeholder: 'T-12' },
      ...(cands.length ? [{ id: 'pick', label: 'Or pick', type: 'choice', cols: 1, value: '', options: [['', '—'], ...cands.map((c) => [c.key, `${c.key} · ${c.title}`])] }] : [])] });
    if (!v) return;
    const to = (v.to || v.pick || '').trim().toUpperCase(); if (!/^T-\d+$/.test(to)) return toast('Name a task like T-12');
    const r = await api('POST', `/api/tasks/${encodeURIComponent(key)}/links`, { kind: v.kind, to }).catch(() => null);
    if (!r || !r.ok) return toast(said(r, 'The link couldn’t be added.'));
    await after(key, r.d.task); toast('Linked');
  }
  async function unlink(key, id) {
    const r = await api('DELETE', `/api/tasks/${encodeURIComponent(key)}/links/${encodeURIComponent(id)}`).catch(() => null);
    if (!r || !r.ok) return toast(said(r, 'It couldn’t be removed.'));
    await after(key, r.d.task); toast('Link removed');
  }
  async function watchToggle(key) {
    const t = findTask(key); const on = !(t && t.watching);
    const r = await api(on ? 'PUT' : 'DELETE', `/api/tasks/${encodeURIComponent(key)}/watch`).catch(() => null);
    if (!r || !r.ok) return toast(said(r, 'That couldn’t be changed.'));
    await after(key, r.d.task); toast(on ? 'You’ll hear about every change' : 'You won’t hear about this task any more');
  }
  async function addSubtask(key, title) {
    const r = await api('POST', '/api/tasks', { title, parentKey: key }).catch(() => null);
    if (!r || !r.ok) return toast(said(r, 'The sub-task couldn’t be created.'));
    await after(key); toast(`Added ${r.d.task.key}`);
  }
  async function toggleChecklist(key, idx) {
    const t = findTask(key); if (!t) return;
    const next = toggleCheck(t.body, idx); if (next === t.body) return;
    fresh({ ...t, body: next });
    patchTask(key, { body: next }, null, { undo: false });
  }
  async function editComment(key, id, body) {
    const r = await api('PATCH', `/api/tasks/${encodeURIComponent(key)}/comments/${encodeURIComponent(id)}`, { body }).catch(() => null);
    if (!r || !r.ok) return toast(said(r, 'The comment couldn’t be saved.'));
    T.editComment = null; await after(key, r.d.task);
  }
  async function removeComment(key, id) {
    if (!(await D().confirm({ title: 'Remove this comment?', body: 'Its words are removed for everyone. The thread shows that a comment was removed.', action: 'Remove comment' }))) return;
    const r = await api('DELETE', `/api/tasks/${encodeURIComponent(key)}/comments/${encodeURIComponent(id)}`).catch(() => null);
    if (!r || !r.ok) return toast(said(r, 'It couldn’t be removed.'));
    await after(key, r.d.task); toast('Comment removed');
  }
  /** Upload images to a task. Returns the attachments that were added, in order. */
  async function uploadFiles(key, files, { quiet = false } = {}) {
    const imgs = [...files].filter((f) => /^image\/(png|jpeg|gif|webp)$/.test(f.type));
    if (!imgs.length) { toast('Only PNG, JPEG, GIF and WebP images can be added'); return []; }
    const ok = imgs.filter((f) => f.size <= MAX_IMG), big = imgs.length - ok.length;
    if (big) toast(`${big} image${big > 1 ? 's are' : ' is'} over 8 MB and ${big > 1 ? 'were' : 'was'} skipped`);
    if (!ok.length) return [];
    if (!quiet) toast(ok.length > 1 ? `Uploading ${ok.length} images…` : 'Uploading the image…');
    let last = null; const added = [];
    for (const f of ok) {
      const headers = { 'content-type': 'application/octet-stream', 'x-xeno-surface': 'xeno-web' }; const c = P.csrf && P.csrf(); if (c) headers['x-xeno-csrf'] = c;
      const name = f.name && f.name !== 'image.png' ? f.name : `pasted-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.${f.type.split('/')[1]}`;
      const res = await fetch(`/api/tasks/${encodeURIComponent(key)}/attachments?name=${encodeURIComponent(name)}`, { method: 'POST', credentials: 'same-origin', headers, body: f }).catch(() => null);
      const d = res ? await res.json().catch(() => ({})) : {};
      if (res && res.ok && d.task) { const was = new Set((last || findTask(key) || {}).attachments?.map((a) => a.id) || []); last = d.task; const a = d.task.attachments.filter((x) => !was.has(x.id)).at(-1) || d.task.attachments.at(-1); if (a) added.push(a); }
      else toast(d.error || 'An image couldn’t be added.');
    }
    if (last) { await after(key, last); if (!quiet) toast(added.length > 1 ? 'Images added' : 'Image added'); }
    return added;
  }
  const pickFiles = () => new Promise((res) => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/png,image/jpeg,image/gif,image/webp'; inp.multiple = true; inp.onchange = () => res([...inp.files]); inp.click(); });
  const chooseFiles = async (key) => { const f = await pickFiles(); if (f.length) uploadFiles(key, f); };
  /** Images pasted or dropped into an editor: uploaded to the task, then placed at the cursor as markdown. */
  async function imagesIntoEditor(key, ta, files) {
    const marker = `![uploading…]()`; insertAt(ta, marker);
    const added = await uploadFiles(key, files, { quiet: true });
    const at = ta.value.indexOf(marker);
    const md_ = added.map((a) => `![${a.filename.replace(/[\[\]]/g, '')}](attachment:${a.id})`).join('\n');
    if (at >= 0) { ta.setRangeText(md_, at, at + marker.length, 'end'); ta.dispatchEvent(new Event('input', { bubbles: true })); }
    if (added.length) toast(added.length > 1 ? 'Images added' : 'Image added');
  }
  async function unattach(key, id) {
    const r = await api('DELETE', `/api/tasks/${encodeURIComponent(key)}/attachments/${encodeURIComponent(id)}`).catch(() => null);
    if (!r || !r.ok) return toast(said(r, 'It couldn’t be removed.'));
    await after(key, r.d.task); toast('Image removed');
  }

  // a handoff brief for an agent CLI: everything needed to do the task, as markdown, on the clipboard
  async function copyPrompt(key, { plain = false } = {}) {
    let t = T.task.get(key);
    if (!t || t.missing || !t.events) { await loadTask(key); t = T.task.get(key); }
    if (!t || t.missing) return toast('The task couldn’t be loaded');
    if (t.can && t.can.work === false) return toast('Take this task or ask to be assigned to work on it.');
    let hand = null;
    if (!plain && t.can && t.can.work) {
      const res = await api('POST', `/api/tasks/${encodeURIComponent(key)}/handoff`).catch(() => null);
      if (res && res.ok) { hand = res.d; fresh(res.d.task); t = { ...t, ...res.d.task, events: res.d.task.events || t.events }; patch(); }
    }
    const site = location.origin, link = window.XENO_ADDR.url(`#/${t.area || 'overview'}/g/tasks/${t.key}`);
    const abs = (s) => String(s || '').replace(/\(attachment:([0-9a-f-]{36})\)/gi, (_, id) => `(${site}${imgUrl(t.key, id)})`);
    const who = (p) => (p ? `${p.name}${p.kind === 'agent' ? ' (agent)' : ''}` : 'nobody');
    const open = [], done = [];
    { let inCode = false; for (const l of String(t.body || '').split('\n')) { if (/^```/.test(l)) inCode = !inCode; else if (!inCode) { const m = CHECK.exec(l); if (m) (m[2] === ' ' ? open : done).push(m[3]); } } }
    const comments = (t.events || []).filter((e) => e.kind === 'comment' && !e.removed && e.note).slice(-10);
    const lines = [
      `# ${t.key}: ${t.title}`, '',
      `You are picking up a task from XENO Tasks. Do the work it describes, verify it, then report back as described at the end.`, '',
      '## The task',
      `- **Key:** ${t.key} — ${link}`,
      `- **Status:** ${LABEL[t.status]} · **Type:** ${(KIND[t.kind] || KIND.task)[1]} · **Priority:** ${PRI[t.priority]}${t.dueAt ? ` · **Due:** ${new Date(t.dueAt).toISOString().slice(0, 10)}` : ''}`,
      `- **Where:** ${t.project ? `project “${t.project.name}”` : 'personal task'}, area ${t.area ? P.areaName(t.area) : 'Overview'}`,
      `- **Reported by:** ${who(t.reporter)} · **Assignee:** ${who(t.assignee)} · **Reviewer:** ${who(t.reviewer)}${t.reviewRequired ? ' (review required)' : ''}`,
      ...((t.labels || []).length ? [`- **Labels:** ${t.labels.join(', ')}`] : []),
      ...(t.parent ? [`- **Part of:** ${t.parent.key} — ${t.parent.title}`] : []),
      ...((t.links || []).length ? [`- **Linked:** ${t.links.map((l) => `${l.label} ${l.task.key} (${l.task.title}, ${LABEL[l.task.status]})`).join('; ')}`] : []),
      '', '## Description', t.body ? abs(t.body) : '_No description was written. Ask for one if the title is not enough._',
      ...((t.children || []).length ? ['', '## Sub-tasks', ...t.children.map((c) => `- [${CLOSED.includes(c.status) ? 'x' : ' '}] ${c.key} — ${c.title} (${LABEL[c.status]})`)] : []),
      ...((t.attachments || []).length ? ['', '## Images', ...t.attachments.map((a) => `- ${a.filename}: ${site}${imgUrl(t.key, a.id)}`), '_Opening these needs a signed-in XENO session._'] : []),
      ...(comments.length ? ['', '## Discussion so far', ...comments.map((e) => `- **${e.actor ? e.actor.name : 'Someone'}** (${new Date(e.at).toISOString().slice(0, 10)}): ${abs(e.note).replace(/\n+/g, ' ')}`)] : []),
      '', '## Done means',
      ...(open.length ? open.map((x) => `- [ ] ${x}`) : ['- What the description asks for works, and you have checked it yourself.']),
      ...(done.length ? [`- (already done: ${done.join('; ')})`] : []),
      ...(t.reviewRequired && t.reviewer ? [`- It goes to ${who(t.reviewer)} for review. You do not mark it done yourself.`] : []),
      '', '## When you finish',
      hand ? `Post your report (what you changed, how you verified it, anything left open) as a comment on ${t.key}, then move it to In review. While you work, show what you are doing as activity; if you need a decision, send an \`ask\` and wait for the reply. Your credential below does all of this.`
        : `Report: what you changed, how you verified it, and anything left open. Post that report as a comment on ${t.key} (${link})${t.reviewRequired ? ' and move it to In review' : ''}.`,
      ...(hand ? ['', connectText(hand.token, t.key)] : []),
    ];
    await window.XCM.H.copy(lines.join('\n'), hand ? `Copied — ${t.key} is handed to ${hand.agent.name}, with a credential for this task only` : `Copied ${t.key} as an agent prompt`);
  }

  // several at once
  const selected = () => [...T.sel].map(findTask).filter(Boolean);
  async function bulk(what, anchor) {
    const ts = selected(); if (!ts.length) return;
    const r = anchor.getBoundingClientRect(), at = { x: r.left, y: r.top - 8, opener: anchor };
    const run = async (label, fn) => { let ok = 0, no = 0; for (const t of ts) { (await fn(t)) ? ok++ : no++; } T.sel.clear(); patch(); toast(no ? `${label}: ${ok} done, ${no} not allowed` : `${label}: ${ok} done`); };
    const asPatch = async (t, body) => { const res = await api('PATCH', `/api/tasks/${encodeURIComponent(t.key)}`, body).catch(() => null); if (res && res.ok) { fresh(res.d.task); return true; } return false; };
    if (what === 'move') {
      const opts = [...new Set(ts.flatMap((t) => (t.can && t.can.moves) || []))];
      if (!opts.length) return toast('None of these can be moved by you');
      window.XCM?.show([opts.map((m) => ({ label: `${LABEL[m]}${ts.every((t) => t.can.moves.includes(m)) ? '' : ' (where allowed)'}`, run: () => run(`Moved to ${LABEL[m]}`, async (t) => { if (!t.can.moves.includes(m) || m === 'blocked' || m === 'wont_do') return false; const res = await api('POST', `/api/tasks/${encodeURIComponent(t.key)}/transition`, { to: m, from: t.status }).catch(() => null); if (res && res.ok) { fresh(res.d.task); return true; } return false; }).then(() => after(ts[0].key)) }))], at);
    } else if (what === 'priority') {
      window.XCM?.show([PRI_ORDER.map((p) => ({ label: PRI[p], run: () => run(`Priority ${PRI[p]}`, (t) => asPatch(t, { priority: p })) }))], at);
    } else if (what === 'assign') {
      const list = await people(ts[0].project ? ts[0].project.id : null);
      window.XCM?.show([[{ label: 'Unassigned', icon: 'x', run: () => run('Unassigned', (t) => asPatch(t, { assigneeId: null })) }, ...list.filter((p) => !p.needsShare).map((p) => ({ label: p.name + (p.me ? ' (me)' : '') + (p.kind === 'agent' ? ' · agent' : ''), icon: p.kind === 'agent' ? 'bot' : 'user', run: () => run(`Assigned to ${p.name}`, (t) => asPatch(t, { assigneeId: p.id })) }))]], at);
    } else if (what === 'delete') {
      if (!(await D().confirm({ title: `Delete ${ts.length} task${ts.length > 1 ? 's' : ''}?`, body: `${ts.map((t) => `<b>${esc(t.key)}</b>`).join(', ')} disappear from every board. Each can be restored, and their history is kept.`, action: 'Delete' }))) return;
      const done = []; let no = 0;
      for (const t of ts) { if (await remove(t.key, { confirm: false })) done.push(t.key); else no++; }
      T.sel.clear(); patch();
      if (done.length) hist(`Deleted ${done.length} task${done.length > 1 ? 's' : ''}`, async () => { for (const k of done) await restore(k); });
      if (no) toast(`${no} couldn’t be deleted by you`);
    }
  }

  // ───────────────────────── menus
  function assignItems(t, field) {
    const cached = T.people.get(pkey(t)), current = t[field] ? t[field].id : null;
    const set = (id) => (field === 'assignee' ? patchTask(t.key, { assigneeId: id }, id ? 'Assigned' : 'Unassigned') : patchTask(t.key, { reviewerId: id, reviewRequired: !!id }, id ? 'Reviewer set' : 'Review removed'));
    if (!cached) { people(t.project ? t.project.id : null).then(() => { if (T.people.has(pkey(t))) window.XCM?.refresh?.(); }); return [{ label: 'Loading people…', disabled: 'Loading' }]; }
    const mineIt = t.assignee && t.assignee.id === me();
    if (field === 'assignee' && !(t.can && t.can.edit)) return mineIt ? [{ label: 'Unassign me', icon: 'x', run: () => set(null) }] : [];
    const list = cached.filter((p) => !(field === 'reviewer' && t.assignee && p.id === t.assignee.id));
    return [{ label: field === 'assignee' ? 'Unassigned' : 'No review', icon: 'x', checked: !current, run: () => set(null) },
      ...list.map((p) => ({ label: p.name + (p.me ? ' (you)' : ''), icon: p.kind === 'agent' ? 'bot' : 'user', checked: p.id === current, ...(p.needsShare ? { disabled: 'Share the project with this agent first' } : { run: () => set(p.id) }) }))];
  }
  function menuFor(key) {
    const t = findTask(key); if (!t) return [[{ label: 'Open', icon: 'open', run: () => go(key) }]];
    const can = t.can || { moves: [] }, H2 = window.XCM.H, hash = `#/${P.area() || 'overview'}/g/tasks/${key}`;
    const mineIt = !!(t.assignee && t.assignee.id === me()), editAny = can.edit || mineIt, mayWork = !!can.work;
    if (!T.people.has(pkey(t))) people(t.project ? t.project.id : null);
    // Grouped by what the person is doing — open it, work it, change it, share it, remove it — and only the
    // actions THIS person can take. The list was twenty-one items with six of them greyed out; a greyed item
    // still costs a read, and the rule it hides is already shown where it applies (the task page's hint).
    const open = !CLOSED.includes(t.status);
    const work = [
      (can.take !== undefined ? can.take : !t.assignee && open) ? { label: 'Take it', icon: 'user', run: () => claim(key) } : null,
      !mayWork && t.assignee && open && !mineIt && !(t.reviewer && t.reviewer.id === me()) ? { label: 'Ask to be assigned', icon: 'user', run: () => askAssign(key) } : null,
      can.moves.length ? { label: 'Move to', icon: 'flow', sub: can.moves.map((m) => ({ label: LABEL[m], run: () => move(key, m, t.status) })) } : null,
      // Built when the submenu OPENS, not when the menu opens: the people request (started above) has
      // landed by then. Building it here froze "Loading people…" into the submenu for good.
      editAny ? { label: 'Assign to', icon: 'people', sub: () => assignItems(t, 'assignee') } : null,
      can.edit ? { label: 'Reviewer', icon: 'check', sub: () => assignItems(t, 'reviewer') } : null,
      can.edit ? { label: 'Priority', icon: 'up', sub: PRI_ORDER.map((p) => ({ label: PRI[p], checked: t.priority === p, run: () => patchTask(key, { priority: p }, 'Priority set') })) } : null,
    ];
    const change = [
      can.edit ? { label: 'Rename', icon: 'edit', key: 'F2', kbd: 'F2', run: () => rename(key) } : null,
      mayWork ? { label: 'Add sub-task', icon: 'layers', run: () => newTask(t.project ? t.project.id : null, { parentKey: key }) } : null,
      t.canLink !== false && mayWork ? { label: 'Link a task…', icon: 'share', run: () => { if (!T.task.get(key)) loadTask(key).then(() => addLink(key)); else addLink(key); } } : null,
      can.attach ? { label: 'Add images…', icon: 'image', run: () => chooseFiles(key) } : null,
    ];
    const share = [
      mayWork ? { label: 'Hand to an agent', icon: 'bot', run: () => copyPrompt(key) } : null,
      { label: 'Copy', icon: 'copy', sub: [
        { label: 'Link', icon: 'share', run: () => H2.copyLink(hash) },
        { label: 'Key  ' + key, icon: 'hash', run: () => H2.copy(key, 'Key copied') },
        ...(mayWork ? [{ label: 'Brief', icon: 'doc', run: () => copyPrompt(key, { plain: true }) }] : []),
      ] },
    ];
    return [
      [{ label: 'Open', icon: 'open', key: 'Enter', kbd: '↵', run: () => go(key) }, { label: 'Open in new window', icon: 'hub', run: () => H2.openWindow(hash) }],
      work, change, share,
      [{ label: T.sel.has(key) ? 'Deselect' : 'Select', icon: 'check', key: 'x', kbd: 'X', run: () => { T.sel.has(key) ? T.sel.delete(key) : T.sel.add(key); patch(); } }],
      can.delete ? [{ label: 'Delete task', icon: 'trash', danger: true, key: 'Delete', kbd: 'Del', run: () => remove(key) }] : [],
    ].map((section) => section.filter(Boolean)).filter((section) => section.length);
  }
  if (window.XCM) window.XCM.register({ id: 'tasks', priority: 5, sel: '[data-tk-card], [data-tk-rowkey], [data-tk-root^="task:"]', build: (n) => menuFor(n.dataset.tkCard || n.dataset.tkRowkey || n.dataset.tkRoot.slice(5)) });
  function propMenu(key, field, anchor) {
    const t = findTask(key); if (!t) return;
    const withPeople = async (fn) => { const list = await people(t.project ? t.project.id : null); if (document.body.contains(anchor)) fn(list); };
    if (field === 'status') return pick({ anchor, placeholder: 'Change status…', items: pickStatus(t), onPick: (it) => { if (it.id !== t.status) move(key, it.id, t.status); } });
    if (field === 'priority') return pick({ anchor, placeholder: 'Set priority…', items: pickPriority(t.priority), onPick: (it) => patchTask(key, { priority: it.id }, 'Priority set') });
    if (field === 'kind') return pick({ anchor, placeholder: 'Change type…', items: pickKind(t.kind), onPick: (it) => patchTask(key, { kind: it.id }, 'Type set') });
    if (field === 'assignee') return withPeople((list) => {
      if (!(t.can && t.can.edit)) return pick({ anchor, search: false, items: [{ id: '', label: 'Unassign me', lead: ic('x') }], onPick: () => patchTask(key, { assigneeId: null }, 'Unassigned') });
      pick({ anchor, placeholder: 'Assign to…', items: pickPeople(list, t.assignee && t.assignee.id, { noneLabel: 'Unassigned' }), onPick: (it) => patchTask(key, { assigneeId: it.id || null }, it.id ? `Assigned to ${it.label.replace(' (you)', '')}` : 'Unassigned') });
    });
    if (field === 'reviewer') return withPeople((list) => pick({ anchor, placeholder: 'Who reviews it…', items: pickPeople(list, t.reviewer && t.reviewer.id, { noneLabel: 'No review', exclude: t.assignee && t.assignee.id }), footer: 'The reviewer accepts the work. The assignee can’t review their own task.', onPick: (it) => patchTask(key, { reviewerId: it.id || null, reviewRequired: !!it.id }, it.id ? 'Reviewer set' : 'Review removed') }));
    if (field === 'due') return pickDue(anchor, t.dueAt, (iso) => patchTask(key, { dueAt: iso }, iso ? 'Due date set' : 'Due date cleared'));
    if (field === 'folders') {
      // each pick links or unlinks at once (taskFolders.js): access follows whoever works the task
      const before = new Map((t.folders || []).map((f) => [f.id, f]));
      return pickFolders(anchor, t.folders || [], async (list) => {
        const now = new Set(list.map((f) => f.id));
        for (const f of list) if (!before.has(f.id)) { const r = await api('POST', `/api/tasks/${encodeURIComponent(key)}/folders`, { folderId: f.id, role: 'viewer' }).catch(() => null); if (!r || !r.ok) toast(said(r, `“${f.name}” couldn’t be added`)); else before.set(f.id, f); }
        for (const [id, f] of [...before]) if (!now.has(id)) { const r = await api('DELETE', `/api/tasks/${encodeURIComponent(key)}/folders/${encodeURIComponent(id)}`).catch(() => null); if (!r || !r.ok) toast(said(r, `“${f.name}” couldn’t be removed`)); else before.delete(id); }
        T.task.delete(key); loadTask(key);
      });
    }
    if (field === 'labels') {
      let cur = [...(t.labels || [])], changed = false;
      const save = () => { if (changed) patchTask(key, { labels: cur }, 'Labels saved'); changed = false; };
      return pick({ anchor, multi: true, placeholder: 'Add or create labels…', items: pickLabels(cur), footer: 'Enter adds · Esc closes', onCreate: (v, sel) => { cur = sel.map((x) => x.id); changed = true; }, onPick: (_, sel) => { cur = sel.map((x) => x.id); changed = true; }, onClose: save });
    }
    if (field === 'parent') return pickParent(key);
    if (field === 'delegate') return withPeople((list) => {
      const agents = list.filter((p) => p.kind === 'agent');
      const items = [{ id: '', label: 'No agent', lead: `<span class="tk-face tk-face--none tk-face--sm">${ic('bot')}</span>`, checked: !t.delegate }, ...agents.map((p) => ({ id: p.id, label: p.name, sub: p.needsShare ? 'Not on this project yet' : '@' + (p.username || 'agent'), lead: face(p, true), checked: !!(t.delegate && t.delegate.id === p.id), ...(p.needsShare ? { disabled: 'Share the project with this agent first' } : {}) }))];
      pick({ anchor, placeholder: 'Delegate to an agent…', items, footer: agents.length ? 'The agent does the work; the assignee stays accountable.' : 'No agents yet — create one under Tasks › Agents.', onPick: (it) => delegate(key, it.id || null) });
    });
  }
  async function delegate(key, agentId) {
    const res = await api('POST', `/api/tasks/${encodeURIComponent(key)}/delegate`, { agentId }).catch(() => null);
    if (!res || !res.ok) return toast(said(res, 'It couldn’t be delegated.'));
    await after(key, res.d.task); toast(agentId ? `Delegated to ${res.d.task.delegate ? res.d.task.delegate.name : 'the agent'}` : 'Agent removed');
  }

  // ───────────────────────── the New task window (the platform's plate construction, MODES SPEC §7f)
  async function newTask(projectId, preset = {}) {
    if (document.querySelector('.xd [data-tk-new]')) return;
    const here = P.area(), projects = ((window.XENO_PG_PROJECTS || {}).items || []).filter((p) => p.id && p.status !== 'archived' && (!here || p.area === here));
    const divisions = ((window.XENO_HOME_LIVE?.snapshot?.()?.divisions) || []).filter((d) => d && d.id);
    const initProj = projectId ? projects.find((p) => p.id === projectId) : null;
    const N = { kind: 'task', priority: 'none', assignee: null, reviewer: null, dueAt: null, labels: [], divisionId: (preset.divisionId || (initProj && initProj.divisionId) || null), projectId: projectId || null, parentKey: preset.parentKey || null, files: [], seq: 0, folders: [] };
    const parentT = N.parentKey ? findTask(N.parentKey) : null;
    if (parentT) N.projectId = parentT.project ? parentT.project.id : null;
    const divName = () => (N.divisionId ? ((divisions.find((d) => String(d.id) === String(N.divisionId)) || {}).name || 'Division') : 'Any division');
    const projName = () => (N.projectId ? ((projects.find((p) => p.id === N.projectId) || {}).realName || (projects.find((p) => p.id === N.projectId) || {}).name || (parentT && parentT.project && parentT.project.name) || 'Project') : 'Personal');
    // the properties column: the task page's own rows, so a task looks the same before and after it exists
    const row = (id, label, value, set) => `<div class="tk-prop"><span class="tk-prop-l">${label}</span><button type="button" class="tk-prop-v${set ? '' : ' tk-prop-v--unset'}" data-n-chip="${id}">${value}</button></div>`;
    const none = (s) => `<span class="tk-dim">${s}</span>`;
    const who = (p) => (p ? `${face(p, true)}<span>${esc(p.name)}</span>` : none('Nobody'));
    const chips = () => [
      `<div class="tk-prop"><span class="tk-prop-l">Status</span><span class="tk-prop-v tk-prop-v--ro"><span class="tk-dot tk-dot--raised"></span><span>Triage</span></span></div>`,
      row('kind', 'Type', `${ic(KIND[N.kind][0])}<span>${KIND[N.kind][1]}</span>`, true),
      row('priority', 'Priority', priChip(N.priority), N.priority !== 'none'),
      row('assignee', 'Assignee', who(N.assignee), !!N.assignee),
      row('reviewer', 'Reviewer', N.reviewer ? who(N.reviewer) + '<small class="tk-req">required</small>' : none('No review'), !!N.reviewer),
      row('due', 'Due date', N.dueAt ? `<span>${esc(new Date(N.dueAt).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }))}</span>` : none('None'), !!N.dueAt),
      row('labels', 'Labels', N.labels.length ? N.labels.map((l) => `<small class="tk-chip">${esc(l)}</small>`).join('') : none('None'), N.labels.length > 0),
      // the Storage folders its work lives in: whoever works the task can open them (taskFolders.js). Type # in the description too.
      row('folders', 'Folders', N.folders.length ? N.folders.map((f) => `<small class="tk-chip tk-chip--folder">${ic('folder')}${esc(f.name)}${f.role === 'editor' ? '<i class="tk-dim"> · can add</i>' : ''}</small>`).join('') : none('None — type # to add'), N.folders.length > 0),
      '<div class="tk-props-sep"></div>',
      (!parentT && divisions.length) ? row('division', 'Division', `${ic('building')}<span>${esc(divName())}</span>`, !!N.divisionId) : '',
      parentT ? `<div class="tk-prop"><span class="tk-prop-l">Parent</span><span class="tk-prop-v tk-prop-v--ro">${esc(parentT.key)}</span></div>` : row('project', 'Project', `${ic('folder')}<span>${esc(projName())}</span>`, !!N.projectId),
      `<div class="tk-prop"><span class="tk-prop-l">Area</span><span class="tk-prop-v tk-prop-v--ro">${esc(here ? P.areaName(here) : 'Overview')}</span></div>`,
      `<div class="tk-prop"><span class="tk-prop-l">Reported by</span><span class="tk-prop-v tk-prop-v--ro">${who({ name: myName() })}</span></div>`,
    ].join('');
    const thumbs = () => N.files.map((f) => `<figure class="tk-nimg" data-n-file="${f.n}"><img src="${f.url}" alt="${esc(f.name)}"><figcaption>${esc(f.name)}</figcaption><button type="button" class="tk-img-x" data-n-unfile="${f.n}" aria-label="Remove ${esc(f.name)}">${ic('x')}</button></figure>`).join('');
    const crumb = parentT ? `<span>${esc(parentT.project ? parentT.project.name : 'Personal')}</span><i>/</i><span>${esc(parentT.key)}</span><i>/</i><b>New sub-task</b>`
      : `<span>${esc(N.projectId ? projName() : where().replace(/^every area$/, 'Overview'))}</span><i>/</i><span>Tasks</span><i>/</i><b>New task</b>`;
    const html = `<div class="tk-nw" data-tk-new>
      <header class="tk-nw-top"><nav class="tk-nw-crumb" aria-label="Where this task goes">${crumb}</nav><span class="tk-sp"></span><small class="tk-dim">It lands in Triage until someone accepts it</small><button type="button" class="tk-ib" data-xd-close aria-label="Close">${ic('x')}</button></header>
      <div class="tk-nw-body">
        <div class="tk-nw-main">
          <input class="tk-ntitle" data-n-title maxlength="300" placeholder="Task title" aria-label="Task title" autocomplete="off">
          ${editor({ keep: 'new-desc', rows: 9, placeholder: 'Add a description — what needs doing and how we’ll know it’s done. Markdown, checklists (- [ ]), @mentions. Paste or drop images.', project: N.projectId || '' })}
          <div class="tk-nimgs" data-n-imgs>${thumbs()}</div>
          <button type="button" class="tk-drop tk-nw-drop" data-n-attach>${ic('image')}<span>Drop images here, paste them, or <u>choose files</u></span><small>PNG, JPEG, GIF or WebP · up to 8 MB each</small></button>
        </div>
        <aside class="tk-props tk-nw-props" aria-label="Properties" data-n-chips>${chips()}</aside>
      </div>
      <footer class="tk-nw-foot"><small class="tk-dim"><kbd>Ctrl</kbd> <kbd>↵</kbd> create · <kbd>Esc</kbd> close</small><span class="tk-sp"></span><label class="tk-nmore"><input type="checkbox" data-n-more> Create more</label><button type="button" class="tk-btn" data-xd-close>Cancel</button><button type="button" class="tk-btn tk-btn--main" data-n-create>Create task</button></footer>
    </div>`;
    let sh = null, busy = false;
    const dlg = D().openShell({ size: 'tk-nwin', label: 'New task', html, dirty: () => !!(sh && (sh.querySelector('[data-n-title]').value.trim() || sh.querySelector('textarea').value.trim() || N.files.length)), onMount: (a) => { sh = a.sh; setTimeout(() => sh.querySelector('[data-n-title]').focus(), 30); }, onClose: () => { for (const f of N.files) URL.revokeObjectURL(f.url); } });
    const ta = () => sh.querySelector('textarea[data-tk-ed]');
    const repaintChips = () => { const was = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.nChip : null; sh.querySelector('[data-n-chips]').innerHTML = chips(); sh.querySelector('textarea[data-tk-ed]').dataset.tkMention = N.projectId || ''; const back = sh.querySelector(`[data-n-chip="${was || lastChip}"]`); if (back) back.focus(); };
    let lastChip = null;
    const addFiles = (files, inline) => {
      const ok = [...files].filter((f) => /^image\/(png|jpeg|gif|webp)$/.test(f.type) && f.size <= MAX_IMG);
      if (ok.length < files.length) toast('Only PNG, JPEG, GIF or WebP images up to 8 MB can be added');
      for (const f of ok) { const n = ++N.seq; const name = f.name && f.name !== 'image.png' ? f.name : `pasted-${n}.${f.type.split('/')[1]}`; N.files.push({ n, file: f, name, url: URL.createObjectURL(f) }); if (inline) insertAt(ta(), `![${name.replace(/[\[\]]/g, '')}](pending:${n})\n`); }
      sh.querySelector('[data-n-imgs]').innerHTML = thumbs();
    };
    const menu = async (id, el) => {
      const set = (k, v) => { N[k] = v; repaintChips(); };
      if (id === 'folders') return pickFolders(el, N.folders, (list) => { N.folders = list; repaintChips(); });
      if (id === 'kind') return pick({ anchor: el, placeholder: 'Type…', items: pickKind(N.kind), onPick: (it) => set('kind', it.id) });
      if (id === 'priority') return pick({ anchor: el, placeholder: 'Priority…', items: pickPriority(N.priority), onPick: (it) => set('priority', it.id) });
      if (id === 'due') return pickDue(el, N.dueAt, (iso) => set('dueAt', iso));
      if (id === 'division') return pick({ anchor: el, placeholder: 'Division…', items: [{ id: '', label: 'Any division', lead: ic('building'), checked: !N.divisionId }, ...divisions.map((d) => ({ id: String(d.id), label: d.name, lead: ic('building'), checked: String(N.divisionId || '') === String(d.id) }))], onPick: (it) => { N.divisionId = it.id || null; if (N.divisionId && N.projectId) { const cur = projects.find((p) => p.id === N.projectId); if (cur && cur.divisionId && String(cur.divisionId) !== String(N.divisionId)) N.projectId = null; } repaintChips(); } });
      if (id === 'project') { const scoped = N.divisionId ? projects.filter((p) => !p.divisionId || String(p.divisionId) === String(N.divisionId)) : projects; return pick({ anchor: el, placeholder: 'Project…', items: [{ id: '', label: 'Personal — just you', lead: ic('user'), checked: !N.projectId }, ...scoped.map((p) => ({ id: p.id, label: p.divisionName ? `${p.realName || p.name} · ${p.divisionName}` : (p.realName || p.name), lead: ic('folder'), checked: N.projectId === p.id }))], onPick: (it) => { N.projectId = it.id || null; const picked = projects.find((p) => p.id === N.projectId); if (picked && picked.divisionId) N.divisionId = String(picked.divisionId); N.assignee = null; N.reviewer = null; repaintChips(); } }); }
      if (id === 'labels') { let changed = false; return pick({ anchor: el, multi: true, placeholder: 'Add or create labels…', items: pickLabels(N.labels), footer: 'Enter adds · Esc closes', onCreate: (v, sel) => { N.labels = sel.map((x) => x.id); changed = true; }, onPick: (_, sel) => { N.labels = sel.map((x) => x.id); changed = true; }, onClose: () => { if (changed) repaintChips(); } }); }
      if (id === 'assignee' || id === 'reviewer') {
        const list = await people(N.projectId);
        return pick({ anchor: el, placeholder: id === 'assignee' ? 'Assign to…' : 'Who reviews it…', items: pickPeople(list, N[id] && N[id].id, { noneLabel: id === 'assignee' ? 'Unassigned' : 'No review', exclude: id === 'reviewer' && N.assignee ? N.assignee.id : null }), onPick: (it) => set(id, it.id ? list.find((p) => p.id === it.id) : null) });
      }
    };
    const create = async () => {
      if (busy) return;
      const title = sh.querySelector('[data-n-title]').value.trim(), body = ta().value;
      if (!title) { sh.querySelector('[data-n-title]').focus(); return toast('Give the task a title'); }
      busy = true; const btn = sh.querySelector('[data-n-create]'); btn.disabled = true; btn.textContent = 'Creating…';
      const chosenDiv = N.divisionId ? divisions.find((d) => String(d.id) === String(N.divisionId)) : null;
      const divTag = chosenDiv && !N.projectId ? `division:${String(chosenDiv.slug || chosenDiv.name || '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').slice(0, 28)}` : null;
      const finalLabels = divTag && !N.labels.includes(divTag) ? [...N.labels, divTag] : N.labels;
      const payload = { title, body, kind: N.kind, priority: N.priority, labels: finalLabels, ...(N.divisionId ? { divisionId: N.divisionId } : {}), ...(N.parentKey ? { parentKey: N.parentKey } : N.projectId ? { projectId: N.projectId } : { area: here }), ...(N.assignee ? { assigneeId: N.assignee.id } : {}), ...(N.reviewer ? { reviewerId: N.reviewer.id, reviewRequired: true } : {}), ...(N.dueAt ? { dueAt: N.dueAt } : {}) };
      const r = await api('POST', '/api/tasks', payload).catch(() => null);
      if (!r || !r.ok) { busy = false; btn.disabled = false; btn.textContent = 'Create task'; return toast(said(r, 'The task couldn’t be created. Nothing was saved.')); }
      const t = r.d.task; T.task.set(t.key, t);
      // link the chosen folders; a refusal is said, the task itself stays created
      for (const f of N.folders) { const fr = await api('POST', `/api/tasks/${encodeURIComponent(t.key)}/folders`, { folderId: f.id, role: f.role || 'viewer' }).catch(() => null); if (!fr || !fr.ok) toast(said(fr, `“${f.name}” couldn’t be added to ${t.key}`)); }
      if (N.folders.length) T.task.delete(t.key);
      if (N.files.length) {
        const added = await uploadFiles(t.key, N.files.map((f) => new File([f.file], f.name, { type: f.file.type })), { quiet: true });
        let nb = body; N.files.forEach((f, i) => { const a = added[i]; nb = nb.split(`(pending:${f.n})`).join(a ? `(attachment:${a.id})` : '()'); });
        if (nb !== body) await api('PATCH', `/api/tasks/${encodeURIComponent(t.key)}`, { body: nb }).catch(() => null);
        T.task.delete(t.key);
      }
      const more = sh.querySelector('[data-n-more]').checked;
      toast(`Created ${t.key}${N.files.length ? ` with ${N.files.length} image${N.files.length > 1 ? 's' : ''}` : ''}`);
      if (N.parentKey) T.task.delete(N.parentKey);
      load(); for (const id of T.byProject.keys()) loadProject(id); if (N.parentKey) loadTask(N.parentKey);
      if (more) { busy = false; btn.disabled = false; btn.textContent = 'Create task'; sh.querySelector('[data-n-title]').value = ''; ta().value = ''; for (const f of N.files) URL.revokeObjectURL(f.url); N.files = []; sh.querySelector('[data-n-imgs]').innerHTML = ''; sh.querySelector('[data-n-title]').focus(); return; }
      const fromProject = !!projectId && !N.parentKey;
      dlg.close('created');
      if (!fromProject && !N.parentKey) go(t.key);
    };
    sh.addEventListener('click', (e) => {
      const c = e.target.closest('[data-n-chip]'); if (c) { e.preventDefault(); if (toggledShut(c)) return; lastChip = c.dataset.nChip; return menu(c.dataset.nChip, c); }
      const fx = e.target.closest('[data-tk-fmt]'); if (fx) { e.preventDefault(); return format(ta(), fx.dataset.tkFmt); }
      if (e.target.closest('[data-n-attach]')) { e.preventDefault(); return pickFiles().then((f) => addFiles(f, false)); }
      const un = e.target.closest('[data-n-unfile]'); if (un) { e.preventDefault(); const n = +un.dataset.nUnfile; const f = N.files.find((x) => x.n === n); if (f) URL.revokeObjectURL(f.url); N.files = N.files.filter((x) => x.n !== n); ta().value = ta().value.split(new RegExp(`!\\[[^\\]]*\\]\\(pending:${n}\\)\\n?`)).join(''); sh.querySelector('[data-n-imgs]').innerHTML = thumbs(); return; }
      if (e.target.closest('[data-n-create]')) { e.preventDefault(); return create(); }
    });
    sh.addEventListener('tk-image-pick', () => pickFiles().then((f) => addFiles(f, true)));
    sh.addEventListener('tk-folder-pick', (e) => { const f = e.detail; if (f && !N.folders.some((x) => x.id === f.id)) { N.folders.push({ id: f.id, name: f.name, role: 'viewer' }); repaintChips(); } });
    // Ctrl+Enter creates from anywhere while this window is the top one (focus can sit on the page after a menu closes)
    const onKey = (e) => { if (PK) return; if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && document.body.contains(sh) && !window.XCM?.isOpen?.() && [...document.querySelectorAll('.xd')].at(-1) === sh.closest('.xd')) { e.preventDefault(); e.stopPropagation(); create(); } };
    document.addEventListener('keydown', onKey, true);
    new MutationObserver((_, mo) => { if (!document.body.contains(sh)) { document.removeEventListener('keydown', onKey, true); mo.disconnect(); } }).observe(document.body, { childList: true });
    sh.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.matches('[data-n-title]')) { e.preventDefault(); ta().focus(); }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'i') && e.target === ta()) { e.preventDefault(); format(ta(), e.key === 'b' ? 'bold' : 'italic'); }
    });
    sh.addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])].filter((x) => x.type.startsWith('image/')); if (f.length) { e.preventDefault(); e.stopPropagation(); addFiles(f, e.target === ta()); } });
    sh.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); sh.classList.add('tk-ndrop'); } });
    sh.addEventListener('dragleave', (e) => { if (!sh.contains(e.relatedTarget)) sh.classList.remove('tk-ndrop'); });
    sh.addEventListener('drop', (e) => { if (e.dataTransfer?.files?.length) { e.preventDefault(); e.stopPropagation(); sh.classList.remove('tk-ndrop'); addFiles(e.dataTransfer.files, e.target === ta()); } });
  }

  // ───────────────────────── keyboard
  const typing = (el) => !!el && (el.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]'));
  const inTasks = () => !!document.querySelector('#main [data-tk-root], #main [data-tk-proot]');
  function shortcuts() {
    const rows = [['C', 'New task'], ['/', 'Search the board'], ['J / K', 'Next / previous task'], ['Enter', 'Open the focused task'], ['X', 'Select the focused task'], ['Esc', 'Clear the selection · close'], ['S', 'Status (on a task)'], ['I', 'Assignee'], ['A', 'Agent'], ['P', 'Priority'], ['D', 'Due date'], ['L', 'Labels'], ['E', 'Edit the description'], ['M', 'Write a comment'], ['W', 'Watch / stop watching'], ['F2', 'Rename'], ['Ctrl+Z', 'Undo the last change']];
    D().info({ title: 'Task shortcuts', html: `<div class="tk-keys">${rows.map(([k, l]) => `<div><kbd>${esc(k)}</kbd><span>${esc(l)}</span></div>`).join('')}</div>` });
  }
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || typing(e.target) || document.querySelector('.xd') || window.XCM?.isOpen?.() || PK || !inTasks()) return;
    const k = e.key, open = document.querySelector('#main [data-tk-root^="task:"]'), key = open ? open.dataset.tkRoot.slice(5) : null;
    const fire = (fn) => { e.preventDefault(); e.stopPropagation(); fn(); };
    if (k === 'c' || k === 'C') return fire(() => { const pr = document.querySelector('#main [data-tk-proot]'); newTask(pr ? pr.dataset.tkProot : (key && findTask(key) && findTask(key).project ? findTask(key).project.id : null)); });
    if (k === '?') return fire(shortcuts);
    if (k === '/') { const s = document.querySelector('#main [data-tk-search]'); if (s) return fire(() => s.focus()); }
    if (k === 'Escape' && T.sel.size) return fire(() => { T.sel.clear(); patch(); });
    if (key) {
      const b = (f) => document.querySelector(`#main [data-tk-prop="${f}"]`);
      const map = { s: 'status', i: 'assignee', a: 'delegate', p: 'priority', d: 'due', l: 'labels' };
      if (map[k.toLowerCase()] && b(map[k.toLowerCase()])) return fire(() => b(map[k.toLowerCase()]).click());
      if (k === 'e' || k === 'E') { const t = findTask(key); if (t && t.can && t.can.edit) return fire(() => editDescription(key)); }
      if (k === 'm' || k === 'M') return fire(() => document.querySelector('#main [data-tk-comment] textarea')?.focus());
      if (k === 'w' || k === 'W') return fire(() => watchToggle(key));
    }
    const items = [...document.querySelectorAll('#main [data-tk-card], #main [data-tk-rowkey]')];
    if ((k === 'j' || k === 'k' || k === 'ArrowDown' || k === 'ArrowUp') && items.length && !key) {
      const i = items.indexOf(document.activeElement); const n = k === 'j' || k === 'ArrowDown' ? Math.min(items.length - 1, i + 1) : Math.max(0, i < 0 ? 0 : i - 1);
      return fire(() => items[n].focus());
    }
    if ((k === 'x' || k === 'X') && document.activeElement?.matches?.('[data-tk-card], [data-tk-rowkey]')) { const kk = document.activeElement.dataset.tkCard || document.activeElement.dataset.tkRowkey; return fire(() => { T.sel.has(kk) ? T.sel.delete(kk) : T.sel.add(kk); patch(); document.querySelector(`#main [data-tk-card="${CSS.escape(kk)}"], #main [data-tk-rowkey="${CSS.escape(kk)}"]`)?.focus(); }); }
  });

  // ───────────────────────── events
  // A button that opens a menu or picker toggles it: a second click closes it. The menus close themselves on any
  // outside mousedown, which runs before the click, so the opener's open state is read at pointerdown, first.
  let wasOpen = null;
  // the picker knows its own opener (an attribute can be cleared by other code); menus mark theirs with data-menu-open
  document.addEventListener('pointerdown', (e) => { const pa = PK && PK.anchor && !pickEl.hidden && PK.anchor.contains(e.target) ? PK.anchor : null; wasOpen = pa || e.target.closest?.('[data-menu-open]') || null; }, true);
  const toggledShut = (el) => { if (!el || el !== wasOpen) return false; wasOpen = null; closePick(false); try { window.XCM?.close?.(false); } catch {} el.removeAttribute('data-menu-open'); return true; };
  const ACT = {
    board: () => go(null), retry: () => { T.status = 'loading'; patch(); load(); }, 'retry-project': (id) => { T.byProject.set(id, 'loading'); patch(); loadProject(id); },
    open: (k) => go(k), new: (pid) => newTask(pid || null), rename, describe: (k) => editDescription(k), claim, 'ask-assign': (k) => askAssign(k), attach: (k) => chooseFiles(k),
    refresh: (k) => { T.task.delete(k); patch(); loadTask(k); },
    'kid-open': (k) => { T.kidOpen = k; patch(); setTimeout(() => document.querySelector(`[data-tk-kidadd="${CSS.escape(k)}"] input`)?.focus(), 0); },
    menu: (k, el) => { const r = el.getBoundingClientRect(); window.XCM?.show(menuFor(k).map((s) => s.filter(Boolean)).filter((s) => s.length), { x: r.left, y: r.bottom + 4, opener: el }); },
    prop: (arg, el) => { const [k, f] = arg.split('|'); propMenu(k, f, el); },
    move: (arg) => { const [k, to, from] = arg.split('|'); return move(k, to, from); },
    unattach: (arg) => { const [k, id] = arg.split('|'); return unattach(k, id); },
    select: (k) => { T.sel.has(k) ? T.sel.delete(k) : T.sel.add(k); patch(); }, unselect: () => { T.sel.clear(); patch(); },
    bulk: (what, el) => bulk(what, el),
    filters: (_, el) => filterMenu(el), sort: (_, el) => sortMenu(el),
    layout: (v) => { if (v === 'canvas') return go('canvas'); T.f.layout = v; saveF(); if (!document.querySelector('#main [data-tk-root="board"]')) return go(null); patch(); },
    unfilter: (arg) => { const [k, v] = arg.split('|'); if (k === 'due') T.f.due = ''; else T.f[k] = T.f[k].filter((x) => x !== v); T.viewId = null; saveF(); patch(); },
    'clear-filters': () => { T.f = { ...F0(), sort: T.f.sort, layout: T.f.layout }; T.viewId = null; saveF(); patch(); },
    'save-view': () => saveViewNow(),
    view: (id) => (T.viewId === id ? ACT['clear-filters']() : applyView(id)),
    'col-more': (k) => { const base = k.startsWith('list:') ? 25 : COL_PAGE; T.colCap.set(k, (T.colCap.get(k) || base) + 40); patch(); },
    'list-more': () => { T.listCap += 60; patch(); },
    'agent-addproj': (id, el) => agentProject('add', id, el), 'agent-rmproj': (arg) => agentProject('remove', arg),
    'link-cmd': (id) => window.XCM.H.copy(`npx @xenosystem/tasks link --project ${id}`, 'Copied — run it in the folder, then sign in from your agent CLI'),
    'copy-cmd': (i) => { const c = [...document.querySelectorAll('[data-tk-connect] code')][+i]; if (c) window.XCM.H.copy(c.textContent, 'Copied'); },
    'agent-new': () => agentAct('new'), 'agent-token': (id) => agentAct('token', id), 'agent-revoke': (id) => agentAct('revoke', id), 'agent-hook': (id) => agentAct('hook', id), 'agent-unhook': (id) => agentAct('unhook', id), 'agents-retry': () => { T.agents = undefined; patch(); },
    reply: (k) => { const c = document.querySelector(`[data-tk-keep="comment:${k}"]`); if (c) { c.scrollIntoView({ block: 'center' }); c.focus(); } },
    watch: (k) => watchToggle(k), prompt: (k) => copyPrompt(k), copylink: (k) => window.XCM.H.copyLink(`#/${P.area() || 'overview'}/g/tasks/${k}`), 'add-link': (k) => addLink(k), unlink: (arg) => { const [k, id] = arg.split('|'); return unlink(k, id); },
    check: (arg) => { const [k, i] = arg.split('|'); return toggleChecklist(k, +i); },
    'desc-cancel': () => { T.editing = null; patch(); },
    'cedit-cancel': () => { T.editComment = null; patch(); },
    cmenu: (arg, el) => { const [k, id] = arg.split('|'); const t = findTask(k); const e = t && (t.events || []).find((x) => x.id === id); const mine = e && e.actor && e.actor.id === me(); const r = el.getBoundingClientRect();
      window.XCM?.show([[mine ? { label: 'Edit comment', icon: 'edit', run: () => { T.editComment = id; patch(); setTimeout(() => document.querySelector(`[data-tk-cedit$="|${CSS.escape(id)}"] textarea`)?.focus(), 0); } } : null, { label: 'Copy text', icon: 'doc', run: () => window.XCM.H.copy(e ? e.note : '', 'Copied') }].filter(Boolean), [{ label: 'Remove comment', icon: 'trash', danger: true, run: () => removeComment(k, id) }]], { x: r.left, y: r.bottom + 4, opener: el }); },
  };
  addEventListener('contextmenu', (e) => { const v = e.target.closest?.('[data-tk-view]'); if (!v || e.shiftKey) return; e.preventDefault(); e.stopImmediatePropagation(); const id = v.dataset.tkView; window.XCM?.show([[{ label: 'Apply', run: () => applyView(id) }, { label: 'Delete view', icon: 'trash', danger: true, run: () => deleteView(id) }]], { x: e.clientX, y: e.clientY, opener: v }); }, true);
  addEventListener('click', (e) => {
    if (e.button !== 0 || e.target.closest('.xd, .xcm')) return;
    if (e.target.closest('.tk-img a, .tk-md a[href], .tk-md-imgl')) return;
    const fx = e.target.closest('#main [data-tk-fmt]'); if (fx) { e.preventDefault(); const ta = fx.closest('.tk-editor').querySelector('textarea'); if (fx.dataset.tkFmt === 'image') { const key = (ta.dataset.tkKeep || '').split(':').slice(1).join(':'); const k2 = (document.querySelector('#main [data-tk-root^="task:"]') || {}).dataset?.tkRoot?.slice(5); pickFiles().then((f) => f.length && imagesIntoEditor(k2 || key, ta, f)); } else format(ta, fx.dataset.tkFmt); return; }
    const desc = e.target.closest('[data-tk-desc]'); if (desc && !e.target.closest('a, button')) { e.preventDefault(); return editDescription(desc.dataset.tkDesc); }
    // Ctrl/Shift-click selects instead of opening (Linear, Finder)
    const sel = e.target.closest('[data-tk-card], [data-tk-rowkey]');
    if (sel && (e.ctrlKey || e.metaKey || e.shiftKey) && !e.target.closest('[data-tk="menu"]')) { e.preventDefault(); e.stopImmediatePropagation(); const k = sel.dataset.tkCard || sel.dataset.tkRowkey; T.sel.has(k) ? T.sel.delete(k) : T.sel.add(k); patch(); return; }
    const el = e.target.closest('[data-tk="menu"], [data-tk="unattach"], [data-tk="select"], [data-tk="check"], [data-tk="cmenu"], [data-tk="unlink"], .tk-md [data-tk="open"]') || e.target.closest('[data-tk]'); if (!el) return;
    const k = el.dataset.tk; if (!ACT[k]) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (toggledShut(el)) return;
    Promise.resolve(ACT[k](el.dataset.arg, el)).catch(() => toast('Something went wrong. Nothing changed.'));
  }, true);
  addEventListener('input', (e) => { const s = e.target.closest?.('#main [data-tk-search]'); if (!s) return; T.f.q = s.value; T.viewId = null; saveF(); clearTimeout(s.__t); s.__t = setTimeout(patch, 120); }, true);
  addEventListener('keydown', (e) => {
    const t = e.target;
    if (t.closest?.('[data-tk-comment] textarea') && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); t.form.requestSubmit(); return; }
    if (t.closest?.('#main .tk-editor textarea')) {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); t.form?.requestSubmit(); return; }
      if (e.key === 'Escape' && pop.hidden) { e.preventDefault(); if (t.closest('[data-tk-dedit]')) ACT['desc-cancel'](); else if (t.closest('[data-tk-cedit]')) ACT['cedit-cancel'](); return; }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'i')) { e.preventDefault(); format(t, e.key === 'b' ? 'bold' : 'italic'); return; }
    }
    if (t.matches?.('#main [data-tk-search]') && e.key === 'Escape') { e.preventDefault(); t.value = ''; T.f.q = ''; saveF(); patch(); t.blur(); return; }
    const el = t.closest?.('[data-tk][role="button"]');
    if (el && el === t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); el.click(); }
  }, true);
  addEventListener('submit', async (e) => {
    const f = e.target;
    if (f.matches('[data-tk-comment]')) {
      e.preventDefault(); e.stopImmediatePropagation();
      const ta = f.querySelector('textarea'), body = ta.value.trim(), key = f.dataset.tkComment; if (!body) { ta.focus(); return toast('Write something first'); }
      const btn = f.querySelector('[type="submit"]'); btn.disabled = true;
      const r = await api('POST', `/api/tasks/${encodeURIComponent(key)}/comments`, { body }).catch(() => null);
      btn.disabled = false;
      if (!r || !r.ok) return toast(said(r, 'The comment couldn’t be sent. Your words are still in the box.'));
      ta.value = ''; await after(key, r.d.task); return;
    }
    if (f.matches('[data-tk-dedit]')) {
      e.preventDefault(); e.stopImmediatePropagation();
      const key = f.dataset.tkDedit, v = f.querySelector('textarea').value, t = findTask(key);
      T.editing = null; if (t && v !== (t.body || '')) await patchTask(key, { body: v }, 'Description saved'); else patch(); return;
    }
    if (f.matches('[data-tk-cedit]')) { e.preventDefault(); e.stopImmediatePropagation(); const [key, id] = f.dataset.tkCedit.split('|'); const v = f.querySelector('textarea').value.trim(); if (!v) return toast('A comment can’t be empty — remove it instead'); return editComment(key, id, v); }
    if (f.matches('[data-tk-kidadd]')) { e.preventDefault(); e.stopImmediatePropagation(); const inp = f.querySelector('input'), v = inp.value.trim(); if (!v) return; inp.value = ''; return addSubtask(f.dataset.tkKidadd, v); }
  }, true);
  // images: into the editor or comment box being typed in; otherwise onto the task's gallery
  const openKey = () => { const r = document.querySelector('#main [data-tk-root^="task:"]'); const t = r && T.task.get(r.dataset.tkRoot.slice(5)); return t && !t.missing && t.can && t.can.attach ? t.key : null; };
  addEventListener('paste', (e) => {
    if (e.target.closest?.('.xd')) return;
    const key = openKey(); if (!key) return;
    const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
    if (!files.length) return;
    e.preventDefault();
    const ta = e.target.closest?.('#main .tk-editor textarea, #main [data-tk-comment] textarea');
    if (ta) imagesIntoEditor(key, ta, files); else uploadFiles(key, files);
  });
  const clearOver = () => document.querySelectorAll('.tk-col.over').forEach((c) => c.classList.remove('over'));
  addEventListener('dragover', (e) => {
    if (document.querySelector('[data-tk-dragging]')) { const col = e.target.closest?.('[data-tk-col]'); if (col) { e.preventDefault(); if (!col.classList.contains('over')) { clearOver(); col.classList.add('over'); } } return; }
    if (openKey() && [...(e.dataTransfer?.types || [])].includes('Files') && !e.target.closest?.('.xd')) { e.preventDefault(); document.querySelector('#main .tk-page')?.classList.add('tk-page--drop'); }
  });
  addEventListener('dragleave', (e) => { if (!e.relatedTarget || !document.getElementById('main')?.contains(e.relatedTarget)) { document.querySelector('#main .tk-page')?.classList.remove('tk-page--drop'); clearOver(); } });
  addEventListener('drop', (e) => {
    if (e.target.closest?.('.xd')) return;
    document.querySelector('#main .tk-page')?.classList.remove('tk-page--drop');
    const card = document.querySelector('[data-tk-dragging]');
    if (card) {
      e.preventDefault(); clearOver();
      const col = e.target.closest?.('[data-tk-col]'), key = card.dataset.tkCard, t = findTask(key);
      if (!col || !t || col.dataset.tkCol === t.status) return;
      if (!(t.can && t.can.moves.includes(col.dataset.tkCol))) return toast(t.can && t.can.moves.length ? `${key} can’t go from ${LABEL[t.status]} to ${LABEL[col.dataset.tkCol]}` : `You can’t move ${key}`);
      move(key, col.dataset.tkCol, t.status); return;
    }
    const key = openKey(); if (!key || !e.dataTransfer?.files?.length) return;
    e.preventDefault();
    const ta = e.target.closest?.('#main .tk-editor textarea, #main [data-tk-comment] textarea');
    if (ta) imagesIntoEditor(key, ta, e.dataTransfer.files); else uploadFiles(key, e.dataTransfer.files);
  });
  addEventListener('dragstart', (e) => { const c = e.target.closest?.('[data-tk-card]'); if (!c) return; c.setAttribute('data-tk-dragging', ''); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', c.dataset.tkCard); });
  addEventListener('dragend', (e) => { e.target.closest?.('[data-tk-card]')?.removeAttribute('data-tk-dragging'); clearOver(); });

  const label = (x) => { if (x === 'canvas') return 'Canvases'; if (window.XENO_CANVAS?.nameOf?.(x)) return window.XENO_CANVAS.nameOf(x); const t = findTask(x); return t && !t.missing ? `${t.key} · ${t.title}` : x; };
  window.XENO_TASKS = { served: true, people, label, route, layoutSeg, projectTab, load, sync, patch, poll, newTask, markRead, md, state: () => ({ status: T.status, area: T.area === undefined ? undefined : T.area, count: (T.list || []).length, selected: T.sel.size }) };
  Promise.resolve(P.ready).then((user) => { if (user) load(); });
})();
