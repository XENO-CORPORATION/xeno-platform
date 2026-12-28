/* platform-compute.js — XENO Compute (compute.xenosystem.ai & /workspace/dev/spaces/compute).
 *
 * Native XENO Workspace interface for Cloud CPU/GPU machines, private BYO GPU nodes (0 cr/hr),
 * qualified community GPU rental marketplace (Linux KVM + IOMMU + VFIO), Host Earnings (85/15
 * atomic credit settlement), Usage split, and Workspace Caps/Budgets.
 *
 * Reads /api/compute/* and /api/compute/pool/* through P.api (cookie + workspace scoped).
 *
 *   views:
 *     '' / 'machines'          Machines (with KPI strip, filter, inline idle-stop, Start/Escalate/Stop/Delete)
 *     'machines/<mch_...>'     Single machine detail (Agent task runner, timeline, metadata inspector)
 *     'pool'                   My GPU Pool (BYO nodes, KVM+VFIO & nvidia-smi guard, + Add GPU Node slide-over)
 *     'rent'                   Rent GPUs (verified community GPU marketplace with filters & Rent & Launch)
 *     'earnings'               Host Earnings (List/Drain/Pause/Rate controls & credit settlement ledger)
 *     'usage'                  Usage (7-day AI vs Compute split, monthly spend by machine & agent)
 *     'budgets'                Budgets (workspace/division/agent compute caps)
 *
 * Registers window.XENO_ZONE_LIVE['dev.compute'] and window.XENO_COMPUTE.
 */
(() => {
  const P = window.XENO_PLATFORM;
  if (!P || !P.served) return;
  const X = () => window.XW, api = P.api;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = (k) => (X()?.ic ? X().ic(k) : '');
  const SCREEN_IC = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/></svg>';
  const toast = (m) => X()?.toast?.(m);
  const said = (r, fallback) => (r && r.d && typeof r.d.error === 'string' && r.d.error) || fallback;

  const VIEWS = [
    ['machines', 'Machines', 'server'],
    ['blueprints', 'Blueprints', 'layers'],
    ['pool', 'My GPU Pool', 'hub'],
    ['rent', 'Rent GPUs', 'market'],
    ['earnings', 'Host Earnings', 'bolt'],
    ['usage', 'Usage', 'chart'],
    ['secrets', 'Secrets', 'lock'],
    ['budgets', 'Budgets', 'gear'],
  ];

  const STATE_LABEL = {
    creating: 'Creating', running: 'Running', stopped: 'Stopped', deleted: 'Deleted', failed: 'Failed',
    online: 'Online', offline: 'Offline', enrolled: 'Enrolled', reconnecting: 'Reconnecting', revoked: 'Revoked',
    listed: 'Listed', draining: 'Draining', paused: 'Paused', private: 'Private',
    building: 'Building', ready: 'Ready', cancelled: 'Cancelled', launching: 'Launching', verifying: 'Verifying', capturing: 'Capturing',
  };
  const STATE_TONE = {
    running: 'ok', online: 'ok', listed: 'ok', ready: 'ok',
    creating: 'warn', reconnecting: 'warn', draining: 'warn', building: 'warn', launching: 'warn',
    verifying: 'info', capturing: 'info',
    failed: 'bad', revoked: 'bad',
    stopped: '', enrolled: '', private: '', paused: '', offline: '', deleted: '', cancelled: '',
  };
  const EVENT = {
    created: 'Created', started: 'Started', stopped: 'Stopped', deleted: 'Deleted', failed: 'Failed',
    billed: 'Billed', unfunded: 'Not funded', funded: 'Funded again', capped: 'Budget reached',
    idle_stop_set: 'Idle stop changed', agent_task: 'Agent task', wave_launched: 'Cloud AWS wave launched',
    escalated: 'Escalated', pool_rented: 'Pool GPU rented', pool_settled: 'Pool earning settled',
  };
  const IDLE_CHOICES = [[15, '15m'], [30, '30m'], [60, '1h'], [120, '2h'], [240, '4h'], [1440, '24h'], ['never', 'Never']];
  const WIZARD_OS = [
    ['windows', 'Windows RTX', 'PowerShell · Private 0 cr/hr'],
    ['linux', 'Linux Desktop', 'Shell · Private or Pool'],
    ['vps', 'GPU VPS', 'Ubuntu/Debian · Pool ready'],
    ['proxmox', 'Proxmox / KVM', 'Passthrough VM · Pool ready'],
  ];

  const S = {
    status: 'idle',
    ws: undefined,
    machines: [],
    sizes: [],
    nodes: [],
    usage: null,
    split: null,
    caps: [],
    poolListings: [],
    myListings: [],
    hostSummary: null,
    earnings: [],
    earningsSummary: null,
    blueprints: [],
    blueprintTemplates: [],
    snapshots: [],
    secrets: [],
    gitAuthor: null,
    bpSelectedId: null,
    bpName: '',
    bpYaml: '',
    secRotateName: '',
    secRotateDesc: '',
    snapLog: null,
    snapLogTimer: null,
    machine: null,
    machineId: null,
    bootLog: null,
    bootLogTimer: null,
    displayCleanup: null,
    agentResult: null,
    error: null,
    refreshing: false,
    busyId: null,
    // Filters (preserved across repaints)
    qMachine: '',
    fGpu: '',
    fMinVram: '',
    fMaxRate: '',
    fRegion: '',
    // Active modal / drawer
    modal: null,
    // Add GPU Node wizard live state
    wizard: {
      os: 'windows',
      label: 'Workstation RTX GPU',
      wsId: '',
      initialIds: [],
      detected: null,
      copied: null,
    },
    wizardTimer: null,
  };

  const wsId = () => (window.XENO_SCOPE && window.XENO_SCOPE.served ? window.XENO_SCOPE.uuid() : null);
  const wsList = () => (window.XENO_SCOPE && window.XENO_SCOPE.served && window.XENO_SCOPE.list ? window.XENO_SCOPE.list() : []);
  const wsCurrent = () => (window.XENO_SCOPE && window.XENO_SCOPE.served && window.XENO_SCOPE.current ? window.XENO_SCOPE.current() : null);
  const q = (extra = {}, overrideWs) => {
    const p = new URLSearchParams();
    const w = overrideWs !== undefined ? overrideWs : S.ws;
    if (w) p.set('workspace', w);
    for (const [k, v] of Object.entries(extra)) if (v !== '' && v != null) p.set(k, String(v));
    const s = p.toString();
    return s ? '?' + s : '';
  };
  const withWs = (b, overrideWs) => {
    const w = overrideWs !== undefined ? overrideWs : S.ws;
    return { ...(b || {}), ...(w ? { workspace: w } : {}) };
  };
  const here = () => { const s = X()?.S; return s && s.view === 'zone' && s.zone === 'compute'; };
  const itemNow = () => String((X()?.S || {}).item || 'machines');
  const viewNow = () => {
    const raw = itemNow(), [v, mid] = raw.split('/');
    return { view: VIEWS.some((x) => x[0] === v) ? v : 'machines', mid: v === 'machines' ? mid || null : null };
  };
  const goItem = (item) => X()?.go?.('zone', { zone: 'compute', item: item === 'machines' ? '' : item });

  const paint = () => {
    try {
      X()?.renderRail?.();
      X()?.refreshPanel?.();
      if (here()) X().render();
    } catch {}
    paintModal();
  };

  const when = (t) => { try { return t ? new Date(t).toLocaleString() : '—'; } catch { return '—'; } };
  const rel = (iso) => {
    if (!iso) return '—';
    const d = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000));
    if (d < 60) return `${d}s ago`;
    if (d < 3600) return `${Math.floor(d / 60)}m ago`;
    if (d < 86400) return `${Math.floor(d / 3600)}h ago`;
    return `${Math.floor(d / 86400)}d ago`;
  };
  const bytes = (b) => {
    if (b == null || !Number.isFinite(Number(b))) return '—';
    const n = Number(b);
    if (n < 1024) return `${n} B`;
    if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
    if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
    return `${(n / 1024 ** 3).toFixed(2)} GB`;
  };
  const cr = (n) => (n == null || !Number.isFinite(Number(n)) ? '—' : `${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} cr`);
  const crCompact = (n) => {
    if (n == null || !Number.isFinite(Number(n))) return '—';
    const v = Number(n), abs = Math.abs(v);
    if (abs >= 1e6) return `${(v / 1e6).toFixed(2)}M cr`;
    if (abs >= 1e4) return `${(v / 1e3).toFixed(1)}k cr`;
    if (abs >= 1e3) return `${Math.round(v).toLocaleString('en-US')} cr`;
    return `${v.toFixed(2)} cr`;
  };
  const sizeOf = (id) => S.sizes.find((s) => s.size === id);
  const awsPoolSizes = () => S.sizes.filter((s) => s.driver === 'gpu-pool');
  const sizeLine = (s) => (s ? `${s.driver === 'gpu-pool' ? 'Cloud AWS Spot · ' : ''}${s.vcpus ?? '—'} vCPU · ${s.memoryGb ?? '—'} GB RAM · ${s.diskGb ?? '—'} GB disk${s.gpuModel && s.size !== 'byo' ? ` · ${s.gpuModel}${s.gpuVramGb ? ` (${s.gpuVramGb} GB)` : ''}` : ''} · ${s.billingMode === 'byo_free' ? 'Local BYO · 0.00 cr/hr' : s.priced ? cr(s.creditsPerHour) + '/hr' : 'not priced yet'}` : '');
  const badge = (state, label) => `<span class="cm-badge ${STATE_TONE[state] || ''}"><i class="dot"></i>${esc(label || STATE_LABEL[state] || state)}</span>`;
  const onlineNodes = () => S.nodes.filter((n) => n.state === 'online');
  const cloudSizes = () => S.sizes.filter((s) => s.billingMode === 'metered');
  const readySnapshots = () => S.snapshots.filter((s) => s.state === 'ready' && s.amiId);
  const listingByNode = (nodeId) => S.myListings.find((l) => l.nodeId === nodeId) || null;
  const feePct = () => Math.round(((S.hostSummary?.platformFeeBps ?? 1500) / 100) * 10) / 10;
  const hostPct = () => Math.round((100 - feePct()) * 10) / 10;

  async function loadBadge() {
    const m = await api('GET', '/api/compute/machines' + q()).catch(() => null);
    if (m && m.ok && S.status === 'idle') {
      S.machines = m.d.machines || [];
      try { X()?.renderRail?.(); } catch {}
    }
  }

  async function load(silent = false) {
    const nextWs = wsId();
    S.ws = nextWs;
    if (silent) S.refreshing = true;
    else { S.status = 'loading'; S.error = null; }
    window.XENO_PAGES?.fresh?.('compute', { loading: true, reload: () => load(true) });
    const [m, z, n, sp, cp, pl, ml, er, bp, sn, sc, ga] = await Promise.all([
      api('GET', '/api/compute/machines' + q()).catch(() => null),
      api('GET', '/api/compute/sizes').catch(() => null),
      api('GET', '/api/compute/nodes' + q()).catch(() => null),
      api('GET', '/api/compute/usage/split').catch(() => null),
      api('GET', '/api/compute/caps' + q()).catch(() => null),
      api('GET', '/api/compute/pool/listings' + q({ gpu: S.fGpu, minVramGb: S.fMinVram, maxCreditsPerHour: S.fMaxRate, region: S.fRegion }, null)).catch(() => null),
      api('GET', '/api/compute/pool/my-listings' + q()).catch(() => null),
      api('GET', '/api/compute/pool/earnings?limit=50').catch(() => null),
      api('GET', '/api/compute/blueprints' + q()).catch(() => null),
      api('GET', '/api/compute/snapshots' + q()).catch(() => null),
      api('GET', '/api/compute/secrets' + q()).catch(() => null),
      api('GET', '/api/compute/git-author').catch(() => null),
    ]);
    S.refreshing = false;
    if (!m || !m.ok) {
      S.status = 'error';
      S.error = said(m, 'XENO Compute could not be reached.');
      window.XENO_PAGES?.fresh?.('compute', { ok: false, reload: () => load(true) });
      return paint();
    }
    S.machines = m.d.machines || [];
    if (z && z.ok) S.sizes = z.d.sizes || [];
    if (n && n.ok) S.nodes = n.d.nodes || [];
    if (sp && sp.ok) S.split = sp.d.split || null;
    if (cp && cp.ok) S.caps = cp.d.caps || [];
    if (pl && pl.ok) S.poolListings = pl.d.listings || [];
    if (ml && ml.ok) { S.myListings = ml.d.listings || []; S.hostSummary = ml.d.summary || null; }
    if (er && er.ok) { S.earnings = er.d.earnings || []; S.earningsSummary = er.d.summary || null; }
    if (bp && bp.ok) {
      S.blueprints = bp.d.blueprints || [];
      S.blueprintTemplates = bp.d.templates || [];
      if (!S.bpYaml.trim()) {
        if (S.blueprints[0]) {
          S.bpSelectedId = S.blueprints[0].id;
          S.bpName = S.blueprints[0].name;
          S.bpYaml = S.blueprints[0].yaml;
        } else if (S.blueprintTemplates[0]) {
          S.bpSelectedId = null;
          S.bpName = S.blueprintTemplates[0].name;
          S.bpYaml = S.blueprintTemplates[0].yaml;
        }
      }
    }
    if (sn && sn.ok) S.snapshots = sn.d.snapshots || [];
    if (sc && sc.ok) S.secrets = sc.d.secrets || [];
    if (ga && ga.ok) S.gitAuthor = ga.d.gitAuthor || null;
    S.status = 'ready';
    window.XENO_PAGES?.fresh?.('compute', { ok: true, reload: () => load(true) });
    paint();
    if (!S._introChecked) {
      S._introChecked = true;
      setTimeout(() => { window.XENO_ONBOARDING?.maybeAutoOpen?.('compute'); }, 180);
    }
  }

  async function loadPoolListings() {
    const r = await api('GET', '/api/compute/pool/listings' + q({ gpu: S.fGpu, minVramGb: S.fMinVram, maxCreditsPerHour: S.fMaxRate, region: S.fRegion }, null)).catch(() => null);
    if (r && r.ok) S.poolListings = r.d.listings || [];
    paint();
  }

  async function loadUsage() {
    const [u, s] = await Promise.all([
      api('GET', '/api/compute/usage' + q()).catch(() => null),
      api('GET', '/api/compute/usage/split').catch(() => null),
    ]);
    S.usage = u && u.ok ? u.d.usage : { error: said(u, 'Could not read usage') };
    if (s && s.ok) S.split = s.d.split || null;
    paint();
  }

  function stopBootLogPolling() {
    if (S.bootLogTimer) { clearInterval(S.bootLogTimer); S.bootLogTimer = null; }
  }

  function stopSnapLogPolling() {
    if (S.snapLogTimer) { clearInterval(S.snapLogTimer); S.snapLogTimer = null; }
  }

  async function loadSnapshotLog(snapshotId, quiet = false) {
    if (!quiet) { S.snapLog = { snapshotId, loading: true }; paintModal(); }
    const [st, lg] = await Promise.all([
      api('GET', `/api/compute/snapshots/${encodeURIComponent(snapshotId)}` + q()).catch(() => null),
      api('GET', `/api/compute/snapshots/${encodeURIComponent(snapshotId)}/log` + q()).catch(() => null),
    ]);
    if (st && st.ok && st.d.snapshot) {
      const snap = st.d.snapshot;
      const prev = S.snapshots.find((x) => x.snapshotId === snap.snapshotId);
      S.snapshots = prev
        ? S.snapshots.map((x) => (x.snapshotId === snap.snapshotId ? snap : x))
        : [snap, ...S.snapshots];
      if (S.modal && S.modal.kind === 'snapshot-log' && S.modal.snapshot?.snapshotId === snap.snapshotId) {
        S.modal.snapshot = snap;
      }
      if (snap.state !== 'building') {
        stopSnapLogPolling();
        if (prev && prev.state === 'building') load(true);
      }
    }
    S.snapLog = lg && lg.ok
      ? { ...(lg.d.snapshotLog || {}), snapshotId, loading: false, error: null }
      : { snapshotId, loading: false, available: false, log: '', error: said(lg, 'Could not fetch snapshot build log') };
    paintModal();
  }

  function startSnapLogPolling(snapshotId) {
    stopSnapLogPolling();
    S.snapLogTimer = setInterval(() => {
      if (!S.modal || S.modal.kind !== 'snapshot-log' || S.modal.snapshot?.snapshotId !== snapshotId) {
        return stopSnapLogPolling();
      }
      if (S.modal.snapshot?.state !== 'building') return stopSnapLogPolling();
      loadSnapshotLog(snapshotId, true);
    }, 3000);
  }

  async function loadBootLog(id, quiet = false) {
    if (!quiet) { S.bootLog = { machineId: id, loading: true }; paint(); }
    const r = await api('GET', `/api/compute/machines/${encodeURIComponent(id)}/boot-log` + q()).catch(() => null);
    S.bootLog = r && r.ok
      ? { ...(r.d.bootLog || {}), machineId: id, loading: false, error: null }
      : { machineId: id, loading: false, available: false, log: '', error: said(r, 'Could not fetch boot log') };
    paint();
  }

  function startBootLogPolling(id) {
    stopBootLogPolling();
    S.bootLogTimer = setInterval(() => {
      const { view, mid } = viewNow();
      const modalOpen = S.modal && S.modal.kind === 'boot-log' && S.modal.machine?.id === id;
      const detailOpen = here() && view === 'machines' && mid === id;
      if (!modalOpen && !detailOpen) return stopBootLogPolling();
      loadBootLog(id, true);
    }, 4000);
  }

  async function loadMachine(id) {
    S.machineId = id; S.machine = null; S.bootLog = null;
    stopBootLogPolling();
    const r = await api('GET', `/api/compute/machines/${encodeURIComponent(id)}` + q()).catch(() => null);
    S.machine = r && r.ok ? r.d.machine : { error: said(r, 'Machine not found') };
    paint();
    const sz = S.machine && !S.machine.error ? sizeOf(S.machine.size) : null;
    if (sz && sz.driver === 'gpu-pool') {
      loadBootLog(id, false);
      if (S.machine.state === 'running' || S.machine.state === 'creating') startBootLogPolling(id);
    }
  }

  async function act(method, url, body, okMsg, busyKey) {
    if (busyKey) { S.busyId = busyKey; paint(); }
    const r = await api(method, url, body !== undefined ? withWs(body) : undefined).catch(() => null);
    if (busyKey) S.busyId = null;
    if (!r || !r.ok) {
      toast(said(r, 'That did not work.'));
      paint();
      return null;
    }
    if (okMsg) toast(okMsg);
    return r.d;
  }

  // ---- Sidebar (for compute.xenosystem.ai AND /workspace/dev/spaces/compute) ----
  function renderSidebar({ onHost, head, row, sec, ic: xic }) {
    const counts = {
      machines: S.machines.length || '',
      blueprints: S.blueprints.length || '',
      pool: S.nodes.length || '',
      rent: S.poolListings.length || '',
      earnings: S.hostSummary?.listedCount || '',
      usage: '',
      secrets: S.secrets.length || '',
      budgets: S.caps.length || '',
    };
    const navRows = VIEWS.map(([k, label, icon]) => {
      const attrs = k === 'machines' ? 'data-item="" data-item-exact' : `data-item="${k}"`;
      const meta = counts[k] !== '' && counts[k] !== 0 ? `<span class="meta">${esc(counts[k])}</span>` : '';
      return row(attrs, `${xic(icon)}<span class="t">${esc(label)}</span>${meta}`);
    }).join('');

    const mRows = S.machines.length
      ? S.machines.slice(0, 8).map((m) => {
          const dot = m.state === 'running' ? 'ok' : m.state === 'failed' ? 'bad' : m.state === 'creating' ? 'warn' : '';
          return row(`data-item="machines/${esc(m.id)}" data-item-exact`, `<span class="cm-sb-dot ${dot}"></span><span class="t">${esc(m.name)}</span><span class="meta">${esc(m.size)}</span>`);
        }).join('')
      : '<div class="empty-note"><b>No machines yet.</b><span>Create a Cloud or BYO machine, or rent a verified GPU.</span></div>';

    const nRows = S.nodes.length
      ? S.nodes.slice(0, 6).map((n) => {
          const dot = n.state === 'online' ? 'ok' : n.state === 'reconnecting' ? 'warn' : n.state === 'revoked' ? 'bad' : '';
          return row('data-item="pool"', `<span class="cm-sb-dot ${dot}"></span><span class="t">${esc(n.label)}</span><span class="meta">${esc(STATE_LABEL[n.state] || n.state)}</span>`);
        }).join('')
      : '<div class="empty-note"><b>No GPU nodes enrolled.</b><span>Connect your RTX PC or Linux KVM host in 60s.</span></div>';

    const obRows = row('data-cm-guide', `${xic('play')}<span class="t">Interactive guide</span>`, 'sub')
      + row('data-cm-intro', `${xic('open')}<span class="t">Overview sheet</span>`, 'sub');

    return `${head}
      <div class="pbody">
        <button class="act primary" data-cm-add>${xic('plus')}New machine</button>
        <div class="views">${navRows}</div>
        ${sec('cm-machines', 'Machines', mRows)}
        ${sec('cm-nodes', 'GPU Nodes', nRows + row('data-cm-add-node', `${xic('plus')}<span class="t">Add GPU Node</span>`, 'sub'))}
        ${sec('cm-onboarding', 'Onboarding', obRows)}
      </div>`;
  }

  // ---- Main Workspace Registration ----
  window.XENO_ZONE_LIVE = window.XENO_ZONE_LIVE || {};
  window.XENO_ZONE_LIVE['dev.compute'] = {
    served: true,
    items: true,
    label: (item) => {
      const [v, id] = String(item || '').split('/');
      if (v === 'machines' && id) return S.machine && S.machine.id === id ? `Machines / ${S.machine.name}` : 'Machine';
      return (VIEWS.find((x) => x[0] === v) || [, 'Machines'])[1];
    },
    work: () => (S.status === 'ready' ? ['Machines', S.machines.slice(0, 6).map((m) => [m.name, STATE_LABEL[m.state] || m.state, null, 'machines/' + m.id])] : null),
    badge: () => (S.machines.filter((m) => m.state === 'running').length || null),
    page: () => page(),
    state: () => ({ status: S.status, machines: S.machines.length, nodes: S.nodes.length, running: S.machines.filter((m) => m.state === 'running').length, item: itemNow() }),
    reload: () => load(true),
  };
  window.XENO_COMPUTE = {
    served: true,
    panel: renderSidebar,
    label: (x) => (S.machine && S.machine.id === x ? S.machine.name : x),
    openNewMachine: () => openModal('new-machine'),
    openAddNode: () => openWizard(),
    openIntro: (tab) => window.XENO_ONBOARDING?.openIntro?.('compute', tab),
    openGuide: (step = 0) => window.XENO_ONBOARDING?.openGuide?.('compute', step),
  };

  // ---- Shared KPI Strip ----
  function kpiStrip() {
    const running = S.machines.filter((m) => m.state === 'running').length;
    const online = onlineNodes().length;
    const splitAi = S.split?.aiCredits ?? 0;
    const splitCm = S.split?.machineCredits ?? 0;
    const splitTotal = splitAi + splitCm;
    const earned = S.earningsSummary?.totalEarnedCredits ?? S.hostSummary?.totalEarnedCredits ?? 0;
    return `<div class="cm-kpis" data-cm-kpis>
      <div class="cm-kpi">
        <div class="cm-kpi-l">
          <span class="cm-kpi-ic">${ic('server')}</span>
          <div class="cm-kpi-txt">
            <div class="cm-kpi-lbl">Running Machines</div>
            <div class="cm-kpi-sub">${S.machines.length} total in workspace</div>
          </div>
        </div>
        <div class="cm-kpi-val">${running}</div>
      </div>
      <div class="cm-kpi">
        <div class="cm-kpi-l">
          <span class="cm-kpi-ic">${ic('hub')}</span>
          <div class="cm-kpi-txt">
            <div class="cm-kpi-lbl">Workspace GPU Nodes</div>
            <div class="cm-kpi-sub">${S.nodes.length} enrolled · 0 cr/hr private</div>
          </div>
        </div>
        <div class="cm-kpi-val">${online}</div>
      </div>
      <div class="cm-kpi">
        <div class="cm-kpi-l">
          <span class="cm-kpi-ic">${ic('bolt')}</span>
          <div class="cm-kpi-txt">
            <div class="cm-kpi-lbl">7-Day Credit Split</div>
            <div class="cm-kpi-sub" title="AI ${esc(cr(splitAi))} · Compute ${esc(cr(splitCm))}">AI ${esc(crCompact(splitAi))} · Compute ${esc(crCompact(splitCm))}</div>
          </div>
        </div>
        <div class="cm-kpi-val sm" title="${esc(cr(splitTotal))}">${esc(crCompact(splitTotal))}</div>
      </div>
      <div class="cm-kpi">
        <div class="cm-kpi-l">
          <span class="cm-kpi-ic">${ic('market')}</span>
          <div class="cm-kpi-txt">
            <div class="cm-kpi-lbl">Host Pool Earnings</div>
            <div class="cm-kpi-sub">${S.hostSummary?.listedCount ?? 0} listed · ${hostPct()}% host share</div>
          </div>
        </div>
        <div class="cm-kpi-val sm ok" title="${esc(cr(earned))}">${esc(crCompact(earned))}</div>
      </div>
    </div>`;
  }

  // ---- Page Shell ----
  function page() {
    const { view, mid } = viewNow();
    const h = window.XENO_PAGES.h;
    const docsHref = `${window.XENO_ADDR?.product ? window.XENO_ADDR.workspaceOrigin : ''}/docs/compute`;
    const refreshBtn = `<button class="pg-ib cm-top-hide-sm" data-cm-reload aria-label="Refresh" data-tip="Refresh">${ic('refresh')}</button>`;
    const introBtn = `<button class="pg-btn ghost cm-top-hide-sm cm-top-hide-md" data-cm-intro><span>Intro sheet</span></button>`;
    const guideBtn = `<button class="pg-btn ghost cm-top-hide-sm cm-top-hide-md" data-cm-guide>${ic('play')}<span>Guided tour</span></button>`;
    const docsBtn = `<a class="pg-btn ghost cm-top-hide-sm cm-top-hide-md" href="${esc(docsHref)}" target="_blank" rel="noopener">${ic('open')}<span>Docs</span></a>`;
    const billingBtn = `<button class="pg-btn ghost cm-top-hide-sm" data-cm-billing><span>Billing &amp; credits</span></button>`;

    let primaryActs = '';
    if (view === 'machines' && !mid) {
      primaryActs = `<button class="pg-btn ghost cm-top-hide-sm" data-cm-cap>${ic('gear')}<span>Caps</span></button>`
        + `<button class="pg-btn ghost" data-cm-wave>${ic('bolt')}<span>Launch Wave</span></button>`
        + h.btn('New machine', 'data-cm-add', false, 'plus');
    } else if (view === 'blueprints') {
      primaryActs = h.btn('New Blueprint', 'data-cm-bp-new', true, 'plus');
    } else if (view === 'pool') {
      primaryActs = h.btn('Add GPU Node', 'data-cm-add-node', false, 'plus');
    } else if (view === 'rent') {
      primaryActs = h.btn('Host your GPU', 'data-cm-view-go="pool"', true, 'hub');
    } else if (view === 'earnings') {
      primaryActs = h.btn('Enroll host node', 'data-cm-add-node', false, 'plus');
    } else if (view === 'secrets') {
      primaryActs = h.btn('Blueprints', 'data-cm-view-go="blueprints"', true, 'layers');
    } else if (view === 'budgets') {
      primaryActs = h.btn('Set a budget', 'data-cm-cap', false, 'plus');
    } else {
      primaryActs = h.btn('New machine', 'data-cm-add', false, 'plus');
    }

    const tabItems = [
      ['machines', 'Machines', S.machines.length || ''],
      ['blueprints', 'Blueprints', S.blueprints.length || ''],
      ['pool', 'My GPU Pool', S.nodes.length || ''],
      ['rent', 'Rent GPUs', S.poolListings.length || ''],
      ['earnings', 'Host Earnings', S.hostSummary?.listedCount || ''],
      ['usage', 'Usage', ''],
      ['secrets', 'Secrets', S.secrets.length || ''],
      ['budgets', 'Budgets', S.caps.length || ''],
    ];

    const head = h.head({
      title: 'Compute',
      sub: 'Cloud CPU & GPU machines, private BYO GPU nodes (0 cr/hr), and verified KVM+VFIO community GPU rentals behind one Credits wallet.',
      acts: refreshBtn + introBtn + guideBtn + docsBtn + billingBtn + primaryActs,
    }) + h.tabs(tabItems, view, 'data-cm-view-go');

    const wrap = (body) => h.page(`${head}<div class="cm" data-cm-page="${esc(S.status)}" data-cm-view="${esc(view)}">${body}</div>${h.foot('compute', 'GET /api/compute/machines', 'machine')}`);

    if (S.status === 'idle' || S.status === 'loading' || S.ws !== wsId()) {
      if (S.status !== 'loading') load();
      return wrap('<div class="cm-panel"><div class="cm-empty"><b>Loading XENO Compute…</b><p>Fetching machines, GPU nodes, pool listings, and usage.</p></div></div>');
    }
    if (S.status === 'error') {
      return wrap(`<div class="cm-panel" data-cm-error><div class="cm-empty"><b>Could not reach XENO Compute</b><p>${esc(S.error)}</p><div class="cm-empty-acts"><button class="cm-btn primary" data-cm-reload>Try again</button></div></div></div>`);
    }
    if (view === 'machines' && mid) return wrap(machineDetailView(mid));
    if (view === 'blueprints') return wrap(kpiStrip() + blueprintsView());
    if (view === 'pool') return wrap(kpiStrip() + poolView());
    if (view === 'rent') return wrap(kpiStrip() + rentView());
    if (view === 'earnings') return wrap(kpiStrip() + earningsView());
    if (view === 'usage') return wrap(kpiStrip() + usageView());
    if (view === 'secrets') return wrap(kpiStrip() + secretsView());
    if (view === 'budgets') return wrap(kpiStrip() + budgetsView());
    return wrap(kpiStrip() + machinesView());
  }

  // ---- VIEW 1: MACHINES ----
  function machinesView() {
    const qStr = S.qMachine.trim().toLowerCase();
    const rows = qStr
      ? S.machines.filter((m) => m.name.toLowerCase().includes(qStr) || m.id.toLowerCase().includes(qStr) || m.size.toLowerCase().includes(qStr) || m.state.toLowerCase().includes(qStr))
      : S.machines;
    const unpriced = S.sizes.length && S.sizes.every((s) => !s.priced && s.billingMode !== 'byo_free')
      ? '<div class="cm-note" data-cm-unpriced>Cloud tiers are not priced yet, so cloud machines can be created but not started until pricing is enabled. BYO GPU nodes run free (0 cr/hr).</div>'
      : '';
    const capPills = S.caps.length
      ? S.caps.map((c) => `<span class="cm-cap-pill">Cap (${esc(c.scope)}): ${c.maxMachines != null ? `${c.maxMachines} max` : 'unlimited'} · ${esc(c.maxSize || 'any size')} · ${c.monthlyCredits != null ? `${c.monthlyCredits} cr/mo` : 'no cap'}</span>`).join('')
      : '<span class="cm-sub">No workspace caps set · billed from your unified XENO Credits wallet</span>';

    const bodyRows = rows.length
      ? rows.map((m) => {
          const busy = S.busyId === m.id;
          const sz = sizeOf(m.size);
          const isAws = sz?.driver === 'gpu-pool';
          const tierLabel = m.isRental
            ? 'Pool Rental'
            : m.size === 'byo'
              ? 'Local BYO · 0.00 cr/hr'
              : isAws
                ? `Cloud AWS Spot${sz?.priced ? ` · ${cr(sz.creditsPerHour)}/hr` : ''}`
                : `Cloud${sz?.priced ? ` · ${cr(sz.creditsPerHour)}/hr` : ''}`;
          const tierCls = m.isRental ? 'info' : m.size === 'byo' ? 'ok' : isAws ? 'warn' : '';
          const idleVal = m.idleStopMinutes == null ? 'never' : String(m.idleStopMinutes);
          const customIdle = m.idleStopMinutes != null && !IDLE_CHOICES.some(([v]) => String(v) === idleVal)
            ? `<option value="${esc(idleVal)}" selected>${esc(idleVal)}m</option>` : '';
          return `<tr data-cm-row="${esc(m.id)}" data-cm-state="${esc(m.state)}">
            <td>
              <button class="cm-link-btn" data-cm-open="${esc(m.id)}">${esc(m.name)}</button>
              <div class="cm-sub mono">${esc(m.id)}${m.volume ? ` · ${esc(m.volume)}` : ''}${m.agent ? ` · agent: ${esc(m.agent.name)}` : ''}</div>
              ${m.failure ? `<div class="cm-sub bad">${esc(m.failure)}</div>` : ''}
            </td>
            <td>
              <div class="cm-badge-row">
                <span class="cm-badge mono">${esc(m.size)}</span>
                <span class="cm-badge ${tierCls}">${esc(tierLabel)}</span>
              </div>
              <div class="cm-sub">${esc(m.os === 'windows' ? 'Windows Server 2022' : (m.os || 'linux'))}${sz?.gpuModel && m.size !== 'byo' ? ` · ${esc(sz.gpuModel)}` : ''}${m.nodeId ? ` · ${esc(m.nodeId.slice(0, 12))}…` : ''}</div>
            </td>
            <td>
              ${badge(m.state)}
              ${m.unfundedSince ? `<div class="cm-sub warn">Unfunded ${esc(rel(m.unfundedSince))}</div>` : ''}
            </td>
            <td>
              <select class="cm-select sm" data-cm-idle-row="${esc(m.id)}" aria-label="Idle stop for ${esc(m.name)}" ${busy || m.state === 'deleted' ? 'disabled' : ''}>
                ${IDLE_CHOICES.map(([v, l]) => `<option value="${v}"${idleVal === String(v) ? ' selected' : ''}>${l}</option>`).join('')}${customIdle}
              </select>
            </td>
            <td class="num">
              <div class="cm-val-strong">${esc(cr(m.costSoFarCredits))}</div>
              <div class="cm-sub">${esc(bytes(m.homeBytes))} home</div>
            </td>
            <td class="right">
              <div class="acts">
                ${isAws ? `<button class="cm-btn sm ghost" data-cm-bootlog="${esc(m.id)}">Boot Log</button>` : ''}
                ${m.state === 'stopped' ? `<button class="cm-btn sm primary" data-cm-row-start="${esc(m.id)}" ${busy ? 'disabled' : ''}>${ic('play')}Start</button>` : ''}
                ${m.state === 'running' ? `<button class="cm-btn sm live" data-cm-screen="${esc(m.id)}" ${busy ? 'disabled' : ''}>${SCREEN_IC}Live Screen</button><button class="cm-btn sm" data-cm-escalate="${esc(m.id)}" ${busy ? 'disabled' : ''}>${ic('bolt')}Escalate</button><button class="cm-btn sm" data-cm-row-stop="${esc(m.id)}" ${busy ? 'disabled' : ''}>Stop</button>` : ''}
                ${(m.state === 'stopped' || m.state === 'failed') ? `<button class="cm-btn sm danger" data-cm-row-del="${esc(m.id)}" ${busy ? 'disabled' : ''} aria-label="Delete ${esc(m.name)}">${ic('trash')}</button>` : ''}
              </div>
            </td>
          </tr>`;
        }).join('')
      : `<tr><td colspan="6"><div class="cm-empty" data-cm-empty>
          <b>${qStr ? `No machines match “${esc(S.qMachine)}”` : 'No compute machines in this workspace yet'}</b>
          <p>${qStr ? 'Clear the search filter to see all workspace machines.' : 'Launch a Cloud CPU/GPU machine, attach a free BYO GPU node, or rent a verified community GPU.'}</p>
          <div class="cm-empty-acts">
            ${qStr ? '<button class="cm-btn ghost" data-cm-clear-mq>Clear filter</button>' : '<button class="cm-btn primary" data-cm-add>' + ic('plus') + 'New Machine</button><button class="cm-btn ghost" data-cm-view-go="rent">Browse Rental GPUs</button>'}
          </div>
        </div></td></tr>`;

    return `${unpriced}
      <div class="cm-bar">
        <input class="cm-input w-search" type="search" data-cm-q-machine value="${esc(S.qMachine)}" placeholder="Filter machines by name, ID, size, or state…" aria-label="Filter machines">
        <div class="cm-sp"></div>
        ${capPills}
      </div>
      <div class="cm-panel">
        <div class="cm-scroll">
          <table class="cm-table" data-cm-list>
            <thead><tr><th>Machine</th><th>Tier / Size</th><th>State</th><th>Idle Stop</th><th>Home / Cost</th><th class="right">Actions</th></tr></thead>
            <tbody>${bodyRows}</tbody>
          </table>
        </div>
      </div>`;
  }

  // ---- VIEW 1b: SINGLE MACHINE DETAIL ----
  function machineDetailView(id) {
    if (S.machineId !== id) { loadMachine(id); return '<div class="cm-panel"><div class="cm-empty"><b>Loading machine…</b></div></div>'; }
    const m = S.machine;
    if (!m) return '<div class="cm-panel"><div class="cm-empty"><b>Loading machine…</b></div></div>';
    if (m.error) return `<div class="cm-panel" data-cm-error><div class="cm-empty"><b>${esc(m.error)}</b><div class="cm-empty-acts"><button class="cm-btn ghost" data-cm-view-go="machines">Back to Machines</button></div></div></div>`;
    const sz = sizeOf(m.size);
    const idleVal = m.idleStopMinutes == null ? 'never' : String(m.idleStopMinutes);
    const customIdle = m.idleStopMinutes != null && !IDLE_CHOICES.some(([v]) => String(v) === idleVal)
      ? `<option value="${esc(idleVal)}" selected>After ${esc(idleVal)} minutes idle</option>` : '';
    const events = (m.events || []).map((e) => `<tr><td><b>${esc(EVENT[e.kind] || e.kind)}</b></td><td>${esc(eventText(e))}</td><td class="num right">${esc(when(e.at))}</td></tr>`).join('')
      || '<tr><td colspan="3" class="cm-sub">No events recorded yet.</td></tr>';
    return `<div class="cm-bar">
        <button class="cm-btn ghost sm" data-cm-view-go="machines">${ic('back')}All Machines</button>
        <div class="cm-sp"></div>
        ${m.state === 'running' ? `<button class="cm-btn sm live" data-cm-screen="${esc(m.id)}">${SCREEN_IC}Live Screen</button><button class="cm-btn sm" data-cm-escalate="${esc(m.id)}">${ic('bolt')}Escalate</button><button class="cm-btn sm" data-cm-stop>Stop</button>` : ''}
        ${m.state === 'stopped' ? `<button class="cm-btn sm primary" data-cm-start>${ic('play')}Start</button><button class="cm-btn sm danger" data-cm-delete>Delete</button>` : ''}
        ${m.state === 'failed' ? `<button class="cm-btn sm danger" data-cm-delete>Delete</button>` : ''}
      </div>
      ${m.unfundedSince ? '<div class="cm-note cm-note--warn" data-cm-unfunded>The next hour could not be paid for (a budget is reached or credits ran out). It stops on its own soon with its home folder kept. Add credits or raise the budget to keep it going.</div>' : ''}
      <div class="cm-detail" data-cm-machine="${esc(m.id)}">
        <div class="cm-detail-main">
          <div class="cm-box">
            <div class="cm-card-top">
              <div>
                <h3 style="font-size:16px">${esc(m.name)}</h3>
                <div class="cm-sub">${esc(m.size)} — ${esc(sizeLine(sz) || (m.os || 'linux'))}</div>
              </div>
              ${badge(m.state)}
            </div>
            ${m.purpose ? `<p class="cm-sub" style="color:var(--muted)">${esc(m.purpose)}</p>` : ''}
          </div>
          ${m.state === 'running' ? `<div class="cm-box" data-cm-agent-form>
            <h3>Run an agent task</h3>
            <textarea class="cm-textarea" data-cm-agent-prompt rows="3" placeholder="What should the XENO Agent do on this machine?" aria-label="Agent task"></textarea>
            <div class="cm-bar">
              <select class="cm-select" data-cm-agent-access aria-label="Access">
                <option value="listed" selected>Listed access: edits files, runs listed commands</option>
                <option value="full">Full access: no permission checks</option>
              </select>
              <input class="cm-input w-sm" data-cm-agent-folder value="work" aria-label="Folder in home">
              <button class="cm-btn primary" data-cm-agent-run>${ic('play')}Run</button>
            </div>
            <div class="cm-field">
              <label>Allowed commands (listed access, one pattern per line)</label>
              <textarea class="cm-textarea mono" data-cm-agent-commands rows="3">python3 *\npip install *\nnode *\nnpm *\nnpx *\ngit *\nls *\ncat *\nmkdir *\npytest *</textarea>
            </div>
            <div data-cm-agent-result>${S.agentResult && S.agentResult.machine === m.id ? agentResultHtml(S.agentResult.r) : ''}</div>
          </div>` : ''}
          ${sz && sz.driver === 'gpu-pool' ? `<div class="cm-panel">
            <div class="cm-panel-h">
              <h3>Live Cloud Boot Log</h3>
              <div class="acts">
                <span class="cm-sub">${S.bootLog?.updatedAt ? `Updated ${esc(rel(S.bootLog.updatedAt))}` : S.bootLog?.loading ? 'Loading…' : 'Polling every 4s while running'}</span>
                <button class="cm-btn sm ghost" data-cm-bootlog-refresh="${esc(m.id)}">Refresh</button>
              </div>
            </div>
            <pre class="cm-bootlog">${esc(S.bootLog?.error ? S.bootLog.error : S.bootLog?.available ? (S.bootLog.log || '(empty log)') : 'No boot log uploaded yet. AWS EC2 instances upload C:\\xeno-boot.log automatically during bootstrap.')}</pre>
          </div>` : ''}
          <div class="cm-panel">
            <div class="cm-panel-h"><h3>Timeline</h3><span>${(m.events || []).length} events</span></div>
            <div class="cm-scroll"><table class="cm-table" data-cm-timeline><tbody>${events}</tbody></table></div>
          </div>
        </div>
        <aside class="cm-detail-side">
          <div><h4>Cost so far</h4><p class="cm-val-strong" data-cm-cost style="font-size:16px">${esc(cr(m.costSoFarCredits))}</p></div>
          <div>
            <h4>Auto-stop idle</h4>
            <select class="cm-select" style="width:100%" data-cm-idle aria-label="Stop by itself after">
              ${IDLE_CHOICES.map(([v, l]) => `<option value="${v}"${idleVal === String(v) ? ' selected' : ''}>${l === 'Never' ? 'Never' : 'After ' + l + ' idle'}</option>`).join('')}${customIdle}
            </select>
            <p class="cm-sub">Background servers do not count as active commands — choose Never for servers.</p>
          </div>
          <div><h4>Saved files</h4><p data-cm-home>${m.homeBytes != null ? `${esc(bytes(m.homeBytes))} in home folder, kept between runs.` : 'Saved automatically when the machine stops.'}</p></div>
          <div><h4>Works for</h4><p>${m.agent ? esc(m.agent.name) : 'People in this workspace'}</p></div>
          <div><h4>Machine ID</h4><p><code>${esc(m.id)}</code></p><p class="cm-sub">Created ${esc(when(m.createdAt))}</p></div>
        </aside>
      </div>`;
  }

  function agentResultHtml(r) {
    if (r.running) return '<div class="cm-poll"><span class="cm-spin"></span><span>The agent is working… this can take several minutes.</span></div>';
    const title = r.status === 'ok' ? 'Done' : r.status === 'permission_denied' ? 'Stopped: permission required' : r.status === 'timed_out' ? 'Timed out' : 'Did not finish';
    return `<div class="cm-note ${r.status === 'ok' ? 'cm-note--ok' : 'cm-note--warn'}" data-cm-agent-status="${esc(r.status)}">
      <div style="width:100%"><strong>${esc(title)}</strong><pre style="margin:6px 0 0;white-space:pre-wrap;font-family:inherit;font-size:12px">${esc(r.answer || r.error || '')}</pre>${r.tokens != null ? `<div class="cm-sub">${esc(String(r.tokens))} tokens · ${esc(String(r.seconds))}s</div>` : ''}</div>
    </div>`;
  }

  function eventText(e) {
    const d = e.detail || {};
    if (e.kind === 'started') return `Billed to ${d.payer === 'workspace' ? 'workspace wallet' : 'starter'}${d.creditsPerHour ? `, ${cr(d.creditsPerHour)}/hr` : ''}.${d.restoredBytes != null ? ` Home restored (${bytes(d.restoredBytes)}).` : ''}`;
    if (e.kind === 'stopped') return `${d.reason === 'unfunded' ? 'Stopped: unfunded.' : d.reason === 'idle' ? 'Stopped: idle limit reached.' : d.reason === 'lost' ? 'Stopped unexpectedly (crashed).' : 'Stopped.'} Charged ${cr(d.charged)}.${d.saveError ? ` Save failed: ${d.saveError}` : d.savedBytes != null ? ` Home saved (${bytes(d.savedBytes)}).` : ''}`;
    if (e.kind === 'unfunded' || e.kind === 'capped') return `${d.reason || 'Next hour unfunded.'} Stops in ${Math.round((d.stopsInSeconds || 0) / 60)}m unless funded.`;
    if (e.kind === 'funded') return 'Funding resumed.';
    if (e.kind === 'agent_task') return `${d.access === 'full' ? 'FULL ACCESS' : 'Listed access'} · ${d.status}${d.tokens != null ? ` · ${d.tokens} tokens` : ''}${d.seconds != null ? ` · ${d.seconds}s` : ''}${d.agent ? ` · by ${d.agent}` : ''}.`;
    if (e.kind === 'idle_stop_set') return d.minutes == null ? 'Auto-stop disabled (Never).' : `Auto-stop set to ${d.minutes}m idle.`;
    if (e.kind === 'failed') return d.reason || 'Failed.';
    if (e.kind === 'created') return `Created as ${d.size || ''}${d.agent ? ', for an agent' : ''}.`;
    return '';
  }

  // ---- VIEW 2a: ENVIRONMENT BLUEPRINTS & SNAPSHOTS ----
  function blueprintsView() {
    const busySave = S.busyId === 'save-blueprint' || S.busyId === 'build-snapshot';
    const tplBtns = S.blueprintTemplates.map((t) =>
      `<button type="button" class="cm-btn sm ghost" data-cm-bp-tpl="${esc(t.id)}" title="${esc(t.summary)}">${ic('doc')}${esc(t.name)}</button>`,
    ).join('');

    const bpItems = S.blueprints.length
      ? S.blueprints.map((b) => {
          const active = S.bpSelectedId === b.id;
          return `<div class="cm-bp-item${active ? ' active' : ''}" data-cm-bp-select="${esc(b.id)}">
            <div class="cm-bp-item-main">
              <div class="cm-bp-item-name">${esc(b.name)}</div>
              <div class="cm-badge-row" style="margin-top:5px">
                <span class="cm-badge mono">${esc(b.os)}</span>
                <span class="cm-badge mono">${esc(b.size)}</span>
                ${b.latestAmiId ? `<span class="cm-badge ok mono-raw">${esc(b.latestAmiId)}</span>` : '<span class="cm-sub" style="margin:0">Not built</span>'}
              </div>
            </div>
            <button type="button" class="cm-btn sm danger" data-cm-bp-del="${esc(b.id)}" aria-label="Delete ${esc(b.name)}" ${S.busyId === b.id ? 'disabled' : ''}>${ic('trash')}</button>
          </div>`;
        }).join('')
      : '<div class="cm-empty" style="padding:24px 14px"><b>No saved blueprints yet</b><p>Pick a starter template above and click Save &amp; Build Snapshot.</p></div>';

    const snapRows = S.snapshots.length
      ? S.snapshots.map((sn) => {
          const busy = S.busyId === sn.snapshotId;
          const freeBadge = sn.freeGiB != null
            ? `<span class="cm-badge mono-raw ${sn.freeGiB >= 50 ? 'ok' : 'warn'}">${esc(sn.freeGiB)} GiB free</span>`
            : '';
          return `<tr data-cm-snap-row="${esc(sn.snapshotId)}">
            <td>
              <div class="cm-val-strong">${esc(sn.blueprintName || sn.blueprintSlug || 'Custom Blueprint')}</div>
              <div class="cm-sub mono">${esc(sn.snapshotId)}${(sn.secretKeys || []).length ? ` · ${sn.secretKeys.length} secret key(s)` : ''}</div>
              ${sn.error ? `<div class="cm-sub bad">${esc(sn.error)}</div>` : ''}
            </td>
            <td>
              <div class="cm-badge-row">
                <span class="cm-badge mono">${esc(sn.size || '—')}</span>
                <span class="cm-badge mono">${esc(sn.os || '—')}</span>
              </div>
              ${sn.estimatedBuildUsd != null ? `<div class="cm-sub">Est. $${sn.estimatedBuildUsd.toFixed(2)} build</div>` : ''}
            </td>
            <td>
              <div class="cm-badge-row">
                ${badge(sn.state)}
                ${sn.stage && sn.stage !== sn.state ? `<span class="cm-badge mono">${esc(sn.stage)}</span>` : ''}
              </div>
            </td>
            <td>
              <div class="cm-badge-row">
                ${sn.amiId ? `<span class="cm-badge ok mono-raw">${esc(sn.amiId)}</span>` : '<span class="cm-sub" style="margin:0">Pending capture</span>'}
                ${freeBadge}
              </div>
            </td>
            <td class="num">
              <div>${esc(rel(sn.startedAt))}</div>
              ${sn.finishedAt ? `<div class="cm-sub">Done ${esc(rel(sn.finishedAt))}</div>` : ''}
            </td>
            <td class="right">
              <div class="acts">
                <button type="button" class="cm-btn sm ghost" data-cm-snap-log="${esc(sn.snapshotId)}">Logs</button>
                ${sn.state === 'building' ? `<button type="button" class="cm-btn sm danger" data-cm-snap-cancel="${esc(sn.snapshotId)}" ${busy ? 'disabled' : ''}>Cancel</button>` : ''}
                ${sn.state === 'ready' && sn.amiId ? `<button type="button" class="cm-btn sm" data-cm-snap-wave="${esc(sn.snapshotId)}">${ic('bolt')}Launch Wave</button><button type="button" class="cm-btn sm primary" data-cm-snap-launch="${esc(sn.snapshotId)}">${ic('play')}Launch Machine</button>` : ''}
              </div>
            </td>
          </tr>`;
        }).join('')
      : '<tr><td colspan="6"><div class="cm-empty"><b>No snapshots built yet</b><p>Save a declarative YAML Blueprint and click Save &amp; Build Snapshot to bake a preconfigured Cloud AMI.</p></div></td></tr>';

    return `<div class="cm-note cm-note--row">
        <div>
          <strong>Declarative Environment Blueprints → Prebaked Cloud AMIs</strong>
          <div class="cm-sub">Define toolchains, verification checks, and agent knowledge in YAML. Encrypted Workspace Secrets are injected server-side during builds and scrubbed from logs.</div>
        </div>
        <div class="cm-tpl-row">${tplBtns}</div>
      </div>
      <div class="cm-bp-grid" data-cm-blueprints-view>
        <div class="cm-panel">
          <div class="cm-panel-h">
            <h3>Workspace Blueprints (${S.blueprints.length})</h3>
            <button type="button" class="cm-btn sm ghost" data-cm-bp-new>${ic('plus')}New</button>
          </div>
          <div class="cm-bp-list" data-cm-bp-list>${bpItems}</div>
        </div>
        <div class="cm-panel cm-bp-editor-panel">
          <div class="cm-panel-h">
            <div class="cm-bp-h-left">
              <h3>${S.bpSelectedId ? 'Editing Blueprint' : 'New Blueprint'}</h3>
              <input class="cm-input cm-bp-name-input" data-cm-bp-name value="${esc(S.bpName)}" placeholder="Blueprint name (optional)" aria-label="Blueprint name">
            </div>
            <span>${S.secrets.length} secret${S.secrets.length === 1 ? '' : 's'} server-side</span>
          </div>
          <textarea class="cm-bp-yaml" data-cm-bp-yaml spellcheck="false" aria-label="Blueprint YAML" placeholder="name: Unreal Engine 5.8 Studio&#10;runs-on: windows&#10;gpu: gpu-l4&#10;min-free-gib: 50">${esc(S.bpYaml)}</textarea>
          <div class="cm-bp-foot">
            <span class="cm-sub" style="margin:0">Reference secrets via <code>$env:KEY</code> (Windows) or <code>$KEY</code> (Linux) — never paste tokens in YAML.</span>
            <div class="acts">
              <button type="button" class="cm-btn sm" data-cm-bp-save ${busySave ? 'disabled' : ''}>${S.busyId === 'save-blueprint' ? 'Saving…' : 'Save Blueprint'}</button>
              <button type="button" class="cm-btn sm primary" data-cm-bp-build ${busySave ? 'disabled' : ''}>${ic('play')}${S.busyId === 'build-snapshot' ? 'Building…' : 'Save &amp; Build Snapshot'}</button>
            </div>
          </div>
        </div>
      </div>
      <div class="cm-panel">
        <div class="cm-panel-h">
          <h3>Snapshot History &amp; Prebaked AMIs (${S.snapshots.length})</h3>
          <span>${readySnapshots().length} ready · launch 1 VM or 1–12 parallel wave</span>
        </div>
        <div class="cm-scroll">
          <table class="cm-table" data-cm-snapshots-table>
            <thead><tr><th>Snapshot / Blueprint</th><th>Tier / OS</th><th>State / Stage</th><th>AMI ID &amp; Free Disk</th><th>Started</th><th class="right">Actions</th></tr></thead>
            <tbody>${snapRows}</tbody>
          </table>
        </div>
      </div>`;
  }

  // ---- VIEW 2b: ENCRYPTED WORKSPACE SECRETS & GIT AUTHOR ----
  function secretsView() {
    const ga = S.gitAuthor;
    const secRows = S.secrets.length
      ? S.secrets.map((sec) => `<tr data-cm-secret-row="${esc(sec.name)}">
          <td class="cm-val-strong" style="font-family:ui-monospace,Consolas,monospace">${esc(sec.name)}</td>
          <td>${esc(sec.description || '—')}</td>
          <td class="num">${esc(rel(sec.updatedAt))}</td>
          <td class="right">
            <div class="acts">
              <button type="button" class="cm-btn sm" data-cm-sec-rotate="${esc(sec.name)}">Rotate</button>
              <button type="button" class="cm-btn sm danger" data-cm-sec-del="${esc(sec.name)}" ${S.busyId === `sec-${sec.name}` ? 'disabled' : ''} aria-label="Delete ${esc(sec.name)}">${ic('trash')}</button>
            </div>
          </td>
        </tr>`).join('')
      : '<tr><td colspan="4"><div class="cm-empty" style="padding:26px 14px"><b>No workspace secrets configured</b><p>Add write-only tokens above (e.g. GH_PAT, R2_TOKEN) to inject server-side into Snapshot builds and Cloud GPU sessions.</p></div></td></tr>';

    return `<div class="cm-secrets-grid" data-cm-secrets-view>
        <div class="cm-secrets-col">
          <div class="cm-note cm-note--ok">
            <strong>Write-Only Encrypted Workspace Secrets (AES-256-GCM)</strong>
            <div class="cm-sub" style="color:inherit;opacity:.88">Encrypted at rest with <code>v1</code> authenticated encryption. Values are never readable via API or UI and are injected strictly server-side into Snapshot builds and Cloud GPU VMs.</div>
          </div>
          <form class="cm-box" data-cm-form="save-secret">
            <h3>Add or Rotate Secret</h3>
            <div class="cm-row2">
              <div class="cm-field">
                <label>Secret Key (UPPERCASE)</label>
                <input class="cm-input" name="name" data-cm-sec-name value="${esc(S.secRotateName)}" placeholder="GH_PAT, R2_TOKEN, EPIC_KEY" maxlength="64" required style="font-family:ui-monospace,Consolas,monospace">
              </div>
              <div class="cm-field">
                <label>Secret Value (write-only)</label>
                <input class="cm-input" name="value" type="password" autocomplete="new-password" placeholder="Paste value — never shown again" required style="font-family:ui-monospace,Consolas,monospace">
              </div>
            </div>
            <div class="cm-bar" style="align-items:flex-end">
              <div class="cm-field" style="flex:1;min-width:180px">
                <label>Description (optional)</label>
                <input class="cm-input" name="description" value="${esc(S.secRotateDesc)}" placeholder="e.g. GitHub PAT for private repo clone" maxlength="240">
              </div>
              <button type="submit" class="cm-btn primary" style="height:34px" ${S.busyId === 'save-secret' ? 'disabled' : ''}>${ic('lock')}${S.busyId === 'save-secret' ? 'Encrypting…' : 'Save Secret'}</button>
            </div>
          </form>
          <div class="cm-panel">
            <div class="cm-panel-h"><h3>Stored Workspace Secrets (${S.secrets.length})</h3><span>Metadata only · values hidden</span></div>
            <div class="cm-scroll">
              <table class="cm-table" data-cm-secrets-table>
                <thead><tr><th>Key</th><th>Description</th><th>Updated</th><th class="right">Actions</th></tr></thead>
                <tbody>${secRows}</tbody>
              </table>
            </div>
          </div>
        </div>
        <div class="cm-secrets-col">
          <form class="cm-box" data-cm-form="git-author">
            <div class="cm-card-top">
              <div>
                <h3>Account Git Author Identity</h3>
                <div class="cm-sub">Automatically configured via <code>git config --global</code> on every Cloud AWS machine and parallel wave so commits stay under your owner identity.</div>
              </div>
              <span class="cm-badge">${ga?.custom ? 'Custom' : 'Default'}</span>
            </div>
            <div class="cm-identity-box" data-cm-git-effective>
              <small>Effective Commit Identity</small>
              ${esc(ga?.name || '—')} &lt;${esc(ga?.email || '—')}&gt;
            </div>
            <div class="cm-field">
              <label>user.name</label>
              <input class="cm-input" name="name" value="${esc(ga?.name || '')}" placeholder="${esc(ga?.fallbackName || 'Your Name')}" maxlength="120">
            </div>
            <div class="cm-field">
              <label>user.email</label>
              <input class="cm-input" name="email" type="email" value="${esc(ga?.email || '')}" placeholder="${esc(ga?.fallbackEmail || 'you@example.com')}" maxlength="160">
            </div>
            <div class="cm-bar">
              ${ga?.custom ? '<button type="button" class="cm-btn ghost sm" data-cm-git-reset>Reset to Default</button>' : '<span class="cm-sub" style="margin:0">Using XENO account profile</span>'}
              <div class="cm-sp"></div>
              <button type="submit" class="cm-btn primary" ${S.busyId === 'save-git-author' ? 'disabled' : ''}>${S.busyId === 'save-git-author' ? 'Saving…' : 'Save Git Author'}</button>
            </div>
          </form>
        </div>
      </div>`;
  }

  // ---- VIEW 2: MY GPU POOL (BYO NODES) ----
  function poolView() {
    const bodyRows = S.nodes.length
      ? S.nodes.map((node) => {
          const listing = listingByNode(node.nodeId);
          const gpus = node.capabilities?.gpus || listing?.hardware?.gpus || [];
          const codecs = node.capabilities?.nvencCodecs || listing?.hardware?.nvencCodecs || [];
          const captures = node.capabilities?.captureModes || listing?.hardware?.captureModes || [];
          const iso = listing?.hardware?.isolation || node.capabilities?.isolation || {};
          const hasGpu = Array.isArray(gpus) && gpus.length > 0;
          const strongIso = Boolean(iso.isolationClass === 'strong' && iso.kvm && iso.iommu && iso.vfio);
          const strongEligible = strongIso && hasGpu && iso.rentalPoolEligible !== false;
          const poolMode = listing?.poolMode || 'private';
          const busy = S.busyId === node.nodeId;

          let isoHtml = '';
          if (strongEligible) {
            isoHtml = `<div class="cm-badge-row">
                <span class="cm-badge ok">${ic('check')}KVM+VFIO Verified</span>
                ${badge(poolMode)}
              </div>
              ${listing?.rateCreditsPerHour != null && poolMode !== 'private' ? `<div class="cm-sub">Listed at ${esc(cr(listing.rateCreditsPerHour))}/hr · ${esc(listing.region || 'global')}</div>` : ''}`;
          } else if (strongIso && !hasGpu) {
            isoHtml = `<div class="cm-badge-row">
                <span class="cm-badge ok">${ic('check')}KVM+VFIO</span>
                <span class="cm-badge warn" data-cm-gpu-guard title="Public rental pool requires at least one GPU detected via nvidia-smi.">Install NVIDIA driver to list</span>
              </div>
              <div class="cm-sub">No GPU detected via <code>nvidia-smi</code> yet. Pass through a GPU into a Linux VM and install NVIDIA drivers before sharing to the pool.</div>`;
          } else {
            isoHtml = `<span class="cm-badge">Private Workspace Only (0 cr/hr)</span>
              <div class="cm-sub">Public rental hosting requires Linux + KVM + IOMMU + VFIO PCI passthrough. Run <code>xeno-compute-node qualify</code> on Linux.</div>`;
          }

          return `<tr data-cm-node="${esc(node.nodeId)}">
            <td>
              <div class="cm-val-strong">${esc(node.label)}</div>
              <div class="cm-sub mono">${esc(node.nodeId)} · ${esc(node.capabilities?.os || 'unknown os')}</div>
            </td>
            <td>
              <div style="color:var(--text)">${gpus.length ? esc(gpus.map((g) => `${g.name}${g.vramGb ? ` (${g.vramGb} GB)` : ''}`).join(', ')) : 'No GPU metadata reported'}</div>
              <div class="cm-badge-row" style="margin-top:5px">
                ${codecs.map((c) => `<span class="cm-badge mono">NVENC ${esc(c)}</span>`).join('')}
                ${captures.map((c) => `<span class="cm-badge mono">${esc(c)}</span>`).join('')}
              </div>
            </td>
            <td>
              ${badge(node.state)}
              <div class="cm-sub">${node.lastSeenAt ? `Seen ${esc(rel(node.lastSeenAt))}` : 'Waiting for daemon'}</div>
            </td>
            <td style="max-width:340px">${isoHtml}</td>
            <td class="right">
              <div class="acts">
                ${strongEligible && listing ? `<button class="cm-btn sm" data-cm-pool-edit="${esc(node.nodeId)}" ${busy ? 'disabled' : ''}>${poolMode === 'listed' ? 'Edit Pool' : 'Share to Pool'}</button>` : ''}
                <button class="cm-btn sm danger" data-cm-node-revoke="${esc(node.nodeId)}" ${busy ? 'disabled' : ''}>Revoke</button>
              </div>
            </td>
          </tr>`;
        }).join('')
      : `<tr><td colspan="5"><div class="cm-empty">
          <b>No BYO GPU nodes enrolled in this workspace</b>
          <p>Connect a Windows RTX PC, Linux workstation, or GPU VPS in 60 seconds over outbound WSS — no open firewall ports required.</p>
          <div class="cm-empty-acts"><button class="cm-btn primary" data-cm-add-node>${ic('plus')}Add GPU Node</button></div>
        </div></td></tr>`;

    return `<div class="cm-note">
        <div><strong>Two clear modes:</strong> Private Workspace GPU nodes run on any Windows RTX desktop, Linux workstation, or GPU VPS for your team &amp; agents at <strong style="color:var(--cm-ok-fg)">0 credits/hr</strong>. Public Rental Pool hosting requires verified <strong>Linux + KVM + IOMMU + VFIO</strong> hardware VM isolation (RES-03) and a detected NVIDIA GPU.</div>
      </div>
      <div class="cm-panel">
        <div class="cm-scroll">
          <table class="cm-table" data-cm-nodes-table>
            <thead><tr><th>GPU Node</th><th>Hardware / NVENC</th><th>Status</th><th>Isolation &amp; Public Pool</th><th class="right">Actions</th></tr></thead>
            <tbody>${bodyRows}</tbody>
          </table>
        </div>
      </div>`;
  }

  // ---- VIEW 3: RENT GPUS (MARKETPLACE) ----
  function rentView() {
    const cards = S.poolListings.length
      ? `<div class="cm-grid" data-cm-pool-grid>${S.poolListings.map((it) => `
          <div class="cm-card" data-cm-listing="${esc(it.listingId)}">
            <div>
              <div class="cm-card-top">
                <div style="min-width:0">
                  <div class="cm-card-title">${esc(it.gpus.map((g) => g.name).join(' + ') || it.label)}</div>
                  <div class="cm-sub">${esc(it.label)} · ${esc(it.region || 'Global')}</div>
                </div>
                <div class="cm-card-rate"><b>${esc(cr(it.rateCreditsPerHour))}</b><small>per hour</small></div>
              </div>
              <div class="cm-badge-row" style="margin-top:10px">
                <span class="cm-badge ok">${ic('check')}KVM+VFIO Verified</span>
                <span class="cm-badge">${esc(it.totalVramGb)} GB VRAM</span>
                ${(it.nvencCodecs || []).slice(0, 3).map((c) => `<span class="cm-badge mono">NVENC ${esc(c)}</span>`).join('')}
              </div>
            </div>
            <div class="cm-card-foot">
              <span>Max ${esc(it.maxSessionHours)}h · ${esc(it.totalRentalHours)}h served · <strong style="color:${it.available ? 'var(--cm-ok-fg)' : 'var(--cm-warn-fg)'}">${it.available ? 'Available' : 'In use'}</strong></span>
              <button class="cm-btn sm primary" data-cm-rent="${esc(it.listingId)}" ${!it.available || S.busyId === it.listingId ? 'disabled' : ''}>${ic('play')}Rent &amp; Launch</button>
            </div>
          </div>`).join('')}</div>`
      : `<div class="cm-panel"><div class="cm-empty">
          <b>No qualified community GPUs currently match these filters</b>
          <p>Only online Linux hosts with verified KVM + IOMMU + VFIO hardware isolation appear on the public pool. Launch a Managed Cloud GPU or list your own KVM+VFIO host to earn ${hostPct()}% in XENO Credits.</p>
          <div class="cm-empty-acts">
            <button class="cm-btn ghost" data-cm-clear-rent>Clear Filters</button>
            <button class="cm-btn primary" data-cm-view-go="pool">List Your GPU Host</button>
          </div>
        </div></div>`;

    return `<div class="cm-bar">
        <input class="cm-input w-md" type="search" data-cm-f-gpu value="${esc(S.fGpu)}" placeholder="GPU model (RTX 4090, L40S…)" aria-label="GPU model">
        <select class="cm-select" data-cm-f-vram aria-label="Minimum VRAM">
          <option value=""${S.fMinVram === '' ? ' selected' : ''}>Any VRAM</option>
          <option value="8"${String(S.fMinVram) === '8' ? ' selected' : ''}>8+ GB VRAM</option>
          <option value="16"${String(S.fMinVram) === '16' ? ' selected' : ''}>16+ GB VRAM</option>
          <option value="24"${String(S.fMinVram) === '24' ? ' selected' : ''}>24+ GB VRAM</option>
          <option value="48"${String(S.fMinVram) === '48' ? ' selected' : ''}>48+ GB VRAM</option>
        </select>
        <input class="cm-input w-sm" type="number" min="1" data-cm-f-rate value="${esc(S.fMaxRate)}" placeholder="Max cr/hr" aria-label="Max credits per hour">
        <input class="cm-input w-md" type="text" data-cm-f-region value="${esc(S.fRegion)}" placeholder="Region (eu-central…)" aria-label="Region">
        <button class="cm-btn ghost sm" data-cm-apply-rent>Apply</button>
        ${(S.fGpu || S.fMinVram || S.fMaxRate || S.fRegion) ? '<button class="cm-btn ghost sm" data-cm-clear-rent>Clear</button>' : ''}
      </div>
      ${cards}`;
  }

  // ---- VIEW 4: HOST EARNINGS ----
  function earningsView() {
    const hostRows = S.myListings.length
      ? S.myListings.map((l) => {
          const gpus = l.hardware?.gpus || [];
          const hasGpu = Array.isArray(gpus) && gpus.length > 0;
          const iso = l.hardware?.isolation || {};
          const strongIso = Boolean(iso.isolationClass === 'strong' && iso.kvm && iso.iommu && iso.vfio);
          const eligible = Boolean(iso.rentalPoolEligible && hasGpu);
          const busy = S.busyId === l.nodeId;
          return `<tr>
            <td>
              <div class="cm-val-strong">${esc(l.label)}</div>
              <div class="cm-sub">${esc(gpus.map((g) => g.name).join(', ') || l.nodeId)}</div>
            </td>
            <td>
              ${badge(l.poolMode)}
              ${!eligible ? `<div class="cm-sub">${strongIso && !hasGpu ? 'Install NVIDIA driver to list' : 'Requires Linux KVM+VFIO'}</div>` : ''}
            </td>
            <td class="num">${l.rateCreditsPerHour != null ? `${esc(cr(l.rateCreditsPerHour))}/hr` : '—'}</td>
            <td>${l.activeRental ? '<span class="cm-badge info">Active rental session</span>' : '<span class="cm-sub">Idle</span>'}</td>
            <td class="num">
              <div class="cm-val-ok">${esc(cr(l.totalEarnedCredits))}</div>
              <div class="cm-sub">${esc(l.totalRentalHours)}h total</div>
            </td>
            <td class="right">
              ${eligible ? `<div class="acts">
                ${l.poolMode !== 'listed' ? `<button class="cm-btn sm primary" data-cm-pool-edit="${esc(l.nodeId)}" data-cm-default-mode="listed" ${busy ? 'disabled' : ''}>${ic('play')}List</button>` : ''}
                ${l.poolMode === 'listed' ? `<button class="cm-btn sm warn" data-cm-pool-mode="${esc(l.nodeId)}" data-cm-next-mode="draining" ${busy ? 'disabled' : ''}>Drain</button><button class="cm-btn sm" data-cm-pool-mode="${esc(l.nodeId)}" data-cm-next-mode="paused" ${busy ? 'disabled' : ''}>Pause</button>` : ''}
                <button class="cm-btn sm" data-cm-pool-edit="${esc(l.nodeId)}" ${busy ? 'disabled' : ''}>Rate</button>
              </div>` : '<span class="cm-sub">Private only</span>'}
            </td>
          </tr>`;
        }).join('')
      : '<tr><td colspan="6"><div class="cm-empty"><b>No GPU nodes enrolled yet</b><p>Add a Linux KVM+VFIO host in My GPU Pool to start earning XENO Credits.</p></div></td></tr>';

    const ledgerRows = S.earnings.length
      ? S.earnings.map((e) => `<tr>
          <td class="num">${esc(when(e.settledAt))}</td>
          <td class="cm-val-strong">${esc(e.nodeLabel)}</td>
          <td class="num">${esc(e.billedMinutes)} min</td>
          <td class="num">${esc(cr(e.grossCredits))}</td>
          <td class="num">−${esc(cr(e.platformFeeCredits))}</td>
          <td class="num cm-val-ok">+${esc(cr(e.hostNetCredits))}</td>
          <td class="cm-sub mono">${e.creditGrantId ? `${esc(e.creditGrantId.slice(0, 12))}…` : '—'}</td>
        </tr>`).join('')
      : '<tr><td colspan="7"><div class="cm-empty"><b>No settled pool earnings yet</b><p>Earnings appear automatically as renters settle hourly segments or stop sessions.</p></div></td></tr>';

    return `<div class="cm-note cm-note--row">
        <div>
          <strong>Host Payout Settlement (${hostPct()}% Host / ${feePct()}% XENO)</strong>
          <div class="cm-sub">Metered per second on every hourly roll and machine stop. Credits land automatically in your unified XENO Credits ledger.</div>
        </div>
        <div class="cm-note-acts">
          <span class="cm-badge ok">${ic('check')}XENO Credits Payout (Active)</span>
          <button class="cm-btn ghost sm" data-cm-stripe-info>Stripe Connect Cash Payout (Planned Next)</button>
        </div>
      </div>
      <div class="cm-panel">
        <div class="cm-panel-h"><h3>Your Host GPU Listings</h3><span>${S.hostSummary?.activeRentals ?? 0} active rental(s) · ${S.hostSummary?.totalRentalHours ?? 0}h rented</span></div>
        <div class="cm-scroll">
          <table class="cm-table">
            <thead><tr><th>Node</th><th>Pool State</th><th>Rate</th><th>Active Renter</th><th>Lifetime Earned</th><th class="right">Controls</th></tr></thead>
            <tbody>${hostRows}</tbody>
          </table>
        </div>
      </div>
      <div class="cm-panel">
        <div class="cm-panel-h"><h3>Credit Settlement Ledger</h3><span>${S.earningsSummary?.settlementCount ?? 0} settlements · Total ${esc(cr(S.earningsSummary?.totalEarnedCredits ?? 0))}</span></div>
        <div class="cm-scroll">
          <table class="cm-table">
            <thead><tr><th>Settled</th><th>Node</th><th>Duration</th><th>Gross</th><th>Platform Fee</th><th>Host Net</th><th>Grant Ref</th></tr></thead>
            <tbody>${ledgerRows}</tbody>
          </table>
        </div>
      </div>`;
  }

  // ---- VIEW 5: USAGE ----
  function usageView() {
    if (!S.usage) { loadUsage(); return '<div class="cm-panel"><div class="cm-empty"><b>Loading usage…</b></div></div>'; }
    if (S.usage.error) return `<div class="cm-panel"><div class="cm-empty"><b>${esc(S.usage.error)}</b></div></div>`;
    const u = S.usage;
    const byM = (u.byMachine || []).length
      ? u.byMachine.map((r) => `<tr><td><button class="cm-link-btn" data-cm-open="${esc(r.id)}">${esc(r.name)}</button></td><td><span class="cm-badge mono">${esc(r.size)}</span></td><td class="num">${esc(r.hours)} h</td><td class="num right cm-val-strong">${esc(cr(r.credits))}</td></tr>`).join('')
      : '<tr><td colspan="4" class="cm-sub">No machine time recorded this month.</td></tr>';
    const byA = (u.byAgent || []).map((r) => `<tr><td class="cm-val-strong">${esc(r.agent ? r.agent.name : 'People')}</td><td class="num right cm-val-strong">${esc(cr(r.credits))}</td></tr>`).join('');
    return `<div class="cm-split-grid" data-cm-split>
        <div class="cm-kpi"><div class="cm-kpi-txt"><div class="cm-kpi-lbl">7-Day AI Spend</div><div class="cm-kpi-sub">Shared credits ledger</div></div><div class="cm-kpi-val sm">${esc(crCompact(S.split?.aiCredits ?? 0))}</div></div>
        <div class="cm-kpi"><div class="cm-kpi-txt"><div class="cm-kpi-lbl">7-Day Compute Spend</div><div class="cm-kpi-sub">Cloud + Rental GPUs</div></div><div class="cm-kpi-val sm">${esc(crCompact(S.split?.machineCredits ?? 0))}</div></div>
        <div class="cm-kpi"><div class="cm-kpi-txt"><div class="cm-kpi-lbl">Monthly Workspace Compute</div><div class="cm-kpi-sub">Current calendar month</div></div><div class="cm-kpi-val sm">${esc(crCompact(u.machineCredits ?? 0))}</div></div>
      </div>
      <div class="cm-panel">
        <div class="cm-panel-h"><h3>By Machine</h3><span>${(u.byMachine || []).length} machine(s)</span></div>
        <div class="cm-scroll"><table class="cm-table" data-cm-by-machine><thead><tr><th>Machine</th><th>Size</th><th>Hours</th><th class="right">Credits</th></tr></thead><tbody>${byM}</tbody></table></div>
      </div>
      ${byA ? `<div class="cm-panel"><div class="cm-panel-h"><h3>By Agent</h3></div><div class="cm-scroll"><table class="cm-table" data-cm-by-agent><thead><tr><th>Principal</th><th class="right">Credits</th></tr></thead><tbody>${byA}</tbody></table></div></div>` : ''}`;
  }

  // ---- VIEW 6: BUDGETS ----
  function budgetsView() {
    const label = (c) => (c.scope === 'workspace' ? 'Whole workspace' : c.scope === 'division' ? 'Division' : 'Agent');
    const rows = S.caps.length
      ? S.caps.map((c) => `<tr data-cm-cap-row="${esc(c.scope)}">
          <td class="cm-val-strong">${esc(label(c))}</td>
          <td>${c.maxMachines != null ? `${esc(c.maxMachines)} machines` : 'Any number'}</td>
          <td>${c.maxSize ? `Up to ${esc(c.maxSize)}` : 'Any size'}</td>
          <td class="num right">${c.monthlyCredits != null ? `${esc(cr(c.monthlyCredits))}/mo` : 'No monthly limit'}</td>
        </tr>`).join('')
      : '<tr><td colspan="4"><div class="cm-empty" data-cm-nocaps><b>No budgets set</b><p>Machines are limited only by your XENO Credits balance.</p><div class="cm-empty-acts"><button class="cm-btn primary" data-cm-cap>' + ic('plus') + 'Set a budget</button></div></div></td></tr>';
    return `<div class="cm-note">
        <div>A budget refuses a new machine, a bigger size, or a new start once reached. Running machines are never stopped silently. Only workspace admins can edit budgets.</div>
      </div>
      <div class="cm-panel">
        <div class="cm-scroll">
          <table class="cm-table">
            <thead><tr><th>Scope</th><th>Max Machines</th><th>Max Size</th><th class="right">Monthly Credit Limit</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>`;
  }

  // ---- Modals & Slide-Over Drawer ----
  function ensureModalRoot() {
    let el = document.getElementById('cm-modal-root');
    if (!el) {
      el = document.createElement('div');
      el.id = 'cm-modal-root';
      document.body.appendChild(el);
    }
    return el;
  }

  function stopLiveScreen() {
    if (S.displayCleanup) {
      try { S.displayCleanup(); } catch {}
      S.displayCleanup = null;
    }
  }

  function closeModal() {
    S.modal = null;
    stopWizardPolling();
    stopBootLogPolling();
    stopSnapLogPolling();
    stopLiveScreen();
    paintModal();
  }

  function openModal(kind, payload = {}) {
    stopWizardPolling();
    stopLiveScreen();
    S.modal = { kind, ...payload };
    paintModal();
  }

  function mountLiveScreenModal(target) {
    stopLiveScreen();
    const host = document.querySelector('[data-cm-screen-host]');
    if (!host) return;
    const mod = window.XenoComputeDisplay;
    if (!mod || typeof mod.mountComputeDisplayViewer !== 'function') {
      host.innerHTML = '<div class="cm-empty"><b>Display client unavailable</b><p>Reload the page to initialize the 60 fps WebCodecs viewer.</p></div>';
      return;
    }
    const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const handle = mod.mountComputeDisplayViewer(host, {
      getTicket: async () => {
        const r = await api('POST', `/api/compute/machines/${encodeURIComponent(target.id)}/ports/display/ticket` + q(), {});
        if (!r || !r.ok || !r.d?.ticket || !r.d?.path) {
          const err = new Error(said(r, 'Could not open display session'));
          err.status = r?.status || 500;
          throw err;
        }
        return {
          url: `${wsProto}//${window.location.host}${r.d.path}`,
          ticket: r.d.ticket,
        };
      },
      userId: P.user?.id ? String(P.user.id) : 'human',
      fps: 60,
      bitrateKbps: 10000,
      autoClaimOnInteract: true,
    });
    S.displayCleanup = handle.destroy;
  }

  function openWizard() {
    const wss = wsList();
    S.wizard.wsId = S.ws || (wss[0] && wss[0].id) || '';
    S.wizard.initialIds = S.nodes.map((n) => n.nodeId);
    S.wizard.detected = null;
    S.wizard.copied = null;
    S.modal = { kind: 'add-node' };
    paintModal();
    startWizardPolling();
  }

  function startWizardPolling() {
    stopWizardPolling();
    S.wizardTimer = setInterval(async () => {
      if (!S.modal || S.modal.kind !== 'add-node') return stopWizardPolling();
      const targetWs = S.wizard.wsId || S.ws;
      const r = await api('GET', '/api/compute/nodes' + q({}, targetWs)).catch(() => null);
      if (!r || !r.ok) return;
      S.nodes = r.d.nodes || [];
      const fresh = S.nodes.find((n) => n.state === 'online' && !S.wizard.initialIds.includes(n.nodeId));
      if (fresh) {
        S.wizard.detected = fresh;
        load(true);
      } else {
        paintModal();
      }
    }, 3000);
  }

  function stopWizardPolling() {
    if (S.wizardTimer) { clearInterval(S.wizardTimer); S.wizardTimer = null; }
  }

  function wizardInstallCmd() {
    return S.wizard.os === 'windows'
      ? 'irm https://updates.xenostudio.ai/tools/compute-node/install.ps1 | iex'
      : 'curl -fsSL https://updates.xenostudio.ai/tools/compute-node/install.sh | sh';
  }
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  function wizardJoinCmd() {
    const lbl = (S.wizard.label.trim() || 'My RTX GPU').replace(/"/g, '');
    const wf = UUID_RE.test(String(S.wizard.wsId || '')) ? ` --workspace ${S.wizard.wsId}` : '';
    return `xeno-compute-node join --label "${lbl}"${wf}`;
  }

  function paintModal() {
    const root = ensureModalRoot();
    const m = S.modal;
    if (m && m.kind === 'add-node') document.documentElement.dataset.cmDrawer = 'open';
    else delete document.documentElement.dataset.cmDrawer;
    if (!m) { root.innerHTML = ''; return; }
    if (m.kind === 'new-machine') {
      const tier = m.tier || 'cloud';
      const cSizes = cloudSizes();
      const oNodes = onlineNodes();
      const defSize = (awsPoolSizes()[0] && awsPoolSizes()[0].size) || (cSizes[0] && cSizes[0].size) || 'small';
      const sizeVal = m.size || defSize;
      const selDesc = sizeOf(sizeVal);
      const isAws = selDesc?.driver === 'gpu-pool';
      const nodeVal = m.nodeId || (oNodes[0] && oNodes[0].nodeId) || '';
      const osVal = m.os || (sizeVal === 'win-cpu' ? 'windows' : 'linux');
      const idleVal = m.idle || '30';
      root.innerHTML = `<div class="cm-overlay" data-cm-backdrop>
        <form class="cm-modal" data-cm-form="new-machine" data-cm-modal>
          <div class="cm-modal-h"><div><h2>New Compute Machine</h2><p>Launch a Cloud AWS Spot VM or attach a free private Local BYO GPU node.</p></div><button type="button" class="ib" data-cm-close aria-label="Close">${ic('x')}</button></div>
          <div class="cm-modal-b">
            <div class="cm-field"><label>Machine name</label><input class="cm-input" name="name" value="${esc(m.name || '')}" placeholder="e.g. UE5 Build Box or Agent GPU" required maxlength="80"></div>
            <div class="cm-row3">
              <button type="button" class="cm-choice" data-cm-tier="cloud" aria-pressed="${tier === 'cloud'}"><b>Cloud AWS / CPU</b><small>Spot GPU &amp; Studio</small></button>
              <button type="button" class="cm-choice" data-cm-tier="byo" aria-pressed="${tier === 'byo'}"><b>Local BYO GPU</b><small>Free · 0.00 cr/hr</small></button>
              <button type="button" class="cm-choice" data-cm-tier="rent" aria-pressed="false"><b>Rent GPU</b><small>Verified pool</small></button>
            </div>
            ${tier === 'cloud' ? `<div class="cm-field"><label>Machine size</label><select class="cm-select" name="size" data-cm-new-size>${(cSizes.length ? cSizes : S.sizes).map((s) => `<option value="${esc(s.size)}"${s.size === sizeVal ? ' selected' : ''}>${esc(s.size)} — ${esc(sizeLine(s))}</option>`).join('')}</select></div>`
              : `<div class="cm-field"><label>Online Local BYO GPU Node</label>${oNodes.length ? `<select class="cm-select" name="nodeId">${oNodes.map((n) => `<option value="${esc(n.nodeId)}"${n.nodeId === nodeVal ? ' selected' : ''}>${esc(n.label)} (${esc(n.capabilities?.os || 'node')})</option>`).join('')}</select>` : '<div class="cm-note cm-note--row cm-note--warn"><span>No online BYO GPU nodes in this workspace yet.</span><button type="button" class="cm-btn sm primary" data-cm-add-node>Add GPU Node</button></div>'}</div>`}
            <div class="cm-row2">
              <div class="cm-field"><label>OS</label><select class="cm-select" name="os"><option value="windows"${osVal === 'windows' ? ' selected' : ''}>Windows Server 2022</option><option value="linux"${osVal === 'linux' ? ' selected' : ''}>Linux</option></select></div>
              <div class="cm-field"><label>Idle auto-stop</label><select class="cm-select" name="idle">${IDLE_CHOICES.map(([v, l]) => `<option value="${v}"${String(v) === String(idleVal) ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
            </div>
            ${tier === 'cloud' && isAws ? `${readySnapshots().length ? `<div class="cm-field"><label>Prebaked Snapshot / AMI (optional)</label><select class="cm-select" name="snapshotId" data-cm-new-snap><option value="">Base OS AMI (default)</option>${readySnapshots().map((s) => `<option value="${esc(s.snapshotId)}"${m.snapshotId === s.snapshotId ? ' selected' : ''}>${esc(s.blueprintName || s.snapshotId)} · ${esc(s.amiId)}${s.freeGiB != null ? ` (${esc(s.freeGiB)} GiB free)` : ''}</option>`).join('')}</select></div>` : ''}<div class="cm-row2">
              <div class="cm-field"><label>Volume label (optional)</label><input class="cm-input" name="volume" value="${esc(m.volume || '')}" placeholder="e.g. Frontier-Island" maxlength="120"></div>
              <div class="cm-field"><label>Volume pack URL (optional)</label><input class="cm-input" name="volumePackUrl" type="url" value="${esc(m.volumePackUrl || '')}" placeholder="https://…"></div>
            </div>` : ''}
            <div class="cm-field"><label>Purpose (optional)</label><input class="cm-input" name="purpose" value="${esc(m.purpose || '')}" placeholder="What this machine is for" maxlength="500"></div>
          </div>
          <div class="cm-modal-f">
            <button type="button" class="cm-btn ghost" data-cm-close>Cancel</button>
            <button type="submit" class="cm-btn primary" ${tier === 'byo' && !oNodes.length ? 'disabled' : ''}>Create Machine</button>
          </div>
        </form>
      </div>`;
      return;
    }

    if (m.kind === 'launch-wave') {
      const poolSizes = awsPoolSizes();
      const sizeVal = m.size || (poolSizes[0] && poolSizes[0].size) || 'win-cpu';
      const osVal = m.os || (sizeVal === 'win-cpu' ? 'windows' : 'windows');
      const countVal = Math.max(1, Math.min(12, Number(m.count || 4)));
      const idleVal = String(m.idle || '15');
      const desc = sizeOf(sizeVal);
      const estCr = desc?.priced && desc.creditsPerHour != null ? desc.creditsPerHour * countVal : null;
      const last = m.lastResult || null;
      root.innerHTML = `<div class="cm-overlay" data-cm-backdrop>
        <form class="cm-modal" data-cm-form="launch-wave" data-cm-modal>
          <div class="cm-modal-h"><div><h2>Launch Cloud AWS Wave</h2><p>Launch 1 to 12 isolated AWS EC2 Spot VMs in parallel under workspace caps.</p></div><button type="button" class="ib" data-cm-close aria-label="Close">${ic('x')}</button></div>
          <div class="cm-modal-b">
            <div class="cm-row2">
              <div class="cm-field"><label>AWS Spot Size</label><select class="cm-select" name="size" data-cm-wave-size>${(poolSizes.length ? poolSizes : cloudSizes()).map((s) => `<option value="${esc(s.size)}"${s.size === sizeVal ? ' selected' : ''}>${esc(s.size)} — ${esc(s.gpuModel || `${s.vcpus} vCPU Studio`)} · ${s.priced ? esc(cr(s.creditsPerHour)) + '/hr' : 'unpriced'}</option>`).join('')}</select></div>
              <div class="cm-field"><label>OS Image</label><select class="cm-select" name="os"><option value="windows"${osVal === 'windows' ? ' selected' : ''}>Windows Server 2022</option><option value="linux"${osVal === 'linux' ? ' selected' : ''}>Linux</option></select></div>
            </div>
            <div class="cm-row2">
              <div class="cm-field">
                <label>VM Count (1–12)</label>
                <div class="cm-wave-presets">
                  <input class="cm-input" name="count" type="number" min="1" max="12" value="${countVal}" style="width:68px" data-cm-wave-count>
                  ${[1, 4, 8, 12].map((n) => `<button type="button" class="cm-btn sm${countVal === n ? ' primary' : ''}" data-cm-wave-preset="${n}">${n}×</button>`).join('')}
                </div>
              </div>
              <div class="cm-field"><label>Idle auto-terminate</label><select class="cm-select" name="idle"><option value="15"${idleVal === '15' ? ' selected' : ''}>15m idle</option><option value="30"${idleVal === '30' ? ' selected' : ''}>30m idle</option><option value="60"${idleVal === '60' ? ' selected' : ''}>60m idle</option><option value="120"${idleVal === '120' ? ' selected' : ''}>120m idle</option></select></div>
            </div>
            <div class="cm-field"><label>Volume names (optional, comma or newline separated)</label><textarea class="cm-textarea" name="volumes" rows="2" placeholder="Volume-01, Volume-02, Volume-03…">${esc(m.volumes || '')}</textarea></div>
            <div class="cm-field"><label>Prebaked Snapshot / AMI (optional)</label><select class="cm-select" name="snapshotId" data-cm-wave-snap><option value="">Base OS AMI (default)</option>${readySnapshots().map((s) => `<option value="${esc(s.snapshotId)}"${m.snapshotId === s.snapshotId ? ' selected' : ''}>${esc(s.blueprintName || s.snapshotId)} · ${esc(s.amiId)}${s.freeGiB != null ? ` (${esc(s.freeGiB)} GiB free)` : ''}</option>`).join('')}</select></div>
            <div class="cm-field"><label>Shared Volume Pack URL (optional https://)</label><input class="cm-input" name="volumePackUrl" type="url" value="${esc(m.volumePackUrl || '')}" placeholder="https://…"></div>
            <div class="cm-note cm-note--row">
              <span>${countVal} × <strong>${esc(sizeVal)}</strong> (${osVal === 'windows' ? 'Windows Server 2022' : 'Linux'})</span>
              <strong>${estCr != null ? `Est. ${esc(cr(estCr))}/hr` : 'Unpriced (staff rate required)'}</strong>
            </div>
            ${last ? `<div class="cm-wave-results">
              <strong>Wave result: ${esc(last.launchedCount)} launched · ${esc(last.failedCount)} failed</strong>
              ${(last.results || []).map((r) => `<div class="cm-wave-res-row"><span>${esc(r.volume || r.machineId)}</span><span class="${r.ok ? 'cm-val-ok' : 'bad'}">${r.ok ? `running (${esc(r.vm?.instanceType || 'ok')})` : `${esc(r.code || 'failed')}: ${esc(r.error || '')}`}</span></div>`).join('')}
            </div>` : ''}
          </div>
          <div class="cm-modal-f">
            <button type="button" class="cm-btn ghost" data-cm-close>Close</button>
            <button type="submit" class="cm-btn primary" ${S.busyId === 'launch-wave' ? 'disabled' : ''}>${S.busyId === 'launch-wave' ? 'Launching…' : `Launch ${countVal} VM${countVal === 1 ? '' : 's'}`}</button>
          </div>
        </form>
      </div>`;
      return;
    }

    if (m.kind === 'live-screen') {
      const target = m.machine;
      root.innerHTML = `<div class="cm-overlay" data-cm-backdrop>
        <div class="cm-modal cm-modal--screen" data-cm-modal role="dialog" aria-label="Live Screen · ${esc(target.name)}">
          <div class="cm-modal-h">
            <div class="cm-modal-ht">
              <span class="cm-head-ic">${SCREEN_IC}</span>
              <div><h2>Live Screen · ${esc(target.name)}</h2><p class="mono">${esc(target.id)} · ${esc(target.size)} · ${esc(target.os === 'windows' ? 'Windows' : (target.os || 'linux'))}</p></div>
            </div>
            <button type="button" class="ib" data-cm-close aria-label="Close">${ic('x')}</button>
          </div>
          <div class="cm-screen-host" data-cm-screen-host></div>
        </div>
      </div>`;
      return;
    }

    if (m.kind === 'snapshot-log') {
      const snap = m.snapshot;
      const sl = S.snapLog && S.snapLog.snapshotId === snap.snapshotId ? S.snapLog : null;
      root.innerHTML = `<div class="cm-overlay" data-cm-backdrop>
        <div class="cm-modal cm-modal--log" style="max-width:780px" data-cm-modal>
          <div class="cm-modal-h">
            <div>
              <h2>Snapshot Build · ${esc(snap.blueprintName || snap.snapshotId)}</h2>
              <p class="mono">${esc(snap.snapshotId)} · ${esc(snap.state)}${snap.stage && snap.stage !== snap.state ? ` (${esc(snap.stage)})` : ''}${snap.amiId ? ` · ${esc(snap.amiId)}` : ''}${snap.freeGiB != null ? ` · ${esc(snap.freeGiB)} GiB free` : ''}${sl?.bytes != null ? ` · ${esc(bytes(sl.bytes))}` : ''}</p>
            </div>
            <div class="acts">
              ${snap.state === 'building' ? `<button type="button" class="cm-btn sm danger" data-cm-snap-cancel="${esc(snap.snapshotId)}">Cancel Build</button>` : ''}
              <button type="button" class="cm-btn sm ghost" data-cm-snap-log-refresh="${esc(snap.snapshotId)}">Refresh</button>
              <button type="button" class="ib" data-cm-close aria-label="Close">${ic('x')}</button>
            </div>
          </div>
          <pre class="cm-bootlog">${esc(sl?.error ? sl.error : sl?.loading && !sl.log ? 'Loading snapshot build log…' : sl?.available ? (sl.log || '(empty log)') : `Waiting for secret-scrubbed build transcript for ${snap.snapshotId}…`)}</pre>
          <div class="cm-modal-f">
            <span class="cm-sub" style="margin-right:auto">${snap.state === 'building' ? 'Polling every 3s while building' : snap.amiId ? `Ready AMI: ${snap.amiId}` : 'Build finished'}</span>
            <button type="button" class="cm-btn ghost sm" data-cm-close>Close</button>
            ${snap.state === 'ready' && snap.amiId ? `<button type="button" class="cm-btn sm" data-cm-snap-wave="${esc(snap.snapshotId)}">${ic('bolt')}Launch Wave</button><button type="button" class="cm-btn sm primary" data-cm-snap-launch="${esc(snap.snapshotId)}">${ic('play')}Launch Machine</button>` : ''}
          </div>
        </div>
      </div>`;
      return;
    }

    if (m.kind === 'boot-log') {
      const target = m.machine;
      const bl = S.bootLog && S.bootLog.machineId === target.id ? S.bootLog : null;
      root.innerHTML = `<div class="cm-overlay" data-cm-backdrop>
        <div class="cm-modal" style="max-width:740px" data-cm-modal>
          <div class="cm-modal-h">
            <div><h2>Boot Log · ${esc(target.name)}</h2><p class="mono">${esc(target.id)} · ${esc(target.size)}${bl?.bytes != null ? ` · ${esc(bytes(bl.bytes))}` : ''}${bl?.updatedAt ? ` · updated ${esc(rel(bl.updatedAt))}` : ''}</p></div>
            <div class="acts">
              <button type="button" class="cm-btn sm ghost" data-cm-bootlog-refresh="${esc(target.id)}">Refresh</button>
              <button type="button" class="ib" data-cm-close aria-label="Close">${ic('x')}</button>
            </div>
          </div>
          <pre class="cm-bootlog">${esc(bl?.error ? bl.error : bl?.loading && !bl.log ? 'Loading boot log…' : bl?.available ? (bl.log || '(empty log)') : `No boot log uploaded yet for ${target.id}. AWS EC2 instances upload C:\\xeno-boot.log automatically during bootstrap.`)}</pre>
          <div class="cm-modal-f">
            <span class="cm-sub" style="margin-right:auto">Polling every 4s while open</span>
            <button type="button" class="cm-btn primary sm" data-cm-close>Close</button>
          </div>
        </div>
      </div>`;
      return;
    }

    if (m.kind === 'escalate') {
      const target = m.machine;
      const oNodes = onlineNodes();
      const gpuSizes = S.sizes.filter((s) => s.gpuModel || s.size === 'byo');
      const escSize = m.targetSize || (oNodes.length ? 'byo' : (gpuSizes[0]?.size || 'gpu-l4'));
      root.innerHTML = `<div class="cm-overlay" data-cm-backdrop>
        <form class="cm-modal" data-cm-form="escalate" data-cm-modal>
          <div class="cm-modal-h"><div><h2>Escalate · ${esc(target.name)}</h2><p>Upgrade to a Cloud AWS GPU tier or Local BYO node with your home folder preserved.</p></div><button type="button" class="ib" data-cm-close aria-label="Close">${ic('x')}</button></div>
          <div class="cm-modal-b">
            <div class="cm-field"><label>Target tier</label><select class="cm-select" name="targetSize" data-cm-esc-size>
              ${gpuSizes.map((s) => `<option value="${esc(s.size)}"${escSize === s.size ? ' selected' : ''}>${s.size === 'byo' ? 'My Local BYO GPU Node (0.00 cr/hr)' : `Cloud AWS GPU · ${esc(s.size)} — ${esc(s.gpuModel || '')} (${esc(s.gpuVramGb)} GB VRAM)`}</option>`).join('')}
            </select></div>
            ${escSize === 'byo' ? `<div class="cm-field"><label>Target BYO Node</label>${oNodes.length ? `<select class="cm-select" name="targetNodeId">${oNodes.map((n) => `<option value="${esc(n.nodeId)}">${esc(n.label)}</option>`).join('')}</select>` : '<div class="cm-note cm-note--warn">No online BYO nodes available.</div>'}</div>` : ''}
          </div>
          <div class="cm-modal-f">
            <button type="button" class="cm-btn ghost" data-cm-close>Cancel</button>
            <button type="submit" class="cm-btn primary" ${escSize === 'byo' && !oNodes.length ? 'disabled' : ''}>Escalate Now</button>
          </div>
        </form>
      </div>`;
      return;
    }

    if (m.kind === 'rent') {
      const it = m.listing;
      root.innerHTML = `<div class="cm-overlay" data-cm-backdrop>
        <form class="cm-modal" data-cm-form="rent" data-cm-modal>
          <div class="cm-modal-h"><div><h2>Rent &amp; Launch Community GPU</h2><p>Hardware-isolated Linux KVM+VFIO host billed strictly per second.</p></div><button type="button" class="ib" data-cm-close aria-label="Close">${ic('x')}</button></div>
          <div class="cm-modal-b">
            <div class="cm-note">
              <div>
                <strong>${esc(it.gpus.map((g) => g.name).join(' + ') || it.label)}</strong>
                <div class="cm-sub">${esc(it.totalVramGb)} GB VRAM · <strong>${esc(cr(it.rateCreditsPerHour))}/hr</strong> · <span style="color:var(--cm-ok-fg)">KVM+VFIO Isolated</span></div>
              </div>
            </div>
            <div class="cm-field"><label>Machine name</label><input class="cm-input" name="name" value="${esc(`Pool GPU · ${it.label}`)}" required maxlength="80"></div>
            <div class="cm-field"><label>Idle auto-stop</label><select class="cm-select" name="idle">${IDLE_CHOICES.map(([v, l]) => `<option value="${v}"${String(v) === '30' ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
            <p class="cm-sub">1 hour (${esc(cr(it.rateCreditsPerHour))}) is held on start and settled strictly for the exact seconds used when stopped.</p>
          </div>
          <div class="cm-modal-f">
            <button type="button" class="cm-btn ghost" data-cm-close>Cancel</button>
            <button type="submit" class="cm-btn primary">${ic('play')}Rent &amp; Launch</button>
          </div>
        </form>
      </div>`;
      return;
    }

    if (m.kind === 'pool-edit') {
      const l = m.listing;
      const modeVal = m.poolMode || (l.poolMode === 'private' ? 'listed' : l.poolMode);
      const rateVal = m.rate != null ? m.rate : (l.rateCreditsPerHour != null ? String(l.rateCreditsPerHour) : '80');
      const maxHVal = m.maxHours != null ? m.maxHours : String(l.maxSessionHours || 12);
      const regVal = m.region != null ? m.region : (l.region || 'eu-central');
      const netPerHr = Number(rateVal || 0) * (hostPct() / 100);
      root.innerHTML = `<div class="cm-overlay" data-cm-backdrop>
        <form class="cm-modal" data-cm-form="pool-edit" data-cm-modal>
          <div class="cm-modal-h"><div><h2>Pool Listing · ${esc(l.label)}</h2><p>Control marketplace visibility, hourly rate, and session limits.</p></div><button type="button" class="ib" data-cm-close aria-label="Close">${ic('x')}</button></div>
          <div class="cm-modal-b">
            <div class="cm-field"><label>Pool mode</label><select class="cm-select" name="poolMode">
              <option value="listed"${modeVal === 'listed' ? ' selected' : ''}>Listed — Accepting public rentals</option>
              <option value="draining"${modeVal === 'draining' ? ' selected' : ''}>Draining — Finish active rentals, refuse new ones</option>
              <option value="paused"${modeVal === 'paused' ? ' selected' : ''}>Paused — Temporarily hidden from marketplace</option>
              <option value="private"${modeVal === 'private' ? ' selected' : ''}>Private — Workspace only (0 cr/hr)</option>
            </select></div>
            <div class="cm-row2">
              <div class="cm-field"><label>Hourly rate (credits/hr)</label><input class="cm-input" name="creditsPerHour" type="number" min="1" max="5000" step="0.5" value="${esc(rateVal)}" required data-cm-pool-rate></div>
              <div class="cm-field"><label>Max session (hours)</label><input class="cm-input" name="maxSessionHours" type="number" min="1" max="168" value="${esc(maxHVal)}" required></div>
            </div>
            <div class="cm-field"><label>Region label</label><input class="cm-input" name="region" value="${esc(regVal)}" placeholder="eu-central, us-east"></div>
            <div class="cm-note">You earn <strong style="color:var(--cm-ok-fg)">${hostPct()}%</strong> of settled charges (<strong data-cm-net-preview>${esc(cr(netPerHr))}/hr</strong>) in XENO Credits.</div>
          </div>
          <div class="cm-modal-f">
            <button type="button" class="cm-btn ghost" data-cm-close>Cancel</button>
            <button type="submit" class="cm-btn primary">Save Listing</button>
          </div>
        </form>
      </div>`;
      return;
    }

    if (m.kind === 'caps') {
      const wsCap = S.caps.find((c) => c.scope === 'workspace');
      root.innerHTML = `<div class="cm-overlay" data-cm-backdrop>
        <form class="cm-modal" data-cm-form="caps" data-cm-modal>
          <div class="cm-modal-h"><div><h2>Workspace Compute Caps</h2><p>Caps refuse new starts or larger sizes without silently killing active work.</p></div><button type="button" class="ib" data-cm-close aria-label="Close">${ic('x')}</button></div>
          <div class="cm-modal-b">
            <div class="cm-field"><label>Max concurrent machines (blank = unlimited)</label><input class="cm-input" name="maxMachines" type="number" min="0" value="${wsCap?.maxMachines != null ? esc(wsCap.maxMachines) : ''}" placeholder="Unlimited"></div>
            <div class="cm-field"><label>Max machine size</label><select class="cm-select" name="maxSize"><option value="">Any size</option>${S.sizes.map((s) => `<option value="${esc(s.size)}"${wsCap?.maxSize === s.size ? ' selected' : ''}>${esc(s.size)}</option>`).join('')}</select></div>
            <div class="cm-field"><label>Monthly compute credit budget (blank = unlimited)</label><input class="cm-input" name="monthlyCredits" type="number" min="0" step="0.01" value="${wsCap?.monthlyCredits != null ? esc(wsCap.monthlyCredits) : ''}" placeholder="Unlimited"></div>
          </div>
          <div class="cm-modal-f">
            <button type="button" class="cm-btn ghost" data-cm-close>Cancel</button>
            <button type="submit" class="cm-btn primary">Save Caps</button>
          </div>
        </form>
      </div>`;
      return;
    }

    if (m.kind === 'add-node') {
      const wss = wsList();
      const w = S.wizard;
      const inst = wizardInstallCmd();
      const join = wizardJoinCmd();
      const qual = 'xeno-compute-node qualify && xeno-compute-node pool list --rate 80';
      const activeWsName = (wss.find((x) => x.id === w.wsId) || wsCurrent() || { name: 'your workspace' }).name;
      const guideHref = `${window.XENO_ADDR?.product ? window.XENO_ADDR.workspaceOrigin : ''}/docs/compute/byo-gpu-nodes`;
      const proxmoxGuideHref = `${guideHref}#proxmox-ve--dedicated-gpu-vm-setup`;
      const isProxmox = w.os === 'proxmox';
      const isWin = w.os === 'windows';
      const stepInstall = isProxmox ? '2' : '1';
      const stepJoin = isProxmox ? '3' : '2';
      const osTag = isWin ? 'PowerShell' : isProxmox ? 'Ubuntu 24.04 VM' : 'Linux CLI';
      const bar1 = w.detected ? 'done' : w.copied ? 'done' : 'now';
      const bar2 = w.detected ? 'done' : w.copied ? 'now' : '';
      const bar3 = w.detected ? 'done' : '';
      const progLbl = w.detected ? 'Online' : w.copied ? 'Waiting for join' : '3 steps';
      root.innerHTML = `<div class="cm-overlay drawer" data-cm-backdrop>
        <div class="cm-drawer" data-cm-wizard data-cm-modal role="dialog" aria-label="Add GPU Node">
          <div class="cm-modal-h has-prog">
            <div class="cm-modal-hrow">
              <div class="cm-modal-ht">
                <span class="cm-head-ic">${ic('hub')}</span>
                <div><h2>Add GPU Node</h2><p>Enroll via outbound WSS in ~60s · no open firewall ports</p></div>
              </div>
              <button type="button" class="ib" data-cm-close aria-label="Close">${ic('x')}</button>
            </div>
            <div class="cm-prog-row">
              <div class="cm-prog-bars" aria-hidden="true"><i class="${bar1}"></i><i class="${bar2}"></i><i class="${bar3}"></i></div>
              <span class="cm-prog-lbl ${w.detected ? 'ok' : ''}">${esc(progLbl)}</span>
            </div>
          </div>
          <div class="cm-modal-b">
            <section class="cm-step">
              <div class="cm-step-h">
                <span class="cm-step-num primary">1</span>
                <span class="cm-step-title">Target &amp; Host Environment</span>
                <span class="cm-step-tag">${esc(activeWsName)}</span>
              </div>
              <div class="cm-step-b">
                <div class="cm-row2">
                  <div class="cm-field">
                    <label>Workspace</label>
                    <select class="cm-select" data-cm-wiz-ws>
                      ${wss.length ? wss.map((x) => `<option value="${esc(x.id)}"${x.id === w.wsId ? ' selected' : ''}>${esc(x.name)}</option>`).join('') : '<option value="">Personal workspace</option>'}
                    </select>
                  </div>
                  <div class="cm-field">
                    <label>Node label</label>
                    <input class="cm-input" data-cm-wiz-label value="${esc(w.label)}" placeholder="My RTX 4090">
                  </div>
                </div>
                <div class="cm-field">
                  <label>Host Environment</label>
                  <div class="cm-os-grid">
                    ${WIZARD_OS.map(([id, lbl, sub]) => `<button type="button" class="cm-choice" data-cm-wiz-os="${id}" aria-pressed="${w.os === id}"><b>${esc(lbl)}</b><small>${esc(sub)}</small></button>`).join('')}
                  </div>
                </div>
              </div>
            </section>

            <section class="cm-step">
              <div class="cm-step-h">
                <span class="cm-step-num">2</span>
                <span class="cm-step-title">Install &amp; Enroll CLI</span>
                <span class="cm-step-tag">${esc(osTag)}</span>
              </div>
              <div class="cm-step-b">
                ${isProxmox ? `<div class="cm-note cm-note--warn" data-cm-proxmox-warn>
                  <strong>1. Recommended: Create a dedicated Ubuntu 24.04 VM</strong> (<code>q35</code>, <code>cpu: host</code>, VFIO GPU passthrough + NVIDIA driver) — do not run <code>xeno-compute-node join</code> on the Proxmox VE hypervisor host.
                  <div style="margin-top:6px"><a class="cm-inline-link" data-cm-proxmox-docs href="${esc(proxmoxGuideHref)}" target="_blank" rel="noopener">Read the 4-step Proxmox VE Dedicated GPU VM Setup guide ${ic('open')}</a></div>
                </div>` : ''}
                <div class="cm-field">
                  <label>${stepInstall}. Install the XENO Compute Node CLI ${isWin ? '(PowerShell)' : isProxmox ? 'inside the Ubuntu VM (SHA-256 verified)' : '(SHA-256 verified)'}</label>
                  <div class="cm-cmd"><code data-cm-install-cmd>${esc(inst)}</code><button type="button" class="cm-btn ghost sm" data-cm-copy="install">${w.copied === 'install' ? 'Copied' : 'Copy'}</button></div>
                </div>
                <div class="cm-field">
                  <label>${stepJoin}. Enroll &amp; connect to ${esc(activeWsName)}</label>
                  <div class="cm-cmd"><code data-cm-join-cmd>${esc(join)}</code><button type="button" class="cm-btn ghost sm" data-cm-copy="join">${w.copied === 'join' ? 'Copied' : 'Copy'}</button></div>
                  <p class="cm-sub">Opens browser device sign-in (${esc(P.user?.email || 'your XENO account')}), probes GPUs &amp; NVENC codecs, generates an Ed25519 node keypair, and connects outbound WSS.</p>
                </div>
              </div>
            </section>

            <section class="cm-step">
              <div class="cm-step-h">
                <span class="cm-step-num">3</span>
                <span class="cm-step-title">${isWin ? 'Private Workspace Access' : 'Mode &amp; Public Pool Share'}</span>
                <span class="cm-step-tag ${isWin ? '' : 'ok'}">${isWin ? '0 cr/hr' : `${hostPct()}% to host`}</span>
              </div>
              <div class="cm-step-b">
                ${isWin ? `<div class="cm-facts">
                  <div><small>Access mode</small><b>Private Workspace</b></div>
                  <div><small>Workspace rate</small><b class="ok">0 credits/hr</b></div>
                </div>
                <div class="cm-note">Windows RTX desktops run in <strong>Private Workspace mode (0 credits/hr)</strong> with GPU-direct DXGI + NVENC display streaming. They are never listed on the public rental pool.</div>`
                : `<div class="cm-facts">
                  <div><small>Isolation class</small><b>KVM + IOMMU + VFIO</b></div>
                  <div><small>Public pool share</small><b class="ok">${hostPct()}% to host</b></div>
                </div>
                <div class="cm-note cm-note--ok">
                  <strong>Optional: Qualify for Public Rental Pool (earn ${hostPct()}%)</strong>
                  <div class="cm-sub" style="color:inherit;opacity:.85">Verify Linux KVM + IOMMU + VFIO PCI passthrough, then list right from Host Earnings or CLI:</div>
                  <div class="cm-cmd" style="margin-top:8px"><code>${esc(qual)}</code><button type="button" class="cm-btn ghost sm" data-cm-copy="qualify">${w.copied === 'qualify' ? 'Copied' : 'Copy'}</button></div>
                </div>`}
              </div>
            </section>
          </div>
          <div class="cm-drawer-dock">
            <div class="cm-poll ${w.detected ? 'ok' : ''}">
              ${w.detected ? `${ic('check')}<div class="cm-poll-txt"><em>Node online</em><span><strong>${esc(w.detected.label)}</strong> detected automatically — ready for machines right now.</span></div>`
                : `<span class="cm-spin"></span><div class="cm-poll-txt"><em>Live pairing · polling every 3s</em><span>Listening for a new online node in ${esc(activeWsName)}…</span></div>`}
            </div>
            <div class="cm-drawer-dock-btns">
              <a class="cm-btn ghost sm" href="${esc(guideHref)}" target="_blank" rel="noopener">Full setup guide ${ic('open')}</a>
              <button type="button" class="cm-btn primary sm" data-cm-close>Done</button>
            </div>
          </div>
        </div>
      </div>`;
    }
  }

  // ---- Event Delegation ----
  document.addEventListener('click', async (e) => {
    // Modal / drawer backdrop or close
    if (e.target.matches('[data-cm-backdrop]') || e.target.closest('[data-cm-close]')) {
      e.preventDefault(); e.stopPropagation();
      return closeModal();
    }
    const t = e.target.closest('[data-cm-reload],[data-cm-add],[data-cm-wave],[data-cm-wave-preset],[data-cm-screen],[data-cm-bootlog],[data-cm-bootlog-refresh],[data-cm-add-node],[data-cm-intro],[data-cm-guide],[data-cm-cap],[data-cm-view-go],[data-cm-open],[data-cm-start],[data-cm-stop],[data-cm-delete],[data-cm-agent-run],[data-cm-row-start],[data-cm-row-stop],[data-cm-row-del],[data-cm-escalate],[data-cm-node-revoke],[data-cm-pool-edit],[data-cm-pool-mode],[data-cm-rent],[data-cm-apply-rent],[data-cm-clear-rent],[data-cm-clear-mq],[data-cm-stripe-info],[data-cm-tier],[data-cm-wiz-os],[data-cm-copy],[data-cm-bp-tpl],[data-cm-bp-select],[data-cm-bp-new],[data-cm-bp-save],[data-cm-bp-build],[data-cm-bp-del],[data-cm-snap-log],[data-cm-snap-log-refresh],[data-cm-snap-cancel],[data-cm-snap-launch],[data-cm-snap-wave],[data-cm-sec-rotate],[data-cm-sec-del],[data-cm-git-reset]');
    if (!t) return;
    // Global triggers allowed from rail, sidebar, topbar, main, or modal
    const isGlobalTrigger = 'cmAdd' in t.dataset || 'cmWave' in t.dataset || 'cmAddNode' in t.dataset || 'cmClose' in t.dataset || 'cmIntro' in t.dataset || 'cmGuide' in t.dataset || 'cmBpSave' in t.dataset || 'cmBpBuild' in t.dataset || 'cmBpNew' in t.dataset;
    if (!isGlobalTrigger && !(t.closest('[data-cm-page]') || t.closest('#main .topbar') || t.closest('[data-cm-modal]'))) return;
    e.preventDefault(); e.stopPropagation();

    const d = t.dataset;
    const mid = S.machine && S.machine.id;

    if ('cmReload' in d) return load(true);
    if ('cmBilling' in d) return window.open('/overview/billing', '_blank', 'noopener');
    if ('cmIntro' in d) { closeModal(); return window.XENO_ONBOARDING?.openIntro?.('compute', 'overview'); }
    if ('cmGuide' in d) { closeModal(); return window.XENO_ONBOARDING?.openGuide?.('compute', 0); }
    if ('cmAdd' in d) return openModal('new-machine', { tier: 'cloud' });
    if ('cmWave' in d) return openModal('launch-wave', { size: (awsPoolSizes()[0] && awsPoolSizes()[0].size) || 'win-cpu', os: 'windows', count: 4, idle: '15' });
    if (d.cmWavePreset && S.modal?.kind === 'launch-wave') {
      const form = t.closest('form');
      if (form) {
        S.modal.size = form.querySelector('[name="size"]')?.value || S.modal.size;
        S.modal.os = form.querySelector('[name="os"]')?.value || S.modal.os;
        S.modal.idle = form.querySelector('[name="idle"]')?.value || S.modal.idle;
        S.modal.volumes = form.querySelector('[name="volumes"]')?.value ?? S.modal.volumes;
        S.modal.volumePackUrl = form.querySelector('[name="volumePackUrl"]')?.value ?? S.modal.volumePackUrl;
      }
      S.modal.count = Number(d.cmWavePreset);
      return paintModal();
    }
    if (d.cmScreen) {
      const target = S.machines.find((x) => x.id === d.cmScreen) || S.machine;
      if (target) {
        openModal('live-screen', { machine: target });
        mountLiveScreenModal(target);
      }
      return;
    }
    if (d.cmBootlog) {
      const target = S.machines.find((x) => x.id === d.cmBootlog) || S.machine;
      if (target) {
        openModal('boot-log', { machine: target });
        loadBootLog(target.id, false);
        startBootLogPolling(target.id);
      }
      return;
    }
    if (d.cmBootlogRefresh) return loadBootLog(d.cmBootlogRefresh, false);
    // Layer 2: Blueprints, Snapshots, Secrets & Git Author actions
    if (d.cmBpTpl) {
      const tpl = S.blueprintTemplates.find((x) => x.id === d.cmBpTpl);
      if (tpl) { S.bpSelectedId = null; S.bpName = tpl.name; S.bpYaml = tpl.yaml; paint(); }
      return;
    }
    if (d.cmBpNew !== undefined) {
      S.bpSelectedId = null;
      S.bpName = '';
      if (S.blueprintTemplates[0]) S.bpYaml = S.blueprintTemplates[0].yaml;
      return paint();
    }
    if (d.cmBpDel) {
      const b = S.blueprints.find((x) => x.id === d.cmBpDel);
      if (!window.confirm(`Delete blueprint "${b?.name || d.cmBpDel}"? Existing snapshots stay in history.`)) return;
      if (await act('DELETE', `/api/compute/blueprints/${encodeURIComponent(d.cmBpDel)}` + q(), undefined, `Deleted blueprint ${b?.name || ''}`, d.cmBpDel)) {
        if (S.bpSelectedId === d.cmBpDel) { S.bpSelectedId = null; S.bpName = ''; }
        load(true);
      }
      return;
    }
    if (d.cmBpSelect) {
      const b = S.blueprints.find((x) => x.id === d.cmBpSelect);
      if (b) { S.bpSelectedId = b.id; S.bpName = b.name; S.bpYaml = b.yaml; paint(); }
      return;
    }
    if ('cmBpSave' in d || 'cmBpBuild' in d) {
      const andBuild = 'cmBpBuild' in d;
      if (!S.bpYaml.trim()) return toast('Blueprint YAML cannot be empty.');
      const method = S.bpSelectedId ? 'PUT' : 'POST';
      const path = S.bpSelectedId ? `/api/compute/blueprints/${encodeURIComponent(S.bpSelectedId)}` + q() : '/api/compute/blueprints' + q();
      const saved = await act(method, path, { name: S.bpName.trim() || undefined, yaml: S.bpYaml }, andBuild ? null : 'Blueprint saved', andBuild ? 'build-snapshot' : 'save-blueprint');
      if (!saved || !saved.blueprint) return;
      S.bpSelectedId = saved.blueprint.id;
      S.bpName = saved.blueprint.name;
      if (andBuild) {
        const built = await act('POST', '/api/compute/snapshots/build' + q(), { blueprintId: saved.blueprint.id }, `Snapshot build started for ${saved.blueprint.name}`, 'build-snapshot');
        if (built && built.snapshot) {
          openModal('snapshot-log', { snapshot: built.snapshot });
          loadSnapshotLog(built.snapshot.snapshotId, false);
          startSnapLogPolling(built.snapshot.snapshotId);
        }
      }
      await load(true);
      return;
    }
    if (d.cmSnapLog) {
      const snap = S.snapshots.find((x) => x.snapshotId === d.cmSnapLog);
      if (snap) {
        openModal('snapshot-log', { snapshot: snap });
        loadSnapshotLog(snap.snapshotId, false);
        if (snap.state === 'building') startSnapLogPolling(snap.snapshotId);
      }
      return;
    }
    if (d.cmSnapLogRefresh) return loadSnapshotLog(d.cmSnapLogRefresh, false);
    if (d.cmSnapCancel) {
      if (!window.confirm(`Cancel snapshot build ${d.cmSnapCancel}? The builder EC2 instance will terminate immediately.`)) return;
      const r = await act('POST', `/api/compute/snapshots/${encodeURIComponent(d.cmSnapCancel)}/cancel` + q(), {}, `Cancelled snapshot ${d.cmSnapCancel}`, d.cmSnapCancel);
      if (r && r.snapshot) {
        if (S.modal?.kind === 'snapshot-log' && S.modal.snapshot?.snapshotId === r.snapshot.snapshotId) S.modal.snapshot = r.snapshot;
        await load(true);
      }
      return;
    }
    if (d.cmSnapLaunch) {
      const snap = S.snapshots.find((x) => x.snapshotId === d.cmSnapLaunch);
      if (snap) {
        openModal('new-machine', {
          tier: 'cloud',
          size: snap.size || (awsPoolSizes()[0] && awsPoolSizes()[0].size) || 'gpu-l4',
          os: snap.os || 'windows',
          snapshotId: snap.snapshotId,
          name: `${snap.blueprintName || 'Snapshot'} VM`,
        });
      }
      return;
    }
    if (d.cmSnapWave) {
      const snap = S.snapshots.find((x) => x.snapshotId === d.cmSnapWave);
      if (snap) {
        openModal('launch-wave', {
          size: snap.size || (awsPoolSizes()[0] && awsPoolSizes()[0].size) || 'gpu-l4',
          os: snap.os || 'windows',
          snapshotId: snap.snapshotId,
          count: 4,
          idle: '15',
        });
      }
      return;
    }
    if (d.cmSecRotate) {
      const sec = S.secrets.find((x) => x.name === d.cmSecRotate);
      S.secRotateName = d.cmSecRotate;
      S.secRotateDesc = sec?.description || '';
      paint();
      const pw = document.querySelector('[data-cm-form="save-secret"] input[name="value"]');
      if (pw) pw.focus();
      return;
    }
    if (d.cmSecDel) {
      if (!window.confirm(`Delete workspace secret "${d.cmSecDel}"?`)) return;
      if (await act('DELETE', `/api/compute/secrets/${encodeURIComponent(d.cmSecDel)}` + q(), undefined, `Deleted secret ${d.cmSecDel}`, `sec-${d.cmSecDel}`)) load(true);
      return;
    }
    if ('cmGitReset' in d) {
      const r = await act('PUT', '/api/compute/git-author', { name: null, email: null }, 'Reset Git author to account default', 'save-git-author');
      if (r && r.gitAuthor) { S.gitAuthor = r.gitAuthor; paint(); }
      return;
    }
    if ('cmAddNode' in d) return openWizard();
    if ('cmCap' in d) return openModal('caps');
    if (d.cmViewGo) {
      if (d.cmViewGo === 'usage') S.usage = null;
      return goItem(d.cmViewGo);
    }
    if (d.cmOpen) return goItem('machines/' + d.cmOpen);
    if ('cmClearMq' in d) { S.qMachine = ''; return paint(); }
    if ('cmApplyRent' in d) return loadPoolListings();
    if ('cmClearRent' in d) { S.fGpu = ''; S.fMinVram = ''; S.fMaxRate = ''; S.fRegion = ''; return loadPoolListings(); }
    if ('cmStripeInfo' in d) return toast(`XENO Credits payout is active now (${hostPct()}% host share). Cash EUR/USD payouts via Stripe Connect Express are planned next.`);

    // New machine tier switcher
    if (d.cmTier && S.modal?.kind === 'new-machine') {
      if (d.cmTier === 'rent') { closeModal(); return goItem('rent'); }
      const form = t.closest('form');
      S.modal.name = form?.querySelector('[name="name"]')?.value || S.modal.name || '';
      S.modal.purpose = form?.querySelector('[name="purpose"]')?.value || S.modal.purpose || '';
      S.modal.tier = d.cmTier;
      return paintModal();
    }

    // Wizard OS & copy
    if (d.cmWizOs) { S.wizard.os = d.cmWizOs; return paintModal(); }
    if (d.cmCopy) {
      const text = d.cmCopy === 'install' ? wizardInstallCmd() : d.cmCopy === 'join' ? wizardJoinCmd() : 'xeno-compute-node qualify && xeno-compute-node pool list --rate 80';
      try { await navigator.clipboard?.writeText(text); } catch {}
      S.wizard.copied = d.cmCopy;
      toast('Command copied');
      paintModal();
      setTimeout(() => { if (S.wizard.copied === d.cmCopy) { S.wizard.copied = null; paintModal(); } }, 1600);
      return;
    }

    // Row actions on Machines table
    if (d.cmRowStart) {
      if (await act('POST', `/api/compute/machines/${encodeURIComponent(d.cmRowStart)}/start` + q(), {}, 'Started machine', d.cmRowStart)) load(true);
      return;
    }
    if (d.cmRowStop) {
      if (await act('POST', `/api/compute/machines/${encodeURIComponent(d.cmRowStop)}/stop` + q(), {}, 'Stopped machine and settled billing', d.cmRowStop)) load(true);
      return;
    }
    if (d.cmRowDel) {
      const target = S.machines.find((x) => x.id === d.cmRowDel);
      if (!window.confirm(`Delete "${target?.name || d.cmRowDel}"? The machine and its disk are removed for good.`)) return;
      if (await act('DELETE', `/api/compute/machines/${encodeURIComponent(d.cmRowDel)}` + q(), undefined, 'Deleted machine', d.cmRowDel)) load(true);
      return;
    }
    if (d.cmEscalate) {
      const target = S.machines.find((x) => x.id === d.cmEscalate) || S.machine;
      if (target) openModal('escalate', { machine: target, targetSize: onlineNodes().length ? 'byo' : 'gpu-l4' });
      return;
    }

    // Machine detail actions
    if ('cmStart' in d && mid) { if (await act('POST', `/api/compute/machines/${encodeURIComponent(mid)}/start` + q(), {}, 'Started', mid)) { S.machineId = null; load(true); } return; }
    if ('cmStop' in d && mid) { if (await act('POST', `/api/compute/machines/${encodeURIComponent(mid)}/stop` + q(), {}, 'Stopped', mid)) { S.machineId = null; load(true); } return; }
    if ('cmDelete' in d && mid) {
      if (!window.confirm(`Delete "${S.machine.name}"? The machine and its disk are removed for good.`)) return;
      if (await act('DELETE', `/api/compute/machines/${encodeURIComponent(mid)}` + q(), undefined, 'Deleted', mid)) { await load(true); goItem('machines'); }
      return;
    }
    if ('cmAgentRun' in d && mid) {
      const form = t.closest('[data-cm-agent-form]');
      const prompt = form.querySelector('[data-cm-agent-prompt]').value.trim();
      const access = form.querySelector('[data-cm-agent-access]').value;
      const commands = form.querySelector('[data-cm-agent-commands]').value.split('\n').map((x) => x.trim()).filter(Boolean);
      if (!prompt) return toast('Say what the agent should do.');
      if (access === 'full' && !window.confirm('Full access turns off every permission check for this task. Continue?')) return;
      S.agentResult = { machine: mid, r: { running: true } };
      paint();
      const r = await act('POST', `/api/compute/machines/${encodeURIComponent(mid)}/agent-tasks` + q(), { prompt, access, ...(access === 'listed' ? { commands } : {}), folder: form.querySelector('[data-cm-agent-folder]').value.trim() || 'work' }, null);
      S.agentResult = r ? { machine: mid, r: r.result } : null;
      S.machineId = null;
      load(true);
      return;
    }

    // Node & Pool actions
    if (d.cmNodeRevoke) {
      const node = S.nodes.find((x) => x.nodeId === d.cmNodeRevoke);
      if (!window.confirm(`Revoke "${node?.label || d.cmNodeRevoke}"? Active sessions on this node will terminate immediately.`)) return;
      if (await act('DELETE', `/api/compute/nodes/${encodeURIComponent(d.cmNodeRevoke)}` + q(), undefined, `Revoked node ${node?.label || ''}`, d.cmNodeRevoke)) load(true);
      return;
    }
    if (d.cmPoolEdit) {
      const listing = listingByNode(d.cmPoolEdit);
      if (listing) openModal('pool-edit', { listing, poolMode: d.cmDefaultMode || (listing.poolMode === 'private' ? 'listed' : listing.poolMode) });
      return;
    }
    if (d.cmPoolMode) {
      const listing = listingByNode(d.cmPoolMode);
      if (!listing) return;
      const payload = { workspace: listing.workspaceId, poolMode: d.cmNextMode, ...(listing.rateCreditsPerHour != null ? { creditsPerHour: listing.rateCreditsPerHour } : {}) };
      if (await act('PUT', `/api/compute/pool/nodes/${encodeURIComponent(listing.nodeId)}`, payload, `${listing.label} is now "${d.cmNextMode}".`, listing.nodeId)) load(true);
      return;
    }
    if (d.cmRent) {
      const listing = S.poolListings.find((x) => x.listingId === d.cmRent);
      if (listing) openModal('rent', { listing });
    }
  }, true);

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.matches('[data-cm-q-machine]')) {
      S.qMachine = t.value;
      const pos = t.selectionStart;
      paint();
      const again = document.querySelector('[data-cm-q-machine]');
      if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch {} }
      return;
    }
    if (t.matches('[data-cm-f-gpu]')) { S.fGpu = t.value; return; }
    if (t.matches('[data-cm-f-rate]')) { S.fMaxRate = t.value; return; }
    if (t.matches('[data-cm-f-region]')) { S.fRegion = t.value; return; }
    if (t.matches('[data-cm-wiz-label]')) {
      S.wizard.label = t.value;
      const cmd = document.querySelector('[data-cm-join-cmd]');
      if (cmd) cmd.textContent = wizardJoinCmd();
      return;
    }
    if (t.matches('[data-cm-bp-yaml]')) { S.bpYaml = t.value; return; }
    if (t.matches('[data-cm-bp-name]')) { S.bpName = t.value; return; }
    if (t.matches('[data-cm-sec-name]')) {
      const clean = t.value.toUpperCase().replace(/[^A-Z0-9_]/g, '');
      if (clean !== t.value) t.value = clean;
      S.secRotateName = clean;
      return;
    }
    if (t.matches('[data-cm-pool-rate]')) {
      const prev = document.querySelector('[data-cm-net-preview]');
      if (prev) prev.textContent = `${cr(Number(t.value || 0) * (hostPct() / 100))}/hr`;
    }
  });

  document.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.matches('[data-cm-f-vram]')) { S.fMinVram = t.value; return loadPoolListings(); }
    if (t.matches('[data-cm-wiz-ws]')) { S.wizard.wsId = t.value; return paintModal(); }
    if (t.matches('[data-cm-new-size]') && S.modal?.kind === 'new-machine') {
      const form = t.closest('form');
      S.modal.name = form?.querySelector('[name="name"]')?.value || S.modal.name || '';
      S.modal.purpose = form?.querySelector('[name="purpose"]')?.value || S.modal.purpose || '';
      S.modal.size = t.value;
      if (t.value === 'win-cpu') S.modal.os = 'windows';
      return paintModal();
    }
    if (t.matches('[data-cm-wave-size],[data-cm-wave-count]') && S.modal?.kind === 'launch-wave') {
      const form = t.closest('form');
      S.modal.size = form?.querySelector('[name="size"]')?.value || S.modal.size;
      S.modal.os = form?.querySelector('[name="os"]')?.value || S.modal.os;
      S.modal.count = Math.max(1, Math.min(12, Number(form?.querySelector('[name="count"]')?.value || S.modal.count || 4)));
      S.modal.idle = form?.querySelector('[name="idle"]')?.value || S.modal.idle;
      S.modal.volumes = form?.querySelector('[name="volumes"]')?.value ?? S.modal.volumes;
      S.modal.volumePackUrl = form?.querySelector('[name="volumePackUrl"]')?.value ?? S.modal.volumePackUrl;
      return paintModal();
    }
    if (t.matches('[data-cm-new-snap]') && S.modal?.kind === 'new-machine') {
      const snap = readySnapshots().find((s) => s.snapshotId === t.value);
      S.modal.snapshotId = t.value;
      if (snap?.os) S.modal.os = snap.os;
      if (snap?.size) S.modal.size = snap.size;
      return paintModal();
    }
    if (t.matches('[data-cm-wave-snap]') && S.modal?.kind === 'launch-wave') {
      const snap = readySnapshots().find((s) => s.snapshotId === t.value);
      S.modal.snapshotId = t.value;
      if (snap?.os) S.modal.os = snap.os;
      if (snap?.size) S.modal.size = snap.size;
      return paintModal();
    }
    if (t.matches('[data-cm-esc-size]') && S.modal?.kind === 'escalate') { S.modal.targetSize = t.value; return paintModal(); }
    if (t.matches('[data-cm-idle]') && S.machine) {
      const v = t.value === 'never' ? null : Number(t.value);
      if (await act('PUT', `/api/compute/machines/${encodeURIComponent(S.machine.id)}/idle-stop` + q(), { idleStopMinutes: v }, v == null ? 'Auto-stop disabled' : 'Idle stop saved')) { S.machineId = null; load(true); }
      return;
    }
    if (t.matches('[data-cm-idle-row]')) {
      const id = t.dataset.cmIdleRow;
      const v = t.value === 'never' ? null : Number(t.value);
      if (await act('PUT', `/api/compute/machines/${encodeURIComponent(id)}/idle-stop` + q(), { idleStopMinutes: v }, 'Idle stop saved', id)) load(true);
    }
  });

  document.addEventListener('submit', async (e) => {
    const form = e.target.closest('[data-cm-form]');
    if (!form) return;
    e.preventDefault(); e.stopPropagation();
    const kind = form.dataset.cmForm;
    const fd = new FormData(form);
    const val = (k) => String(fd.get(k) ?? '').trim();

    if (kind === 'new-machine') {
      const tier = S.modal?.tier || 'cloud';
      const idle = val('idle') === 'never' ? null : Number(val('idle'));
      const chosenSize = val('size') || 'small';
      const chosenOs = val('os') || (chosenSize === 'win-cpu' ? 'windows' : 'linux');
      const payload = tier === 'byo'
        ? { name: val('name') || 'BYO GPU Machine', size: 'byo', nodeId: val('nodeId') || onlineNodes()[0]?.nodeId, os: chosenOs, idleStopMinutes: idle, purpose: val('purpose') || undefined, idempotencyKey: `ui-${Date.now()}` }
        : {
            name: val('name') || `${chosenSize} machine`,
            size: chosenSize,
            os: chosenOs,
            ...(val('volume') ? { volume: val('volume') } : {}),
            ...(val('volumePackUrl') ? { volumePackUrl: val('volumePackUrl') } : {}),
            ...(val('snapshotId') ? { snapshotId: val('snapshotId') } : {}),
            idleStopMinutes: idle,
            purpose: val('purpose') || undefined,
            idempotencyKey: `ui-${Date.now()}`,
          };
      const r = await act('POST', '/api/compute/machines' + q(), payload, 'Machine created');
      if (r && r.machine) { closeModal(); await load(true); goItem('machines/' + r.machine.id); }
      return;
    }
    if (kind === 'launch-wave') {
      const count = Math.max(1, Math.min(12, Math.trunc(Number(val('count')) || 1)));
      const sz = val('size') || 'win-cpu';
      const os = val('os') || 'windows';
      const idleMin = Math.max(5, Math.min(1440, Math.trunc(Number(val('idle')) || 15)));
      const vols = val('volumes').split(/[\r\n,]+/).map((s) => s.trim()).filter(Boolean);
      const packUrl = val('volumePackUrl');
      const snapId = val('snapshotId');
      const specs = Array.from({ length: count }, (_, idx) => {
        const vol = vols[idx] || `Volume-${String(idx + 1).padStart(2, '0')}`;
        return {
          name: `${vol} · ${sz}`,
          size: sz,
          os,
          volume: vol,
          ...(packUrl ? { volumePackUrl: packUrl } : {}),
          ...(snapId ? { snapshotId: snapId } : {}),
          idleShutdownMinutes: idleMin,
        };
      });
      const r = await act('POST', '/api/compute/waves' + q(), { ...(snapId ? { snapshotId: snapId } : {}), idleShutdownMinutes: idleMin, machines: specs }, null, 'launch-wave');
      if (r && r.wave) {
        if (S.modal && S.modal.kind === 'launch-wave') { S.modal.lastResult = r.wave; }
        toast(`Wave launched ${r.wave.launchedCount}/${r.wave.requested} Cloud AWS VM(s)`);
        await load(true);
      }
      return;
    }
    if (kind === 'escalate' && S.modal?.machine) {
      const targetSize = val('targetSize');
      const payload = { targetSize, ...(targetSize === 'byo' ? { targetNodeId: val('targetNodeId') || onlineNodes()[0]?.nodeId } : {}) };
      const r = await act('POST', `/api/compute/machines/${encodeURIComponent(S.modal.machine.id)}/escalate` + q(), payload, 'Machine escalated');
      if (r) { closeModal(); load(true); }
      return;
    }
    if (kind === 'rent' && S.modal?.listing) {
      const idle = val('idle') === 'never' ? null : Number(val('idle'));
      const r = await act('POST', `/api/compute/pool/listings/${encodeURIComponent(S.modal.listing.listingId)}/rent`, { name: val('name') || `Pool GPU · ${S.modal.listing.label}`, idleStopMinutes: idle }, 'Rented & launched community GPU');
      if (r) { closeModal(); await load(true); goItem('machines'); }
      return;
    }
    if (kind === 'pool-edit' && S.modal?.listing) {
      const l = S.modal.listing;
      const payload = { workspace: l.workspaceId, poolMode: val('poolMode'), creditsPerHour: Number(val('creditsPerHour')), maxSessionHours: Number(val('maxSessionHours')), region: val('region') || null };
      const r = await act('PUT', `/api/compute/pool/nodes/${encodeURIComponent(l.nodeId)}`, payload, `Updated ${l.label} pool listing`);
      if (r) { closeModal(); load(true); }
      return;
    }
    if (kind === 'caps') {
      const num = (s) => (s === '' ? null : Number(s.replace(',', '.')));
      const mm = num(val('maxMachines'));
      const payload = { scope: 'workspace', maxMachines: mm == null ? null : Math.trunc(mm), maxSize: val('maxSize') || null, monthlyCredits: num(val('monthlyCredits')) };
      const r = await act('PUT', '/api/compute/caps' + q(), payload, 'Workspace compute caps saved');
      if (r) { closeModal(); load(true); }
      return;
    }
    if (kind === 'save-secret') {
      const key = val('name').toUpperCase();
      const rawVal = String(fd.get('value') ?? '');
      const desc = val('description') || null;
      if (!key || !rawVal) return toast('Both secret key and value are required.');
      const r = await act('POST', '/api/compute/secrets' + q(), { name: key, value: rawVal, description: desc }, `Encrypted secret "${key}" saved`, 'save-secret');
      if (r && r.secret) {
        S.secRotateName = '';
        S.secRotateDesc = '';
        await load(true);
      }
      return;
    }
    if (kind === 'git-author') {
      const r = await act('PUT', '/api/compute/git-author', { name: val('name') || null, email: val('email') || null }, 'Git author saved', 'save-git-author');
      if (r && r.gitAuthor) { S.gitAuthor = r.gitAuthor; paint(); }
    }
  }, true);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && S.modal) {
      if (S.modal.kind === 'live-screen' && e.target?.closest?.('.xcd-stage.human-control')) return;
      e.preventDefault();
      closeModal();
    }
  });

  P.lazyZone(window.XENO_ZONE_LIVE['dev.compute'], () => load(), () => loadBadge());
})();
