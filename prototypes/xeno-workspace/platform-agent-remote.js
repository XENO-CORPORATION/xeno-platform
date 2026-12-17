/* XENO_AGENT_REMOTE — XENO Agent in the workspace: the chats your PCs share, where you work on them.
 * Decision: xeno-agent-interface docs/decisions/0006-remote-control-end-to-end.md, amendment of 2026-11-14.
 *
 *   Cloud           /workspace/<mode>/apps/agent                       your own cloud machine: somewhere to type at once
 *   a cloud chat    /workspace/<mode>/apps/agent/cloud/c/<chat>
 *   Your PCs        /workspace/<mode>/apps/agent/pcs                   every PC on your account, and Connect
 *   a PC            /workspace/<mode>/apps/agent/pc/<pc>               the chats it shares, and its projects
 *   a shared chat   /workspace/<mode>/apps/agent/pc/<pc>/c/<chat>
 *   in a project    /workspace/<mode>/apps/agent/pc/<pc>/w/<project>[/c/<chat>]
 *
 * The chats are end-to-end encrypted, so the platform cannot read or list them. The page that can is
 * remote.xenosystem.ai, which holds the keys in its own origin. It is shown here in a frame: this page cannot read into
 * it, and the only thing it is told is which view is open (ids, never a name or a word of a chat). It asks this page for
 * one thing: a sign-in code, so the person does not sign in twice (see signInTheFrame). The address above is
 * that view, so a reload, Back and a copied link land on the same chat.
 *
 * Like the chat's frame, this one is attached to the document once and laid over its slot, so the workspace redrawing
 * itself never reloads it and the connection to the PC stays up. */
(() => {
  const X = () => window.XW;
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /** Where the remote page is served. Only a test replaces it. */
  const ORIGIN = () => window.XENO_REMOTE_ORIGIN || 'https://remote.xenosystem.ai';
  const ID = '[A-Za-z0-9_-]{1,128}';
  const VIEW = new RegExp(`^(?:pcs|anima(?:/(?:Swarms|[0-9a-f-]{36}(?:/[A-Za-z]+)?))?|cloud(?:/c/${ID})?|pc/${ID}(?:/c/${ID}|/w/${ID}(?:/c/${ID})?)?)$`);
  /** The view an address or a message names, or '' for where the page opens (the person's cloud machine). Anything else is not a view of ours. */
  const viewOf = (text) => { const v = String(text || '').replace(/^\/+|\/+$/g, ''); return VIEW.test(v) ? v : ''; };
  const isAnimaView = (v) => v === 'anima' || v.startsWith('anima/');
  const onAgent = () => { const s = X()?.S; return !!s && s.view === 'product' && s.product === 'agent'; };
  /** Strict closed allowlist of workspace screens the Agent panel may open via `xeno-remote:open-platform`. */
  const PLATFORM_SCREENS = Object.freeze({
    anima: Object.freeze({ global: 'anima', item: null }),
    agents: Object.freeze({ global: 'workspace', item: 'Agents' }),
    teams: Object.freeze({ global: 'workspace', item: 'Teams' }),
    projects: Object.freeze({ global: 'projects', item: null }),
    tasks: Object.freeze({ global: 'tasks', item: null }),
    library: Object.freeze({ global: 'library', item: null }),
    scheduled: Object.freeze({ global: 'workspace', item: 'Automations' }),
  });
  const here = () => (onAgent() ? viewOf(X().S.item) : '');

  const style = document.createElement('style');
  style.textContent = '.xar-shell{display:flex;flex-direction:column;height:100%;min-height:0}'
    + '.xar-tabs{display:flex;align-items:center;gap:4px;padding:6px 12px;border-bottom:1px solid var(--border);background:var(--panel);flex:none}'
    + '.xar-tab{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border-radius:3px;font-size:12px;font-weight:500;color:var(--muted);border:1px solid transparent;transition:background .12s,color .12s,border-color .12s}'
    + '.xar-tab:hover{background:var(--hover);color:var(--text)}'
    + '.xar-tab[aria-selected="true"]{background:var(--control);color:var(--text);border-color:var(--border)}'
    + '.xar-tab-badge{display:inline-grid;place-items:center;min-width:16px;height:16px;padding:0 4px;border-radius:2px;background:var(--text);color:var(--canvas);font-size:10px;font-weight:600}'
    + '.xar-tabs-right{margin-left:auto;display:flex;align-items:center;gap:8px;font-size:11.5px;color:var(--dim)}'
    + '.xar-host{position:relative;flex:1;min-height:320px;display:grid;place-items:center;color:var(--dim);font-size:13px}'
    + '.xar-anima-wrap{flex:1;overflow-y:auto;min-height:0}'
    + '.xar-side{display:flex;flex-direction:column;gap:14px;padding:10px;height:100%;min-height:0;box-sizing:border-box}'
    + '.xar-side-new{display:flex;align-items:center;justify-content:center;height:30px;padding:0 10px;border-radius:3px;border:1px solid var(--border);background:var(--text);color:var(--canvas);font-size:12px;font-weight:500;cursor:pointer}'
    + '.xar-side-new:hover{opacity:.9}'
    + '.xar-side-sec{display:flex;flex-direction:column;gap:2px}'
    + '.xar-side-hd{padding:2px 8px 4px;font-size:10.5px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;color:var(--dim)}'
    + '.xar-side-row{display:flex;align-items:center;gap:8px;width:100%;min-height:28px;padding:4px 8px;border-radius:3px;border:1px solid transparent;background:transparent;color:var(--muted);font-size:12.5px;text-align:left;cursor:pointer}'
    + '.xar-side-row:hover{background:var(--hover);color:var(--text)}'
    + '.xar-side-row.on{background:var(--control);color:var(--text);border-color:var(--border)}'
    + '.xar-side-dot{width:6px;height:6px;border-radius:1px;background:var(--dim);flex:none}'
    + '.xar-side-dot.live{background:var(--text)}'
    + '.xar-side-lbl{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    + '.xar-side-meta{font-size:10.5px;color:var(--dim);flex:none}'
    + '.xar-side-empty{padding:6px 8px;font-size:11.5px;line-height:1.45;color:var(--dim)}'
    + '.xar-side-foot{margin-top:auto;padding:8px;border-top:1px solid var(--border);font-size:11px;line-height:1.6;color:var(--dim)}'
    + '.xar-side-foot b{color:var(--text);font-weight:500}'
    // the side frame lies over the left panel, which sits at z-index 20 (.slot), so it is drawn just above it
    + '#xw-agent-remote,#xw-agent-remote-side{position:fixed;z-index:3;border:0;background:var(--panel);display:none}#xw-agent-remote-side{z-index:21}#xw-agent-remote.on,#xw-agent-remote-side.on{display:block}'
    + 'html.modal-open #xw-agent-remote,html.xw-splitting #xw-agent-remote,html.modal-open #xw-agent-remote-side,html.xw-splitting #xw-agent-remote-side{pointer-events:none}';
  document.head.appendChild(style);

  let frame = null, side = null, slot = null, ro = null, shown = null, signedIn = null, watched = null, settle = 0;

  /**
   * Two frames of the agent page (owner, 2026-11-15: "the right conversation panel is the only one we need to mount on
   * the right side, and on the left side sidebar extension, we mount parts of the elements from the sidebar of agent
   * interface"). The conversation lies over the main area's slot, under the breadcrumb. `/side` lies over the left
   * panel's body, under the header that panel already has, and the agent page draws its own sidebar into it: both
   * frames are its own site, so nothing of the chats passes through this page. A panel the person folded away has no
   * width, and the agent page then draws its sidebar beside the conversation again.
   */
  const over = (el, r) => Object.assign(el.style, { left: r.left + 'px', top: r.top + 'px', width: Math.max(0, r.width) + 'px', height: Math.max(0, r.height) + 'px' });
  function fit() {
    if (!slot || !frame) return;
    over(frame, slot.getBoundingClientRect());
    const main = document.getElementById('main');
    if (main) { const br = getComputedStyle(main).borderBottomLeftRadius; frame.style.borderRadius = `0 0 ${br} ${br}`; }
    const body = document.querySelector('#panel .pbody'), b = body ? body.getBoundingClientRect() : null;
    // folded, the workspace makes its panel inert and slides it away (its width stays): that is the sign it is closed
    const panelEl = document.getElementById('panel');
    const open = !!b && !!panelEl && !panelEl.inert && b.width > 120 && b.height > 1;
    if (side) {
      // folded, the side frame is given no width rather than hidden: the agent page inside it sees its width go to
      // nothing, and draws its sidebar beside the conversation again (a hidden frame does not reliably tell it)
      if (!open && b) over(side, { left: b.left, top: b.top, width: 0, height: b.height });
      if (open) {
        // the body's own padding is the panel's: the sidebar takes the whole width of the panel, edge to edge
        const panel = document.getElementById('panel').getBoundingClientRect();
        over(side, { left: panel.left, top: b.top, width: panel.width, height: panel.bottom - b.top });
        const pr = getComputedStyle(document.getElementById('panel')).borderBottomLeftRadius;
        side.style.borderRadius = `0 0 ${pr} ${pr}`;
      }
      side.classList.toggle('on', !!b);
      side.style.pointerEvents = open ? '' : 'none';
    }
    if (open) under(true); else if (body) body.removeAttribute('inert');
  }

  /**
   * The agent's sidebar in this panel is drawn in this panel's look (owner, 2026-11-15: "the design on the left sidebar
   * should be in the design of the platform, not the app"). Its sizes are fixed on the agent page; its colours are this
   * page's own, sent as resolved colours so they follow the person's theme and brightness. Sent when the side page asks,
   * and again whenever they change. Colours only: nothing else of this page crosses.
   */
  const LOOK = { canvas: '--canvas', rail: '--rail', panel: '--panel', elevated: '--elevated', control: '--control', active: '--hover-strong', hover: '--hover', border: '--border', text: '--text', muted: '--muted', dim: '--dim' };
  let lookSent = '';
  function look() {
    const probe = document.createElement('i'); probe.style.display = 'none'; document.body.appendChild(probe);
    const out = {};
    for (const [name, v] of Object.entries(LOOK)) { probe.style.color = `var(${v})`; out[name] = getComputedStyle(probe).color; }
    probe.remove();
    return out;
  }
  function sendLook(force) {
    const now = look(), text = JSON.stringify(now);
    if (!force && text === lookSent) return;
    lookSent = text;
    // both frames wear it: the sidebar in the panel, and the conversation in the main area
    for (const f of [side, frame]) { try { f?.contentWindow?.postMessage({ type: 'xeno-remote:look', look: now }, ORIGIN()); } catch {} }
  }

  /** What the frame covers cannot be seen, so it must not be reachable with the keyboard either. The panel's header stays the person's. */
  function under(covered) { const el = document.querySelector('#panel .pbody'); if (el) el.toggleAttribute('inert', covered); }

  function syncAnimaSidebar() {
    const sideEl = document.querySelector('#panel [data-xar-anima-side]');
    if (!sideEl) return;
    const v = here();
    const sub = v === 'anima' ? '' : (v.startsWith('anima/') ? v.slice('anima/'.length) : '');
    const activeId = /^[0-9a-f-]{36}$/i.test(sub.split('/')[0] || '') ? sub.split('/')[0] : '';
    const isSwarms = sub === 'Swarms';
    const isIndex = !activeId && !isSwarms;
    for (const btn of sideEl.querySelectorAll('.xar-side-row')) {
      const act = btn.dataset.xan;
      const on = (act === 'back' && isIndex)
        || (act === 'swarms' && isSwarms)
        || (act === 'openMind' && activeId && btn.dataset.id === activeId);
      btn.classList.toggle('on', Boolean(on));
    }
  }

  function place() {
    syncAnimaSidebar();
    const el = document.querySelector('#main .xar-host[data-xar-frame]');
    if (!el) { if (slot) { slot = null; watched = null; ro?.disconnect(); under(false); } clearTimeout(settle); frame?.classList.remove('on'); side?.classList.remove('on'); return; }
    if (el !== slot) { slot = el; watched = null; ro?.disconnect(); ro = new ResizeObserver(fit); ro.observe(el); for (const id of ['main', 'slot']) { const part = document.getElementById(id); if (part) ro.observe(part); } }
    const want = here();
    if (!frame) {
      frame = document.createElement('iframe'); frame.id = 'xw-agent-remote'; frame.title = 'XENO Agent on your PCs';
      frame.setAttribute('allow', 'clipboard-read; clipboard-write');
      frame.src = `${ORIGIN()}/${want}`; shown = want;
      document.body.appendChild(frame);
      // the place the agent page draws its sidebar into: its own site, found by the agent page among this page's frames
      side = document.createElement('iframe'); side.id = 'xw-agent-remote-side'; side.title = 'XENO Agent: chats and projects';
      side.name = 'xeno-agent-side'; side.src = `${ORIGIN()}/side`;
      document.body.appendChild(side);
    } else if (want !== shown) { shown = want; frame.src = `${ORIGIN()}/${want}`; }   // the address changed here (Back, a link): the frame follows
    frame.classList.add('on'); fit();
    // the panel is drawn anew with the page and may still be settling (its header animates in): the frame is laid
    // again once it has, and whenever the panel's body changes size
    const body = document.querySelector('#panel .pbody');
    if (body && body !== watched) { watched = body; ro?.observe(body); }
    clearTimeout(settle); settle = setTimeout(fit, 400);
  }

  /**
   * The frame asks for a sign-in code. The person is signed in here, so this page asks the sign-in server for a code for
   * the FRAME'S OWN request and hands it back: no second sign-in. The code only works with a secret that never leaves
   * the frame (PKCE), so this page cannot use it. Everything but the frame's own values is fixed here: the app it is
   * for, where the code may be sent, and what it may do. A frame asking for anything else gets no code.
   */
  const B64 = /^[A-Za-z0-9_-]{16,128}$/;
  const SCOPE = 'openid profile remote:connect';
  async function signInTheFrame(d, reply) {
    const none = () => reply({ type: 'xeno-remote:code', state: typeof d.state === 'string' ? d.state : '', code: null });
    const P = window.XENO_PLATFORM;
    if (!P || !P.served || d.clientId !== 'xeno-remote-web' || d.redirectUri !== `${ORIGIN()}/callback` || d.scope !== SCOPE
      || ![d.state, d.nonce, d.codeChallenge].every((v) => typeof v === 'string' && B64.test(v))) return none();
    const r = await P.api('POST', '/api/oauth2/authorize', { client_id: 'xeno-remote-web', redirect_uri: `${ORIGIN()}/callback`, scope: SCOPE, state: d.state, nonce: d.nonce, code_challenge: d.codeChallenge, code_challenge_method: 'S256' }).catch(() => null);
    const code = r && r.ok && r.d && typeof r.d.code === 'string' ? r.d.code : null;
    reply({ type: 'xeno-remote:code', state: d.state, code });
  }

  /**
   * The frame asks for a cloud session. This page, where the person is signed in, asks the platform to start their
   * Cloud Agent machine and to give a one-use ticket for its Agent host, and hands the frame that ticket. The ticket
   * opens one socket to that one machine's one port, lives 60 seconds and is spent on use; nothing longer-lived leaves
   * this page. A refusal goes back in the platform's own words (not open to this account, no credits, a cap).
   */
  async function openCloudForTheFrame(d, reply) {
    const state = typeof d.state === 'string' && /^[0-9a-f]{36}$/.test(d.state) ? d.state : '';
    const answer = (extra) => reply({ type: 'xeno-remote:cloud-session', state, ...extra });
    const P = window.XENO_PLATFORM;
    if (!state) return;
    if (!P || !P.served) return answer({ session: null, error: 'A cloud session needs the XENO workspace.' });
    const r = await P.api('POST', '/api/compute/cloud-agent', {}).catch(() => null);
    const a = r && r.ok && r.d && r.d.agent;
    if (!a || !a.connect) return answer({ session: null, error: (r && r.d && r.d.error) || 'The cloud session could not start.' });
    answer({ session: { machineId: a.machineId, path: a.connect.path, protocols: a.connect.protocols } });
  }

  /**
   * The frame asks how the person's cloud machine stands: whether Cloud is open to them, and whether they have a
   * machine and it is running. Nothing is started. The page draws itself at once from this and from what it
   * remembers, and asks for a session (above) only when there is work for the machine.
   */
  async function cloudStandingForTheFrame(d, reply) {
    const state = typeof d.state === 'string' && /^[0-9a-f]{36}$/.test(d.state) ? d.state : '';
    if (!state) return;
    const P = window.XENO_PLATFORM;
    if (!P || !P.served) return reply({ type: 'xeno-remote:cloud-standing', state, status: null });
    const r = await P.api('GET', '/api/compute/cloud-agent').catch(() => null);
    const a = r && r.ok && r.d && r.d.agent;
    reply({ type: 'xeno-remote:cloud-standing', state, status: a && typeof a.enabled === 'boolean'
      ? { enabled: a.enabled, machineId: a.machineId || null, state: a.state || null, lastActiveAt: a.lastActiveAt || null } : null });
  }

  /**
   * The Repo chip (owner, 2026-11-19): the frame asks for the repositories it can open on the cloud machine, asks to
   * open one there, or asks for the address that connects GitHub. This page calls the platform as the person; the
   * GitHub token for a repository goes from the platform to the machine and never through this page or the frame.
   */
  const REPO_STATE = /^[0-9a-f]{36}$/;
  async function cloudReposForTheFrame(d, reply) {
    const state = typeof d.state === 'string' && REPO_STATE.test(d.state) ? d.state : '';
    if (!state) return;
    const P = window.XENO_PLATFORM;
    if (!P || !P.served) return reply({ type: 'xeno-remote:cloud-repos-list', state, list: null });
    const r = await P.api('GET', '/api/compute/cloud-agent/repositories').catch(() => null);
    const o = r && r.ok && r.d;
    reply({ type: 'xeno-remote:cloud-repos-list', state, list: o ? { machine: o.machine, onMachine: o.onMachine || [], github: o.github || null, allowed: o.allowed || [] } : null,
      ...(o ? {} : { error: (r && r.d && r.d.error) || 'The repositories could not be read.' }) });
  }
  async function openRepoForTheFrame(d, reply) {
    const state = typeof d.state === 'string' && REPO_STATE.test(d.state) ? d.state : '';
    if (!state) return;
    const P = window.XENO_PLATFORM;
    const repository = typeof d.repository === 'string' ? d.repository.slice(0, 400) : '';
    if (!P || !P.served || !repository) return reply({ type: 'xeno-remote:cloud-repo-opened', state, repository: null, error: 'Opening a repository needs the XENO workspace.' });
    const r = await P.api('POST', '/api/compute/cloud-agent/repositories', { repository }).catch(() => null);
    const o = r && r.ok && r.d && r.d.repository;
    reply({ type: 'xeno-remote:cloud-repo-opened', state, repository: o ? { path: o.path, fullName: o.fullName, existed: !!o.existed } : null,
      ...(o ? {} : { error: (r && r.d && r.d.error) || 'The repository could not be opened.', code: (r && r.d && r.d.code) || '' }) });
  }
  async function githubConnectForTheFrame(d, reply) {
    const state = typeof d.state === 'string' && REPO_STATE.test(d.state) ? d.state : '';
    if (!state) return;
    const P = window.XENO_PLATFORM;
    if (!P || !P.served) return reply({ type: 'xeno-remote:github-connect-url', state, url: null });
    const r = await P.api('POST', '/api/github/connect', {}).catch(() => null);
    const url = r && r.ok && r.d && typeof r.d.url === 'string' && r.d.url.startsWith('https://github.com/') ? r.d.url : null;
    reply({ type: 'xeno-remote:github-connect-url', state, url, ...(url ? {} : { error: (r && r.d && r.d.error) || 'GitHub could not be connected right now.' }) });
  }

  // The frame says which view it shows, or asks for its sign-in code or a cloud session. Only its own origin and its own window are
  // listened to, and only messages of the known shapes are taken.
  addEventListener('message', (event) => {
    if (side && event.origin === ORIGIN() && event.source === side.contentWindow) { if (event.data && event.data.type === 'xeno-remote:look-wanted') sendLook(true); return; }
    if (!frame || event.origin !== ORIGIN() || event.source !== frame.contentWindow) return;
    const d = event.data;
    if (d && d.type === 'xeno-remote:look-wanted') { sendLook(true); return; }
    if (d && d.type === 'xeno-remote:cloud-status') { void cloudStandingForTheFrame(d, (m) => { try { frame.contentWindow.postMessage(m, ORIGIN()); } catch {} }); return; }
    if (d && d.type === 'xeno-remote:cloud') { void openCloudForTheFrame(d, (m) => { try { frame.contentWindow.postMessage(m, ORIGIN()); } catch {} }); return; }
    if (d && d.type === 'xeno-remote:cloud-repos') { void cloudReposForTheFrame(d, (m) => { try { frame.contentWindow.postMessage(m, ORIGIN()); } catch {} }); return; }
    if (d && d.type === 'xeno-remote:cloud-open-repo') { void openRepoForTheFrame(d, (m) => { try { frame.contentWindow.postMessage(m, ORIGIN()); } catch {} }); return; }
    if (d && d.type === 'xeno-remote:github-connect') { void githubConnectForTheFrame(d, (m) => { try { frame.contentWindow.postMessage(m, ORIGIN()); } catch {} }); return; }
    if (d && d.type === 'xeno-remote:authorize') { void signInTheFrame(d, (m) => { try { frame.contentWindow.postMessage(m, ORIGIN()); } catch {} }); return; }
    if (d && d.type === 'xeno-remote:anima-summary') {
      const state = typeof d.state === 'string' && REPO_STATE.test(d.state) ? d.state : '';
      const P = window.XENO_PLATFORM;
      if (state && P?.served) {
        Promise.all([
          P.api('GET', '/api/v2/anima/minds').catch(() => null),
          P.api('GET', '/api/v2/anima/approvals?state=pending').catch(() => null),
        ]).then(([mr, ar]) => {
          try {
            frame.contentWindow.postMessage({
              type: 'xeno-remote:anima-summary',
              state,
              minds: mr?.ok ? (mr.d?.minds || []) : [],
              pendingApprovals: ar?.ok ? (ar.d?.approvals || []) : [],
            }, ORIGIN());
          } catch {}
        });
      }
      return;
    }
    if (d && d.type === 'xeno-remote:anima-wake') {
      const state = typeof d.state === 'string' && REPO_STATE.test(d.state) ? d.state : '';
      const P = window.XENO_PLATFORM;
      const animaId = typeof d.animaId === 'string' ? d.animaId.trim() : '';
      const prompt = typeof d.prompt === 'string' ? d.prompt.trim().slice(0, 8000) : '';
      if (state && P?.served && animaId && prompt) {
        P.api('POST', `/api/v2/anima/minds/${encodeURIComponent(animaId)}/wake`, { prompt }).then((r) => {
          try {
            frame.contentWindow.postMessage({
              type: 'xeno-remote:anima-wake',
              state,
              ok: Boolean(r?.ok),
              run: r?.d?.run || null,
              error: r?.ok ? null : (r?.d?.error || 'Could not wake Mind'),
            }, ORIGIN());
          } catch {}
        }).catch(() => {});
      }
      return;
    }
    // The Agent panel rows open the workspace's own screens, in its own design (owner, 15 Nov 2026: "the
    // interface for them needs to be built based on the design of the XENO platform"). Only allowlisted keys are accepted.
    if (d && d.type === 'xeno-remote:open-platform') {
      const target = typeof d.screen === 'string' && Object.hasOwn(PLATFORM_SCREENS, d.screen) ? PLATFORM_SCREENS[d.screen] : null;
      if (target && onAgent()) X().go('global', target);
      return;
    }
    if (!d || d.type !== 'xeno-remote:view' || typeof d.path !== 'string') return;
    const was = signedIn; signedIn = d.signedIn === true;
    const view = viewOf(d.path);
    if (view !== shown && onAgent()) { shown = view; X().go('product', { product: 'agent', item: view || null }); }
    else if (was !== signedIn) { try { X()?.render?.(); } catch {} }
  });

  const page = () => {
    const v = here();
    const inAnima = isAnimaView(v);
    const inSwarms = v === 'anima/Swarms';
    const mindsCount = (window.XENO_ANIMA?.minds?.() || []).length;
    const pulse = window.XENO_HOME_LIVE?.snapshot?.()?.animaPulse;
    const acpOn = (pulse?.acpBridgesOnline || 0) > 0;
    const tabBar = `<div class="xar-tabs" role="tablist" data-xar-tabs>
      <button class="xar-tab" role="tab" aria-selected="${!inAnima}" data-xar-tab="agent">Agent · Cloud &amp; PCs</button>
      <button class="xar-tab" role="tab" aria-selected="${inAnima && !inSwarms}" data-xar-tab="anima">Anima · 24/7${mindsCount ? `<span class="xar-tab-badge">${mindsCount}</span>` : ''}</button>
      <button class="xar-tab" role="tab" aria-selected="${inSwarms}" data-xar-tab="swarms">Swarms</button>
      <span class="xar-tabs-right">
        <span>${acpOn ? 'Personal ACP Online (0 cr)' : 'XENO API & Cloud VM Ready'}</span>
      </span>
    </div>`;
    if (inAnima && window.XENO_ANIMA?.served) {
      const sub = v === 'anima' ? null : v.slice('anima/'.length);
      return `<div class="xar-shell" data-xar-anima-shell>${tabBar}<div class="xar-anima-wrap" data-xar-anima>${window.XENO_ANIMA.route(sub)}</div></div>`;
    }
    return `<div class="xar-shell">${tabBar}<div class="xar-host" data-xar-frame>Opening XENO Agent…</div></div>`;
  };

  document.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-xar-tab]');
    if (!tab) return;
    e.preventDefault();
    e.stopPropagation();
    const t = tab.dataset.xarTab;
    if (t === 'agent') X()?.go?.('product', { product: 'agent', item: null });
    else if (t === 'anima') X()?.go?.('product', { product: 'agent', item: 'anima' });
    else if (t === 'swarms') X()?.go?.('product', { product: 'agent', item: 'anima/Swarms' });
  });

  /** PC names by id, from the label each PC registered with (`/api/account/remote-pcs`). The server already holds these;
   *  the sealed page is never asked, so it still tells this page only ids. Chat and project names stay sealed. */
  let pcNames = null, pcNamesAsked = false;
  const pcNameOf = (id) => {
    if (!pcNames && !pcNamesAsked) {
      pcNamesAsked = true;
      const P = window.XENO_PLATFORM;
      if (P && P.served) void P.api('GET', '/api/account/remote-pcs').then((r) => {
        const rows = r && r.ok && r.d && Array.isArray(r.d.pcs) ? r.d.pcs : [];
        pcNames = new Map();
        for (const p of rows) if (p && typeof p.name === 'string') { if (p.id) pcNames.set(String(p.id), p.name); if (p.installationId) pcNames.set(String(p.installationId), p.name); }
        if (rows.length && onAgent()) { try { X()?.render?.(); } catch {} }
      }).catch(() => { pcNamesAsked = false; });
    }
    return (pcNames && pcNames.get(id)) || 'PC';
  };

  /** The breadcrumb for a view: the PC by its name, then what kind of place it is (a chat's or project's name is sealed). */
  const trail = (item) => {
    const v = viewOf(item); if (!v) return ['Cloud']; if (v === 'pcs') return ['Your PCs'];
    if (v === 'anima') return ['Anima']; if (v === 'anima/Swarms') return ['Anima', 'Swarms']; if (v.startsWith('anima/')) return ['Anima', window.XENO_ANIMA?.label?.(v.split('/')[1]) || 'Mind'];
    if (v.startsWith('cloud')) return ['Cloud', 'Chat'];
    const pc = pcNameOf(v.split('/')[1]);
    return /\/c\//.test(v) ? [pc, 'Chat'] : /\/w\//.test(v) ? [pc, 'Project'] : [pc];
  };

  // The workspace's own left panel is under the frame on Cloud & PCs (see fit). When viewing Anima or Swarms,
  // the remote side iframe is hidden, so we populate the left panel with Anima's native Mind & Swarm navigation.
  const panel = () => {
    const v = here();
    if (isAnimaView(v) && window.XENO_ANIMA?.sidebar) {
      const sub = v === 'anima' ? '' : v.slice('anima/'.length);
      return window.XENO_ANIMA.sidebar(sub);
    }
    return '<div class="xar-under" aria-hidden="true"></div>';
  };

  // The slot is drawn anew whenever the workspace redraws, at any depth, so the whole main area is watched, and the left panel
  // too, since its body is part of what the frame lies over; one look per frame is enough.
  let due = false;
  const soon = () => { if (due) return; due = true; requestAnimationFrame(() => { due = false; place(); }); };
  const watch = () => { const main = document.getElementById('main'); if (!main) return setTimeout(watch, 50); const seen = new MutationObserver(soon); seen.observe(main, { childList: true, subtree: true }); const sidePanel = document.getElementById('panel'); if (sidePanel) seen.observe(sidePanel, { childList: true, attributes: true, attributeFilter: ['inert'] }); sidePanel?.addEventListener('transitionend', fit); main.addEventListener('transitionend', fit); place(); };
  addEventListener('resize', fit);
  new MutationObserver(() => sendLook(false)).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-mode'] });
  watch();

  window.XENO_AGENT_REMOTE = { page, trail, panel, viewOf };
})();
