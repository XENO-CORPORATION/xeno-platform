/* platform-anima.js — Live 24/7 XENO Anima v4 "Agent of Agents" UI (/api/v2/anima/*).
 *
 * Full-scale v4 capabilities (XENO ANIMA - AGENT OF AGENTS - SPEC.md):
 *   - 6-Tab Mind Detail: Overview | Workstreams | Mind & Hands | Memory & Soul | Channels & 24/7 | Approvals & Replay
 *   - Unified 6-Hand Capability Matrix (Personal ACP, XENO API + 37 MCP, Cloud VM & Browser,
 *     7 Local XENO Desktop Apps, OS Desktop xeno-use, Burst Sandbox) + Live Browser/VM Takeover
 *   - MemGPT Core Working Memory Blocks editor, Corpus Tenet Sync, 2-Phase Sleep-Time Dreaming (`Dream Now`)
 *   - Merkle-DAG Soul Commit History & <50ms Atomic Rollback + Layer-I Quarantine Vetting badges
 *   - Durable Event-Sourced Step Replay Timeline with monotonic IFC Taint Badges (`T0`–`T3`)
 *   - Apollo Attention Budget, Quiet Hours & Causal Delta Morning Brief Preview
 *   - Erlang/OTP Supervised Swarms (`one_for_one` / `rest_for_one` / `one_for_all`), Circuit Breaker Reset & DAG Viewer
 *   - 1-Click Competitor Import (`.xanima`, `SOUL.md`, OpenClaw, Hermes, `CLAUDE.md`) with quarantine report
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
  anStyle.textContent = [
    '.an-kv{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 0;font-size:12.5px;border-bottom:1px solid var(--border)}',
    '.an-kv:last-child{border-bottom:0}.an-kv span{color:var(--dim)}.an-kv b{color:var(--text);font-weight:500;font-variant-numeric:tabular-nums}',
    '.an-hand-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px;margin-top:8px}',
    '.an-hand{border:1px solid var(--border);border-radius:3px;padding:10px 12px;background:var(--surface,transparent);display:flex;flex-direction:column;gap:4px}',
    '.an-hand-hd{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12.5px}',
    '.an-hand-sq{display:inline-block;width:7px;height:7px;border-radius:1px;border:1px solid var(--border);background:var(--dim);margin-right:6px;flex:0 0 auto}',
    '.an-hand-sq.on{background:var(--text);border-color:var(--text)}',
    '.an-hand-sq.warn{background:var(--danger);border-color:var(--danger)}',
    '.an-blk-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:8px;margin-top:8px}',
    '.an-blk{border:1px solid var(--border);border-radius:3px;padding:10px 12px;background:var(--surface,transparent);display:flex;flex-direction:column;gap:6px}',
    '.an-blk pre{margin:0;white-space:pre-wrap;font:12px/1.45 var(--mono,monospace);color:var(--text);max-height:140px;overflow:auto}',
    '.an-meter{height:3px;background:var(--border);border-radius:1px;overflow:hidden}',
    '.an-meter>i{display:block;height:100%;background:var(--text)}',
    '.an-ev-list{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:4px}',
    '.an-ev{border:1px solid var(--border);border-radius:3px;padding:8px 10px;display:flex;align-items:flex-start;justify-content:space-between;gap:10px;font-size:12px}',
    '.an-ev code{font-size:11px}',
    '.an-taint{display:inline-block;padding:1px 5px;border-radius:2px;font-size:10.5px;font-family:var(--mono,monospace);border:1px solid var(--border);color:var(--text)}',
    '.an-taint.t3{border-color:var(--danger);color:var(--danger)}',
    '.an-ws-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px;margin-top:8px}',
    '.an-ws-card{border:1px solid var(--border);border-radius:3px;padding:10px 12px;display:flex;flex-direction:column;gap:6px}',
    '.an-inline{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap}',
    '.an-composer{border:1px solid var(--n34,var(--border));border-radius:3px;padding:12px;background:var(--n14,var(--panel,transparent));display:flex;flex-direction:column;gap:8px}',
    '.an-composer textarea{width:100%;min-height:66px;resize:vertical;border:1px solid var(--n36,var(--border));border-radius:3px;padding:9px 11px;background:var(--canvas,transparent);color:var(--text);font-family:inherit;font-size:13px;line-height:1.45;outline:none}',
    '.an-composer textarea:focus{border-color:var(--text)}',
    '.an-composer-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12px;color:var(--dim)}',
    '.an-composer-ro{display:inline-flex;align-items:center;gap:5px;cursor:pointer;user-select:none;color:var(--muted,var(--dim))}',
    '.an-grad{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:10px 12px;border:1px solid var(--n34,var(--border));border-radius:3px;background:var(--n14,var(--panel,transparent));margin-top:8px;font-size:12.5px;color:var(--muted,var(--dim))}',
    '.an-grad b{color:var(--text);font-weight:500}',
  ].join('');
  document.head.appendChild(anStyle);

  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const TABS = [
    ['Overview', 'Overview'],
    ['Workstreams', 'Streams'],
    ['Mind', 'Hands'],
    ['Soul', 'Soul'],
    ['Channels', 'Channels'],
    ['Approvals', 'Replay'],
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
  const TAINT_TAG = {
    0: 'T0 · Owner',
    1: 'T1 · Corpus',
    2: 'T2 · Internal',
    3: 'T3 · External',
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
    details: new Map(), // animaId -> { status, triggers, channels, entries, runs, approvals, workstreams, hands, memoryBlocks, commits, dreams, events }
    memQuery: '',
    replayWakeFilter: '',
  };

  const wsQ = () => {
    const u = window.XENO_SCOPE?.uuid?.();
    return u ? `?workspace=${encodeURIComponent(u)}` : '';
  };

  const nav = (minds) => {
    const rows = minds.map((m) => [m.name, STATE_LABEL[m.state] || m.state, null, m.id]);
    const pendingAp = (S.approvals || []).filter((a) => a.state === 'pending').length;
    const openCircuits = (S.swarms || []).filter((s) => s.circuitState === 'open').length;
    const badge = pendingAp + openCircuits;
    window.XENO_GLOBAL_NAV.anima = [
      'Anima',
      'Agent of Agents',
      badge ? String(badge) : null,
      [
        ...(rows.length ? [['Minds', rows]] : []),
        ['Coordination', [['Swarms', openCircuits ? `${openCircuits} OPEN` : String(S.swarms.length || ''), null, 'Swarms']]],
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
      workstreams: cur?.workstreams || [],
      hands: cur?.hands || [],
      memoryBlocks: cur?.memoryBlocks || [],
      commits: cur?.commits || [],
      dreams: cur?.dreams || [],
      events: cur?.events || [],
    });
    const enc = encodeURIComponent(animaId);
    const [mr, tr, cr, er, rr, apr, wsr, hr, mbr, cmr, drr, evr] = await Promise.all([
      api('GET', `/api/v2/anima/minds/${enc}`).catch(() => null),
      api('GET', `/api/v2/anima/minds/${enc}/triggers`).catch(() => null),
      api('GET', `/api/v2/anima/minds/${enc}/channels`).catch(() => null),
      api('GET', `/api/v2/anima/minds/${enc}/soul/entries`).catch(() => null),
      api('GET', `/api/v2/anima/minds/${enc}/runs?limit=25`).catch(() => null),
      api('GET', `/api/v2/anima/approvals?animaId=${enc}&state=all&limit=25`).catch(() => null),
      api('GET', `/api/v2/anima/minds/${enc}/workstreams`).catch(() => null),
      api('GET', `/api/v2/anima/minds/${enc}/hands`).catch(() => null),
      api('GET', `/api/v2/anima/minds/${enc}/memory-blocks`).catch(() => null),
      api('GET', `/api/v2/anima/minds/${enc}/soul/commits?limit=20`).catch(() => null),
      api('GET', `/api/v2/anima/minds/${enc}/dreams?limit=15`).catch(() => null),
      api('GET', `/api/v2/anima/minds/${enc}/events?limit=80`).catch(() => null),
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
      workstreams: wsr && wsr.ok ? (wsr.d?.workstreams || []) : [],
      hands: hr && hr.ok ? (hr.d?.hands || []) : [],
      memoryBlocks: mbr && mbr.ok ? (mbr.d?.blocks || []) : [],
      commits: cmr && cmr.ok ? (cmr.d?.commits || []) : [],
      dreams: drr && drr.ok ? (drr.d?.dreams || []) : [],
      events: evr && evr.ok ? (evr.d?.events || []) : [],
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
        ${h.btn('Approve & Resume Checkpoint', `data-xan="decideApproval" data-id="${esc(ap.animaId)}" data-arg="${esc(ap.id)}|approved"`, false, 'check')}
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
      sub: 'Agent of Agents — durable event-sourced replay, 5-layer IFC security, MemGPT sleep-time dreaming, 6-hand execution bus, and Erlang/OTP supervised Swarms.',
      acts: h.btn('New Mind', 'data-xan="newMind"', false, 'plus')
        + h.btn('Import Mind', 'data-xan="importBundle"', true, 'upload')
        + h.btn('Swarms', 'data-xan="swarms"', true)
        + (inAgent() ? '' : h.btn('Open in Agent', 'data-xan="openAgent"', true, 'chat')),
    });

    const openCircuits = (S.swarms || []).filter((s) => s.circuitState === 'open');
    const circuitBanner = openCircuits.length
      ? `<section class="cm-banner"><span><b>P0 · ${openCircuits.length} Swarm circuit breaker${openCircuits.length === 1 ? '' : 's'} OPEN</b> (${openCircuits.map((s) => esc(s.name)).join(', ')}). Retries halted until inspected.</span>${h.btn('Inspect Swarms', 'data-xan="swarms"', false)}</section>`
      : '';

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
        'Create an always-on Mind or import from .xanima, SOUL.md, OpenClaw, Hermes, or CLAUDE.md with automatic Layer-I quarantine vetting.',
        h.btn('Create your first Mind', 'data-xan="newMind"', false, 'plus') + h.btn('Import Mind', 'data-xan="importBundle"', true, 'upload'),
      );
    } else {
      body = h.table(
        ['Mind', 'Engine & Status', 'Soul & Budget', 'Last wake'],
        S.minds.map((m) => h.tr(
          `data-xan="openMind" data-id="${esc(m.id)}"`,
          [
            `<b class="pg-name">${esc(m.name)}</b><small>${esc(m.role || m.purpose || 'No role written yet')}</small>`,
            `${h.chip(STATE_LABEL[m.state] || m.state)} <small>${esc(ENGINE_LABELS[m.executionEngine || 'auto'] || m.executionEngine)}</small>`,
            `<small>Soul v${Number(m.soulVersion || 1)} · ${Number(m.counts?.memories || 0)} mem · ${Number(m.counts?.skillsKept || 0)} skills · ${Number(m.interruptBudgetPerHour ?? 4)}/hr budget</small>`,
            `<small>${esc(fmtTime(m.lastWakeAt))}</small>`,
          ],
        )),
      );
    }

    const acpOnline = Boolean(S.catalog?.acpOnline);
    return h.page(
      head
      + `<div class="pg-cols" data-xan-page><div>${circuitBanner}${pendingBanner}${body}</div><aside>`
      + `<section class="pg-sec pg-card-s"><h3>6-Hand Execution Bus</h3>`
      + `<div class="an-kv"><span>1. Personal ACP</span><b>${acpOnline ? 'Online (€0 cr)' : 'Standby'}</b></div>`
      + `<div class="an-kv"><span>2. XENO API + MCP</span><b>37 domains</b></div>`
      + `<div class="an-kv"><span>3. Cloud VM &amp; Browser</span><b>Zero-cred proxy</b></div>`
      + `<div class="an-kv"><span>4. 7 Desktop Apps</span><b>Local daemon</b></div>`
      + `<div class="an-kv"><span>5. OS Desktop</span><b>xeno-use</b></div>`
      + `<div class="an-kv"><span>6. Burst Sandbox</span><b>Disposable</b></div></section>`
      + `<section class="pg-sec pg-card-s"><h3>Merkle Soul &amp; Dreaming</h3><p class="pg-dim">Core Working Memory Blocks, 2-phase sleep-time distillation, 5-layer IFC taint guards, and &lt;50ms atomic Merkle rollback.</p></section>`
      + `<section class="pg-sec pg-card-s"><h3>Supervised Swarms (${S.swarms.length})</h3><p class="pg-dim">Erlang/OTP supervision (${openCircuits.length ? `${openCircuits.length} open circuit` : 'all circuits closed'}), sliding MaxR/MaxT breakers, and independent acceptance.</p>${h.btn('Manage Swarms', 'data-xan="swarms"', true)}</section>`
      + `</aside></div>`
      + h.foot('anima', 'GET /api/v2/anima/minds'),
    );
  }

  // ── Mind Detail Page (6 Tabs) ───────────────────────────────────────────────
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
    const workstreams = d?.workstreams || [];
    const hands = d?.hands || [];
    const memoryBlocks = d?.memoryBlocks || [];
    const commits = d?.commits || [];
    const dreams = d?.dreams || [];
    const events = d?.events || [];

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
    const qh = m.quietHours || { enabled: false, start: '22:00', end: '07:30', allowP0: true };

    const tabsHtml = `<div class="pg-tabs" role="tablist">${TABS.map(([k, label]) => {
      const badge = k === 'Soul' ? pendingProposals.length
        : k === 'Approvals' ? pendingApprovals.length
          : k === 'Workstreams' ? workstreams.length : 0;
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
          const taintNum = Number(r.taintLevel || 0);
          const meta = [
            fmtTime(r.createdAt),
            r.executionEngineUsed ? `Engine: ${r.executionEngineUsed}` : null,
            r.checkpointSeq ? `Seq #${r.checkpointSeq}` : null,
            r.executionEngineUsed === 'personal_acp' ? '0 cr (ACP)' : (r.creditsUsed ? `${Number(r.creditsUsed).toFixed(2)} cr` : null),
            r.soulProposalsCount ? `${r.soulProposalsCount} Soul proposal${r.soulProposalsCount === 1 ? '' : 's'}` : null,
          ].filter(Boolean).join(' · ');
          return `<li><span><b>${h.chip(r.state)} <span class="an-taint${taintNum >= 3 ? ' t3' : ''}">${esc(TAINT_TAG[taintNum] || 'T0')}</span> ${esc(r.sourceKind)}</b><small>${esc(r.prompt.slice(0, 140))}</small>${r.resultSummary ? `<small>${esc(r.resultSummary.slice(0, 220))}</small>` : ''}${r.errorMessage ? `<small style="color:var(--danger)">${esc(r.errorMessage.slice(0, 180))}</small>` : ''}<small>${esc(meta)}</small></span><button class="pg-link" data-xan="inspectReplay" data-id="${esc(m.id)}" data-arg="${esc(r.id)}">Replay</button></li>`;
        }).join('')}</ul>`
        : '<p class="pg-dim">No wakes recorded yet. Click Wake now or enable the Morning Executive Brief.</p>';

      body = `<div class="mk-cols"><div>`
        + (pendingApprovals.length ? `<section class="pg-sec"><h3>Waiting for your approval (${pendingApprovals.length})</h3><ul class="mk-sls">${pendingApprovals.map(approvalCard).join('')}</ul></section>` : '')
        + `<section class="pg-sec"><h3>Direct Wake &amp; Orchestrate</h3>`
        + `<form class="an-composer" data-xan-composer="${esc(m.id)}">`
        + `<textarea name="prompt" placeholder="Ask ${esc(m.name)} to plan a project, triage tasks, update a canvas, inspect Depot, or coordinate a swarm… (Ctrl+Enter to send)" required></textarea>`
        + `<div class="an-composer-bar">`
        + `<span class="an-inline">${h.chip(ENGINE_LABELS[m.executionEngine || 'auto'] || m.executionEngine)}<label class="an-composer-ro"><input type="checkbox" name="readOnly" /> Read-only</label></span>`
        + `<button type="submit" class="pg-btn pri" data-xan-send>Wake &amp; Run</button>`
        + `</div></form></section>`
        + `<section class="pg-sec"><h3>Status</h3><p class="an-now">${h.chip(STATE_LABEL[m.state] || m.state)} ${h.chip(ENGINE_LABELS[m.executionEngine || 'auto'] || m.executionEngine)} ${h.chip(`Soul v${Number(m.soulVersion || 1)}`)} ${divName ? h.chip(divName) : ''} ${esc(paused ? 'Paused — triggers wait until resumed' : m.state === 'awake' || m.state === 'waking' ? 'Running live wake turn' : 'Asleep — durable event journal ready')}</p>`
        + `<p class="pg-dim">Last wake: ${esc(fmtTime(m.lastWakeAt))} · Spend today: ${esc(spentToday.toFixed(2))} / ${esc(m.dailyCreditCap)} cr · Attention budget: ${Number(m.interruptBudgetPerHour ?? 4)}/hr${qh.enabled ? ` · Quiet ${esc(qh.start)}–${esc(qh.end)}` : ''}</p>`
        + ((m.executionEngine || 'auto') === 'personal_acp' || (m.executionEngine || 'auto') === 'auto'
          ? `<div class="an-grad" data-an-grad-cue><span><b>24/7 Cloud Anima</b> — Local Personal ACP pauses when your PC sleeps. Switch to Cloud VM for round-the-clock schedules, webhooks &amp; briefs.</span><span class="an-inline">${h.btn('Switch to Cloud VM', `data-xan="setEngine" data-id="${esc(m.id)}" data-arg="cloud_agent"`, true)}${h.btn('Plan & billing', 'data-xan="openPlan"', true)}</span></div>`
          : '')
        + `</section>`
        + `<section class="pg-sec"><div class="mk-row"><h3>Proactive Causal Delta Brief</h3><div style="display:flex;gap:6px;flex-wrap:wrap">${h.btn('Preview Delta', `data-xan="previewDeltaBrief" data-id="${esc(m.id)}"`, true)}${h.btn(m.proactiveBriefEnabled ? `Morning Brief (${m.proactiveBriefTime})` : 'Enable 08:30 Brief', `data-xan="morningBrief" data-id="${esc(m.id)}"`, true, 'clock')}</div></div>`
        + `<p class="mk-p">${esc(m.lastBriefSummary || 'No brief generated yet. Enable the Morning Brief preset or wake this Mind to receive causal-delta summaries without duplicate P0/P1 noise.')}</p></section>`
        + (pendingProposals.length ? `<section class="cm-banner"><span><b>${esc(m.name)} has ${pendingProposals.length} staged Soul ${pendingProposals.length === 1 ? 'entry' : 'entries'}.</b> Review, verify Layer-I vetting, and Keep or Discard.</span>${h.btn('Review Soul', `data-xan="tab" data-id="${esc(m.id)}" data-arg="Soul"`, true)}</section>` : '')
        + `<section class="pg-sec"><h3>Purpose</h3><p class="mk-p">${esc(m.purpose || 'No purpose configured yet.')}</p><p class="pg-dim">${esc(autoLabel)} · Model: ${esc(m.modelPref)}</p></section>`
        + `<section class="pg-sec"><div class="mk-row"><h3>Run history &amp; Checkpoint Replay</h3>${h.btn('Refresh', `data-xan="refreshDetail" data-id="${esc(m.id)}"`, true, 'refresh')}</div>${runsHtml}</section>`
        + `</div><aside class="mk-side">`
        + `<section class="pg-sec pg-card-s"><h3>Merkle-Signed Soul</h3>`
        + `<div class="an-kv"><span>Revision</span><b>v${Number(m.soulVersion || 1)} (${commits.length} commits)</b></div>`
        + `<div class="an-kv"><span>Core Blocks</span><b>${memoryBlocks.length} bounded</b></div>`
        + `<div class="an-kv"><span>Memories / Skills</span><b>${memories.length} / ${skillsKept.length}</b></div>`
        + `<div class="an-kv"><span>Merkle Root</span><code>${esc((m.soulFingerprint || 'unsigned').slice(0, 14))}</code></div>`
        + `<div class="an-kv"><span>Signed</span><b>${esc(fmtTime(m.soulSignedAt))}</b></div></section>`
        + `<section class="pg-sec pg-card-s"><h3>6-Hand Status</h3>${hands.length ? hands.map((hd) => `<div class="an-kv"><span><i class="an-hand-sq${hd.online ? ' on' : ''}"></i>${esc(hd.title.split(' ')[0])} ${esc(hd.title.split(' ')[1] || '')}</span><b>${hd.online ? 'Ready' : hd.lazyProvisionable ? 'Lazy' : 'Offline'}</b></div>`).join('') : '<p class="pg-dim">Loading hands…</p>'}</section>`
        + `<section class="pg-sec"><div class="fd-acts">`
        + h.btn('Wake now', `data-xan="wake" data-id="${esc(m.id)}"`, false, 'play')
        + h.btn('Dream now', `data-xan="dreamNow" data-id="${esc(m.id)}"`, true, 'refresh')
        + h.btn('Live Takeover', `data-xan="browserTakeover" data-id="${esc(m.id)}"`, true)
        + h.btn(paused ? 'Resume' : 'Pause', `data-xan="togglePause" data-id="${esc(m.id)}"`, true, paused ? 'play' : 'minus')
        + (inAgent() ? '' : h.btn('Open in Agent', 'data-xan="openAgent"', true, 'chat'))
        + h.btn('Export .xanima', `data-xan="export" data-id="${esc(m.id)}"`, true, 'download')
        + h.btn('Delete', `data-xan="delMind" data-id="${esc(m.id)}"`, true)
        + `</div></section></aside></div>`;
    } else if (tab === 'Workstreams') {
      body = `<section class="pg-sec"><div class="mk-row"><h3>Isolated Workstreams (${workstreams.length})</h3>${h.btn('New Workstream', `data-xan="newWorkstream" data-id="${esc(m.id)}"`, false, 'plus')}</div>`
        + `<p class="pg-dim">Dedicated topic channels isolate context, memory deltas, and durable event journals per initiative so unrelated tasks never cross-contaminate.</p>`
        + `<div class="an-ws-list">${workstreams.map((ws) => `<div class="an-ws-card">`
          + `<div class="an-hand-hd"><b>#${esc(ws.slug)} · ${esc(ws.title)}</b>${h.chip(ws.kind || 'custom')}</div>`
          + `<small class="pg-dim">Created ${esc(fmtTime(ws.created_at))}</small>`
          + `<div class="fd-acts">${h.btn('Wake in Stream', `data-xan="wakeInStream" data-id="${esc(m.id)}" data-arg="${esc(ws.id)}|${esc(ws.title)}"`, true, 'play')}</div>`
          + `</div>`).join('') || '<p class="pg-dim">Loading default workstreams…</p>'}</div></section>`;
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

      body = `<section class="pg-sec"><div class="mk-row"><h3>Unified 6-Hand Capability Matrix</h3>${h.btn('Live Browser / VM Takeover', `data-xan="browserTakeover" data-id="${esc(m.id)}"`, true)}</div>`
        + `<div class="an-hand-grid">${hands.map((hd) => `<div class="an-hand">`
          + `<div class="an-hand-hd"><span><i class="an-hand-sq${hd.online ? ' on' : ''}"></i><b>${esc(hd.title)}</b></span>${h.chip(hd.costModel === 'zero_credits' ? '€0 cr' : 'metered')}</div>`
          + `<small class="pg-dim">${esc(hd.summary || '')}</small>`
          + `</div>`).join('') || '<p class="pg-dim">Loading 6-Hand status…</p>'}</div></section>`
        + `<section class="pg-sec"><div class="mk-row"><h3>Purpose &amp; Role</h3>${h.btn('Edit', `data-xan="editPurpose" data-id="${esc(m.id)}"`, true, 'edit')}</div>`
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

      const blocksHtml = `<section class="pg-sec"><div class="mk-row"><h3>Core Working Memory Blocks (MemGPT Sleep-Time State)</h3><div style="display:flex;gap:6px;flex-wrap:wrap">${h.btn('Sync Corpus Tenets', `data-xan="syncCorpus" data-id="${esc(m.id)}"`, true)}${h.btn('Dream Now (2-Phase)', `data-xan="dreamNow" data-id="${esc(m.id)}"`, false, 'refresh')}</div></div>`
        + `<p class="pg-dim">Bounded blocks compiled during sleep-time dreaming cut hot-wake prompt tokens by 3–5× while keeping facts strictly vetted.</p>`
        + `<div class="an-blk-grid">${memoryBlocks.map((b) => {
          const pct = Math.min(100, Math.round(((b.content || '').length / Math.max(1, b.maxChars || 4000)) * 100));
          return `<div class="an-blk">`
            + `<div class="an-hand-hd"><span><b>${esc(b.title)}</b> <code>[${esc(b.blockKey)}]</code></span><span>${b.readOnly ? h.chip('T1 · read-only') : h.btn('Edit', `data-xan="editMemoryBlock" data-id="${esc(m.id)}" data-arg="${esc(b.blockKey)}"`, true)}</span></div>`
            + `<div class="an-meter"><i style="width:${pct}%"></i></div>`
            + `<pre>${esc(b.content || '(empty — edit or click Dream Now to distill)')}</pre>`
            + `<small class="pg-dim">${(b.content || '').length} / ${b.maxChars} chars · v${b.version} · by ${esc(b.updatedBy)}</small>`
            + `</div>`;
        }).join('') || '<p class="pg-dim">Loading Core Memory Blocks…</p>'}</div></section>`;

      const dreamsHtml = dreams.length
        ? `<section class="pg-sec"><h3>Sleep-Time Dream Runs (${dreams.length})</h3><ul class="an-mems">${dreams.slice(0, 6).map((dr) => `<li><span><b>${h.chip(dr.state)} ${esc(dr.preparedPatch?.summary || 'Sleep-time distillation')}</b><small>${esc(fmtTime(dr.createdAt))} · Model: ${esc(dr.modelUsed || 'deterministic')} · Accepted blocks: ${Number(dr.validationReport?.acceptedBlockCount || 0)} · Layer-I rejected: ${Number(dr.validationReport?.rejectedCount || 0)}</small></span></li>`).join('')}</ul></section>`
        : '';

      const commitsHtml = `<section class="pg-sec"><div class="mk-row"><h3>Merkle-DAG Soul Commit History (v${Number(m.soulVersion || 1)})</h3>${h.btn('Create Checkpoint', `data-xan="createCheckpoint" data-id="${esc(m.id)}"`, true, 'check')}</div>`
        + `<p class="pg-dim">Every dream consolidation, import, or manual checkpoint seals a Merkle root so poisoned or unwanted edits roll back atomically in &lt;50ms.</p>`
        + `<ul class="an-mems">${commits.map((c) => `<li><span><div class="an-inline"><b>v${c.soulVersion} · ${esc(c.summary || 'Checkpoint')}</b>${c.id === m.headCommitId ? h.chip('HEAD') : ''}${h.chip(c.createdBy || 'owner')}</div><small><code>${esc((c.merkleRoot || '').slice(0, 18))}</code> · ${esc(fmtTime(c.createdAt))}</small></span>${c.id !== m.headCommitId ? `<button class="pg-link" data-xan="rollbackCommit" data-id="${esc(m.id)}" data-arg="${esc(c.id)}|v${c.soulVersion}">Rollback</button>` : ''}</li>`).join('') || '<li class="pg-dim">No Merkle commits yet — click Create Checkpoint or Dream Now to seal v2.</li>'}</ul></section>`;

      body = blocksHtml
        + dreamsHtml
        + commitsHtml
        + (pendingProposals.length ? `<section class="pg-sec"><h3>Staged &amp; Quarantined Soul Proposals (${pendingProposals.length})</h3><ul class="mk-sls">${pendingProposals.map((p) => `<li class="mk-sl"><div class="mk-row"><b>${esc(p.title)}</b>${h.chip(p.entryKind === 'skill' ? 'Skill' : 'Memory')}${p.vettingStatus === 'quarantined' ? h.chip('Quarantined · Layer-I') : ''}</div><p class="pg-dim">${esc(p.body || 'Proposed during a wake run')}</p><div class="fd-acts">${h.btn('Keep', `data-xan="keepSkill" data-id="${esc(m.id)}" data-arg="${esc(p.id)}"`, false, 'check')}${h.btn('Discard', `data-xan="discardSkill" data-id="${esc(m.id)}" data-arg="${esc(p.id)}"`, true)}</div></li>`).join('')}</ul></section>` : '')
        + `<section class="pg-sec"><div class="mk-row"><h3>Learned skills</h3>${h.btn('Add skill', `data-xan="addSkill" data-id="${esc(m.id)}"`, true, 'plus')}</div>`
        + `<ul class="an-tools">${skillsKept.map((s) => `<li><span><b>${esc(s.title)}</b>${s.sharedDivisionId ? ` ${h.chip('Division Skill')}` : ''}<small>${esc(s.body || fmtTime(s.createdAt))}${s.recallCount ? ` · recalled ${s.recallCount}×` : ''}</small></span>${m.divisionId ? `<button class="pg-link" data-xan="shareSkill" data-id="${esc(m.id)}" data-arg="${esc(s.id)}|${s.sharedDivisionId ? '' : esc(m.divisionId)}">${s.sharedDivisionId ? 'Unshare' : 'Share to Division'}</button>` : ''}<button class="pg-link" data-xan="delEntry" data-id="${esc(m.id)}" data-arg="${esc(s.id)}">Remove</button><button class="xd-sw" role="switch" aria-checked="${Boolean(s.enabled)}" data-xan="toggleSkill" data-id="${esc(m.id)}" data-arg="${esc(s.id)}|${s.enabled ? '0' : '1'}" aria-label="${esc(s.title)}"><i></i></button></li>`).join('') || '<li class="pg-dim">No kept skills yet.</li>'}</ul></section>`
        + `<section class="pg-sec"><div class="mk-row"><h3>Memories</h3><div><input class="an-q" type="search" placeholder="Search memory" value="${esc(S.memQuery)}" data-xan-q aria-label="Search memory">${h.btn('Add memory', `data-xan="addMem" data-id="${esc(m.id)}"`, true, 'plus')}</div></div>`
        + `<ul class="an-mems">${filteredMems.map(memRow).join('') || `<li class="pg-dim">${qLower ? 'Nothing matches.' : 'No memories yet.'}</li>`}</ul>`
        + `<p class="pg-dim wf-note">Soul Merkle Root: <code>${esc(m.soulFingerprint || 'unsigned')}</code> · ${h.btn('Export .xanima', `data-xan="export" data-id="${esc(m.id)}"`, true, 'download')}</p></section>`;
    } else if (tab === 'Channels') {
      body = `<section class="pg-sec"><div class="mk-row"><h3>Apollo Priority Display &amp; Attention Budget</h3>${h.btn('Edit Attention Policy', `data-xan="editAttention" data-id="${esc(m.id)}"`, true, 'edit')}</div>`
        + `<div class="an-kv"><span>Max non-P0 interrupts / hour</span><b>${Number(m.interruptBudgetPerHour ?? 4)} / hr</b></div>`
        + `<div class="an-kv"><span>Quiet hours (sheds P1–P4 to Morning Brief)</span><b>${qh.enabled ? `${esc(qh.start)} – ${esc(qh.end)} UTC` : 'Off'}</b></div>`
        + `<div class="an-kv"><span>P0 Critical alarm cut-through</span><b>${qh.allowP0 !== false ? 'Always cuts through' : 'Respects quiet hours'}</b></div></section>`
        + `<section class="pg-sec"><div class="mk-row"><h3>24/7 Schedule &amp; Event Triggers</h3><div>${h.btn('Morning Brief Preset', `data-xan="morningBrief" data-id="${esc(m.id)}"`, true, 'clock')}${h.btn('Add trigger', `data-xan="addTrigger" data-id="${esc(m.id)}"`, false, 'plus')}</div></div>`
        + `<ul class="an-tools">${triggers.map((t) => {
          const spec = t.kind === 'heartbeat' ? `Every ${t.intervalMinutes || 30} min`
            : t.cronExpr ? `Cron: ${t.cronExpr} (${t.timezone})`
              : t.rrule ? `RRULE: ${t.rrule} (${t.timezone})` : `Event: ${t.kind}`;
          return `<li><span><b>${esc(t.label || t.kind)}</b><small>${esc(spec)}${t.nextRunAt ? ` · Next: ${esc(fmtTime(t.nextRunAt))}` : ''}</small></span>`
            + `<button class="pg-link" data-xan="delTrigger" data-id="${esc(m.id)}" data-arg="${esc(t.id)}">Remove</button>`
            + `<button class="xd-sw" role="switch" aria-checked="${Boolean(t.enabled)}" data-xan="toggleTrigger" data-id="${esc(m.id)}" data-arg="${esc(t.id)}|${t.enabled ? '0' : '1'}" aria-label="${esc(t.label || t.kind)}"><i></i></button></li>`;
        }).join('') || '<li class="pg-dim">No triggers configured. Add a Morning Brief, heartbeat, cron, or task_event trigger to run 24/7.</li>'}</ul></section>`
        + `<section class="pg-sec"><div class="mk-row"><h3>Proactive &amp; Bidirectional Channels (6 live)</h3><div style="display:flex;gap:4px;flex-wrap:wrap">`
        + h.btn('Comms', `data-xan="addChannel" data-id="${esc(m.id)}" data-arg="comms"`, true, 'plus')
        + h.btn('Telegram', `data-xan="addChannel" data-id="${esc(m.id)}" data-arg="telegram"`, true, 'plus')
        + h.btn('Discord', `data-xan="addChannel" data-id="${esc(m.id)}" data-arg="discord"`, true, 'plus')
        + h.btn('Slack', `data-xan="addChannel" data-id="${esc(m.id)}" data-arg="slack"`, true, 'plus')
        + h.btn('Email', `data-xan="addChannel" data-id="${esc(m.id)}" data-arg="email"`, true, 'plus')
        + h.btn('Webhook', `data-xan="addChannel" data-id="${esc(m.id)}" data-arg="webhook"`, true, 'plus')
        + `</div></div>`
        + `<ul class="an-tools">${channels.map((c) => `<li><span><b>${esc(c.label || c.kind)}</b><small>${esc(c.kind)}${c.externalChatId ? ` · ${esc(c.externalChatId)}` : ''}${c.config?.email ? ` · ${esc(c.config.email)}` : ''}${c.config?.url ? ` · ${esc(c.config.url.slice(0, 48))}` : ''}${c.config?.webhookUrl ? ` · ${esc(c.config.webhookUrl)}` : ''}</small></span><button class="pg-link" data-xan="delChannel" data-id="${esc(m.id)}" data-arg="${esc(c.id)}">Disconnect</button></li>`).join('') || '<li class="pg-dim">No channels connected yet. Connect Comms, Telegram, Discord, Slack, Email, or Webhook for verified bidirectional messaging &amp; 1-tap approvals.</li>'}</ul></section>`
        + `<section class="pg-sec"><div class="mk-row"><h3>Supervised Swarms</h3>${h.btn('Open Swarms', 'data-xan="swarms"', true)}</div><p class="pg-dim">${S.swarms.length} swarm${S.swarms.length === 1 ? '' : 's'} configured across your Minds.</p></section>`;
    } else if (tab === 'Approvals') {
      const filteredEvents = S.replayWakeFilter
        ? events.filter((ev) => String(ev.wakeId || '') === S.replayWakeFilter)
        : events;
      body = (approvals.length
        ? `<section class="pg-sec"><h3>Human-in-the-loop approval queue (${approvals.length})</h3><ul class="mk-sls">${approvals.map(approvalCard).join('')}</ul></section>`
        : h.box('check', 'No approvals waiting', 'When this Mind pauses before an external or T3-tainted action, exact-checkpoint approval requests appear here and in Overview → Needs you.', '', 'sm'))
        + `<section class="pg-sec"><div class="mk-row"><h3>Durable Event-Sourced Step Replay (${filteredEvents.length} events)</h3><div style="display:flex;gap:6px">${S.replayWakeFilter ? h.btn('Show All Wakes', `data-xan="clearReplayFilter" data-id="${esc(m.id)}"`, true) : ''}${h.btn('Refresh', `data-xan="refreshDetail" data-id="${esc(m.id)}"`, true, 'refresh')}</div></div>`
        + `<p class="pg-dim">Every LLM response, tool call, verifier decision, taint escalation, and approval checkpoint is persisted so crashes and approvals resume with zero duplicate calls.</p>`
        + `<ul class="an-ev-list">${filteredEvents.slice(-50).reverse().map((ev) => {
          const t = Number(ev.taintLevel || 0);
          const preview = ev.payload?.summary || ev.payload?.toolName || ev.payload?.reason || ev.payload?.prompt || ev.payload?.model || '';
          return `<li class="an-ev"><div><b>#${ev.seq} · ${esc(ev.eventType)}</b> <span class="an-taint${t >= 3 ? ' t3' : ''}">${esc(TAINT_TAG[t] || 'T0')}</span>${ev.operationId ? ` <code>${esc(String(ev.operationId).slice(0, 18))}</code>` : ''}${preview ? `<div class="pg-dim">${esc(String(preview).slice(0, 160))}</div>` : ''}</div><small class="pg-dim">${esc(fmtTime(ev.createdAt))}${ev.tokensIn || ev.tokensOut ? ` · ${ev.tokensIn + ev.tokensOut} tok` : ''}</small></li>`;
        }).join('') || '<li class="pg-dim">No session events recorded yet. Wake this Mind to inspect its live step-by-step replay journal.</li>'}</ul></section>`;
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

  // ── Swarms Page (Erlang/OTP Supervision + Circuit Breakers) ─────────────────
  function swarmsPage() {
    const h = H();
    ensureLoaded();
    const byId = new Map(S.minds.map((m) => [m.id, m.name]));
    const modeLabel = { handoff: 'Sequential Handoff Chain', broadcast: 'Parallel Broadcast', orchestrate: 'Delegates → Lead Synthesis' };
    const stratLabel = { one_for_one: 'OTP one_for_one', rest_for_one: 'OTP rest_for_one', one_for_all: 'OTP one_for_all' };
    const listHtml = S.swarms.length
      ? `<ul class="mk-sls">${S.swarms.map((s) => {
        const isOpen = s.circuitState === 'open';
        return `<li class="mk-sl"><div class="mk-row"><b><i class="an-hand-sq${isOpen ? ' warn' : ' on'}"></i>${esc(s.name)}</b>`
          + `<div>${h.chip(modeLabel[s.mode] || s.mode)} ${h.chip(stratLabel[s.supervisionStrategy] || 'OTP rest_for_one')} ${h.chip(isOpen ? 'Circuit OPEN' : 'Circuit closed')}</div></div>`
          + `<p class="pg-dim">${s.memberAnimaIds.map((id) => esc(byId.get(id) || id.slice(0, 8))).join(' → ')} · MaxR ${Number(s.maxRestarts ?? 3)} / ${Number(s.restartWindowSec ?? 300)}s · ${s.requireIndependentAcceptance !== false ? 'Independent acceptance enforced (INV-7)' : 'Standard acceptance'}${s.instructions ? ' · ' + esc(s.instructions) : ''}</p>`
          + `<div class="fd-acts">${isOpen ? h.btn('Reset Circuit Breaker', `data-xan="resetCircuit" data-id="${esc(s.id)}"`, false, 'refresh') : h.btn('Run Swarm', `data-xan="runSwarm" data-id="${esc(s.id)}"`, false, 'play')}${h.btn('View DAG', `data-xan="viewSwarmDag" data-id="${esc(s.id)}"`, true)}${h.btn('Delete', `data-xan="delSwarm" data-id="${esc(s.id)}"`, true)}</div></li>`;
      }).join('')}</ul>`
      : h.box('bot', 'No Swarms yet', 'Group two or more Minds under Erlang/OTP supervision with sliding MaxR/MaxT circuit breakers and independent acceptance.', S.minds.length >= 2 ? h.btn('Create Swarm', 'data-xan="newSwarm"', false, 'plus') : h.btn('Create Minds first', 'data-xan="newMind"', true, 'plus'));

    return h.page(
      h.head({
        eyebrow: '<a data-xan="back">Anima</a>',
        title: 'Supervised Swarms',
        sub: 'Erlang/OTP supervision trees (one_for_one / rest_for_one / one_for_all), sliding MaxR/MaxT circuit breakers, and independent artifact acceptance.',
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
    openPlan() { X().go('global', { global: 'settings', item: 'Plan & billing' }); },
    openMind(el) { S.replayWakeFilter = ''; goAnima(el.dataset.id); },
    tab(el) {
      const id = el.dataset.id;
      const t = el.dataset.arg;
      goAnima(t === 'Overview' ? id : `${id}/${t}`);
    },
    inspectReplay(el) {
      S.replayWakeFilter = el.dataset.arg || '';
      goAnima(`${el.dataset.id}/Approvals`);
    },
    clearReplayFilter(el) {
      S.replayWakeFilter = '';
      paint();
    },
    async refreshDetail(el) { await loadDetail(el.dataset.id, { force: true }); toast('Refreshed'); },

    async newMind() {
      const v = await D().form({
        title: 'Create a 24/7 XENO Anima Mind',
        sub: 'Runs across all 6 Hands (Personal ACP €0 credits, XENO API + 37 MCP, Cloud VM & Browser, Local Desktop Apps).',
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

    async importBundle() {
      const v = await D().form({
        title: 'Import Mind (.xanima, SOUL.md, OpenClaw, Hermes, CLAUDE.md)',
        sub: 'Every external skill & memory runs through Layer-I static AST vetting and secret scanning before saving. Malicious payloads are rejected fail-closed.',
        submit: 'Vet & Import Mind',
        fields: [
          { id: 'format', label: 'Source Format', type: 'seg', value: 'auto', options: [['auto', 'Auto-detect'], ['xanima', '.xanima'], ['soul_md', 'SOUL.md'], ['openclaw', 'OpenClaw'], ['hermes', 'Hermes'], ['claude_code', 'CLAUDE.md']] },
          { id: 'name', label: 'Override Mind Name (optional)', placeholder: 'Leave blank to use imported name' },
          { id: 'content', label: 'Paste bundle JSON or Markdown', type: 'textarea', rows: 8, required: true, placeholder: '# My Agent\n## Purpose\n...\n## Rules\n...' },
        ],
      });
      if (!v) return;
      const ws = window.XENO_SCOPE?.uuid?.() || undefined;
      const r = await api('POST', '/api/v2/anima/minds/import', {
        format: v.format || 'auto',
        name: (v.name || '').trim() || undefined,
        content: v.content,
        ...(ws ? { workspaceId: ws } : {}),
      });
      if (!r || !r.ok) return toast(r?.d?.error || 'Import failed');
      const qr = r.d?.quarantineReport || {};
      await loadAll();
      if (r.d?.mind?.id) goAnima(`${r.d.mind.id}/Soul`);
      toast(`Imported ${r.d?.mind?.name || 'Mind'} (${qr.memoriesImported || 0} mem · ${(qr.skillsQuarantined || []).length} quarantined · ${(qr.skillsRejected || []).length} rejected)`);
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
          { id: 'readOnlyMode', label: 'Execution Guard', type: 'seg', value: 'standard', options: [['standard', 'Standard autonomy'], ['readonly', 'Read-Only Research (INV-4)']] },
        ],
      });
      if (!v) return;
      const r = await api('POST', `/api/v2/anima/minds/${encodeURIComponent(id)}/wake`, {
        prompt: v.prompt.trim(),
        readOnlyMode: v.readOnlyMode === 'readonly',
      });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not enqueue wake');
      await loadDetail(id, { force: true });
      toast('Wake queued — event-sourced journal active');
    },

    async newWorkstream(el) {
      const id = el.dataset.id;
      const v = await D().form({
        title: 'Create Isolated Workstream',
        submit: 'Create Workstream',
        size: 'sm',
        fields: [
          { id: 'title', label: 'Title', required: true, placeholder: 'e.g. Q1 Launch Readiness' },
          { id: 'kind', label: 'Kind', type: 'seg', value: 'project', options: [['project', 'Project'], ['division', 'Division'], ['briefings', 'Briefings'], ['custom', 'Custom']] },
        ],
      });
      if (!v) return;
      const r = await api('POST', `/api/v2/anima/minds/${encodeURIComponent(id)}/workstreams`, { title: v.title.trim(), kind: v.kind });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not create workstream');
      await loadDetail(id, { force: true });
      toast(`Workstream #${r.d?.workstream?.slug || 'created'} ready`);
    },

    async wakeInStream(el) {
      const id = el.dataset.id;
      const [wsId, wsTitle] = (el.dataset.arg || '').split('|');
      const v = await D().form({
        title: `Wake in #${wsTitle || 'Workstream'}`,
        submit: 'Enqueue Wake',
        size: 'sm',
        fields: [{ id: 'prompt', label: 'Workstream prompt', type: 'textarea', rows: 3, required: true }],
      });
      if (!v) return;
      const r = await api('POST', `/api/v2/anima/minds/${encodeURIComponent(id)}/wake`, {
        prompt: v.prompt.trim(),
        payload: { workstreamId: wsId, workstreamTitle: wsTitle },
      });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not enqueue wake');
      await loadDetail(id, { force: true });
      toast('Workstream wake queued');
    },

    async dreamNow(el) {
      const id = el.dataset.id;
      toast('Running 2-phase Sleep-Time Dreaming…');
      const r = await api('POST', `/api/v2/anima/minds/${encodeURIComponent(id)}/dream`, { force: true });
      if (!r || !r.ok) return toast(r?.d?.error || 'Dream consolidation failed');
      await loadDetail(id, { force: true });
      const st = r.d?.dreamRun?.state || 'published';
      toast(`Dream ${st} — Core Memory Blocks & Merkle Soul updated`);
    },

    async editMemoryBlock(el) {
      const id = el.dataset.id;
      const key = el.dataset.arg;
      const d = S.details.get(id);
      const blk = (d?.memoryBlocks || []).find((b) => b.blockKey === key);
      const v = await D().form({
        title: `Edit Memory Block [${key}]`,
        sub: `Max ${blk?.maxChars || 4000} chars. Scanned by Layer-I prompt-injection & secret guards.`,
        submit: 'Save Block',
        fields: [
          { id: 'content', label: blk?.title || key, type: 'textarea', rows: 6, value: blk?.content || '' },
        ],
      });
      if (!v) return;
      const r = await api('PUT', `/api/v2/anima/minds/${encodeURIComponent(id)}/memory-blocks/${encodeURIComponent(key)}`, {
        title: blk?.title || key,
        content: v.content,
      });
      if (!r || !r.ok) return toast(r?.d?.error || 'Memory block rejected');
      await loadDetail(id, { force: true });
      toast(`Block [${key}] saved`);
    },

    async syncCorpus(el) {
      const id = el.dataset.id;
      const r = await api('POST', `/api/v2/anima/minds/${encodeURIComponent(id)}/memory-blocks/sync-corpus`, {});
      if (!r || !r.ok) return toast(r?.d?.error || 'Corpus sync failed');
      await loadDetail(id, { force: true });
      toast(r.d?.synced ? 'Verified Corpus tenets synced to T1 read-only block' : 'No verified Corpus claims found in workspace yet');
    },

    async createCheckpoint(el) {
      const id = el.dataset.id;
      const v = await D().form({
        title: 'Seal Merkle Soul Checkpoint',
        submit: 'Commit Revision',
        size: 'sm',
        fields: [{ id: 'summary', label: 'Checkpoint summary', required: true, value: 'Verified clean Soul checkpoint' }],
      });
      if (!v) return;
      const r = await api('POST', `/api/v2/anima/minds/${encodeURIComponent(id)}/soul/commits`, { summary: v.summary.trim() });
      if (!r || !r.ok) return toast(r?.d?.error || 'Checkpoint commit failed');
      await loadDetail(id, { force: true });
      toast('Merkle Soul checkpoint sealed');
    },

    async rollbackCommit(el) {
      const id = el.dataset.id;
      const [commitId, ver] = (el.dataset.arg || '').split('|');
      if (!await D().confirm({ title: `Rollback Soul to ${ver || 'prior commit'}?`, body: 'Atomically restores kept Soul entries and Core Memory Blocks to this Merkle root in <50ms.', action: 'Rollback Now' })) return;
      const r = await api('POST', `/api/v2/anima/minds/${encodeURIComponent(id)}/soul/rollback/${encodeURIComponent(commitId)}`, {});
      if (!r || !r.ok) return toast(r?.d?.error || 'Rollback failed');
      await loadDetail(id, { force: true });
      toast(`Rolled back to ${ver} in ${r.d?.durationMs ?? '<50'}ms`);
    },

    async editAttention(el) {
      const id = el.dataset.id;
      const m = S.minds.find((x) => x.id === id);
      const qh = m?.quietHours || { enabled: false, start: '22:00', end: '07:30', allowP0: true };
      const v = await D().form({
        title: 'Apollo Attention Budget & Quiet Hours',
        sub: 'Prevents alert fatigue by shedding P2–P4 chatter into the Causal Delta Morning Brief while letting P0 critical alarms cut through.',
        submit: 'Save Policy',
        size: 'sm',
        fields: [
          { id: 'budget', label: 'Max non-P0 interrupts per hour (0–30)', required: true, value: String(m?.interruptBudgetPerHour ?? 4) },
          { id: 'quietEnabled', label: 'Quiet Hours', type: 'seg', value: qh.enabled ? 'on' : 'off', options: [['off', 'Off'], ['on', 'Enabled']] },
          { id: 'start', label: 'Quiet start (UTC HH:MM)', value: qh.start || '22:00' },
          { id: 'end', label: 'Quiet end (UTC HH:MM)', value: qh.end || '07:30' },
        ],
      });
      if (!v) return;
      const r = await api('PATCH', `/api/v2/anima/minds/${encodeURIComponent(id)}/attention`, {
        interruptBudgetPerHour: Number(v.budget),
        quietHours: { enabled: v.quietEnabled === 'on', start: v.start.trim(), end: v.end.trim(), allowP0: true },
      });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not save attention policy');
      await loadDetail(id, { force: true });
      toast('Attention policy saved');
    },

    async previewDeltaBrief(el) {
      const id = el.dataset.id;
      const r = await api('GET', `/api/v2/anima/minds/${encodeURIComponent(id)}/brief/delta?hours=24`);
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not compile delta brief');
      const b = r.d?.brief || {};
      await D().confirm({
        title: `Causal Delta Brief (${b.itemCount || 0} deltas · ${b.excludedDuplicateCount || 0} duplicates suppressed)`,
        body: b.markdown || 'All quiet since your last check.',
        action: 'Close',
      });
    },

    async browserTakeover(el) {
      const id = el.dataset.id;
      const r = await api('POST', `/api/v2/anima/minds/${encodeURIComponent(id)}/browser-takeover`, {});
      if (!r || !r.ok) return toast(r?.d?.error || 'Takeover unavailable');
      await D().confirm({
        title: r.d?.available ? 'Live Cloud Browser Takeover Ready' : 'Browser Hand Standby',
        body: `${r.d?.note || ''}\n\nTarget: ${r.d?.takeoverUrl || '/workspace/browser'}`,
        action: 'OK',
      });
    },

    async morningBrief(el) {
      const id = el.dataset.id;
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const v = await D().form({
        title: 'Enable Proactive Morning Executive Brief',
        sub: 'Delivers a weekday Causal Delta brief across your workspace to Overview and connected channels.',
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
      toast(decision === 'approved' ? 'Approved — Mind wake resumed from exact checkpoint' : 'Action rejected');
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
          fields: [{ id: 'email', label: 'Recipient Email (optional)', placeholder: 'you@company.com' }],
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
      if (!await D().confirm({ title: `Delete ${m ? m.name : 'Mind'}?`, body: 'Its Mind, Soul, workstreams, memory blocks, triggers, channels, approvals, and replay history will be deleted.', action: 'Delete' })) return;
      const r = await api('DELETE', `/api/v2/anima/minds/${encodeURIComponent(id)}`);
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not delete Mind');
      S.details.delete(id);
      await loadAll();
      goAnima(null);
      toast('Mind deleted');
    },

    async newSwarm() {
      if (S.minds.length < 2) return toast('Create at least two Minds before creating a Swarm');
      const v = await D().form({
        title: 'New Erlang/OTP Supervised Swarm',
        submit: 'Create Swarm',
        fields: [
          { id: 'name', label: 'Swarm name', required: true },
          { id: 'mode', label: 'Coordination Mode', type: 'seg', value: 'handoff', options: [['handoff', 'Sequential Handoff'], ['broadcast', 'Parallel Broadcast'], ['orchestrate', 'Lead Orchestrator']] },
          { id: 'supervisionStrategy', label: 'OTP Supervision Strategy', type: 'seg', value: 'rest_for_one', options: [['rest_for_one', 'rest_for_one'], ['one_for_one', 'one_for_one'], ['one_for_all', 'one_for_all']] },
          { id: 'maxRestarts', label: 'Max restarts before Circuit Opens (0–10)', value: '3' },
          { id: 'members', label: 'Minds (first Mind is Stage 1 / Lead)', type: 'checks', value: [], options: S.minds.map((m) => [m.id, `${m.name}${m.role ? ` — ${m.role}` : ''}`]), validate: (x) => ((x || []).length < 2 ? 'Select at least two Minds.' : null) },
          { id: 'instructions', label: 'Shared instructions', type: 'textarea', rows: 3 },
        ],
      });
      if (!v) return;
      const ws = window.XENO_SCOPE?.uuid?.() || undefined;
      const r = await api('POST', '/api/v2/anima/swarms', {
        name: v.name.trim(),
        mode: v.mode,
        supervisionStrategy: v.supervisionStrategy || 'rest_for_one',
        maxRestarts: Number(v.maxRestarts ?? 3),
        requireIndependentAcceptance: true,
        memberAnimaIds: v.members,
        instructions: (v.instructions || '').trim(),
        ...(ws ? { workspaceId: ws } : {}),
      });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not create Swarm');
      await loadAll();
      toast('Supervised Swarm created');
    },

    async runSwarm(el) {
      const id = el.dataset.id;
      const v = await D().form({
        title: 'Run Supervised Swarm',
        submit: 'Enqueue Swarm Run',
        size: 'sm',
        fields: [{ id: 'prompt', label: 'Mission prompt', type: 'textarea', rows: 3, required: true }],
      });
      if (!v) return;
      const r = await api('POST', `/api/v2/anima/swarms/${encodeURIComponent(id)}/run`, { prompt: v.prompt.trim() });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not run Swarm');
      toast(`Swarm started (${(r.d?.queued || []).length} opening wake(s) queued)`);
    },

    async resetCircuit(el) {
      const id = el.dataset.id;
      const r = await api('POST', `/api/v2/anima/swarms/${encodeURIComponent(id)}/reset-circuit`, {});
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not reset circuit');
      await loadAll();
      toast('Swarm circuit breaker reset to CLOSED');
    },

    async viewSwarmDag(el) {
      const id = el.dataset.id;
      const r = await api('GET', `/api/v2/anima/swarms/${encodeURIComponent(id)}/dag`);
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not load DAG');
      const p = r.d?.plan || {};
      const lines = (p.steps || []).map((st) => `${st.id} [${st.animaName || st.animaId}] dependsOn=[${(st.dependsOn || []).join(', ')}]`);
      await D().confirm({
        title: `Orchestrator DAG Plan (${p.mode} · ${p.strategy})`,
        body: lines.join('\n') || 'No steps',
        action: 'Close',
      });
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
    const openCircuits = (S.swarms || []).filter((s) => s.circuitState === 'open').length;
    const acpOn = Boolean(S.catalog?.acpOnline);
    const mindsHtml = S.minds.length
      ? S.minds.map((m) => `<button class="xar-side-row${activeId === m.id ? ' on' : ''}" data-xan="openMind" data-id="${esc(m.id)}">
          <span class="an-hand-sq${m.state === 'awake' || m.state === 'waking' ? ' on' : ''}"></span>
          <span class="xar-side-lbl">${esc(m.name)}</span>
          <span class="xar-side-meta">v${Number(m.soulVersion || 1)}</span>
        </button>`).join('')
      : `<div class="xar-side-empty">No Minds yet. Create or import one to run 24/7.</div>`;
    return `<div class="xar-side" data-xar-anima-side>
      <button class="xar-side-new" data-xan="newMind">+ New Mind</button>
      <div class="xar-side-sec">
        <div class="xar-side-hd">Agent of Agents</div>
        <button class="xar-side-row" data-xar-tab="agent"><span class="xar-side-lbl">Agent · Cloud &amp; PCs</span></button>
        <button class="xar-side-row${isIndex ? ' on' : ''}" data-xan="back"><span class="xar-side-lbl">All Minds</span>${S.minds.length ? `<span class="xar-side-meta">${S.minds.length}</span>` : ''}</button>
        <button class="xar-side-row${isSwarms ? ' on' : ''}" data-xan="swarms"><span class="xar-side-lbl">Swarms</span>${openCircuits ? `<span class="xar-side-meta">${openCircuits} OPEN</span>` : (S.swarms.length ? `<span class="xar-side-meta">${S.swarms.length}</span>` : '')}</button>
        <button class="xar-side-row" data-xan="importBundle"><span class="xar-side-lbl">Import Mind…</span></button>
      </div>
      <div class="xar-side-sec">
        <div class="xar-side-hd">Your Minds</div>
        ${mindsHtml}
      </div>
      <div class="xar-side-foot">
        <div>Personal ACP: <b>${acpOn ? 'Online (€0)' : 'Standby'}</b></div>
        <div>6-Hand Bus: <b>37 MCP + Browser</b></div>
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

  // Direct inline composer submit & Ctrl+Enter shortcut
  document.addEventListener('submit', async (e) => {
    const form = e.target.closest?.('form[data-xan-composer]');
    if (!form) return;
    e.preventDefault();
    const id = form.dataset.xanComposer;
    const ta = form.querySelector('textarea[name="prompt"]');
    const ro = form.querySelector('input[name="readOnly"]');
    const btn = form.querySelector('[data-xan-send]');
    const prompt = String(ta?.value || '').trim();
    if (!prompt || !id) return;
    if (btn) { btn.disabled = true; btn.textContent = 'Queuing…'; }
    const r = await api('POST', `/api/v2/anima/minds/${encodeURIComponent(id)}/wake`, {
      prompt,
      readOnlyMode: Boolean(ro?.checked),
    }).catch(() => null);
    if (!r || !r.ok) {
      if (btn) { btn.disabled = false; btn.textContent = 'Wake & Run'; }
      return toast(r?.d?.error || 'Could not enqueue wake');
    }
    if (ta) ta.value = '';
    if (btn) { btn.disabled = false; btn.textContent = 'Wake & Run'; }
    toast('Wake queued — streaming live updates');
    await loadDetail(id, { force: true });
    loadAll().catch(() => {});
  });

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      const form = e.target?.closest?.('form[data-xan-composer]');
      if (form) { e.preventDefault(); form.requestSubmit(); }
    }
  });

  // Real-time workspace SSE subscription: refresh active Anima Mind & Swarms without manual clicks
  let dirtyAnimaTimer = null;
  window.addEventListener('xeno:workspace-dirty', (ev) => {
    if (document.visibilityState !== 'visible') return;
    const src = String(ev?.detail?.source || '');
    if (src && !/^(anima|acp|sync|sse|task_)/.test(src)) return;
    const onAnima = !!(document.querySelector('#main [data-xan], [data-xar-anima-side]'));
    if (!onAnima) return;
    // Never clobber an actively typed prompt inside the inline composer
    const activeTa = document.activeElement?.closest?.('form[data-xan-composer] textarea');
    if (activeTa && activeTa.value.trim()) return;
    clearTimeout(dirtyAnimaTimer);
    dirtyAnimaTimer = setTimeout(async () => {
      const openForm = document.querySelector('#main form[data-xan-composer]');
      const activeId = openForm?.dataset?.xanComposer || null;
      await loadAll().catch(() => {});
      if (activeId) await loadDetail(activeId, { force: true }).catch(() => {});
    }, 350);
  });

  window.XENO_ANIMA = {
    served: true,
    route,
    sidebar,
    label,
    reload: loadAll,
    loadDetail,
    minds: () => S.minds,
    swarms: () => S.swarms,
    approvals: () => S.approvals,
  };
})();
