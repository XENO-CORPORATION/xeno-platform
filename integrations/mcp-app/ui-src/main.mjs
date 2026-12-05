import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';

const app = new App({ name: 'XENO Agent', version: '1.0.0' }, {});

const KANBAN_COLS = ['raised', 'todo', 'in_progress', 'blocked', 'in_review', 'done'];

const state = {
  tab: 'identity',
  overview: null,
  tasksData: null,
  taskView: 'kanban',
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

function statusPill(status) {
  const s = String(status || 'unknown').toLowerCase();
  let cls = 'badge';
  if (['ok', 'active', 'online', 'done', 'completed', 'approved', 'connected', 'enabled'].includes(s)) {
    cls += ' badge--ok';
  } else if (['in_progress', 'in_review', 'todo', 'pending', 'running', 'high', 'medium'].includes(s)) {
    cls += ' badge--warn';
  } else if (['blocked', 'error', 'failed', 'urgent', 'revoked', 'changes_requested', 'offline'].includes(s)) {
    cls += ' badge--err';
  }
  return `<span class="${cls}">${esc(status ?? 'unknown')}</span>`;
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
          // keep polling until timeout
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

function renderAuthGateBanner() {
  const sg = state.overview?.setupGuidance || {};
  return `
    <div class="panel panel--warn">
      <div class="panel-head">
        <span>Connect to XENO Agent &amp; Workforce (${esc(state.overview?.mcpUrl || 'https://xenosystem.ai/api/mcp')})</span>
        ${statusPill('sign-in required')}
      </div>
      <div class="muted" style="margin-bottom:8px;">
        Zero secrets are stored in plugin config. Authenticate using OAuth 2.1 PKCE or store a workspace/agent token in <code>~/.xeno-secrets</code>.
      </div>
      <div class="toolbar" style="justify-content:flex-start;margin-bottom:8px;">
        <button class="btn btn--primary" id="startOAuthBtn" ${state.busyKey === 'oauth' ? 'disabled' : ''}>
          ${state.busyKey === 'oauth' ? 'Starting OAuth 2.1…' : 'Sign in with XENO OAuth 2.1'}
        </button>
        ${
          state.oauthPendingUrl
            ? `<button class="btn" id="reopenOAuthBtn">Re-open Browser Sign-In</button>`
            : ''
        }
        <button class="btn" id="recheckAuthBtn">Check Connection</button>
      </div>
      <div class="kv-list">
        <div class="kv-row"><span>Workspace Key</span><code>XENO_WORKSPACE_KEY=xwk_…</code></div>
        <div class="kv-row"><span>Agent Credential</span><code>XENO_AGENT_TOKEN=xtk_…</code></div>
        <div class="kv-row"><span>Secret Store</span><span>${esc(sg.secretStoreCommand || 'Store in ~/.xeno-secrets via /add-xeno-secret')}</span></div>
      </div>
    </div>
  `;
}

function renderIdentityTab() {
  const ov = state.overview;
  if (!ov) return `<div class="panel muted">Loading XENO Agent manifest and identity…</div>`;

  const manifest = ov.manifest || {};
  const services = Array.isArray(manifest.services) ? manifest.services : [];
  const authed = Boolean(ov.auth?.authenticated);
  const ag = ov.whoami?.agent || ov.whoami || null;
  const catalogue = ov.catalogue;
  const enabledCats = extractArray(catalogue, ['categories', 'enabled', 'services']);

  const identitySection = authed
    ? `
      <div class="kpi-grid">
        <div class="kpi">
          <div class="kpi-label">Active Agent / Principal</div>
          <div class="kpi-val">${esc(ag?.name || ag?.handle || 'Authenticated')}</div>
          <div class="kpi-sub">${esc(ag?.agentId || ag?.id || ov.auth.tokenKind)}</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">Workspace &amp; Division</div>
          <div class="kpi-val">${esc(ag?.workspace?.name || ag?.workspace?.slug || ag?.workspace || 'Workspace')}</div>
          <div class="kpi-sub">Division: ${esc(ag?.division?.name || ag?.division?.slug || ag?.division || '—')}</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">Owner &amp; Budget</div>
          <div class="kpi-val">${esc(ag?.owner?.name || ag?.owner?.email || ag?.owner || 'Owner')}</div>
          <div class="kpi-sub">${
            ag?.budget
              ? `Spent ${ag.budget.spent ?? 0} / ${ag.budget.limit ?? '∞'} ${ag.budget.unit || 'cr'}`
              : `${getAllProjects().length} projects · ${getAllTasks().length} tasks`
          }</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">Upstream MCP Plane</div>
          <div class="kpi-val">${esc(manifest.categoryCount ?? services.length)} categories</div>
          <div class="kpi-sub">${esc(manifest.toolCount ?? 0)} tools · auth: ${esc(ov.auth.source)}</div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <span>Active Scope &amp; Session</span>
          <div class="row-actions">
            ${statusPill(ag?.status || 'active')}
            ${
              ov.auth?.source === 'oauth_cache'
                ? `<button class="btn btn--sm" id="logoutOAuthBtn">Sign Out</button>`
                : ''
            }
          </div>
        </div>
        <div class="kv-list">
          <div class="kv-row"><span>Endpoint</span><code>${esc(ov.mcpUrl)}</code></div>
          <div class="kv-row"><span>Credential Source</span><code>${esc(ov.auth.source)} (${esc(ov.auth.tokenKind)})</code></div>
          <div class="kv-row"><span>Projects</span><span>${esc(
            Array.isArray(ag?.projects) && ag.projects.length
              ? ag.projects.map((p) => p?.key || p?.slug || p?.name || p).join(', ')
              : getAllProjects().map((p) => p?.key || p?.slug || p?.name).join(', ') || 'All workspace projects',
          )}</span></div>
          ${
            ov.auth?.expiresAt
              ? `<div class="kv-row"><span>Token Expiry</span><code>${esc(shortTime(ov.auth.expiresAt))}</code></div>`
              : ''
          }
        </div>
      </div>
    `
    : renderAuthGateBanner();

  const catListHtml = services.length
    ? `
      <div class="panel">
        <div class="panel-head">
          <span>Live Upstream MCP Categories (${services.length} categories · ${manifest.toolCount ?? 0} tools)</span>
          <span class="muted">Protocol ${esc((manifest.protocolVersions || ['2025-06-18'])[0])} · ${esc(manifest.transport || 'streamable-http')}</span>
        </div>
        <div class="check-grid">
          ${services
            .map((s) => {
              const cat = s.category || s.name || s.id || 'unknown';
              const title = s.title || cat;
              const toolsCount = s.tools ?? s.toolCount ?? '—';
              const isCore = ['agents', 'workforce', 'tasks', 'canvas', 'inbox', 'people', 'skills', 'places', 'projects'].includes(cat);
              const enabledItem = enabledCats.find((c) => (c?.category || c?.name || c) === cat);
              const disabledFlag = enabledItem && enabledItem.enabled === false;
              return `
                <div class="check-row ${isCore ? 'check-row--core' : ''}" title="${esc(s.description || '')}">
                  <div>
                    <strong>${esc(title)}</strong>
                    <span class="mono muted" style="margin-left:5px;">${esc(cat)}</span>
                  </div>
                  <span class="row-actions">
                    <span class="mono muted">${esc(toolsCount)}t</span>
                    ${disabledFlag ? statusPill('disabled') : isCore ? statusPill('wired') : s.agentsOnly ? statusPill('agent') : ''}
                  </span>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `
    : `<div class="panel muted">Upstream manifest unavailable: ${esc(manifest.error || 'no services returned')}</div>`;

  return `${identitySection}${catListHtml}`;
}

function renderTasksTab() {
  if (!state.overview?.auth?.authenticated) {
    return renderAuthGateBanner();
  }

  const projects = getAllProjects();
  const filtered = getFilteredTasks();
  const canAttach = Boolean(state.caps.updateModelContext);
  const canSend = Boolean(state.caps.message);

  const toolbar = `
    <div class="toolbar">
      <div class="toolbar-group">
        <input class="input" id="taskQueryInput" placeholder="Search key, title, assignee…" value="${esc(state.taskQuery)}" />
        <select class="select" id="taskProjectSel">
          <option value="">All projects (${projects.length})</option>
          ${projects
            .map((p) => {
              const slug = p.slug || p.key || p.id || '';
              const label = p.name || slug;
              return `<option value="${esc(slug)}" ${state.taskProject === slug ? 'selected' : ''}>${esc(label)}</option>`;
            })
            .join('')}
        </select>
        <select class="select" id="taskStatusSel">
          <option value="">All states</option>
          ${KANBAN_COLS.map(
            (st) => `<option value="${st}" ${state.taskStatus === st ? 'selected' : ''}>${st}</option>`,
          ).join('')}
        </select>
      </div>
      <div class="toolbar-group">
        <button class="btn ${state.taskView === 'kanban' ? 'btn--active' : ''}" id="viewKanbanBtn">Kanban</button>
        <button class="btn ${state.taskView === 'list' ? 'btn--active' : ''}" id="viewListBtn">List</button>
        <button class="btn btn--primary" id="toggleNewTaskBtn">${state.showNewTask ? 'Cancel' : '+ New Task'}</button>
      </div>
    </div>
  `;

  const newTaskForm = state.showNewTask
    ? `
      <div class="panel">
        <div class="panel-head"><span>Create Task</span></div>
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
        <div class="toolbar" style="margin-top:6px;justify-content:flex-end;">
          <button class="btn btn--primary" id="submitNewTaskBtn" ${state.busyKey === 'create_task' ? 'disabled' : ''}>
            ${state.busyKey === 'create_task' ? 'Creating…' : 'Create Task'}
          </button>
        </div>
      </div>
    `
    : '';

  const board =
    state.taskView === 'kanban'
      ? `
        <div class="kanban">
          ${KANBAN_COLS.map((col) => {
            const items = filtered.filter((t) => String(t.status || t.state || 'todo').toLowerCase() === col);
            return `
              <div class="kanban-col">
                <div class="kanban-col-head">
                  <span>${esc(col.replaceAll('_', ' '))}</span>
                  <span class="mono muted">${items.length}</span>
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
                                  <span class="mono">${esc(key)}</span>
                                  ${t.priority ? statusPill(t.priority) : ''}
                                </div>
                                <div class="task-card-title">${esc(t.title || '(untitled)')}</div>
                                <div class="task-card-foot">
                                  <span class="muted">${esc(t.assignee?.name || t.assignee?.handle || t.assignee || 'Unassigned')}</span>
                                  ${
                                    col === 'raised' || col === 'todo'
                                      ? `<button class="btn btn--sm" data-claim-task="${esc(key)}">Claim</button>`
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
      `
      : `
        <div class="panel" style="padding:0;overflow:auto;">
          <table class="tbl">
            <thead>
              <tr><th>Key</th><th>Title</th><th>State</th><th>Priority</th><th>Assignee</th><th>Actions</th></tr>
            </thead>
            <tbody>
              ${
                filtered.length
                  ? filtered
                      .map((t) => {
                        const key = t.key || t.id || '';
                        return `
                          <tr class="${state.selectedTaskKey === key ? 'row--selected' : ''}">
                            <td class="mono">${esc(key)}</td>
                            <td><a href="#" class="link" data-select-task="${esc(key)}">${esc(t.title || '(untitled)')}</a></td>
                            <td>${statusPill(t.status || t.state || 'todo')}</td>
                            <td>${t.priority ? statusPill(t.priority) : '—'}</td>
                            <td class="muted">${esc(t.assignee?.name || t.assignee?.handle || t.assignee || 'Unassigned')}</td>
                            <td class="row-actions">
                              <button class="btn btn--sm" data-select-task="${esc(key)}">Inspect</button>
                              <button class="btn btn--sm" data-claim-task="${esc(key)}">Claim</button>
                            </td>
                          </tr>
                        `;
                      })
                      .join('')
                  : `<tr><td colspan="6" class="muted" style="text-align:center;padding:14px;">No tasks match current filters.</td></tr>`
              }
            </tbody>
          </table>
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
      <div class="panel">
        <div class="panel-head">
          <span><span class="mono">${esc(key)}</span> — ${esc(t.title || 'Loading…')}</span>
          <div class="row-actions">
            ${statusPill(curState)}
            ${t.priority ? statusPill(t.priority) : ''}
            <button class="btn btn--sm" id="claimSelectedBtn">Claim</button>
            ${
              canAttach
                ? `<button class="btn btn--sm" id="attachTaskBtn">Attach Task</button>`
                : ''
            }
            ${
              canSend
                ? `<button class="btn btn--sm btn--primary" id="workTaskChatBtn">Work on in Chat</button>`
                : ''
            }
            <button class="btn btn--sm" id="closeTaskDetailBtn">Close</button>
          </div>
        </div>
        ${
          t.body || t.description
            ? `<pre class="code-box">${esc(t.body || t.description)}</pre>`
            : `<div class="muted" style="margin-bottom:8px;">No description.</div>`
        }
        <div class="toolbar" style="margin:8px 0;justify-content:flex-start;">
          <span class="muted">Move to:</span>
          ${KANBAN_COLS.map(
            (st) =>
              `<button class="btn btn--sm ${curState === st ? 'btn--active' : ''}" data-move-to="${st}" ${curState === st ? 'disabled' : ''}>${st}</button>`,
          ).join('')}
        </div>
        <div class="split-2">
          <div>
            <div class="sub-head">Report Activity</div>
            <div class="toolbar" style="margin-bottom:5px;">
              <select class="select" id="activityKindSel">
                ${['progress', 'milestone', 'blocker', 'artifact']
                  .map((k) => `<option value="${k}" ${state.activityKind === k ? 'selected' : ''}>${k}</option>`)
                  .join('')}
              </select>
              <input class="input" id="activityInput" placeholder="What changed / proof…" value="${esc(state.activityText)}" />
              <button class="btn btn--sm" id="submitActivityBtn" ${state.busyKey === 'activity' ? 'disabled' : ''}>Report</button>
            </div>
          </div>
          <div>
            <div class="sub-head">Add Comment</div>
            <div class="toolbar" style="margin-bottom:5px;">
              <input class="input" id="commentInput" placeholder="Write a comment…" value="${esc(state.commentText)}" />
              <button class="btn btn--sm" id="submitCommentBtn" ${state.busyKey === 'comment' ? 'disabled' : ''}>Post</button>
            </div>
          </div>
        </div>
        ${
          comments.length
            ? `
              <div class="sub-head" style="margin-top:8px;">Recent Comments (${comments.length})</div>
              <div class="feed">
                ${comments
                  .slice(-5)
                  .map(
                    (c) => `
                      <div class="feed-item">
                        <div class="feed-meta"><strong>${esc(c.author?.name || c.author || 'Member')}</strong> · <span>${esc(shortTime(c.createdAt || c.created_at))}</span></div>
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
    `;
  }

  return `${toolbar}${newTaskForm}${board}${detailPanel}`;
}

function renderWorkforceTab() {
  if (!state.overview?.auth?.authenticated) return renderAuthGateBanner();
  const wf = state.workforceData;
  if (!wf) {
    return `<div class="panel muted">Loading Workforce divisions, admissions, and directory…</div>`;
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
    <div class="kpi-grid">
      <div class="kpi"><div class="kpi-label">Divisions</div><div class="kpi-val">${divisions.length}</div></div>
      <div class="kpi"><div class="kpi-label">Run Admissions</div><div class="kpi-val">${admissions.length}</div></div>
      <div class="kpi"><div class="kpi-label">Humans &amp; Agents</div><div class="kpi-val">${peopleAll.length}</div></div>
      <div class="kpi"><div class="kpi-label">Workforce Places</div><div class="kpi-val">${places.length}</div></div>
    </div>

    <div class="split-2">
      <div class="panel">
        <div class="panel-head"><span>Divisions &amp; Teams (${divisions.length})</span></div>
        ${
          divisions.length
            ? `<div class="feed">
                ${divisions
                  .map((d) => {
                    const id = d.id || d.divisionId || d.slug || '';
                    return `
                      <div class="feed-item">
                        <div class="toolbar">
                          <div>
                            <strong>${esc(d.name || d.title || id)}</strong>
                            <span class="mono muted" style="margin-left:6px;">${esc(d.slug || id)}</span>
                          </div>
                          <div class="row-actions">
                            ${d.status ? statusPill(d.status) : ''}
                            <button class="btn btn--sm" data-inspect-div="${esc(id)}">Home</button>
                          </div>
                        </div>
                        ${d.mission || d.description ? `<div class="muted">${esc(d.mission || d.description)}</div>` : ''}
                      </div>
                    `;
                  })
                  .join('')}
              </div>`
            : `<div class="muted">${esc(wf.divisions?.error || 'No divisions found.')}</div>`
        }
        ${
          state.selectedDivisionHome
            ? `
              <div class="sub-head" style="margin-top:8px;">Division Home (${esc(state.selectedDivisionId)})</div>
              <pre class="code-box">${esc(JSON.stringify(state.selectedDivisionHome, null, 2).slice(0, 3000))}</pre>
            `
            : ''
        }
      </div>

      <div class="panel">
        <div class="panel-head"><span>Active Run Admissions (${admissions.length})</span></div>
        ${
          admissions.length
            ? `<div class="feed">
                ${admissions
                  .map((a) => {
                    const id = a.admissionId || a.id || '';
                    const pending = state.pendingRevokeId === id;
                    return `
                      <div class="feed-item">
                        <div class="toolbar">
                          <div>
                            <span class="mono">${esc(id)}</span>
                            <span class="muted" style="margin-left:6px;">${esc(a.agentId || a.agent?.name || a.subject || '')}</span>
                          </div>
                          <div class="row-actions">
                            ${statusPill(a.status || 'active')}
                            ${
                              pending
                                ? `<button class="btn btn--sm btn--danger" data-confirm-revoke="${esc(id)}">Confirm Revoke</button>
                                   <button class="btn btn--sm" id="cancelRevokeBtn">Cancel</button>`
                                : `<button class="btn btn--sm" data-ask-revoke="${esc(id)}">Revoke</button>`
                            }
                          </div>
                        </div>
                        <div class="muted">Scope: ${esc(a.scope || a.divisionId || 'workspace')} · ${esc(shortTime(a.createdAt || a.issuedAt))}</div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>`
            : `<div class="muted">${esc(wf.admissions?.error || 'No active run admissions.')}</div>`
        }
      </div>
    </div>

    <div class="panel">
      <div class="panel-head">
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
          ? `<div class="check-grid">
              ${people
                .slice(0, 60)
                .map((p) => {
                  const kind = p.kind || (p.isAgent ? 'agent' : 'human');
                  return `
                    <div class="check-row">
                      <div>
                        <strong>${esc(p.name || p.handle || p.id)}</strong>
                        <div class="muted" style="font-size:11px;">${esc(p.role || p.title || p.handle || '')}</div>
                      </div>
                      ${statusPill(kind)}
                    </div>
                  `;
                })
                .join('')}
            </div>`
          : `<div class="muted">${esc(wf.people?.error || 'No roster entries returned.')}</div>`
      }
    </div>
  `;
}

function renderInboxTab() {
  if (!state.overview?.auth?.authenticated) return renderAuthGateBanner();
  const data = state.inboxData || { inbox: state.overview?.inbox, events: null };
  const items = extractArray(data.inbox, ['notifications', 'items', 'inbox', 'data']);
  const events = extractArray(data.events, ['events', 'items', 'data']);

  return `
    <div class="toolbar">
      <label class="toggle">
        <input type="checkbox" id="inboxUnreadToggle" ${state.inboxUnreadOnly ? 'checked' : ''} />
        <span>Unread only</span>
      </label>
      <button class="btn btn--sm" id="reloadInboxBtn">Refresh Inbox</button>
    </div>

    <div class="split-2">
      <div class="panel">
        <div class="panel-head"><span>Inbox Notifications (${items.length})</span></div>
        ${
          items.length
            ? `<div class="feed">
                ${items
                  .map((n) => {
                    const id = n.id || n.notificationId || '';
                    const unread = n.unread === true || n.read === false || !n.readAt;
                    return `
                      <div class="feed-item ${unread ? 'feed-item--unread' : ''}">
                        <div class="toolbar">
                          <div>
                            <strong>${esc(n.title || n.subject || n.kind || 'Notification')}</strong>
                            ${n.kind ? statusPill(n.kind) : ''}
                          </div>
                          <span class="muted">${esc(shortTime(n.createdAt || n.created_at))}</span>
                        </div>
                        ${n.body || n.message ? `<div style="margin:4px 0;">${esc(n.body || n.message)}</div>` : ''}
                        <div class="row-actions" style="margin-top:5px;">
                          ${unread ? `<button class="btn btn--sm" data-inbox-act="mark_read" data-inbox-id="${esc(id)}">Mark Read</button>` : ''}
                          <button class="btn btn--sm" data-inbox-act="snooze" data-inbox-id="${esc(id)}">Snooze 1h</button>
                          <button class="btn btn--sm" data-inbox-act="archive" data-inbox-id="${esc(id)}">Archive</button>
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>`
            : `<div class="muted">${esc(data.inbox?.error || 'Inbox is clear.')}</div>`
        }
      </div>

      <div class="panel">
        <div class="panel-head"><span>Recent Task Events (${events.length})</span></div>
        ${
          events.length
            ? `<div class="feed">
                ${events
                  .slice(0, 40)
                  .map(
                    (ev) => `
                      <div class="feed-item">
                        <div class="toolbar">
                          <span class="mono">${esc(ev.taskKey || ev.key || ev.type || 'event')}</span>
                          <span class="muted">${esc(shortTime(ev.createdAt || ev.timestamp))}</span>
                        </div>
                        <div>${esc(ev.summary || ev.message || ev.type || JSON.stringify(ev))}</div>
                      </div>
                    `,
                  )
                  .join('')}
              </div>`
            : `<div class="muted">No recent task events.</div>`
        }
      </div>
    </div>
  `;
}

function renderCanvasesTab() {
  if (!state.overview?.auth?.authenticated) return renderAuthGateBanner();
  const data = state.canvasesData || { canvases: null, skills: state.overview?.skills };
  const canvases = extractArray(data.canvases, ['canvases', 'items', 'data']);
  const skills = extractArray(data.skills, ['skills', 'items', 'data']);
  const canAttach = Boolean(state.caps.updateModelContext);

  return `
    <div class="split-2">
      <div class="panel">
        <div class="panel-head">
          <span>Project Canvases (${canvases.length})</span>
          <button class="btn btn--sm" id="reloadCanvasesBtn">Refresh</button>
        </div>
        ${
          canvases.length
            ? `<div class="feed">
                ${canvases
                  .map((c) => {
                    const id = c.slug || c.id || c.name || '';
                    return `
                      <div class="feed-item ${state.selectedCanvasId === id ? 'row--selected' : ''}">
                        <div class="toolbar">
                          <div>
                            <strong>${esc(c.name || id)}</strong>
                            <span class="mono muted" style="margin-left:6px;">${esc(c.project || '')}</span>
                          </div>
                          <button class="btn btn--sm" data-open-canvas="${esc(id)}">Inspect</button>
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>`
            : `<div class="muted">${esc(data.canvases?.error || 'No project canvases found.')}</div>`
        }
        ${
          state.selectedCanvasDetail
            ? `
              <div class="toolbar" style="margin-top:8px;">
                <span class="sub-head" style="margin:0;">Canvas: ${esc(state.selectedCanvasId)}</span>
                ${canAttach ? `<button class="btn btn--sm" id="attachCanvasBtn">Attach Canvas</button>` : ''}
              </div>
              <pre class="code-box">${esc(JSON.stringify(state.selectedCanvasDetail, null, 2).slice(0, 4000))}</pre>
            `
            : ''
        }
      </div>

      <div class="panel">
        <div class="panel-head"><span>Assigned Agent Skills (${skills.length})</span></div>
        ${
          skills.length
            ? `<div class="feed">
                ${skills
                  .map((sk) => {
                    const slug = sk.slug || sk.name || sk.id || '';
                    return `
                      <div class="feed-item ${state.selectedSkillId === slug ? 'row--selected' : ''}">
                        <div class="toolbar">
                          <div>
                            <strong>${esc(sk.name || slug)}</strong>
                            ${sk.description ? `<div class="muted" style="font-size:11px;">${esc(sk.description)}</div>` : ''}
                          </div>
                          <button class="btn btn--sm" data-open-skill="${esc(slug)}">Read</button>
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>`
            : `<div class="muted">${esc(data.skills?.error || 'No platform skills assigned.')}</div>`
        }
        ${
          state.selectedSkillDetail
            ? `
              <div class="toolbar" style="margin-top:8px;">
                <span class="sub-head" style="margin:0;">Skill: ${esc(state.selectedSkillId)}</span>
                ${canAttach ? `<button class="btn btn--sm" id="attachSkillBtn">Attach Skill</button>` : ''}
              </div>
              <pre class="code-box">${esc(
                typeof state.selectedSkillDetail === 'string'
                  ? state.selectedSkillDetail.slice(0, 4000)
                  : (state.selectedSkillDetail.content || JSON.stringify(state.selectedSkillDetail, null, 2)).slice(0, 4000),
              )}</pre>
            `
            : ''
        }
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
  const tasksCount = getAllTasks().length;
  const inboxItems = extractArray(state.inboxData?.inbox ?? ov?.inbox, ['notifications', 'items', 'inbox', 'data']);
  const unreadCount = inboxItems.filter((n) => n && (n.unread === true || n.read === false || !n.readAt)).length;

  let bodyHtml = '';
  if (state.tab === 'identity') bodyHtml = renderIdentityTab();
  else if (state.tab === 'tasks') bodyHtml = renderTasksTab();
  else if (state.tab === 'workforce') bodyHtml = renderWorkforceTab();
  else if (state.tab === 'inbox') bodyHtml = renderInboxTab();
  else if (state.tab === 'canvases') bodyHtml = renderCanvasesTab();

  root.innerHTML = `
    <div class="shell">
      <header class="topbar">
        <div class="brand">
          <img src="${window.__XENO_AGENT_LOGO__ || ''}" alt="XENO Agent" />
          <div>
            <div class="brand-title">XENO Agent</div>
            <div class="brand-sub">xenosystem.ai/api/mcp · ${esc(catCount)} categories</div>
          </div>
        </div>
        <div class="row-actions">
          ${authed ? `<span class="mono muted">${esc(ag?.agentId || ag?.handle || ov?.auth?.tokenKind)}</span>` : ''}
          ${statusPill(authed ? 'connected' : 'sign-in required')}
          <button class="btn btn--sm" id="refreshAllBtn" ${state.loading ? 'disabled' : ''}>${state.loading ? 'Syncing…' : 'Refresh'}</button>
        </div>
      </header>

      <nav class="tabs" role="tablist">
        <button class="tab ${state.tab === 'identity' ? 'tab--active' : ''}" data-tab="identity">Identity &amp; Scope</button>
        <button class="tab ${state.tab === 'tasks' ? 'tab--active' : ''}" data-tab="tasks">Tasks Board${authed ? ` (${tasksCount})` : ''}</button>
        <button class="tab ${state.tab === 'workforce' ? 'tab--active' : ''}" data-tab="workforce">Workforce &amp; Divisions</button>
        <button class="tab ${state.tab === 'inbox' ? 'tab--active' : ''}" data-tab="inbox">Inbox &amp; Events${unreadCount ? ` (${unreadCount})` : ''}</button>
        <button class="tab ${state.tab === 'canvases' ? 'tab--active' : ''}" data-tab="canvases">Canvases &amp; Skills</button>
      </nav>

      <main class="content">
        ${state.error ? `<div class="banner banner--err">${esc(state.error)}</div>` : ''}
        ${state.notice ? `<div class="banner banner--ok">${esc(state.notice)}</div>` : ''}
        ${bodyHtml}
      </main>
    </div>
  `;

  bindEvents();
}

function bindEvents() {
  $('refreshAllBtn')?.addEventListener('click', () => {
    if (state.tab === 'tasks') loadTasks();
    else if (state.tab === 'workforce') loadWorkforce();
    else if (state.tab === 'inbox') loadInbox();
    else if (state.tab === 'canvases') loadCanvasesAndSkills();
    else loadOverview();
  });

  document.querySelectorAll('[data-tab]').forEach((el) => {
    el.addEventListener('click', () => {
      state.tab = el.dataset.tab;
      render();
      if (state.tab === 'tasks' && !state.tasksData) loadTasks();
      else if (state.tab === 'workforce' && !state.workforceData) loadWorkforce();
      else if (state.tab === 'inbox' && !state.inboxData) loadInbox();
      else if (state.tab === 'canvases' && !state.canvasesData) loadCanvasesAndSkills();
    });
  });

  $('startOAuthBtn')?.addEventListener('click', startOAuth);
  $('reopenOAuthBtn')?.addEventListener('click', () => openExternalUrl(state.oauthPendingUrl));
  $('recheckAuthBtn')?.addEventListener('click', loadOverview);
  $('logoutOAuthBtn')?.addEventListener('click', logoutOAuth);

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

// Register handlers BEFORE app.connect() so initial tool input/result is never missed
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
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

// Optional preview bootstrap hook for headless visual verification (never used in production)
if (typeof window !== 'undefined' && window.__XENO_AGENT_PREVIEW_STATE__) {
  const pv = window.__XENO_AGENT_PREVIEW_STATE__;
  if (pv.theme) applyDocumentTheme(pv.theme);
  if (pv.styles) applyHostStyleVariables(pv.styles);
  Object.assign(state, pv.state || {});
  render();
} else {
  render();
  await app.connect();
  const hostCtx = app.getHostContext();
  if (hostCtx?.theme) applyDocumentTheme(hostCtx.theme);
  if (hostCtx?.styles?.variables) applyHostStyleVariables(hostCtx.styles.variables);
  state.caps = app.getHostCapabilities() || {};
  render();
  if (!state.overview) {
    loadOverview();
  }
}
