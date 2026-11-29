/* platform-anima.js — Live 24/7 XENO Anima UI on the XENO platform (/api/v2/anima/*).
 *
 * Replaces anima.js's prototype data when served. Every Mind, Soul entry, Trigger, Channel,
 * Wake Run, Swarm, and .xanima export is backed by real server endpoints:
 *   GET/POST/PATCH/DELETE /api/v2/anima/minds[/:id]
 *   GET/POST/PATCH/DELETE /api/v2/anima/minds/:id/triggers[/:triggerId]
 *   GET/POST/DELETE       /api/v2/anima/minds/:id/channels[/:channelId]
 *   POST                  /api/v2/anima/minds/:id/wake
 *   GET                   /api/v2/anima/minds/:id/runs
 *   GET/POST/PATCH/DELETE /api/v2/anima/minds/:id/soul/entries[/:entryId]
 *   GET                   /api/v2/anima/minds/:id/export
 *   GET/POST/DELETE       /api/v2/anima/swarms[/:swarmId] + POST /run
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

  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const TABS = [
    ['Overview', 'Overview'],
    ['Mind', 'Mind'],
    ['Soul', 'Soul'],
    ['Channels', 'Channels & 24/7 Schedule'],
  ];
  const TOOLS = [
    ['web', 'Search and read the web'],
    ['files', 'Read and write your Library'],
    ['mail', 'Read and draft mail'],
    ['code', 'Run code in a sandbox'],
    ['spend', 'Spend credits on paid tools'],
  ];
  const AUTONOMY = [
    ['ask', 'Asks before every action'],
    ['within', 'Acts alone inside its rules, asks for anything new'],
    ['act', 'Acts alone, tells you after'],
  ];
  const MODELS = [
    ['auto', 'XENO Cloud — best model per task'],
    ['claude-sonnet-4-6', 'Claude Sonnet 4.6'],
    ['gpt-5.4', 'GPT-5.4'],
    ['gemini-2.5-pro', 'Gemini 2.5 Pro'],
  ];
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
    details: new Map(), // animaId -> { status, triggers, channels, entries, runs, error }
    memQuery: '',
  };

  const wsQ = () => {
    const u = window.XENO_SCOPE?.uuid?.();
    return u ? `?workspace=${encodeURIComponent(u)}` : '';
  };

  const nav = (minds) => {
    const rows = minds.map((m) => [m.name, STATE_LABEL[m.state] || m.state, null, m.id]);
    window.XENO_GLOBAL_NAV.anima = [
      'Anima',
      'Always-on Minds',
      null,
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
    const [mr, sr] = await Promise.all([
      api('GET', '/api/v2/anima/minds' + q).catch(() => null),
      api('GET', '/api/v2/anima/swarms' + q).catch(() => null),
    ]);
    if (S.scope !== q) return;
    S.status = mr && mr.ok ? 'ready' : 'error';
    S.minds = mr && mr.ok ? (mr.d?.minds || []) : [];
    S.swarms = sr && sr.ok ? (sr.d?.swarms || []) : [];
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
    });
    const [mr, tr, cr, er, rr] = await Promise.all([
      api('GET', `/api/v2/anima/minds/${encodeURIComponent(animaId)}`).catch(() => null),
      api('GET', `/api/v2/anima/minds/${encodeURIComponent(animaId)}/triggers`).catch(() => null),
      api('GET', `/api/v2/anima/minds/${encodeURIComponent(animaId)}/channels`).catch(() => null),
      api('GET', `/api/v2/anima/minds/${encodeURIComponent(animaId)}/soul/entries`).catch(() => null),
      api('GET', `/api/v2/anima/minds/${encodeURIComponent(animaId)}/runs?limit=25`).catch(() => null),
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

  // ── Index Page ──────────────────────────────────────────────────────────────
  function indexPage() {
    const h = H();
    ensureLoaded();
    const head = h.head({
      title: 'Anima',
      sub: 'Always-on Minds running 24/7 on XENO Agent. A Mind is given. A Soul is earned.',
      acts: h.btn('New Mind', 'data-xan="newMind"', false, 'plus')
        + h.btn('Swarms', 'data-xan="swarms"', true)
        + h.btn('Open in Agent', 'data-xan="openAgent"', true, 'chat'),
    });

    let body;
    if (S.status === 'loading') {
      body = h.box('refresh', 'Loading your Animas', '', '', 'sm');
    } else if (S.status === 'error') {
      body = h.box('x', 'Your Animas could not be loaded', 'Nothing was changed.', h.btn('Try again', 'data-xan="retry"', true), 'sm');
    } else if (!S.minds.length) {
      body = h.box(
        'bot',
        'No Minds yet',
        'Create an always-on Mind with a purpose, rules, schedule, and channels. It runs on your XENO Cloud Agent and earns its Soul over time.',
        h.btn('Create your first Mind', 'data-xan="newMind"', false, 'plus'),
      );
    } else {
      body = h.table(
        ['Mind', 'Status', 'Schedule & Soul', 'Last wake'],
        S.minds.map((m) => h.tr(
          `data-xan="openMind" data-id="${esc(m.id)}"`,
          [
            `<b class="pg-name">${esc(m.name)}</b><small>${esc(m.role || m.purpose || 'No role written yet')}</small>`,
            h.chip(STATE_LABEL[m.state] || m.state),
            `<small>${Number(m.counts?.triggers || 0)} triggers · ${Number(m.counts?.memories || 0)} memories · ${Number(m.counts?.skillsKept || 0)} skills</small>`,
            `<small>${esc(fmtTime(m.lastWakeAt))}</small>`,
          ],
        )),
      );
    }

    return h.page(
      head
      + `<div class="pg-cols" data-xan-page><div>${body}</div><aside>`
      + `<section class="pg-sec pg-card-s"><h3>24/7 Runtime</h3><p class="pg-dim">Anima Minds wake on cron schedules, heartbeats, channels, or manual triggers on your XENO Cloud Agent and sleep cleanly when idle.</p></section>`
      + `<section class="pg-sec pg-card-s"><h3>Signed Soul</h3><p class="pg-dim">Memories and self-taught skills are SHA-256 signed on every change and can be exported as a portable <code>.xanima</code> bundle.</p></section>`
      + `<section class="pg-sec pg-card-s"><h3>Swarms (${S.swarms.length})</h3><p class="pg-dim">Coordinate multiple Minds in handoff, broadcast, or orchestrator mode.</p>${h.btn('Manage Swarms', 'data-xan="swarms"', true)}</section>`
      + `</aside></div>`
      + h.foot('anima', 'GET /api/v2/anima/minds'),
    );
  }

  // ── Mind Detail Page (4 Tabs) ───────────────────────────────────────────────
  function mindPage(animaId, rawTab) {
    const h = H();
    ensureLoaded();
    const tab = TABS.some((t) => t[0] === rawTab) ? rawTab : 'Overview';
    const d = S.details.get(animaId);
    if (!d) {
      setTimeout(() => loadDetail(animaId), 0);
    }
    const m = S.minds.find((x) => x.id === animaId);
    if (!m) {
      if (S.status === 'loading' || !d || d.status === 'loading') {
        return h.page(h.head({ eyebrow: '<a data-go="anima">Anima</a>', title: 'Loading Mind…' }) + h.box('refresh', 'Loading Mind', '', '', 'sm'));
      }
      return h.page(h.head({ eyebrow: '<a data-go="anima">Anima</a>', title: 'Mind not found' }) + h.box('x', 'This Mind could not be found', '', h.btn('Back to Anima', 'data-xan="back"', true), 'sm'));
    }

    const triggers = d?.triggers || [];
    const channels = d?.channels || [];
    const entries = d?.entries || [];
    const runs = d?.runs || [];
    const memoriesNew = entries.filter((e) => e.entryKind === 'memory' && e.state === 'new');
    const memories = entries.filter((e) => e.entryKind === 'memory' && e.state === 'kept');
    const skillsNew = entries.filter((e) => e.entryKind === 'skill' && e.state === 'new');
    const skillsKept = entries.filter((e) => e.entryKind === 'skill' && e.state === 'kept');
    const pendingProposals = [...memoriesNew, ...skillsNew];
    const paused = m.state === 'paused';
    const todayUtc = new Date().toISOString().slice(0, 10);
    const spentToday = m.dailyCreditsDate === todayUtc ? Number(m.dailyCreditsUsed || 0) : 0;

    const tabsHtml = `<div class="pg-tabs" role="tablist">${TABS.map(([k, label]) => (
      `<button role="tab" aria-selected="${k === tab}" data-xan="tab" data-id="${esc(m.id)}" data-arg="${esc(k)}">${esc(label)}${k === 'Soul' && pendingProposals.length ? `<em>${pendingProposals.length}</em>` : ''}</button>`
    )).join('')}</div>`;

    const memRow = (e) => `<li><span><b>${esc(e.title)}</b>${e.body ? `<small>${esc(e.body)}</small>` : ''}<small>${esc(fmtTime(e.createdAt))}</small></span>`
      + `<button class="pg-link" data-xan="pinMem" data-id="${esc(m.id)}" data-arg="${esc(e.id)}|${e.pinned ? '0' : '1'}">${e.pinned ? 'Unpin' : 'Pin'}</button>`
      + `<button class="pg-link" data-xan="delEntry" data-id="${esc(m.id)}" data-arg="${esc(e.id)}">Forget</button></li>`;

    let body = '';
    if (tab === 'Overview') {
      const autoLabel = (AUTONOMY.find((a) => a[0] === m.autonomyMode) || ['', m.autonomyMode])[1];
      const runsHtml = runs.length
        ? `<ul class="an-mems">${runs.map((r) => {
          const meta = [
            fmtTime(r.createdAt),
            r.sessionId ? `Session ${r.sessionId.slice(0, 12)}` : null,
            r.creditsUsed ? `${Number(r.creditsUsed).toFixed(2)} cr` : null,
            r.soulProposalsCount ? `${r.soulProposalsCount} Soul proposal${r.soulProposalsCount === 1 ? '' : 's'}` : null,
            Array.isArray(r.channelDeliveries) && r.channelDeliveries.length ? `${r.channelDeliveries.filter((x) => x.status === 'delivered').length}/${r.channelDeliveries.length} channels` : null,
          ].filter(Boolean).join(' · ');
          return `<li><span><b>${h.chip(r.state)} ${esc(r.sourceKind)}</b><small>${esc(r.prompt.slice(0, 140))}</small>${r.resultSummary ? `<small>${esc(r.resultSummary.slice(0, 180))}</small>` : ''}${r.errorMessage ? `<small style="color:var(--danger,#e55)">${esc(r.errorMessage.slice(0, 180))}</small>` : ''}<small>${esc(meta)}</small></span></li>`;
        }).join('')}</ul>`
        : '<p class="pg-dim">No wakes recorded yet. Click Wake now or add a schedule.</p>';

      body = `<div class="mk-cols"><div>`
        + `<section class="pg-sec"><h3>Status</h3><p class="an-now">${h.chip(STATE_LABEL[m.state] || m.state)} ${m.lastSessionId ? `${h.chip(`Session ${m.lastSessionId.slice(0, 10)}`)} ` : ''}${esc(paused ? 'Paused — scheduled triggers wait until resumed' : m.state === 'awake' || m.state === 'waking' ? 'Running a wake turn on XENO Cloud Agent' : 'Asleep — waiting for its next trigger or wake')}</p>`
        + `<p class="pg-dim">Last wake: ${esc(fmtTime(m.lastWakeAt))} · Last heartbeat: ${esc(fmtTime(m.lastHeartbeatAt))} · Spend today: ${esc(spentToday.toFixed(2))} / ${esc(m.dailyCreditCap)} credits</p></section>`
        + (pendingProposals.length ? `<section class="cm-banner"><span><b>${esc(m.name)} proposed ${pendingProposals.length} new Soul ${pendingProposals.length === 1 ? 'entry' : 'entries'}.</b> Review and Keep or Discard on the Soul tab.</span>${h.btn('Review Soul', `data-xan="tab" data-id="${esc(m.id)}" data-arg="Soul"`, true)}</section>` : '')
        + `<section class="pg-sec"><h3>Purpose</h3><p class="mk-p">${esc(m.purpose || 'No purpose configured yet.')}</p><p class="pg-dim">${esc(autoLabel)} · Model: ${esc(m.modelPref)} · Daily budget: ${esc(spentToday.toFixed(2))} / ${esc(m.dailyCreditCap)} credits</p></section>`
        + `<section class="pg-sec"><div class="mk-row"><h3>Run history</h3>${h.btn('Refresh', `data-xan="refreshDetail" data-id="${esc(m.id)}"`, true, 'refresh')}</div>${runsHtml}</section>`
        + `</div><aside class="mk-side">`
        + `<section class="pg-sec pg-card-s"><h3>Signed Soul</h3>`
        + `<p><b>${memories.length}</b> <small>memories</small> · <b>${skillsKept.length}</b> <small>kept skills</small></p>`
        + (m.lastSessionId ? `<p class="pg-dim">Continuity: <code>${esc(m.lastSessionId.slice(0, 16))}</code></p>` : '')
        + `<p class="pg-dim">SHA-256: <code>${esc((m.soulFingerprint || 'unsigned').slice(0, 16))}</code></p>`
        + `<p class="pg-dim">Signed ${esc(fmtTime(m.soulSignedAt))}</p></section>`
        + `<section class="pg-sec"><div class="fd-acts">`
        + h.btn('Wake now', `data-xan="wake" data-id="${esc(m.id)}"`, false, 'play')
        + h.btn(paused ? 'Resume' : 'Pause', `data-xan="togglePause" data-id="${esc(m.id)}"`, true, paused ? 'play' : 'minus')
        + h.btn('Open in Agent', 'data-xan="openAgent"', true, 'chat')
        + h.btn('Export .xanima', `data-xan="export" data-id="${esc(m.id)}"`, true, 'download')
        + h.btn('Delete', `data-xan="delMind" data-id="${esc(m.id)}"`, true)
        + `</div></section></aside></div>`;
    } else if (tab === 'Mind') {
      body = `<section class="pg-sec"><div class="mk-row"><h3>Purpose & Role</h3>${h.btn('Edit', `data-xan="editPurpose" data-id="${esc(m.id)}"`, true, 'edit')}</div>`
        + `<p class="mk-p">${esc(m.purpose || 'No purpose written yet.')}</p></section>`
        + `<section class="pg-sec"><div class="mk-row"><h3>Rules</h3>${h.btn('Edit rules', `data-xan="editRules" data-id="${esc(m.id)}"`, true, 'edit')}</div>`
        + `<pre class="pg-dim" style="white-space:pre-wrap;font:inherit">${esc(m.rulesText || 'No rules yet.')}</pre></section>`
        + `<section class="pg-sec"><h3>Allowed tools</h3><ul class="an-tools">${TOOLS.map(([k, l]) => `<li><span>${esc(l)}</span><button class="xd-sw" role="switch" aria-checked="${Boolean(m.allowedTools?.[k])}" data-xan="toggleTool" data-id="${esc(m.id)}" data-arg="${esc(k)}" aria-label="${esc(l)}"><i></i></button></li>`).join('')}</ul></section>`
        + `<section class="pg-sec"><h3>Autonomy mode</h3><div class="an-seg">${AUTONOMY.map(([k, l]) => `<button class="pg-card pg-card--div" aria-pressed="${m.autonomyMode === k}" data-xan="setAutonomy" data-id="${esc(m.id)}" data-arg="${esc(k)}"><b>${esc(l)}</b></button>`).join('')}</div></section>`
        + `<section class="pg-sec"><h3>Model</h3><div class="an-seg">${MODELS.map(([k, l]) => `<button class="pg-card pg-card--div" aria-pressed="${m.modelPref === k}" data-xan="setModel" data-id="${esc(m.id)}" data-arg="${esc(k)}"><b>${esc(l)}</b></button>`).join('')}</div></section>`
        + `<section class="pg-sec"><div class="mk-row"><h3>Import mind.xeno</h3>${h.btn('Import', `data-xan="importMind" data-id="${esc(m.id)}"`, true, 'upload')}</div><p class="pg-dim">Validated and injection-scanned with @xenosystem/anima-mind before saving.</p></section>`;
    } else if (tab === 'Soul') {
      const qLower = S.memQuery.trim().toLowerCase();
      const filteredMems = memories.filter((e) => !qLower || e.title.toLowerCase().includes(qLower) || (e.body || '').toLowerCase().includes(qLower));
      body = (pendingProposals.length ? `<section class="pg-sec"><h3>Auto-earned Soul proposals — waiting for review (${pendingProposals.length})</h3><ul class="mk-sls">${pendingProposals.map((p) => `<li class="mk-sl"><div class="mk-row"><b>${esc(p.title)}</b>${h.chip(p.entryKind === 'skill' ? 'Skill' : 'Memory')}</div><p class="pg-dim">${esc(p.body || 'Proposed during a wake run')}</p><div class="fd-acts">${h.btn('Keep', `data-xan="keepSkill" data-id="${esc(m.id)}" data-arg="${esc(p.id)}"`, false, 'check')}${h.btn('Discard', `data-xan="discardSkill" data-id="${esc(m.id)}" data-arg="${esc(p.id)}"`, true)}</div></li>`).join('')}</ul></section>` : '')
        + `<section class="pg-sec"><div class="mk-row"><h3>Learned skills</h3>${h.btn('Add skill', `data-xan="addSkill" data-id="${esc(m.id)}"`, true, 'plus')}</div>`
        + `<ul class="an-tools">${skillsKept.map((s) => `<li><span><b>${esc(s.title)}</b><small>${esc(s.body || fmtTime(s.createdAt))}</small></span><button class="pg-link" data-xan="delEntry" data-id="${esc(m.id)}" data-arg="${esc(s.id)}">Remove</button><button class="xd-sw" role="switch" aria-checked="${Boolean(s.enabled)}" data-xan="toggleSkill" data-id="${esc(m.id)}" data-arg="${esc(s.id)}|${s.enabled ? '0' : '1'}" aria-label="${esc(s.title)}"><i></i></button></li>`).join('') || '<li class="pg-dim">No kept skills yet.</li>'}</ul></section>`
        + `<section class="pg-sec"><div class="mk-row"><h3>Memories</h3><div><input class="an-q" type="search" placeholder="Search memory" value="${esc(S.memQuery)}" data-xan-q aria-label="Search memory">${h.btn('Add memory', `data-xan="addMem" data-id="${esc(m.id)}"`, true, 'plus')}</div></div>`
        + `<ul class="an-mems">${filteredMems.map(memRow).join('') || `<li class="pg-dim">${qLower ? 'Nothing matches.' : 'No memories yet.'}</li>`}</ul>`
        + `<p class="pg-dim wf-note">Soul SHA-256: <code>${esc(m.soulFingerprint || 'unsigned')}</code> · ${h.btn('Export .xanima', `data-xan="export" data-id="${esc(m.id)}"`, true, 'download')}</p></section>`;
    } else if (tab === 'Channels') {
      body = `<section class="pg-sec"><div class="mk-row"><h3>24/7 Schedule & Triggers</h3>${h.btn('Add trigger', `data-xan="addTrigger" data-id="${esc(m.id)}"`, false, 'plus')}</div>`
        + `<ul class="an-tools">${triggers.map((t) => {
          const spec = t.kind === 'heartbeat' ? `Every ${t.intervalMinutes || 30} min`
            : t.cronExpr ? `Cron: ${t.cronExpr} (${t.timezone})`
              : t.rrule ? `RRULE: ${t.rrule} (${t.timezone})` : t.kind;
          return `<li><span><b>${esc(t.label || t.kind)}</b><small>${esc(spec)} · Next: ${esc(fmtTime(t.nextRunAt))}</small></span>`
            + `<button class="pg-link" data-xan="delTrigger" data-id="${esc(m.id)}" data-arg="${esc(t.id)}">Remove</button>`
            + `<button class="xd-sw" role="switch" aria-checked="${Boolean(t.enabled)}" data-xan="toggleTrigger" data-id="${esc(m.id)}" data-arg="${esc(t.id)}|${t.enabled ? '0' : '1'}" aria-label="${esc(t.label || t.kind)}"><i></i></button></li>`;
        }).join('') || '<li class="pg-dim">No triggers configured. Add a heartbeat or cron schedule to run 24/7.</li>'}</ul></section>`
        + `<section class="pg-sec"><div class="mk-row"><h3>Channels</h3><div>${h.btn('Connect Comms', `data-xan="addChannel" data-id="${esc(m.id)}" data-arg="comms"`, true, 'plus')}${h.btn('Connect Telegram', `data-xan="addChannel" data-id="${esc(m.id)}" data-arg="telegram"`, true, 'plus')}${h.btn('Add Webhook', `data-xan="addChannel" data-id="${esc(m.id)}" data-arg="webhook"`, true, 'plus')}</div></div>`
        + `<ul class="an-tools">${channels.map((c) => `<li><span><b>${esc(c.label || c.kind)}</b><small>${esc(c.kind)}${c.externalChatId ? ` · ${esc(c.externalChatId)}` : ''}${c.config?.webhookUrl ? ` · ${esc(c.config.webhookUrl)}` : ''}</small></span><button class="pg-link" data-xan="delChannel" data-id="${esc(m.id)}" data-arg="${esc(c.id)}">Disconnect</button></li>`).join('') || '<li class="pg-dim">No channels connected yet.</li>'}</ul></section>`
        + `<section class="pg-sec"><div class="mk-row"><h3>Swarms</h3>${h.btn('Open Swarms', 'data-xan="swarms"', true)}</div><p class="pg-dim">${S.swarms.length} swarm${S.swarms.length === 1 ? '' : 's'} configured across your Minds.</p></section>`;
    }

    return h.page(
      h.head({
        obj: true,
        eyebrow: '<a data-go="anima">Anima</a> · Mind',
        title: m.name,
        sub: m.role || 'Always-on Mind',
        acts: h.btn('Wake now', `data-xan="wake" data-id="${esc(m.id)}"`, false, 'play')
          + h.btn('Open in Agent', 'data-xan="openAgent"', true, 'chat'),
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
    const modeLabel = { handoff: 'Hand off in turn', broadcast: 'All at once', orchestrate: 'Lead orchestrates' };
    const listHtml = S.swarms.length
      ? `<ul class="mk-sls">${S.swarms.map((s) => `<li class="mk-sl"><div class="mk-row"><b>${esc(s.name)}</b>${h.chip(modeLabel[s.mode] || s.mode)}</div>`
        + `<p class="pg-dim">${s.memberAnimaIds.map((id) => esc(byId.get(id) || id.slice(0, 8))).join(' → ')}${s.instructions ? ' · ' + esc(s.instructions) : ''}</p>`
        + `<div class="fd-acts">${h.btn('Run Swarm', `data-xan="runSwarm" data-id="${esc(s.id)}"`, false, 'play')}${h.btn('Delete', `data-xan="delSwarm" data-id="${esc(s.id)}"`, true)}</div></li>`).join('')}</ul>`
      : h.box('bot', 'No Swarms yet', 'Group two or more Minds to run coordinated jobs together.', S.minds.length >= 2 ? h.btn('Create Swarm', 'data-xan="newSwarm"', false, 'plus') : h.btn('Create Minds first', 'data-xan="newMind"', true, 'plus'));

    return h.page(
      h.head({
        eyebrow: '<a data-go="anima">Anima</a>',
        title: 'Swarms',
        sub: 'Minds that coordinate on one job via handoff, broadcast, or orchestrator mode.',
        acts: h.btn('New Swarm', 'data-xan="newSwarm"', false, 'plus') + h.btn('Back to Minds', 'data-xan="back"', true),
      })
      + listHtml
      + h.foot('anima', 'GET /api/v2/anima/swarms'),
    );
  }

  // ── Actions ─────────────────────────────────────────────────────────────────
  const ACT = {
    retry() { S.status = 'idle'; paint(); },
    back() { X().go('global', { global: 'anima', item: null }); },
    swarms() { X().go('global', { global: 'anima', item: 'Swarms' }); },
    openAgent() { X().go('product', { product: 'agent', item: null }); },
    openMind(el) { X().go('global', { global: 'anima', item: el.dataset.id }); },
    tab(el) {
      const id = el.dataset.id;
      const t = el.dataset.arg;
      X().go('global', { global: 'anima', item: t === 'Overview' ? id : `${id}/${t}` });
    },
    async refreshDetail(el) { await loadDetail(el.dataset.id, { force: true }); toast('Refreshed'); },

    async newMind() {
      const v = await D().form({
        title: 'Create a 24/7 Mind',
        sub: 'A Mind is given. It wakes on XENO Cloud Agent and earns its Soul over time.',
        submit: 'Create Mind',
        fields: [
          { id: 'name', label: 'Name', required: true, placeholder: 'e.g. Ops Sentinel' },
          { id: 'role', label: 'Role', placeholder: 'e.g. Release watcher & triage' },
          { id: 'purpose', label: 'Purpose', type: 'textarea', rows: 3, placeholder: 'What should this Mind monitor and accomplish?' },
          { id: 'autonomyMode', label: 'Autonomy', type: 'seg', value: 'within', options: [['ask', 'Ask'], ['within', 'Within rules'], ['act', 'Act alone']] },
        ],
      });
      if (!v) return;
      const ws = window.XENO_SCOPE?.uuid?.() || undefined;
      const r = await api('POST', '/api/v2/anima/minds', {
        name: v.name.trim(),
        role: (v.role || '').trim(),
        purpose: (v.purpose || '').trim(),
        autonomyMode: v.autonomyMode || 'within',
        ...(ws ? { workspaceId: ws } : {}),
      });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not create Mind');
      await loadAll();
      X().go('global', { global: 'anima', item: r.d.mind.id });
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
          { id: 'prompt', label: 'Task / check-in prompt', type: 'textarea', rows: 3, required: true, value: 'Check current status, pending tasks, and report anything needing attention.' },
        ],
      });
      if (!v) return;
      const r = await api('POST', `/api/v2/anima/minds/${encodeURIComponent(id)}/wake`, { prompt: v.prompt.trim() });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not enqueue wake');
      await loadDetail(id, { force: true });
      toast('Wake queued — 24/7 worker will run it shortly');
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
        title: 'Add 24/7 Trigger',
        submit: 'Save trigger',
        fields: [
          { id: 'label', label: 'Label', required: true, placeholder: 'e.g. Hourly heartbeat' },
          { id: 'kind', label: 'Kind', type: 'seg', value: 'heartbeat', options: [['heartbeat', 'Heartbeat'], ['cron', 'Cron']] },
          { id: 'intervalMinutes', label: 'Interval minutes (Heartbeat)', value: '30', placeholder: '30' },
          { id: 'cronExpr', label: 'Cron expression (5 fields, Cron only)', placeholder: '0 8 * * 1-5' },
          { id: 'timezone', label: 'Timezone', value: 'UTC' },
          { id: 'promptTemplate', label: 'Wake prompt', type: 'textarea', rows: 3, placeholder: 'What should it check or do on this trigger?' },
        ],
      });
      if (!v) return;
      const body = {
        label: v.label.trim(),
        kind: v.kind,
        timezone: (v.timezone || 'UTC').trim(),
        promptTemplate: (v.promptTemplate || '').trim(),
        ...(v.kind === 'heartbeat' ? { intervalMinutes: Number(v.intervalMinutes || 30) } : { cronExpr: (v.cronExpr || '').trim() }),
      };
      const r = await api('POST', `/api/v2/anima/minds/${encodeURIComponent(id)}/triggers`, body);
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not add trigger');
      await loadDetail(id, { force: true });
      toast('Trigger scheduled');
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
      const r = await api('POST', `/api/v2/anima/minds/${encodeURIComponent(id)}/channels`, { kind });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not connect channel');
      await loadDetail(id, { force: true });
      if (r.d?.pairingToken) {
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
      if (!await D().confirm({ title: `Delete ${m ? m.name : 'Mind'}?`, body: 'Its Mind, Soul, triggers, channels, and wake history will be deleted.', action: 'Delete' })) return;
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
        title: 'New Swarm',
        submit: 'Create Swarm',
        fields: [
          { id: 'name', label: 'Swarm name', required: true },
          { id: 'mode', label: 'Mode', type: 'seg', value: 'handoff', options: [['handoff', 'Handoff'], ['broadcast', 'Broadcast'], ['orchestrate', 'Orchestrate']] },
          { id: 'members', label: 'Minds', type: 'checks', value: [], options: S.minds.map((m) => [m.id, `${m.name}${m.role ? ` — ${m.role}` : ''}`]), validate: (x) => ((x || []).length < 2 ? 'Select at least two Minds.' : null) },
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
        fields: [{ id: 'prompt', label: 'Task prompt', type: 'textarea', rows: 3, required: true }],
      });
      if (!v) return;
      const r = await api('POST', `/api/v2/anima/swarms/${encodeURIComponent(id)}/run`, { prompt: v.prompt.trim() });
      if (!r || !r.ok) return toast(r?.d?.error || 'Could not run Swarm');
      toast(`Enqueued ${(r.d?.queued || []).length} wake(s)`);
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
    if (!b || !b.closest('#main')) return;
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

  function route(item) {
    if (!item) return indexPage();
    if (item === 'Swarms') return swarmsPage();
    const parts = String(item).split('/');
    if (UUID_RE.test(parts[0])) return mindPage(parts[0], parts[1] || 'Overview');
    return indexPage();
  }

  window.XENO_ANIMA = { served: true, route, minds: () => S.minds };
})();
