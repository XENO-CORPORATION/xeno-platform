/* product-onboarding.js — Shared Global XENO Product Onboarding Engine (v1.0 LOCKED, 2026-12-04)
 *
 * Single reusable two-phase onboarding runtime for every XENO product (Compute, Depot, Storage,
 * Shell, Motion, Pixel, Sound, Creator, etc.) per XENO PRODUCT ONBOARDING - SPEC.md:
 *   Phase 1 — Verbatim #modeIntro two-sided overview sheet (.adc.adx.mi.rp + 1200x760 .mw-cam)
 *   Phase 2 — Full-bleed isolated simulated workspace (.po-sandbox) + floating .rp / .pl spotlight guide
 *
 * Hard invariants:
 *   1. Zero side effects in Phase 2 sandbox: simulated actions operate strictly in-memory inside #poSandbox.
 *   2. Real product CSS & live theme tokens only (theme.js + compute.css / product stylesheets).
 *   3. Voice narration defaults to off (never surprise-autoplays); Web Speech API + audioUrl hook for v1.1 R2 clips.
 *   4. Auto-opens once per product via localStorage `xw.productIntroSeen[productId]`; always dismissible & reopenable.
 */
(() => {
  const SEEN_KEY = 'xw.productIntroSeen';
  const PINS_KEY = 'xw.productPins';
  const MW = { W: 1200, H: 760, RAIL: 56, SIDE: 300 };

  const manifests = (window.XENO_PRODUCT_ONBOARDING = window.XENO_PRODUCT_ONBOARDING || {});
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const X = () => window.XW;
  const ic = (k) => {
    const FALLBACK = {
      x: '<path d="M18 6 6 18M6 6l12 12"/>',
      check: '<path d="m5 12 4.5 4.5L19 7"/>',
      play: '<polygon points="6 4 20 12 6 20 6 4"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      open: '<path d="M14 5h5v5M19 5l-9 9M10 6H6a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-4"/>',
      side: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
      volume: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a9 9 0 0 1 0 14"/>',
      mute: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="m22 9-6 6M16 9l6 6"/>',
      reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
      help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 .8c0 1.7-2.5 2-2.5 3.7"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>',
    };
    if (k === 'volume' || k === 'mute' || k === 'reset') {
      return `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${FALLBACK[k]}</svg>`;
    }
    const xic = X()?.ic;
    if (xic) {
      const got = xic(k);
      if (got && /<(path|circle|rect|polygon|line|polyline)/.test(got)) return got;
    }
    return `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${FALLBACK[k] || FALLBACK.open}</svg>`;
  };
  const markSvg = (key) => {
    const m = window.XENO_MODE_MARKS?.[key] || window.XENO_MODE_MARKS?.dev;
    return m?.svg || '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4" fill="#18181b" stroke="#52525b"/><path d="m8 8 8 8m0-8-8 8" stroke="#fafafa" stroke-width="2" stroke-linecap="round"/></svg>';
  };
  const toast = (msg) => X()?.toast?.(msg);

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : fallback;
    } catch { return fallback; }
  }
  function writeJson(key, obj) {
    try { localStorage.setItem(key, JSON.stringify(obj)); } catch {}
  }

  function hasSeen(productId) {
    return Boolean(readJson(SEEN_KEY, {})[productId]);
  }
  function markSeen(productId) {
    const seen = readJson(SEEN_KEY, {});
    seen[productId] = Date.now();
    writeJson(SEEN_KEY, seen);
  }
  function resetSeen(productId) {
    const seen = readJson(SEEN_KEY, {});
    if (productId) delete seen[productId];
    else { for (const k of Object.keys(seen)) delete seen[k]; }
    writeJson(SEEN_KEY, seen);
  }
  function getPins(manifest) {
    const saved = readJson(PINS_KEY, {})[manifest.id];
    const validIds = new Set((manifest.areas || []).map((a) => a.id));
    if (Array.isArray(saved)) return saved.filter((id) => validIds.has(id));
    return (manifest.areas || []).filter((a) => a.defaultPin).map((a) => a.id);
  }
  function savePins(productId, pins) {
    const all = readJson(PINS_KEY, {});
    all[productId] = [...pins];
    writeJson(PINS_KEY, all);
  }

  // ===== VOICE NARRATION ENGINE (Web Speech API fallback + v1.1 R2 audioUrl hook) =====
  const Voice = {
    enabled: false,
    speaking: false,
    caption: '',
    audio: null,
    pickVoice() {
      if (!('speechSynthesis' in window)) return null;
      const vs = window.speechSynthesis.getVoices() || [];
      return vs.find((v) => /Aria|Jenny|Guy|Natural|Google US English/i.test(v.name) && /^en/i.test(v.lang))
        || vs.find((v) => /^en/i.test(v.lang)) || vs[0] || null;
    },
    stop() {
      this.speaking = false;
      if (this.audio) {
        try { this.audio.pause(); this.audio.currentTime = 0; } catch {}
        this.audio = null;
      }
      try { window.speechSynthesis?.cancel(); } catch {}
      this.syncUI();
    },
    say(text, audioUrl) {
      this.caption = text || '';
      this._lastUrl = audioUrl || null;
      if (!this.enabled || (!text && !audioUrl)) { this.stop(); return; }
      this.stop();
      if (audioUrl) {
        try {
          const a = new Audio(audioUrl);
          this.audio = a;
          a.onplay = () => { this.speaking = true; this.syncUI(); };
          a.onended = () => { this.speaking = false; this.audio = null; this.syncUI(); };
          a.onerror = () => { this.audio = null; this._speakTTS(text); };
          this.speaking = true;
          this.syncUI();
          a.play().catch(() => { this.audio = null; this._speakTTS(text); });
          return;
        } catch {}
      }
      this._speakTTS(text);
    },
    _speakTTS(text) {
      if (!text) return;
      try {
        if (!('speechSynthesis' in window)) return;
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        const v = this.pickVoice();
        if (v) u.voice = v;
        u.rate = 1.03;
        u.onstart = () => { this.speaking = true; this.syncUI(); };
        u.onend = () => { this.speaking = false; this.syncUI(); };
        u.onerror = () => { this.speaking = false; this.syncUI(); };
        this.speaking = true;
        this.syncUI();
        window.speechSynthesis.speak(u);
      } catch {
        this.speaking = false;
        this.syncUI();
      }
    },
    toggle(on) {
      this.enabled = on === undefined ? !this.enabled : Boolean(on);
      if (!this.enabled) this.stop();
      else if (this.caption || this._lastUrl) this.say(this.caption, this._lastUrl);
      this.syncUI();
    },
    syncUI() {
      document.querySelectorAll('#modeIntro[data-product-intro] [data-voice-toggle]').forEach((b) => {
        b.setAttribute('aria-pressed', String(this.enabled));
        const eq = b.querySelector('.voice-eq');
        if (eq) eq.classList.toggle('speaking', this.enabled && this.speaking);
      });
      const def = document.querySelector('#modeIntro[data-product-intro] [data-mi-voice]');
      if (def) def.checked = this.enabled;
      const np = document.querySelector('#modeIntro[data-product-intro] .mi-narr-pill');
      if (np) {
        np.classList.toggle('speaking', this.enabled && this.speaking);
        const eq = np.querySelector('.voice-eq');
        if (eq) eq.classList.toggle('speaking', this.enabled && this.speaking);
        const lb = np.querySelector('[data-narr-lbl]');
        if (lb) lb.textContent = this.enabled ? (this.speaking ? 'Narrating…' : 'Voice ready') : 'Audio off';
      }
      const vb = document.querySelector('#poGuideCard .fg-voice-ib');
      if (vb) {
        vb.setAttribute('aria-pressed', String(this.enabled));
        vb.setAttribute('title', this.enabled ? 'Mute voice' : 'Narrate with AI voice');
        vb.innerHTML = this.enabled && this.speaking
          ? '<span class="voice-eq speaking"><i></i><i></i><i></i></span>'
          : ic(this.enabled ? 'volume' : 'mute');
      }
    },
  };
  try { window.speechSynthesis?.getVoices?.(); } catch {}

  // ===== ACTIVE SESSION STATE =====
  let introSeq = 0;
  let introCleanup = null;

  const Session = {
    manifest: null,
    sandboxEl: null,
    guideLayer: null,
    cursorEl: null,
    state: null,
    guideActive: false,
    guideCompleted: false,
    step: 0,
    timers: [],
    sandboxUnbind: null,
  };

  function later(fn, ms) {
    const id = setTimeout(() => {
      Session.timers = Session.timers.filter((x) => x !== id);
      fn();
    }, ms);
    Session.timers.push(id);
    return id;
  }
  function clearTimers() {
    for (const id of Session.timers) clearTimeout(id);
    Session.timers = [];
  }

  function ensureModeIntroEl() {
    let d = document.getElementById('modeIntro');
    if (!d) {
      d = document.createElement('div');
      d.id = 'modeIntro';
      document.body.appendChild(d);
    }
    return d;
  }

  function closeIntroEl(done) {
    const d = document.getElementById('modeIntro');
    if (introCleanup) { try { introCleanup(); } catch {} introCleanup = null; }
    introSeq++;
    if (!d || !d.classList.contains('on') || !d.hasAttribute('data-product-intro')) {
      return done?.();
    }
    clearTimeout(d._poCloseT);
    d.classList.add('closing');
    const ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 40 : 180;
    d._poCloseT = setTimeout(() => {
      d.classList.remove('on', 'closing');
      d.removeAttribute('data-product-intro');
      d.innerHTML = '';
      if (!Session.sandboxEl) document.documentElement.classList.remove('modal-open');
      done?.();
    }, ms);
  }

  // ===== PHASE 1: VERBATIM #modeIntro TWO-SIDED PRODUCT OVERVIEW SHEET =====
  function openIntro(productId, initialTab) {
    const manifest = manifests[productId];
    if (!manifest) return false;
    stopGuide(false);
    unmountSandbox();

    const d = ensureModeIntroEl();
    clearTimeout(d._poCloseT);
    if (introCleanup) { try { introCleanup(); } catch {} introCleanup = null; }

    markSeen(productId);
    const pins = getPins(manifest);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scenes = manifest.introScenes || [];
    const firstSceneId = initialTab && scenes.some((s) => s.id === initialTab) ? initialTab : (scenes[0]?.id || 'overview');
    const groups = [];
    for (const a of (manifest.areas || [])) {
      if (!groups.includes(a.group)) groups.push(a.group);
    }
    const maxSlots = Math.max(1, (manifest.areas || []).length);
    const userInitial = (window.XENO_PLATFORM?.user?.name || window.XENO_PLATFORM?.user?.email || 'X').trim().charAt(0).toUpperCase() || 'X';

    const tileHtml = (a) => `
      <button type="button" class="mi-chip mi-tile" data-mi-pin="${esc(a.id)}" aria-pressed="${pins.includes(a.id)}" title="${esc(a.name)} — ${esc(a.blurb)}">
        <span class="mi-tile-ic">${ic(a.icon)}</span>
        <span class="mi-tile-t"><b><span>${esc(a.name)}</span>${a.core ? '<em>Core</em>' : ''}</b><small>${esc(a.blurb)}</small></span>
        <i class="mi-tick">${ic('check')}</i>
      </button>`;

    d.setAttribute('data-product-intro', manifest.id);
    d.dataset.mode = manifest.mark || 'dev';
    d.innerHTML = `
      <div class="adc-back" data-mi-skip></div>
      <div class="adc adx mi rp" role="dialog" aria-modal="true" aria-labelledby="mi-title" aria-describedby="mi-lead">
        <section class="pl adp mi-prev" aria-label="Interactive preview of ${esc(manifest.name)}">
          <div class="adp-top">
            <div class="pl-seg mi-seg" role="tablist" aria-label="Preview" data-seg="mi-view" style="--i:0;--n:${scenes.length || 3}">
              ${scenes.map((s, idx) => `<button type="button" role="tab" aria-selected="${idx === 0}" aria-checked="${idx === 0}" data-mi-view="${esc(s.id)}">${esc(s.label)}</button>`).join('')}
            </div>
            <div class="adp-top-r">
              ${scenes.map((s, idx) => `<span class="mi-live${idx > 0 ? ' mi-hint' : ''}" data-for="${esc(s.id)}"${idx > 0 ? ' hidden' : ''}>${esc(s.live)}</span>`).join('')}
              <button type="button" class="po-voice-btn" data-voice-toggle aria-pressed="${Voice.enabled}" title="Toggle AI voice narration">
                <span class="voice-eq"><i></i><i></i><i></i></span><span>Narrate</span>
              </button>
            </div>
          </div>

          <div class="mi-stage" data-view="${esc(firstSceneId)}">
            <div class="mw-cam">
              <div class="mw" data-state="${esc(firstSceneId)}" aria-hidden="true">
                <div class="mw-rail">
                  <span class="mw-mark">${markSvg(manifest.mark)}</span>
                  ${scenes.map((s) => `<span class="mw-rb" data-r="${esc(s.id)}" title="${esc(s.label)}">${ic(s.railIcon || 'side')}</span>`).join('')}
                  <i class="mw-sep"></i>
                  <span class="mw-pins"></span>
                  <span class="mw-sp"></span>
                  <span class="mw-rb" title="Usage">${ic('chart')}</span>
                  <span class="mw-av">${esc(userInitial)}</span>
                </div>
                <div class="mw-side">
                  <div class="mw-side-in">
                    <div class="mi-ph"><b>${esc(manifest.name)}</b><span>${(manifest.areas || []).length} views</span></div>
                    <div class="mi-new">${ic('plus')}<span>${esc(manifest.primaryActionLabel || 'New item')}</span></div>
                    <div class="mi-cap">Pinned <span class="mi-n"></span></div>
                    <div class="mi-pins"></div>
                    <div class="mi-cap">All ${esc(manifest.shortName || manifest.name)} Views</div>
                    ${(manifest.areas || []).map((a, i) => `<div class="mi-row mi-zone" style="--d:${i}" data-mw-area="${esc(a.id)}">${ic(a.icon)}<span>${esc(a.name)}</span><i class="cm-dot${a.core ? ' ok' : ''}"></i></div>`).join('')}
                  </div>
                </div>
                <div class="mw-main cm">
                  <span class="mw-open" data-r="${esc(scenes[0]?.id || 'overview')}" title="Open sidebar">${ic('side')}</span>
                  <div class="mw-prod-host" data-po-mini-host></div>
                  <div class="mw-cm-drawer" data-po-mini-drawer>${manifest.miniDrawerHtml ? manifest.miniDrawerHtml({ esc, ic }) : ''}</div>
                </div>
                <div class="mw-cursor"><svg viewBox="0 0 24 24"><path d="M5 3l14 8.5-6.2 1.4L9.6 19z" fill="#fafafa" stroke="#0a0a0a" stroke-width="1.2" stroke-linejoin="round"/></svg><i></i></div>
              </div>
            </div>
          </div>

          <div class="adp-foot">
            <p class="adp-cap" data-po-cap>${esc(scenes[0]?.caption || '')}</p>
            <span class="mi-narr-pill"><span class="voice-eq"><i></i><i></i><i></i></span><span data-narr-lbl>Audio off</span></span>
          </div>
        </section>

        <section class="pl adx-copy mi-copy">
          <button type="button" class="pp-ib adx-close" data-mi-skip aria-label="Close">${ic('x')}</button>
          <span class="adx-eyebrow mi-eye"><span class="mi-mk">${markSvg(manifest.mark)}</span>${esc(manifest.name)} <span>First time here</span></span>
          <h2 id="mi-title">${esc(manifest.headline)}</h2>
          <p id="mi-lead" class="adx-lead">${manifest.leadHtml || esc(manifest.lead)}</p>

          <div class="mi-pick">
            <div class="mi-pickh">
              <span class="mi-pickt"><b>Pin your ${esc(manifest.shortName || manifest.name)} workspace</b><small>Click to pin to your rail &amp; sidebar — hover to preview each screen on the left.</small></span>
              <span class="mi-slots"><span class="mi-slotbar">${Array.from({ length: maxSlots }, (_, i) => `<i data-slot="${i}"></i>`).join('')}</span><span class="mi-count"></span></span>
            </div>
            <div class="mi-grid">
              ${groups.map((g) => `<span class="mi-sec">${esc(g)}</span>${(manifest.areas || []).filter((a) => a.group === g).map(tileHtml).join('')}`).join('')}
            </div>
          </div>

          <label class="mi-defcard">
            <input type="checkbox" data-mi-voice ${Voice.enabled ? 'checked' : ''}>
            <span class="mi-defic">${ic('volume')}</span>
            <span class="adx-st"><b>Narrate walkthrough with AI voice</b><small>Spoken step-by-step guidance synced with the floating interactive guide</small></span>
            <span class="adx-sw"><i></i></span>
          </label>

          <div class="adc-btns adx-btns">
            <button type="button" class="us-ghost" data-mi-skip>${esc(manifest.skipLabel || `Skip to ${manifest.shortName || manifest.name}`)}</button>
            <button type="button" class="us-primary" data-mi-start>Start guide<kbd>Enter</kbd></button>
          </div>
        </section>
      </div>`;

    d.classList.remove('closing');
    d.classList.add('on');
    document.documentElement.classList.add('modal-open');

    const stage = d.querySelector('.mi-stage');
    const cam = d.querySelector('.mw-cam');
    const mw = d.querySelector('.mw');
    const cursor = d.querySelector('.mw-cursor');
    const drawer = d.querySelector('[data-po-mini-drawer]');
    const host = d.querySelector('[data-po-mini-host]');
    const seg = d.querySelector('.mi-seg');
    const capEl = d.querySelector('[data-po-cap]');

    let curView = firstSceneId;
    let firstCam = true;
    let hoverTimer = 0;

    const camera = () => {
      if (!stage || !cam) return;
      if (firstCam) {
        firstCam = false;
        cam.classList.add('mw-settle');
        requestAnimationFrame(() => requestAnimationFrame(() => cam.classList.remove('mw-settle')));
      }
      const W = stage.clientWidth || 720;
      const H = stage.clientHeight || 520;
      const fit = Math.min(W / MW.W, H / MW.H);
      const near = curView === (scenes[0]?.id || 'overview');
      const s = near ? Math.min(fit * 1.35, (H - 24) / 600) : fit;
      const tx = near ? W * 0.36 - ((MW.RAIL + MW.SIDE) / 2) * s : (W - MW.W * s) / 2;
      const ty = near ? 12 : (H - MW.H * s) / 2;
      cam.style.transform = `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) scale(${s.toFixed(4)})`;
      cam.dataset.s = String(s);
    };

    const paintPins = () => {
      const pinsEl = d.querySelector('.mi-pins');
      const railPinsEl = d.querySelector('.mw-pins');
      if (pinsEl) {
        pinsEl.innerHTML = pins.length
          ? pins.map((pid) => {
              const a = (manifest.areas || []).find((x) => x.id === pid);
              return a ? `<div class="mi-row mi-pinrow" data-p="${esc(pid)}">${ic(a.icon)}<span>${esc(a.name)}</span></div>` : '';
            }).join('')
          : '<div class="mi-none">Nothing pinned — pick views on the right</div>';
      }
      if (railPinsEl) {
        railPinsEl.innerHTML = pins.map((pid) => {
          const a = (manifest.areas || []).find((x) => x.id === pid);
          return a ? `<span class="mw-rb mw-pin" data-p="${esc(pid)}">${ic(a.icon)}</span>` : '';
        }).join('');
      }
      const nEl = d.querySelector('.mi-n');
      if (nEl) nEl.textContent = String(pins.length);
      const cntEl = d.querySelector('.mi-count');
      if (cntEl) cntEl.textContent = `${pins.length} of ${maxSlots}`;
      d.querySelectorAll('.mi-slotbar i').forEach((el, i) => el.classList.toggle('on', i < pins.length));
      d.querySelectorAll('[data-mi-pin]').forEach((b) => b.setAttribute('aria-pressed', String(pins.includes(b.dataset.miPin))));
    };
    paintPins();

    const pause = (ms, token) => new Promise((r) => setTimeout(() => r(token === introSeq), reduce ? 0 : ms));
    const at = (el) => {
      const s = +cam.dataset.s || 1;
      const a = el.getBoundingClientRect();
      const c = mw.getBoundingClientRect();
      return { x: (a.left - c.left + a.width / 2) / s, y: (a.top - c.top + a.height / 2) / s };
    };

    const sceneCtx = {
      host,
      drawer,
      cursor,
      esc,
      ic,
      pause,
      at,
      renderScreen: (sceneId, focusArea) => {
        if (host && manifest.miniScreen) host.innerHTML = manifest.miniScreen({ sceneId, focusArea, pins, esc, ic });
      },
    };

    const setTabUI = (v) => {
      curView = v;
      const idx = Math.max(0, scenes.findIndex((s) => s.id === v));
      const sc = scenes[idx] || scenes[0];
      stage.dataset.view = v;
      mw.dataset.state = v;
      seg.style.setProperty('--i', String(idx));
      seg.querySelectorAll('button').forEach((b) => {
        const on = b.dataset.miView === v;
        b.setAttribute('aria-selected', String(on));
        b.setAttribute('aria-checked', String(on));
      });
      d.querySelectorAll('.mi-live').forEach((x) => { x.hidden = x.dataset.for !== v; });
      if (capEl && sc) capEl.textContent = sc.caption || '';
      camera();
      if (sc) Voice.say(sc.narration, sc.audioUrl);
    };

    async function playScene(v, focusArea) {
      const token = ++introSeq;
      cursor?.classList.remove('on', 'click');
      drawer?.classList.remove('open');
      sceneCtx.renderScreen(v, focusArea);
      setTabUI(v);
      if (focusArea) return;
      const sc = scenes.find((s) => s.id === v);
      if (sc && typeof sc.play === 'function') {
        await sc.play({ ...sceneCtx, token, pause: (ms) => pause(ms, token) });
      }
    }

    const copy = d.querySelector('.mi-copy');
    const LEVELS = ['mi-d1', 'mi-d2', 'mi-d3', 'mi-d4'];
    const fitCopy = () => {
      if (!copy) return;
      copy.classList.remove(...LEVELS);
      for (const lv of LEVELS) {
        if (copy.scrollHeight - copy.clientHeight <= 1) break;
        copy.classList.add(lv);
      }
    };
    fitCopy();
    requestAnimationFrame(() => requestAnimationFrame(fitCopy));

    const onResize = () => {
      if (d.classList.contains('on') && d.hasAttribute('data-product-intro')) {
        camera();
        fitCopy();
      }
    };
    const onKeyDown = (e) => {
      if (!d.classList.contains('on') || !d.hasAttribute('data-product-intro')) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); skipIntro(); }
      else if (e.key === 'Enter' && !e.target.closest('button:not([data-mi-start]),input,select,textarea')) {
        e.preventDefault(); e.stopPropagation(); startGuideFromIntro();
      }
    };
    addEventListener('resize', onResize);
    addEventListener('keydown', onKeyDown, true);

    const onMouseOver = (e) => {
      const c = e.target.closest('[data-mi-pin]');
      if (!c || curView === (scenes[0]?.id || 'overview')) return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => {
        drawer?.classList.remove('open');
        sceneCtx.renderScreen(curView, c.dataset.miPin);
      }, 140);
    };
    d.addEventListener('mouseover', onMouseOver);

    introCleanup = () => {
      clearTimeout(hoverTimer);
      removeEventListener('resize', onResize);
      removeEventListener('keydown', onKeyDown, true);
      d.removeEventListener('mouseover', onMouseOver);
    };

    const startGuideFromIntro = () => {
      savePins(manifest.id, pins);
      manifest.onPinsSaved?.(pins);
      closeIntroEl(() => openGuide(manifest.id, 0));
    };
    const skipIntro = () => {
      savePins(manifest.id, pins);
      manifest.onPinsSaved?.(pins);
      Voice.stop();
      closeIntroEl();
    };

    d.onclick = (e) => {
      const vBtn = e.target.closest('[data-mi-view]');
      if (vBtn) { e.preventDefault(); return playScene(vBtn.dataset.miView); }
      const rBtn = e.target.closest('[data-r]');
      if (rBtn) { e.preventDefault(); return playScene(rBtn.dataset.r); }
      if (e.target.closest('[data-voice-toggle]')) { e.preventDefault(); Voice.toggle(); return; }
      const pinBtn = e.target.closest('[data-mi-pin]');
      if (pinBtn) {
        e.preventDefault();
        const pid = pinBtn.dataset.miPin;
        const idx = pins.indexOf(pid);
        if (idx >= 0) pins.splice(idx, 1);
        else pins.push(pid);
        savePins(manifest.id, pins);
        paintPins();
        d.querySelector(`.mi-pinrow[data-p="${pid}"]`)?.classList.add('mi-in');
        mw.querySelector(`.mw-pin[data-p="${pid}"]`)?.classList.add('mi-in');
        return;
      }
      if (e.target.closest('[data-mi-start]')) { e.preventDefault(); return startGuideFromIntro(); }
      if (e.target.closest('[data-mi-skip]')) { e.preventDefault(); return skipIntro(); }
    };
    d.querySelector('[data-mi-voice]')?.addEventListener('change', (e) => Voice.toggle(e.target.checked));

    playScene(firstSceneId);
    Voice.syncUI();
    return true;
  }

  // ===== PHASE 2: FULL-BLEED ISOLATED SANDBOX + FLOATING .rp / .pl SPOTLIGHT GUIDE =====
  function ensurePhase2Dom() {
    let sb = document.getElementById('poSandbox');
    if (!sb) {
      sb = document.createElement('div');
      sb.id = 'poSandbox';
      sb.className = 'po-sandbox';
      document.body.appendChild(sb);
    }
    let gl = document.getElementById('poGuideLayer');
    if (!gl) {
      gl = document.createElement('div');
      gl.id = 'poGuideLayer';
      gl.className = 'po-guide-layer';
      gl.setAttribute('aria-live', 'polite');
      gl.innerHTML = `
        <div class="po-guide-dim" id="poGuideDim"></div>
        <div class="po-guide-ring" id="poGuideRing"></div>
        <div class="po-guide-tag" id="poGuideTag"><i></i><span></span></div>
        <div class="rp fg-card" id="poGuideCard" role="dialog" aria-label="Interactive Product Guide"></div>`;
      document.body.appendChild(gl);
    }
    let cur = document.getElementById('poSimCursor');
    if (!cur) {
      cur = document.createElement('div');
      cur.id = 'poSimCursor';
      cur.className = 'po-cursor';
      cur.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 3l14 8.5-6.2 1.4L9.6 19z" fill="#fafafa" stroke="#0a0a0a" stroke-width="1.2" stroke-linejoin="round"/></svg><i></i>';
      document.body.appendChild(cur);
    }
    Session.sandboxEl = sb;
    Session.guideLayer = gl;
    Session.cursorEl = cur;
  }

  function makeSandboxApi() {
    const m = Session.manifest;
    const api = {
      manifest: m,
      state: Session.state,
      root: Session.sandboxEl,
      esc,
      ic,
      markSvg,
      toast,
      later,
      isGuideActive: () => Session.guideActive,
      currentStep: () => Session.step,
      advanceTo: (idx) => { if (Session.guideActive) goStep(idx); },
      rerender: () => renderSandbox(),
      repositionGuide: () => { if (Session.guideActive) requestAnimationFrame(() => positionGuide()); },
      openIntro: (tab) => openIntro(m.id, tab),
      restartGuide: () => startGuideAt(0),
      exitSandbox: () => exitAll(),
      resetState: () => {
        clearTimers();
        Session.state = m.sandbox.createInitialState(getPins(m));
        api.state = Session.state;
        renderSandbox();
        toast('Sandbox reset');
      },
    };
    return api;
  }

  function renderSandbox() {
    if (!Session.manifest || !Session.sandboxEl || !Session.state) return;
    const api = makeSandboxApi();
    Session.manifest.sandbox.render(api);
    if (Session.guideActive) {
      renderGuideCard(false);
      requestAnimationFrame(() => positionGuide());
    }
    Voice.syncUI();
  }

  function mountSandbox(manifest) {
    unmountSandbox();
    ensurePhase2Dom();
    Session.manifest = manifest;
    Session.state = manifest.sandbox.createInitialState(getPins(manifest));
    Session.sandboxEl.classList.add('on');
    document.documentElement.classList.add('modal-open');
    const api = makeSandboxApi();
    if (typeof manifest.sandbox.bind === 'function') {
      Session.sandboxUnbind = manifest.sandbox.bind(api) || null;
    }
    renderSandbox();
  }

  function unmountSandbox() {
    clearTimers();
    if (Session.sandboxUnbind) { try { Session.sandboxUnbind(); } catch {} Session.sandboxUnbind = null; }
    if (Session.sandboxEl) {
      Session.sandboxEl.classList.remove('on');
      Session.sandboxEl.innerHTML = '';
    }
    Session.state = null;
    if (!document.getElementById('modeIntro')?.classList.contains('on')) {
      document.documentElement.classList.remove('modal-open');
    }
  }

  function stopGuide(keepSandbox = true) {
    Session.guideActive = false;
    Session.guideCompleted = false;
    if (Session.guideLayer) Session.guideLayer.classList.remove('on');
    if (Session.cursorEl) Session.cursorEl.classList.remove('on', 'click');
    Voice.stop();
    if (!keepSandbox) unmountSandbox();
  }

  function exitAll() {
    closeIntroEl();
    stopGuide(false);
    Session.manifest = null;
  }

  function activeTargetEl() {
    if (Session.guideCompleted || !Session.manifest || !Session.sandboxEl) return null;
    const st = Session.manifest.guideSteps?.[Session.step];
    if (!st) return null;
    const api = makeSandboxApi();
    const sel = typeof st.resolveTarget === 'function' ? st.resolveTarget(api) : st.target;
    if (!sel) return null;
    return Session.sandboxEl.querySelector(sel);
  }

  function renderGuideCard(animate = false) {
    const card = document.getElementById('poGuideCard');
    const m = Session.manifest;
    if (!card || !m) return;
    const steps = m.guideSteps || [];

    if (Session.guideCompleted) {
      const done = m.completion || {};
      const items = done.items || [];
      card.innerHTML = `
        <div class="pl fg-p-main">
          <div class="fg-head">
            <span class="fg-mk">${markSvg(m.mark)}</span>
            <span class="fg-step-num">Done · ${steps.length} of ${steps.length}</span>
            <span class="fg-slots">${steps.map(() => '<button type="button" class="done" tabindex="-1"></button>').join('')}</span>
            <button type="button" class="pp-ib" data-po-guide-exit-all aria-label="Close">${ic('x')}</button>
          </div>
          <h3 class="fg-title">${esc(done.title || `You’re ready for ${m.name}`)}</h3>
          <p class="fg-lead">${done.leadHtml || esc(done.lead || `Everything here works identically on live ${m.name}.`)}</p>
          ${items.length ? `<ul class="fg-done-list">${items.map((txt) => `<li><i>${ic('check')}</i><span>${esc(txt)}</span></li>`).join('')}</ul>` : ''}
        </div>
        <div class="pl fg-p-foot">
          <div class="fg-foot-l">
            <button type="button" class="us-ghost" data-po-guide-intro>Overview</button>
            <button type="button" class="us-ghost" data-po-guide-explore>Sandbox</button>
          </div>
          <div class="fg-foot-r">
            <button type="button" class="us-primary" data-po-guide-exit-all>Back to ${esc(m.shortName || m.name)}<kbd>Enter</kbd></button>
          </div>
        </div>`;
      return;
    }

    const st = steps[Session.step];
    if (!st) return;
    const api = makeSandboxApi();
    const titleTxt = typeof st.title === 'function' ? st.title(api) : st.title;
    const bodyHtml = typeof st.body === 'function' ? st.body(api) : st.body;
    const hasShow = Boolean(st.autoClick);

    card.innerHTML = `
      <div class="pl fg-p-main">
        <div class="fg-head">
          <span class="fg-mk">${markSvg(m.mark)}</span>
          <span class="fg-step-num">${Session.step + 1} / ${steps.length}</span>
          <div class="fg-slots" aria-label="Steps">
            ${steps.map((s, i) => `<button type="button" data-po-guide-jump="${i}" class="${i < Session.step ? 'done' : i === Session.step ? 'now' : ''}" title="Step ${i + 1}"></button>`).join('')}
          </div>
          <button type="button" class="fg-voice-ib" data-po-guide-voice aria-pressed="${Voice.enabled}" title="${Voice.enabled ? 'Mute voice' : 'Narrate with AI voice'}">
            ${Voice.enabled && Voice.speaking ? '<span class="voice-eq speaking"><i></i><i></i><i></i></span>' : ic(Voice.enabled ? 'volume' : 'mute')}
          </button>
          <button type="button" class="pp-ib" data-po-guide-exit-all aria-label="Exit guide" title="Exit guide">${ic('x')}</button>
        </div>
        <h3 class="fg-title">${esc(titleTxt)}</h3>
        <p class="fg-lead">${bodyHtml}</p>
      </div>

      <div class="pl fg-p-foot">
        <div class="fg-foot-l">
          ${Session.step > 0 ? '<button type="button" class="us-ghost" data-po-guide-prev>Back</button>' : '<button type="button" class="us-ghost" data-po-guide-intro>Overview</button>'}
          ${hasShow ? `<button type="button" class="us-ghost" data-po-guide-showme>${ic('play')}Show me</button>` : ''}
        </div>
        <div class="fg-foot-r">
          <button type="button" class="us-primary" data-po-guide-next>${Session.step === steps.length - 1 ? 'Finish' : 'Next'}<kbd>${Session.step === steps.length - 1 ? 'Enter' : '→'}</kbd></button>
        </div>
      </div>`;

    if (animate) {
      card.classList.remove('anim-step');
      void card.offsetWidth;
      card.classList.add('anim-step');
    }
  }

  function positionGuide() {
    if (!Session.guideActive || !Session.manifest) return;
    const ring = document.getElementById('poGuideRing');
    const dim = document.getElementById('poGuideDim');
    const card = document.getElementById('poGuideCard');
    const tag = document.getElementById('poGuideTag');
    if (!ring || !dim || !card || !tag) return;

    if (Session.guideCompleted) {
      ring.style.opacity = '0';
      tag.style.opacity = '0';
      dim.style.clipPath = 'none';
      const cw = card.offsetWidth || 352;
      const ch = card.offsetHeight || 220;
      card.style.left = Math.round((window.innerWidth - cw) / 2) + 'px';
      card.style.top = Math.round((window.innerHeight - ch) / 2) + 'px';
      return;
    }

    const el = activeTargetEl();
    if (!el) {
      ring.style.opacity = '0';
      tag.style.opacity = '0';
      dim.style.clipPath = 'none';
      card.style.left = Math.max(16, (window.innerWidth - (card.offsetWidth || 416)) / 2) + 'px';
      card.style.top = Math.max(16, window.innerHeight - (card.offsetHeight || 300) - 28) + 'px';
      return;
    }

    const r = el.getBoundingClientRect();
    const pad = 6;
    const x1 = Math.max(0, r.left - pad);
    const y1 = Math.max(0, r.top - pad);
    const x2 = Math.min(window.innerWidth, r.right + pad);
    const y2 = Math.min(window.innerHeight, r.bottom + pad);
    ring.style.opacity = '1';
    ring.style.left = x1 + 'px';
    ring.style.top = y1 + 'px';
    ring.style.width = (x2 - x1) + 'px';
    ring.style.height = (y2 - y1) + 'px';

    dim.style.clipPath = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${x1}px ${y1}px, ${x2}px ${y1}px, ${x2}px ${y2}px, ${x1}px ${y2}px, ${x1}px ${y1}px)`;

    const st = Session.manifest.guideSteps[Session.step];
    const api = makeSandboxApi();
    const tagTxt = typeof st.tag === 'function' ? st.tag(api) : st.tag;
    tag.querySelector('span').textContent = tagTxt || '';
    tag.style.opacity = '1';
    const tw = tag.offsetWidth || 130;
    const tx = Math.max(12, Math.min(window.innerWidth - tw - 12, x2 - tw));
    const ty = y1 > 34 ? y1 - 26 : y2 + 6;
    tag.style.left = Math.round(tx) + 'px';
    tag.style.top = Math.round(ty) + 'px';

    // Smart non-overlapping floating placement (never covers target, .cm-drawer, or .cm-modal!)
    const cw = card.offsetWidth || 352;
    const ch = card.offsetHeight || 168;
    const gap = 18;
    const drawerEl = Session.sandboxEl?.querySelector('.cm-drawer');
    const modalEl = Session.sandboxEl?.querySelector('.cm-modal');
    let cx;
    let cy;
    if (drawerEl) {
      const dr = drawerEl.getBoundingClientRect();
      cx = Math.max(16, dr.left - gap - cw);
      cy = Math.min(window.innerHeight - ch - 18, Math.max(18, y1 - 14));
    } else if (modalEl) {
      const mr = modalEl.getBoundingClientRect();
      cx = mr.left - gap - cw >= 16 ? mr.left - gap - cw : Math.min(window.innerWidth - cw - 16, mr.right + gap);
      cy = Math.min(window.innerHeight - ch - 18, Math.max(18, mr.top));
    } else if (st.placement === 'right' && x2 + gap + cw < window.innerWidth - 16) {
      cx = x2 + gap;
      cy = Math.min(window.innerHeight - ch - 18, Math.max(18, y1 - 18));
    } else if (st.placement === 'left' && x1 - gap - cw > 16) {
      cx = x1 - gap - cw;
      cy = Math.min(window.innerHeight - ch - 18, Math.max(18, y1 - 18));
    } else if (st.placement === 'bottom-left') {
      cx = Math.max(16, Math.min(window.innerWidth - cw - 16, x2 - cw));
      cy = Math.min(window.innerHeight - ch - 18, y2 + gap);
    } else {
      cx = Math.max(16, Math.min(window.innerWidth - cw - 16, x1));
      cy = y2 + gap + ch < window.innerHeight - 16 ? y2 + gap : Math.max(18, y1 - gap - ch);
    }
    card.style.left = Math.round(cx) + 'px';
    card.style.top = Math.round(cy) + 'px';
  }

  function goStep(idx) {
    const m = Session.manifest;
    if (!m) return;
    const steps = m.guideSteps || [];
    if (idx >= steps.length) {
      Session.guideCompleted = true;
      Session.step = steps.length;
      renderGuideCard(true);
      requestAnimationFrame(() => positionGuide());
      Voice.say(m.completion?.narration || `You are ready to run ${m.name}.`, m.completion?.audioUrl);
      return;
    }
    Session.guideCompleted = false;
    Session.step = Math.max(0, idx);
    const st = steps[Session.step];
    const api = makeSandboxApi();
    st.setup?.(api);
    renderGuideCard(true);
    requestAnimationFrame(() => requestAnimationFrame(() => positionGuide()));
    Voice.say(st.narration, st.audioUrl);
  }

  function startGuideAt(idx = 0) {
    if (!Session.manifest || !Session.sandboxEl) return;
    Session.guideActive = true;
    Session.guideCompleted = false;
    Session.guideLayer.classList.add('on');
    goStep(idx);
  }

  function showMe() {
    if (!Session.guideActive || Session.guideCompleted || !Session.manifest || !Session.sandboxEl) return;
    const st = Session.manifest.guideSteps[Session.step];
    if (!st || !st.autoClick) return;
    const api = makeSandboxApi();
    const sel = typeof st.autoClick === 'function' ? st.autoClick(api) : st.autoClick;
    const el = sel ? Session.sandboxEl.querySelector(sel) : null;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const cur = Session.cursorEl;
    const cardR = document.getElementById('poGuideCard').getBoundingClientRect();
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { el.click(); return; }
    cur.style.left = (cardR.left + cardR.width / 2) + 'px';
    cur.style.top = (cardR.top + 36) + 'px';
    cur.classList.remove('click');
    cur.classList.add('on');
    void cur.offsetWidth;
    cur.style.left = (r.left + r.width / 2) + 'px';
    cur.style.top = (r.top + r.height / 2) + 'px';
    later(() => {
      cur.classList.add('click');
      later(() => {
        el.click();
        later(() => cur.classList.remove('on', 'click'), 320);
      }, 150);
    }, 520);
  }

  function openGuide(productId, startStep = 0) {
    const manifest = manifests[productId];
    if (!manifest || !manifest.sandbox) return false;
    closeIntroEl();
    markSeen(productId);
    mountSandbox(manifest);
    startGuideAt(startStep);
    return true;
  }

  function openSandbox(productId) {
    const manifest = manifests[productId];
    if (!manifest || !manifest.sandbox) return false;
    closeIntroEl();
    markSeen(productId);
    mountSandbox(manifest);
    stopGuide(true);
    return true;
  }

  function maybeAutoOpen(productId) {
    const manifest = manifests[productId];
    if (!manifest) return false;
    if (hasSeen(productId)) return false;
    if (document.getElementById('modeIntro')?.classList.contains('on')) return false;
    if (document.getElementById('adModal')?.classList.contains('on')) return false;
    if (document.getElementById('cm-modal-root')?.children.length) return false;
    if (Session.sandboxEl?.classList.contains('on')) return false;
    return openIntro(productId);
  }

  // Global event listeners for Phase 2 guide card & keyboard controls
  document.addEventListener('click', (e) => {
    if (!Session.guideActive) return;
    const jmp = e.target.closest('[data-po-guide-jump]');
    if (jmp) { e.preventDefault(); goStep(Number(jmp.dataset.poGuideJump)); return; }
    if (e.target.closest('[data-po-guide-next]')) { e.preventDefault(); goStep(Session.step + 1); return; }
    if (e.target.closest('[data-po-guide-prev]')) { e.preventDefault(); goStep(Session.step - 1); return; }
    if (e.target.closest('[data-po-guide-showme]')) { e.preventDefault(); showMe(); return; }
    if (e.target.closest('[data-po-guide-voice]')) { e.preventDefault(); Voice.toggle(); return; }
    if (e.target.closest('[data-po-guide-intro]')) {
      e.preventDefault();
      const id = Session.manifest?.id;
      if (id) openIntro(id);
      return;
    }
    if (e.target.closest('[data-po-guide-explore]')) {
      e.preventDefault();
      stopGuide(true);
      toast('Interactive sandbox ready — click Exit sandbox anytime');
      return;
    }
    if (e.target.closest('[data-po-guide-exit-all]')) {
      e.preventDefault();
      exitAll();
    }
  });

  window.addEventListener('resize', () => {
    if (Session.guideActive) positionGuide();
  });

  window.addEventListener('keydown', (e) => {
    if (!Session.guideActive) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); exitAll(); return; }
    if (e.key === 'ArrowRight' && !Session.guideCompleted) { e.preventDefault(); e.stopPropagation(); goStep(Session.step + 1); return; }
    if (e.key === 'ArrowLeft' && Session.step > 0 && !Session.guideCompleted) { e.preventDefault(); e.stopPropagation(); goStep(Session.step - 1); return; }
    if (e.key === 'Enter' && Session.guideCompleted) { e.preventDefault(); e.stopPropagation(); exitAll(); }
  }, true);

  window.XENO_ONBOARDING = {
    register(manifest) {
      if (!manifest || !manifest.id) return;
      manifests[manifest.id] = manifest;
    },
    openIntro,
    openGuide,
    openSandbox,
    exitAll,
    maybeAutoOpen,
    hasSeen,
    markSeen,
    resetSeen,
    getPins: (id) => (manifests[id] ? getPins(manifests[id]) : []),
    isActive: () => Boolean(Session.guideActive || Session.sandboxEl?.classList.contains('on') || document.querySelector('#modeIntro[data-product-intro].on')),
    get state() {
      return {
        productId: Session.manifest?.id || null,
        introOpen: Boolean(document.querySelector('#modeIntro[data-product-intro].on')),
        sandboxOpen: Boolean(Session.sandboxEl?.classList.contains('on')),
        guideActive: Session.guideActive,
        guideCompleted: Session.guideCompleted,
        step: Session.step,
      };
    },
  };
})();
