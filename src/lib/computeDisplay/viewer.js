// Self-contained flat, tiny-radius, studio-density 60 fps Remote Desktop Viewer HUD.
// Synced from `xeno-compute/display-client/src/viewer.mjs` for compute.xenosystem.ai and ComputeConsole.

import { ComputeDisplayClient } from './client.js';

const VIEWER_STYLE_ID = 'xeno-compute-display-viewer-styles';

const STYLES = `
.xcd-root {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 360px;
  background: #090b0e;
  border: 1px solid #222730;
  border-radius: 3px;
  overflow: hidden;
  color: #e6edf3;
  font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  user-select: none;
}
.xcd-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 5px 8px;
  background: #10141a;
  border-bottom: 1px solid #222730;
  flex-wrap: wrap;
}
.xcd-group {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.xcd-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 6px;
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.015em;
  border-radius: 2px;
  background: #171d26;
  border: 1px solid #2a3240;
  color: #cbd5e1;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.xcd-pill.live { border-color: #10b981; color: #34d399; background: rgba(16, 185, 129, 0.1); }
.xcd-pill.warn { border-color: #f59e0b; color: #fbbf24; background: rgba(245, 158, 11, 0.1); }
.xcd-pill.err  { border-color: #ef4444; color: #f87171; background: rgba(239, 68, 68, 0.1); }
.xcd-dot {
  width: 6px;
  height: 6px;
  border-radius: 1px;
  background: currentColor;
}
.xcd-sel, .xcd-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 24px;
  padding: 0 7px;
  font-size: 10.5px;
  font-weight: 600;
  border-radius: 2px;
  border: 1px solid #2b3342;
  background: #161b23;
  color: #e2e8f0;
  cursor: pointer;
  text-align: center;
  white-space: nowrap;
}
.xcd-sel { max-width: 195px; text-overflow: ellipsis; }
.xcd-btn:hover, .xcd-sel:hover { border-color: #475569; background: #1e2530; }
.xcd-btn.takeover {
  background: #10b981;
  border-color: #059669;
  color: #04130c;
}
.xcd-btn.takeover:hover { background: #34d399; }
.xcd-btn.holding {
  background: #f59e0b;
  border-color: #d97706;
  color: #1c1203;
}
.xcd-btn.holding:hover { background: #fbbf24; }
.xcd-stage {
  position: relative;
  flex: 1;
  min-height: 280px;
  background: #050709;
  overflow: hidden;
  outline: none;
  cursor: default;
}
.xcd-stage.human-control { cursor: crosshair; }
.xcd-canvas, .xcd-overlay {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}
.xcd-overlay { pointer-events: none; }
.xcd-banner {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: rgba(9, 11, 14, 0.84);
  color: #cbd5e1;
  font-size: 13px;
  text-align: center;
  padding: 20px;
}
.xcd-banner.hidden { display: none; }
.xcd-banner-title { font-size: 15px; font-weight: 700; color: #f8fafc; }
.xcd-banner-sub { max-width: 440px; font-size: 12px; color: #94a3b8; line-height: 1.45; }
.xcd-lease-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 6px;
  font-size: 10.5px;
  font-weight: 600;
  border-radius: 2px;
  border: 1px solid #2a3240;
  background: #171d26;
  color: #cbd5e1;
  white-space: nowrap;
}
.xcd-lease-pill.agent { border-color: #10b981; color: #a7f3d0; background: rgba(16, 185, 129, 0.12); }
.xcd-lease-pill.human { border-color: #f59e0b; color: #fde68a; background: rgba(245, 158, 11, 0.14); }
`;

function injectStyles() {
  if (typeof document === 'undefined' || document.getElementById(VIEWER_STYLE_ID)) return;
  const st = document.createElement('style');
  st.id = VIEWER_STYLE_ID;
  st.textContent = STYLES;
  document.head.appendChild(st);
}

/**
 * Mount a full interactive 60 fps remote desktop viewer inside `container`.
 * Returns `{ client, destroy }`.
 */
export function mountComputeDisplayViewer(container, options) {
  injectStyles();
  container.innerHTML = `
    <div class="xcd-root">
      <div class="xcd-bar">
        <div class="xcd-group">
          <span class="xcd-pill" data-role="status"><span class="xcd-dot"></span><span>Connecting</span></span>
          <span class="xcd-lease-pill agent" data-role="lease-strip">Agent controlling</span>
          <span class="xcd-pill" data-role="res">—</span>
          <span class="xcd-pill" data-role="fps">0 fps</span>
          <span class="xcd-pill" data-role="enc">— ms enc</span>
          <span class="xcd-pill" data-role="rtt">— ms rtt</span>
          <span class="xcd-pill" data-role="kbps">— Mbps</span>
        </div>
        <div class="xcd-group">
          <select class="xcd-sel" data-role="monitor" title="Monitor" aria-label="Monitor"></select>
          <select class="xcd-sel" data-role="quality" title="Stream Quality" aria-label="Stream Quality">
            <option value="12000:60" ${(options.bitrateKbps ?? 10000) >= 10000 ? 'selected' : ''}>12 Mbps · 60 fps</option>
            <option value="8000:60" ${(options.bitrateKbps ?? 10000) >= 6000 && (options.bitrateKbps ?? 10000) < 10000 ? 'selected' : ''}>8 Mbps · 60 fps</option>
            <option value="4000:30" ${(options.bitrateKbps ?? 10000) < 6000 ? 'selected' : ''}>4 Mbps · 30 fps</option>
          </select>
          <button type="button" class="xcd-btn" data-role="ptr-lock" title="Lock pointer for 3D / UE5 viewport look">3D Lock</button>
          <button type="button" class="xcd-btn" data-role="idr" title="Force fresh IDR keyframe">IDR</button>
          <button type="button" class="xcd-btn" data-role="fs" title="Fullscreen">Full</button>
          <button type="button" class="xcd-btn takeover" data-role="lease-btn">Take Control</button>
        </div>
      </div>
      <div class="xcd-stage" data-role="stage">
        <canvas class="xcd-canvas" data-role="canvas"></canvas>
        <canvas class="xcd-overlay" data-role="overlay"></canvas>
        <div class="xcd-banner" data-role="banner">
          <div class="xcd-banner-title" data-role="banner-title">Connecting to XENO Compute Display…</div>
          <div class="xcd-banner-sub" data-role="banner-sub">Opening authenticated zero-copy 60 fps WebCodecs stream.</div>
          <button type="button" class="xcd-btn" data-role="reconnect-btn">Reconnect</button>
        </div>
      </div>
    </div>
  `;

  const q = (role) => container.querySelector(`[data-role="${role}"]`);
  const root = container.querySelector('.xcd-root');
  const stage = q('stage');
  const canvas = q('canvas');
  const overlayCanvas = q('overlay');
  const statusEl = q('status');
  const resEl = q('res');
  const fpsEl = q('fps');
  const encEl = q('enc');
  const rttEl = q('rtt');
  const kbpsEl = q('kbps');
  const monSel = q('monitor');
  const qualSel = q('quality');
  const ptrLockBtn = q('ptr-lock');
  const idrBtn = q('idr');
  const fsBtn = q('fs');
  const leaseBtn = q('lease-btn');
  const leaseStrip = q('lease-strip');
  const banner = q('banner');
  const bannerTitle = q('banner-title');
  const bannerSub = q('banner-sub');
  const reconnectBtn = q('reconnect-btn');

  const client = new ComputeDisplayClient({
    ...options,
    canvas,
    overlayCanvas,
    onHello(hello) {
      monSel.innerHTML = '';
      const list = Array.isArray(hello.monitors) && hello.monitors.length
        ? hello.monitors
        : [{ index: 0, name: 'Display 1', width: hello.width || 1920, height: hello.height || 1080, primary: true }];
      for (const m of list) {
        const opt = document.createElement('option');
        opt.value = String(m.index);
        opt.textContent = `${m.name || `Display ${m.index + 1}`} (${m.width}×${m.height})`;
        if (m.primary) opt.selected = true;
        monSel.appendChild(opt);
      }
      options.onHello?.(hello);
    },
    onState(st) {
      statusEl.className = 'xcd-pill';
      if (st.displayState === 'desktop_locked') {
        statusEl.classList.add('warn');
        statusEl.innerHTML = '<span class="xcd-dot"></span><span>Desktop Locked</span>';
        banner.classList.remove('hidden');
        bannerTitle.textContent = 'Remote Desktop Is Locked';
        bannerSub.textContent = 'Windows switched to the Secure Desktop (Winlogon/UAC). Unlock the interactive session to resume 60 fps capture.';
      } else if (st.displayState === 'session0_blocked') {
        statusEl.classList.add('err');
        statusEl.innerHTML = '<span class="xcd-dot"></span><span>Session 0 Blocked</span>';
        banner.classList.remove('hidden');
        bannerTitle.textContent = 'Interactive Desktop Session Required';
        bannerSub.textContent = 'xeno-compute-display must run inside an interactive WinSta0 desktop session (with VirtualDisplayDriver on headless cloud VMs).';
      } else if (st.status === 'streaming') {
        statusEl.classList.add('live');
        statusEl.innerHTML = `<span class="xcd-dot"></span><span>${st.zeroCopy ? 'LIVE · ZERO-COPY NVENC' : 'LIVE · SW H.264'}</span>`;
        banner.classList.add('hidden');
      } else if (st.status === 'connecting' || st.status === 'connected') {
        statusEl.classList.add('warn');
        statusEl.innerHTML = '<span class="xcd-dot"></span><span>Connecting</span>';
        banner.classList.remove('hidden');
        bannerTitle.textContent = 'Connecting to Remote Desktop…';
        bannerSub.textContent = 'Waiting for initial IDR keyframe from display-host.';
      } else {
        statusEl.classList.add('err');
        statusEl.innerHTML = '<span class="xcd-dot"></span><span>Disconnected</span>';
        banner.classList.remove('hidden');
        bannerTitle.textContent = 'Display Stream Disconnected';
        bannerSub.textContent = st.reason || 'Click Reconnect to resume streaming.';
      }
      options.onState?.(st);
    },
    onStats(s) {
      resEl.textContent = `${s.width}×${s.height} ${String(s.codec || 'h264').toUpperCase()}`;
      fpsEl.textContent = `${s.decodedFps} fps`;
      encEl.textContent = `${s.hostEncodeMs} ms enc`;
      rttEl.textContent = s.rttMs != null ? `${s.rttMs} ms rtt` : '— ms rtt';
      kbpsEl.textContent = `${(s.rxKbps / 1000).toFixed(2)} Mbps`;
      options.onStats?.(s);
    },
    onLease(lease) {
      const human = lease?.holder === 'human';
      stage.classList.toggle('human-control', human);
      leaseBtn.textContent = human ? 'Return to Agent' : 'Take Control';
      leaseBtn.className = `xcd-btn ${human ? 'holding' : 'takeover'}`;
      leaseStrip.className = `xcd-lease-pill ${human ? 'human' : 'agent'}`;
      leaseStrip.textContent = human
        ? `Human Control (ep.${lease.lease_epoch}) · Agent paused`
        : `Agent Control (ep.${lease.lease_epoch})`;
      options.onLease?.(lease);
    },
    onOverlay: options.onOverlay,
    onError: options.onError,
  });

  client.attachInputListeners(stage);
  void client.connect();

  monSel.addEventListener('change', () => {
    client.configure({ monitor: Number(monSel.value) });
  });
  qualSel.addEventListener('change', () => {
    const [br, fps] = qualSel.value.split(':').map(Number);
    client.configure({ bitrateKbps: br, fps });
  });
  ptrLockBtn.addEventListener('click', () => {
    if (client.lease?.holder !== 'human') client.claimLease();
    stage.requestPointerLock?.();
  });
  idrBtn.addEventListener('click', () => client.requestKeyframe());
  fsBtn.addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else root.requestFullscreen?.();
  });
  leaseBtn.addEventListener('click', () => client.toggleControl());
  reconnectBtn.addEventListener('click', () => void client.connect());

  return {
    client,
    destroy() {
      client.disconnect();
      container.innerHTML = '';
    },
  };
}
