/* platform-anima.js — Live 24/7 XENO Anima v3 UI ("One Agent to Rule Them All", /api/v2/anima/*).
 *
 * Full-scale Claude Duet + ChatGPT Dots + Hermes leapfrog on XENOsystem:
 *   - Multi-engine execution: Auto (Personal ACP → Cloud VM → XENO API), Personal ACP (0 credits),
 *     XENO API Native (all 37 XENOsystem MCP domains + Cloud Browser), or Cloud Agent VM
 *   - Live dynamic model catalog from GET /api/v2/anima/models (XENO API + live Personal ACP models)
 *   - Mechanical human-in-the-loop Approvals queue (Approve & Resume / Reject) synced with Overview Needs You
 *   - Proactive Morning Executive Brief 1-click preset & live brief summary
 *   - Signed Soul + Division Collective Skills promotion + recall telemetry
 *   - 6 Multi-Channel Outreach connectors (Comms, Telegram Bot API, Discord, Slack, Email Brief, Signed Webhook)
 *   - Event-driven triggers (cron, heartbeat, task_event, mention) & true Sequential/Orchestrated Swarms
 */
(() => {
  const P = window.XENO_PLATFORM;
  if (!P || !P.served) return;

  const X = () => window.XW;
  const D = () => window.XD;
  const H = () => window.XENO_PAGES.h;
  const api = P.api;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const paint = () => { try { X()?.render?.(); } catch {} };
  const toast = (m) => { try { X()?.toast?.(m); } catch {} };

  const anStyle = document.createElement('style');
  anStyle.textContent = '.an-kv{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 0;font-size:12.5px;border-bottom:1px solid var(--border)}'
    + '.an-kv:last-child{border-bottom:0}.an-kv span{color:var(--dim)}.an-kv b{color:var(--text);font-weight:500;font-variant-numeric:tabular-nums}';
  document.head.appendChild(anStyle);

  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const TABS = [
    ['Overview', 'Overview'],
    ['Mind', 'Mind & Engines'],
    ['Soul', 'Soul & Skills'],
    ['Channels', 'Channels & 24/7'],
    ['Approvals', 'Approvals'],
  ];
  const TOOLS = [
    ['web', 'Web search & connected Cloud Browser'],
    ['files', 'Read and write your Library & Docs'],
    ['mail', 'Read and draft Mail (asks first in Within mode)'],
    ['code', 'Run code in a sandbox'],
    ['spend', 'Spend credits on paid tools'],
  ];
  const AUTONOMY = [
    ['ask', 'Ask — pauses before every mutating or external action'],
    ['within', 'Within rules — acts on workspace tools, asks before external/sensitive actions'],
    ['act', 'Act alone — executes within declared tool permissions and reports after'],
  ];
  const ENGINE_LABELS = {
    auto: 'Auto (ACP → Cloud → API)',
    personal_acp: 'Personal ACP (0 cr)',
    xeno_api: 'XENO API Native (MCP + Browser)',
    cloud_agent: 'Cloud Agent VM',
  };
  const STATE_LABEL = {
    provisioned: 'Provisioned',
    asleep: 'Asleep',
    waking: 'Waking',
    awake: 'Awake',
    paused: 'Paused',
    archived: 'Archived',
  };

  if (window.XENO_PG_ANIMA) {
    window.XENO_PG_ANIMA.minds = [];
    window.XENO_PG_ANIMA.skills = [];
    window.XENO_PG_ANIMA.swarms = [];
  }

  const S = {
    status: 'idle',
    scope: null,
    minds: [],
    swarms: [],
    approvals: [],
    catalog: null,
    divisions: [],
    details: new Map(), // animaId -> { status, triggers, channels, entries, runs, approvals, error }
    memQuery: '',
  };

  const wsQ = () => {
    const u = window.XENO_SCOPE?.uuid?.();
    return u ? `?workspace=${encodeURIComponent(u)}` : '';
  };

  const nav = (minds) => {
    const rows = minds.map((m) => [m.name, STATE_LABEL[m.state] || m.state, null, m.id]);
    const pendingAp = (S.approvals || []).filter((a) => a.state === 'pending').length;
    window.XENO_GLOBAL_NAV.anima = [
      'Anima',
      'Always-on Minds',
      pendingAp ? String(pendingAp) : null,
      [
        ...(rows.length ? [['Minds', rows]] : []),
        ['Coordination', [['Swarms', String(S.swarms.length || ''), null, 'Swarms']]],
      ],
    ];
  };
  nav([]);

  const fmtTime = (iso) => {
    if (!iso) return 'Never';
    const ts = Date.parse(iso);
    if (!Number.isFinite(ts)) return '—';
    try {
      return new Date(ts).toLocaleString('en', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch { return String(iso); }
  };

  async function loadAll() {
    const q = wsQ();
    S.scope = q;
    S.status = 'loading';
    const [mr, sr, ar, catr, divr] = await Promise.all([
      api('GET', '/api/v2/anima/minds' + q).catch(() => null),
      api('GET', '/api/v2/anima/swarms' + q).catch(() => null),
      api('GET', '/api/v2/anima/approvals?state=pending&limit=30').catch(() => null),
      api('GET', '/api/v2/anima/models').catch(() => null),
      api('GET', '/api/divisions' + q).catch(() => null),
    ]);
    if (S.scope !== q) return;
    S.status = mr && mr.ok ? 'ready' : 'error';
    S.minds = mr && mr.ok ? (mr.d?.minds || []) : [];
    S.swarms = sr && sr.ok ? (sr.d?.swarms || []) : [];
    S.approvals = ar && ar.ok ? (ar.d?.approvals || []) : [];
    if (catr && catr.ok) S.catalog = catr.d;
    if (divr && divr.ok) S.divisions = divr.d?.divisions || [];
    nav(S.minds);
    paint();
  }

  async function loadDetail(animaId, { force = false } = {}) {
    const cur = S.details.get(animaId);
    if (!force && cur && (cur.status === 'loading' || cur.status === 'ready')) return;
    S.details.set(animaId, {
      status: 'loading',
      triggers: cur?.triggers || [],
      channels: cur?.channels || [],
      entries: cur?.entries || [],
      runs: cur?.runs || [],
      approvals: cur?.approvals || [],
    });
    const [mr, tr, cr, er, rr, apr] = await Promise.all([
      api('GET', `/api/v2/anima/minds/${encodeURIComponent(animaId)}`).catch(() => null),
      api('GET', `/api/v2/anima/minds/${encodeURIComponent(animaId)}/triggers`).catch(() => null),
      api('GET', `/api/v2/anima/minds/${encodeURIComponent(animaId)}/channels`).catch(() => null),
      api('GET', `/api/v2/anima/minds/${encodeURIComponent(animaId)}/soul/entries`).catch(() => null),
      api('GET', `/api/v2/anima/minds/${encodeURIComponent(animaId)}/runs?limit=25`).catch(() => null),
      api('GET', `/api/v2/anima/approvals?animaId=${encodeURIComponent(animaId)}&state=all&limit=25`).catch(() => null),
    ]);
    if (mr && mr.ok && mr.d?.mind) {
      const idx = S.minds.findIndex((m) => m.id === animaId);
      if (idx >= 0) S.minds[idx] = mr.d.mind;
      else S.minds.unshift(mr.d.mind);
      nav(S.minds);
    }
    S.details.set(animaId, {
      status: mr && mr.ok ? 'ready' : 'error',
      triggers: tr && tr.ok ? (tr.d?.triggers || []) : [],
      channels: cr && cr.ok ? (cr.d?.channels || []) : [],
      entries: er && er.ok ? (er.d?.entries || []) : [],
      runs: rr && rr.ok ? (rr.d?.runs || []) : [],
      approvals: apr && apr.ok ? (apr.d?.approvals || []) : [],
    });
    paint();
  }

  function ensureLoaded() {
    if (S.status === 'idle' || S.scope !== wsQ()) {
      S.status = 'loading';
      S.scope = wsQ();
      setTimeout(loadAll, 0);
    }
  }

  function approvalCard(ap) {
    const h = H();
    return `<li class="mk-sl">
      <div class="mk-row"><b>${esc(ap.title)}</b>${h.chip(ap.riskLevel || 'medium')} ${h.chip(ap.state)}</div>
      <p class="pg-dim">${ap.toolName ? `<code>${esc(ap.toolName)}</code> · ` : ''}${esc(ap.detail || '')}</p>
      ${ap.state === 'pending' ? `<div class="fd-acts">
        ${h.btn('Approve & Resume', `data-xan="decideApproval" data-id="${esc(ap.animaId)}" data-arg="${esc(ap.id)}|approved"`, false, 'check')}
        ${h.btn('Reject', `data-xan="decideApproval" data-id="${esc(ap.animaId)}" data-arg="${esc(ap.id)}|rejected"`, true, 'x')}
      </div>` : `<small class="pg-dim">Decided ${esc(fmtTime(ap.decidedAt))}${ap.decisionNote ? ` · ${esc(ap.decisionNote)}` : ''}</small>`}
    </li>`;
  }

  const inAgent = () => { const s = X()?.S; return !!s && s.view === 'product' && s.product === 'agent'; };
  const goAnima = (item = null) => {
    if (inAgent()) {
      return X().go('product', { product: 'agent', item: item ? `anima/${item}` : 'anima' });
    }
    return X().go('global', { global: 'anima', item });
  };

  // ── Index Page ──────────────────────────────────────────────────────────────
  function indexPage() {
    const h = H();
    ensureLoaded();
    const head = h.head({
      title: 'Anima',
      sub: 'One always-on agent across Personal ACP, XENO API, Cloud Agent VM, and all 37 XENOsystem domains. A Mind is given. A Soul is earned.',
      acts: h.btn('New Mind', 'data-xan="newMind"', false, 'plus')
        + h.btn('Swarms', 'data-xan="swarms"', true)
        + (inAgent() ? '' : h.btn('Open in Agent', 'data-xan="openAgent"', true, 'chat')),
    });

    const pendingBanner = S.approvals.length
      ? `<section class="pg-sec"><h3>Pending approvals (${S.approvals.length})</h3><ul class="mk-sls">${S.approvals.slice(0, 4).map(approvalCard).join('')}</ul></section>`
      : '';

    let body;
    if (S.status === 'loading') {
      body = h.box('refresh', 'Loading your Animas', '', '', 'sm');
    } else if (S.status === 'error') {
      body = h.box('x', 'Your Animas could not be loaded', 'Nothing was changed.', h.btn('Try again', 'data-xan="retry"', true), 'sm');
    } else if (!S.minds.length) {
      body = h.box(
        'bot',
        'No Minds yet',
        'Create an always-on Mind with a purpose, rules, proactive morning brief, and multi-channel delivery. Runs via Personal ACP (0 credits), XENO API Native, or Cloud Agent VM.',
        h.btn('Create your first Mind', 'data-xan="newMind"', false, 'plus'),
      );
    } else {
      body = h.table(
        ['Mind', 'Engine & Status', 'Schedule & Soul', 'Last wake'],
        S.minds.map((m) => h.tr(
          `data-xan="openMind" data-id="${esc(m.id)}"`,
          [
            `<b class="pg-name">${esc(m.name)}</b><small>${esc(m.role || m.purpose || 'No role written yet')}</small>`,
            `${h.chip(STATE_LABEL[m.state] || m.state)} <small>${esc(ENGINE_LABELS[m.executionEngine || 'auto'] || m.executionEngine)}</small>`,
            `<small>${Number(m.counts?.triggers || 0)} triggers · ${Number(m.counts?.memories || 0)} memories · ${Number(m.counts?.skillsKept || 0)} skills</small>`,
            `<small>${esc(fmtTime(m.lastWakeAt))}</small>`,
          ],
        )),
      );
    }

    const acpOnline = Boolean(S.catalog?.acpOnline);
    return h.page(
      head
      + `<div class="pg-cols" data-xan-page><div>${pendingBanner}${body}</div><aside>`
      + `<section class="pg-sec pg-card-s"><h3>Execution Engines</h3>`
      + `<div class="an-kv"><span>Personal ACP</span><b>${acpOnline ? 'Online (0 cr)' : 'Offline'}</b></div>`
      + `<div class="an-kv"><span>XENO API Native</span><b>37 MCP + Browser</b></div>`
      + `<div class="an-kv"><span>Cloud Agent VM</span><b>Ready</b></div></section>`
      + `<section class="pg-sec pg-card-s"><h3>Signed Soul & Collective Wisdom</h3><p class="pg-dim">Memories and self-taught skills are SHA-256 signed, semantically recalled, and promotable to Division Collective Skills.</p></section>`
      + `<section class="pg-sec pg-card-s"><h3>Swarms (${S.swarms.length})</h3><p class="pg-dim">True sequential handoff chains, parallel broadcasts, and Lead Orchestrator synthesis across multiple Minds.</p>${h.btn('Manage Swarms', 'data-xan="swarms"', true)}</section>`
      + `</aside></div>`
      + h.foot('anima', 'GET /api/v2/anima/minds'),
    );
  }

  // ── Mind Detail Page (5 Tabs) ───────────────────────────────────────────────
  function mindPage(animaId, rawTab) {
    const h = H();
    ensureLoaded();
    const tab = TABS.some((t) => t[0] === rawTab) ? rawTab : 'Overview';
    const d = S.details.get(animaId);
    if (!d) setTimeout(() => loadDetail(animaId), 0);
    const m = S.minds.find((x) => x.id === animaId);
    if (!m) {
      if (S.status === 'loading' || !d || d.status === 'loading') {
        return h.page(h.head({ eyebrow: '<a data-xan="back">Anima</a>', title: 'Loading Mind…' }) + h.box('refresh', 'Loading Mind', '', '', 'sm'));
      }
      return h.page(h.head({ eyebrow: '<a data-xan="back">Anima</a>', title: 'Mind not found' }) + h.box('x', 'This Mind could not be found', '', h.btn('Back to Anima', 'data-xan="back"', true), 'sm'));
    }

    const triggers = d?.triggers || [];
    const channels = d?.channels || [];
    const entries = d?.entries || [];
    const runs = d?.runs || [];
    const approvals = d?.approvals || [];
    const pendingApprovals = approvals.filter((a) => a.state === 'pending');
    const memoriesNew = entries.filter((e) => e.entryKind === 'memory' && e.state === 'new');
    const memories = entries.filter((e) => e.entryKind === 'memory' && e.state === 'kept');
    const skillsNew = entries.filter((e) => e.entryKind === 'skill' && e.state === 'new');
    const skillsKept = entries.filter((e) => e.entryKind === 'skill' && e.state === 'kept');
    const pendingProposals = [...memoriesNew, ...skillsNew];
    const paused = m.state === 'paused';
    const todayUtc = new Date().toISOString().slice(0, 10);
    const spentToday = m.dailyCreditsDate === todayUtc ? Number(m.dailyCreditsUsed || 0) : 0;
    const divName = m.divisionId ? (S.divisions.find((dv) => dv.id === m.divisionId)?.name || 'Division') : null;

    const tabsHtml = `<div class="pg-tabs" role="tablist">${TABS.map(([k, label]) => {
      const badge = k === 'Soul' ? pendingProposals.length : k === 'Approvals' ? pendingApprovals.length : 0;
      return `<button role="tab" aria-selected="${k === tab}" data-xan="tab" data-id="${esc(m.id)}" data-arg="${esc(k)}">${esc(label)}${badge ? `<em>${badge}</em>` : ''}</button>`;
    }).join('')}</div>`;

    const memRow = (e) => `<li><span><b>${esc(e.title)}</b>${e.body ? `<small>${esc(e.body)}</small>` : ''}<small>${esc(fmtTime(e.createdAt))}${e.recallCount ? ` · recalled ${e.recallCount}×` : ''}</small></span>`
      + `<button class="pg-link" data-xan="pinMem" data-id="${esc(m.id)}" data-arg="${esc(e.id)}|${e.pinned ? '0' : '1'}">${e.pinned ? 'Unpin' : 'Pin'}</button>`
      + `<button class="pg-link" data-xan="delEntry" data-id="${esc(m.id)}" data-arg="${esc(e.id)}">Forget</button></li>`;

    let body = '';
    if (tab === 'Overview') {
      const autoLabel = (AUTONOMY.find((a) => a[0] === m.autonomyMode) || ['', m.autonomyMode])[1];
      const runsHtml = runs.length
        ? `<ul class="an-mems">${runs.map((r) => {
          const meta = [
            fmtTime(r.createdAt),
            r.executionEngineUsed ? `Engine: ${r.executionEngineUsed}` : null,
            r.sessionId ? `Session ${r.sessionId.slice(0, 12)}` : null,
            r.executionEngineUsed === 'personal_acp' ? '0 cr (ACP)' : (r.creditsUsed ? `${Number(r.creditsUsed).toFixed(2)} cr` : null),
            r.soulProposalsCount ? `${r.soulProposalsCount} Soul proposal${r.soulProposalsCount === 1 ? '' : 's'}` : null,
            Array.isArray(r.channelDeliveries) && r.channelDeliveries.length ? `${r.channelDeliveries.filter((x) => x.status === 'delivered').length}/${r.channelDeliveries.length} channels` : null,
          ].filter(Boolean).join(' · ');
          return `<li><span><b>${h.chip(r.state)} ${esc(r.sourceKind)}</b><small>${esc(r.prompt.slice(0, 140))}</small>${r.resultSummary ? `<small>${esc(r.resultSummary.slice(0, 220))}</small>` : ''}${r.errorMessage ? `<small style="color:var(--danger,#e55)">${esc(r.errorMessage.slice(0, 180))}</small>` : ''}<small>${esc(meta)}</small></span></li>`;
        }).join('')}</ul>`
        : '<p class="pg-dim">No wakes recorded yet. Click Wake now or enable the Morning Executive Brief.</p>';

      body = `<div class="mk-cols"><div>`
        + (pendingApprovals.length ? `<section class="pg-sec"><h3>Waiting for your approval (${pendingApprovals.length})</h3><ul class="mk-sls">${pendingApprovals.map(approvalCard).join('')}</ul></section>` : '')
        + `<section class="pg-sec"><h3>Status</h3><p class="an-now">${h.chip(STATE_LABEL[m.state] || m.state)} ${h.chip(ENGINE_LABELS[m.executionEngine || 'auto'] || m.executionEngine)} ${divName ? h.chip(divName) : ''} ${esc(paused ? 'Paused — scheduled triggers wait until resumed' : m.state === 'awake' || m.state === 'waking' ? 'Running live wake turn' : 'Asleep — ready for triggers, events, or wakes')}</p>`
        + `<p class="pg-dim">Last wake: ${esc(fmtTime(m.lastWakeAt))} · Spend today: ${esc(spentToday.toFixed(2))} / ${esc(m.dailyCreditCap)} credits</p></section>`
        + `<section class="pg-sec"><div class="mk-row"><h3>Proactive Executive Brief</h3>${h.btn(m.proactiveBriefEnabled ? `Morning Brief (${m.proactiveBriefTime})` : 'Enable 08:30 Morning Brief', `data-xan="morningBrief" data-id="${esc(m.id)}"`, true, 'clock')}</div>`
        + `<p class="mk-p">${esc(m.lastBriefSummary || 'No brief generated yet. Enable the Morning Brief preset or wake this Mind to receive proactive summaries here and on Overview.')}</p></section>`
        + (pendingProposals.length ? `<section class="cm-banner"><span><b>${esc(m.name)} proposed ${pendingProposals.length} new Soul ${pendingProposals.length === 1 ? 'entry' : 'entries'}.</b> Review and Keep or Discard on the Soul tab.</span>${h.btn('Review Soul', `data-xan="tab" data-id="${esc(m.id)}" data-arg="Soul"`, true)}</section>` : '')
        + `<section class="pg-sec"><h3>Purpose</h3><p class="mk-p">${esc(m.purpose || 'No purpose configured yet.')}</p><p class="pg-dim">${esc(autoLabel)} · Model: ${esc(m.modelPref)}</p></section>`
        + `<section class="pg-sec"><div class="mk-row"><h3>Run history</h3>${h.btn('Refresh', `data-xan="refreshDetail" data-id="${esc(m.id)}"`, true, 'refresh')}</div>${runsHtml}</section>`
        + `</div><aside class="mk-side">`
        + `<section class="pg-sec pg-card-s"><h3>Signed Soul</h3>`
        + `<div class="an-kv"><span>Memories</span><b>${memories.length}</b></div>`
        + `<div class="an-kv"><span>Kept skills</span><b>${skillsKept.length}</b></div>`
        + `<div class="an-kv"><span>MCP domains</span><b>${(m.mcpCategories || []).length} enabled</b></div>`
        + `<div class="an-kv"><span>SHA-256</span><code>${esc((m.soulFingerprint || 'unsigned').slice(0, 14))}</code></div>`
        + `<div class="an-kv"><span>Signed</span><b>${esc(fmtTime(m.soulSignedAt))}</b></div></section>`
        + `<section class="pg-sec"><div class="fd-acts">`
        + h.btn('Wake now', `data-xan="wake" data-id="${esc(m.id)}"`, false, 'play')
        + h.btn(paused ? 'Resume' : 'Pause', `data-xan="togglePause" data-id="${esc(m.id)}"`, true, paused ? 'play' : 'minus')
        + (inAgent() ? '' : h.btn('Open in Agent', 'data-xan="openAgent"', true, 'chat'))
        + h.btn('Export .xanima', `data-xan="export" data-id="${esc(m.id)}"`, true, 'download')
        + h.btn('Delete', `data-xan="delMind" data-id="${esc(m.id)}"`, true)
        + `</div></section></aside></div>`;
    } else if (tab === 'Mind') {
      const engines = S.catalog?.engines || [
        { id: 'auto', label: 'Auto (Personal ACP → Cloud VM → XENO API)' },
        { id: 'personal_acp', label: 'Personal ACP (0 credits)' },
        { id: 'xeno_api', label: 'XENO API Native (Full MCP + Browser)' },
        { id: 'cloud_agent', label: 'Cloud Agent VM' },
      ];
      const xenoModels = S.catalog?.xenoModels || [{ id: 'auto', label: 'XENO Cloud Auto' }];
      const acpModels = S.catalog?.acpModels || [];
      const mcpCatalog = S.catalog?.mcpCategories || [];
      const activeCats = new Set(Array.isArray(m.mcpCategories) ? m.mcpCategories : []);

      body = `<section class="pg-sec"><div class="mk-row"><h3>Purpose & Role</h3>${h.btn('Edit', `data-xan="editPurpose" data-id="${esc(m.id)}"`, true, 'edit')}</div>`
        + `<p class="mk-p">${esc(m.purpose || 'No purpose written yet.')}</p></section>`
        + `<section class="pg-sec"><h3>Execution Engine</h3><div class="an-seg">${engines.map((eg) => `<button class="pg-card pg-card--div" aria-pressed="${(m.executionEngine || 'auto') === eg.id}" data-xan="setEngine" data-id="${esc(m.id)}" data-arg="${esc(eg.id)}"><b>${esc(eg.label)}</b></button>`).join('')}</div></section>`
        + `<section class="pg-sec"><h3>Model (${acpModels.length ? `${acpModels.length} Personal ACP + ` : ''}${xenoModels.length} XENO API)</h3>`
        + `<div class="an-seg">${[...acpModels.slice(0, 6), ...xenoModels.slice(0, 8)].map((md) => `<button class="pg-card pg-card--div" aria-pressed="${m.modelPref === md.id}" data-xan="setModel" data-id="${esc(m.id)}" data-arg="${esc(md.id)}"><b>${esc(md.label)}</b></button>`).join('')}</div></section>`
        + `<section class="pg-sec"><h3>XENOsystem MCP Domains (${activeCats.size} active)</h3><p class="pg-dim">Choose which XENOsystem services this Mind can operate during wakes.</p>`
        + `<div class="an-seg">${mcpCatalog.slice(0, 24).map((c) => `<button class="pg-card pg-card--div" aria-pressed="${activeCats.has(c.category)}" data-xan="toggleMcpCat" data-id="${esc(m.id)}" data-arg="${esc(c.category)}"><b>${esc(c.title)}</b><small>${c.toolCount} tools</small></button>`).join('')}</div></section>`
        + (S.divisions.length ? `<section class="pg-sec"><h3>Division Binding (Collective Wisdom)</h3><div class="an-seg"><button class="pg-card pg-card--div" aria-pressed="${!m.divisionId}" data-xan="setDivision" data-id="${esc(m.id)}" data-arg=""><b>Personal (No division)</b></button>${S.divisions.map((dv) => `<button class="pg-card pg-card--div" aria-pressed="${m.divisionId === dv.id}" data-xan="setDivision" data-id="${esc(m.id)}" data-arg="${esc(dv.id)}"><b>${esc(dv.name)}</b></button>`).join('')}</div></section>` : '')
        + `<section class="pg-sec"><div class="mk-row"><h3>Rules</h3>${h.btn('Edit rules', `data-xan="editRules" data-id="${esc(m.id)}"`, true, 'edit')}</div>`
        + `<pre class="pg-dim" style="white-space:pre-wrap;font:inherit">${esc(m.rulesText || 'No rules yet.')}</pre></section>`
        + `<section class="pg-sec"><h3>Allowed tools</h3><ul class="an-tools">${TOOLS.map(([k, l]) => `<li><span>${esc(l)}</span><button class="xd-sw" role="switch" aria-checked="${Boolean(m.allowedTools?.[k])}" data-xan="toggleTool" data-id="${esc(m.id)}" data-arg="${esc(k)}" aria-label="${esc(l)}"><i></i></button></li>`).join('')}</ul></section>`
        + `<section class="pg-sec"><h3>Autonomy mode (mechanically enforced)</h3><div class="an-seg">${AUTONOMY.map(([k, l]) => `<button class="pg-card pg-card--div" aria-pressed="${m.autonomyMode === k}" data-xan="setAutonomy" data-id="${esc(m.id)}" data-arg="${esc(k)}"><b>${esc(l)}</b></button>`).join('')}</div></section>`
        + `<section class="pg-sec"><div class="mk-row"><h3>Import mind.xeno</h3>${h.btn('Import', `data-xan="importMind" data-id="${esc(m.id)}"`, true, 'upload')}</div><p class="pg-dim">Validated and injection-scanned with @xenosystem/anima-mind before saving.</p></section>`;
    } else if (tab === 'Soul') {
      const qLower = S.memQuery.trim().toLowerCase();
      const filteredMems = memories.filter((e) => !qLower || e.title.toLowerCase().includes(qLower) || (e.body || '').toLowerCase().includes(qLower));
      body = (pendingProposals.length ? `<section class="pg-sec"><h3>Auto-earned Soul proposals — waiting for review (${pendingProposals.length})</h3><ul class="mk-sls">${pendingProposals.map((p) => `<li class="mk-sl"><div class="mk-row"><b>${esc(p.title)}</b>${h.chip(p.entryKind === 'skill' ? 'Skill' : 'Memory')}</div><p class="pg-dim">${esc(p.body || 'Proposed during a wake run')}</p><div class="fd-acts">${h.btn('Keep', `data-xan="keepSkill" data-id="${esc(m.id)}" data-arg="${esc(p.id)}"`, false, 'check')}${h.btn('Discard', `data-xan="discardSkill" data-id="${esc(m.id)}" data-arg="${esc(p.id)}"`, true)}</div></li>`).join('')}</ul></section>` : '')
        + `<section class="pg-sec"><div class="mk-row"><h3>Learned skills</h3>${h.btn('Add skill', `data-xan="addSkill" data-id="${esc(m.id)}"`, true, 'plus')}</div>`
        + `<ul class="an-tools">${skillsKept.map((s) => `<li><span><b>${esc(s.title)}</b>${s.sharedDivisionId ? ` ${h.chip('Division Skill')}` : ''}<small>${esc(s.body || fmtTime(s.createdAt))}${s.recallCount ? ` · recalled ${s.recallCount}×` : ''}</small></span>${m.divisionId ? `<button class="pg-link" data-xan="shareSkill" data-id="${esc(m.id)}" data-arg="${esc(s.id)}|${s.sharedDivisionId ? '' : esc(m.divisionId)}">${s.sharedDivisionId ? 'Unshare' : 'Share to Division'}</button>` : ''}<button class="pg-link" data-xan="delEntry" data-id="${esc(m.id)}" data-arg="${esc(s.id)}">Remove</button><button class="xd-sw" role="switch" aria-checked="${Boolean(s.enabled)}" data-xan="toggleSkill" data-id="${esc(m.id)}" data-arg="${esc(s.id)}|${s.enabled ? '0' : '1'}" aria-label="${esc(s.title)}"><i></i></button></li>`).join('') || '<li class="pg-dim">No kept skills yet.</li>'}</ul></section>`
        + `<section class="pg-sec"><div class="mk-row"><h3>Memories</h3><div><input class="an-q" type="search" placeholder="Search memory" value="${esc(S.memQuery)}" data-xan-q aria-label="Search memory">${h.btn('Add memory', `data-xan="addMem" data-id="${esc(m.id)}"`, true, 'plus')}</div></div>`
        + `<ul class="an-mems">${filteredMems.map(memRow).join('') || `<li class="pg-dim">${qLower ? 'Nothing matches.' : 'No memories yet.'}</li>`}</ul>`
        + `<p class="pg-dim wf-note">Soul SHA-256: <code>${esc(m.soulFingerprint || 'unsigned')}</code> · ${h.btn('Export .xanima', `data-xan="export" data-id="${esc(m.id)}"`, true, 'download')}</p></section>`;
    } else if (tab === 'Channels') {
      body = `<section class="pg-sec"><div class="mk-row"><h3>24/7 Schedule & Event Triggers</h3><div>${h.btn('Morning Brief Preset', `data-xan="morningBrief" data-id="${esc(m.id)}"`, true, 'clock')}${h.btn('Add trigger', `data-xan="addTrigger" data-id="${esc(m.id)}"`, false, 'plus')}</div></div>`
        + `<ul class="an-tools">${triggers.map((t) => {
          const spec = t.kind === 'heartbeat' ? `Every ${t.intervalMinutes || 30} min`
            : t.cronExpr ? `Cron: ${t.cronExpr} (${t.timezone})`
              : t.rrule ? `RRULE: ${t.rrule} (${t.timezone})` : `Event: ${t.kind}`;
          return `<li><span><b>${esc(t.label || t.kind)}</b><small>${esc(spec)}${t.nextRunAt ? ` · Next: ${esc(fmtTime(t.nextRunAt))}` : ''}</small></span>`
            + `<button class="pg-link" data-xan="delTrigger" data-id="${esc(m.id)}" data-arg="${esc(t.id)}">Remove</button>`
            + `<button class="xd-sw" role="switch" aria-checked="${Boolean(t.enabled)}" data-xan="toggleTrigger" data-id="${esc(m.id)}" data-arg="${esc(t.id)}|${t.enabled ? '0' : '1'}" aria-label="${esc(t.label || t.kind)}"><i></i></button></li>`;
        }).join('') || '<li class="pg-dim">No triggers configured. Add a Morning Brief, heartbeat, cron, or task_event trigger to run 24/7.</li>'}</ul></section>`
        + `<section class="pg-sec"><div class="mk-row"><h3>Proactive Outreach Channels (6 live)</h3><div style="display:flex;gap:4px;flex-wrap:wrap">`
        + h.btn('Comms', `data-xan="addChannel" data-id="${esc(m.id)}" data-arg="comms"`, true, 'plus')
        + h.btn('Telegram', `data-xan="addChannel" data-id="${esc(m.id)}" data-arg="telegram"`, true, 'plus')
        + h.btn('Discord', `data-xan="addChannel" data-id="${esc(m.id)}" data-arg="discord"`, true, 'plus')
        + h.btn('Slack', `data-xan="addChannel" data-id="${esc(m.id)}" data-arg="slack"`, true, 'plus')
        + h.btn('Email', `data-xan="addChannel" data-id="${esc(m.id)}" data-arg="email"`, true, 'plus')
        + h.btn('Webhook', `data-xan="addChannel" data-id="${esc(m.id)}" data-arg="webhook"`, true, 'plus')
        + `</div></div>`
        + `<ul class="an-tools">${channels.map((c) => `<li><span><b>${esc(c.label || c.kind)}</b><small>${esc(c.kind)}${c.externalChatId ? ` · ${esc(c.externalChatId)}` : ''}${c.config?.email ? ` · ${esc(c.config.email)}` : ''}${c.config?.url ? ` · ${esc(c.config.url.slice(0, 48))}` : ''}${c.config?.webhookUrl ? ` · ${esc(c.config.webhookUrl)}` : ''}</small></span><button class="pg-link" data-xan="delChannel" data-id="${esc(m.id)}" data-arg="${esc(c.id)}">Disconnect</button></li>`).join('') || '<li class="pg-dim">No channels connected yet. Connect Comms, Telegram, Discord, Slack, Email, or Webhook for proactive outreach.</li>'}</ul></section>`
        + `<section class="pg-sec"><div class="mk-row"><h3>Swarms</h3>${h.btn('Open Swarms', 'data-xan="swarms"', true)}</div><p class="pg-dim">${S.swarms.length} swarm${S.swarms.length === 1 ? '' : 's'} configured across your Minds.</p></section>`;
    } else if (tab === 'Approvals') {
      body = approvals.length
        ? `<section class="pg-sec"><h3>Human-in-the-loop approval history (${approvals.length})</h3><ul class="mk-sls">${approvals.map(approvalCard).join('')}</ul></section>`
        : h.box('check', 'No approvals waiting', 'When this Mind pauses before an external or sensitive action in Ask or Within mode, approval requests appear here and in Overview → Needs you.', '', 'sm');
    }

    return h.page(
      h.head({
        obj: true,
        eyebrow: '<a data-xan="back">Anima</a> · Mind',
        title: m.name,
        sub: m.role || 'Always-on Mind',
        acts: h.btn('Wake now', `data-xan="wake" data-id="${esc(m.id)}"`, false, 'play')
          + (inAgent() ? '' : h.btn('Open in Agent', 'data-xan="openAgent"', true, 'chat')),
      })
      + tabsHtml
      + `<div class="pg-body">${body}</div>`
      + h.foot('anima', `GET /api/v2/anima/minds/${m.id}`),
    );
  }

  // ── Swarms Page ─────────────────────────────────────────────────────────────
  function swarmsPage() {
    const h = H();
    ensureLoaded();
    const byId = new Map(S.minds.map((m) => [m.id, m.name]));
    const modeLabel = { handoff: 'Sequential Handoff Chain', broadcast: 'Parallel Broadcast', orchestrate: 'Delegates → Lead Synthesis' };
    const listHtml = S.swarms.length
      ? `<ul class="mk-sls">${S.swarms.map((s) => `<li class="mk-sl"><div class="mk-row"><b>${esc(s.name)}</b>${h.chip(modeLabel[s.mode] || s.mode)}</div>`
        + `<p class="pg-dim">${s.memberAnimaIds.map((id) => esc(byId.get(id) || id.slice(0, 8))).join(' → ')}${s.instructions ? ' · ' + esc(s.instructions) : ''}</p>`
        + `<div class="fd-acts">${h.btn('Run Swarm', `data-xan="runSwarm" data-id="${esc(s.id)}"`, false, 'play')}${h.btn('Delete', `data-xan="delSwarm" data-id="${esc(s.id)}"`, true)}</div></li>`).join('')}</ul>`
      : h.box('bot', 'No Swarms yet', 'Group two or more Minds into a sequential handoff chain, parallel broadcast, or orchestrated synthesis team.', S.minds.length >= 2 ? h.btn('Create Swarm', 'data-xan="newSwarm"', false, 'plus') : h.btn('Create Minds first', 'data-xan="newMind"', true, 'plus'));

    return h.page(
      h.head({
        eyebrow: '<a data-xan="back">Anima</a>',
        title: 'Swarms',
        sub: 'Multi-Mind teams with true sequential output chaining, parallel broadcast, and Lead Orchestrator synthesis.',
        acts: h.btn('New Swarm', 'data-xan="newSwarm"', false, 'plus') + h.btn('Back to Minds', 'data-xan="back"', true),
      })
      + listHtml
      + h.foot('anima', 'GET /api/v2/anima/swarms'),
    );
  }

  // ── Actions ─────────────────────────────────────────────────────────────────
  const ACT = {
    retry() { S.status = 'idle'; paint(); },
    back() { goAnima(null); },
    swarms() { goAnima('Swarms'); },
    openAgent() { X().go('product', { product: 'agent', item: null }); },
    openMind(el) { goAnima(el.dataset.id); },
    tab(el) {
      const id = el.dataset.id;
      const t = el.dataset.arg;
      goAnima(t === 'Overview' ? id : `${id}/${t}`);
    },
    async refreshDetail(el) { await loadDetail(el.dataset.id, { force: true }); toast('Refreshed'); },

    async newMind() {
      const v = await D().form({
        title: 'Create a 24/7 XENO Anima Mind',
        sub: 'Runs across Personal ACP (0 credits), XENO API Native (37 MCP domains), or Cloud Agent VM.',
        submit: 'Create Mind',
        fields: [
          { id: 'name', label: 'Name', required: true, placeholder: 'e.g. Executive Ops Sentinel' },
          { id: 'role', label: 'Role', placeholder: 'e.g. Daily briefs, triage & release watcher' },
          { id: 'purpose', label: 'Purpose', type: 'textarea', rows: 3, placeholder: 'What should this Mind monitor, brief you on, and execute across XENOsystem?' },
          { id: 'executionEngine', label: 'Execution Engine', type: 'seg', value: 'auto', options: [['auto', 'Auto'], ['personal_acp', 'Personal ACP'], ['xeno_api', 'XENO API'], ['cloud_agent', 'Cloud VM']] },
          { id: 'autonomyMode', label: 'Autonomy', type: 'seg', value: 'within', options: [['ask', 'Ask'], ['within', 'Within rules'], ['act', 'Act alone']] },
        ],
      });
      if (!v) return;
      const ws = window.XENO_SCOPE?.uuid?.() || undefined;
      const r = await api('POST', '/api/v2/anima/minds', {
        name: v.name.trim(),
        role: (v.role || '').trim(),
        purpose: (v.purpose || '').trim(),
        executionEngine: v.executionEngine || 'auto',
        autonomyMode: v.autonomyMode || 'within',
        ...(ws ? { workspaceId: ws } : {}),
      });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not create Mind');
      await loadAll();
      goAnima(r.d.mind.id);
      toast(`Created ${r.d.mind.name}`);
    },

    async wake(el) {
      const id = el.dataset.id;
      const m = S.minds.find((x) => x.id === id);
      const v = await D().form({
        title: `Wake ${m ? m.name : 'Mind'} now`,
        submit: 'Enqueue Wake',
        size: 'sm',
        fields: [
          { id: 'prompt', label: 'Task / executive check-in prompt', type: 'textarea', rows: 3, required: true, value: 'Inspect active tasks, projects, and recent workspace activity, then produce a crisp executive brief with top priorities.' },
        ],
      });
      if (!v) return;
      const r = await api('POST', `/api/v2/anima/minds/${encodeURIComponent(id)}/wake`, { prompt: v.prompt.trim() });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not enqueue wake');
      await loadDetail(id, { force: true });
      toast('Wake queued — running on selected engine shortly');
    },

    async morningBrief(el) {
      const id = el.dataset.id;
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const v = await D().form({
        title: 'Enable Proactive Morning Executive Brief',
        sub: 'Delivers a weekday brief across your workspace to Overview and connected channels.',
        submit: 'Enable Brief',
        size: 'sm',
        fields: [
          { id: 'time', label: 'Time (24-hour HH:MM)', required: true, value: '08:30' },
          { id: 'timezone', label: 'Timezone (IANA)', required: true, value: tz },
        ],
      });
      if (!v) return;
      const r = await api('POST', `/api/v2/anima/minds/${encodeURIComponent(id)}/presets/morning-brief`, { time: v.time.trim(), timezone: v.timezone.trim() });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not enable Morning Brief');
      await loadDetail(id, { force: true });
      toast(`Morning Brief scheduled for ${v.time.trim()} (${v.timezone.trim()})`);
    },

    async decideApproval(el) {
      const [approvalId, decision] = el.dataset.arg.split('|');
      const r = await api('POST', `/api/v2/anima/approvals/${encodeURIComponent(approvalId)}/decide`, { decision });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not record decision');
      toast(decision === 'approved' ? 'Approved — Mind wake resumed' : 'Action rejected');
      await loadAll();
      if (el.dataset.id) await loadDetail(el.dataset.id, { force: true });
    },

    async togglePause(el) {
      const id = el.dataset.id;
      const m = S.minds.find((x) => x.id === id);
      if (!m) return;
      const nextState = m.state === 'paused' ? 'asleep' : 'paused';
      const r = await api('PATCH', `/api/v2/anima/minds/${encodeURIComponent(id)}`, { state: nextState });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not update state');
      await loadDetail(id, { force: true });
      toast(nextState === 'paused' ? `${m.name} paused` : `${m.name} resumed`);
    },

    async editPurpose(el) {
      const id = el.dataset.id;
      const m = S.minds.find((x) => x.id === id);
      if (!m) return;
      const v = await D().form({
        title: `Edit ${m.name}`,
        submit: 'Save',
        fields: [
          { id: 'role', label: 'Role', value: m.role || '' },
          { id: 'purpose', label: 'Purpose', type: 'textarea', rows: 4, value: m.purpose || '' },
        ],
      });
      if (!v) return;
      const r = await api('PATCH', `/api/v2/anima/minds/${encodeURIComponent(id)}`, { role: v.role.trim(), purpose: v.purpose.trim() });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not save');
      await loadDetail(id, { force: true });
      toast('Mind saved & Soul re-signed');
    },

    async editRules(el) {
      const id = el.dataset.id;
      const m = S.minds.find((x) => x.id === id);
      if (!m) return;
      const v = await D().form({
        title: `Rules for ${m.name}`,
        submit: 'Save rules',
        fields: [{ id: 'rulesText', label: 'Rules (one per line)', type: 'textarea', rows: 6, value: m.rulesText || '' }],
      });
      if (!v) return;
      const r = await api('PATCH', `/api/v2/anima/minds/${encodeURIComponent(id)}`, { rulesText: v.rulesText });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not save rules');
      await loadDetail(id, { force: true });
      toast('Rules saved & Soul re-signed');
    },

    async setEngine(el) {
      const id = el.dataset.id;
      const r = await api('PATCH', `/api/v2/anima/minds/${encodeURIComponent(id)}`, { executionEngine: el.dataset.arg });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not update engine');
      await loadDetail(id, { force: true });
      toast(`Execution engine set to ${ENGINE_LABELS[el.dataset.arg] || el.dataset.arg}`);
    },

    async toggleMcpCat(el) {
      const id = el.dataset.id;
      const cat = el.dataset.arg;
      const m = S.minds.find((x) => x.id === id);
      if (!m) return;
      const set = new Set(Array.isArray(m.mcpCategories) ? m.mcpCategories : []);
      if (set.has(cat)) set.delete(cat); else set.add(cat);
      const r = await api('PATCH', `/api/v2/anima/minds/${encodeURIComponent(id)}`, { mcpCategories: [...set] });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not update MCP domains');
      await loadDetail(id, { force: true });
    },

    async setDivision(el) {
      const id = el.dataset.id;
      const divisionId = el.dataset.arg || null;
      const r = await api('PATCH', `/api/v2/anima/minds/${encodeURIComponent(id)}`, { divisionId });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not update Division');
      await loadDetail(id, { force: true });
      toast(divisionId ? 'Bound to Division (inherits Collective Skills)' : 'Unbound from Division');
    },

    async shareSkill(el) {
      const [entryId, divisionId] = el.dataset.arg.split('|');
      const r = await api('POST', `/api/v2/anima/minds/${encodeURIComponent(el.dataset.id)}/soul/entries/${encodeURIComponent(entryId)}/share-division`, { divisionId: divisionId || null });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not share skill');
      await loadDetail(el.dataset.id, { force: true });
      toast(divisionId ? 'Promoted to Division Collective Skill' : 'Removed from Division Collective Skills');
    },

    async toggleTool(el) {
      const id = el.dataset.id;
      const key = el.dataset.arg;
      const m = S.minds.find((x) => x.id === id);
      if (!m) return;
      const next = { ...(m.allowedTools || {}), [key]: !m.allowedTools?.[key] };
      const r = await api('PATCH', `/api/v2/anima/minds/${encodeURIComponent(id)}`, { allowedTools: next });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not update tools');
      await loadDetail(id, { force: true });
    },

    async setAutonomy(el) {
      const id = el.dataset.id;
      const r = await api('PATCH', `/api/v2/anima/minds/${encodeURIComponent(id)}`, { autonomyMode: el.dataset.arg });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not update autonomy');
      await loadDetail(id, { force: true });
    },

    async setModel(el) {
      const id = el.dataset.id;
      const r = await api('PATCH', `/api/v2/anima/minds/${encodeURIComponent(id)}`, { modelPref: el.dataset.arg });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not update model');
      await loadDetail(id, { force: true });
    },

    async importMind(el) {
      const id = el.dataset.id;
      const v = await D().form({
        title: 'Import mind.xeno',
        submit: 'Validate & Import',
        fields: [{ id: 'mindText', label: 'Paste mind.xeno contents', type: 'textarea', rows: 8, required: true }],
      });
      if (!v) return;
      const r = await api('PATCH', `/api/v2/anima/minds/${encodeURIComponent(id)}`, { mindText: v.mindText });
      if (!r || !r.ok) return toast(r?.d?.error || 'Mind import rejected');
      await loadDetail(id, { force: true });
      toast('mind.xeno imported and scanned');
    },

    async addMem(el) {
      const id = el.dataset.id;
      const v = await D().form({
        title: 'Add a memory',
        submit: 'Save memory',
        size: 'sm',
        fields: [
          { id: 'title', label: 'Memory', required: true, placeholder: 'Short fact or preference' },
          { id: 'body', label: 'Details (optional)', type: 'textarea', rows: 3 },
        ],
      });
      if (!v) return;
      const r = await api('POST', `/api/v2/anima/minds/${encodeURIComponent(id)}/soul/entries`, { entryKind: 'memory', title: v.title.trim(), body: (v.body || '').trim(), state: 'kept' });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not add memory');
      await loadDetail(id, { force: true });
      toast('Memory saved & Soul re-signed');
    },

    async addSkill(el) {
      const id = el.dataset.id;
      const v = await D().form({
        title: 'Add a skill',
        submit: 'Save skill',
        size: 'sm',
        fields: [
          { id: 'title', label: 'Skill name', required: true },
          { id: 'body', label: 'Instructions', type: 'textarea', rows: 4 },
        ],
      });
      if (!v) return;
      const r = await api('POST', `/api/v2/anima/minds/${encodeURIComponent(id)}/soul/entries`, { entryKind: 'skill', title: v.title.trim(), body: (v.body || '').trim(), state: 'kept', enabled: true });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not add skill');
      await loadDetail(id, { force: true });
      toast('Skill saved & Soul re-signed');
    },

    async pinMem(el) {
      const [eid, pin] = el.dataset.arg.split('|');
      const r = await api('PATCH', `/api/v2/anima/minds/${encodeURIComponent(el.dataset.id)}/soul/entries/${encodeURIComponent(eid)}`, { pinned: pin === '1' });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not update memory');
      await loadDetail(el.dataset.id, { force: true });
    },

    async keepSkill(el) {
      const r = await api('PATCH', `/api/v2/anima/minds/${encodeURIComponent(el.dataset.id)}/soul/entries/${encodeURIComponent(el.dataset.arg)}`, { state: 'kept', enabled: true });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not keep skill');
      await loadDetail(el.dataset.id, { force: true });
      toast('Skill kept & Soul re-signed');
    },

    async discardSkill(el) {
      const r = await api('PATCH', `/api/v2/anima/minds/${encodeURIComponent(el.dataset.id)}/soul/entries/${encodeURIComponent(el.dataset.arg)}`, { state: 'discarded', enabled: false });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not discard skill');
      await loadDetail(el.dataset.id, { force: true });
      toast('Skill discarded');
    },

    async toggleSkill(el) {
      const [eid, en] = el.dataset.arg.split('|');
      const r = await api('PATCH', `/api/v2/anima/minds/${encodeURIComponent(el.dataset.id)}/soul/entries/${encodeURIComponent(eid)}`, { enabled: en === '1' });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not toggle skill');
      await loadDetail(el.dataset.id, { force: true });
    },

    async delEntry(el) {
      if (!await D().confirm({ title: 'Forget this entry?', body: 'This permanently removes it and re-signs the Soul.', action: 'Forget' })) return;
      const r = await api('DELETE', `/api/v2/anima/minds/${encodeURIComponent(el.dataset.id)}/soul/entries/${encodeURIComponent(el.dataset.arg)}`);
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not delete entry');
      await loadDetail(el.dataset.id, { force: true });
      toast('Forgotten & Soul re-signed');
    },

    async addTrigger(el) {
      const id = el.dataset.id;
      const v = await D().form({
        title: 'Add 24/7 or Event Trigger',
        submit: 'Save trigger',
        fields: [
          { id: 'label', label: 'Label', required: true, placeholder: 'e.g. Task Review Watcher' },
          { id: 'kind', label: 'Kind', type: 'seg', value: 'heartbeat', options: [['heartbeat', 'Heartbeat'], ['cron', 'Cron'], ['task_event', 'Task event'], ['mention', 'Mention']] },
          { id: 'intervalMinutes', label: 'Interval minutes (Heartbeat)', value: '30', placeholder: '30' },
          { id: 'cronExpr', label: 'Cron expression (5 fields, Cron only)', placeholder: '0 8 * * 1-5' },
          { id: 'timezone', label: 'Timezone', value: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' },
          { id: 'promptTemplate', label: 'Wake prompt', type: 'textarea', rows: 3, placeholder: 'What should it inspect or do when triggered?' },
        ],
      });
      if (!v) return;
      const body = {
        label: v.label.trim(),
        kind: v.kind,
        timezone: (v.timezone || 'UTC').trim(),
        promptTemplate: (v.promptTemplate || '').trim(),
        ...(v.kind === 'heartbeat' ? { intervalMinutes: Number(v.intervalMinutes || 30) } : v.kind === 'cron' ? { cronExpr: (v.cronExpr || '').trim() } : {}),
      };
      const r = await api('POST', `/api/v2/anima/minds/${encodeURIComponent(id)}/triggers`, body);
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not add trigger');
      await loadDetail(id, { force: true });
      toast('Trigger saved');
    },

    async toggleTrigger(el) {
      const [tid, en] = el.dataset.arg.split('|');
      const r = await api('PATCH', `/api/v2/anima/minds/${encodeURIComponent(el.dataset.id)}/triggers/${encodeURIComponent(tid)}`, { enabled: en === '1' });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not update trigger');
      await loadDetail(el.dataset.id, { force: true });
    },

    async delTrigger(el) {
      const r = await api('DELETE', `/api/v2/anima/minds/${encodeURIComponent(el.dataset.id)}/triggers/${encodeURIComponent(el.dataset.arg)}`);
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not delete trigger');
      await loadDetail(el.dataset.id, { force: true });
      toast('Trigger removed');
    },

    async addChannel(el) {
      const id = el.dataset.id;
      const kind = el.dataset.arg;
      let payload = { kind };

      if (kind === 'telegram') {
        const v = await D().form({
          title: 'Connect Telegram Outreach',
          sub: 'Provide your Telegram Chat ID (and optional custom Bot Token; defaults to XENO bot).',
          submit: 'Connect Telegram',
          size: 'sm',
          fields: [
            { id: 'externalChatId', label: 'Telegram Chat ID', placeholder: 'e.g. 123456789' },
            { id: 'botToken', label: 'Bot Token (optional — stored encrypted)', placeholder: '123456:ABC...' },
          ],
        });
        if (!v) return;
        payload = { kind, externalChatId: (v.externalChatId || '').trim() || undefined, botToken: (v.botToken || '').trim() || undefined };
      } else if (kind === 'discord' || kind === 'slack') {
        const v = await D().form({
          title: `Connect ${kind === 'discord' ? 'Discord' : 'Slack'} Webhook`,
          submit: 'Connect',
          size: 'sm',
          fields: [
            { id: 'label', label: 'Channel label', value: kind === 'discord' ? 'Discord Ops' : 'Slack Ops' },
            { id: 'url', label: 'HTTPS Webhook URL', required: true, placeholder: kind === 'discord' ? 'https://discord.com/api/webhooks/...' : 'https://hooks.slack.com/services/...' },
          ],
        });
        if (!v) return;
        payload = { kind, label: v.label.trim(), url: v.url.trim() };
      } else if (kind === 'email') {
        const v = await D().form({
          title: 'Connect Email Brief Delivery',
          sub: 'Leave blank to send to your XENO account email.',
          submit: 'Connect Email',
          size: 'sm',
          fields: [
            { id: 'email', label: 'Recipient Email (optional)', placeholder: 'you@company.com' },
          ],
        });
        if (!v) return;
        payload = { kind, email: (v.email || '').trim() || undefined };
      }

      const r = await api('POST', `/api/v2/anima/minds/${encodeURIComponent(id)}/channels`, payload);
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not connect channel');
      await loadDetail(id, { force: true });
      if (r.d?.pairingToken && !payload.externalChatId) {
        await D().confirm({ title: 'Telegram pairing token', body: `Send this one-time token to @XenoAnimaBot in Telegram:\n\n${r.d.pairingToken}`, action: 'Done' });
      } else if (r.d?.webhookSecret) {
        await D().confirm({ title: 'Webhook created (secret shown once)', body: `URL: ${r.d.webhookUrl}\nHMAC Secret: ${r.d.webhookSecret}`, action: 'Done' });
      } else {
        toast('Channel connected');
      }
    },

    async delChannel(el) {
      const r = await api('DELETE', `/api/v2/anima/minds/${encodeURIComponent(el.dataset.id)}/channels/${encodeURIComponent(el.dataset.arg)}`);
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not disconnect channel');
      await loadDetail(el.dataset.id, { force: true });
      toast('Channel disconnected');
    },

    async export(el) {
      const id = el.dataset.id;
      const r = await api('GET', `/api/v2/anima/minds/${encodeURIComponent(id)}/export`);
      if (!r || !r.ok || !r.d?.bundle) return toast(r?.d?.error || 'Export failed');
      const blob = new Blob([JSON.stringify(r.d.bundle, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = r.d.filename || 'anima.xanima';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      toast(`${a.download} downloaded`);
    },

    async delMind(el) {
      const id = el.dataset.id;
      const m = S.minds.find((x) => x.id === id);
      if (!await D().confirm({ title: `Delete ${m ? m.name : 'Mind'}?`, body: 'Its Mind, Soul, triggers, channels, approvals, and wake history will be deleted.', action: 'Delete' })) return;
      const r = await api('DELETE', `/api/v2/anima/minds/${encodeURIComponent(id)}`);
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not delete Mind');
      S.details.delete(id);
      await loadAll();
      X().go('global', { global: 'anima', item: null });
      toast('Mind deleted');
    },

    async newSwarm() {
      if (S.minds.length < 2) return toast('Create at least two Minds before creating a Swarm');
      const v = await D().form({
        title: 'New Multi-Mind Swarm',
        submit: 'Create Swarm',
        fields: [
          { id: 'name', label: 'Swarm name', required: true },
          { id: 'mode', label: 'Coordination Mode', type: 'seg', value: 'handoff', options: [['handoff', 'Sequential Handoff'], ['broadcast', 'Parallel Broadcast'], ['orchestrate', 'Lead Orchestrator']] },
          { id: 'members', label: 'Minds (first Mind is Stage 1 / Lead)', type: 'checks', value: [], options: S.minds.map((m) => [m.id, `${m.name}${m.role ? ` — ${m.role}` : ''}`]), validate: (x) => ((x || []).length < 2 ? 'Select at least two Minds.' : null) },
          { id: 'instructions', label: 'Shared instructions', type: 'textarea', rows: 3 },
        ],
      });
      if (!v) return;
      const ws = window.XENO_SCOPE?.uuid?.() || undefined;
      const r = await api('POST', '/api/v2/anima/swarms', {
        name: v.name.trim(),
        mode: v.mode,
        memberAnimaIds: v.members,
        instructions: (v.instructions || '').trim(),
        ...(ws ? { workspaceId: ws } : {}),
      });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not create Swarm');
      await loadAll();
      toast('Swarm created');
    },

    async runSwarm(el) {
      const id = el.dataset.id;
      const v = await D().form({
        title: 'Run Swarm',
        submit: 'Enqueue Swarm Run',
        size: 'sm',
        fields: [{ id: 'prompt', label: 'Mission prompt', type: 'textarea', rows: 3, required: true }],
      });
      if (!v) return;
      const r = await api('POST', `/api/v2/anima/swarms/${encodeURIComponent(id)}/run`, { prompt: v.prompt.trim() });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not run Swarm');
      toast(`Swarm started (${(r.d?.queued || []).length} opening wake(s) queued)`);
    },

    async delSwarm(el) {
      const r = await api('DELETE', `/api/v2/anima/swarms/${encodeURIComponent(el.dataset.id)}`);
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not delete Swarm');
      await loadAll();
      toast('Swarm deleted');
    },
  };

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-xan]');
    if (!b || (!b.closest('#main') && !b.closest('#panel'))) return;
    e.preventDefault();
    e.stopPropagation();
    const fn = ACT[b.dataset.xan];
    if (fn) Promise.resolve(fn(b)).catch((err) => toast(err?.message || 'Action failed'));
  }, true);

  document.addEventListener('input', (e) => {
    const t = e.target.closest('[data-xan-q]');
    if (!t) return;
    S.memQuery = t.value;
    if (window.XENO_PAGES?.repaint) window.XENO_PAGES.repaint('[data-xan-q]');
    else paint();
  });

  function sidebar(activeSub) {
    ensureLoaded();
    const sub = String(activeSub || '');
    const activeId = UUID_RE.test(sub.split('/')[0]) ? sub.split('/')[0] : '';
    const isSwarms = sub === 'Swarms';
    const isIndex = !activeId && !isSwarms;
    const pendingCount = S.approvals.length;
    const acpOn = Boolean(S.catalog?.acpOnline);
    const mindsHtml = S.minds.length
      ? S.minds.map((m) => `<button class="xar-side-row${activeId === m.id ? ' on' : ''}" data-xan="openMind" data-id="${esc(m.id)}">
          <span class="xar-side-dot${m.state === 'awake' || m.state === 'waking' ? ' live' : ''}"></span>
          <span class="xar-side-lbl">${esc(m.name)}</span>
          <span class="xar-side-meta">${esc(m.executionEngine === 'personal_acp' ? 'ACP' : m.executionEngine === 'cloud_agent' ? 'VM' : m.executionEngine === 'xeno_api' ? 'API' : 'Auto')}</span>
        </button>`).join('')
      : `<div class="xar-side-empty">No Minds yet. Create one to run 24/7 briefs and workflows.</div>`;
    return `<div class="xar-side" data-xar-anima-side>
      <button class="xar-side-new" data-xan="newMind">+ New Mind</button>
      <div class="xar-side-sec">
        <div class="xar-side-hd">Workspace</div>
        <button class="xar-side-row" data-xar-tab="agent"><span class="xar-side-lbl">Agent · Cloud &amp; PCs</span></button>
        <button class="xar-side-row${isIndex ? ' on' : ''}" data-xan="back"><span class="xar-side-lbl">All Minds</span>${S.minds.length ? `<span class="xar-side-meta">${S.minds.length}</span>` : ''}</button>
        <button class="xar-side-row${isSwarms ? ' on' : ''}" data-xan="swarms"><span class="xar-side-lbl">Swarms</span>${S.swarms.length ? `<span class="xar-side-meta">${S.swarms.length}</span>` : ''}</button>
      </div>
      <div class="xar-side-sec">
        <div class="xar-side-hd">Your Minds</div>
        ${mindsHtml}
      </div>
      <div class="xar-side-foot">
        <div>Personal ACP: <b>${acpOn ? 'Online' : 'Offline'}</b></div>
        <div>XENO API: <b>37 MCP domains</b></div>
        ${pendingCount ? `<div>Pending approvals: <b>${pendingCount}</b></div>` : ''}
      </div>
    </div>`;
  }

  function label(seg) {
    if (!seg) return '';
    if (UUID_RE.test(seg)) return S.minds.find((m) => m.id === seg)?.name || 'Mind';
    const tab = TABS.find(([k]) => k === seg);
    return tab ? tab[1] : seg;
  }

  function route(item) {
    if (!item) return indexPage();
    if (item === 'Swarms') return swarmsPage();
    const parts = String(item).split('/');
    if (UUID_RE.test(parts[0])) return mindPage(parts[0], parts[1] || 'Overview');
    return indexPage();
  }

  window.XENO_ANIMA = { served: true, route, sidebar, label, minds: () => S.minds, loadAll };
})();
