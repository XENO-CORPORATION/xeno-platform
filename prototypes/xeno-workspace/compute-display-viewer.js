"use strict";var XenoComputeDisplay=(()=>{var M=Object.defineProperty;var z=Object.getOwnPropertyDescriptor;var Y=Object.getOwnPropertyNames;var q=Object.prototype.hasOwnProperty;var B=(o,e)=>{for(var t in e)M(o,t,{get:e[t],enumerable:!0})},J=(o,e,t,n)=>{if(e&&typeof e=="object"||typeof e=="function")for(let s of Y(e))!q.call(o,s)&&s!==t&&M(o,s,{get:()=>e[s],enumerable:!(n=z(e,s))||n.enumerable});return o};var Z=o=>J(M({},"__esModule",{value:!0}),o);var et={};B(et,{CODEC_AV1:()=>$,CODEC_H264:()=>W,CODEC_HEVC:()=>K,ComputeDisplayClient:()=>C,FLAG_KEYFRAME:()=>U,FLAG_VIRTUAL_DISPLAY:()=>R,FLAG_ZERO_COPY:()=>N,XDF_HEADER_LEN:()=>H,codecNameFromId:()=>A,deriveWebCodecsConfig:()=>S,extractH264CodecString:()=>I,mapClientPointToNormalized:()=>b,mountComputeDisplayViewer:()=>P,unpackXdfFrame:()=>L});var H=24,W=1,K=2,$=3,U=1,N=2,R=4;function A(o){return o===1?"h264":o===2?"hevc":o===3?"av1":"unknown"}function L(o){let e=o instanceof Uint8Array?o:ArrayBuffer.isView(o)?new Uint8Array(o.buffer,o.byteOffset,o.byteLength):new Uint8Array(o);if(e.byteLength<24||e[0]!==88||e[1]!==68||e[2]!==70||e[3]!==49)return null;let t=new DataView(e.buffer,e.byteOffset,e.byteLength),n=t.getUint8(4),s=t.getUint8(5),i=t.getUint16(6,!1),a=t.getUint16(8,!1),l=t.getUint32(10,!1),p=Number(t.getBigUint64(14,!1)),d=t.getUint16(22,!1)*10,u=e.subarray(24);return{codecId:n,codec:A(n),keyframe:(s&1)!==0,zeroCopy:(s&2)!==0,virtualDisplay:(s&4)!==0,width:i,height:a,seq:l,captureTsUs:p,encodeUs:d,payload:u}}function I(o){let e=o.byteLength;for(let t=0;t+4<e;t++)if(o[t]===0&&o[t+1]===0){let n=-1;if(o[t+2]===1?n=t+3:o[t+2]===0&&o[t+3]===1&&(n=t+4),n>0&&n+3<e){if((o[n]&31)===7){let i=o[n+1].toString(16).padStart(2,"0"),a=o[n+2].toString(16).padStart(2,"0"),l=o[n+3].toString(16).padStart(2,"0");return`avc1.${i}${a}${l}`}t=n}}return null}function S(o){if(!o)return null;let e={codedWidth:o.width,codedHeight:o.height,hardwareAcceleration:"prefer-hardware",optimizeForLatency:!0};if(o.codecId===1){let t=I(o.payload)||"avc1.640033";return{...e,codec:t,avc:{format:"annexb"}}}return o.codecId===2?{...e,codec:"hvc1.1.6.L153.B0",hevc:{format:"annexb"}}:o.codecId===3?{...e,codec:"av01.0.08M.08"}:null}function b(o,e,t,n,s){if(!t||t.width<=0||t.height<=0)return{x:.5,y:.5,inside:!1};let i=n>0?n:t.width,a=s>0?s:t.height,l=t.width/t.height,p=i/a,d=t.width,u=t.height,r=0,h=0;l>p?(d=t.height*p,r=(t.width-d)/2):l<p&&(u=t.width/p,h=(t.height-u)/2);let f=o-t.left-r,m=e-t.top-h,v=f>=0&&f<=d&&m>=0&&m<=u,D=Math.min(1,Math.max(0,f/Math.max(1,d))),F=Math.min(1,Math.max(0,m/Math.max(1,u)));return{x:D,y:F,inside:v}}var V=4500,j=3,C=class{constructor(e){this.url=e.url||"",this.ticket=e.ticket||null,this.getTicket=typeof e.getTicket=="function"?e.getTicket:null,this._ticketConsumed=!1,this._connectGen=0,this.canvas=e.canvas,this.ctx=e.canvas?.getContext?.("2d",{alpha:!1,desynchronized:!0})||null,this.overlayCanvas=e.overlayCanvas||null,this.overlayCtx=e.overlayCanvas?.getContext?.("2d")||null,this.userId=e.userId||"human",this.autoClaimOnInteract=e.autoClaimOnInteract!==!1,this.autoReconnect=e.autoReconnect!==!1,this.initialConfig={codec:e.codec||null,fps:e.fps||60,bitrateKbps:e.bitrateKbps||1e4,monitor:e.monitor??null,constantFps:!!e.constantFps},this.onState=e.onState||(()=>{}),this.onStats=e.onStats||(()=>{}),this.onLease=e.onLease||(()=>{}),this.onOverlay=e.onOverlay||(()=>{}),this.onHello=e.onHello||(()=>{}),this.onError=e.onError||(()=>{}),this.ws=null,this.decoder=null,this.decoderKey="",this.awaitingKeyframe=!0,this.closed=!1,this.reconnectDelayMs=1e3,this.reconnectTimer=null,this.pingTimer=null,this.statsTimer=null,this.overlayTimer=null,this.status="disconnected",this.displayState="idle",this.hello=null,this.lease={holder:"agent",holder_user_id:null,lease_epoch:1},this.hostStats=null,this.lastOverlay=null,this.lastOverlayAt=0,this.videoWidth=1920,this.videoHeight=1080,this.lastCodec="h264",this.lastZeroCopy=!1,this.lastRttMs=null,this.rxFramesWindow=0,this.decodedFramesWindow=0,this.rxBytesWindow=0,this.encodeUsAccum=0,this.encodeSamples=0,this.droppedClientFrames=0,this.totalDecodedFrames=0,this.lastStatsTick=performance.now(),this._pendingFrame=null,this._rafScheduled=!1,this._inputCleanup=null,this._lastMoveSentAt=0}async connect(){let e=++this._connectGen;if(this.closed=!1,this._clearTimers(),this.ws){try{this.ws.close(1e3,"reconnect")}catch{}this.ws=null}if(this._setStatus("connecting"),this.getTicket&&(this._ticketConsumed||!this.ticket||!this.url))try{let s=await this.getTicket();if(this.closed||e!==this._connectGen)return;typeof s=="string"?this.ticket=s:s&&typeof s=="object"&&(s.url&&(this.url=s.url),s.ticket&&(this.ticket=s.ticket)),this._ticketConsumed=!1}catch(s){if(this.closed||e!==this._connectGen)return;let i=s?.message||"Could not obtain a display session ticket";this.onError(s instanceof Error?s:new Error(i)),this._setStatus("disconnected",i);let a=s?.status??s?.statusCode;this.autoReconnect&&a!==401&&a!==403&&a!==404&&a!==409&&(this.reconnectTimer=setTimeout(()=>{this.reconnectTimer=null,this.closed||this.connect()},this.reconnectDelayMs),this.reconnectDelayMs=Math.min(this.reconnectDelayMs*2,15e3));return}if(this.closed||e!==this._connectGen||!this.url)return;let t=["xeno-port.v1"];this.ticket&&(t.push(`xeno-ticket.${this.ticket}`),this._ticketConsumed=!0);let n=new WebSocket(this.url,t);n.binaryType="arraybuffer",this.ws=n,n.addEventListener("open",()=>{this.ws===n&&(this.reconnectDelayMs=1e3,this.awaitingKeyframe=!0,this._setStatus("connected"),this._startPingAndStats(),this.configure(this.initialConfig),this.requestKeyframe())}),n.addEventListener("message",s=>{this.ws===n&&(typeof s.data=="string"?this._handleJson(s.data):this._handleBinaryFrame(s.data))}),n.addEventListener("close",s=>{if(this.ws!==n)return;this.ws=null,this._clearTimers(),this._setStatus("disconnected",s.reason||`closed (${s.code})`);let i=s.code===1008||s.code===4403||s.code===4404||s.code===4409||s.code===4401&&!this.getTicket;!this.closed&&this.autoReconnect&&!i&&(this.reconnectTimer=setTimeout(()=>{this.reconnectTimer=null,this.closed||this.connect()},this.reconnectDelayMs),this.reconnectDelayMs=Math.min(this.reconnectDelayMs*2,15e3))}),n.addEventListener("error",()=>{this.onError(new Error("Display WebSocket connection error"))})}disconnect(){if(this._connectGen++,this.closed=!0,this._clearTimers(),this._inputCleanup&&(this._inputCleanup(),this._inputCleanup=null),this.ws){try{this.ws.close(1e3,"client_disconnect")}catch{}this.ws=null}this._destroyDecoder(),this._setStatus("disconnected","closed")}_clearTimers(){this.reconnectTimer&&(clearTimeout(this.reconnectTimer),this.reconnectTimer=null),this.pingTimer&&(clearInterval(this.pingTimer),this.pingTimer=null),this.statsTimer&&(clearInterval(this.statsTimer),this.statsTimer=null),this.overlayTimer&&(clearTimeout(this.overlayTimer),this.overlayTimer=null)}_setStatus(e,t=null){this.status=e,this.onState({status:this.status,displayState:this.displayState,zeroCopy:this.lastZeroCopy,captureMode:this.hello?.captureMode||null,reason:t})}_sendJson(e){return this.ws&&this.ws.readyState===WebSocket.OPEN?(this.ws.send(JSON.stringify(e)),!0):!1}configure({codec:e=null,fps:t=null,bitrateKbps:n=null,monitor:s=null,constantFps:i=null}={}){let a={type:"configure"};return e&&(a.codec=e),Number.isFinite(t)&&(a.fps=Math.round(t)),Number.isFinite(n)&&(a.bitrateKbps=Math.round(n)),Number.isInteger(s)&&(a.monitor=s),typeof i=="boolean"&&(a.constantFps=i),this._sendJson(a)}requestKeyframe(){return this.awaitingKeyframe=!0,this._sendJson({type:"request_keyframe"})}claimLease(e=this.userId){return this.userId=e||this.userId,this._sendJson({type:"claim_lease",userId:this.userId})}releaseLease(){return this._sendJson({type:"release_lease",leaseEpoch:this.lease?.lease_epoch??void 0})}toggleControl(){return this.lease?.holder==="human"?this.releaseLease():this.claimLease()}sendInput(e){return this.lease?.holder!=="human"?!1:this._sendJson({type:"input",userId:this.userId,event:e})}sendAgentOverlay(e){return this._sendJson({type:"agent_overlay",overlay:e})}_startPingAndStats(){this.lastStatsTick=performance.now(),this.pingTimer=setInterval(()=>{this._sendJson({type:"ping",clientTs:Date.now()})},1e3),this.statsTimer=setInterval(()=>{let e=performance.now(),t=Math.max(.1,(e-this.lastStatsTick)/1e3),n=+(this.rxFramesWindow/t).toFixed(1),s=+(this.decodedFramesWindow/t).toFixed(1),i=Math.round(this.rxBytesWindow*8/t/1e3),a=this.encodeSamples>0?+(this.encodeUsAccum/this.encodeSamples/1e3).toFixed(2):this.hostStats?.encodeMs??0;this.onStats({width:this.videoWidth,height:this.videoHeight,codec:this.lastCodec,zeroCopy:this.lastZeroCopy,rxFps:n,decodedFps:s,hostFps:this.hostStats?.encodedFps??n,targetFps:this.hostStats?.targetFps??this.initialConfig.fps,hostEncodeMs:a,rttMs:this.lastRttMs,rxKbps:i,bitrateKbps:this.hostStats?.bitrateKbps??i,droppedClientFrames:this.droppedClientFrames,droppedHostFrames:this.hostStats?.droppedFrames??0,totalDecodedFrames:this.totalDecodedFrames,decodeQueueSize:this.decoder?.decodeQueueSize??0}),this.rxFramesWindow=0,this.decodedFramesWindow=0,this.rxBytesWindow=0,this.encodeUsAccum=0,this.encodeSamples=0,this.lastStatsTick=e},1e3)}_handleJson(e){let t;try{t=JSON.parse(e)}catch{return}if(t.type==="hello"){this.hello=t,this.displayState=t.displayState||"streaming",this.lastZeroCopy=!!t.zeroCopy,Number.isFinite(t.width)&&t.width>0&&(this.videoWidth=t.width),Number.isFinite(t.height)&&t.height>0&&(this.videoHeight=t.height),this.canvas&&(this.canvas.width!==this.videoWidth||this.canvas.height!==this.videoHeight)&&(this.canvas.width=this.videoWidth,this.canvas.height=this.videoHeight),this.overlayCanvas&&(this.overlayCanvas.width!==this.videoWidth||this.overlayCanvas.height!==this.videoHeight)&&(this.overlayCanvas.width=this.videoWidth,this.overlayCanvas.height=this.videoHeight),t.controlLease&&(this.lease=t.controlLease,this.onLease(this.lease)),this.onHello(t),this._setStatus("streaming");return}if(t.type==="pong"&&typeof t.clientTs=="number"){this.lastRttMs=Math.max(0,Date.now()-t.clientTs);return}if(t.type==="stats"&&t.stats){this.hostStats=t.stats;return}if(t.type==="lease_updated"&&t.controlLease){this.lease=t.controlLease,this.lease.holder==="human"&&this.lastOverlay&&(this.lastOverlay=null,this._paintOverlay()),this.onLease(this.lease);return}if(t.type==="agent_overlay"&&t.overlay){this.lastOverlay=t.overlay,this.lastOverlayAt=Date.now(),this.onOverlay(t.overlay),this._paintOverlay(),this.overlayTimer&&clearTimeout(this.overlayTimer),this.overlayTimer=setTimeout(()=>{Date.now()-this.lastOverlayAt>=V-50&&(this.lastOverlay=null,this._paintOverlay())},V);return}t.type==="display_state"&&t.state&&(this.displayState=t.state,this._setStatus(this.status))}_ensureDecoder(e){if(typeof VideoDecoder>"u")return this.onError(new Error("WebCodecs VideoDecoder is not available in this browser")),!1;let t=S(e);if(!t)return!1;let n=`${t.codec}:${t.codedWidth}x${t.codedHeight}`;return this.decoder&&this.decoder.state==="configured"&&this.decoderKey===n||(this._destroyDecoder(),this.decoder=new VideoDecoder({output:s=>this._onDecodedFrame(s),error:s=>{this.onError(s),this.awaitingKeyframe=!0,this.requestKeyframe()}}),this.decoder.configure(t),this.decoderKey=n),!0}_destroyDecoder(){if(this._pendingFrame){try{this._pendingFrame.close()}catch{}this._pendingFrame=null}if(this.decoder){try{this.decoder.state!=="closed"&&this.decoder.close()}catch{}this.decoder=null,this.decoderKey=""}}_handleBinaryFrame(e){let t=L(e);if(!(!t||t.payload.byteLength===0)){if(this.rxFramesWindow++,this.rxBytesWindow+=t.payload.byteLength,this.encodeUsAccum+=t.encodeUs,this.encodeSamples++,this.videoWidth=t.width,this.videoHeight=t.height,this.lastCodec=t.codec,this.lastZeroCopy=t.zeroCopy,this.awaitingKeyframe&&!t.keyframe){this.droppedClientFrames++;return}if(t.keyframe){if(!this._ensureDecoder(t))return;this.awaitingKeyframe=!1}else if(!this.decoder||this.decoder.state!=="configured"){this.awaitingKeyframe=!0,this.requestKeyframe();return}else if(this.decoder.decodeQueueSize>j){this.droppedClientFrames++,this.awaitingKeyframe=!0,this.requestKeyframe();return}try{let n=new EncodedVideoChunk({type:t.keyframe?"key":"delta",timestamp:t.captureTsUs,data:t.payload});this.decoder.decode(n),this.status!=="streaming"&&(this.displayState="streaming",this._setStatus("streaming"))}catch(n){this.onError(n),this.awaitingKeyframe=!0,this.requestKeyframe()}}}_onDecodedFrame(e){if(this.decodedFramesWindow++,this.totalDecodedFrames++,this._pendingFrame){try{this._pendingFrame.close()}catch{}this.droppedClientFrames++}this._pendingFrame=e,this._rafScheduled||(this._rafScheduled=!0,requestAnimationFrame(()=>this._renderPendingFrame()))}_renderPendingFrame(){this._rafScheduled=!1;let e=this._pendingFrame;if(this._pendingFrame=null,!!e)try{if(this.canvas&&this.ctx){let t=e.displayWidth||e.codedWidth||this.videoWidth,n=e.displayHeight||e.codedHeight||this.videoHeight;(this.canvas.width!==t||this.canvas.height!==n)&&(this.canvas.width=t,this.canvas.height=n,this.overlayCanvas&&(this.overlayCanvas.width=t,this.overlayCanvas.height=n)),this.ctx.drawImage(e,0,0,t,n),this.lastOverlay&&this._paintOverlay()}}finally{e.close()}}_paintOverlay(){if(!this.overlayCanvas||!this.overlayCtx)return;let e=this.videoWidth||1920,t=this.videoHeight||1080;(this.overlayCanvas.width!==e||this.overlayCanvas.height!==t)&&(this.overlayCanvas.width=e,this.overlayCanvas.height=t);let n=this.overlayCanvas.width,s=this.overlayCanvas.height,i=this.overlayCtx;i.clearRect(0,0,n,s);let a=this.lastOverlay;if(a){if(a.boundingBox){let l=a.boundingBox.x*n,p=a.boundingBox.y*s,d=a.boundingBox.w*n,u=a.boundingBox.h*s;i.save(),i.strokeStyle="#10b981",i.lineWidth=Math.max(2,Math.round(n/720)),i.fillStyle="rgba(16, 185, 129, 0.10)",i.fillRect(l,p,d,u),i.strokeRect(l,p,d,u),i.restore()}if(a.cursor&&a.cursor.visible!==!1){let l=a.cursor.x*n,p=a.cursor.y*s,d=Math.max(1,n/1280);if(i.save(),i.translate(l,p),i.fillStyle="#10b981",i.strokeStyle="#052e16",i.lineWidth=2*d,i.beginPath(),i.moveTo(0,0),i.lineTo(0,18*d),i.lineTo(5*d,14*d),i.lineTo(10*d,22*d),i.lineTo(13*d,20*d),i.lineTo(8*d,12*d),i.lineTo(14*d,12*d),i.closePath(),i.fill(),i.stroke(),a.action?.label){let u=a.action.kind?`${a.action.label} \xB7 ${a.action.kind}`:a.action.label;i.font=`600 ${Math.round(12*d)}px ui-sans-serif, system-ui, sans-serif`;let r=8*d,h=i.measureText(u).width+r*2,f=22*d,m=16*d,v=14*d;i.fillStyle="rgba(10, 14, 18, 0.92)",i.strokeStyle="#10b981",i.lineWidth=1.5*d,i.fillRect(m,v,h,f),i.strokeRect(m,v,h,f),i.fillStyle="#ecfdf5",i.textBaseline="middle",i.fillText(u,m+r,v+f/2)}i.restore()}}}attachInputListeners(e){if(this._inputCleanup&&this._inputCleanup(),!e)return()=>{};e.hasAttribute("tabindex")||e.setAttribute("tabindex","0");let t=()=>this.lease?.holder==="human"?!0:(this.autoClaimOnInteract&&this.claimLease(),!1),n=r=>{if(this.lease?.holder!=="human")return;let h=performance.now();if(h-this._lastMoveSentAt<8)return;if(this._lastMoveSentAt=h,document.pointerLockElement===e){(r.movementX||r.movementY)&&this.sendInput({kind:"move_rel",dx:Math.round(r.movementX),dy:Math.round(r.movementY)});return}let f=b(r.clientX,r.clientY,e.getBoundingClientRect(),this.videoWidth,this.videoHeight);f.inside&&this.sendInput({kind:"move",x:f.x,y:f.y})},s=r=>{if(e.focus({preventScroll:!0}),!t())return;if(r.preventDefault(),document.pointerLockElement===e){this.sendInput({kind:"down",button:r.button,x:null,y:null});return}let h=b(r.clientX,r.clientY,e.getBoundingClientRect(),this.videoWidth,this.videoHeight);this.sendInput({kind:"down",button:r.button,x:h.x,y:h.y})},i=r=>{if(this.lease?.holder!=="human")return;if(r.preventDefault(),document.pointerLockElement===e){this.sendInput({kind:"up",button:r.button,x:null,y:null});return}let h=b(r.clientX,r.clientY,e.getBoundingClientRect(),this.videoWidth,this.videoHeight);this.sendInput({kind:"up",button:r.button,x:h.x,y:h.y})},a=r=>{this.lease?.holder==="human"&&(r.preventDefault(),this.sendInput({kind:"wheel",dx:Math.round(r.deltaX),dy:Math.round(r.deltaY)}))},l=r=>{this.lease?.holder==="human"&&(r.code==="Escape"&&document.pointerLockElement===e||(r.preventDefault(),r.stopPropagation(),this.sendInput({kind:"key",code:r.code,down:!0})))},p=r=>{this.lease?.holder==="human"&&(r.preventDefault(),r.stopPropagation(),this.sendInput({kind:"key",code:r.code,down:!1}))},d=r=>{if(this.lease?.holder!=="human")return;let h=r.clipboardData?.getData("text/plain");h&&(r.preventDefault(),this.sendInput({kind:"text",text:h}))},u=r=>{this.lease?.holder==="human"&&r.preventDefault()};return e.addEventListener("pointermove",n),e.addEventListener("pointerdown",s),e.addEventListener("pointerup",i),e.addEventListener("wheel",a,{passive:!1}),e.addEventListener("keydown",l),e.addEventListener("keyup",p),e.addEventListener("paste",d),e.addEventListener("contextmenu",u),this._inputCleanup=()=>{e.removeEventListener("pointermove",n),e.removeEventListener("pointerdown",s),e.removeEventListener("pointerup",i),e.removeEventListener("wheel",a),e.removeEventListener("keydown",l),e.removeEventListener("keyup",p),e.removeEventListener("paste",d),e.removeEventListener("contextmenu",u)},this._inputCleanup}};var X="xeno-compute-display-viewer-styles",Q=`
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
`;function tt(){if(typeof document>"u"||document.getElementById(X))return;let o=document.createElement("style");o.id=X,o.textContent=Q,document.head.appendChild(o)}function P(o,e){tt(),o.innerHTML=`
    <div class="xcd-root">
      <div class="xcd-bar">
        <div class="xcd-group">
          <span class="xcd-pill" data-role="status"><span class="xcd-dot"></span><span>Connecting</span></span>
          <span class="xcd-lease-pill agent" data-role="lease-strip">Agent controlling</span>
          <span class="xcd-pill" data-role="res">\u2014</span>
          <span class="xcd-pill" data-role="fps">0 fps</span>
          <span class="xcd-pill" data-role="enc">\u2014 ms enc</span>
          <span class="xcd-pill" data-role="rtt">\u2014 ms rtt</span>
          <span class="xcd-pill" data-role="kbps">\u2014 Mbps</span>
        </div>
        <div class="xcd-group">
          <select class="xcd-sel" data-role="monitor" title="Monitor" aria-label="Monitor"></select>
          <select class="xcd-sel" data-role="quality" title="Stream Quality" aria-label="Stream Quality">
            <option value="12000:60" ${(e.bitrateKbps??1e4)>=1e4?"selected":""}>12 Mbps \xB7 60 fps</option>
            <option value="8000:60" ${(e.bitrateKbps??1e4)>=6e3&&(e.bitrateKbps??1e4)<1e4?"selected":""}>8 Mbps \xB7 60 fps</option>
            <option value="4000:30" ${(e.bitrateKbps??1e4)<6e3?"selected":""}>4 Mbps \xB7 30 fps</option>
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
          <div class="xcd-banner-title" data-role="banner-title">Connecting to XENO Compute Display\u2026</div>
          <div class="xcd-banner-sub" data-role="banner-sub">Opening authenticated zero-copy 60 fps WebCodecs stream.</div>
          <button type="button" class="xcd-btn" data-role="reconnect-btn">Reconnect</button>
        </div>
      </div>
    </div>
  `;let t=c=>o.querySelector(`[data-role="${c}"]`),n=o.querySelector(".xcd-root"),s=t("stage"),i=t("canvas"),a=t("overlay"),l=t("status"),p=t("res"),d=t("fps"),u=t("enc"),r=t("rtt"),h=t("kbps"),f=t("monitor"),m=t("quality"),v=t("ptr-lock"),D=t("idr"),F=t("fs"),T=t("lease-btn"),O=t("lease-strip"),_=t("banner"),w=t("banner-title"),k=t("banner-sub"),G=t("reconnect-btn"),y=new C({...e,canvas:i,overlayCanvas:a,onHello(c){f.innerHTML="";let g=Array.isArray(c.monitors)&&c.monitors.length?c.monitors:[{index:0,name:"Display 1",width:c.width||1920,height:c.height||1080,primary:!0}];for(let x of g){let E=document.createElement("option");E.value=String(x.index),E.textContent=`${x.name||`Display ${x.index+1}`} (${x.width}\xD7${x.height})`,x.primary&&(E.selected=!0),f.appendChild(E)}e.onHello?.(c)},onState(c){l.className="xcd-pill",c.displayState==="desktop_locked"?(l.classList.add("warn"),l.innerHTML='<span class="xcd-dot"></span><span>Desktop Locked</span>',_.classList.remove("hidden"),w.textContent="Remote Desktop Is Locked",k.textContent="Windows switched to the Secure Desktop (Winlogon/UAC). Unlock the interactive session to resume 60 fps capture."):c.displayState==="session0_blocked"?(l.classList.add("err"),l.innerHTML='<span class="xcd-dot"></span><span>Session 0 Blocked</span>',_.classList.remove("hidden"),w.textContent="Interactive Desktop Session Required",k.textContent="xeno-compute-display must run inside an interactive WinSta0 desktop session (with VirtualDisplayDriver on headless cloud VMs)."):c.status==="streaming"?(l.classList.add("live"),l.innerHTML=`<span class="xcd-dot"></span><span>${c.zeroCopy?"LIVE \xB7 ZERO-COPY NVENC":"LIVE \xB7 SW H.264"}</span>`,_.classList.add("hidden")):c.status==="connecting"||c.status==="connected"?(l.classList.add("warn"),l.innerHTML='<span class="xcd-dot"></span><span>Connecting</span>',_.classList.remove("hidden"),w.textContent="Connecting to Remote Desktop\u2026",k.textContent="Waiting for initial IDR keyframe from display-host."):(l.classList.add("err"),l.innerHTML='<span class="xcd-dot"></span><span>Disconnected</span>',_.classList.remove("hidden"),w.textContent="Display Stream Disconnected",k.textContent=c.reason||"Click Reconnect to resume streaming."),e.onState?.(c)},onStats(c){p.textContent=`${c.width}\xD7${c.height} ${String(c.codec||"h264").toUpperCase()}`,d.textContent=`${c.decodedFps} fps`,u.textContent=`${c.hostEncodeMs} ms enc`,r.textContent=c.rttMs!=null?`${c.rttMs} ms rtt`:"\u2014 ms rtt",h.textContent=`${(c.rxKbps/1e3).toFixed(2)} Mbps`,e.onStats?.(c)},onLease(c){let g=c?.holder==="human";s.classList.toggle("human-control",g),T.textContent=g?"Return to Agent":"Take Control",T.className=`xcd-btn ${g?"holding":"takeover"}`,O.className=`xcd-lease-pill ${g?"human":"agent"}`,O.textContent=g?`Human Control (ep.${c.lease_epoch}) \xB7 Agent paused`:`Agent Control (ep.${c.lease_epoch})`,e.onLease?.(c)},onOverlay:e.onOverlay,onError:e.onError});return y.attachInputListeners(s),y.connect(),f.addEventListener("change",()=>{y.configure({monitor:Number(f.value)})}),m.addEventListener("change",()=>{let[c,g]=m.value.split(":").map(Number);y.configure({bitrateKbps:c,fps:g})}),v.addEventListener("click",()=>{y.lease?.holder!=="human"&&y.claimLease(),s.requestPointerLock?.()}),D.addEventListener("click",()=>y.requestKeyframe()),F.addEventListener("click",()=>{document.fullscreenElement?document.exitFullscreen?.():n.requestFullscreen?.()}),T.addEventListener("click",()=>y.toggleControl()),G.addEventListener("click",()=>void y.connect()),{client:y,destroy(){y.disconnect(),o.innerHTML=""}}}return Z(et);})();
