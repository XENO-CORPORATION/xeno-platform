/* compute-onboarding.js — XENO Compute Product Onboarding Manifest (XENO_PRODUCT_ONBOARDING.compute)
 *
 * Registers the locked two-phase XENO Compute onboarding flow into window.XENO_ONBOARDING
 * (product-onboarding.js) per XENO PRODUCT ONBOARDING - SPEC.md:
 *   - Phase 1: 3 continuous miniature scenes (Overview, Your GPU, Rent & Earn) inside #modeIntro
 *   - Phase 2: 6 hands-on interactive steps inside an isolated full-bleed simulated Compute workspace
 *              (zero live API mutations, zero real credits spent)
 */
(() => {
  const OB = window.XENO_ONBOARDING;
  if (!OB || typeof OB.register !== 'function') return;

  const AREAS = [
    { id: 'machines', group: 'Run & Connect', name: 'Machines', icon: 'server', blurb: 'Cloud VMs · auto idle-stop', core: true, defaultPin: true },
    { id: 'pool', group: 'Run & Connect', name: 'My GPU Pool', icon: 'hub', blurb: 'RTX & Proxmox · 0 cr/hr', core: true, defaultPin: true },
    { id: 'rent', group: 'Marketplace', name: 'Rent GPUs', icon: 'market', blurb: 'Verified KVM+VFIO GPUs', defaultPin: true },
    { id: 'earnings', group: 'Marketplace', name: 'Host Earnings', icon: 'bolt', blurb: 'Share GPUs · 85% payout', defaultPin: true },
    { id: 'usage', group: 'Control', name: 'Usage', icon: 'chart', blurb: '7-day AI vs Compute split', defaultPin: false },
    { id: 'budgets', group: 'Control', name: 'Budgets', icon: 'gear', blurb: 'Hard caps per workspace', defaultPin: false },
  ];

  const DEFAULT_LISTINGS = [
    { id: 'lst_4090_eu', gpu: 'NVIDIA RTX 4090 · 24 GB', host: 'eu-west-frankfurt · KVM+VFIO', nvenc: 'AV1 / HEVC', rate: 28, uptime: '99.4%' },
    { id: 'lst_3090_de', gpu: 'NVIDIA RTX 3090 · 24 GB', host: 'eu-central-munich · KVM+VFIO', nvenc: 'HEVC / H.264', rate: 19, uptime: '98.9%' },
    { id: 'lst_l4_fr', gpu: 'NVIDIA L4 · 24 GB', host: 'eu-west-paris · KVM+VFIO', nvenc: 'AV1 / HEVC', rate: 22, uptime: '99.8%' },
  ];

  function createInitialState(pins) {
    return {
      view: 'machines',
      pins: Array.isArray(pins) && pins.length ? [...pins] : ['machines', 'pool', 'rent', 'earnings'],
      panelOpen: true,
      machines: [
        { id: 'mch_901a4f', name: 'dev-build-01', spec: 'Cloud CPU · 4 vCPU · 8 GB RAM', region: 'eu-central', state: 'stopped', rate: '0.80 cr/hr', idle: 30, updated: '18m ago', source: 'Cloud' },
      ],
      nodes: [],
      listings: DEFAULT_LISTINGS.map((x) => ({ ...x })),
      earnings: [],
      caps: [
        { scope: 'Workspace (personal)', limit: 500, used: 142, status: 'Active' },
        { scope: 'Autonomous Agents', limit: 200, used: 48, status: 'Active' },
      ],
      modal: null,
      wizard: { os: 'windows', label: 'Proxmox RTX 3070 Ti', termLines: [], simulating: false, detected: false },
      shareRate: 14,
      newMachineTarget: 'byo',
      newMachineName: 'blender-render-gpu',
      newMachineIdle: 30,
    };
  }

  function renderKpis(st, ic, compact) {
    const runningM = st.machines.filter((m) => m.state === 'running').length;
    const onlineN = st.nodes.filter((n) => n.state === 'online').length;
    const listedN = st.nodes.filter((n) => n.pool === 'listed').length;
    const earnTotal = st.earnings.reduce((a, e) => a + e.net, 0);
    return `<div class="cm-kpis" ${compact ? '' : 'data-guide="kpis"'}>
      <div class="cm-kpi">
        <div class="cm-kpi-l"><span class="cm-kpi-ic">${ic('server')}</span><div class="cm-kpi-txt"><div class="cm-kpi-lbl">Running Machines</div><div class="cm-kpi-sub">${st.machines.length} total in workspace</div></div></div>
        <span class="cm-kpi-val">${runningM}</span>
      </div>
      <div class="cm-kpi">
        <div class="cm-kpi-l"><span class="cm-kpi-ic">${ic('hub')}</span><div class="cm-kpi-txt"><div class="cm-kpi-lbl">Workspace GPU Nodes</div><div class="cm-kpi-sub">${onlineN} online · 0 cr/hr private</div></div></div>
        <span class="cm-kpi-val${onlineN ? ' ok' : ''}">${onlineN}</span>
      </div>
      <div class="cm-kpi">
        <div class="cm-kpi-l"><span class="cm-kpi-ic">${ic('chart')}</span><div class="cm-kpi-txt"><div class="cm-kpi-lbl">7-Day Credit Split</div><div class="cm-kpi-sub">AI 118.4 cr · Compute 23.6 cr</div></div></div>
        <span class="cm-kpi-val sm">142.0 cr</span>
      </div>
      <div class="cm-kpi">
        <div class="cm-kpi-l"><span class="cm-kpi-ic">${ic('bolt')}</span><div class="cm-kpi-txt"><div class="cm-kpi-lbl">Host Pool Earnings</div><div class="cm-kpi-sub">${listedN} listed · 85% host share</div></div></div>
        <span class="cm-kpi-val sm ok">${earnTotal.toFixed(2)} cr</span>
      </div>
    </div>`;
  }

  function miniScreen({ sceneId, focusArea, esc, ic }) {
    const mode = focusArea || (sceneId === 'gpu' ? 'pool' : sceneId === 'earn' ? 'rent' : 'machines');
    const st = createInitialState();
    st.nodes = [{ id: 'nd_33616c', state: 'online', pool: mode === 'rent' || mode === 'earnings' ? 'listed' : 'private' }];
    st.machines = [
      { id: 'mch_7f12e0', state: 'running' },
      { id: 'mch_901a4f', state: 'stopped' },
    ];
    if (mode === 'pool') {
      return `
        <div class="mw-cm-head">
          <div class="mw-cm-head-l">${ic('hub')}<span>My GPU Pool</span><small>0 cr/hr private · KVM+VFIO verified for public pool</small></div>
          <span class="cm-btn sm primary" data-mw-add>${ic('plus')}Add GPU Node</span>
        </div>
        ${renderKpis(st, ic, true)}
        <div class="cm-panel">
          <div class="cm-panel-h"><h3>Workspace GPU Nodes</h3><span>1 online</span></div>
          <table class="cm-table">
            <thead><tr><th>GPU Node</th><th>Hardware / NVENC</th><th>Status</th><th>Isolation &amp; Pool</th><th class="right">Actions</th></tr></thead>
            <tbody><tr>
              <td><span class="cm-link-btn">Proxmox RTX 3070 Ti</span><div class="cm-sub mono">nd_33616c · linux passthrough VM</div></td>
              <td><div class="cm-val-strong">NVIDIA RTX 3070 Ti · 8 GB</div><div class="cm-sub">NVENC H.264 / HEVC</div></td>
              <td><span class="cm-badge ok"><i class="dot"></i>ONLINE</span></td>
              <td><div class="cm-badge-row"><span class="cm-badge ok">KVM+VFIO Verified</span><span class="cm-badge mono">PRIVATE · 0 cr/hr</span></div></td>
              <td class="right"><span class="cm-btn sm primary" data-mw-share>Share to Pool</span></td>
            </tr></tbody>
          </table>
        </div>`;
    }
    if (mode === 'rent' || mode === 'earnings') {
      return `
        <div class="mw-cm-head">
          <div class="mw-cm-head-l">${ic(mode === 'earnings' ? 'bolt' : 'market')}<span>${mode === 'earnings' ? 'Host Earnings' : 'Rent GPUs'}</span><small>85% host share · verified KVM+VFIO isolation</small></div>
          <span class="cm-badge ok"><i class="dot"></i>RTX 3070 Ti LISTED · 14 cr/hr</span>
        </div>
        ${renderKpis(st, ic, true)}
        <div class="cm-grid">
          ${DEFAULT_LISTINGS.map((l) => `<div class="cm-card">
            <div class="cm-card-top"><div><div class="cm-card-title">${esc(l.gpu)}</div><div class="cm-sub">${esc(l.host)}</div></div><div class="cm-card-rate"><b>${l.rate} cr/hr</b><small>per min</small></div></div>
            <div class="cm-badge-row"><span class="cm-badge ok"><i class="dot"></i>Online</span><span class="cm-badge">KVM+VFIO</span><span class="cm-badge">${esc(l.nvenc)}</span></div>
            <div class="cm-card-foot"><span>Uptime ${esc(l.uptime)}</span><span class="cm-btn sm primary">Rent &amp; Launch</span></div>
          </div>`).join('')}
        </div>`;
    }
    if (mode === 'usage' || mode === 'budgets') {
      return `
        <div class="mw-cm-head">
          <div class="mw-cm-head-l">${ic(mode === 'usage' ? 'chart' : 'gear')}<span>${mode === 'usage' ? 'Usage Split' : 'Workspace Budgets'}</span><small>Hard credit caps enforced before launch</small></div>
          <span class="cm-badge ok">All caps healthy</span>
        </div>
        ${renderKpis(st, ic, true)}
        <div class="cm-split-grid">
          <div class="cm-box"><h3>AI Inference (7d)</h3><div class="cm-kpi-val">118.4 cr</div><div class="cm-sub">83.4% of spend</div></div>
          <div class="cm-box"><h3>Cloud Compute (7d)</h3><div class="cm-kpi-val">23.6 cr</div><div class="cm-sub">Auto idle-stop active</div></div>
          <div class="cm-box"><h3>Private BYO GPU</h3><div class="cm-kpi-val ok">0.00 cr</div><div class="cm-sub">Your hardware · free</div></div>
        </div>`;
    }
    return `
      <div class="mw-cm-head">
        <div class="mw-cm-head-l">${ic('server')}<span>Machines</span><small>Cloud CPU/GPU &amp; private BYO hardware</small></div>
        <span class="cm-btn sm primary">${ic('plus')}New Machine</span>
      </div>
      ${renderKpis(st, ic, true)}
      <div class="cm-panel">
        <div class="cm-panel-h"><h3>Active &amp; Ready Machines</h3><span>2 machines</span></div>
        <table class="cm-table">
          <thead><tr><th>Machine</th><th>Hardware</th><th>Status</th><th>Idle stop</th><th class="right">Rate</th></tr></thead>
          <tbody>
            <tr><td><span class="cm-link-btn">blender-render-gpu</span><div class="cm-sub mono">mch_7f12e0 · Your Proxmox VM</div></td><td><div class="cm-val-strong">RTX 3070 Ti · 8 GB</div><div class="cm-sub">Private BYO Pool</div></td><td><span class="cm-badge ok"><i class="dot"></i>Running</span></td><td class="num">30m</td><td class="right num"><span class="cm-val-ok">0.00 cr/hr</span></td></tr>
            <tr><td><span class="cm-link-btn">dev-build-01</span><div class="cm-sub mono">mch_901a4f · eu-central</div></td><td><div class="cm-val-strong">Cloud CPU · 4 vCPU · 8 GB</div><div class="cm-sub">Managed Cloud</div></td><td><span class="cm-badge"><i class="dot"></i>Stopped</span></td><td class="num">30m</td><td class="right num"><span class="cm-val-strong">0.80 cr/hr</span></td></tr>
          </tbody>
        </table>
      </div>`;
  }

  function miniDrawerHtml({ ic }) {
    const email = window.XENO_PLATFORM?.user?.email || 'you@xenosystem.ai';
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--n28);padding-bottom:10px">
        <div><b style="font-size:14px">Add GPU Node</b><div class="cm-sub">Outbound WSS · zero open ports</div></div>
        <span class="cm-badge ok">Proxmox / KVM</span>
      </div>
      <div class="cm-note cm-note--warn" style="font-size:11.5px;padding:8px 10px">
        <strong>Proxmox tip:</strong> Install inside a dedicated Ubuntu 24.04 GPU passthrough VM — never on the hypervisor root.
      </div>
      <div class="mw-cm-term">
        <div class="hi">$ curl -fsSL updates.xenostudio.ai/.../install.sh | sh</div>
        <div class="ok">Installed xeno-compute-node v0.1.0 (sha256 verified)</div>
        <div class="hi">$ xeno-compute-node join --label "Proxmox RTX 3070 Ti"</div>
        <div class="dim">Device code B2JK-BFS5 approved · ${email.replace(/[<>&"]/g, '')}</div>
        <div class="ok">● ONLINE · RTX 3070 Ti (8 GB) · KVM+VFIO Verified</div>
      </div>
      <div class="cm-poll ok">${ic('check')}<span><strong>Node live at 0 cr/hr</strong> — ready for private jobs or 85% pool sharing.</span></div>`;
  }

  function renderSandboxModal(api) {
    const { state: st, root, esc, ic } = api;
    const modalRoot = root.querySelector('[data-po-modal-root]');
    if (!modalRoot) return;
    if (!st.modal) { modalRoot.innerHTML = ''; return; }

    if (st.modal === 'add-node') {
      const osList = [
        ['windows', 'Windows RTX', 'PowerShell · Private 0 cr/hr'],
        ['linux', 'Linux Desktop', 'Shell · Private or Pool'],
        ['vps', 'GPU VPS', 'Ubuntu/Debian · Pool ready'],
        ['proxmox', 'Proxmox / KVM', 'Passthrough VM · Pool ready'],
      ];
      const cmd = st.wizard.os === 'windows'
        ? 'irm https://updates.xenostudio.ai/tools/compute-node/install.ps1 | iex'
        : 'curl -fsSL https://updates.xenostudio.ai/tools/compute-node/install.sh | sh';
      const joinCmd = `xeno-compute-node join --label "${st.wizard.label}"`;

      modalRoot.innerHTML = `<div class="cm-overlay drawer" data-po-close-overlay>
        <div class="cm-drawer">
          <div class="cm-modal-h">
            <div class="cm-modal-ht">
              <span class="cm-head-ic">${ic('hub')}</span>
              <div><h2>Add GPU Node</h2><p>Connect your RTX desktop, Linux box, or Proxmox GPU VM via outbound WSS.</p></div>
            </div>
            <button type="button" class="ib" data-po-close-modal aria-label="Close">${ic('x')}</button>
          </div>
          <div class="cm-modal-b">
            <section class="cm-step">
              <div class="cm-step-h"><span class="cm-step-num primary">1</span><span class="cm-step-title">Choose your host machine type</span><span class="cm-step-tag">Sandbox</span></div>
              <div class="cm-step-b">
                <div class="cm-os-grid">
                  ${osList.map(([id, title, sub]) => `<button type="button" class="cm-choice" data-po-wiz-os="${id}" data-guide="wiz-os-${id}" aria-pressed="${st.wizard.os === id}"><b>${esc(title)}</b><small>${esc(sub)}</small></button>`).join('')}
                </div>
                ${st.wizard.os === 'proxmox' ? `
                  <div class="cm-note cm-note--warn">
                    <strong>Proxmox VE best practice:</strong> Install inside a dedicated <strong>Ubuntu 24.04 GPU passthrough VM</strong> (q35, VFIO attached) — never directly on the hypervisor root. Keeps all other VMs untouched and qualifies for <strong>KVM+VFIO Verified</strong> pool hosting.
                  </div>
                ` : ''}
              </div>
            </section>
            <section class="cm-step">
              <div class="cm-step-h"><span class="cm-step-num">2</span><span class="cm-step-title">Install &amp; pair with your XENO account</span><span class="cm-step-tag">${st.wizard.os === 'windows' ? 'PowerShell' : 'Ubuntu VM'}</span></div>
              <div class="cm-step-b">
                <div class="cm-cmd"><code>${esc(cmd)}</code><button type="button" class="cm-btn sm ghost" data-po-copy="${esc(cmd)}">Copy</button></div>
                <div class="cm-cmd"><code>${esc(joinCmd)}</code><button type="button" class="cm-btn sm ghost" data-po-copy="${esc(joinCmd)}">Copy</button></div>
              </div>
            </section>
            <section class="cm-step">
              <div class="cm-step-h"><span class="cm-step-num">3</span><span class="cm-step-title">Live pairing preview</span><span class="cm-step-tag ${st.wizard.detected ? 'ok' : ''}">${st.wizard.detected ? 'Online' : 'Simulated'}</span></div>
              <div class="cm-step-b">
                <button type="button" class="cm-btn primary" data-po-sim-install data-guide="btn-sim-install" ${st.wizard.simulating || st.wizard.detected ? 'disabled' : ''}>
                  ${ic('play')}${st.wizard.detected ? 'Node enrolled & online' : st.wizard.simulating ? 'Installing & pairing…' : 'Simulate terminal install & browser approval'}
                </button>
                ${st.wizard.termLines.length ? `<div class="sim-term" data-po-term>${st.wizard.termLines.map(([cls, txt]) => `<div class="${cls}">${esc(txt)}</div>`).join('')}</div>` : ''}
              </div>
            </section>
          </div>
          <div class="cm-drawer-dock">
            <div class="cm-poll${st.wizard.detected ? ' ok' : ''}">
              ${st.wizard.detected ? ic('check') : '<span class="cm-spin"></span>'}
              <div class="cm-poll-txt">
                <em>${st.wizard.detected ? 'Node detected · 0 cr/hr' : 'Sandbox pairing · zero live API calls'}</em>
                <span>${st.wizard.detected ? 'Proxmox RTX 3070 Ti (8 GB VRAM · KVM+VFIO Verified) is now ONLINE.' : 'Waiting for simulated outbound WSS heartbeat from xeno-compute-node…'}</span>
              </div>
            </div>
            <div class="cm-drawer-dock-btns">
              <span class="cm-sub">No inbound firewall ports · revocable in 1 click</span>
              <button type="button" class="cm-btn sm${st.wizard.detected ? ' primary' : ''}" data-po-close-modal>${st.wizard.detected ? 'View in My GPU Pool' : 'Close'}</button>
            </div>
          </div>
        </div>
      </div>`;
      const tb = modalRoot.querySelector('[data-po-term]');
      if (tb) tb.scrollTop = tb.scrollHeight;
      return;
    }

    if (st.modal === 'share-pool') {
      const hostShare = (st.shareRate * 0.85).toFixed(2);
      modalRoot.innerHTML = `<div class="cm-overlay" data-po-close-overlay>
        <div class="cm-modal">
          <div class="cm-modal-h">
            <div><h2>Share GPU to Public Rental Pool</h2><p>Proxmox RTX 3070 Ti · KVM+VFIO Verified · 8 GB VRAM</p></div>
            <button type="button" class="ib" data-po-close-modal aria-label="Close">${ic('x')}</button>
          </div>
          <div class="cm-modal-b">
            <div class="cm-note cm-note--ok">
              <strong>Hardware isolation verified:</strong> Linux KVM + IOMMU + VFIO cryptographic report passed. Renters run inside ephemeral hardware-isolated VMs.
            </div>
            <div class="cm-field">
              <label>Hourly rental rate (credits / hour)</label>
              <div class="cm-row4">
                ${[10, 14, 18, 22].map((r) => `<button type="button" class="cm-choice compact" data-po-share-rate="${r}" aria-pressed="${st.shareRate === r}">${r} cr/hr</button>`).join('')}
              </div>
            </div>
            <div class="cm-box">
              <div style="display:flex;justify-content:space-between;font-size:12.5px"><span>Public listing rate</span><b class="cm-val-strong">${st.shareRate}.00 cr/hr</b></div>
              <div style="display:flex;justify-content:space-between;font-size:12.5px"><span>Your 85% host payout</span><b class="cm-val-ok">+${hostShare} cr/hr</b></div>
              <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--dim)"><span>Pause or drain anytime</span><span>Instant — finishes active lease cleanly</span></div>
            </div>
          </div>
          <div class="cm-modal-f">
            <button type="button" class="cm-btn ghost" data-po-close-modal>Cancel</button>
            <button type="button" class="cm-btn primary" data-po-confirm-share data-guide="btn-confirm-share">List in Public Pool</button>
          </div>
        </div>
      </div>`;
      return;
    }

    if (st.modal === 'new-machine') {
      const hasByo = st.nodes.length > 0;
      modalRoot.innerHTML = `<div class="cm-overlay" data-po-close-overlay>
        <div class="cm-modal">
          <div class="cm-modal-h">
            <div><h2>Launch New Machine</h2><p>Run on your own 0 cr/hr GPU node or spin up a managed cloud GPU with auto idle-stop.</p></div>
            <button type="button" class="ib" data-po-close-modal aria-label="Close">${ic('x')}</button>
          </div>
          <div class="cm-modal-b">
            <div class="cm-field"><label>Machine name</label><input class="cm-input" data-po-nm-name value="${esc(st.newMachineName)}"></div>
            <div class="cm-field">
              <label>Target hardware</label>
              <div class="cm-row2">
                <button type="button" class="cm-choice" data-po-nm-target="byo" aria-pressed="${st.newMachineTarget === 'byo' && hasByo}" ${hasByo ? '' : 'disabled'}>
                  <b>${hasByo ? 'Proxmox RTX 3070 Ti' : 'No BYO node yet'}</b>
                  <small>${hasByo ? 'Your Private GPU · 0 cr/hr' : 'Enroll a node first'}</small>
                </button>
                <button type="button" class="cm-choice" data-po-nm-target="cloud" aria-pressed="${st.newMachineTarget === 'cloud' || !hasByo}">
                  <b>Cloud NVIDIA L4 · 24 GB</b><small>Managed · 18 cr/hr · eu-west</small>
                </button>
              </div>
            </div>
            <div class="cm-field">
              <label>Auto idle-stop safety guard</label>
              <div class="cm-row4">
                ${[15, 30, 60, 120].map((m) => `<button type="button" class="cm-choice compact" data-po-nm-idle="${m}" aria-pressed="${st.newMachineIdle === m}">${m} min</button>`).join('')}
              </div>
            </div>
          </div>
          <div class="cm-modal-f">
            <button type="button" class="cm-btn ghost" data-po-close-modal>Cancel</button>
            <button type="button" class="cm-btn primary" data-po-confirm-launch data-guide="btn-confirm-launch">${ic('play')}Launch Machine</button>
          </div>
        </div>
      </div>`;
    }
  }

  function renderSandboxShell(api) {
    const { state: st, root, esc, ic, markSvg } = api;
    root.dataset.poPanel = st.panelOpen ? 'open' : 'closed';

    const curArea = AREAS.find((a) => a.id === st.view) || AREAS[0];
    const onlineN = st.nodes.filter((n) => n.state === 'online').length;
    const runningM = st.machines.filter((m) => m.state === 'running').length;
    const listedN = st.nodes.filter((n) => n.pool === 'listed').length;
    const userName = window.XENO_PLATFORM?.user?.name || window.XENO_PLATFORM?.user?.email || 'Your workspace';
    const userInit = userName.trim().charAt(0).toUpperCase() || 'X';

    let viewHtml = '';
    if (st.view === 'machines') {
      viewHtml = `
        <div class="cm-bar">
          <input class="cm-input w-search" placeholder="Filter machines by name or region…" readonly>
          <span class="cm-sp"></span>
          <button type="button" class="cm-btn" data-po-nav="pool">${ic('hub')}My GPU Pool (${st.nodes.length})</button>
          <button type="button" class="cm-btn primary" data-po-open-modal="new-machine" data-guide="btn-new-machine">${ic('plus')}New Machine</button>
        </div>
        <div class="cm-panel">
          <div class="cm-panel-h"><h3>Workspace Machines</h3><span>${st.machines.length} machines</span></div>
          <div class="cm-scroll">
            <table class="cm-table">
              <thead><tr><th>Machine</th><th>Hardware / Source</th><th>Status</th><th>Idle stop</th><th>Rate</th><th class="right">Actions</th></tr></thead>
              <tbody>
                ${st.machines.map((m) => `<tr>
                  <td><span class="cm-link-btn">${esc(m.name)}</span><div class="cm-sub mono">${esc(m.id)} · ${esc(m.region)}</div></td>
                  <td><div class="cm-val-strong">${esc(m.spec)}</div><div class="cm-sub">${esc(m.source)}</div></td>
                  <td><span class="cm-badge ${m.state === 'running' ? 'ok' : m.state === 'creating' ? 'warn' : ''}"><i class="dot"></i>${m.state === 'running' ? 'Running' : m.state === 'creating' ? 'Creating…' : 'Stopped'}</span><div class="cm-sub">${esc(m.updated)}</div></td>
                  <td class="num">${m.idle === 'never' ? 'Never' : m.idle + 'm'}</td>
                  <td class="num"><span class="${m.rate.startsWith('0.00') ? 'cm-val-ok' : 'cm-val-strong'}">${esc(m.rate)}</span></td>
                  <td class="right"><span class="acts">
                    <button type="button" class="cm-btn sm ${m.state === 'running' ? 'ghost' : ''}" data-po-toggle-machine="${esc(m.id)}">${m.state === 'running' ? 'Stop' : 'Start'}</button>
                  </span></td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>`;
    } else if (st.view === 'pool') {
      viewHtml = `
        <div class="cm-note cm-note--row">
          <span><strong>Two clear modes:</strong> Private Workspace GPU nodes run on any Windows RTX desktop, Linux workstation, or Proxmox GPU VM at <strong>0 credits/hr</strong>. Public Rental Pool hosting requires verified <strong>Linux + KVM + IOMMU + VFIO</strong> hardware VM isolation.</span>
          <div class="cm-note-acts">
            <button type="button" class="cm-btn primary" data-po-open-modal="add-node" data-guide="btn-add-node">${ic('plus')}Add GPU Node</button>
          </div>
        </div>
        <div class="cm-panel">
          <div class="cm-panel-h"><h3>My GPU Pool</h3><span>${st.nodes.length} enrolled</span></div>
          ${st.nodes.length === 0 ? `
            <div class="cm-empty">
              <b>No BYO GPU nodes enrolled in this workspace</b>
              <p>Connect a Windows RTX PC, Linux workstation, or Proxmox passthrough VM in 60 seconds with outbound WSS — no open ports required.</p>
              <div class="cm-empty-acts">
                <button type="button" class="cm-btn primary" data-po-open-modal="add-node">${ic('plus')}Add GPU Node</button>
              </div>
            </div>
          ` : `
            <div class="cm-scroll">
              <table class="cm-table">
                <thead><tr><th>GPU Node</th><th>Hardware / NVENC</th><th>Status</th><th>Isolation &amp; Public Pool</th><th class="right">Actions</th></tr></thead>
                <tbody>
                  ${st.nodes.map((n) => `<tr>
                    <td><span class="cm-link-btn">${esc(n.label)}</span><div class="cm-sub mono">${esc(n.id)} · ${esc(n.os)}</div></td>
                    <td><div class="cm-val-strong">${esc(n.gpu)}</div><div class="cm-sub">${esc(n.vcpus)} vCPU · ${esc(n.ram)} GB RAM · ${esc(n.nvenc)}</div></td>
                    <td><span class="cm-badge ok"><i class="dot"></i>ONLINE</span><div class="cm-sub">Heartbeat 3s ago</div></td>
                    <td>
                      <div class="cm-badge-row">
                        <span class="cm-badge ok">KVM+VFIO Verified</span>
                        ${n.pool === 'listed'
                          ? `<span class="cm-badge info">LISTED · ${n.rate} cr/hr · 85% share</span>`
                          : '<span class="cm-badge mono">PRIVATE · 0 cr/hr</span>'}
                      </div>
                    </td>
                    <td class="right"><span class="acts">
                      ${n.pool === 'listed'
                        ? `<button type="button" class="cm-btn sm warn" data-po-unshare="${esc(n.id)}">Pause Listing</button>`
                        : '<button type="button" class="cm-btn sm primary" data-po-open-modal="share-pool" data-guide="btn-share-pool">Share to Pool</button>'}
                    </span></td>
                  </tr>`).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>`;
    } else if (st.view === 'rent') {
      viewHtml = `
        <div class="cm-note">
          <strong>Verified Community Rental Pool:</strong> Every GPU below passed cryptographic <strong>Linux KVM + IOMMU + VFIO</strong> attestation. Workloads run inside a fresh hardware-isolated VM — hosts never see your memory or disk.
        </div>
        <div class="cm-grid">
          ${st.listings.map((l) => `<div class="cm-card">
            <div class="cm-card-top">
              <div><div class="cm-card-title">${esc(l.gpu)}</div><div class="cm-sub">${esc(l.host)}</div></div>
              <div class="cm-card-rate"><b>${l.rate} cr/hr</b><small>billed per min</small></div>
            </div>
            <div class="cm-badge-row">
              <span class="cm-badge ok"><i class="dot"></i>Online</span>
              <span class="cm-badge">KVM+VFIO</span>
              <span class="cm-badge">${esc(l.nvenc)}</span>
            </div>
            <div class="cm-card-foot"><span>Uptime ${esc(l.uptime)}</span><button type="button" class="cm-btn sm primary" data-po-rent="${esc(l.id)}">Rent &amp; Launch</button></div>
          </div>`).join('')}
        </div>`;
    } else if (st.view === 'earnings') {
      const listed = st.nodes.filter((n) => n.pool === 'listed');
      viewHtml = `
        <div class="cm-note cm-note--row ${listed.length ? 'cm-note--ok' : ''}">
          <span>${listed.length
            ? `<strong>${listed.length} GPU listed in the Public Rental Pool.</strong> You receive <strong>85% of every rented hour</strong> settled atomically into your XENO credit ledger.`
            : '<strong>No GPUs listed yet.</strong> Enroll a verified Linux KVM+VFIO node in My GPU Pool and click Share to Pool to earn 85% of every rental hour.'}</span>
          ${!listed.length ? '<button type="button" class="cm-btn sm primary" data-po-nav="pool">Go to My GPU Pool</button>' : ''}
        </div>
        <div class="cm-panel">
          <div class="cm-panel-h"><h3>Host Settlement Ledger</h3><span>85% host / 15% platform</span></div>
          ${st.earnings.length === 0 ? `
            <div class="cm-empty"><b>Ready for your first rental settlement</b><p>Completed rental hours settle atomically right here.</p></div>
          ` : `
            <div class="cm-scroll"><table class="cm-table">
              <thead><tr><th>Session</th><th>Node</th><th>Duration</th><th>Gross</th><th class="right">Your 85% Payout</th></tr></thead>
              <tbody>${st.earnings.map((e) => `<tr>
                <td><span class="cm-val-strong">${esc(e.id)}</span></td>
                <td>${esc(e.node)}</td>
                <td class="num">${esc(e.dur)}</td>
                <td class="num">${e.gross.toFixed(2)} cr</td>
                <td class="right num"><span class="cm-val-ok">+${e.net.toFixed(2)} cr</span></td>
              </tr>`).join('')}</tbody>
            </table></div>
          `}
        </div>`;
    } else if (st.view === 'usage') {
      viewHtml = `
        <div class="cm-split-grid">
          <div class="cm-box"><h3>AI Inference (7d)</h3><div class="cm-kpi-val">118.4 cr</div><div class="cm-sub">83.4% of workspace spend</div></div>
          <div class="cm-box"><h3>Cloud Compute (7d)</h3><div class="cm-kpi-val">23.6 cr</div><div class="cm-sub">16.6% of workspace spend</div></div>
          <div class="cm-box"><h3>Private BYO GPU (7d)</h3><div class="cm-kpi-val ok">0.00 cr</div><div class="cm-sub">Unlimited hours on your own GPUs</div></div>
        </div>`;
    } else {
      viewHtml = `
        <div class="cm-panel">
          <div class="cm-panel-h"><h3>Workspace Compute Caps</h3><span>Hard enforcement at gateway</span></div>
          <div class="cm-scroll"><table class="cm-table">
            <thead><tr><th>Scope</th><th>Used (30d)</th><th>Monthly Cap</th><th>Status</th></tr></thead>
            <tbody>${st.caps.map((c) => `<tr>
              <td><span class="cm-val-strong">${esc(c.scope)}</span></td>
              <td class="num">${c.used} cr</td>
              <td class="num">${c.limit} cr</td>
              <td><span class="cm-badge ok">${esc(c.status)}</span></td>
            </tr>`).join('')}</tbody>
          </table></div>
        </div>`;
    }

    root.innerHTML = `
      <nav class="rail" aria-label="Sandbox Compute Rail">
        <button type="button" class="logo" data-po-open-intro title="Open Overview Sheet"><span class="mk">${markSvg('dev')}</span></button>
        ${AREAS.map((a) => `<button type="button" class="rbtn" data-po-nav="${a.id}" aria-current="${st.view === a.id}" title="${esc(a.name)}">${ic(a.icon)}</button>`).join('')}
        <div class="rgrow"></div>
        <button type="button" class="rbtn" data-po-restart-guide title="Restart Interactive Guide">${ic('help')}</button>
        <div class="avatar" title="${esc(userName)}">${esc(userInit)}</div>
      </nav>
      <div class="slot">
        <aside class="panel" aria-label="Sandbox Compute Sidebar">
          <div class="pv">
            <div class="ph">
              <span class="mk">${markSvg('dev')}</span>
              <span class="ttl">XENO Compute<small>compute.xenosystem.ai</small></span>
              <button type="button" class="ib" data-po-toggle-panel aria-label="Toggle sidebar">${ic('side')}</button>
            </div>
            <div class="pbody">
              <button type="button" class="act primary" data-po-open-modal="new-machine">${ic('plus')}<span>New machine</span></button>
              <div class="sec">
                <div class="sh"><span>Compute</span></div>
                <div class="sbody">
                  ${AREAS.map((a) => {
                    const count = a.id === 'machines' ? st.machines.length
                      : a.id === 'pool' ? st.nodes.length
                      : a.id === 'rent' ? st.listings.length
                      : a.id === 'earnings' ? listedN : '';
                    const dot = (a.id === 'machines' && runningM > 0) || (a.id === 'pool' && onlineN > 0) || (a.id === 'earnings' && listedN > 0)
                      ? '<span class="cm-sb-dot ok"></span>' : '';
                    return `<button type="button" class="row" data-po-nav="${a.id}" data-guide="nav-${a.id}" aria-current="${st.view === a.id}">
                      ${ic(a.icon)}<span class="t">${esc(a.name)}</span>${dot}${count !== '' ? `<span class="meta">${count}</span>` : ''}
                    </button>`;
                  }).join('')}
                </div>
              </div>
              <div class="sec">
                <div class="sh"><span>Pinned</span></div>
                <div class="sbody">
                  ${st.pins.map((pid) => {
                    const a = AREAS.find((x) => x.id === pid);
                    return a ? `<button type="button" class="row" data-po-nav="${a.id}">${ic(a.icon)}<span class="t">${esc(a.name)}</span></button>` : '';
                  }).join('') || '<div class="mi-none">No pinned views</div>'}
                </div>
              </div>
              <div class="sec">
                <div class="sh"><span>Onboarding</span></div>
                <div class="sbody">
                  <button type="button" class="row" data-po-restart-guide>${ic('play')}<span class="t">Interactive guide</span></button>
                  <button type="button" class="row" data-po-open-intro>${ic('open')}<span class="t">Overview sheet</span></button>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
      <div class="po-sim-main">
        <div class="po-sim-shell">
          <header class="po-sim-topbar">
            ${st.panelOpen ? '' : `<button type="button" class="ib" data-po-toggle-panel aria-label="Open sidebar">${ic('side')}</button>`}
            <div class="po-sim-crumb"><span>XENOSystem</span><span class="po-sep">/</span><span>Compute</span><span class="po-sep">/</span><b>${esc(curArea.name)}</b></div>
            <div class="po-sim-sp"></div>
            <span class="po-mode-pill"><i></i>Sandbox · zero live API calls</span>
            <span class="po-ws-pill"><span>${esc(userName)}</span><small>simulated</small></span>
            <button type="button" class="ib" data-po-reset-sandbox title="Reset sandbox">${ic('reset')}</button>
            <button type="button" class="cm-btn sm ghost" data-po-open-intro>Intro sheet</button>
            <button type="button" class="cm-btn sm primary" data-po-exit-sandbox>Exit sandbox</button>
          </header>
          <div class="po-sim-body">
            <div class="po-sim-body-in">
              <div class="cm">${renderKpis(st, ic, false)}${viewHtml}</div>
            </div>
          </div>
          <div class="po-modal-root" data-po-modal-root></div>
        </div>
      </div>`;

    renderSandboxModal(api);
  }

  function runSimulatedInstall(api) {
    const st = api.state;
    if (st.wizard.simulating || st.wizard.detected) return;
    st.wizard.simulating = true;
    st.wizard.termLines = [];
    const email = window.XENO_PLATFORM?.user?.email || 'you@xenosystem.ai';
    const seq = [
      ['t-cmd', '$ curl -fsSL https://updates.xenostudio.ai/tools/compute-node/install.sh | sh'],
      ['t-dim', 'Downloading xeno-compute-node v0.1.0 (sha256 verified)...'],
      ['t-ok', 'Installed /usr/local/bin/xeno-compute-node'],
      ['t-cmd', `$ xeno-compute-node join --label "${st.wizard.label}"`],
      ['t-dim', 'Open https://xenosystem.ai/cli-auth/device · Code: B2JK-BFS5'],
      ['t-ok', `Approved as ${email}`],
      ['t-dim', 'Probing GPU & isolation: RTX 3070 Ti (8 GB, NVENC) · KVM + IOMMU + VFIO'],
      ['t-ok', '[xeno-compute-node] ● ONLINE -> wss://compute.xenosystem.ai/v1/nodes/nd_33616c/tunnel'],
    ];
    let i = 0;
    const tick = () => {
      if (i < seq.length) {
        st.wizard.termLines.push(seq[i++]);
        renderSandboxModal(api);
        api.repositionGuide();
        api.later(tick, 180);
      } else {
        st.wizard.simulating = false;
        st.wizard.detected = true;
        if (!st.nodes.length) {
          st.nodes.push({
            id: 'nd_33616ca541e8',
            label: st.wizard.label || 'Proxmox RTX 3070 Ti',
            os: st.wizard.os === 'proxmox' ? 'linux · passthrough VM' : st.wizard.os,
            gpu: 'NVIDIA GeForce RTX 3070 Ti · 8 GB',
            vcpus: 4,
            ram: 8,
            nvenc: 'NVENC H.264 / HEVC',
            state: 'online',
            pool: 'private',
            rate: 0,
          });
        }
        api.toast('Proxmox RTX 3070 Ti is now ONLINE (0 cr/hr)');
        api.rerender();
        if (api.isGuideActive() && api.currentStep() === 3) {
          api.later(() => { st.modal = null; api.rerender(); api.advanceTo(4); }, 850);
        }
      }
    };
    tick();
  }

  function bindSandboxEvents(api) {
    const onClick = (e) => {
      const root = api.root;
      if (!root.contains(e.target)) return;
      const st = api.state;

      if (e.target.closest('[data-po-exit-sandbox]')) { e.preventDefault(); api.exitSandbox(); return; }
      if (e.target.closest('[data-po-open-intro]')) { e.preventDefault(); api.openIntro('overview'); return; }
      if (e.target.closest('[data-po-restart-guide]')) { e.preventDefault(); st.modal = null; api.rerender(); api.restartGuide(); return; }
      if (e.target.closest('[data-po-reset-sandbox]')) { e.preventDefault(); api.resetState(); return; }
      if (e.target.closest('[data-po-toggle-panel]')) {
        e.preventDefault();
        st.panelOpen = !st.panelOpen;
        api.rerender();
        api.later(() => api.repositionGuide(), 340);
        return;
      }

      const nav = e.target.closest('[data-po-nav]');
      if (nav) {
        e.preventDefault();
        st.view = nav.dataset.poNav;
        st.modal = null;
        api.rerender();
        if (api.isGuideActive() && api.currentStep() === 1 && st.view === 'pool') api.advanceTo(2);
        return;
      }

      const om = e.target.closest('[data-po-open-modal]');
      if (om) {
        e.preventDefault();
        const kind = om.dataset.poOpenModal;
        st.modal = kind;
        if (kind === 'new-machine') st.newMachineTarget = st.nodes.length ? 'byo' : 'cloud';
        api.rerender();
        if (api.isGuideActive() && api.currentStep() === 2 && kind === 'add-node') api.advanceTo(3);
        return;
      }

      if (e.target.closest('[data-po-close-modal]') || e.target.hasAttribute('data-po-close-overlay')) {
        e.preventDefault();
        const wasAdd = st.modal === 'add-node';
        st.modal = null;
        api.rerender();
        if (api.isGuideActive() && api.currentStep() === 3 && wasAdd && st.nodes.length) api.advanceTo(4);
        return;
      }

      const wos = e.target.closest('[data-po-wiz-os]');
      if (wos) {
        e.preventDefault();
        st.wizard.os = wos.dataset.poWizOs;
        api.rerender();
        return;
      }

      if (e.target.closest('[data-po-sim-install]')) {
        e.preventDefault();
        runSimulatedInstall(api);
        return;
      }

      const cpy = e.target.closest('[data-po-copy]');
      if (cpy) {
        e.preventDefault();
        navigator.clipboard?.writeText(cpy.dataset.poCopy).catch(() => {});
        api.toast('Copied command');
        return;
      }

      const sr = e.target.closest('[data-po-share-rate]');
      if (sr) {
        e.preventDefault();
        st.shareRate = Number(sr.dataset.poShareRate);
        api.rerender();
        return;
      }

      if (e.target.closest('[data-po-confirm-share]')) {
        e.preventDefault();
        if (st.nodes[0]) {
          st.nodes[0].pool = 'listed';
          st.nodes[0].rate = st.shareRate;
          if (!st.earnings.length) {
            st.earnings.push({
              id: 'stl_demo_01',
              node: st.nodes[0].label,
              dur: '1h 00m (projected)',
              gross: st.shareRate,
              net: +(st.shareRate * 0.85).toFixed(2),
            });
          }
        }
        st.modal = null;
        api.toast(`Listed in Public Pool at ${st.shareRate} cr/hr (85% host payout)`);
        api.rerender();
        if (api.isGuideActive() && api.currentStep() === 4) api.advanceTo(5);
        return;
      }

      const unsh = e.target.closest('[data-po-unshare]');
      if (unsh) {
        e.preventDefault();
        const n = st.nodes.find((x) => x.id === unsh.dataset.poUnshare);
        if (n) { n.pool = 'private'; n.rate = 0; api.toast('Listing paused'); api.rerender(); }
        return;
      }

      const nmt = e.target.closest('[data-po-nm-target]');
      if (nmt && !nmt.disabled) {
        e.preventDefault();
        st.newMachineTarget = nmt.dataset.poNmTarget;
        api.rerender();
        return;
      }

      const nmi = e.target.closest('[data-po-nm-idle]');
      if (nmi) {
        e.preventDefault();
        st.newMachineIdle = Number(nmi.dataset.poNmIdle);
        api.rerender();
        return;
      }

      if (e.target.closest('[data-po-confirm-launch]')) {
        e.preventDefault();
        const isByo = st.newMachineTarget === 'byo' && st.nodes.length > 0;
        const nameInput = root.querySelector('[data-po-nm-name]');
        const nm = (nameInput?.value || st.newMachineName || 'gpu-workstation').trim();
        st.newMachineName = nm;
        const mid = 'mch_' + Math.random().toString(16).slice(2, 8);
        st.machines.unshift({
          id: mid,
          name: nm,
          spec: isByo ? 'RTX 3070 Ti · 8 GB · 4 vCPU' : 'Cloud NVIDIA L4 · 24 GB · 8 vCPU',
          region: isByo ? 'Your Proxmox VM' : 'eu-west',
          state: 'creating',
          rate: isByo ? '0.00 cr/hr' : '18.00 cr/hr',
          idle: st.newMachineIdle,
          updated: 'Just now',
          source: isByo ? 'Private BYO GPU' : 'Managed Cloud',
        });
        st.modal = null;
        st.view = 'machines';
        api.toast(`Launching ${nm} (${isByo ? '0.00 cr/hr' : '18 cr/hr'})…`);
        api.rerender();
        api.later(() => {
          const m = st.machines.find((x) => x.id === mid);
          if (m) { m.state = 'running'; api.rerender(); }
          if (api.isGuideActive() && api.currentStep() === 5) {
            api.later(() => api.advanceTo(6), 600);
          }
        }, 700);
        return;
      }

      const tm = e.target.closest('[data-po-toggle-machine]');
      if (tm) {
        e.preventDefault();
        const m = st.machines.find((x) => x.id === tm.dataset.poToggleMachine);
        if (m) {
          m.state = m.state === 'running' ? 'stopped' : 'running';
          m.updated = 'Just now';
          api.toast(`${m.name} is now ${m.state}`);
          api.rerender();
        }
        return;
      }

      const rg = e.target.closest('[data-po-rent]');
      if (rg) {
        e.preventDefault();
        const l = st.listings.find((x) => x.id === rg.dataset.poRent);
        if (l) {
          st.machines.unshift({
            id: 'mch_' + Math.random().toString(16).slice(2, 8),
            name: 'rented-' + l.id.slice(4),
            spec: l.gpu,
            region: l.host.split(' · ')[0],
            state: 'running',
            rate: `${l.rate}.00 cr/hr`,
            idle: 30,
            updated: 'Just now',
            source: 'Community Pool (KVM+VFIO)',
          });
          st.view = 'machines';
          api.toast(`Rented ${l.gpu} (${l.rate} cr/hr)`);
          api.rerender();
        }
      }
    };

    const onInput = (e) => {
      if (e.target.matches('[data-po-nm-name]')) {
        api.state.newMachineName = e.target.value;
      }
    };

    api.root.addEventListener('click', onClick);
    api.root.addEventListener('input', onInput);
    return () => {
      api.root.removeEventListener('click', onClick);
      api.root.removeEventListener('input', onInput);
    };
  }

  OB.register({
    id: 'compute',
    name: 'XENO Compute',
    shortName: 'Compute',
    mark: 'dev',
    primaryActionLabel: 'New machine',
    skipLabel: 'Skip to Compute',
    headline: 'Your GPUs and cloud machines, in one pool.',
    lead: 'Launch guarded cloud machines, connect your own Windows RTX, Linux, or Proxmox GPU at 0 cr/hr, or share verified KVM+VFIO hardware to earn 85% of every rental.',
    leadHtml: 'Launch guarded cloud machines, connect your own Windows RTX, Linux, or Proxmox GPU at <b>0 cr/hr</b>, or share verified KVM+VFIO hardware to earn <b>85%</b> of every rental.',
    areas: AREAS,
    miniScreen,
    miniDrawerHtml,
    introScenes: [
      {
        id: 'overview',
        label: 'Overview',
        railIcon: 'side',
        live: 'Updates as you choose',
        caption: 'Pin the Compute views you reach for most. Everything stays one click away in your sidebar and rail.',
        narration: 'Welcome to XENO Compute. Here you run cloud machines, connect your own GPU hardware at zero credits per hour, and share idle verified GPUs to earn eighty-five percent of every rental.',
      },
      {
        id: 'gpu',
        label: 'Your GPU',
        railIcon: 'hub',
        live: 'Zero-config outbound WSS · 0 cr/hr',
        caption: 'Install xeno-compute-node inside a Windows RTX PC, Linux box, or Proxmox GPU passthrough VM — no open ports needed.',
        narration: 'In My GPU Pool, click Add GPU Node to enroll any RTX workstation or Proxmox passthrough VM in sixty seconds. Your own hardware runs private workloads at zero credits per hour.',
        async play(ctx) {
          if (!await ctx.pause(460)) return;
          const addBtn = ctx.host.querySelector('[data-mw-add]');
          if (!addBtn) return;
          const p = ctx.at(addBtn);
          ctx.cursor.style.left = '640px';
          ctx.cursor.style.top = '460px';
          ctx.cursor.classList.add('on');
          void ctx.cursor.offsetWidth;
          ctx.cursor.style.left = p.x + 'px';
          ctx.cursor.style.top = p.y + 'px';
          if (!await ctx.pause(460)) return;
          ctx.cursor.classList.add('click');
          if (!await ctx.pause(220)) return;
          ctx.drawer.classList.add('open');
          if (await ctx.pause(900)) ctx.cursor.classList.remove('on', 'click');
        },
      },
      {
        id: 'earn',
        label: 'Rent & Earn',
        railIcon: 'market',
        live: 'KVM+VFIO verified · 85% host share',
        caption: 'Hardware-isolated Linux KVM+VFIO nodes can be listed in the Public Rental Pool — or rent community GPUs on demand.',
        narration: 'When your Linux KVM and VFIO node is idle, click Share to Pool to earn eighty-five percent of every rental hour automatically, or launch guarded machines with auto idle-stop.',
        async play(ctx) {
          ctx.renderScreen('gpu', 'pool');
          if (!await ctx.pause(420)) return;
          const shareBtn = ctx.host.querySelector('[data-mw-share]');
          if (!shareBtn) return;
          const p = ctx.at(shareBtn);
          ctx.cursor.style.left = '560px';
          ctx.cursor.style.top = '520px';
          ctx.cursor.classList.add('on');
          void ctx.cursor.offsetWidth;
          ctx.cursor.style.left = p.x + 'px';
          ctx.cursor.style.top = p.y + 'px';
          if (!await ctx.pause(460)) return;
          ctx.cursor.classList.add('click');
          if (!await ctx.pause(260)) return;
          ctx.renderScreen('earn', 'rent');
          if (await ctx.pause(800)) ctx.cursor.classList.remove('on', 'click');
        },
      },
    ],
    guideSteps: [
      {
        target: '[data-guide="kpis"]',
        tag: 'Live workspace strip',
        title: 'Your Compute command strip',
        body: 'Tracks running machines, private <b>0 cr/hr</b> GPU nodes, 7-day credit split, and <b>85%</b> host earnings in one bar.',
        narration: 'This top strip tracks your running machines, your private zero-credit GPU nodes, your seven-day credit split, and your eighty-five percent host earnings.',
        placement: 'bottom',
        setup(api) { api.state.view = 'machines'; api.state.modal = null; api.rerender(); },
      },
      {
        target: '[data-guide="nav-pool"]',
        tag: 'Click My GPU Pool',
        title: 'Open My GPU Pool',
        body: 'Click <b>My GPU Pool</b> to connect a Windows RTX PC, Linux box, or Proxmox GPU VM at 0 cr/hr.',
        narration: 'Click My GPU Pool in the sidebar to connect your own hardware at zero credits per hour.',
        placement: 'right',
        setup(api) { api.state.view = 'machines'; api.state.modal = null; api.rerender(); },
        autoClick: '[data-guide="nav-pool"]',
      },
      {
        target: '[data-guide="btn-add-node"]',
        tag: 'Click + Add GPU Node',
        title: 'Connect a GPU node',
        body: 'Click <b>+ Add GPU Node</b> to pair your hardware over outbound WSS — no open ports needed.',
        narration: 'Click Add GPU Node to open the one-line pairing drawer. No open firewall ports needed.',
        placement: 'bottom-left',
        setup(api) { api.state.view = 'pool'; api.state.modal = null; api.rerender(); },
        autoClick: '[data-guide="btn-add-node"]',
      },
      {
        target: '[data-guide="wiz-os-proxmox"]',
        resolveTarget(api) {
          return api.state.wizard.os === 'proxmox' ? '[data-guide="btn-sim-install"]' : '[data-guide="wiz-os-proxmox"]';
        },
        tag: (api) => (api.state.wizard.os !== 'proxmox' ? '1. Pick Proxmox / KVM' : '2. Simulate install'),
        title: (api) => (api.state.wizard.os !== 'proxmox' ? 'Pick Proxmox / KVM' : 'Simulate the install'),
        body: (api) => (api.state.wizard.os !== 'proxmox'
          ? 'Select <b>Proxmox / KVM</b> — GPUs always run inside a passthrough VM, never on the hypervisor root.'
          : 'Click <b>Simulate terminal install</b> to watch your RTX 3070 Ti pair and come online.'),
        narration: 'Select Proxmox KVM so the daemon runs inside a passthrough VM, then simulate the install to watch your GPU come online.',
        placement: 'left',
        setup(api) { api.state.view = 'pool'; api.state.modal = 'add-node'; api.rerender(); },
        autoClick: (api) => (api.state.wizard.os !== 'proxmox' ? '[data-guide="wiz-os-proxmox"]' : '[data-guide="btn-sim-install"]'),
      },
      {
        target: '[data-guide="btn-share-pool"]',
        resolveTarget(api) {
          return api.state.modal === 'share-pool' ? '[data-guide="btn-confirm-share"]' : '[data-guide="btn-share-pool"]';
        },
        tag: (api) => (api.state.modal === 'share-pool' ? 'Confirm listing' : 'Click Share to Pool'),
        title: (api) => (api.state.modal === 'share-pool' ? 'Set your hourly rate' : 'Share idle GPU for 85%'),
        body: (api) => (api.state.modal === 'share-pool'
          ? 'Pick an hourly rate and click <b>List in Public Pool</b>. You can pause or drain anytime.'
          : 'Your GPU passed hardware isolation. Click <b>Share to Pool</b> to earn 85% when it sits idle.'),
        narration: 'Your GPU passed hardware isolation. Click Share to Pool to set a rate and earn eighty-five percent when idle.',
        placement: 'left',
        setup(api) {
          api.state.view = 'pool';
          if (!api.state.nodes.length) {
            api.state.nodes.push({
              id: 'nd_33616ca541e8',
              label: 'Proxmox RTX 3070 Ti',
              os: 'linux · passthrough VM',
              gpu: 'NVIDIA GeForce RTX 3070 Ti · 8 GB',
              vcpus: 4,
              ram: 8,
              nvenc: 'NVENC H.264 / HEVC',
              state: 'online',
              pool: 'private',
              rate: 0,
            });
          }
          api.state.modal = null;
          api.rerender();
        },
        autoClick: (api) => (api.state.modal === 'share-pool' ? '[data-guide="btn-confirm-share"]' : '[data-guide="btn-share-pool"]'),
      },
      {
        target: '[data-guide="btn-new-machine"]',
        resolveTarget(api) {
          return api.state.modal === 'new-machine' ? '[data-guide="btn-confirm-launch"]' : '[data-guide="btn-new-machine"]';
        },
        tag: (api) => (api.state.modal === 'new-machine' ? 'Click Launch Machine' : 'Click + New Machine'),
        title: (api) => (api.state.modal === 'new-machine' ? 'Boot your machine' : 'Launch a guarded machine'),
        body: (api) => (api.state.modal === 'new-machine'
          ? 'Click <b>Launch Machine</b> to spin up on your 0 cr/hr GPU with auto idle-stop.'
          : 'Click <b>+ New Machine</b> to launch on your own GPU or cloud L4 with automatic idle-stop.'),
        narration: 'Final step. Click New Machine to launch on your private GPU with an automatic idle-stop guard.',
        placement: 'left',
        setup(api) { api.state.view = 'machines'; api.state.modal = null; api.rerender(); },
        autoClick: (api) => (api.state.modal === 'new-machine' ? '[data-guide="btn-confirm-launch"]' : '[data-guide="btn-new-machine"]'),
      },
    ],
    completion: {
      title: 'You’re ready for XENO Compute',
      leadHtml: 'Everything here works the exact same way on <b>compute.xenosystem.ai</b>.',
      items: [
        'Connected a Proxmox GPU at 0 cr/hr',
        'Shared KVM+VFIO capacity for 85% payout',
        'Launched a machine with auto idle-stop',
      ],
      narration: 'You are ready to run XENO Compute. Explore the sandbox freely, or jump straight back into your live workspace.',
    },
    sandbox: {
      createInitialState,
      render: renderSandboxShell,
      bind: bindSandboxEvents,
    },
  });
})();
