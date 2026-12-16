/**
 * XENO Canvas Studio Tools — native XENO Edit image/video studio, AI Agent / ACP runner,
 * XENO Post Draft modal, live interactive Minimap, Quick Node Jump (Ctrl+K), and Board PNG export.
 * Exposed as `window.XENO_CANVAS_TOOLS` and consumed by `platform-canvas.js`.
 */
(() => {
  'use strict';

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => (crypto.randomUUID ? crypto.randomUUID().slice(0, 12) : Math.random().toString(36).slice(2, 12));

  // ───────────────────────── 1. Native XENO Edit Media Operations
  const OP_LABELS = {
    'bg-remove-wand': 'Cutout',
    'bg-remove-chroma': 'Chroma Key',
    'crop-content': 'Trimmed',
    'vectorize-svg': 'Vector SVG',
    'image-filter': 'Edited',
    'grab-frame': 'Frame',
    'extract-audio': 'Audio Track',
    'video-to-gif': 'Animated GIF',
  };

  async function runMediaOp(node, operation, params, ctx) {
    const f = ctx.primaryFileOf(node);
    if (!f?.version) { ctx.toast('Select a card with loaded media first'); return null; }
    const label = OP_LABELS[operation] || operation;
    ctx.status(`Running XENO Edit: ${label}…`);
    const r = await ctx.api('POST', `/api/canvases/${encodeURIComponent(ctx.canvasId())}/media/process`, {
      fileId: f.version,
      operation,
      params: params || {},
    }).catch(() => null);
    if (!r || !r.ok || !r.d?.file?.versionId) {
      ctx.status('');
      ctx.toast(r?.d?.error || `XENO Edit (${label}) failed`);
      return null;
    }
    const out = r.d.file;
    ctx.status('Verifying output…');
    await ctx.waitAssetReady(out.versionId, 20000);
    ctx.rememberFile(out.fileId, {
      id: out.fileId,
      version: out.versionId,
      name: out.name,
      type: out.type,
      bytes: out.bytes,
      url: `/workspace/library?sel=${out.versionId}`,
    });
    ctx.rememberFile(out.versionId, {
      id: out.versionId,
      version: out.versionId,
      name: out.name,
      type: out.type,
      bytes: out.bytes,
      url: `/workspace/library?sel=${out.versionId}`,
    });

    const nx = Math.round(node.x + node.width + 64);
    const ny = Math.round(node.y);
    const isAud = /^audio\//.test(String(out.type || ''));
    const isImg = /^image\//.test(String(out.type || ''));
    const newNode = isAud
      ? {
          id: uid(),
          type: 'media',
          x: nx,
          y: ny,
          width: 320,
          height: 118,
          media: { kind: 'audio', label: `${ctx.nodeDisplayName(node)} · ${label}`, prompt: '', model: '', ratio: '16:9', quality: '', versions: [out.versionId], cur: 0, generation: null },
        }
      : isImg
        ? {
            id: uid(),
            type: 'media',
            x: nx,
            y: ny,
            width: Math.min(400, Math.max(260, node.width)),
            height: Math.min(300, Math.max(180, node.height)),
            media: { kind: 'image', label: `${ctx.nodeDisplayName(node)} · ${label}`, prompt: '', model: '', ratio: '16:9', quality: '', versions: [out.versionId], cur: 0, generation: null },
          }
        : {
            id: uid(),
            type: 'xeno-ref',
            ref: { kind: 'file', id: out.fileId },
            x: nx,
            y: ny,
            width: 300,
            height: 120,
          };

    ctx.addNodeAndWire(newNode, node.id, `${label} ready (${r.d.tool || 'xeno-edit'})`);
    return out;
  }

  // ───────────────────────── 2. XENO Edit Interactive Image Filter Studio Modal
  const PRESETS = {
    reset: { brightness: 0, contrast: 0, saturation: 0, vibrance: 0, temperature: 0, blur: 0, sharpen: 0, vignette: 0, pixelate: 0, glitch: 0, scanlines: 0, grayscale: false, sepia: false, invert: false, rotate: 0, flip: 'none' },
    cinematic: { brightness: -4, contrast: 22, saturation: -10, vibrance: 18, temperature: 12, blur: 0, sharpen: 1, vignette: 0.55, pixelate: 0, glitch: 0, scanlines: 0, grayscale: false, sepia: false, invert: false },
    noir: { brightness: -6, contrast: 38, saturation: 0, vibrance: 0, temperature: 0, blur: 0, sharpen: 2, vignette: 0.75, pixelate: 0, glitch: 0, scanlines: 0, grayscale: true, sepia: false, invert: false },
    crisp: { brightness: 6, contrast: 16, saturation: 12, vibrance: 14, temperature: 0, blur: 0, sharpen: 2, vignette: 0, pixelate: 0, glitch: 0, scanlines: 0, grayscale: false, sepia: false, invert: false },
    cyber: { brightness: -2, contrast: 28, saturation: 20, vibrance: 24, temperature: -18, blur: 0, sharpen: 1, vignette: 0.4, pixelate: 0, glitch: 0.35, scanlines: 3, grayscale: false, sepia: false, invert: false },
  };

  function openFilterStudio(node, ctx) {
    const f = ctx.primaryFileOf(node);
    if (!f?.version) return ctx.toast('Select an image card first');
    document.querySelector('.xct-modal')?.remove();

    const st = { ...PRESETS.reset, width: 0, format: 'png' };
    const modal = document.createElement('div');
    modal.className = 'xct-modal';
    const sliders = [
      ['brightness', 'Brightness', -100, 100, 1],
      ['contrast', 'Contrast', -100, 100, 1],
      ['saturation', 'Saturation', -100, 100, 1],
      ['vibrance', 'Vibrance', -100, 100, 1],
      ['temperature', 'Warmth', -100, 100, 1],
      ['sharpen', 'Sharpen', 0, 8, 1],
      ['blur', 'Blur', 0, 12, 1],
      ['vignette', 'Vignette', 0, 1.8, 0.1],
      ['pixelate', 'Pixelate', 0, 32, 2],
      ['glitch', 'Glitch', 0, 1, 0.05],
      ['scanlines', 'Scanlines', 0, 12, 1],
    ];

    modal.innerHTML = `<div class="xct-box">
      <div class="xct-head">
        <b>XENO Edit Studio · ${esc(ctx.nodeDisplayName(node))}</b>
        <button class="cv-drawer-x" data-xct-close title="Close">&times;</button>
      </div>
      <div class="xct-body">
        <div class="xct-split">
          <div class="xct-stage"><img data-xct-img src="/api/library/assets/${esc(f.version)}/content" alt=""></div>
          <div class="xct-ctrl">
            <div class="xct-presets">
              <button data-xct-preset="reset" class="on">Reset</button>
              <button data-xct-preset="cinematic">Cinematic</button>
              <button data-xct-preset="noir">B&amp;W Noir</button>
              <button data-xct-preset="crisp">Crisp HD</button>
              <button data-xct-preset="cyber">Cyber Glitch</button>
            </div>
            ${sliders.map(([k, lbl, min, max, step]) => `<label class="xct-row"><span>${lbl}</span><input type="range" data-xct-s="${k}" min="${min}" max="${max}" step="${step}" value="${st[k]}"><span data-xct-v="${k}">${st[k]}</span></label>`).join('')}
            <div class="xct-checks">
              <label><input type="checkbox" data-xct-c="grayscale">Grayscale</label>
              <label><input type="checkbox" data-xct-c="sepia">Sepia</label>
              <label><input type="checkbox" data-xct-c="invert">Invert</label>
            </div>
            <div class="xct-selects">
              <label>Rotate<select data-xct-sel="rotate"><option value="0">0°</option><option value="90">90°</option><option value="180">180°</option><option value="270">270°</option></select></label>
              <label>Flip<select data-xct-sel="flip"><option value="none">None</option><option value="h">Horiz</option><option value="v">Vert</option><option value="hv">Both</option></select></label>
              <label>Format<select data-xct-sel="format"><option value="png">PNG</option><option value="webp">WebP</option><option value="jpeg">JPEG</option></select></label>
            </div>
            <label class="xct-row"><span>Resize W</span><input type="number" class="xct-input" data-xct-sel="width" min="0" max="4096" step="64" value="0" placeholder="0 = keep"><span>px</span></label>
          </div>
        </div>
      </div>
      <div class="xct-foot">
        <div style="display:flex;gap:6px">
          <button class="xd3-btn" data-xct-quick="bg-remove-wand">Cutout BG</button>
          <button class="xd3-btn" data-xct-quick="crop-content">Trim Bounds</button>
          <button class="xd3-btn" data-xct-quick="vectorize-svg">Vector SVG</button>
        </div>
        <div style="display:flex;gap:6px">
          <button class="xd3-btn" data-xct-close>Cancel</button>
          <button class="xd3-btn xd3-btn--pri" data-xct-apply>Apply via XENO Edit</button>
        </div>
      </div>
    </div>`;

    const imgEl = modal.querySelector('[data-xct-img]');
    function syncPreview() {
      const br = 100 + Number(st.brightness || 0) * 0.6;
      const ct = 100 + Number(st.contrast || 0) * 0.7;
      const sa = 100 + Number(st.saturation || 0) + Number(st.vibrance || 0) * 0.4;
      const bl = Number(st.blur || 0) * 0.8;
      const gs = st.grayscale ? 100 : 0;
      const sp = st.sepia ? 100 : 0;
      const iv = st.invert ? 100 : 0;
      imgEl.style.filter = `brightness(${br}%) contrast(${ct}%) saturate(${Math.max(0, sa)}%) blur(${bl}px) grayscale(${gs}%) sepia(${sp}%) invert(${iv}%)`;
      const sx = st.flip === 'h' || st.flip === 'hv' ? -1 : 1;
      const sy = st.flip === 'v' || st.flip === 'hv' ? -1 : 1;
      imgEl.style.transform = `rotate(${Number(st.rotate || 0)}deg) scale(${sx},${sy})`;
    }
    function syncInputs() {
      modal.querySelectorAll('[data-xct-s]').forEach((el) => {
        el.value = st[el.dataset.xctS];
        const v = modal.querySelector(`[data-xct-v="${el.dataset.xctS}"]`);
        if (v) v.textContent = st[el.dataset.xctS];
      });
      modal.querySelectorAll('[data-xct-c]').forEach((el) => { el.checked = !!st[el.dataset.xctC]; });
      modal.querySelectorAll('[data-xct-sel]').forEach((el) => { el.value = String(st[el.dataset.xctSel] ?? ''); });
      syncPreview();
    }

    modal.addEventListener('input', (e) => {
      const s = e.target.closest?.('[data-xct-s]');
      if (s) {
        st[s.dataset.xctS] = Number(s.value);
        const v = modal.querySelector(`[data-xct-v="${s.dataset.xctS}"]`);
        if (v) v.textContent = s.value;
        syncPreview();
      }
      const sel = e.target.closest?.('[data-xct-sel]');
      if (sel) { st[sel.dataset.xctSel] = sel.type === 'number' ? Number(sel.value) || 0 : sel.value; syncPreview(); }
    });
    modal.addEventListener('change', (e) => {
      const c = e.target.closest?.('[data-xct-c]');
      if (c) { st[c.dataset.xctC] = c.checked; syncPreview(); }
    });
    modal.addEventListener('click', async (e) => {
      if (e.target === modal || e.target.closest?.('[data-xct-close]')) { modal.remove(); return; }
      const pre = e.target.closest?.('[data-xct-preset]');
      if (pre && PRESETS[pre.dataset.xctPreset]) {
        Object.assign(st, PRESETS[pre.dataset.xctPreset]);
        modal.querySelectorAll('[data-xct-preset]').forEach((b) => b.classList.toggle('on', b === pre));
        syncInputs();
        return;
      }
      const q = e.target.closest?.('[data-xct-quick]');
      if (q) {
        q.disabled = true; q.textContent = 'Processing…';
        await runMediaOp(node, q.dataset.xctQuick, {}, ctx);
        modal.remove();
        return;
      }
      if (e.target.closest?.('[data-xct-apply]')) {
        const btn = modal.querySelector('[data-xct-apply]');
        btn.disabled = true; btn.textContent = 'Processing…';
        await runMediaOp(node, 'image-filter', st, ctx);
        modal.remove();
      }
    });
    document.body.appendChild(modal);
  }

  // ───────────────────────── 3. Draft to XENO Post Modal
  async function openPublishModal(node, ctx) {
    const f = node ? ctx.primaryFileOf(node) : null;
    document.querySelector('.xct-modal')?.remove();

    // Pre-fill caption from wired upstream Notes or Agent outputs
    let defaultCaption = '';
    if (node) {
      const wiredText = ctx.upstreamTextOf(node);
      defaultCaption = wiredText || (node.type === 'media' ? node.media?.prompt || '' : '') || ctx.nodeDisplayName(node);
    }

    const modal = document.createElement('div');
    modal.className = 'xct-modal';
    modal.innerHTML = `<div class="xct-box xct-box--sm">
      <div class="xct-head"><b>Draft in XENO Post</b><button class="cv-drawer-x" data-xct-close>&times;</button></div>
      <div class="xct-body" data-xct-pub-body><p class="tk-dim" style="font-size:12px">Checking connected XENO Post channels…</p></div>
      <div class="xct-foot">
        <a class="xd3-btn" href="/workspace/publish" style="text-decoration:none">Open XENO Post</a>
        <div style="display:flex;gap:6px">
          <button class="xd3-btn" data-xct-close>Cancel</button>
          <button class="xd3-btn xd3-btn--pri" data-xct-send disabled>Save Draft</button>
        </div>
      </div>
    </div>`;
    modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest?.('[data-xct-close]')) modal.remove(); });
    document.body.appendChild(modal);

    const bodyEl = modal.querySelector('[data-xct-pub-body]');
    const sendBtn = modal.querySelector('[data-xct-send]');
    const chRes = await ctx.api('GET', '/api/publish/channels').catch(() => null);
    if (!chRes || !chRes.ok) {
      bodyEl.innerHTML = `<div style="display:flex;flex-direction:column;gap:10px;font-size:12.5px">
        <p style="margin:0;color:var(--muted)">${esc(chRes?.d?.error || 'Link this workspace to XENO Post to push Canvas renders directly to social drafts.')}</p>
        ${f?.version ? `<div style="display:flex;align-items:center;gap:8px;padding:8px;border:1px solid var(--n31);border-radius:3px;background:var(--n14)"><span>Media ready: <b>${esc(f.name || 'Asset')}</b></span><a class="xd3-btn" style="margin-left:auto;text-decoration:none" href="/api/library/assets/${esc(f.version)}/content?download=1" download>Download</a></div>` : ''}
      </div>`;
      return;
    }

    const channels = chRes.d?.channels || [];
    if (!channels.length) {
      bodyEl.innerHTML = '<p style="font-size:12.5px;color:var(--muted);margin:0">No social channels connected yet in XENO Post. Open XENO Post to connect X, YouTube, Instagram, or LinkedIn first.</p>';
      return;
    }

    bodyEl.innerHTML = `<div style="display:flex;flex-direction:column;gap:10px">
      ${f?.version ? `<div style="display:flex;align-items:center;gap:8px;padding:6px 8px;border:1px solid var(--n31);border-radius:3px;background:var(--n14);font-size:12px"><b>Attached:</b><span>${esc(f.name || 'Canvas asset')}</span></div>` : ''}
      <label style="display:flex;flex-direction:column;gap:4px;font-size:11.5px;color:var(--muted)">Caption<textarea class="xct-ta" data-xct-cap>${esc(defaultCaption.slice(0, 2000))}</textarea></label>
      <div style="display:flex;flex-direction:column;gap:4px;font-size:11.5px;color:var(--muted)">
        <span>Channels</span>
        <div class="xct-ch-list">${channels.map((ch, idx) => `<label class="xct-ch"><input type="checkbox" data-xct-chid="${esc(ch.id)}" ${idx === 0 ? 'checked' : ''}><b>${esc(ch.name || ch.handle || ch.id)}</b><small style="margin-left:auto;color:var(--dim);text-transform:uppercase">${esc(ch.platform || ch.provider || '')}</small></label>`).join('')}</div>
      </div>
    </div>`;
    sendBtn.disabled = false;

    sendBtn.addEventListener('click', async () => {
      const text = modal.querySelector('[data-xct-cap]')?.value?.trim() || '';
      const channelIds = [...modal.querySelectorAll('[data-xct-chid]:checked')].map((el) => el.dataset.xctChid);
      if (!text) return ctx.toast('Enter a caption');
      if (!channelIds.length) return ctx.toast('Select at least one channel');
      sendBtn.disabled = true; sendBtn.textContent = 'Saving…';
      const r = await ctx.api('POST', '/api/publish/posts', {
        text,
        channelIds,
        media: f?.version ? [{ fileId: f.id || f.version }] : [],
        requestKey: uid(),
      }).catch(() => null);
      if (r && r.ok) {
        ctx.toast('Draft saved in XENO Post');
        modal.remove();
      } else {
        sendBtn.disabled = false; sendBtn.textContent = 'Save Draft';
        ctx.toast(r?.d?.error || 'Could not save draft in XENO Post');
      }
    });
  }

  // ───────────────────────── 4. AI Agent / ACP Execution Runner
  async function runAgentNode(node, ctx) {
    const ag = node.agent;
    const prompt = String(ag.prompt || '').trim();
    if (!prompt) { ctx.toast('Write an instruction for the AI Agent first'); return; }

    ctx.setAgentRunning(node.id, true);
    ctx.status(`Running ${ag.label || 'AI Agent'}…`);

    try {
      const modelId = String(ag.model || '').trim();
      // Path A: Connected User ACP Subscription Bridge (`acp::<installId>::<provider>::<model>`)
      if (modelId.startsWith('acp::')) {
        const parts = modelId.split('::');
        const installId = parts[1], provider = parts[2], acpModel = parts.slice(3).join('::');
        const upstream = ctx.upstreamTextOf(node);
        const modeHint = ag.mode === 'prompt'
          ? 'Output ONLY one rich, production-ready image/video generation prompt with no preamble.'
          : ag.mode === 'storyboard'
            ? 'Output a crisp numbered shot-by-shot storyboard (Shot #, Framing, Action, Lighting, Duration) in Markdown.'
            : ag.mode === 'task'
              ? 'Output a concise engineering task specification (Title, Objective, Acceptance Criteria, Next Steps).'
              : 'Respond concisely in clean Markdown.';
        const fullPrompt = `${modeHint}\n\n${upstream ? `Wired Canvas Context:\n${upstream}\n\n` : ''}Instruction:\n${prompt}`;

        const turnRes = await ctx.api('POST', '/api/account/acp-bridges/turns', {
          installationId: installId,
          provider,
          model: acpModel,
          prompt: fullPrompt,
          mode: 'plan',
        }).catch(() => null);
        if (!turnRes || !turnRes.ok || !turnRes.d?.turn?.id) {
          throw new Error(turnRes?.d?.error || 'ACP turn failed to start');
        }
        const turnId = turnRes.d.turn.id;
        // Stream SSE from /api/account/acp-bridges/stream until this turn finishes
        const output = await new Promise((resolve, reject) => {
          let buf = '';
          const es = new EventSource('/api/account/acp-bridges/stream');
          const timer = setTimeout(() => { es.close(); reject(new Error('ACP agent timed out (90s)')); }, 90000);
          es.onmessage = (ev) => {
            try {
              const msg = JSON.parse(ev.data);
              if (msg.turnId && msg.turnId !== turnId) return;
              if (msg.type === 'delta' && msg.text) buf += msg.text;
              if (msg.type === 'completed' || msg.type === 'turn.completed') {
                clearTimeout(timer); es.close();
                resolve((msg.output || buf || '').trim());
              }
              if (msg.type === 'failed' || msg.type === 'error' || msg.type === 'turn.failed') {
                clearTimeout(timer); es.close();
                reject(new Error(msg.error || 'ACP agent failed'));
              }
            } catch {}
          };
          es.onerror = () => {
            clearTimeout(timer); es.close();
            if (buf.trim()) resolve(buf.trim());
            else reject(new Error('Lost connection to ACP bridge'));
          };
        });
        if (!output) throw new Error('ACP agent returned empty output');
        const ranAt = new Date().toISOString();
        ctx.commitAgentOutput(node.id, { output, model: `${provider}/${acpModel}`, ranAt });
        ctx.status(`Agent done (${provider})`);
        return;
      }

      // Path B: Server-side XENO Platform Inference (POST /api/canvases/:id/agent/run)
      await ctx.ensureSaved();
      const r = await ctx.api('POST', `/api/canvases/${encodeURIComponent(ctx.canvasId())}/agent/run`, {
        nodeId: node.id,
        prompt,
        model: modelId,
        mode: ag.mode || 'markdown',
      }).catch(() => null);
      if (!r || !r.ok || !r.d?.output) {
        throw new Error(r?.d?.error || 'Canvas agent run failed');
      }
      ctx.commitAgentOutput(node.id, { output: r.d.output, model: r.d.model, ranAt: r.d.ranAt });
      ctx.status(`Agent done (${r.d.model})`);
    } catch (err) {
      ctx.status('');
      ctx.toast(err?.message || 'Agent run failed');
    } finally {
      ctx.setAgentRunning(node.id, false);
    }
  }

  // ───────────────────────── 5. Live Interactive Minimap
  let mmState = null;
  function renderMinimap(ctx) {
    const box = document.querySelector('[data-cv-minimap]');
    const canvas = document.querySelector('[data-cv-mm-canvas]');
    if (!box || !canvas || box.hidden) return;
    const doc = ctx.doc();
    const nodes = doc?.nodes || [];
    const stage = document.querySelector('[data-cv-stage]');
    if (!stage) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = 194, H = 112;
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr; canvas.height = H * dpr;
    }
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cs = getComputedStyle(document.documentElement);
    const bg = cs.getPropertyValue('--n12').trim() || '#111111';
    const fg = cs.getPropertyValue('--text').trim() || '#fafafa';
    const muted = cs.getPropertyValue('--n44').trim() || '#555555';
    const faint = cs.getPropertyValue('--n28').trim() || '#2a2a2a';

    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    const view = ctx.view();
    const sr = stage.getBoundingClientRect();
    const vx0 = -view.x / view.z, vy0 = -view.y / view.z;
    const vw = sr.width / view.z, vh = sr.height / view.z;

    let minX = vx0, minY = vy0, maxX = vx0 + vw, maxY = vy0 + vh;
    for (const n of nodes) {
      minX = Math.min(minX, n.x); minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + n.width); maxY = Math.max(maxY, n.y + n.height);
    }
    const pad = 120;
    minX -= pad; minY -= pad; maxX += pad; maxY += pad;
    const bw = Math.max(1, maxX - minX), bh = Math.max(1, maxY - minY);
    const s = Math.min((W - 12) / bw, (H - 12) / bh);
    const ox = (W - bw * s) / 2, oy = (H - bh * s) / 2;
    const tx = (x) => ox + (x - minX) * s;
    const ty = (y) => oy + (y - minY) * s;

    mmState = { minX, minY, s, ox, oy, sr };
    const sel = ctx.sel();

    for (const n of nodes) {
      const rx = tx(n.x), ry = ty(n.y), rw = Math.max(3, n.width * s), rh = Math.max(2, n.height * s);
      if (n.type === 'frame' || n.type === 'group') {
        g.strokeStyle = sel.has(n.id) ? fg : muted;
        g.lineWidth = 1;
        g.strokeRect(rx, ry, rw, rh);
      } else {
        g.fillStyle = sel.has(n.id) ? fg : faint;
        g.fillRect(rx, ry, rw, rh);
        g.strokeStyle = sel.has(n.id) ? fg : muted;
        g.lineWidth = 0.8;
        g.strokeRect(rx, ry, rw, rh);
      }
    }

    // Viewport frame
    g.strokeStyle = fg;
    g.lineWidth = 1.25;
    g.strokeRect(tx(vx0), ty(vy0), Math.max(8, vw * s), Math.max(6, vh * s));

    if (!canvas.__mmBound) {
      canvas.__mmBound = true;
      let dragging = false;
      const panTo = (ev) => {
        if (!mmState) return;
        const r = canvas.getBoundingClientRect();
        const cx = (ev.clientX - r.left - mmState.ox) / mmState.s + mmState.minX;
        const cy = (ev.clientY - r.top - mmState.oy) / mmState.s + mmState.minY;
        const v = ctx.view();
        ctx.setView({ x: mmState.sr.width / 2 - cx * v.z, y: mmState.sr.height / 2 - cy * v.z, z: v.z });
      };
      canvas.addEventListener('pointerdown', (ev) => { dragging = true; try { canvas.setPointerCapture(ev.pointerId); } catch {} panTo(ev); });
      canvas.addEventListener('pointermove', (ev) => { if (dragging) panTo(ev); });
      canvas.addEventListener('pointerup', () => { dragging = false; });
    }
  }

  // ───────────────────────── 6. Quick Node Search & Jump (Ctrl+K / /)
  function openQuickJump(ctx) {
    document.querySelector('.xct-modal')?.remove();
    const nodes = (ctx.doc()?.nodes || []).map((n) => ({
      id: n.id,
      type: n.type === 'xeno-ref' ? n.ref.kind : n.type === 'media' ? n.media.kind : n.type,
      name: ctx.nodeDisplayName(n),
      extra: n.type === 'text' ? (n.text || '').slice(0, 60) : n.type === 'agent' ? (n.agent?.prompt || '').slice(0, 60) : n.type === 'media' ? (n.media?.prompt || '').slice(0, 60) : '',
    }));

    const modal = document.createElement('div');
    modal.className = 'xct-modal';
    modal.innerHTML = `<div class="xct-box xct-box--sm">
      <div class="xct-head"><b>Jump to Node on Canvas</b><button class="cv-drawer-x" data-xct-close>&times;</button></div>
      <div class="xct-body">
        <input class="xct-input" style="width:100%;box-sizing:border-box;height:32px" data-xct-jq placeholder="Search ${nodes.length} items by name, task, prompt, or type…">
        <div class="xct-jump-list" data-xct-jl></div>
      </div>
    </div>`;

    const input = modal.querySelector('[data-xct-jq]');
    const list = modal.querySelector('[data-xct-jl]');
    const render = (q = '') => {
      const qq = q.trim().toLowerCase();
      const hits = nodes.filter((x) => !qq || `${x.name} ${x.type} ${x.extra}`.toLowerCase().includes(qq));
      list.innerHTML = hits.length
        ? hits.slice(0, 40).map((x, i) => `<button class="xct-jump-item${i === 0 ? ' on' : ''}" data-xct-jid="${esc(x.id)}"><b>${esc(x.name)}</b><small>${esc(x.type)}</small></button>`).join('')
        : '<p class="tk-dim" style="font-size:12px;text-align:center;padding:16px 0;margin:0">No matching nodes on this canvas.</p>';
    };
    render();
    input.addEventListener('input', () => render(input.value));
    input.addEventListener('keydown', (e) => {
      const items = [...list.querySelectorAll('[data-xct-jid]')];
      const idx = items.findIndex((b) => b.classList.contains('on'));
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        items[idx]?.classList.remove('on');
        items[(idx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % Math.max(1, items.length)]?.classList.add('on');
      } else if (e.key === 'Enter' && items[idx]) {
        items[idx].click();
      } else if (e.key === 'Escape') {
        modal.remove();
      }
    });
    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.closest?.('[data-xct-close]')) { modal.remove(); return; }
      const b = e.target.closest?.('[data-xct-jid]');
      if (b) { ctx.focusNode(b.dataset.xctJid); modal.remove(); }
    });
    document.body.appendChild(modal);
    input.focus();
  }

  // ───────────────────────── 7. Board High-Res PNG Snapshot Export
  async function exportBoardPng(ctx) {
    const doc = ctx.doc();
    const nodes = doc?.nodes || [];
    if (!nodes.length) return ctx.toast('Canvas is empty');
    ctx.status('Rendering board PNG…');

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of nodes) {
      minX = Math.min(minX, n.x); minY = Math.min(minY, n.y - 28);
      maxX = Math.max(maxX, n.x + n.width); maxY = Math.max(maxY, n.y + n.height);
    }
    const pad = 64;
    const bw = Math.max(320, maxX - minX + pad * 2);
    const bh = Math.max(240, maxY - minY + pad * 2);
    const scale = Math.min(2, 2400 / Math.max(bw, bh));
    const cv = document.createElement('canvas');
    cv.width = Math.round(bw * scale);
    cv.height = Math.round(bh * scale);
    const g = cv.getContext('2d');
    g.scale(scale, scale);

    const cs = getComputedStyle(document.documentElement);
    const bg = cs.getPropertyValue('--canvas').trim() || '#0a0a0a';
    const panel = cs.getPropertyValue('--panel').trim() || '#141414';
    const border = cs.getPropertyValue('--n44').trim() || '#3a3a3a';
    const fg = cs.getPropertyValue('--text').trim() || '#fafafa';
    const muted = cs.getPropertyValue('--muted').trim() || '#a1a1aa';

    g.fillStyle = bg;
    g.fillRect(0, 0, bw, bh);
    const ox = pad - minX, oy = pad - minY;

    // Edges
    g.strokeStyle = border;
    g.lineWidth = 1.5;
    const byId = new Map(nodes.map((n) => [n.id, n]));
    for (const e of doc.edges || []) {
      const a = byId.get(e.fromNode), b = byId.get(e.toNode);
      if (!a || !b) continue;
      const x1 = a.x + a.width + ox, y1 = a.y + a.height / 2 + oy;
      const x2 = b.x + ox, y2 = b.y + b.height / 2 + oy;
      const dx = Math.max(40, Math.abs(x2 - x1) * 0.45);
      g.beginPath();
      g.moveTo(x1, y1);
      g.bezierCurveTo(x1 + dx, y1, x2 - dx, y2, x2, y2);
      g.stroke();
    }

    // Nodes
    const loadImg = (url) => new Promise((res) => {
      const i = new Image(); i.crossOrigin = 'anonymous';
      i.onload = () => res(i); i.onerror = () => res(null); i.src = url;
    });
    for (const n of nodes) {
      const x = n.x + ox, y = n.y + oy;
      g.fillStyle = n.type === 'frame' || n.type === 'group' ? 'transparent' : panel;
      g.strokeStyle = border;
      g.lineWidth = 1.25;
      g.fillRect(x, y, n.width, n.height);
      g.strokeRect(x, y, n.width, n.height);
      g.fillStyle = muted;
      g.font = '600 12px Inter, system-ui, sans-serif';
      g.fillText(ctx.nodeDisplayName(n), x, y - 8);

      const f = ctx.primaryFileOf(n);
      if (f?.version && /^image\//.test(String(f.type || ''))) {
        const img = await loadImg(`/api/library/assets/${f.version}/content`);
        if (img) g.drawImage(img, x + 1, y + 1, n.width - 2, n.height - 2);
      } else if (n.type === 'text' || n.type === 'agent') {
        g.fillStyle = fg;
        g.font = '12px Inter, system-ui, sans-serif';
        const txt = (n.type === 'agent' ? (n.agent?.output || n.agent?.prompt || '') : (n.text || '')).slice(0, 260);
        txt.split(/\n/).slice(0, 6).forEach((line, i) => g.fillText(line.slice(0, 48), x + 12, y + 24 + i * 17));
      }
    }

    const a = document.createElement('a');
    a.href = cv.toDataURL('image/png');
    a.download = `${(ctx.name() || 'xeno-canvas').replace(/[^\w .-]+/g, '_')}.png`;
    a.click();
    ctx.status('Board PNG exported');
  }

  window.XENO_CANVAS_TOOLS = {
    runMediaOp,
    openFilterStudio,
    openPublishModal,
    runAgentNode,
    renderMinimap,
    openQuickJump,
    exportBoardPng,
  };
})();
