/* canvas-timeline.js — inline non-linear timeline node for XENO Canvas Studio.
 *
 * Accepts dragged or wired image/video clips, extracts real filmstrip thumbnails, plays back
 * clips + timed text overlays + music tracks synchronously in an expandable monitor above the
 * track strip, supports split/trim/speed/mute/reorder, and exports real H.264 MP4 files via
 * POST /api/canvases/:id/timeline/export (ffmpeg + native xeno-edit mp4-faststart).
 */
(() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 10);
  const PX_PER_SEC = 76;

  // Per-node transient playback UI state (never pollutes saved JSON Canvas)
  const STATE = new Map();
  // Cached extracted filmstrip frames per asset versionId -> string[] (data URLs)
  const STRIPS = new Map();
  const PROBING = new Set();

  function stOf(id) {
    let s = STATE.get(id);
    if (!s) {
      s = { time: 0, playing: false, expanded: false, muted: false, selClip: null, exporting: false, raf: 0, lastTs: 0, audioEl: null };
      STATE.set(id, s);
    }
    return s;
  }

  function clipDur(c) {
    const raw = Math.max(0.2, (Number(c.trimOut) > Number(c.trimIn) ? Number(c.trimOut) - Number(c.trimIn) : Number(c.duration)) || 5);
    return raw / Math.max(0.25, Number(c.speed) || 1);
  }

  function totalDur(tl) {
    const clipsDur = (tl.clips || []).reduce((acc, c) => acc + clipDur(c), 0);
    return Math.max(clipsDur, 0);
  }

  function fmtTc(sec) {
    const t = Math.max(0, Number(sec) || 0);
    const h = Math.floor(t / 3600);
    const m = Math.floor((t % 3600) / 60);
    const s = Math.floor(t % 60);
    return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
  }

  function fmtRuler(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function activeAt(tl, t) {
    let cur = 0;
    for (const c of tl.clips || []) {
      const d = clipDur(c);
      if (t >= cur && t < cur + d) {
        return { clip: c, clipStart: cur, localOffset: (c.trimIn || 0) + (t - cur) * (c.speed || 1), clipDur: d };
      }
      cur += d;
    }
    const last = (tl.clips || []).at(-1);
    return last ? { clip: last, clipStart: Math.max(0, cur - clipDur(last)), localOffset: last.trimOut || last.duration || 0, clipDur: clipDur(last) } : null;
  }

  function probeVideoMeta(url, versionId, onReady) {
    if (!url || !versionId || STRIPS.has(versionId) || PROBING.has(versionId)) return;
    PROBING.add(versionId);
    const v = document.createElement('video');
    v.crossOrigin = 'anonymous';
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.src = url;
    const frames = [];
    const finish = () => {
      PROBING.delete(versionId);
      if (frames.length) STRIPS.set(versionId, frames);
      v.src = '';
      onReady?.(Number.isFinite(v.duration) && v.duration > 0 ? v.duration : null);
    };
    v.addEventListener('error', () => { PROBING.delete(versionId); v.src = ''; });
    v.addEventListener('loadedmetadata', () => {
      const dur = Number.isFinite(v.duration) && v.duration > 0.2 ? v.duration : 5;
      const count = 5;
      let idx = 0;
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 72;
      const g = canvas.getContext('2d');
      const grab = () => {
        if (idx >= count) return finish();
        const target = Math.min(dur - 0.05, (dur * (idx + 0.5)) / count);
        const onSeek = () => {
          v.removeEventListener('seeked', onSeek);
          try {
            if (g) { g.drawImage(v, 0, 0, canvas.width, canvas.height); frames.push(canvas.toDataURL('image/jpeg', 0.65)); }
          } catch {}
          idx += 1;
          grab();
        };
        v.addEventListener('seeked', onSeek, { once: true });
        try { v.currentTime = Math.max(0, target); } catch { finish(); }
      };
      grab();
    }, { once: true });
  }

  // Inline minimal crisp SVG glyphs (monochrome stroke)
  const GLYPH = {
    split: '<svg class="cv-ico" viewBox="0 0 20 20"><path d="M10 3v14M4 6h3v8H4M16 6h-3v8h3"/></svg>',
    speed: '<svg class="cv-ico" viewBox="0 0 20 20"><circle cx="10" cy="10" r="7"/><path d="M10 10l3.5-3.5M10 5v1.5"/></svg>',
    vol: '<svg class="cv-ico" viewBox="0 0 20 20"><path d="M4 8h3l4-3v10l-4-3H4zM14.5 7.5a4 4 0 0 1 0 5"/></svg>',
    mute: '<svg class="cv-ico" viewBox="0 0 20 20"><path d="M4 8h3l4-3v10l-4-3H4zM14 8l4 4M18 8l-4 4"/></svg>',
    text: '<svg class="cv-ico" viewBox="0 0 20 20"><path d="M4 5h12M10 5v11M7.5 16h5"/></svg>',
    music: '<svg class="cv-ico" viewBox="0 0 20 20"><path d="M8 14.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm0 0V5l8-1.5V13a2 2 0 1 1-4 0 2 2 0 0 1 4 0"/></svg>',
    expand: '<svg class="cv-ico" viewBox="0 0 20 20"><path d="M12 4h4v4M8 16H4v-4M16 4l-5 5M4 16l5-5"/></svg>',
    dup: '<svg class="cv-ico" viewBox="0 0 20 20"><rect x="7" y="7" width="9" height="9" rx="1"/><path d="M4 13V4h9"/></svg>',
    pause: '<svg class="cv-ico" viewBox="0 0 20 20"><path d="M7 5v10M13 5v10"/></svg>',
  };

  function renderNode(n, ctx) {
    const tl = n.timeline || { label: 'Timeline', fps: 30, ratio: '16:9', clips: [], texts: [], music: [] };
    const s = stOf(n.id);
    const clips = tl.clips || [];
    if (!clips.length) {
      return `<div class="xtl" data-xtl="${esc(n.id)}">
        <div class="xtl-empty">
          <span>Drag &amp; drop media here, or wire a clip node</span>
          <button class="xtl-empty-btn" data-xtl-act="add-clip" data-xtl-id="${esc(n.id)}">+ Add clip from canvas or storage</button>
        </div>
      </div>`;
    }
    const tot = totalDur(tl);
    if (s.time > tot) s.time = 0;
    const act = activeAt(tl, s.time);
    const actFile = act ? ctx.fileOf(act.clip.fileId) : null;
    const actUrl = actFile?.version ? `/api/library/assets/${esc(actFile.version)}/content` : '';
    const visTexts = (tl.texts || []).filter((tx) => s.time >= tx.start && s.time <= tx.start + tx.duration);
    const trackSecs = Math.max(Math.ceil(tot + 2), 6);
    const trackW = Math.max(trackSecs * PX_PER_SEC, 420);
    const ticks = [];
    for (let sec = 0; sec <= trackSecs; sec += 1) {
      ticks.push(`<span class="xtl-tick" style="left:${sec * PX_PER_SEC}px">${fmtRuler(sec)}</span>`);
    }
    const sel = clips.find((c) => c.id === s.selClip) || clips[0];
    const clipsHtml = clips.map((c) => {
      const f = ctx.fileOf(c.fileId);
      const url = f?.version ? `/api/library/assets/${esc(f.version)}/content` : '';
      const isImg = c.kind === 'image' || /^image\//.test(String(f?.type || ''));
      const dur = clipDur(c);
      const w = Math.max(46, Math.round(dur * PX_PER_SEC));
      if (!isImg && f?.version && !STRIPS.has(f.version)) {
        probeVideoMeta(url, f.version, (realDur) => {
          if (realDur && Math.abs((c.duration || 5) - 5) < 0.01 && Math.abs(realDur - 5) > 0.25) {
            c.duration = Math.round(realDur * 100) / 100;
            if (!c.trimOut || Math.abs(c.trimOut - 5) < 0.01) c.trimOut = c.duration;
          }
          ctx.draw();
        });
      }
      const frames = !isImg && f?.version ? STRIPS.get(f.version) : null;
      const bg = isImg && url
        ? `<div class="xtl-clip-bg"><img alt="" src="${url}"></div>`
        : frames?.length
          ? `<div class="xtl-clip-bg">${frames.map((src) => `<img alt="" src="${src}">`).join('')}</div>`
          : '';
      return `<div class="xtl-clip${sel && sel.id === c.id ? ' xtl-clip--sel' : ''}" data-xtl-clip="${esc(c.id)}" data-xtl-id="${esc(n.id)}" style="width:${w}px">
        ${bg}
        <i class="xtl-clip-h xtl-clip-h--l" data-xtl-trim="l" data-xtl-clip="${esc(c.id)}" data-xtl-id="${esc(n.id)}" title="Trim start"></i>
        <span class="xtl-clip-name">${esc(c.name || f?.name || 'Clip')}</span>
        <i class="xtl-clip-h xtl-clip-h--r" data-xtl-trim="r" data-xtl-clip="${esc(c.id)}" data-xtl-id="${esc(n.id)}" title="Trim end"></i>
      </div>`;
    }).join('');

    const textTrack = (tl.texts || []).length
      ? `<div class="xtl-subtrack" style="width:${trackW}px">${tl.texts.map((tx) => `<div class="xtl-tag-bar" data-xtl-act="edit-text" data-xtl-id="${esc(n.id)}" data-xtl-item="${esc(tx.id)}" style="left:${Math.round(tx.start * PX_PER_SEC)}px;width:${Math.max(44, Math.round(tx.duration * PX_PER_SEC))}px">T ${esc(tx.text)}</div>`).join('')}</div>`
      : '';
    const musicTrack = (tl.music || []).length
      ? `<div class="xtl-subtrack" style="width:${trackW}px">${tl.music.map((m) => `<div class="xtl-tag-bar xtl-tag-bar--music" data-xtl-act="remove-music" data-xtl-id="${esc(n.id)}" data-xtl-item="${esc(m.id)}" title="Click to remove music" style="left:${Math.round((m.start || 0) * PX_PER_SEC)}px;width:${Math.max(60, Math.round((m.duration || tot) * PX_PER_SEC))}px">&#9834; ${esc(m.name || 'Music')}</div>`).join('')}</div>`
      : '';

    const previewHtml = s.expanded ? `<div class="xtl-preview" data-xtl-preview="${esc(n.id)}">
      ${act && actUrl ? ((act.clip.kind === 'image' || /^image\//.test(String(actFile?.type || '')))
        ? `<img alt="" src="${actUrl}">`
        : `<video data-xtl-video="${esc(n.id)}" data-xtl-src="${actUrl}" src="${actUrl}" playsinline ${s.muted || act.clip.muted ? 'muted' : ''}></video>`) : '<span class="tk-dim">Clip unavailable</span>'}
      ${visTexts.map((tx) => `<div class="xtl-preview-text" style="left:${tx.x}%;top:${tx.y}%;font-size:${Math.max(12, Math.round(tx.size * 0.55))}px;color:${esc(tx.color)}">${esc(tx.text)}</div>`).join('')}
      <button class="xtl-prev-mute" data-xtl-act="mute" data-xtl-id="${esc(n.id)}" title="${s.muted ? 'Unmute' : 'Mute'}">${s.muted ? GLYPH.mute : GLYPH.vol}</button>
      <div class="xtl-prev-ctrl">
        <button data-xtl-act="fullscreen" data-xtl-id="${esc(n.id)}" title="Fullscreen preview">${GLYPH.expand}</button>
        <button data-xtl-act="toggle-preview" data-xtl-id="${esc(n.id)}" title="Collapse preview">${ctx.ic('x')}</button>
      </div>
    </div>` : '';

    return `<div class="xtl" data-xtl="${esc(n.id)}">
      ${previewHtml}
      <div class="xtl-bar">
        <button class="xtl-ib" data-xtl-act="split" data-xtl-id="${esc(n.id)}" title="Split at playhead">${GLYPH.split}</button>
        <button class="xtl-ib" data-xtl-act="add-clip" data-xtl-id="${esc(n.id)}" title="Add clip">${ctx.ic('plus')}</button>
        <button class="xtl-ib" data-xtl-act="speed" data-xtl-id="${esc(n.id)}" title="Playback speed">${GLYPH.speed}${sel?.speed && sel.speed !== 1 ? `${sel.speed}x` : ''}</button>
        <button class="xtl-ib${s.muted ? ' on' : ''}" data-xtl-act="mute" data-xtl-id="${esc(n.id)}" title="${s.muted ? 'Unmute' : 'Mute'}">${s.muted ? GLYPH.mute : GLYPH.vol}</button>
        <span class="xn-sp"></span>
        <button class="xtl-play" data-xtl-act="play" data-xtl-id="${esc(n.id)}" title="${s.playing ? 'Pause' : 'Play'}">${s.playing ? GLYPH.pause : ctx.ic('play')}</button>
        <span class="xtl-tc" data-xtl-tc="${esc(n.id)}">${fmtTc(s.time)} <span>| ${fmtTc(tot)}</span></span>
        <span class="xn-sp"></span>
        <button class="xtl-ib" data-xtl-act="dup-clip" data-xtl-id="${esc(n.id)}" title="Duplicate selected clip">${GLYPH.dup}</button>
        <button class="xtl-ib" data-xtl-act="export" data-xtl-id="${esc(n.id)}" title="Export MP4"${s.exporting ? ' disabled' : ''}>${s.exporting ? '…' : ctx.ic('download')}</button>
        <button class="xtl-ib" data-xtl-act="del-clip" data-xtl-id="${esc(n.id)}" title="Remove selected clip">${ctx.ic('trash')}</button>
        <button class="xtl-ib${s.expanded ? ' on' : ''}" data-xtl-act="toggle-preview" data-xtl-id="${esc(n.id)}" title="${s.expanded ? 'Hide preview' : 'Show video preview'}">${GLYPH.expand}</button>
      </div>
      <div class="xtl-strip-wrap">
        <div class="xtl-ruler" data-xtl-ruler="${esc(n.id)}" style="width:${trackW}px">${ticks.join('')}</div>
        <div class="xtl-tracks" style="width:${trackW}px">
          <div class="xtl-track-row">${clipsHtml}</div>
          ${textTrack}
          ${musicTrack}
          <div class="xtl-playhead" data-xtl-head="${esc(n.id)}" style="left:${Math.round(s.time * PX_PER_SEC)}px"></div>
        </div>
      </div>
    </div>`;
  }

  function actionBar(n, ctx) {
    const s = stOf(n.id);
    return `
      <button class="xn-actbtn" data-xtl-act="add-text" data-xtl-id="${esc(n.id)}">${GLYPH.text}Add text</button>
      <button class="xn-actbtn" data-xtl-act="add-music" data-xtl-id="${esc(n.id)}">${GLYPH.music}Add music</button>
      <span class="xn-actsep"></span>
      <button class="xn-actbtn xn-actbtn--icon" data-cv-act="dup-node" data-arg="${esc(n.id)}" title="Duplicate timeline">${GLYPH.dup}</button>
      <button class="xn-actbtn" data-xtl-act="export" data-xtl-id="${esc(n.id)}"${s.exporting ? ' disabled' : ''}>${ctx.ic('download')}${s.exporting ? 'Rendering…' : 'Export MP4'}</button>
      <button class="xn-actbtn xn-actbtn--icon xn-actbtn--danger" data-cv-act="delete" title="Delete timeline">${ctx.ic('trash')}</button>
    `;
  }

  function stopPlayback(id) {
    const s = STATE.get(id);
    if (!s) return;
    s.playing = false;
    if (s.raf) { cancelAnimationFrame(s.raf); s.raf = 0; }
    if (s.audioEl) { try { s.audioEl.pause(); } catch {} }
    const v = document.querySelector(`[data-xtl-video="${CSS.escape(id)}"]`);
    if (v) { try { v.pause(); } catch {} }
  }

  function syncVideoFrame(n, ctx) {
    const s = stOf(n.id);
    const tl = n.timeline || { clips: [], texts: [], music: [] };
    const act = activeAt(tl, s.time);
    const head = document.querySelector(`[data-xtl-head="${CSS.escape(n.id)}"]`);
    if (head) head.style.left = `${Math.round(s.time * PX_PER_SEC)}px`;
    const tc = document.querySelector(`[data-xtl-tc="${CSS.escape(n.id)}"]`);
    if (tc) tc.innerHTML = `${fmtTc(s.time)} <span>| ${fmtTc(totalDur(tl))}</span>`;
    if (!act || !s.expanded) return;
    const f = ctx.fileOf(act.clip.fileId);
    const url = f?.version ? `/api/library/assets/${f.version}/content` : '';
    const v = document.querySelector(`[data-xtl-video="${CSS.escape(n.id)}"]`);
    if (v && url) {
      if (v.dataset.xtlSrc !== url) {
        ctx.draw();
        return;
      }
      v.muted = !!(s.muted || act.clip.muted);
      v.playbackRate = Math.max(0.25, Math.min(4, act.clip.speed || 1));
      if (Math.abs((v.currentTime || 0) - act.localOffset) > 0.35 || !s.playing) {
        try { v.currentTime = Math.max(0, act.localOffset); } catch {}
      }
      if (s.playing && v.paused) v.play().catch(() => {});
      if (!s.playing && !v.paused) v.pause();
    }
  }

  function togglePlay(n, ctx) {
    const s = stOf(n.id);
    const tl = n.timeline || { clips: [] };
    const tot = totalDur(tl);
    if (!tot) return;
    if (s.playing) {
      stopPlayback(n.id);
      ctx.draw();
      return;
    }
    if (!s.expanded) {
      s.expanded = true;
      n.height = Math.max(n.height, 420);
    }
    if (s.time >= tot - 0.05) s.time = 0;
    s.playing = true;
    s.lastTs = performance.now();
    // Optional background music playback
    const firstMusic = (tl.music || []).find((m) => !m.muted);
    if (firstMusic) {
      const mf = ctx.fileOf(firstMusic.fileId);
      if (mf?.version) {
        if (!s.audioEl) s.audioEl = new Audio();
        const mUrl = `/api/library/assets/${mf.version}/content`;
        if (s.audioEl.dataset.src !== mUrl) { s.audioEl.src = mUrl; s.audioEl.dataset.src = mUrl; }
        s.audioEl.volume = Math.max(0, Math.min(1, firstMusic.volume ?? 0.7));
        s.audioEl.muted = s.muted;
        try { s.audioEl.currentTime = Math.max(0, s.time - (firstMusic.start || 0)); } catch {}
        s.audioEl.play().catch(() => {});
      }
    }
    ctx.draw();
    const step = (ts) => {
      if (!s.playing) return;
      const dt = Math.min(0.1, (ts - s.lastTs) / 1000);
      s.lastTs = ts;
      const curNode = ctx.nodeById(n.id);
      if (!curNode || !curNode.timeline) { stopPlayback(n.id); return; }
      const maxT = totalDur(curNode.timeline);
      s.time += dt;
      if (s.time >= maxT) {
        s.time = 0;
        stopPlayback(n.id);
        ctx.draw();
        return;
      }
      syncVideoFrame(curNode, ctx);
      s.raf = requestAnimationFrame(step);
    };
    s.raf = requestAnimationFrame(step);
  }

  function appendFile(node, fileRec, ctx, opts = {}) {
    if (!node || node.type !== 'timeline' || !fileRec) return false;
    const fileId = String(fileRec.id || fileRec.fileId || fileRec.version || '').toLowerCase();
    if (!/^[0-9a-f-]{36}$/i.test(fileId)) return false;
    const mime = String(fileRec.type || fileRec.mime_type || '');
    const isImage = /^image\//.test(mime) || opts.kind === 'image';
    const isAudio = /^audio\//.test(mime) || opts.kind === 'audio';
    node.timeline = node.timeline || { label: 'Timeline', fps: 30, ratio: '16:9', clips: [], texts: [], music: [], renderAssetId: null };
    if (isAudio) {
      ctx.before();
      node.timeline.music.push({ id: uid(), fileId, name: fileRec.name || 'Audio', start: 0, duration: Math.max(5, totalDur(node.timeline) || 10), volume: 0.75, muted: false });
      ctx.change('Music added to timeline');
      return true;
    }
    const hadNone = !node.timeline.clips.length;
    ctx.before();
    const c = { id: uid(), fileId, ...(opts.nodeId ? { nodeId: opts.nodeId } : {}), name: opts.name || fileRec.name || `Clip ${node.timeline.clips.length + 1}`, kind: isImage ? 'image' : 'video', duration: isImage ? 4 : 5, trimIn: 0, trimOut: isImage ? 4 : 5, speed: 1, muted: false, volume: 1 };
    node.timeline.clips.push(c);
    const s = stOf(node.id);
    s.selClip = c.id;
    if (hadNone) {
      node.width = Math.max(node.width, 680);
      node.height = Math.max(node.height, 210);
    }
    ctx.change(`Added ${c.name} to timeline`);
    return true;
  }

  async function addClipDialog(node, ctx) {
    const candidates = [];
    for (const other of ctx.nodes()) {
      if (other.id === node.id) continue;
      if (other.type === 'media' && other.media.versions?.length) {
        const fid = other.media.versions[other.media.cur] || other.media.versions[0];
        const f = ctx.fileOf(fid);
        candidates.push([fid, other.media.label || f?.name || (other.media.kind === 'video' ? 'Video' : 'Image'), other.media.kind]);
      } else if (other.type === 'xeno-ref' && other.ref.kind === 'file') {
        const f = ctx.fileOf(other.ref.id);
        if (f && /^(image|video)\//.test(String(f.type || ''))) candidates.push([other.ref.id, f.name || 'Media file', f.type]);
      }
    }
    const r = await ctx.api('GET', '/api/library/assets?limit=100').catch(() => null);
    const seen = new Set(candidates.map((x) => x[0]));
    const bareUuid = (v) => String(v || '').replace(/^(file|chat|doc|gen|asset):/i, '').toLowerCase();
    for (const item of (r && r.ok ? r.d.items : []) || []) {
      const mime = String(item.mime_type || item.type || '');
      const ver = bareUuid(item.source_id || item.id);
      const k = bareUuid(item.file_id || ver);
      if (/^(image|video)\//.test(mime) && !seen.has(k)) {
        seen.add(k);
        ctx.rememberFile(k, { id: k, version: ver, name: item.name, type: mime, bytes: item.file_size });
        candidates.push([k, item.name || 'Storage media', mime.split('/')[0]]);
      }
    }
    if (!candidates.length) return ctx.toast('Upload or generate an image or video first');
    const v = await ctx.D().form({
      title: 'Add clips to timeline',
      submit: 'Add',
      size: 'md',
      fields: [{ id: 'ids', label: 'Media', type: 'checks', required: true, options: candidates.slice(0, 120) }],
    });
    if (!v) return;
    for (const fid of [].concat(v.ids || []).filter(Boolean)) {
      const f = ctx.fileOf(fid);
      appendFile(node, { id: fid, name: f?.name || 'Clip', type: f?.type || 'video/mp4' }, ctx);
    }
  }

  async function addTextDialog(node, ctx, existing = null) {
    const s = stOf(node.id);
    const v = await ctx.D().form({
      title: existing ? 'Edit text overlay' : 'Add text overlay',
      submit: existing ? 'Save' : 'Add',
      size: 'sm',
      fields: [
        { id: 'text', label: 'Text', required: true, value: existing?.text || '', max: 300, placeholder: 'Scene title or caption' },
        { id: 'start', label: 'Start (seconds)', value: String(existing ? existing.start : Math.round(s.time * 10) / 10) },
        { id: 'duration', label: 'Duration (seconds)', value: String(existing ? existing.duration : 3) },
        { id: 'pos', label: 'Position', type: 'select', value: existing && existing.y < 30 ? 'top' : existing && existing.y < 65 ? 'mid' : 'low', options: [['low', 'Lower third'], ['mid', 'Center'], ['top', 'Top']] },
        { id: 'size', label: 'Font size', type: 'select', value: String(existing?.size || 40), options: [['28', 'Small'], ['40', 'Medium'], ['56', 'Large'], ['72', 'Display']] },
      ],
    });
    if (!v) return;
    ctx.before();
    const y = v.pos === 'top' ? 16 : v.pos === 'mid' ? 50 : 82;
    if (existing) {
      Object.assign(existing, { text: v.text, start: Math.max(0, Number(v.start) || 0), duration: Math.max(0.5, Number(v.duration) || 3), y, size: Number(v.size) || 40 });
    } else {
      node.timeline.texts.push({ id: uid(), text: v.text, start: Math.max(0, Number(v.start) || 0), duration: Math.max(0.5, Number(v.duration) || 3), x: 50, y, size: Number(v.size) || 40, color: '#ffffff' });
    }
    ctx.change(existing ? 'Text updated' : 'Text overlay added');
  }

  async function addMusicDialog(node, ctx) {
    const r = await ctx.api('GET', '/api/library/assets?limit=100').catch(() => null);
    const audioItems = ((r && r.ok ? r.d.items : []) || []).filter((x) => /^audio\//.test(String(x.mime_type || x.type || '')));
    if (!audioItems.length) {
      // Prompt direct audio file upload from device
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'audio/*,.mp3,.wav,.ogg,.m4a';
      inp.onchange = async () => {
        const file = inp.files?.[0];
        if (!file) return;
        const uploaded = await ctx.uploadFile(file);
        if (uploaded) appendFile(node, uploaded, ctx, { kind: 'audio' });
      };
      inp.click();
      return;
    }
    const bareUuid = (v) => String(v || '').replace(/^(file|chat|doc|gen|asset):/i, '').toLowerCase();
    const v = await ctx.D().form({
      title: 'Add music track',
      sub: 'Pick an audio track from XENO Storage.',
      submit: 'Add music',
      size: 'sm',
      fields: [{ id: 'id', label: 'Audio file', type: 'select', required: true, options: audioItems.map((a) => [bareUuid(a.file_id || a.source_id || a.id), a.name]) }],
    });
    if (!v) return;
    const picked = audioItems.find((a) => bareUuid(a.file_id || a.source_id || a.id) === v.id);
    if (picked) {
      const ver = bareUuid(picked.source_id || picked.id);
      ctx.rememberFile(v.id, { id: v.id, version: ver, name: picked.name, type: picked.mime_type || 'audio/mpeg' });
      appendFile(node, { id: v.id, name: picked.name, type: picked.mime_type || 'audio/mpeg' }, ctx, { kind: 'audio' });
    }
  }

  async function exportTimeline(node, ctx) {
    const s = stOf(node.id);
    if (s.exporting) return;
    if (!node.timeline?.clips?.length) return ctx.toast('Add at least one clip to export');
    s.exporting = true;
    ctx.draw();
    ctx.toast('Rendering MP4 with XENO media engine…');
    try {
      const r = await ctx.api('POST', `/api/canvases/${encodeURIComponent(ctx.canvasId())}/timeline/export`, {
        nodeId: node.id,
        timeline: node.timeline,
        name: node.timeline.label || 'Canvas Timeline',
      });
      if (!r || !r.ok || !r.d?.file) {
        ctx.toast((r && r.d && r.d.error) || 'Timeline export failed');
        return;
      }
      const f = r.d.file;
      if (ctx.waitAssetReady) await ctx.waitAssetReady(f.versionId);
      ctx.rememberFile(f.fileId, { id: f.fileId, version: f.versionId, name: f.name, type: 'video/mp4', bytes: f.bytes });
      ctx.before();
      node.timeline.renderAssetId = f.fileId;
      // Spawn rendered MP4 video card right beside the timeline and connect with Bezier edge
      const outId = ctx.spawnMediaOutput({
        fromNodeId: node.id,
        kind: 'video',
        fileId: f.fileId,
        label: f.name.replace(/\.mp4$/i, ''),
        ratio: node.timeline.ratio || '16:9',
        x: node.x + node.width + 80,
        y: node.y,
      });
      ctx.change(`Exported ${f.name}`);
      ctx.toast(`Exported ${f.name} (${Math.max(1, Math.round(f.bytes / 1024))} KB)`);
      // Also trigger direct browser download
      const a = document.createElement('a');
      a.href = f.downloadUrl;
      a.download = f.name;
      a.click();
      return outId;
    } finally {
      s.exporting = false;
      ctx.draw();
    }
  }

  function handleAction(act, nodeId, itemId, ctx) {
    const node = ctx.nodeById(nodeId);
    if (!node || node.type !== 'timeline') return;
    const s = stOf(node.id);
    const tl = node.timeline;
    const selIdx = Math.max(0, (tl.clips || []).findIndex((c) => c.id === s.selClip));
    const sel = tl.clips[selIdx];

    if (act === 'play') return togglePlay(node, ctx);
    if (act === 'mute') { s.muted = !s.muted; syncVideoFrame(node, ctx); ctx.draw(); return; }
    if (act === 'toggle-preview') {
      s.expanded = !s.expanded;
      ctx.before();
      node.height = s.expanded ? Math.max(node.height, 420) : Math.min(node.height, 210);
      ctx.change();
      return;
    }
    if (act === 'fullscreen') {
      const active = activeAt(tl, s.time);
      const f = active && ctx.fileOf(active.clip.fileId);
      if (f?.version) ctx.openLightbox({ url: `/api/library/assets/${f.version}/content`, type: f.type || 'video/mp4', title: active.clip.name });
      return;
    }
    if (act === 'add-clip') return addClipDialog(node, ctx);
    if (act === 'add-text') return addTextDialog(node, ctx);
    if (act === 'edit-text') {
      const tx = (tl.texts || []).find((x) => x.id === itemId);
      if (tx) return addTextDialog(node, ctx, tx);
      return;
    }
    if (act === 'add-music') return addMusicDialog(node, ctx);
    if (act === 'remove-music') {
      ctx.before();
      tl.music = (tl.music || []).filter((x) => x.id !== itemId);
      ctx.change('Music removed');
      return;
    }
    if (act === 'split' && sel) {
      const actInfo = activeAt(tl, s.time);
      if (!actInfo) return;
      const idx = tl.clips.findIndex((c) => c.id === actInfo.clip.id);
      const splitAt = Math.round(actInfo.localOffset * 100) / 100;
      const c = tl.clips[idx];
      if (splitAt <= (c.trimIn || 0) + 0.25 || splitAt >= (c.trimOut || c.duration) - 0.25) {
        return ctx.toast('Move playhead inside a clip to split it');
      }
      ctx.before();
      const first = { ...c, trimOut: splitAt };
      const second = { ...c, id: uid(), name: `${c.name} (2)`, trimIn: splitAt };
      tl.clips.splice(idx, 1, first, second);
      s.selClip = second.id;
      ctx.change('Clip split');
      return;
    }
    if (act === 'speed' && sel) {
      const speeds = [0.5, 1, 1.5, 2];
      const next = speeds[(speeds.indexOf(sel.speed || 1) + 1) % speeds.length];
      ctx.before();
      sel.speed = next;
      ctx.change(`Speed ${next}x`);
      return;
    }
    if (act === 'dup-clip' && sel) {
      ctx.before();
      const copy = { ...sel, id: uid(), name: `${sel.name} copy` };
      tl.clips.splice(selIdx + 1, 0, copy);
      s.selClip = copy.id;
      ctx.change('Clip duplicated');
      return;
    }
    if (act === 'del-clip' && sel) {
      ctx.before();
      tl.clips.splice(selIdx, 1);
      s.selClip = tl.clips[Math.max(0, selIdx - 1)]?.id || null;
      if (!tl.clips.length) { stopPlayback(node.id); s.expanded = false; }
      ctx.change('Clip removed');
      return;
    }
    if (act === 'export') return exportTimeline(node, ctx);
  }

  // Interactive ruler scrub & clip trim pointer listeners
  let tlDrag = null;
  function bindEvents(ctx) {
    if (bindEvents.bound) return;
    bindEvents.bound = true;

    document.addEventListener('click', (e) => {
      const b = e.target.closest?.('[data-xtl-act]');
      if (b) {
        e.preventDefault();
        e.stopPropagation();
        handleAction(b.dataset.xtlAct, b.dataset.xtlId, b.dataset.xtlItem, ctx);
        return;
      }
      const clip = e.target.closest?.('[data-xtl-clip]');
      if (clip && !e.target.closest('[data-xtl-trim]')) {
        const s = stOf(clip.dataset.xtlId);
        s.selClip = clip.dataset.xtlClip;
        ctx.draw();
      }
    });

    document.addEventListener('pointerdown', (e) => {
      const trim = e.target.closest?.('[data-xtl-trim]');
      if (trim) {
        const node = ctx.nodeById(trim.dataset.xtlId);
        const clip = node?.timeline?.clips?.find((c) => c.id === trim.dataset.xtlClip);
        if (!clip) return;
        e.stopPropagation();
        e.preventDefault();
        ctx.before();
        tlDrag = { kind: 'trim', side: trim.dataset.xtlTrim, nodeId: node.id, clip, sx: e.clientX, in0: clip.trimIn || 0, out0: clip.trimOut || clip.duration || 5 };
        return;
      }
      const ruler = e.target.closest?.('[data-xtl-ruler]');
      if (ruler) {
        const node = ctx.nodeById(ruler.dataset.xtlRuler);
        if (!node?.timeline) return;
        e.stopPropagation();
        e.preventDefault();
        const seekAt = (cx) => {
          const r = ruler.getBoundingClientRect();
          const z = ctx.zoom() || 1;
          const px = (cx - r.left) / z;
          const s = stOf(node.id);
          s.time = Math.max(0, Math.min(totalDur(node.timeline), px / PX_PER_SEC));
          syncVideoFrame(node, ctx);
        };
        seekAt(e.clientX);
        tlDrag = { kind: 'scrub', ruler, nodeId: node.id, seekAt };
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (!tlDrag) return;
      if (tlDrag.kind === 'scrub') { tlDrag.seekAt(e.clientX); return; }
      if (tlDrag.kind === 'trim') {
        const z = ctx.zoom() || 1;
        const dSec = ((e.clientX - tlDrag.sx) / z) / PX_PER_SEC * (tlDrag.clip.speed || 1);
        if (tlDrag.side === 'l') {
          tlDrag.clip.trimIn = Math.round(Math.max(0, Math.min((tlDrag.clip.trimOut || tlDrag.clip.duration) - 0.3, tlDrag.in0 + dSec)) * 100) / 100;
        } else {
          tlDrag.clip.trimOut = Math.round(Math.max((tlDrag.clip.trimIn || 0) + 0.3, Math.min(tlDrag.clip.duration || 30, tlDrag.out0 + dSec)) * 100) / 100;
        }
        ctx.draw();
      }
    });

    window.addEventListener('pointerup', () => {
      if (!tlDrag) return;
      const d = tlDrag;
      tlDrag = null;
      if (d.kind === 'trim') ctx.change('Clip trimmed');
    });
  }

  window.XENO_CANVAS_TIMELINE = {
    renderNode,
    actionBar,
    appendFile,
    exportTimeline,
    bindEvents,
    stopAll: () => { for (const id of STATE.keys()) stopPlayback(id); },
  };
})();
