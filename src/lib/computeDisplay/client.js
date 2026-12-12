// Framework-agnostic 60 fps WebCodecs remote desktop client for XENO Compute.
// Synced from `xeno-compute/display-client/src/client.mjs` with single-use ticket refresh support on reconnect.

import {
  unpackXdfFrame,
  deriveWebCodecsConfig,
  mapClientPointToNormalized,
} from './protocol.js';

const OVERLAY_FADE_MS = 4500;
const MAX_DECODE_QUEUE = 3;

export class ComputeDisplayClient {
  constructor(opts) {
    this.url = opts.url || '';
    this.ticket = opts.ticket || null;
    this.getTicket = typeof opts.getTicket === 'function' ? opts.getTicket : null;
    this._ticketConsumed = false;
    this._connectGen = 0;

    this.canvas = opts.canvas;
    this.ctx = opts.canvas?.getContext?.('2d', { alpha: false, desynchronized: true }) || null;
    this.overlayCanvas = opts.overlayCanvas || null;
    this.overlayCtx = opts.overlayCanvas?.getContext?.('2d') || null;
    this.userId = opts.userId || 'human';
    this.autoClaimOnInteract = opts.autoClaimOnInteract !== false;
    this.autoReconnect = opts.autoReconnect !== false;
    this.initialConfig = {
      codec: opts.codec || null,
      fps: opts.fps || 60,
      bitrateKbps: opts.bitrateKbps || 10000,
      monitor: opts.monitor ?? null,
      constantFps: Boolean(opts.constantFps),
    };

    this.onState = opts.onState || (() => {});
    this.onStats = opts.onStats || (() => {});
    this.onLease = opts.onLease || (() => {});
    this.onOverlay = opts.onOverlay || (() => {});
    this.onHello = opts.onHello || (() => {});
    this.onError = opts.onError || (() => {});

    this.ws = null;
    this.decoder = null;
    this.decoderKey = '';
    this.awaitingKeyframe = true;
    this.closed = false;
    this.reconnectDelayMs = 1000;
    this.reconnectTimer = null;
    this.pingTimer = null;
    this.statsTimer = null;
    this.overlayTimer = null;

    this.status = 'disconnected';
    this.displayState = 'idle';
    this.hello = null;
    this.lease = { holder: 'agent', holder_user_id: null, lease_epoch: 1 };
    this.hostStats = null;
    this.lastOverlay = null;
    this.lastOverlayAt = 0;

    this.videoWidth = 1920;
    this.videoHeight = 1080;
    this.lastCodec = 'h264';
    this.lastZeroCopy = false;
    this.lastRttMs = null;
    this.rxFramesWindow = 0;
    this.decodedFramesWindow = 0;
    this.rxBytesWindow = 0;
    this.encodeUsAccum = 0;
    this.encodeSamples = 0;
    this.droppedClientFrames = 0;
    this.totalDecodedFrames = 0;
    this.lastStatsTick = performance.now();

    this._pendingFrame = null;
    this._rafScheduled = false;
    this._inputCleanup = null;
    this._lastMoveSentAt = 0;
  }

  async connect() {
    const gen = ++this._connectGen;
    this.closed = false;
    this._clearTimers();
    if (this.ws) {
      try { this.ws.close(1000, 'reconnect'); } catch {}
      this.ws = null;
    }
    this._setStatus('connecting');

    if (this.getTicket && (this._ticketConsumed || !this.ticket || !this.url)) {
      try {
        const fresh = await this.getTicket();
        if (this.closed || gen !== this._connectGen) return;
        if (typeof fresh === 'string') {
          this.ticket = fresh;
        } else if (fresh && typeof fresh === 'object') {
          if (fresh.url) this.url = fresh.url;
          if (fresh.ticket) this.ticket = fresh.ticket;
        }
        this._ticketConsumed = false;
      } catch (err) {
        if (this.closed || gen !== this._connectGen) return;
        const msg = err?.message || 'Could not obtain a display session ticket';
        this.onError(err instanceof Error ? err : new Error(msg));
        this._setStatus('disconnected', msg);
        const status = err?.status ?? err?.statusCode;
        if (this.autoReconnect && status !== 401 && status !== 403 && status !== 404 && status !== 409) {
          this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;
            if (!this.closed) void this.connect();
          }, this.reconnectDelayMs);
          this.reconnectDelayMs = Math.min(this.reconnectDelayMs * 2, 15000);
        }
        return;
      }
    }

    if (this.closed || gen !== this._connectGen || !this.url) return;

    const protocols = ['xeno-port.v1'];
    if (this.ticket) {
      protocols.push(`xeno-ticket.${this.ticket}`);
      this._ticketConsumed = true;
    }

    const ws = new WebSocket(this.url, protocols);
    ws.binaryType = 'arraybuffer';
    this.ws = ws;

    ws.addEventListener('open', () => {
      if (this.ws !== ws) return;
      this.reconnectDelayMs = 1000;
      this.awaitingKeyframe = true;
      this._setStatus('connected');
      this._startPingAndStats();
      this.configure(this.initialConfig);
      this.requestKeyframe();
    });

    ws.addEventListener('message', (ev) => {
      if (this.ws !== ws) return;
      if (typeof ev.data === 'string') {
        this._handleJson(ev.data);
      } else {
        this._handleBinaryFrame(ev.data);
      }
    });

    ws.addEventListener('close', (ev) => {
      if (this.ws !== ws) return;
      this.ws = null;
      this._clearTimers();
      this._setStatus('disconnected', ev.reason || `closed (${ev.code})`);
      const fatalClose =
        ev.code === 1008 ||
        ev.code === 4403 ||
        ev.code === 4404 ||
        ev.code === 4409 ||
        (ev.code === 4401 && !this.getTicket);
      if (!this.closed && this.autoReconnect && !fatalClose) {
        this.reconnectTimer = setTimeout(() => {
          this.reconnectTimer = null;
          if (!this.closed) void this.connect();
        }, this.reconnectDelayMs);
        this.reconnectDelayMs = Math.min(this.reconnectDelayMs * 2, 15000);
      }
    });

    ws.addEventListener('error', () => {
      this.onError(new Error('Display WebSocket connection error'));
    });
  }

  disconnect() {
    this._connectGen++;
    this.closed = true;
    this._clearTimers();
    if (this._inputCleanup) {
      this._inputCleanup();
      this._inputCleanup = null;
    }
    if (this.ws) {
      try { this.ws.close(1000, 'client_disconnect'); } catch {}
      this.ws = null;
    }
    this._destroyDecoder();
    this._setStatus('disconnected', 'closed');
  }

  _clearTimers() {
    if (this.reconnectTimer) { clearTimeout(this.reconnectTimer); this.reconnectTimer = null; }
    if (this.pingTimer) { clearInterval(this.pingTimer); this.pingTimer = null; }
    if (this.statsTimer) { clearInterval(this.statsTimer); this.statsTimer = null; }
    if (this.overlayTimer) { clearTimeout(this.overlayTimer); this.overlayTimer = null; }
  }

  _setStatus(status, reason = null) {
    this.status = status;
    this.onState({
      status: this.status,
      displayState: this.displayState,
      zeroCopy: this.lastZeroCopy,
      captureMode: this.hello?.captureMode || null,
      reason,
    });
  }

  _sendJson(obj) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(obj));
      return true;
    }
    return false;
  }

  configure({ codec = null, fps = null, bitrateKbps = null, monitor = null, constantFps = null } = {}) {
    const msg = { type: 'configure' };
    if (codec) msg.codec = codec;
    if (Number.isFinite(fps)) msg.fps = Math.round(fps);
    if (Number.isFinite(bitrateKbps)) msg.bitrateKbps = Math.round(bitrateKbps);
    if (Number.isInteger(monitor)) msg.monitor = monitor;
    if (typeof constantFps === 'boolean') msg.constantFps = constantFps;
    return this._sendJson(msg);
  }

  requestKeyframe() {
    this.awaitingKeyframe = true;
    return this._sendJson({ type: 'request_keyframe' });
  }

  claimLease(userId = this.userId) {
    this.userId = userId || this.userId;
    return this._sendJson({ type: 'claim_lease', userId: this.userId });
  }

  releaseLease() {
    return this._sendJson({
      type: 'release_lease',
      leaseEpoch: this.lease?.lease_epoch ?? undefined,
    });
  }

  toggleControl() {
    if (this.lease?.holder === 'human') return this.releaseLease();
    return this.claimLease();
  }

  sendInput(event) {
    if (this.lease?.holder !== 'human') return false;
    return this._sendJson({ type: 'input', userId: this.userId, event });
  }

  sendAgentOverlay(overlay) {
    return this._sendJson({ type: 'agent_overlay', overlay });
  }

  _startPingAndStats() {
    this.lastStatsTick = performance.now();
    this.pingTimer = setInterval(() => {
      this._sendJson({ type: 'ping', clientTs: Date.now() });
    }, 1000);
    this.statsTimer = setInterval(() => {
      const now = performance.now();
      const dt = Math.max(0.1, (now - this.lastStatsTick) / 1000);
      const rxFps = +(this.rxFramesWindow / dt).toFixed(1);
      const decodedFps = +(this.decodedFramesWindow / dt).toFixed(1);
      const rxKbps = Math.round((this.rxBytesWindow * 8) / dt / 1000);
      const avgHostEncodeMs = this.encodeSamples > 0
        ? +((this.encodeUsAccum / this.encodeSamples) / 1000).toFixed(2)
        : (this.hostStats?.encodeMs ?? 0);

      this.onStats({
        width: this.videoWidth,
        height: this.videoHeight,
        codec: this.lastCodec,
        zeroCopy: this.lastZeroCopy,
        rxFps,
        decodedFps,
        hostFps: this.hostStats?.encodedFps ?? rxFps,
        targetFps: this.hostStats?.targetFps ?? this.initialConfig.fps,
        hostEncodeMs: avgHostEncodeMs,
        rttMs: this.lastRttMs,
        rxKbps,
        bitrateKbps: this.hostStats?.bitrateKbps ?? rxKbps,
        droppedClientFrames: this.droppedClientFrames,
        droppedHostFrames: this.hostStats?.droppedFrames ?? 0,
        totalDecodedFrames: this.totalDecodedFrames,
        decodeQueueSize: this.decoder?.decodeQueueSize ?? 0,
      });

      this.rxFramesWindow = 0;
      this.decodedFramesWindow = 0;
      this.rxBytesWindow = 0;
      this.encodeUsAccum = 0;
      this.encodeSamples = 0;
      this.lastStatsTick = now;
    }, 1000);
  }

  _handleJson(raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    if (msg.type === 'hello') {
      this.hello = msg;
      this.displayState = msg.displayState || 'streaming';
      this.lastZeroCopy = Boolean(msg.zeroCopy);
      if (Number.isFinite(msg.width) && msg.width > 0) this.videoWidth = msg.width;
      if (Number.isFinite(msg.height) && msg.height > 0) this.videoHeight = msg.height;
      if (this.canvas && (this.canvas.width !== this.videoWidth || this.canvas.height !== this.videoHeight)) {
        this.canvas.width = this.videoWidth;
        this.canvas.height = this.videoHeight;
      }
      if (this.overlayCanvas && (this.overlayCanvas.width !== this.videoWidth || this.overlayCanvas.height !== this.videoHeight)) {
        this.overlayCanvas.width = this.videoWidth;
        this.overlayCanvas.height = this.videoHeight;
      }
      if (msg.controlLease) {
        this.lease = msg.controlLease;
        this.onLease(this.lease);
      }
      this.onHello(msg);
      this._setStatus('streaming');
      return;
    }
    if (msg.type === 'pong' && typeof msg.clientTs === 'number') {
      this.lastRttMs = Math.max(0, Date.now() - msg.clientTs);
      return;
    }
    if (msg.type === 'stats' && msg.stats) {
      this.hostStats = msg.stats;
      return;
    }
    if (msg.type === 'lease_updated' && msg.controlLease) {
      this.lease = msg.controlLease;
      if (this.lease.holder === 'human' && this.lastOverlay) {
        this.lastOverlay = null;
        this._paintOverlay();
      }
      this.onLease(this.lease);
      return;
    }
    if (msg.type === 'agent_overlay' && msg.overlay) {
      this.lastOverlay = msg.overlay;
      this.lastOverlayAt = Date.now();
      this.onOverlay(msg.overlay);
      this._paintOverlay();
      if (this.overlayTimer) clearTimeout(this.overlayTimer);
      this.overlayTimer = setTimeout(() => {
        if (Date.now() - this.lastOverlayAt >= OVERLAY_FADE_MS - 50) {
          this.lastOverlay = null;
          this._paintOverlay();
        }
      }, OVERLAY_FADE_MS);
      return;
    }
    if (msg.type === 'display_state' && msg.state) {
      this.displayState = msg.state;
      this._setStatus(this.status);
    }
  }

  _ensureDecoder(frame) {
    if (typeof VideoDecoder === 'undefined') {
      this.onError(new Error('WebCodecs VideoDecoder is not available in this browser'));
      return false;
    }
    const cfg = deriveWebCodecsConfig(frame);
    if (!cfg) return false;
    const key = `${cfg.codec}:${cfg.codedWidth}x${cfg.codedHeight}`;
    if (this.decoder && this.decoder.state === 'configured' && this.decoderKey === key) {
      return true;
    }
    this._destroyDecoder();
    this.decoder = new VideoDecoder({
      output: (videoFrame) => this._onDecodedFrame(videoFrame),
      error: (err) => {
        this.onError(err);
        this.awaitingKeyframe = true;
        this.requestKeyframe();
      },
    });
    this.decoder.configure(cfg);
    this.decoderKey = key;
    return true;
  }

  _destroyDecoder() {
    if (this._pendingFrame) {
      try { this._pendingFrame.close(); } catch {}
      this._pendingFrame = null;
    }
    if (this.decoder) {
      try { if (this.decoder.state !== 'closed') this.decoder.close(); } catch {}
      this.decoder = null;
      this.decoderKey = '';
    }
  }

  _handleBinaryFrame(raw) {
    const frame = unpackXdfFrame(raw);
    if (!frame || frame.payload.byteLength === 0) return;

    this.rxFramesWindow++;
    this.rxBytesWindow += frame.payload.byteLength;
    this.encodeUsAccum += frame.encodeUs;
    this.encodeSamples++;
    this.videoWidth = frame.width;
    this.videoHeight = frame.height;
    this.lastCodec = frame.codec;
    this.lastZeroCopy = frame.zeroCopy;

    if (this.awaitingKeyframe && !frame.keyframe) {
      this.droppedClientFrames++;
      return;
    }

    if (frame.keyframe) {
      if (!this._ensureDecoder(frame)) return;
      this.awaitingKeyframe = false;
    } else if (!this.decoder || this.decoder.state !== 'configured') {
      this.awaitingKeyframe = true;
      this.requestKeyframe();
      return;
    } else if (this.decoder.decodeQueueSize > MAX_DECODE_QUEUE) {
      this.droppedClientFrames++;
      this.awaitingKeyframe = true;
      this.requestKeyframe();
      return;
    }

    try {
      const chunk = new EncodedVideoChunk({
        type: frame.keyframe ? 'key' : 'delta',
        timestamp: frame.captureTsUs,
        data: frame.payload,
      });
      this.decoder.decode(chunk);
      if (this.status !== 'streaming') {
        this.displayState = 'streaming';
        this._setStatus('streaming');
      }
    } catch (err) {
      this.onError(err);
      this.awaitingKeyframe = true;
      this.requestKeyframe();
    }
  }

  _onDecodedFrame(videoFrame) {
    this.decodedFramesWindow++;
    this.totalDecodedFrames++;
    if (this._pendingFrame) {
      try { this._pendingFrame.close(); } catch {}
      this.droppedClientFrames++;
    }
    this._pendingFrame = videoFrame;
    if (!this._rafScheduled) {
      this._rafScheduled = true;
      requestAnimationFrame(() => this._renderPendingFrame());
    }
  }

  _renderPendingFrame() {
    this._rafScheduled = false;
    const vf = this._pendingFrame;
    this._pendingFrame = null;
    if (!vf) return;
    try {
      if (this.canvas && this.ctx) {
        const w = vf.displayWidth || vf.codedWidth || this.videoWidth;
        const h = vf.displayHeight || vf.codedHeight || this.videoHeight;
        if (this.canvas.width !== w || this.canvas.height !== h) {
          this.canvas.width = w;
          this.canvas.height = h;
          if (this.overlayCanvas) {
            this.overlayCanvas.width = w;
            this.overlayCanvas.height = h;
          }
        }
        this.ctx.drawImage(vf, 0, 0, w, h);
        if (this.lastOverlay) this._paintOverlay();
      }
    } finally {
      vf.close();
    }
  }

  _paintOverlay() {
    if (!this.overlayCanvas || !this.overlayCtx) return;
    const targetW = this.videoWidth || 1920;
    const targetH = this.videoHeight || 1080;
    if (this.overlayCanvas.width !== targetW || this.overlayCanvas.height !== targetH) {
      this.overlayCanvas.width = targetW;
      this.overlayCanvas.height = targetH;
    }
    const w = this.overlayCanvas.width;
    const h = this.overlayCanvas.height;
    const ctx = this.overlayCtx;
    ctx.clearRect(0, 0, w, h);
    const ov = this.lastOverlay;
    if (!ov) return;

    if (ov.boundingBox) {
      const bx = ov.boundingBox.x * w;
      const by = ov.boundingBox.y * h;
      const bw = ov.boundingBox.w * w;
      const bh = ov.boundingBox.h * h;
      ctx.save();
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = Math.max(2, Math.round(w / 720));
      ctx.fillStyle = 'rgba(16, 185, 129, 0.10)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);
      ctx.restore();
    }

    if (ov.cursor && ov.cursor.visible !== false) {
      const cx = ov.cursor.x * w;
      const cy = ov.cursor.y * h;
      const scale = Math.max(1, w / 1280);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = '#10b981';
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 2 * scale;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 18 * scale);
      ctx.lineTo(5 * scale, 14 * scale);
      ctx.lineTo(10 * scale, 22 * scale);
      ctx.lineTo(13 * scale, 20 * scale);
      ctx.lineTo(8 * scale, 12 * scale);
      ctx.lineTo(14 * scale, 12 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (ov.action?.label) {
        const text = ov.action.kind ? `${ov.action.label} · ${ov.action.kind}` : ov.action.label;
        ctx.font = `600 ${Math.round(12 * scale)}px ui-sans-serif, system-ui, sans-serif`;
        const padX = 8 * scale;
        const tw = ctx.measureText(text).width + padX * 2;
        const th = 22 * scale;
        const px = 16 * scale;
        const py = 14 * scale;
        ctx.fillStyle = 'rgba(10, 14, 18, 0.92)';
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 1.5 * scale;
        ctx.fillRect(px, py, tw, th);
        ctx.strokeRect(px, py, tw, th);
        ctx.fillStyle = '#ecfdf5';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, px + padX, py + th / 2);
      }
      ctx.restore();
    }
  }

  attachInputListeners(element) {
    if (this._inputCleanup) this._inputCleanup();
    if (!element) return () => {};

    if (!element.hasAttribute('tabindex')) element.setAttribute('tabindex', '0');

    const ensureControl = () => {
      if (this.lease?.holder === 'human') return true;
      if (this.autoClaimOnInteract) {
        this.claimLease();
        return false;
      }
      return false;
    };

    const onPointerMove = (e) => {
      if (this.lease?.holder !== 'human') return;
      const now = performance.now();
      if (now - this._lastMoveSentAt < 8) return;
      this._lastMoveSentAt = now;
      if (document.pointerLockElement === element) {
        if (e.movementX || e.movementY) {
          this.sendInput({ kind: 'move_rel', dx: Math.round(e.movementX), dy: Math.round(e.movementY) });
        }
        return;
      }
      const pt = mapClientPointToNormalized(
        e.clientX,
        e.clientY,
        element.getBoundingClientRect(),
        this.videoWidth,
        this.videoHeight,
      );
      if (pt.inside) this.sendInput({ kind: 'move', x: pt.x, y: pt.y });
    };

    const onPointerDown = (e) => {
      element.focus({ preventScroll: true });
      if (!ensureControl()) return;
      e.preventDefault();
      if (document.pointerLockElement === element) {
        this.sendInput({ kind: 'down', button: e.button, x: null, y: null });
        return;
      }
      const pt = mapClientPointToNormalized(
        e.clientX,
        e.clientY,
        element.getBoundingClientRect(),
        this.videoWidth,
        this.videoHeight,
      );
      this.sendInput({ kind: 'down', button: e.button, x: pt.x, y: pt.y });
    };

    const onPointerUp = (e) => {
      if (this.lease?.holder !== 'human') return;
      e.preventDefault();
      if (document.pointerLockElement === element) {
        this.sendInput({ kind: 'up', button: e.button, x: null, y: null });
        return;
      }
      const pt = mapClientPointToNormalized(
        e.clientX,
        e.clientY,
        element.getBoundingClientRect(),
        this.videoWidth,
        this.videoHeight,
      );
      this.sendInput({ kind: 'up', button: e.button, x: pt.x, y: pt.y });
    };

    const onWheel = (e) => {
      if (this.lease?.holder !== 'human') return;
      e.preventDefault();
      this.sendInput({
        kind: 'wheel',
        dx: Math.round(e.deltaX),
        dy: Math.round(e.deltaY),
      });
    };

    const onKeyDown = (e) => {
      if (this.lease?.holder !== 'human') return;
      if (e.code === 'Escape' && document.pointerLockElement === element) return;
      e.preventDefault();
      e.stopPropagation();
      this.sendInput({ kind: 'key', code: e.code, down: true });
    };

    const onKeyUp = (e) => {
      if (this.lease?.holder !== 'human') return;
      e.preventDefault();
      e.stopPropagation();
      this.sendInput({ kind: 'key', code: e.code, down: false });
    };

    const onPaste = (e) => {
      if (this.lease?.holder !== 'human') return;
      const text = e.clipboardData?.getData('text/plain');
      if (text) {
        e.preventDefault();
        this.sendInput({ kind: 'text', text });
      }
    };

    const onContextMenu = (e) => {
      if (this.lease?.holder === 'human') e.preventDefault();
    };

    element.addEventListener('pointermove', onPointerMove);
    element.addEventListener('pointerdown', onPointerDown);
    element.addEventListener('pointerup', onPointerUp);
    element.addEventListener('wheel', onWheel, { passive: false });
    element.addEventListener('keydown', onKeyDown);
    element.addEventListener('keyup', onKeyUp);
    element.addEventListener('paste', onPaste);
    element.addEventListener('contextmenu', onContextMenu);

    this._inputCleanup = () => {
      element.removeEventListener('pointermove', onPointerMove);
      element.removeEventListener('pointerdown', onPointerDown);
      element.removeEventListener('pointerup', onPointerUp);
      element.removeEventListener('wheel', onWheel);
      element.removeEventListener('keydown', onKeyDown);
      element.removeEventListener('keyup', onKeyUp);
      element.removeEventListener('paste', onPaste);
      element.removeEventListener('contextmenu', onContextMenu);
    };
    return this._inputCleanup;
  }
}
