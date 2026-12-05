import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';

const app = new App({ name: 'XENO Agent', version: '1.1.0' }, {});

const KANBAN_COLS = ['raised', 'todo', 'in_progress', 'blocked', 'in_review', 'done'];

const NAV_ITEMS = [
  {
    id: 'identity',
    label: 'Identity & Scope',
    group: 'Agent',
    icon: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
  },
  {
    id: 'tasks',
    label: 'Tasks Board',
    group: 'Work',
    icon: '<svg viewBox="0 0 24 24"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>',
  },
  {
    id: 'workforce',
    label: 'Workforce & Divisions',
    group: 'Org',
    icon: '<svg viewBox="0 0 24 24"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',
  },
  {
    id: 'inbox',
    label: 'Inbox & Events',
    group: 'Comms',
    icon: '<svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 8l10 6 10-6"/></svg>',
  },
  {
    id: 'canvases',
    label: 'Canvases & Skills',
    group: 'Context',
    icon: '<svg viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
  },
];

const state = {
  tab: 'identity',
  theme: 'dark',
  sidebarOpen: true,
  overview: null,
  tasksData: null,
  taskView: 'list',
  taskProject: '',
  taskStatus: '',
  taskQuery: '',
  selectedTaskKey: '',
  selectedTaskDetail: null,
  showNewTask: false,
  newTask: { title: '', body: '', priority: 'medium', kind: 'task', project: '' },
  commentText: '',
  activityText: '',
  activityKind: 'progress',
  workforceData: null,
  selectedDivisionId: '',
  selectedDivisionHome: null,
  peopleQuery: '',
  peopleKind: '',
  pendingRevokeId: '',
  inboxData: null,
  inboxUnreadOnly: false,
  canvasesData: null,
  selectedCanvasId: '',
  selectedCanvasDetail: null,
  selectedSkillId: '',
  selectedSkillDetail: null,
  oauthPendingUrl: '',
  oauthPollTimer: null,
  loading: false,
  busyKey: '',
  error: '',
  notice: '',
  caps: {},
};

const $ = (id) => document.getElementById(id);

function esc(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function shortTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toISOString().replace('T', ' ').slice(0, 16) + 'Z';
}

function extractArray(obj, keys) {
  if (Array.isArray(obj)) return obj;
  if (!obj || typeof obj !== 'object') return [];
  for (const k of keys) {
    if (Array.isArray(obj[k])) return obj[k];
  }
  return [];
}

function dotTone(status) {
  const s = String(status || 'unknown').toLowerCase();
  if (['ok', 'active', 'online', 'done', 'completed', 'approved', 'connected', 'enabled', 'live', 'wired'].includes(s)) {
    return '';
  }
  if (['in_progress', 'in_review', 'todo', 'raised', 'pending', 'running', 'high', 'medium', 'sign-in required', 'agent', 'delegation', 'mention'].includes(s)) {
    return 'warn';
  }
  return 'err';
}

function statusPill(status, toneOverride) {
  const tone = toneOverride !== undefined ? toneOverride : dotTone(status);
  return `<span class="st-pill"><span class="st-dot ${tone}"></span>${esc(status ?? 'unknown')}</span>`;
}

async function api(args) {
  const res = await app.callServerTool({ name: 'xeno_agent_app_api', arguments: args });
  if (res.isError) {
    const msg = res.structuredContent?.error || res.content?.[0]?.text || 'Request failed';
    throw new Error(msg);
  }
  if (res.structuredContent) return res.structuredContent;
  const txt = res.content?.[0]?.text;
  return txt ? JSON.parse(txt) : {};
}

function setNotice(msg) {
  state.notice = msg;
  render();
  if (msg) {
    setTimeout(() => {
      if (state.notice === msg) {
        state.notice = '';
        render();
      }
    }, 3600);
  }
}

async function attachContext(title, text) {
  if (!state.caps.updateModelContext) {
    setNotice('Attach to chat is available when opened inside a conversation.');
    return;
  }
  await app.updateModelContext({
    content: [{ type: 'text', text: `[XENO Agent — ${title}]\n${text}` }],
  });
  setNotice(`Attached "${title}" to your next message.`);
}

async function sendToChat(text) {
  if (!state.caps.message) {
    setNotice('Work on in Chat is available when opened inside a conversation.');
    return;
  }
  await app.sendMessage({
    role: 'user',
    content: [{ type: 'text', text }],
  });
  setNotice('Sent task prompt to conversation.');
}

async function openExternalUrl(url) {
  if (!url) return;
  try {
    if (typeof app.openLink === 'function') {
      await app.openLink({ url });
      return;
    }
  } catch {
    // fallback
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

function getAllTasks() {
  const src = state.tasksData?.tasks ?? state.overview?.tasks;
  return extractArray(src, ['tasks', 'items', 'data']);
}

function getAllProjects() {
  const src = state.tasksData?.projects ?? state.overview?.projects;
  return extractArray(src, ['projects', 'items', 'data']);
}

function getAllDivisions() {
  const src = state.workforceData?.divisions ?? state.overview?.divisions;
  return extractArray(src, ['divisions', 'items', 'data']);
}

function getAllInbox() {
  const src = state.inboxData?.inbox ?? state.overview?.inbox;
  return extractArray(src, ['notifications', 'items', 'inbox', 'data']);
}

function getUnreadCount() {
  return getAllInbox().filter((n) => n && (n.unread === true || n.read === false || !n.readAt)).length;
}

function getFilteredTasks() {
  const list = getAllTasks();
  const q = state.taskQuery.trim().toLowerCase();
  return list.filter((t) => {
    if (!t) return false;
    const st = String(t.status || t.state || '').toLowerCase();
    const proj = String(t.project?.slug || t.project?.key || t.project || '').toLowerCase();
    if (state.taskStatus && st !== state.taskStatus.toLowerCase()) return false;
    if (state.taskProject && proj !== state.taskProject.toLowerCase()) return false;
    if (q) {
      const hay = `${t.key || ''} ${t.title || ''} ${t.body || t.description || ''} ${t.assignee?.name || t.assignee || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

async function loadOverview() {
  state.loading = true;
  state.error = '';
  render();
  try {
    state.overview = await api({ op: 'overview' });
    if (state.overview?.auth?.authenticated && !state.tasksData) {
      state.tasksData = {
        tasks: state.overview.tasks,
        projects: state.overview.projects,
        events: null,
      };
    }
  } catch (e) {
    state.error = e.message;
  } finally {
    state.loading = false;
    render();
  }
}

async function loadTasks() {
  if (!state.overview?.auth?.authenticated) return;
  state.loading = true;
  state.error = '';
  render();
  try {
    state.tasksData = await api({
      op: 'tasks_list',
      project: state.taskProject || undefined,
      status: state.taskStatus || undefined,
    });
  } catch (e) {
    state.error = e.message;
  } finally {
    state.loading = false;
    render();
  }
}

async function selectTask(key) {
  state.selectedTaskKey = key;
  state.selectedTaskDetail = null;
  state.busyKey = `task:${key}`;
  render();
  try {
    const res = await api({ op: 'task_get', key });
    state.selectedTaskDetail = res.task?.task || res.task || null;
  } catch (e) {
    state.error = e.message;
  } finally {
    state.busyKey = '';
    render();
  }
}

async function claimTask(key) {
  state.busyKey = `claim:${key}`;
  render();
  try {
    await api({ op: 'task_claim', key });
    setNotice(`Claimed ${key}.`);
    await loadTasks();
    if (state.selectedTaskKey === key) await selectTask(key);
  } catch (e) {
    state.error = e.message;
  } finally {
    state.busyKey = '';
    render();
  }
}

async function moveTask(key, to) {
  state.busyKey = `move:${key}`;
  render();
  try {
    await api({ op: 'task_move', key, to });
    setNotice(`Moved ${key} → ${to}.`);
    await loadTasks();
    if (state.selectedTaskKey === key) await selectTask(key);
  } catch (e) {
    state.error = e.message;
  } finally {
    state.busyKey = '';
    render();
  }
}

async function submitComment() {
  const key = state.selectedTaskKey;
  const body = state.commentText.trim();
  if (!key || !body) return;
  state.busyKey = 'comment';
  render();
  try {
    await api({ op: 'task_comment', key, body });
    state.commentText = '';
    setNotice(`Comment added to ${key}.`);
    await selectTask(key);
  } catch (e) {
    state.error = e.message;
  } finally {
    state.busyKey = '';
    render();
  }
}

async function submitActivity() {
  const key = state.selectedTaskKey;
  const body = state.activityText.trim();
  if (!key || !body) return;
  state.busyKey = 'activity';
  render();
  try {
    await api({ op: 'task_activity', key, kind: state.activityKind, body });
    state.activityText = '';
    setNotice(`Activity reported on ${key}.`);
    await selectTask(key);
  } catch (e) {
    state.error = e.message;
  } finally {
    state.busyKey = '';
    render();
  }
}

async function submitNewTask() {
  const title = state.newTask.title.trim();
  if (!title) return;
  state.busyKey = 'create_task';
  render();
  try {
    await api({
      op: 'task_create',
      title,
      body: state.newTask.body.trim() || undefined,
      priority: state.newTask.priority,
      kind: state.newTask.kind,
      project: state.newTask.project || state.taskProject || undefined,
    });
    state.showNewTask = false;
    state.newTask = { title: '', body: '', priority: 'medium', kind: 'task', project: '' };
    setNotice(`Created task "${title}".`);
    await loadTasks();
  } catch (e) {
    state.error = e.message;
  } finally {
    state.busyKey = '';
    render();
  }
}

async function loadWorkforce() {
  if (!state.overview?.auth?.authenticated) return;
  state.loading = true;
  state.error = '';
  render();
  try {
    state.workforceData = await api({ op: 'workforce' });
  } catch (e) {
    state.error = e.message;
  } finally {
    state.loading = false;
    render();
  }
}

async function inspectDivision(id) {
  state.selectedDivisionId = id;
  state.selectedDivisionHome = null;
  state.busyKey = `div:${id}`;
  render();
  try {
    const res = await api({ op: 'division_home', id });
    state.selectedDivisionHome = res.division || null;
  } catch (e) {
    state.error = e.message;
  } finally {
    state.busyKey = '';
    render();
  }
}

async function confirmRevokeAdmission(admissionId) {
  state.busyKey = `revoke:${admissionId}`;
  render();
  try {
    await api({ op: 'admission_revoke', admissionId, confirm: true });
    state.pendingRevokeId = '';
    setNotice(`Revoked admission ${admissionId}.`);
    await loadWorkforce();
  } catch (e) {
    state.error = e.message;
  } finally {
    state.busyKey = '';
    render();
  }
}

async function loadInbox() {
  if (!state.overview?.auth?.authenticated) return;
  state.loading = true;
  state.error = '';
  render();
  try {
    state.inboxData = await api({
      op: 'inbox_list',
      unread: state.inboxUnreadOnly || undefined,
      limit: 50,
    });
  } catch (e) {
    state.error = e.message;
  } finally {
    state.loading = false;
    render();
  }
}

async function runInboxAction(action, id) {
  state.busyKey = `inbox:${id}`;
  render();
  try {
    const payload = { op: 'inbox_action', action, ids: [id] };
    if (action === 'mark_read') payload.read = true;
    if (action === 'archive') payload.archived = true;
    if (action === 'snooze') payload.until = new Date(Date.now() + 60 * 60_000).toISOString();
    await api(payload);
    setNotice(`Inbox item updated (${action}).`);
    await loadInbox();
  } catch (e) {
    state.error = e.message;
  } finally {
    state.busyKey = '';
    render();
  }
}

async function loadCanvasesAndSkills() {
  if (!state.overview?.auth?.authenticated) return;
  state.loading = true;
  state.error = '';
  render();
  try {
    state.canvasesData = await api({
      op: 'canvases_and_skills',
      project: state.taskProject || undefined,
    });
  } catch (e) {
    state.error = e.message;
  } finally {
    state.loading = false;
    render();
  }
}

async function inspectCanvas(id) {
  state.selectedCanvasId = id;
  state.selectedCanvasDetail = null;
  state.busyKey = `canvas:${id}`;
  render();
  try {
    const res = await api({ op: 'canvas_get', canvas: id });
    state.selectedCanvasDetail = res.canvas || null;
  } catch (e) {
    state.error = e.message;
  } finally {
    state.busyKey = '';
    render();
  }
}

async function inspectSkill(slug) {
  state.selectedSkillId = slug;
  state.selectedSkillDetail = null;
  state.busyKey = `skill:${slug}`;
  render();
  try {
    const res = await api({ op: 'skill_get', skill: slug });
    state.selectedSkillDetail = res.skill || null;
  } catch (e) {
    state.error = e.message;
  } finally {
    state.busyKey = '';
    render();
  }
}

async function startOAuth() {
  state.busyKey = 'oauth';
  state.error = '';
  render();
  try {
    const res = await api({ op: 'oauth_start' });
    state.oauthPendingUrl = res.authorizeUrl || '';
    if (res.authorizeUrl) {
      await openExternalUrl(res.authorizeUrl);
      setNotice('Browser sign-in opened. Complete approval to connect.');
      if (state.oauthPollTimer) clearInterval(state.oauthPollTimer);
      state.oauthPollTimer = setInterval(async () => {
        try {
          const st = await api({ op: 'oauth_status' });
          if (st?.auth?.authenticated) {
            clearInterval(state.oauthPollTimer);
            state.oauthPollTimer = null;
            state.oauthPendingUrl = '';
            setNotice('Signed in to XENO Agent.');
            await loadOverview();
          } else if (st?.flow?.done && st?.flow?.error) {
            clearInterval(state.oauthPollTimer);
            state.oauthPollTimer = null;
            state.error = st.flow.error;
            render();
          }
        } catch {
          // keep polling
        }
      }, 2200);
    }
  } catch (e) {
    state.error = e.message;
  } finally {
    state.busyKey = '';
    render();
  }
}

async function logoutOAuth() {
  state.busyKey = 'logout';
  render();
  try {
    await api({ op: 'oauth_logout' });
    state.tasksData = null;
    state.workforceData = null;
    state.inboxData = null;
    state.canvasesData = null;
    setNotice('Signed out of local OAuth session.');
    await loadOverview();
  } catch (e) {
    state.error = e.message;
  } finally {
    state.busyKey = '';
    render();
  }
}

function switchTab(tab) {
  state.tab = tab;
  state.error = '';
  render();
  if (tab === 'identity' && !state.overview) loadOverview();
  else if (tab === 'tasks' && !state.tasksData) loadTasks();
  else if (tab === 'workforce' && !state.workforceData) loadWorkforce();
  else if (tab === 'inbox' && !state.inboxData) loadInbox();
  else if (tab === 'canvases' && !state.canvasesData) loadCanvasesAndSkills();
}

function navMeta(id) {
  const ov = state.overview;
  const authed = Boolean(ov?.auth?.authenticated);
  if (id === 'identity') {
    const ag = ov?.whoami?.agent || ov?.whoami;
    return authed ? (ag?.agentId || 'live').slice(0, 10) : 'auth';
  }
  if (id === 'tasks') {
    const open = getAllTasks().filter((t) => !['done', 'cancelled'].includes(String(t?.status || t?.state || '').toLowerCase())).length;
    return authed ? `${open} open` : '—';
  }
  if (id === 'workforce') {
    const d = getAllDivisions().length;
    return authed ? `${d} divs` : '—';
  }
  if (id === 'inbox') {
    const u = getUnreadCount();
    return authed ? (u ? `${u} new` : 'clear') : '—';
  }
  if (id === 'canvases') {
    const s = extractArray(state.canvasesData?.skills ?? ov?.skills, ['skills', 'items', 'data']).length;
    const c = extractArray(state.canvasesData?.canvases, ['canvases', 'items', 'data']).length;
    return authed ? String(s + c) : '—';
  }
  return '';
}

function renderAuthGatePanel() {
  const sg = state.overview?.setupGuidance || {};
  return `
    <div class="xeno-rp xeno-rp--warn">
      <div class="xeno-pl">
        <div class="pl-head">
          <span>Connect to XENO Agent &amp; Workforce</span>
          <small>${esc(state.overview?.mcpUrl || 'https://xenosystem.ai/api/mcp')}</small>
        </div>
        <div class="pl-pad">
          <div class="muted" style="margin-bottom:9px;">
            Zero secrets are stored in plugin config. Sign in via OAuth 2.1 PKCE or store a workspace/agent token in <span class="mono">~/.xeno-secrets</span>.
          </div>
          <div class="toolbar" style="justify-content:flex-start;margin-bottom:10px;">
            <button class="pl-btn pl-btn--primary" id="startOAuthBtn" ${state.busyKey === 'oauth' ? 'disabled' : ''}>
              ${state.busyKey === 'oauth' ? 'Starting OAuth 2.1…' : 'Sign in with XENO OAuth 2.1'}
            </button>
            ${state.oauthPendingUrl ? `<button class="pl-btn" id="reopenOAuthBtn">Re-open Browser</button>` : ''}
            <button class="pl-btn" id="recheckAuthBtn">Check Connection</button>
          </div>
          <div class="list" style="padding:0;">
            <div class="list-row"><span class="muted">Workspace Key</span><span class="mono">XENO_WORKSPACE_KEY=xwk_…</span></div>
            <div class="list-row"><span class="muted">Agent Credential</span><span class="mono">XENO_AGENT_TOKEN=xtk_…</span></div>
            <div class="list-row"><span class="muted">Secret Store</span><span>${esc(sg.secretStoreCommand || 'Save into ~/.xeno-secrets via /add-xeno-secret')}</span></div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderIdentityTab() {
  const ov = state.overview;
  if (!ov) {
    return `
      <div class="rp-kpis">
        <div class="rp-kpi"><div class="rp-kpi-l">Agent Identity <span class="st-dot warn"></span></div><div class="rp-kpi-v">Connecting…</div><div class="rp-kpi-s">xenosystem.ai/api/mcp</div></div>
        <div class="rp-kpi"><div class="rp-kpi-l">Delegated Tasks <span class="st-dot"></span></div><div class="rp-kpi-v">—</div><div class="rp-kpi-s">syncing queue</div></div>
        <div class="rp-kpi"><div class="rp-kpi-l">MCP Categories <span class="st-dot"></span></div><div class="rp-kpi-v">37 <span>live</span></div><div class="rp-kpi-s">streamable-http</div></div>
        <div class="rp-kpi"><div class="rp-kpi-l">Unread Events <span class="st-dot"></span></div><div class="rp-kpi-v">—</div><div class="rp-kpi-s">inbox &amp; mentions</div></div>
      </div>
      <div class="xeno-rp"><div class="xeno-pl"><div class="empty">Connecting to https://xenosystem.ai/api/mcp…</div></div></div>
    `;
  }

  const manifest = ov.manifest || {};
  const services = Array.isArray(manifest.services) ? manifest.services : [];
  const authed = Boolean(ov.auth?.authenticated);
  const ag = ov.whoami?.agent || ov.whoami || null;
  const catalogue = ov.catalogue;
  const enabledCats = extractArray(catalogue, ['categories', 'enabled', 'services']);
  const tasks = getAllTasks();
  const inProg = tasks.filter((t) => String(t?.status || t?.state || '').toLowerCase() === 'in_progress').length;
  const inRev = tasks.filter((t) => String(t?.status || t?.state || '').toLowerCase() === 'in_review').length;
  const openTasks = tasks.filter((t) => !['done', 'cancelled'].includes(String(t?.status || t?.state || '').toLowerCase())).length;
  const unread = getUnreadCount();
  const canAttach = Boolean(state.caps.updateModelContext);
  const canSend = Boolean(state.caps.message);

  const kpis = authed
    ? `
      <div class="rp-kpis">
        <div class="rp-kpi">
          <div class="rp-kpi-l">Agent Identity <span class="st-dot"></span></div>
          <div class="rp-kpi-v">${esc(ag?.agentId || ag?.handle || 'active')} <span>${esc(ag?.status || 'active')}</span></div>
          <div class="rp-kpi-s">${esc(ag?.division?.name || ag?.division || 'Division')} · ${esc(ag?.workspace?.name || ag?.workspace || 'XENO')}</div>
        </div>
        <div class="rp-kpi">
          <div class="rp-kpi-l">Delegated Tasks <span class="st-dot ${openTasks ? '' : 'warn'}"></span></div>
          <div class="rp-kpi-v">${openTasks} <span>open</span></div>
          <div class="rp-kpi-s">${inProg} in_progress · ${inRev} in_review</div>
        </div>
        <div class="rp-kpi">
          <div class="rp-kpi-l">MCP Categories <span class="st-dot"></span></div>
          <div class="rp-kpi-v">${esc(manifest.categoryCount ?? services.length)} <span>live</span></div>
          <div class="rp-kpi-s">${esc(manifest.toolCount ?? 0)} tools · ${esc(ov.auth.source)}</div>
        </div>
        <div class="rp-kpi">
          <div class="rp-kpi-l">Unread Events <span class="st-dot ${unread > 0 ? 'warn' : ''}"></span></div>
          <div class="rp-kpi-v">${unread} <span>new</span></div>
          <div class="rp-kpi-s">${getAllInbox().length} inbox · ${getAllProjects().length} projects</div>
        </div>
      </div>
    `
    : `
      <div class="rp-kpis">
        <div class="rp-kpi">
          <div class="rp-kpi-l">Auth Status <span class="st-dot warn"></span></div>
          <div class="rp-kpi-v">Sign-in <span>req</span></div>
          <div class="rp-kpi-s">OAuth 2.1 or ~/.xeno-secrets</div>
        </div>
        <div class="rp-kpi">
          <div class="rp-kpi-l">Upstream MCP <span class="st-dot ${manifest.ok ? '' : 'err'}"></span></div>
          <div class="rp-kpi-v">${esc(manifest.categoryCount ?? services.length)} <span>cats</span></div>
          <div class="rp-kpi-s">${esc(manifest.toolCount ?? 0)} live tools</div>
        </div>
        <div class="rp-kpi">
          <div class="rp-kpi-l">Transport <span class="st-dot"></span></div>
          <div class="rp-kpi-v">2025-06</div>
          <div class="rp-kpi-s">${esc(manifest.transport || 'streamable-http')}</div>
        </div>
        <div class="rp-kpi">
          <div class="rp-kpi-l">Wired Surface <span class="st-dot"></span></div>
          <div class="rp-kpi-v">21 <span>tools</span></div>
          <div class="rp-kpi-s">9 core MCP categories</div>
        </div>
      </div>
    `;

  const middlePanel = authed
    ? `
      <div class="xeno-rp">
        <div class="xeno-pl">
          <div class="pl-head">
            <span>Delegated Tasks Queue · XENO Tasks</span>
            <small>raised → todo → in_progress → in_review → done</small>
          </div>
          <div class="table-wrap">
            <table class="pl-table">
              <thead>
                <tr>
                  <th>Key</th>
                  <th>Status</th>
                  <th>Task</th>
                  <th class="col-opt">Project</th>
                  <th class="col-opt">Assignee</th>
                </tr>
              </thead>
              <tbody>
                ${
                  tasks.length
                    ? tasks
                        .slice(0, 6)
                        .map((t) => {
                          const key = t.key || t.id || '';
                          const isSel = state.selectedTaskKey === key;
                          return `
                            <tr class="${isSel ? 'row--selected' : ''}" data-jump-task="${esc(key)}" style="cursor:pointer;">
                              <td class="mono strong nowrap">${esc(key)}</td>
                              <td>${statusPill(t.status || t.state || 'todo')}</td>
                              <td>${esc(t.title || '(untitled)')}</td>
                              <td class="col-opt muted">${esc(t.project?.slug || t.project?.key || t.project || '—')}</td>
                              <td class="col-opt muted">${esc(t.assignee?.name || t.assignee?.handle || t.assignee || 'Unassigned')}</td>
                            </tr>
                          `;
                        })
                        .join('')
                    : `<tr><td colspan="5" class="empty">No delegated tasks in queue.</td></tr>`
                }
              </tbody>
            </table>
          </div>
        </div>
        <div class="xeno-pl">
          <div class="pl-head">
            <span>Active Session · <span class="mono">${esc(ag?.agentId || ag?.handle || ov.auth.tokenKind)}</span></span>
            <div class="row-actions">
              ${ov.auth?.source === 'oauth_cache' ? `<button class="pl-btn pl-btn--sm" id="logoutOAuthBtn">Sign Out</button>` : ''}
              <button class="pl-btn pl-btn--sm" data-tab="tasks">Open Tasks</button>
              ${canAttach ? `<button class="pl-btn pl-btn--sm" id="attachScopeBtn">Attach Scope</button>` : ''}
              ${canSend && tasks[0] ? `<button class="pl-btn pl-btn--sm" id="askChatTopTaskBtn">Ask Chat</button>` : ''}
            </div>
          </div>
          <div class="sub-grid">
            <div class="sub-cell"><span class="sub-cell-main">OAuth 2.1 + PKCE</span>${statusPill('ok', '')}</div>
            <div class="sub-cell"><span class="sub-cell-main">Workspace Scope</span>${statusPill(ag?.workspace?.slug || 'ok', '')}</div>
            <div class="sub-cell"><span class="sub-cell-main">Division Budget</span>${statusPill(ag?.budget ? `${ag.budget.spent ?? 0}/${ag.budget.limit ?? '∞'}` : 'ok', '')}</div>
            <div class="sub-cell"><span class="sub-cell-main">Tasks Linear State</span>${statusPill('ok', '')}</div>
            <div class="sub-cell"><span class="sub-cell-main">Workforce Admission</span>${statusPill('ok', '')}</div>
            <div class="sub-cell"><span class="sub-cell-main">Canvas &amp; Skills Sync</span>${statusPill('ok', '')}</div>
          </div>
        </div>
      </div>
    `
    : renderAuthGatePanel();

  const catPanel = services.length
    ? `
      <div class="xeno-rp">
        <div class="xeno-pl">
          <div class="pl-head">
            <span>Live Upstream MCP Categories (${services.length} categories · ${manifest.toolCount ?? 0} tools)</span>
            <small>Protocol ${esc((manifest.protocolVersions || ['2025-06-18'])[0])} · ${esc(manifest.transport || 'streamable-http')}</small>
          </div>
          <div class="sub-grid">
            ${services
              .map((s) => {
                const cat = s.category || s.name || s.id || 'unknown';
                const title = s.title || cat;
                const toolsCount = s.tools ?? 0;
                const isCore = ['agents', 'workforce', 'tasks', 'canvas', 'inbox', 'people', 'skills', 'places', 'projects'].includes(cat);
                const enabledItem = enabledCats.find((c) => (c?.category || c?.name || c) === cat);
                const disabledFlag = enabledItem && enabledItem.enabled === false;
                return `
                  <div class="sub-cell" title="${esc(s.description || '')}">
                    <span class="sub-cell-main"><span class="strong">${esc(title)}</span> <span class="mono dim">${esc(cat)}</span></span>
                    <span class="row-actions">
                      <span class="mono dim">${esc(toolsCount)}t</span>
                      ${disabledFlag ? `<span class="tag">off</span>` : isCore ? statusPill('wired') : s.agentsOnly ? `<span class="tag">agent</span>` : ''}
                    </span>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>
      </div>
    `
    : `<div class="xeno-rp"><div class="xeno-pl"><div class="empty">Upstream manifest unavailable: ${esc(manifest.error || 'no services')}</div></div></div>`;

  return `${kpis}${middlePanel}${catPanel}`;
}

function renderTasksTab() {
  if (!state.overview?.auth?.authenticated) return renderAuthGatePanel();

  const projects = getAllProjects();
  const filtered = getFilteredTasks();
  const canAttach = Boolean(state.caps.updateModelContext);
  const canSend = Boolean(state.caps.message);

  const toolbar = `
    <div class="xeno-rp">
      <div class="xeno-pl">
        <div class="pl-pad">
          <div class="toolbar">
            <div class="toolbar-group" style="flex:1;">
              <input class="input" id="taskQueryInput" placeholder="Search key, title, assignee…" value="${esc(state.taskQuery)}" />
              <select class="select" id="taskProjectSel">
                <option value="">All projects (${projects.length})</option>
                ${projects
                  .map((p) => {
                    const slug = p.slug || p.key || p.id || '';
                    return `<option value="${esc(slug)}" ${state.taskProject === slug ? 'selected' : ''}>${esc(p.name || slug)}</option>`;
                  })
                  .join('')}
              </select>
              <select class="select" id="taskStatusSel">
                <option value="">All states</option>
                ${KANBAN_COLS.map((st) => `<option value="${st}" ${state.taskStatus === st ? 'selected' : ''}>${st}</option>`).join('')}
              </select>
            </div>
            <div class="chip-row">
              <button class="chip ${state.taskView === 'list' ? 'chip--active' : ''}" id="viewListBtn">List</button>
              <button class="chip ${state.taskView === 'kanban' ? 'chip--active' : ''}" id="viewKanbanBtn">Kanban</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  const newTaskForm = state.showNewTask
    ? `
      <div class="xeno-rp">
        <div class="xeno-pl">
          <div class="pl-head"><span>Create New Task</span><small>tasks_create_task</small></div>
          <div class="pl-pad">
            <div class="form-grid">
              <input class="input" id="newTaskTitle" placeholder="Task title (required)" value="${esc(state.newTask.title)}" />
              <select class="select" id="newTaskPriority">
                ${['urgent', 'high', 'medium', 'low']
                  .map((p) => `<option value="${p}" ${state.newTask.priority === p ? 'selected' : ''}>${p}</option>`)
                  .join('')}
              </select>
              <select class="select" id="newTaskProject">
                <option value="">Default project</option>
                ${projects
                  .map((p) => {
                    const slug = p.slug || p.key || p.id || '';
                    return `<option value="${esc(slug)}" ${state.newTask.project === slug ? 'selected' : ''}>${esc(p.name || slug)}</option>`;
                  })
                  .join('')}
              </select>
            </div>
            <textarea class="textarea" id="newTaskBody" rows="2" placeholder="Description / acceptance criteria (optional)">${esc(state.newTask.body)}</textarea>
            <div class="toolbar" style="margin-top:8px;justify-content:flex-end;">
              <button class="pl-btn pl-btn--primary" id="submitNewTaskBtn" ${state.busyKey === 'create_task' ? 'disabled' : ''}>
                ${state.busyKey === 'create_task' ? 'Creating…' : 'Create Task'}
              </button>
            </div>
          </div>
        </div>
      </div>
    `
    : '';

  const board =
    state.taskView === 'kanban'
      ? `
        <div class="xeno-rp">
          <div class="xeno-pl">
            <div class="pl-head">
              <span>Kanban Board (${filtered.length} tasks)</span>
              <small>raised → todo → in_progress → blocked → in_review → done</small>
            </div>
            <div class="kanban-wrap">
              <div class="kanban">
                ${KANBAN_COLS.map((col) => {
                  const items = filtered.filter((t) => String(t.status || t.state || 'todo').toLowerCase() === col);
                  return `
                    <div class="kanban-col">
                      <div class="kanban-col-head">
                        <span>${esc(col.replaceAll('_', ' '))}</span>
                        <span class="mono">${items.length}</span>
                      </div>
                      <div class="kanban-cards">
                        ${
                          items.length
                            ? items
                                .map((t) => {
                                  const key = t.key || t.id || '';
                                  const active = state.selectedTaskKey === key;
                                  return `
                                    <div class="task-card ${active ? 'task-card--selected' : ''}" data-select-task="${esc(key)}">
                                      <div class="task-card-top">
                                        <span class="mono strong">${esc(key)}</span>
                                        ${t.priority ? `<span class="tag">${esc(t.priority)}</span>` : ''}
                                      </div>
                                      <div class="task-card-title">${esc(t.title || '(untitled)')}</div>
                                      <div class="task-card-foot">
                                        <span class="dim">${esc(t.assignee?.name || t.assignee?.handle || t.assignee || 'Unassigned')}</span>
                                        ${
                                          col === 'raised' || col === 'todo'
                                            ? `<button class="pl-btn pl-btn--sm" data-claim-task="${esc(key)}">Claim</button>`
                                            : ''
                                        }
                                      </div>
                                    </div>
                                  `;
                                })
                                .join('')
                            : `<div class="empty-col">Empty</div>`
                        }
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          </div>
        </div>
      `
      : `
        <div class="xeno-rp">
          <div class="xeno-pl">
            <div class="pl-head">
              <span>Tasks Queue (${filtered.length})</span>
              <small>Click any row to inspect, claim, move, or comment</small>
            </div>
            <div class="table-wrap">
              <table class="pl-table">
                <thead>
                  <tr>
                    <th>Key</th>
                    <th>Status</th>
                    <th>Title</th>
                    <th class="col-opt">Priority</th>
                    <th class="col-opt">Assignee</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${
                    filtered.length
                      ? filtered
                          .map((t) => {
                            const key = t.key || t.id || '';
                            return `
                              <tr class="${state.selectedTaskKey === key ? 'row--selected' : ''}">
                                <td class="mono strong nowrap">${esc(key)}</td>
                                <td>${statusPill(t.status || t.state || 'todo')}</td>
                                <td><a href="#" class="link" data-select-task="${esc(key)}">${esc(t.title || '(untitled)')}</a></td>
                                <td class="col-opt">${t.priority ? `<span class="tag">${esc(t.priority)}</span>` : '—'}</td>
                                <td class="col-opt muted">${esc(t.assignee?.name || t.assignee?.handle || t.assignee || 'Unassigned')}</td>
                                <td>
                                  <div class="row-actions">
                                    <button class="pl-btn pl-btn--sm" data-select-task="${esc(key)}">Inspect</button>
                                    <button class="pl-btn pl-btn--sm" data-claim-task="${esc(key)}">Claim</button>
                                  </div>
                                </td>
                              </tr>
                            `;
                          })
                          .join('')
                      : `<tr><td colspan="6" class="empty">No tasks match current filters.</td></tr>`
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;

  let detailPanel = '';
  if (state.selectedTaskKey) {
    const t =
      state.selectedTaskDetail ||
      getAllTasks().find((x) => (x.key || x.id) === state.selectedTaskKey) ||
      { key: state.selectedTaskKey };
    const key = t.key || state.selectedTaskKey;
    const curState = String(t.status || t.state || 'todo').toLowerCase();
    const comments = extractArray(t.comments, ['comments', 'items']);
    detailPanel = `
      <div class="xeno-rp">
        <div class="xeno-pl">
          <div class="pl-head">
            <span>Selected: <span class="mono">${esc(key)}</span> — ${esc(t.title || 'Loading…')}</span>
            <div class="row-actions">
              ${statusPill(curState)}
              <button class="pl-btn pl-btn--sm" id="claimSelectedBtn">Claim</button>
              ${canAttach ? `<button class="pl-btn pl-btn--sm" id="attachTaskBtn">Attach</button>` : ''}
              ${canSend ? `<button class="pl-btn pl-btn--sm pl-btn--primary" id="workTaskChatBtn">Work in Chat</button>` : ''}
              <button class="pl-btn pl-btn--sm pl-btn--ghost" id="closeTaskDetailBtn">Close</button>
            </div>
          </div>
          <div class="pl-pad">
            ${
              t.body || t.description
                ? `<pre class="pre-box">${esc(t.body || t.description)}</pre>`
                : `<div class="muted" style="margin-bottom:8px;">No description provided.</div>`
            }
            <div class="chip-row" style="margin:9px 0;">
              <span class="dim" style="font-size:11px;margin-right:3px;">Move to:</span>
              ${KANBAN_COLS.map(
                (st) =>
                  `<button class="chip ${curState === st ? 'chip--active' : ''}" data-move-to="${st}" ${curState === st ? 'disabled' : ''}>${st}</button>`,
              ).join('')}
            </div>
            <div class="split-2">
              <div>
                <div class="sub-head">Report Activity</div>
                <div class="toolbar">
                  <select class="select" id="activityKindSel">
                    ${['progress', 'milestone', 'blocker', 'artifact']
                      .map((k) => `<option value="${k}" ${state.activityKind === k ? 'selected' : ''}>${k}</option>`)
                      .join('')}
                  </select>
                  <input class="input" id="activityInput" placeholder="What changed / proof…" value="${esc(state.activityText)}" />
                  <button class="pl-btn pl-btn--sm" id="submitActivityBtn" ${state.busyKey === 'activity' ? 'disabled' : ''}>Report</button>
                </div>
              </div>
              <div>
                <div class="sub-head">Add Comment</div>
                <div class="toolbar">
                  <input class="input" id="commentInput" placeholder="Write a comment…" value="${esc(state.commentText)}" />
                  <button class="pl-btn pl-btn--sm" id="submitCommentBtn" ${state.busyKey === 'comment' ? 'disabled' : ''}>Post</button>
                </div>
              </div>
            </div>
            ${
              comments.length
                ? `
                  <div class="sub-head" style="margin-top:10px;">Recent Comments (${comments.length})</div>
                  <div class="list" style="padding:0;">
                    ${comments
                      .slice(-5)
                      .map(
                        (c) => `
                          <div class="list-row" style="flex-direction:column;align-items:stretch;gap:3px;">
                            <div class="toolbar">
                              <span class="strong">${esc(c.author?.name || c.author || 'Member')}</span>
                              <span class="mono dim" style="font-size:10.5px;">${esc(shortTime(c.createdAt || c.created_at))}</span>
                            </div>
                            <div>${esc(c.body || c.text || '')}</div>
                          </div>
                        `,
                      )
                      .join('')}
                  </div>
                `
                : ''
            }
          </div>
        </div>
      </div>
    `;
  }

  return `${toolbar}${newTaskForm}${board}${detailPanel}`;
}

function renderWorkforceTab() {
  if (!state.overview?.auth?.authenticated) return renderAuthGatePanel();
  const wf = state.workforceData;
  if (!wf) {
    return `<div class="xeno-rp"><div class="xeno-pl"><div class="empty">Loading Workforce divisions, admissions, and directory…</div></div></div>`;
  }

  const divisions = extractArray(wf.divisions, ['divisions', 'items', 'data']);
  const admissions = extractArray(wf.admissions, ['admissions', 'items', 'data']);
  const peopleAll = extractArray(wf.people, ['people', 'members', 'items', 'data']);
  const places = extractArray(wf.places, ['places', 'items', 'data']);

  const q = state.peopleQuery.trim().toLowerCase();
  const people = peopleAll.filter((p) => {
    if (!p) return false;
    const kind = String(p.kind || p.type || (p.isAgent ? 'agent' : 'human')).toLowerCase();
    if (state.peopleKind && kind !== state.peopleKind) return false;
    if (q) {
      const hay = `${p.name || ''} ${p.handle || ''} ${p.role || ''} ${p.division || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return `
    <div class="rp-kpis">
      <div class="rp-kpi"><div class="rp-kpi-l">Divisions <span class="st-dot"></span></div><div class="rp-kpi-v">${divisions.length}</div><div class="rp-kpi-s">org units</div></div>
      <div class="rp-kpi"><div class="rp-kpi-l">Run Admissions <span class="st-dot"></span></div><div class="rp-kpi-v">${admissions.length}</div><div class="rp-kpi-s">active grants</div></div>
      <div class="rp-kpi"><div class="rp-kpi-l">Humans &amp; Agents <span class="st-dot"></span></div><div class="rp-kpi-v">${peopleAll.length}</div><div class="rp-kpi-s">workspace roster</div></div>
      <div class="rp-kpi"><div class="rp-kpi-l">Workforce Places <span class="st-dot"></span></div><div class="rp-kpi-v">${places.length}</div><div class="rp-kpi-s">floors &amp; pods</div></div>
    </div>

    <div class="split-2">
      <div class="xeno-rp">
        <div class="xeno-pl">
          <div class="pl-head"><span>Divisions &amp; Teams</span><small>${divisions.length} total</small></div>
          <div class="list">
            ${
              divisions.length
                ? divisions
                    .map((d) => {
                      const id = d.id || d.divisionId || d.slug || '';
                      return `
                        <div class="list-row" style="flex-direction:column;align-items:stretch;gap:4px;">
                          <div class="toolbar">
                            <div><span class="strong">${esc(d.name || d.title || id)}</span> <span class="mono dim">${esc(d.slug || id)}</span></div>
                            <div class="row-actions">
                              ${d.status ? statusPill(d.status) : ''}
                              <button class="pl-btn pl-btn--sm" data-inspect-div="${esc(id)}">Home</button>
                            </div>
                          </div>
                          ${d.mission || d.description ? `<div class="muted" style="font-size:11.5px;">${esc(d.mission || d.description)}</div>` : ''}
                        </div>
                      `;
                    })
                    .join('')
                : `<div class="empty">${esc(wf.divisions?.error || 'No divisions found.')}</div>`
            }
          </div>
          ${
            state.selectedDivisionHome
              ? `<div class="pl-pad" style="border-top:1px solid var(--xeno-border-subtle);"><div class="sub-head">Division Home (${esc(state.selectedDivisionId)})</div><pre class="pre-box">${esc(JSON.stringify(state.selectedDivisionHome, null, 2).slice(0, 3000))}</pre></div>`
              : ''
          }
        </div>
      </div>

      <div class="xeno-rp">
        <div class="xeno-pl">
          <div class="pl-head"><span>Active Run Admissions</span><small>${admissions.length} live</small></div>
          <div class="list">
            ${
              admissions.length
                ? admissions
                    .map((a) => {
                      const id = a.admissionId || a.id || '';
                      const pending = state.pendingRevokeId === id;
                      return `
                        <div class="list-row" style="flex-direction:column;align-items:stretch;gap:4px;">
                          <div class="toolbar">
                            <div><span class="mono strong">${esc(id)}</span> <span class="muted">${esc(a.agentId || a.agent?.name || a.subject || '')}</span></div>
                            <div class="row-actions">
                              ${statusPill(a.status || 'active')}
                              ${
                                pending
                                  ? `<button class="pl-btn pl-btn--sm pl-btn--danger" data-confirm-revoke="${esc(id)}">Confirm Revoke</button>
                                     <button class="pl-btn pl-btn--sm" id="cancelRevokeBtn">Cancel</button>`
                                  : `<button class="pl-btn pl-btn--sm" data-ask-revoke="${esc(id)}">Revoke</button>`
                              }
                            </div>
                          </div>
                          <div class="dim mono" style="font-size:11px;">scope: ${esc(a.scope || a.divisionId || 'workspace')} · ${esc(shortTime(a.createdAt || a.issuedAt))}</div>
                        </div>
                      `;
                    })
                    .join('')
                : `<div class="empty">${esc(wf.admissions?.error || 'No active run admissions.')}</div>`
            }
          </div>
        </div>
      </div>
    </div>

    <div class="xeno-rp">
      <div class="xeno-pl">
        <div class="pl-head">
          <span>People &amp; Agents Roster (${people.length})</span>
          <div class="toolbar-group">
            <input class="input" id="peopleQueryInput" placeholder="Filter people & agents…" value="${esc(state.peopleQuery)}" />
            <select class="select" id="peopleKindSel">
              <option value="">All kinds</option>
              <option value="human" ${state.peopleKind === 'human' ? 'selected' : ''}>Humans</option>
              <option value="agent" ${state.peopleKind === 'agent' ? 'selected' : ''}>Agents</option>
            </select>
          </div>
        </div>
        ${
          people.length
            ? `<div class="sub-grid">
                ${people
                  .slice(0, 60)
                  .map((p) => {
                    const kind = p.kind || (p.isAgent ? 'agent' : 'human');
                    return `
                      <div class="sub-cell">
                        <div class="sub-cell-main">
                          <span class="strong">${esc(p.name || p.handle || p.id)}</span>
                          <div class="dim" style="font-size:10.5px;">${esc(p.role || p.title || p.handle || '')}</div>
                        </div>
                        <span class="tag">${esc(kind)}</span>
                      </div>
                    `;
                  })
                  .join('')}
              </div>`
            : `<div class="empty">${esc(wf.people?.error || 'No roster entries returned.')}</div>`
        }
      </div>
    </div>
  `;
}

function renderInboxTab() {
  if (!state.overview?.auth?.authenticated) return renderAuthGatePanel();
  const data = state.inboxData || { inbox: state.overview?.inbox, events: null };
  const items = extractArray(data.inbox, ['notifications', 'items', 'inbox', 'data']);
  const events = extractArray(data.events, ['events', 'items', 'data']);

  return `
    <div class="xeno-rp">
      <div class="xeno-pl">
        <div class="pl-pad">
          <div class="toolbar">
            <label class="toggle">
              <input type="checkbox" id="inboxUnreadToggle" ${state.inboxUnreadOnly ? 'checked' : ''} />
              <span>Unread notifications only</span>
            </label>
            <button class="pl-btn pl-btn--sm" id="reloadInboxBtn">Refresh Inbox</button>
          </div>
        </div>
      </div>
    </div>

    <div class="split-2">
      <div class="xeno-rp">
        <div class="xeno-pl">
          <div class="pl-head"><span>Inbox Notifications</span><small>${items.length} items</small></div>
          <div class="list">
            ${
              items.length
                ? items
                    .map((n) => {
                      const id = n.id || n.notificationId || '';
                      const unread = n.unread === true || n.read === false || !n.readAt;
                      return `
                        <div class="list-row ${unread ? 'list-row--unread' : ''}" style="flex-direction:column;align-items:stretch;gap:5px;">
                          <div class="toolbar">
                            <div class="toolbar-group">
                              <span class="strong">${esc(n.title || n.subject || n.kind || 'Notification')}</span>
                              ${n.kind ? statusPill(n.kind) : ''}
                            </div>
                            <span class="mono dim" style="font-size:10.5px;">${esc(shortTime(n.createdAt || n.created_at))}</span>
                          </div>
                          ${n.body || n.message ? `<div class="muted" style="font-size:12px;">${esc(n.body || n.message)}</div>` : ''}
                          <div class="row-actions">
                            ${unread ? `<button class="pl-btn pl-btn--sm" data-inbox-act="mark_read" data-inbox-id="${esc(id)}">Mark Read</button>` : ''}
                            <button class="pl-btn pl-btn--sm" data-inbox-act="snooze" data-inbox-id="${esc(id)}">Snooze 1h</button>
                            <button class="pl-btn pl-btn--sm" data-inbox-act="archive" data-inbox-id="${esc(id)}">Archive</button>
                          </div>
                        </div>
                      `;
                    })
                    .join('')
                : `<div class="empty">${esc(data.inbox?.error || 'Inbox is clear.')}</div>`
            }
          </div>
        </div>
      </div>

      <div class="xeno-rp">
        <div class="xeno-pl">
          <div class="pl-head"><span>Recent Task Events</span><small>${events.length} events</small></div>
          <div class="list">
            ${
              events.length
                ? events
                    .slice(0, 40)
                    .map(
                      (ev) => `
                        <div class="list-row" style="flex-direction:column;align-items:stretch;gap:3px;">
                          <div class="toolbar">
                            <span class="mono strong">${esc(ev.taskKey || ev.key || ev.type || 'event')}</span>
                            <span class="mono dim" style="font-size:10.5px;">${esc(shortTime(ev.createdAt || ev.timestamp))}</span>
                          </div>
                          <div class="muted">${esc(ev.summary || ev.message || ev.type || JSON.stringify(ev))}</div>
                        </div>
                      `,
                    )
                    .join('')
                : `<div class="empty">No recent task events.</div>`
            }
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderCanvasesTab() {
  if (!state.overview?.auth?.authenticated) return renderAuthGatePanel();
  const data = state.canvasesData || { canvases: null, skills: state.overview?.skills };
  const canvases = extractArray(data.canvases, ['canvases', 'items', 'data']);
  const skills = extractArray(data.skills, ['skills', 'items', 'data']);
  const canAttach = Boolean(state.caps.updateModelContext);

  return `
    <div class="split-2">
      <div class="xeno-rp">
        <div class="xeno-pl">
          <div class="pl-head">
            <span>Project Canvases (${canvases.length})</span>
            <button class="pl-btn pl-btn--sm" id="reloadCanvasesBtn">Refresh</button>
          </div>
          <div class="list">
            ${
              canvases.length
                ? canvases
                    .map((c) => {
                      const id = c.slug || c.id || c.name || '';
                      return `
                        <div class="list-row ${state.selectedCanvasId === id ? 'list-row--selected' : ''}">
                          <div><span class="strong">${esc(c.name || id)}</span> <span class="mono dim">${esc(c.project || '')}</span></div>
                          <button class="pl-btn pl-btn--sm" data-open-canvas="${esc(id)}">Inspect</button>
                        </div>
                      `;
                    })
                    .join('')
                : `<div class="empty">${esc(data.canvases?.error || 'No project canvases found.')}</div>`
            }
          </div>
          ${
            state.selectedCanvasDetail
              ? `
                <div class="pl-pad" style="border-top:1px solid var(--xeno-border-subtle);">
                  <div class="toolbar" style="margin-bottom:6px;">
                    <span class="sub-head" style="margin:0;">Canvas: ${esc(state.selectedCanvasId)}</span>
                    ${canAttach ? `<button class="pl-btn pl-btn--sm" id="attachCanvasBtn">Attach Canvas</button>` : ''}
                  </div>
                  <pre class="pre-box pre-box--tall">${esc(JSON.stringify(state.selectedCanvasDetail, null, 2).slice(0, 4000))}</pre>
                </div>
              `
              : ''
          }
        </div>
      </div>

      <div class="xeno-rp">
        <div class="xeno-pl">
          <div class="pl-head"><span>Assigned Agent Skills</span><small>${skills.length} assigned</small></div>
          <div class="list">
            ${
              skills.length
                ? skills
                    .map((sk) => {
                      const slug = sk.slug || sk.name || sk.id || '';
                      return `
                        <div class="list-row ${state.selectedSkillId === slug ? 'list-row--selected' : ''}">
                          <div style="min-width:0;">
                            <div class="strong">${esc(sk.name || slug)}</div>
                            ${sk.description ? `<div class="dim" style="font-size:11px;">${esc(sk.description)}</div>` : ''}
                          </div>
                          <button class="pl-btn pl-btn--sm" data-open-skill="${esc(slug)}">Read</button>
                        </div>
                      `;
                    })
                    .join('')
                : `<div class="empty">${esc(data.skills?.error || 'No platform skills assigned.')}</div>`
            }
          </div>
          ${
            state.selectedSkillDetail
              ? `
                <div class="pl-pad" style="border-top:1px solid var(--xeno-border-subtle);">
                  <div class="toolbar" style="margin-bottom:6px;">
                    <span class="sub-head" style="margin:0;">Skill: ${esc(state.selectedSkillId)}</span>
                    ${canAttach ? `<button class="pl-btn pl-btn--sm" id="attachSkillBtn">Attach Skill</button>` : ''}
                  </div>
                  <pre class="pre-box pre-box--tall">${esc(
                    typeof state.selectedSkillDetail === 'string'
                      ? state.selectedSkillDetail.slice(0, 4000)
                      : (state.selectedSkillDetail.content || JSON.stringify(state.selectedSkillDetail, null, 2)).slice(0, 4000),
                  )}</pre>
                </div>
              `
              : ''
          }
        </div>
      </div>
    </div>
  `;
}

function render() {
  const root = $('app');
  if (!root) return;
  const ov = state.overview;
  const authed = Boolean(ov?.auth?.authenticated);
  const ag = ov?.whoami?.agent || ov?.whoami;
  const catCount = ov?.manifest?.categoryCount ?? 37;
  const unreadCount = getUnreadCount();
  const activeNav = NAV_ITEMS.find((n) => n.id === state.tab) || NAV_ITEMS[0];
  const groups = [...new Set(NAV_ITEMS.map((n) => n.group))];
  const themeBadge = state.theme === 'dark' ? 'D0' : state.theme === 'dim' ? 'D50' : 'L100';
  const sbSub = `xenosystem.ai/api/mcp · ${catCount} cats`;
  const footId = authed ? (ag?.agentId || ag?.handle || ov?.auth?.tokenKind) : 'oauth / secrets';

  let bodyHtml = '';
  if (state.tab === 'identity') bodyHtml = renderIdentityTab();
  else if (state.tab === 'tasks') bodyHtml = renderTasksTab();
  else if (state.tab === 'workforce') bodyHtml = renderWorkforceTab();
  else if (state.tab === 'inbox') bodyHtml = renderInboxTab();
  else if (state.tab === 'canvases') bodyHtml = renderCanvasesTab();

  const primaryCta = !authed
    ? `<button class="pl-btn pl-btn--primary" id="topSignInBtn">Sign In</button>`
    : state.tab === 'tasks'
      ? `<button class="pl-btn pl-btn--primary" id="topNewTaskBtn">+ New Task</button>`
      : `<button class="pl-btn pl-btn--primary" id="topGoTasksBtn">Tasks Board</button>`;

  root.innerHTML = `
    <div class="xeno" data-layout="platform" data-theme="${esc(state.theme)}">
      <div class="xeno-app-shell" data-sidebar="${state.sidebarOpen ? 'open' : 'closed'}">
        <aside class="xeno-app-rail">
          <button class="xeno-app-rail-logo" id="toggleSidebarLogo" title="Toggle sidebar">
            <img src="${window.__XENO_AGENT_LOGO__ || ''}" alt="XENO Agent" />
          </button>
          ${NAV_ITEMS.map((n) => `
            <button class="xeno-app-rail-btn" data-tab="${n.id}" aria-current="${state.tab === n.id ? 'page' : 'false'}" title="${esc(n.label)}">
              ${n.icon}
              ${n.id === 'inbox' && unreadCount > 0 ? `<span class="xeno-app-rail-dot"></span>` : ''}
              ${n.id === 'identity' && ov && !authed ? `<span class="xeno-app-rail-dot"></span>` : ''}
            </button>
          `).join('')}
          <div class="xeno-app-rail-sep"></div>
          <div class="xeno-app-rail-grow"></div>
          <button class="xeno-app-rail-credits" id="cycleThemeBtn" title="Cycle XENO Platform brightness (Dark 0 / Dim 50 / Light 100)">${themeBadge}</button>
        </aside>

        <div class="xeno-app-slot">
          <nav class="xeno-app-sidebar">
            <div class="sb-head">
              <div class="sb-head-ttl">
                XENO Agent
                <small>${esc(sbSub)}</small>
              </div>
              <button class="sb-ib" id="collapseSidebarBtn" title="Collapse sidebar">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="9" y1="4" x2="9" y2="20"/></svg>
              </button>
            </div>
            <div class="sb-body">
              ${groups
                .map(
                  (g) => `
                    <div class="sb-grp">${esc(g)}</div>
                    ${NAV_ITEMS.filter((n) => n.group === g)
                      .map(
                        (n) => `
                          <button class="sb-row" data-tab="${n.id}" aria-current="${state.tab === n.id ? 'true' : 'false'}">
                            <span>${esc(n.label)}</span>
                            <span class="meta">${esc(navMeta(n.id))}</span>
                          </button>
                        `,
                      )
                      .join('')}
                  `,
                )
                .join('')}
            </div>
            <div class="sb-foot">
              <span class="st-pill"><span class="st-dot ${authed ? '' : 'warn'}"></span>${authed ? 'Live' : 'Sign-in'}</span>
              <span class="mono dim" style="font-size:10.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(footId)}</span>
            </div>
          </nav>
        </div>

        <div class="xeno-app-main">
          <section class="xeno-app-plate">
            <header class="plate-topbar">
              <div class="plate-crumb">
                ${
                  !state.sidebarOpen
                    ? `<button class="sb-ib" id="expandSidebarBtn" title="Expand sidebar"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="9" y1="4" x2="9" y2="20"/></svg></button>`
                    : ''
                }
                <span>XENO Agent</span>
                <span class="dim">/</span>
                <b>${esc(activeNav.label)}</b>
              </div>
              <div class="plate-actions">
                ${state.loading ? `<span class="mono dim" style="font-size:11px;">syncing…</span>` : ''}
                ${state.caps.updateModelContext && ov ? `<button class="pl-btn pl-btn--ghost" id="attachOverviewBtn">Attach</button>` : ''}
                <button class="pl-btn" id="globalRefreshBtn" ${state.loading ? 'disabled' : ''}>Refresh</button>
                ${primaryCta}
              </div>
            </header>
            <main class="plate-scroll">
              ${state.notice ? `<div class="banner"><span class="st-dot"></span><span>${esc(state.notice)}</span></div>` : ''}
              ${state.error ? `<div class="banner banner--err"><span class="st-dot err"></span><span>${esc(state.error)}</span></div>` : ''}
              ${bodyHtml}
            </main>
          </section>
        </div>
      </div>
    </div>
  `;

  bindEvents();
}

function bindEvents() {
  document.querySelectorAll('[data-tab]').forEach((el) => {
    el.addEventListener('click', () => switchTab(el.dataset.tab));
  });

  $('toggleSidebarLogo')?.addEventListener('click', () => {
    state.sidebarOpen = !state.sidebarOpen;
    render();
  });
  $('collapseSidebarBtn')?.addEventListener('click', () => {
    state.sidebarOpen = false;
    render();
  });
  $('expandSidebarBtn')?.addEventListener('click', () => {
    state.sidebarOpen = true;
    render();
  });
  $('cycleThemeBtn')?.addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'dim' : state.theme === 'dim' ? 'light' : 'dark';
    render();
  });

  $('globalRefreshBtn')?.addEventListener('click', () => {
    if (state.tab === 'tasks') loadTasks();
    else if (state.tab === 'workforce') loadWorkforce();
    else if (state.tab === 'inbox') loadInbox();
    else if (state.tab === 'canvases') loadCanvasesAndSkills();
    else loadOverview();
  });

  $('attachOverviewBtn')?.addEventListener('click', () => {
    if (!state.overview) return;
    attachContext(
      'Overview Snapshot',
      JSON.stringify(
        {
          mcpUrl: state.overview.mcpUrl,
          auth: state.overview.auth,
          whoami: state.overview.whoami,
          tasksCount: getAllTasks().length,
          unreadInbox: getUnreadCount(),
        },
        null,
        2,
      ),
    );
  });

  $('topSignInBtn')?.addEventListener('click', startOAuth);
  $('topNewTaskBtn')?.addEventListener('click', () => {
    state.showNewTask = !state.showNewTask;
    render();
  });
  $('topGoTasksBtn')?.addEventListener('click', () => switchTab('tasks'));

  $('startOAuthBtn')?.addEventListener('click', startOAuth);
  $('reopenOAuthBtn')?.addEventListener('click', () => openExternalUrl(state.oauthPendingUrl));
  $('recheckAuthBtn')?.addEventListener('click', loadOverview);
  $('logoutOAuthBtn')?.addEventListener('click', logoutOAuth);

  $('attachScopeBtn')?.addEventListener('click', () => {
    attachContext('Agent Scope', JSON.stringify(state.overview?.whoami || {}, null, 2));
  });
  $('askChatTopTaskBtn')?.addEventListener('click', () => {
    const t = getAllTasks()[0];
    if (t) sendToChat(`Work on XENO task \`${t.key || t.id}\` ("${t.title || ''}").`);
  });
  document.querySelectorAll('[data-jump-task]').forEach((el) => {
    el.addEventListener('click', () => {
      state.tab = 'tasks';
      selectTask(el.dataset.jumpTask);
    });
  });

  // Tasks events
  $('taskQueryInput')?.addEventListener('input', (e) => {
    state.taskQuery = e.target.value;
    render();
  });
  $('taskProjectSel')?.addEventListener('change', (e) => {
    state.taskProject = e.target.value;
    loadTasks();
  });
  $('taskStatusSel')?.addEventListener('change', (e) => {
    state.taskStatus = e.target.value;
    loadTasks();
  });
  $('viewKanbanBtn')?.addEventListener('click', () => {
    state.taskView = 'kanban';
    render();
  });
  $('viewListBtn')?.addEventListener('click', () => {
    state.taskView = 'list';
    render();
  });
  $('toggleNewTaskBtn')?.addEventListener('click', () => {
    state.showNewTask = !state.showNewTask;
    render();
  });
  $('newTaskTitle')?.addEventListener('input', (e) => { state.newTask.title = e.target.value; });
  $('newTaskPriority')?.addEventListener('change', (e) => { state.newTask.priority = e.target.value; });
  $('newTaskProject')?.addEventListener('change', (e) => { state.newTask.project = e.target.value; });
  $('newTaskBody')?.addEventListener('input', (e) => { state.newTask.body = e.target.value; });
  $('submitNewTaskBtn')?.addEventListener('click', submitNewTask);

  document.querySelectorAll('[data-select-task]').forEach((el) => {
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-claim-task]')) return;
      e.preventDefault();
      selectTask(el.dataset.selectTask);
    });
  });
  document.querySelectorAll('[data-claim-task]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      claimTask(el.dataset.claimTask);
    });
  });
  $('claimSelectedBtn')?.addEventListener('click', () => claimTask(state.selectedTaskKey));
  $('closeTaskDetailBtn')?.addEventListener('click', () => {
    state.selectedTaskKey = '';
    state.selectedTaskDetail = null;
    render();
  });
  document.querySelectorAll('[data-move-to]').forEach((el) => {
    el.addEventListener('click', () => moveTask(state.selectedTaskKey, el.dataset.moveTo));
  });
  $('activityKindSel')?.addEventListener('change', (e) => { state.activityKind = e.target.value; });
  $('activityInput')?.addEventListener('input', (e) => { state.activityText = e.target.value; });
  $('submitActivityBtn')?.addEventListener('click', submitActivity);
  $('commentInput')?.addEventListener('input', (e) => { state.commentText = e.target.value; });
  $('submitCommentBtn')?.addEventListener('click', submitComment);

  $('attachTaskBtn')?.addEventListener('click', () => {
    const t = state.selectedTaskDetail || getAllTasks().find((x) => (x.key || x.id) === state.selectedTaskKey);
    if (!t) return;
    attachContext(
      `Task ${t.key || state.selectedTaskKey}`,
      `Key: ${t.key || state.selectedTaskKey}\nTitle: ${t.title || ''}\nStatus: ${t.status || t.state || ''}\nPriority: ${t.priority || ''}\n\n${t.body || t.description || ''}`.slice(0, 6000),
    );
  });
  $('workTaskChatBtn')?.addEventListener('click', () => {
    const t = state.selectedTaskDetail || getAllTasks().find((x) => (x.key || x.id) === state.selectedTaskKey);
    if (!t) return;
    const key = t.key || state.selectedTaskKey;
    sendToChat(
      `Work on XENO task \`${key}\` ("${t.title || ''}", current state: ${t.status || t.state || 'todo'}).\n\n${(t.body || t.description || '').slice(0, 3000)}\n\nClaim the task if needed, implement the fix, report activity on \`${key}\`, and move it when verified.`,
    );
  });

  // Workforce events
  document.querySelectorAll('[data-inspect-div]').forEach((el) => {
    el.addEventListener('click', () => inspectDivision(el.dataset.inspectDiv));
  });
  document.querySelectorAll('[data-ask-revoke]').forEach((el) => {
    el.addEventListener('click', () => {
      state.pendingRevokeId = el.dataset.askRevoke;
      render();
    });
  });
  $('cancelRevokeBtn')?.addEventListener('click', () => {
    state.pendingRevokeId = '';
    render();
  });
  document.querySelectorAll('[data-confirm-revoke]').forEach((el) => {
    el.addEventListener('click', () => confirmRevokeAdmission(el.dataset.confirmRevoke));
  });
  $('peopleQueryInput')?.addEventListener('input', (e) => {
    state.peopleQuery = e.target.value;
    render();
  });
  $('peopleKindSel')?.addEventListener('change', (e) => {
    state.peopleKind = e.target.value;
    render();
  });

  // Inbox events
  $('inboxUnreadToggle')?.addEventListener('change', (e) => {
    state.inboxUnreadOnly = e.target.checked;
    loadInbox();
  });
  $('reloadInboxBtn')?.addEventListener('click', loadInbox);
  document.querySelectorAll('[data-inbox-act]').forEach((el) => {
    el.addEventListener('click', () => runInboxAction(el.dataset.inboxAct, el.dataset.inboxId));
  });

  // Canvases & Skills events
  $('reloadCanvasesBtn')?.addEventListener('click', loadCanvasesAndSkills);
  document.querySelectorAll('[data-open-canvas]').forEach((el) => {
    el.addEventListener('click', () => inspectCanvas(el.dataset.openCanvas));
  });
  document.querySelectorAll('[data-open-skill]').forEach((el) => {
    el.addEventListener('click', () => inspectSkill(el.dataset.openSkill));
  });
  $('attachCanvasBtn')?.addEventListener('click', () => {
    if (state.selectedCanvasDetail) {
      attachContext(`Canvas ${state.selectedCanvasId}`, JSON.stringify(state.selectedCanvasDetail, null, 2).slice(0, 6000));
    }
  });
  $('attachSkillBtn')?.addEventListener('click', () => {
    if (state.selectedSkillDetail) {
      const txt = typeof state.selectedSkillDetail === 'string'
        ? state.selectedSkillDetail
        : state.selectedSkillDetail.content || JSON.stringify(state.selectedSkillDetail, null, 2);
      attachContext(`Skill ${state.selectedSkillId}`, txt.slice(0, 6000));
    }
  });
}

function syncHostTheme(ctx) {
  if (ctx?.theme) {
    applyDocumentTheme(ctx.theme);
    state.theme = ctx.theme === 'light' ? 'light' : 'dark';
  }
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
}

app.ontoolinput = ({ arguments: args }) => {
  if (args?.tab && ['identity', 'tasks', 'workforce', 'inbox', 'canvases'].includes(args.tab)) {
    state.tab = args.tab;
  }
  if (args?.project) state.taskProject = String(args.project);
  if (args?.status) state.taskStatus = String(args.status);
  if (args?.task_key) state.selectedTaskKey = String(args.task_key);
  render();
};

app.ontoolresult = (result) => {
  const sc = result?.structuredContent;
  if (sc && typeof sc === 'object') {
    if (sc.initialTab) state.tab = sc.initialTab;
    if (sc.initialFilter) {
      if (sc.initialFilter.project) state.taskProject = sc.initialFilter.project;
      if (sc.initialFilter.status) state.taskStatus = sc.initialFilter.status;
      if (sc.initialFilter.taskKey) state.selectedTaskKey = sc.initialFilter.taskKey;
    }
    if (sc.manifest || sc.auth) {
      state.overview = sc;
      if (sc.auth?.authenticated) {
        state.tasksData = { tasks: sc.tasks, projects: sc.projects, events: null };
      }
    }
  }
  render();
  if (state.overview?.auth?.authenticated) {
    if (state.selectedTaskKey) selectTask(state.selectedTaskKey);
    if (state.tab === 'workforce') loadWorkforce();
    else if (state.tab === 'inbox') loadInbox();
    else if (state.tab === 'canvases') loadCanvasesAndSkills();
  }
};

app.onhostcontextchanged = (ctx) => {
  syncHostTheme(ctx);
  render();
};

function buildLocalPreviewState(hash) {
  const services = [
    { category: 'tasks', title: 'Tasks', tools: 12 },
    { category: 'canvas', title: 'Canvases', tools: 7 },
    { category: 'projects', title: 'Projects', tools: 2 },
    { category: 'places', title: 'Places', tools: 15 },
    { category: 'people', title: 'People', tools: 6 },
    { category: 'workforce', title: 'Workforce', tools: 42 },
    { category: 'inbox', title: 'Inbox', tools: 4 },
    { category: 'agents', title: 'Agents', tools: 1, agentsOnly: true },
    { category: 'skills', title: 'Skills', tools: 2, agentsOnly: true },
    { category: 'compute', title: 'Compute', tools: 16 },
    { category: 'depot', title: 'Depot', tools: 20 },
    { category: 'corpus', title: 'Corpus', tools: 5 },
  ];
  const sampleTasks = [
    { key: 'T-412', title: 'Unify MCP Apps on data-layout="platform"', status: 'in_progress', priority: 'high', project: 'xeno-platform', assignee: { name: 'emilian' }, body: 'Upgrade all 10 Antigravity MCP Apps to verbatim xeno-frontend platform layout.' },
    { key: 'T-409', title: 'Ship XENO Agent MCP App plugin (PR #1265)', status: 'in_review', priority: 'high', project: 'xeno-platform', assignee: { name: 'emilian' } },
    { key: 'T-407', title: 'Audit Division run admission revocation', status: 'todo', priority: 'medium', project: 'xeno-platform', assignee: { name: 'ops-agent' } },
    { key: 'T-405', title: 'Verify OAuth 2.1 PKCE local token storage', status: 'blocked', priority: 'urgent', project: 'xeno-platform', assignee: { name: 'sec-agent' } },
  ];
  const authed = !hash.includes('unauth');
  const theme = hash.includes('light') ? 'light' : hash.includes('dim') ? 'dim' : 'dark';
  const tab = hash.includes('tasks') ? 'tasks' : hash.includes('workforce') ? 'workforce' : 'identity';
  return {
    theme,
    tab,
    taskView: hash.includes('kanban') ? 'kanban' : 'list',
    selectedTaskKey: tab === 'tasks' ? 'T-412' : '',
    selectedTaskDetail: tab === 'tasks' ? sampleTasks[0] : null,
    caps: { updateModelContext: true, message: true },
    overview: {
      ok: true,
      mcpUrl: 'https://xenosystem.ai/api/mcp',
      auth: authed
        ? { authenticated: true, source: 'oauth_cache', tokenKind: 'oauth_jwt' }
        : { authenticated: false, source: 'none', tokenKind: 'none' },
      manifest: { ok: true, categoryCount: 37, toolCount: 264, transport: 'streamable-http', protocolVersions: ['2025-06-18'], services },
      whoami: authed
        ? {
            agent: {
              agentId: 'agt_01',
              handle: 'agt_xeno_main',
              status: 'active',
              workspace: { slug: 'xeno', name: 'XENO Corp' },
              division: { slug: 'dev', name: 'Dev Division' },
              budget: { spent: 18, limit: 500, unit: 'cr' },
            },
          }
        : null,
      projects: { projects: [{ key: 'PLAT', slug: 'xeno-platform', name: 'XENO Platform' }] },
      tasks: { tasks: sampleTasks },
      divisions: { divisions: [{ id: 'div_dev', slug: 'dev', name: 'Dev Division', status: 'active' }] },
      inbox: { notifications: [{ id: 'n1', kind: 'mention', title: 'Review T-412', unread: true }, { id: 'n2', kind: 'delegation', title: 'Assigned T-409', unread: true }] },
      skills: { skills: [{ slug: 'xeno-agent', name: 'XENO Agent' }] },
    },
    tasksData: authed ? { tasks: sampleTasks, projects: { projects: [{ key: 'PLAT', slug: 'xeno-platform', name: 'XENO Platform' }] } } : null,
  };
}

if (typeof window !== 'undefined' && window.location?.protocol === 'file:' && window.location?.hash?.startsWith('#preview')) {
  Object.assign(state, buildLocalPreviewState(window.location.hash));
  render();
} else {
  render();
  await app.connect();
  syncHostTheme(app.getHostContext());
  state.caps = app.getHostCapabilities() || {};
  render();
  if (!state.overview) {
    loadOverview();
  }
}
