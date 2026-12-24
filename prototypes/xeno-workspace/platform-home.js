/* platform-home.js — Live Overview Command Center & Mode Homes (Stage 1 Full Platform Loop).
 *
 * Driven by one concurrent server read (`GET /api/workspace/command-center`) and a live SSE stream
 * (`GET /api/workspace/events`) so Overview and every Mode Home reflect real, live platform facts:
 *   - Universal Quick-Dispatch bar + Personal ACP online status
 *   - XENO Anima Pulse & latest proactive briefs (with inline Wake / Open)
 *   - Unified actionable Needs You (Tasks, Anima Soul Keep/Discard, ACP permissions, Handoffs, Automate, Media)
 *   - Real Running Now (Anima wakes, Personal ACP turns, Cloud Agents, Media gens, Automate, Compute VMs)
 *   - Live Divisions Command Strip (Objectives %, active runs, open/blocked tasks, budget meter)
 *   - Real Postgres-hydrated Projects rollups (task counts, computed health, milestone, owning Division)
 *   - Mode-native 7-day KPIs & unified Recent Work across Canvases, Tasks, Anima, Docs, Media, Chats & Files
 */
(() => {
  const P = window.XENO_PLATFORM;
  if (!P || !P.served) { window.XENO_HOME_LIVE = { served: false }; return; }
  const X = () => window.XW, api = P.api;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = (k) => { try { return X()?.ic?.(k) || ''; } catch { return ''; } };
  const toast = (m) => { try { X()?.toast?.(m); } catch {} };

  const H = {
    status: 'loading',
    snapshot: null,
    area: null,
    selectedDivisionId: null,
    sse: null,
    sseConnected: false,
    inflight: null,
    debounceTimer: null,
    actedIds: new Map(), // id -> status text for instant optimistic feedback
  };

  window.XENO_MODE_KPIS = {};
  window.XENO_BADGES = {};
  // Strip prototype sample running rows, area tables & home fixtures so live platform views NEVER leak demo data
  try { for (const zs of Object.values(window.XENO_MODE_ZONES || {})) for (const z of zs || []) delete z.work; } catch {}
  try { for (const a of Object.values(window.XENO_PG_AREAS || {})) if (a && Array.isArray(a.rows)) a.rows = []; } catch {}
  try {
    const H0 = window.XENO_HOME;
    if (H0) {
      if (H0.studio) { H0.studio.jobs = []; H0.studio.queued = []; }
      if (H0.dev) { H0.dev.logs = {}; H0.dev.schedule = []; }
      if (H0.social) { H0.social.posts = []; H0.social.conv = []; H0.social.reach = []; }
      if (H0.office) { H0.office.agenda = []; H0.office.mail = []; }
      if (H0.corpo) { H0.corpo.revenue = []; H0.corpo.pipeline = []; H0.corpo.tickets = []; }
    }
  } catch {}

  const agoShort = (iso) => {
    if (!iso) return '';
    const ts = Date.parse(iso);
    if (!Number.isFinite(ts)) return '';
    const m = Math.max(0, Math.round((Date.now() - ts) / 60_000));
    if (m < 1) return 'just now';
    if (m < 60) return `${m}m ago`;
    if (m < 1440) return `${Math.round(m / 60)}h ago`;
    return `${Math.round(m / 1440)}d ago`;
  };

  const wsQuery = () => {
    try {
      const w = window.XA?.currentWorkspace?.() || window.XENO_SCOPE?.current?.();
      const id = w && !w.personal ? (w.uuid || w.id) : null;
      return id && /^[0-9a-f-]{36}$/i.test(String(id)) ? String(id) : null;
    } catch { return null; }
  };

  function hydrateProjectsFromSnapshot(projects) {
    if (!Array.isArray(projects) || !projects.length) return;
    const byId = new Map(projects.map((p) => [String(p.id), p]));
    const items = window.XENO_PG_PROJECTS?.items;
    if (Array.isArray(items)) {
      for (const item of items) {
        const live = byId.get(String(item.id));
        if (!live) continue;
        item.tasks = { total: live.tasks.total, done: live.tasks.done };
        item.health = live.health;
        item.milestone = { title: live.milestone?.title || 'No open tasks', due: live.milestone?.due || '—' };
        item.needsYou = live.needsYou || 0;
        item.divisionId = live.divisionId || null;
        item.divisionName = live.divisionName || null;
        item.canvasCount = live.canvasCount || 0;
        item.activeRuns = live.activeRuns || 0;
      }
    }
  }

  function repaintHome() {
    try {
      const v = X()?.S?.view;
      if (v === 'dashboard' || v === 'mode' || v === 'projects') X()?.render?.();
    } catch {}
  }

  async function load({ silent = false } = {}) {
    if (H.inflight) return H.inflight;
    if (!silent && !H.snapshot) H.status = 'loading';
    const ws = wsQuery();
    const q = ws ? `?workspace=${encodeURIComponent(ws)}` : '';
    H.inflight = (async () => {
      try {
        const r = await api('GET', '/api/workspace/command-center' + q);
        if (r && r.ok && r.d) {
          H.snapshot = r.d;
          H.status = 'ready';
          window.XENO_MODE_KPIS = r.d.modeKpis && typeof r.d.modeKpis === 'object' ? r.d.modeKpis : {};
          hydrateProjectsFromSnapshot(r.d.projects);
        } else if (!H.snapshot) {
          H.status = 'error';
        }
      } catch {
        if (!H.snapshot) H.status = 'error';
      } finally {
        H.inflight = null;
        repaintHome();
      }
    })();
    return H.inflight;
  }

  function scheduleReload(delay = 350) {
    clearTimeout(H.debounceTimer);
    H.debounceTimer = setTimeout(() => load({ silent: true }), delay);
  }

  function broadcastWorkspaceDirty(detail = {}) {
    try {
      window.dispatchEvent(new CustomEvent('xeno:workspace-dirty', { detail }));
    } catch { /* ignore */ }
  }

  function connectSse() {
    if (H.sse || typeof EventSource === 'undefined') return;
    try {
      const es = new EventSource('/api/workspace/events', { withCredentials: true });
      H.sse = es;
      es.addEventListener('ready', () => { H.sseConnected = true; });
      es.addEventListener('dirty', (ev) => {
        let detail = { source: 'sse' };
        try { if (ev?.data) detail = JSON.parse(ev.data); } catch {}
        scheduleReload(250);
        broadcastWorkspaceDirty(detail);
      });
      es.onerror = () => {
        H.sseConnected = false;
        try { es.close(); } catch {}
        H.sse = null;
        if (document.visibilityState === 'visible') {
          setTimeout(connectSse, 8000);
        }
      };
    } catch { /* EventSource unavailable */ }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      connectSse();
      scheduleReload(150);
    } else if (H.sse) {
      try { H.sse.close(); } catch {}
      H.sse = null;
      H.sseConnected = false;
    }
  });

  // ── Renderers for Overview & Mode Homes ─────────────────────────────────────

  function quickDispatchBar() {
    const pulse = H.snapshot?.animaPulse;
    const acpOn = (pulse?.acpBridgesOnline || 0) > 0;
    const acpProvs = Array.isArray(pulse?.acpProviders) ? pulse.acpProviders : [];
    const acpText = acpOn
      ? `Personal ACP · ${acpProvs.length ? acpProvs.slice(0, 2).join(', ') : 'Online'}`
      : 'Connect Personal ACP';
    return `<div class="cc-dispatch" data-cc-dispatch>
      <button class="cc-dispatch-btn" data-cc-go="tasks">${ic('check')}Tasks</button>
      <button class="cc-dispatch-btn" data-cc-go="canvas">${ic('grid')}Canvas</button>
      <button class="cc-dispatch-btn" data-cc-go="projects">${ic('folder')}Projects</button>
      <button class="cc-dispatch-btn" data-cc-go="anima">${ic('bot')}Anima</button>
      <button class="cc-dispatch-btn" data-cc-go="divisions">${ic('layers')}Divisions</button>
      <button class="cc-dispatch-btn" data-cc-go="agent">${ic('chat')}Agent</button>
      <button class="cc-acp-pill${acpOn ? ' on' : ''}" data-cc-go="acp" title="Personal ACP Bridge status">
        <i class="cc-live-sq${acpOn ? ' on' : ''}"></i>
        <span>${esc(acpText)}</span>
      </button>
    </div>`;
  }

  function animaPulseSection() {
    const pulse = H.snapshot?.animaPulse;
    if (!pulse) return '';
    const briefs = Array.isArray(pulse.latestBriefs) ? pulse.latestBriefs : [];
    const minds = Array.isArray(pulse.minds) ? pulse.minds : [];
    const acpOn = (pulse.acpBridgesOnline || 0) > 0;
    const headStats = pulse.totalMinds
      ? `<span><b>${pulse.totalMinds}</b> Minds</span>
         <span><b>${pulse.awakeMinds}</b> active</span>
         ${pulse.pendingProposals ? `<span><b>${pulse.pendingProposals}</b> Soul proposals</span>` : ''}
         <span><b>${pulse.acpBridgesOnline}</b> Personal ACP ${pulse.acpBridgesOnline === 1 ? 'host' : 'hosts'}</span>`
      : `<span><b>Personal ACP:</b> ${acpOn ? 'Online (0 cr)' : 'Offline'}</span>
         <span><b>XENO API Native:</b> 37 MCP domains ready</span>
         <span><b>Cloud Agent VM:</b> Standby</span>`;

    const briefHtml = briefs.length
      ? briefs.slice(0, 2).map((b) => `<div class="cc-brief">
          <div class="cc-brief-h">
            <b>${esc(b.animaName)} · ${esc(b.sourceKind || 'brief')}</b>
            <span>${esc(agoShort(b.at))}</span>
          </div>
          <p>${esc(b.summary)}</p>
        </div>`).join('')
      : `<div class="cc-brief">
          <div class="cc-brief-h"><b>Proactive Executive Briefs</b><span>Ready</span></div>
          <p>${pulse.totalMinds
            ? 'Wake a Mind or enable the 08:30 Morning Brief preset to receive workspace summaries right here on Overview.'
            : 'Always-on Minds run across Personal ACP, XENO API Native, or Cloud VM — delivering daily briefs, mechanical action approvals, and multi-Mind Swarms.'}</p>
        </div>`;

    const mindsHtml = minds.length
      ? `<div class="cc-minds">${minds.slice(0, 4).map((m) => {
        const isLive = m.state === 'awake' || m.state === 'waking';
        return `<button class="cc-mind-row" data-cc-open-anima="${esc(m.id)}">
          <i class="cc-live-sq${isLive ? ' on' : ''}"></i>
          <span class="cc-mind-meta"><b>${esc(m.name)}</b><small>${esc(m.role || m.autonomyMode)} · ${m.soulCount} Soul · ${m.activeTriggers} triggers</small></span>
          <span class="cc-chip${isLive ? ' live' : ''}">${esc(m.state)}</span>
        </button>`;
      }).join('')}</div>`
      : `<div class="cc-minds">
          <button class="cc-mind-row" data-cc-go="anima">
            <i class="cc-live-sq on"></i>
            <span class="cc-mind-meta"><b>Launch your first always-on Mind</b><small>Morning Briefs · Approval pauses · Telegram / Discord / Slack / Email</small></span>
            <span class="cc-chip live">Create</span>
          </button>
        </div>`;

    return `<section class="hm2-sec" data-cc-anima>
      <div class="hm2-h">
        <h2>XENO Anima</h2>
        <span class="hm2-sub">${H.sseConnected ? 'live' : 'synced'}</span>
        <button class="hm2-link" data-cc-go="anima">Manage Anima ${ic('right')}</button>
      </div>
      <div class="cc-pulse">
        <div class="cc-pulse-top">
          <div class="cc-pulse-stats">${headStats}</div>
          <div class="cc-pulse-acts">
            <button class="cc-btn-sm" data-cc-refresh>Refresh</button>
            <button class="cc-btn-sm primary" data-cc-go="anima">${pulse.totalMinds ? 'Open Anima' : 'New Mind'}</button>
          </div>
        </div>
        <div class="cc-pulse-grid">${briefHtml}${mindsHtml}</div>
      </div>
    </section>`;
  }

  function selectedDivision() {
    if (!H.selectedDivisionId) return null;
    const divs = Array.isArray(H.snapshot?.divisions) ? H.snapshot.divisions : [];
    const hit = divs.find((d) => String(d.id) === String(H.selectedDivisionId));
    if (!hit) { H.selectedDivisionId = null; return null; }
    return hit;
  }

  function divisionProjectIds(divId) {
    if (!divId) return null;
    const projs = Array.isArray(H.snapshot?.projects) ? H.snapshot.projects : [];
    return new Set(projs.filter((p) => String(p.divisionId || '') === String(divId)).map((p) => String(p.id)));
  }

  function needsSection(modeId = null) {
    const raw = Array.isArray(H.snapshot?.needsYou) ? H.snapshot.needsYou : [];
    const div = !modeId ? selectedDivision() : null;
    const divProjs = div ? divisionProjectIds(div.id) : null;
    let list = modeId ? raw.filter((n) => n.area === modeId) : raw;
    if (div) {
      list = list.filter((n) => {
        const m = n.meta || {};
        if (m.divisionId && String(m.divisionId) === String(div.id)) return true;
        if (m.sourceDivisionId && String(m.sourceDivisionId) === String(div.id)) return true;
        if (m.targetDivisionId && String(m.targetDivisionId) === String(div.id)) return true;
        if (m.projectId && divProjs && divProjs.has(String(m.projectId))) return true;
        return false;
      });
    }
    if (!list.length && !div) return '';
    const iconOf = (kind) => ({
      task_review: 'check',
      task_blocked: 'alert',
      anima_soul_proposal: 'bot',
      anima_wake_failed: 'bot',
      acp_permission: 'shield',
      handoff_offered: 'layers',
      automate_failed: 'bolt',
      media_approval: 'image',
      schedule_failed: 'clock',
    }[kind] || 'bell');

    const card = (n) => {
      const doneText = H.actedIds.get(n.id);
      let acts = '';
      if (doneText) {
        acts = `<span class="cc-chip">${esc(doneText)}</span>`;
      } else if (n.kind === 'handoff_offered' && n.meta?.handoffId) {
        acts = `<button class="cc-btn-sm primary" data-cc-handoff="accept" data-hid="${esc(n.meta.handoffId)}" data-nid="${esc(n.id)}">Accept</button>
                <button class="cc-btn-sm" data-cc-handoff="decline" data-hid="${esc(n.meta.handoffId)}" data-nid="${esc(n.id)}">Decline</button>`;
      } else if (n.kind === 'anima_circuit_open' && n.meta?.swarmId) {
        acts = `<button class="cc-btn-sm primary" data-cc-reset-circuit="${esc(n.meta.swarmId)}" data-nid="${esc(n.id)}">Reset circuit</button>
                <button class="cc-btn-sm" data-cc-open-need="${esc(n.id)}">Swarms</button>`;
      } else if (n.kind === 'anima_approval' && n.meta?.approvalId) {
        acts = `<button class="cc-btn-sm primary" data-cc-approve="approved" data-apid="${esc(n.meta.approvalId)}" data-nid="${esc(n.id)}">Approve</button>
                <button class="cc-btn-sm" data-cc-approve="rejected" data-apid="${esc(n.meta.approvalId)}" data-nid="${esc(n.id)}">Reject</button>`;
      } else if (n.kind === 'anima_soul_proposal' && n.meta?.animaId && n.meta?.entryId) {
        acts = `<button class="cc-btn-sm primary" data-cc-soul="kept" data-aid="${esc(n.meta.animaId)}" data-eid="${esc(n.meta.entryId)}" data-nid="${esc(n.id)}">Keep</button>
                <button class="cc-btn-sm" data-cc-soul="discarded" data-aid="${esc(n.meta.animaId)}" data-eid="${esc(n.meta.entryId)}" data-nid="${esc(n.id)}">Discard</button>`;
      } else {
        acts = `<button class="cc-btn-sm primary" data-cc-open-need="${esc(n.id)}">${esc(n.actionLabel || 'Open')}</button>`;
      }
      return `<div class="cc-need" data-cc-need="${esc(n.id)}">
        <span class="cc-need-ic">${ic(iconOf(n.kind))}</span>
        <div class="cc-need-body">
          <b>${esc(n.title)}</b>
          <small>${esc(n.detail || '')}${n.at ? ` · ${esc(agoShort(n.at))}` : ''}</small>
        </div>
        <div class="cc-need-acts">${acts}</div>
      </div>`;
    };

    const bodyHtml = list.length
      ? `<div class="cc-needs-grid">${list.slice(0, 8).map(card).join('')}</div>`
      : `<div class="hm2-empty"><p>Nothing waiting in <b>${esc(div.name)}</b> right now.</p><button class="cc-btn-sm" data-cc-filter-div="">Show all divisions</button></div>`;

    const hasFailedRuns = list.some((n) => n.kind === 'automate_failed' || n.kind === 'schedule_failed' || n.kind === 'anima_wake_failed' || n.kind === 'run_failed' || n.kind === 'workflow_failed');
    return `<section class="hm2-sec" data-cc-needs>
      <div class="hm2-h">
        <h2>Needs you</h2>
        <span class="hm2-count">${list.length}</span>
        ${div ? `<button class="cc-chip live" data-cc-filter-div="" title="Clear division filter">${esc(div.name)} ×</button>` : '<span class="hm2-sub">human-in-the-loop approvals, reviews, handoffs & blockers</span>'}
        ${hasFailedRuns ? '<button class="cc-btn-sm" data-cc-clear-failed title="Archive failed run alerts">Clear failed</button>' : ''}
        <button class="hm2-link" data-nt-viewall-page>Inbox ${ic('right')}</button>
      </div>
      ${bodyHtml}
    </section>`;
  }

  function runningSection(modeId = null) {
    const raw = Array.isArray(H.snapshot?.runningNow) ? H.snapshot.runningNow : [];
    const list = modeId ? raw.filter((r) => r.area === modeId) : raw;
    if (!list.length) return '';
    return `<section class="hm2-sec" data-cc-running>
      <div class="hm2-h">
        <h2>Running now</h2>
        <span class="hm2-count">${list.length}</span>
        <span class="hm2-sub">live across Anima, Personal ACP, Agents, Media, Automate & Compute</span>
      </div>
      <div class="cc-runs">${list.slice(0, 8).map((r) => `<button class="cc-run" data-cc-open-run="${esc(r.id)}">
        <i class="cc-live-sq on"></i>
        <span class="cc-run-t"><b>${esc(r.title)}</b><small>${esc(r.engine)} · ${esc(r.state)}${r.detail ? ` · ${esc(r.detail)}` : ''}</small></span>
        <span class="cc-chip live">${esc(agoShort(r.startedAt) || 'Live')}</span>
      </button>`).join('')}</div>
    </section>`;
  }

  function divisionsSection() {
    const divs = Array.isArray(H.snapshot?.divisions) ? H.snapshot.divisions : [];
    if (!divs.length) return '';
    const activeDiv = selectedDivision();
    return `<section class="hm2-sec" data-cc-divisions>
      <div class="hm2-h">
        <h2>Divisions</h2>
        <span class="hm2-count">${divs.length}</span>
        ${activeDiv ? `<button class="cc-chip live" data-cc-filter-div="" title="Show all divisions">Filtered: ${esc(activeDiv.name)} · Clear</button>` : '<span class="hm2-sub">click a division to slice Overview · open for org home</span>'}
        <button class="hm2-link" data-cc-go="divisions">Org chart ${ic('right')}</button>
      </div>
      <div class="cc-divs">${divs.slice(0, 6).map((d) => {
        const pct = d.objectivesProgress != null ? d.objectivesProgress : 0;
        const isSel = activeDiv && String(activeDiv.id) === String(d.id);
        const budgetStr = d.budgetCapCredits != null
          ? `${Math.round(d.budgetSpentCredits || 0)}/${Math.round(d.budgetCapCredits)} cr`
          : null;
        return `<div class="cc-div${isSel ? ' is-selected' : ''}" role="button" tabindex="0" data-cc-filter-div="${esc(isSel ? '' : d.id)}" aria-pressed="${isSel ? 'true' : 'false'}">
          <div class="cc-div-h">
            <b>${esc(d.name)}</b>
            <span style="display:inline-flex;align-items:center;gap:6px">
              ${d.blockedTasks ? `<span class="cc-chip warn">${d.blockedTasks} blocked</span>` : d.activeRuns ? `<span class="cc-chip live">${d.activeRuns} live</span>` : `<span class="cc-chip">${d.projectCount} proj</span>`}
              <button type="button" class="cc-btn-sm" data-cc-open-div="${esc(d.id)}" title="Open ${esc(d.name)} Division Home">Open</button>
            </span>
          </div>
          ${d.objectivesProgress != null ? `<div class="cc-div-bar"><i style="width:${pct}%"></i></div>` : ''}
          <div class="cc-div-metrics">
            <span><b>${d.projectCount}</b> projects</span>
            <span><b>${d.agentCount}</b> agents</span>
            <span><b>${d.openTasks}</b> open tasks</span>
            ${d.objectivesTotal ? `<span><b>${pct}%</b> objectives</span>` : ''}
            ${d.openHandoffs ? `<span><b>${d.openHandoffs}</b> handoffs</span>` : ''}
            ${budgetStr ? `<span><b>${esc(budgetStr)}</b></span>` : ''}
          </div>
        </div>`;
      }).join('')}</div>
    </section>`;
  }

  function projectsSection(modeId = null) {
    const raw = Array.isArray(H.snapshot?.projects) ? H.snapshot.projects : [];
    const div = !modeId ? selectedDivision() : null;
    let list = modeId ? raw.filter((p) => p.area === modeId) : raw;
    if (div) list = list.filter((p) => String(p.divisionId || '') === String(div.id));
    if (!list.length && !div) return '';
    const healthLabel = { on_track: 'On track', at_risk: 'At risk', blocked: 'Blocked' };
    const grid = list.length
      ? `<div class="cc-projs">${list.slice(0, 6).map((p) => {
        const done = p.tasks?.done || 0;
        const total = p.tasks?.total || 0;
        const pct = total > 0 ? Math.round((done / total) * 100) : 0;
        const badge = p.divisionName || (p.area ? P.areaName(p.area) : 'Overview');
        return `<button class="cc-proj" data-cc-open-proj="${esc(p.id)}" data-cc-proj-name="${esc(p.name)}">
          <div class="cc-proj-h">
            <span>${esc(badge)}</span>
            ${p.health ? `<span class="cc-chip${p.health === 'blocked' ? ' warn' : ''}">${esc(healthLabel[p.health] || p.health)}</span>` : ''}
          </div>
          <b>${esc(p.name)}</b>
          <div class="cc-div-bar"><i style="width:${pct}%"></i></div>
          <span class="cc-proj-meta">${done}/${total} tasks${p.canvasCount ? ` · ${p.canvasCount} canvas` : ''}${p.activeRuns ? ` · ${p.activeRuns} live` : ''} · ${esc(p.milestone?.title || 'No open tasks')}</span>
        </button>`;
      }).join('')}</div>`
      : `<div class="hm2-empty"><p>No active projects in <b>${esc(div.name)}</b> yet.</p><button class="cc-btn-sm primary" data-xa="newProject">New project</button><button class="cc-btn-sm" data-cc-filter-div="">Show all</button></div>`;
    return `<section class="hm2-sec" data-cc-projects>
      <div class="hm2-h">
        <h2>Projects</h2>
        ${div ? `<button class="cc-chip live" data-cc-filter-div="" title="Clear division filter">${esc(div.name)} ×</button>` : '<span class="hm2-sub">live task progress, milestones & division ownership</span>'}
        <button class="hm2-link" data-go="projects">All projects ${ic('right')}</button>
      </div>
      ${grid}
    </section>`;
  }

  function recentSection(modeId = null) {
    const raw = Array.isArray(H.snapshot?.recentWork) ? H.snapshot.recentWork : [];
    const list = modeId ? raw.filter((r) => r.area === modeId) : raw;
    const title = modeId ? `Your work in ${P.areaName(modeId)}` : 'Recent work';
    const iconOf = (k) => ({ canvas: 'grid', task: 'check', anima: 'bot', doc: 'file', media: 'image', project: 'folder', chat: 'chat', file: 'lib' }[k] || 'file');

    if (!list.length) {
      if (!modeId) return '';
      return `<section class="hm2-sec" data-home-work-sec>
        <div class="hm2-h"><h2>${esc(title)}</h2><span class="hm2-sub">newest first</span></div>
        <div class="hm2-empty" data-home-work-empty><p>Nothing in ${esc(P.areaName(modeId))} yet. Canvases, tasks, docs, chats and files you create here show up live.</p><button class="us-ghost" data-newchat-home data-go="chat">${ic('plus')}Start in ${esc(P.areaName(modeId))}</button></div>
      </section>`;
    }

    return `<section class="hm2-sec" data-cc-recent>
      <div class="hm2-h">
        <h2>${esc(title)}</h2>
        <span class="hm2-sub">canvases, tasks, minds, docs, chats & media</span>
        <button class="hm2-link" data-go="library">Library ${ic('right')}</button>
      </div>
      <div class="cc-recent">${list.slice(0, 9).map((r) => `<button class="cc-rec" data-cc-rec-kind="${esc(r.kind)}" data-cc-rec-id="${esc(r.id)}" data-cc-rec-area="${esc(r.area || '')}">
        <span class="cc-rec-ic">${ic(iconOf(r.kind))}</span>
        <span class="cc-rec-t"><b>${esc(r.title)}</b><small>${esc(r.sub || r.kind)}${r.at ? ` · ${esc(agoShort(r.at))}` : ''}</small></span>
      </button>`).join('')}</div>
    </section>`;
  }

  function summarySentence(modeId = null) {
    if (!H.snapshot) return null;
    const needs = (H.snapshot.needsYou || []).filter((n) => !modeId || n.area === modeId).length;
    const running = (H.snapshot.runningNow || []).filter((r) => !modeId || r.area === modeId).length;
    const projs = (H.snapshot.projects || []).filter((p) => !modeId || p.area === modeId).length;
    const minds = modeId ? 0 : (H.snapshot.animaPulse?.totalMinds || 0);
    const parts = [];
    if (needs) parts.push(needs === 1 ? '1 item needs you' : `${needs} items need you`);
    if (running) parts.push(running === 1 ? '1 job is running live' : `${running} jobs are running live`);
    if (projs) parts.push(projs === 1 ? '1 active project' : `${projs} active projects`);
    if (minds) parts.push(minds === 1 ? '1 always-on Anima' : `${minds} always-on Animas`);
    if (!parts.length) return 'Everything is clear across your workspace — start a task, canvas, chat, or Anima Mind.';
    const joined = parts.length > 1 ? parts.slice(0, -1).join(', ') + ', and ' + parts[parts.length - 1] : parts[0];
    return joined[0].toUpperCase() + joined.slice(1) + '.';
  }

  // Legacy mode home hook (`XENO_HOME_LIVE.work(m)`) upgraded to show live cross-artifact work + running jobs
  function work(m) {
    return runningSection(m.id) + projectsSection(m.id) + recentSection(m.id);
  }

  // ── Unified Click Handling for Overview Command Center ──────────────────────
  function openTarget(kind, id, meta = {}) {
    const x = X();
    if (!x) return;
    if (kind === 'anima' || kind === 'anima_soul_proposal' || kind === 'anima_wake_failed' || kind === 'anima_wake') {
      const aid = meta.animaId || id;
      return x.go('global', { global: 'anima', item: aid || null });
    }
    if (kind === 'task' || kind === 'task_review' || kind === 'task_blocked' || kind === 'agent_run') {
      return x.go('global', { global: 'tasks', item: meta.taskKey || id || null });
    }
    if (kind === 'canvas') {
      return x.go('product', { product: 'canvas', item: id || null });
    }
    if (kind === 'division' || kind === 'handoff_offered') {
      return x.go('global', { global: 'workspace', item: meta.divisionId ? `Divisions/${meta.divisionId}` : 'Divisions' });
    }
    if (kind === 'automate_failed' || kind === 'automate_run') {
      return x.go('product', { product: 'workflow', item: meta.workflowId || id || null });
    }
    if (kind === 'compute_vm') {
      return x.go('product', { product: 'compute', item: id || null });
    }
    if (kind === 'media' || kind === 'media_gen' || kind === 'media_approval') {
      return x.go('product', { product: 'image', item: id || null });
    }
    if (kind === 'doc') {
      return x.go('product', { product: 'docs', item: id || null });
    }
    if (kind === 'chat' || kind === 'acp_turn' || kind === 'acp_permission' || kind === 'schedule_failed') {
      const cid = meta.conversationId || id;
      if (cid && /^[0-9a-f-]{36}$/i.test(String(cid))) {
        window.XENO_CHAT?.open?.(cid);
        return x.go('global', { global: 'chat', item: null });
      }
      return x.go('global', { global: 'chat', item: null });
    }
    if (kind === 'project') {
      const p = (window.XENO_PG_PROJECTS?.items || []).find((it) => String(it.id) === String(id) || it.name === meta.name);
      return x.go('global', { global: 'projects', item: p ? p.name : (meta.name || null) });
    }
    if (kind === 'file') {
      return x.go('global', { global: 'library', item: null });
    }
  }

  document.addEventListener('click', async (e) => {
    const handoffBtn = e.target.closest('[data-cc-handoff]');
    if (handoffBtn) {
      e.stopPropagation();
      const decision = handoffBtn.dataset.ccHandoff;
      const hid = handoffBtn.dataset.hid;
      const nid = handoffBtn.dataset.nid;
      handoffBtn.disabled = true;
      const r = await api('POST', `/api/divisions/handoffs/${encodeURIComponent(hid)}/${decision === 'accept' ? 'accept' : 'decline'}`, {}).catch(() => null);
      if (r && r.ok) {
        H.actedIds.set(nid, decision === 'accept' ? 'Accepted' : 'Declined');
        toast(decision === 'accept' ? 'Handoff accepted' : 'Handoff declined');
        repaintHome();
        scheduleReload(350);
      } else {
        handoffBtn.disabled = false;
        toast(r?.d?.error || 'Could not update handoff');
      }
      return;
    }

    const approveBtn = e.target.closest('[data-cc-approve]');
    if (approveBtn) {
      e.stopPropagation();
      const decision = approveBtn.dataset.ccApprove;
      const apid = approveBtn.dataset.apid;
      const nid = approveBtn.dataset.nid;
      approveBtn.disabled = true;
      const r = await api('POST', `/api/v2/anima/approvals/${encodeURIComponent(apid)}/decide`, { decision }).catch(() => null);
      if (r && r.ok) {
        H.actedIds.set(nid, decision === 'approved' ? 'Approved & Resumed' : 'Rejected');
        toast(decision === 'approved' ? 'Action approved — Mind resumed' : 'Action rejected');
        repaintHome();
        scheduleReload(400);
      } else {
        approveBtn.disabled = false;
        toast(r?.d?.error || 'Could not decide approval');
      }
      return;
    }

    const soulBtn = e.target.closest('[data-cc-soul]');
    if (soulBtn) {
      e.stopPropagation();
      const state = soulBtn.dataset.ccSoul;
      const aid = soulBtn.dataset.aid;
      const eid = soulBtn.dataset.eid;
      const nid = soulBtn.dataset.nid;
      soulBtn.disabled = true;
      const r = await api('PATCH', `/api/v2/anima/minds/${encodeURIComponent(aid)}/soul/entries/${encodeURIComponent(eid)}`, {
        state,
        enabled: state === 'kept',
      }).catch(() => null);
      if (r && r.ok) {
        H.actedIds.set(nid, state === 'kept' ? 'Kept in Soul' : 'Discarded');
        toast(state === 'kept' ? 'Saved to signed Soul' : 'Proposal discarded');
        repaintHome();
        scheduleReload(400);
      } else {
        soulBtn.disabled = false;
        toast(r?.d?.error || 'Could not update Soul proposal');
      }
      return;
    }

    const circuitBtn = e.target.closest('[data-cc-reset-circuit]');
    if (circuitBtn) {
      e.stopPropagation();
      const sid = circuitBtn.dataset.ccResetCircuit;
      const nid = circuitBtn.dataset.nid;
      circuitBtn.disabled = true;
      const r = await api('POST', `/api/v2/anima/swarms/${encodeURIComponent(sid)}/reset-circuit`, {});
      if (r && r.ok) {
        H.actedIds.set(nid, 'Circuit reset');
        toast('Swarm circuit breaker reset to CLOSED');
        repaintHome();
        scheduleReload(400);
      } else {
        circuitBtn.disabled = false;
        toast(r?.d?.error || 'Could not reset circuit');
      }
      return;
    }

    const goBtn = e.target.closest('[data-cc-go]');
    if (goBtn) {
      e.stopPropagation();
      const dest = goBtn.dataset.ccGo;
      if (dest === 'tasks') return X()?.go?.('global', { global: 'tasks', item: null });
      if (dest === 'projects') return X()?.go?.('global', { global: 'projects', item: null });
      if (dest === 'anima') return X()?.go?.('global', { global: 'anima', item: null });
      if (dest === 'divisions') return X()?.go?.('global', { global: 'workspace', item: 'Divisions' });
      if (dest === 'canvas') return X()?.go?.('product', { product: 'canvas', item: null });
      if (dest === 'agent') return X()?.go?.('product', { product: 'agent', item: null });
      if (dest === 'acp') {
        if (window.XENO_SETTINGS?.open) return window.XENO_SETTINGS.open('acp');
        return X()?.go?.('global', { global: 'settings', item: 'acp' });
      }
      return;
    }

    if (e.target.closest('[data-cc-refresh]')) {
      e.stopPropagation();
      load({ silent: false });
      return;
    }

    const clearFailedBtn = e.target.closest('[data-cc-clear-failed]');
    if (clearFailedBtn) {
      e.stopPropagation();
      clearFailedBtn.disabled = true;
      const r = await api('POST', '/api/notifications/clear-failed', {}).catch(() => null);
      if (r && r.ok) {
        const n = Number(r.d?.archived || 0);
        toast(n > 0 ? `Cleared ${n} failed run alert${n === 1 ? '' : 's'}` : 'No failed run alerts to clear');
        scheduleReload(150);
        broadcastWorkspaceDirty({ source: 'inbox_cleared_failed' });
      } else {
        clearFailedBtn.disabled = false;
        toast(r?.d?.error || 'Could not clear failed alerts');
      }
      return;
    }

    const animaBtn = e.target.closest('[data-cc-open-anima]');
    if (animaBtn) {
      e.stopPropagation();
      return openTarget('anima', animaBtn.dataset.ccOpenAnima);
    }

    const divBtn = e.target.closest('[data-cc-open-div]');
    if (divBtn) {
      e.stopPropagation();
      return openTarget('division', divBtn.dataset.ccOpenDiv, { divisionId: divBtn.dataset.ccOpenDiv });
    }

    const divFilter = e.target.closest('[data-cc-filter-div]');
    if (divFilter) {
      e.stopPropagation();
      const next = divFilter.dataset.ccFilterDiv || null;
      H.selectedDivisionId = next && String(H.selectedDivisionId || '') === String(next) ? null : next;
      repaintHome();
      return;
    }

    const projBtn = e.target.closest('[data-cc-open-proj]');
    if (projBtn) {
      e.stopPropagation();
      return openTarget('project', projBtn.dataset.ccOpenProj, { name: projBtn.dataset.ccProjName });
    }

    const needBtn = e.target.closest('[data-cc-open-need]');
    if (needBtn) {
      e.stopPropagation();
      const n = (H.snapshot?.needsYou || []).find((x) => x.id === needBtn.dataset.ccOpenNeed);
      if (n) openTarget(n.kind, n.ref || n.id, n.meta || {});
      return;
    }

    const runBtn = e.target.closest('[data-cc-open-run]');
    if (runBtn) {
      e.stopPropagation();
      const r = (H.snapshot?.runningNow || []).find((x) => x.id === runBtn.dataset.ccOpenRun);
      if (r) openTarget(r.kind, r.ref || r.id, {});
      return;
    }

    const recBtn = e.target.closest('[data-cc-rec-kind]');
    if (recBtn) {
      e.stopPropagation();
      return openTarget(recBtn.dataset.ccRecKind, recBtn.dataset.ccRecId, {});
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const divFilter = e.target.closest?.('[data-cc-filter-div]');
    if (divFilter && divFilter.tagName !== 'BUTTON') {
      e.preventDefault();
      divFilter.click();
    }
  });

  addEventListener('message', (e) => {
    if (e.origin !== location.origin) return;
    const m = e.data;
    if (m && m.source === 'xeno-chat' && m.type === 'changed') scheduleReload(600);
  });

  function modeLastWork(modeId) {
    const list = Array.isArray(H.snapshot?.recentWork) ? H.snapshot.recentWork : [];
    return list.find((r) => r.area === modeId) || null;
  }
  function modeNeedsCount(modeId) {
    const list = Array.isArray(H.snapshot?.needsYou) ? H.snapshot.needsYou : [];
    return list.filter((n) => n.area === modeId).length;
  }

  window.XENO_HOME_LIVE = {
    served: true,
    load,
    work,
    quickDispatchBar,
    animaPulseSection,
    needsSection,
    runningSection,
    divisionsSection,
    projectsSection,
    recentSection,
    summarySentence,
    modeLastWork,
    modeNeedsCount,
    hydrateProjectsFromSnapshot,
    state: () => ({ status: H.status, sseConnected: H.sseConnected, hasSnapshot: Boolean(H.snapshot) }),
    snapshot: () => H.snapshot,
  };

  Promise.resolve(P.ready).then((user) => {
    if (user) {
      load();
      connectSse();
    }
  });
})();
