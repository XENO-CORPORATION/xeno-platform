/**
 * Shared server-rendered portrait architectural auth shell for standalone backend HTML responses
 * (`authRoutes.js` host callback `continuePage`, `xeno://` desktop handoff, and email `activationPage`).
 *
 * Mirrors `SwissDeviceShell.tsx` + `swiss-auth-forms.css` + `@xenosystem/elements-react` tokens across
 * all 3 XENO design layouts (`grid`, `platform`, `swiss`) × all 3 color modes (`dark`, `dim`, `light`),
 * reading `xeno.gate-layout` and `xeno.gate-theme` from `localStorage` before first paint so transitions
 * between `/login`, `/api/oauth2/authorize`, `/api/auth/host/callback`, and `/device` never flash.
 */

export const XENO_MARK_SVG =
  '<svg width="19" height="19" viewBox="0 0 1082 1082" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
  '<path d="M489.1 219.763L323.457 39.7072L101.649 30.4597C51.6926 28.3769 39.5494 67.5718 39.7224 87.4296L30.4124 310.735L347.816 655.757L475.833 537.987L241.73 283.514C207.644 246.462 222.019 240.156 233.467 241.634L455.275 250.881L489.1 219.763Z" fill="currentColor"/>' +
  '<path d="M861.765 489.52L1041.69 323.704L1050.94 101.684C1053.03 51.6793 1013.87 39.5273 994.024 39.7019L770.9 30.3995L426.135 348.133L543.8 476.263L798.083 241.917C835.108 207.796 841.408 222.184 839.931 233.644L830.674 455.664L861.765 489.52Z" fill="currentColor"/>' +
  '<path d="M592.871 862.143L758.514 1042.2L980.322 1051.45C1030.28 1053.53 1042.42 1014.33 1042.25 994.477L1051.56 771.171L734.155 426.15L606.138 543.919L840.241 798.392C874.327 835.444 859.952 841.751 848.504 840.272L626.696 831.025L592.871 862.143Z" fill="currentColor"/>' +
  '<path d="M220.763 592.907L40.7063 758.55L31.4588 980.358C29.3761 1030.31 68.5709 1042.46 88.4287 1042.28L311.735 1051.59L656.756 734.191L538.986 606.174L284.514 840.277C247.462 874.363 241.155 859.988 242.633 848.54L251.881 626.733L220.763 592.907Z" fill="currentColor"/>' +
  '</svg>';

const AUTH_SHELL_CSS = `
*{box-sizing:border-box}
:root{
  --xeno-font-sans:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;
  --xeno-font-mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
  color-scheme:dark;
}
:root[data-theme='light']{color-scheme:light}

/* 1. Swiss Architectural Grid (default) */
:root,
:root[data-layout='swiss']{
  --xeno-canvas:#000000;--xeno-surface:#0a0a0a;--xeno-viewport:#0a0a0a;--xeno-field:#0e0e0e;--xeno-control:#171717;
  --xeno-border:#1f1f1f;--xeno-border-strong:#303030;--xeno-swiss-crosshair:#525252;
  --xeno-text:#ededed;--xeno-muted-text:#a1a1a1;--xeno-dim-text:#6b6b6b;
  --xeno-accent:#ededed;--xeno-accent-hover:#ffffff;--xeno-on-accent:#000000;--xeno-danger:#ef4444;
  --xeno-chrome-seg-track:#0e0e0e;--xeno-chrome-seg-thumb:#1c1c1c;
  --di-stage-bg:var(--xeno-surface);--di-frame-bg:var(--xeno-canvas);--di-band-bg:var(--xeno-surface);
  --di-frame-radius:0px;--di-frame-border:var(--xeno-border-strong);--di-frame-shadow:none;
  --di-control-radius:3px;--di-seg-radius:3px;
}
:root[data-layout='swiss'][data-theme='dim']{
  --xeno-canvas:#14161a;--xeno-surface:#1b1e23;--xeno-viewport:#1b1e23;--xeno-field:#20242a;--xeno-control:#272b33;
  --xeno-border:#2e333c;--xeno-border-strong:#434955;--xeno-swiss-crosshair:#636b78;
  --xeno-text:#f1f3f5;--xeno-muted-text:#a7adb7;--xeno-dim-text:#7c838f;
  --xeno-accent:#f1f3f5;--xeno-accent-hover:#ffffff;--xeno-on-accent:#14161a;
  --xeno-chrome-seg-track:#20242a;--xeno-chrome-seg-thumb:#2d323b;
}
:root[data-layout='swiss'][data-theme='light']{
  --xeno-canvas:#ffffff;--xeno-surface:#f3f1ed;--xeno-viewport:#f3f1ed;--xeno-field:#ffffff;--xeno-control:#e9e6e1;
  --xeno-border:#d8d4cd;--xeno-border-strong:#b8b2a8;--xeno-swiss-crosshair:#a39e95;
  --xeno-text:#181716;--xeno-muted-text:#57534e;--xeno-dim-text:#78716c;
  --xeno-accent:#181716;--xeno-accent-hover:#2d2b29;--xeno-on-accent:#ffffff;--xeno-danger:#dc2626;
  --xeno-chrome-seg-track:#e9e6e1;--xeno-chrome-seg-thumb:#ffffff;
}

/* 2. Platform Floating Plate */
:root[data-layout='platform']{
  --xeno-font-mono:var(--xeno-font-sans);
  --xeno-canvas:#0a0a0a;--xeno-surface:#111111;--xeno-viewport:#111111;--xeno-rail-bg:#171717;--xeno-field:#0a0a0a;--xeno-control:#1f1f1f;
  --xeno-border:#242424;--xeno-border-strong:rgba(255,255,255,.14);--xeno-plate-border:#1d1d1d;
  --xeno-text:#fafafa;--xeno-muted-text:#a3a3a3;--xeno-dim-text:#8b8b92;
  --xeno-accent:#fafafa;--xeno-accent-hover:#e5e5e5;--xeno-on-accent:#0a0a0a;--xeno-danger:#ef4444;
  --xeno-chrome-seg-track:#111111;--xeno-chrome-seg-thumb:#1f1f1f;
  --di-stage-bg:var(--xeno-canvas);--di-frame-bg:var(--xeno-surface);--di-band-bg:var(--xeno-rail-bg);
  --di-frame-radius:14px;--di-frame-border:var(--xeno-plate-border);--di-frame-shadow:none;
  --di-control-radius:8px;--di-seg-radius:7px;
}
:root[data-layout='platform'][data-theme='dim']{
  --xeno-canvas:#181a1e;--xeno-surface:#202328;--xeno-viewport:#202328;--xeno-rail-bg:#24272c;--xeno-field:#181a1e;--xeno-control:#2b2f36;
  --xeno-border:#3c4047;--xeno-border-strong:rgba(255,255,255,.15);--xeno-plate-border:#2e3239;
  --xeno-text:#f4f5f7;--xeno-muted-text:#aeb2b8;--xeno-dim-text:#9499a1;
  --xeno-accent:#f4f5f7;--xeno-accent-hover:#e5e7eb;--xeno-on-accent:#181a1e;
  --xeno-chrome-seg-track:#202328;--xeno-chrome-seg-thumb:#2b2f36;
}
:root[data-layout='platform'][data-theme='light']{
  --xeno-canvas:#e9e6e1;--xeno-surface:#ffffff;--xeno-viewport:#ffffff;--xeno-rail-bg:#f3f1ed;--xeno-field:#ffffff;--xeno-control:#f2f0ec;
  --xeno-border:#dcd8d1;--xeno-border-strong:#c5c0b7;--xeno-plate-border:#dcd8d1;
  --xeno-text:#181716;--xeno-muted-text:#5c5853;--xeno-dim-text:#746f68;
  --xeno-accent:#181716;--xeno-accent-hover:#2f2d2a;--xeno-on-accent:#ffffff;--xeno-danger:#dc2626;
  --xeno-chrome-seg-track:#f3f1ed;--xeno-chrome-seg-thumb:#ffffff;
  --di-frame-shadow:0 2px 10px rgba(24,23,22,.06),0 1px 2px rgba(24,23,22,.04);
}

/* 3. Industrial Flush Grid */
:root[data-layout='grid']{
  --xeno-canvas:#141312;--xeno-surface:#1c1b19;--xeno-viewport:#232220;--xeno-field:#2e2d2a;--xeno-control:#2e2d2a;
  --xeno-border:#33312e;--xeno-border-strong:#47443f;
  --xeno-text:#edebe7;--xeno-muted-text:#aaa59d;--xeno-dim-text:#7f7a72;
  --xeno-accent:#edebe7;--xeno-accent-hover:#ffffff;--xeno-on-accent:#1c1b19;--xeno-danger:#ef4444;
  --xeno-chrome-seg-track:#1c1b19;--xeno-chrome-seg-thumb:#2e2d2a;
  --di-stage-bg:var(--xeno-canvas);--di-frame-bg:var(--xeno-viewport);--di-band-bg:var(--xeno-surface);
  --di-frame-radius:0px;--di-frame-border:var(--xeno-border);--di-frame-shadow:none;
  --di-control-radius:6px;--di-seg-radius:5px;
}
:root[data-layout='grid'][data-theme='dim']{
  --xeno-canvas:#22211f;--xeno-surface:#2a2926;--xeno-viewport:#31302c;--xeno-field:#262522;--xeno-control:#3d3b37;
  --xeno-border:#47443f;--xeno-border-strong:#5c5852;
  --xeno-text:#f3f1ed;--xeno-muted-text:#bab5ac;--xeno-dim-text:#9a948a;
  --xeno-accent:#f3f1ed;--xeno-accent-hover:#ffffff;--xeno-on-accent:#1c1b19;
  --xeno-chrome-seg-track:#2a2926;--xeno-chrome-seg-thumb:#3d3b37;
}
:root[data-layout='grid'][data-theme='light']{
  --xeno-canvas:#faf9f7;--xeno-surface:#f0efec;--xeno-viewport:#ffffff;--xeno-field:#ffffff;--xeno-control:#f0efec;
  --xeno-border:rgba(0,0,0,.12);--xeno-border-strong:rgba(0,0,0,.22);
  --xeno-text:#1a1815;--xeno-muted-text:#5f5b55;--xeno-dim-text:#6f6b64;
  --xeno-accent:#1a1815;--xeno-accent-hover:#33302b;--xeno-on-accent:#faf9f7;--xeno-danger:#dc2626;
  --xeno-chrome-seg-track:#f0efec;--xeno-chrome-seg-thumb:#ffffff;
}

html,body{margin:0;padding:0;min-height:100%}
body{
  font:14px/1.55 var(--xeno-font-sans);
  background:var(--di-stage-bg);
  color:var(--xeno-text);
  min-height:100dvh;
  display:grid;
  grid-template-rows:auto 1fr auto;
  overflow-x:clip;
  -webkit-font-smoothing:antialiased;
}
.xc-edge-top{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:20px 28px 0}
.xc-edge-left{display:inline-flex;align-items:center;gap:14px;min-width:0}
.xc-brand{display:inline-flex;align-items:center;gap:8px;color:var(--xeno-text);text-decoration:none;flex-shrink:0}
.xc-brand-w{font-family:var(--xeno-font-mono);font-size:12px;font-weight:700;letter-spacing:.22em;text-transform:uppercase}
.xc-sep{width:1px;height:15px;background:var(--xeno-border-strong);flex-shrink:0}
.xc-back{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--xeno-muted-text);text-decoration:none;white-space:nowrap;transition:color 120ms ease}
.xc-back:hover{color:var(--xeno-text)}
.xc-controls{display:inline-flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:flex-end}
.xc-seg{display:inline-flex;align-items:center;border:1px solid var(--xeno-border);border-radius:var(--di-seg-radius);overflow:hidden;background:var(--xeno-chrome-seg-track)}
.xc-seg button{appearance:none;border:0;margin:0;padding:0 10px;height:28px;font-family:var(--xeno-font-mono);font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;cursor:pointer;background:transparent;color:var(--xeno-muted-text);transition:color 120ms ease,background 120ms ease}
.xc-seg button:hover{color:var(--xeno-text)}
.xc-seg button[data-active='true']{background:var(--xeno-chrome-seg-thumb);color:var(--xeno-text);font-weight:600;box-shadow:inset 0 0 0 1px var(--xeno-border-strong)}

.xc-stage{display:flex;align-items:center;justify-content:center;padding:24px 20px}
.xc-frame{
  position:relative;width:100%;max-width:420px;display:flex;flex-direction:column;
  background:var(--di-frame-bg);border:1px solid var(--di-frame-border);
  border-radius:var(--di-frame-radius);box-shadow:var(--di-frame-shadow);
}
:root[data-layout='platform'] .xc-frame{overflow:hidden}
.xc-cross{display:none;position:absolute;width:11px;height:11px;pointer-events:none;z-index:2}
:root[data-layout='swiss'] .xc-cross{display:block}
.xc-cross::before,.xc-cross::after{content:'';position:absolute;background:var(--xeno-swiss-crosshair,var(--xeno-border-strong))}
.xc-cross::before{left:5px;top:0;width:1px;height:11px}
.xc-cross::after{top:5px;left:0;width:11px;height:1px}
.xc-cross--tl{top:-6px;left:-6px}.xc-cross--tr{top:-6px;right:-6px}.xc-cross--bl{bottom:-6px;left:-6px}.xc-cross--br{bottom:-6px;right:-6px}

.xc-head{display:flex;flex-direction:column;border-bottom:1px solid var(--xeno-border)}
.xc-head-row{display:flex;align-items:center;gap:12px;padding:18px 26px 16px}
.xc-mark{width:34px;height:34px;border-radius:var(--di-control-radius);border:1px solid var(--di-frame-border);background:var(--di-band-bg);color:var(--xeno-text);display:inline-flex;align-items:center;justify-content:center;flex:none}
.xc-mark svg{width:16px;height:16px}
.xc-cname{font-size:14px;font-weight:600;letter-spacing:-.01em;color:var(--xeno-text)}
.xc-csub{font-size:12px;color:var(--xeno-muted-text)}
.xc-stepper{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 26px;border-top:1px solid var(--xeno-border)}
.xc-step{display:inline-flex;align-items:center;gap:7px;font-family:var(--xeno-font-mono);font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--xeno-muted-text);white-space:nowrap}
.xc-step[data-state='active']{color:var(--xeno-text);font-weight:600}
.xc-step[data-state='done']{color:var(--xeno-text);font-weight:500}
.xc-step__sq{width:7px;height:7px;border-radius:1px;background:transparent;border:1px solid var(--xeno-muted-text);flex-shrink:0}
.xc-step[data-state='active'] .xc-step__sq{background:var(--xeno-text);border-color:var(--xeno-text)}
.xc-step[data-state='done'] .xc-step__sq{background:transparent;border:1.5px solid var(--xeno-text)}
.xc-step__sep{flex:1;height:1px;background:var(--xeno-border);min-width:10px}

.xc-body{flex:1;padding:30px 26px;display:flex;flex-direction:column;justify-content:center;gap:16px}
.xc-eyebrow{font-family:var(--xeno-font-mono);font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--xeno-muted-text)}
.xc-title{margin:0;font-size:22px;font-weight:600;letter-spacing:-.025em;line-height:1.2;color:var(--xeno-text)}
:root[data-layout='swiss'] .xc-title{font-size:27px;font-weight:700;letter-spacing:-.035em;line-height:1.12}
.xc-sub{margin:0;font-size:13.5px;line-height:1.5;color:var(--xeno-muted-text)}
.xc-hint{margin:2px 0 0;font-size:12px;color:var(--xeno-dim-text);text-align:center}
.xc-status-row{display:flex;align-items:center;gap:12px}
.spin{width:19px;height:19px;border-radius:9999px;border:2px solid var(--xeno-border-strong);border-top-color:var(--xeno-text);animation:xcspin .75s linear infinite;flex:none}
@keyframes xcspin{to{transform:rotate(360deg)}}
.xc-btn{
  display:inline-flex;align-items:center;justify-content:center;width:100%;min-height:42px;padding:0 16px;
  border-radius:var(--di-control-radius);border:1px solid var(--xeno-accent);background:var(--xeno-accent);color:var(--xeno-on-accent);
  font:600 13.5px/1 var(--xeno-font-sans);text-decoration:none;cursor:pointer;transition:background 120ms ease,border-color 120ms ease;
}
.xc-btn:hover{background:var(--xeno-accent-hover);border-color:var(--xeno-accent-hover)}
.xc-btn--ghost{background:transparent;color:var(--xeno-text);border-color:var(--xeno-border-strong)}
.xc-btn--ghost:hover{background:var(--di-band-bg);border-color:var(--xeno-text)}
.xc-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:15px 26px;border-top:1px solid var(--xeno-border);background:var(--di-band-bg);font-size:12.5px;color:var(--xeno-muted-text)}
.xc-foot-mono{font-family:var(--xeno-font-mono);font-size:10.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--xeno-dim-text)}
.xc-edge-bottom{display:flex;align-items:center;padding:0 28px 20px}
.xc-links{display:inline-flex;align-items:center;gap:18px;font-size:12.5px}
.xc-links a{color:var(--xeno-muted-text);text-decoration:none}
.xc-links a:hover{color:var(--xeno-text)}
button:focus-visible,a:focus-visible{outline:2px solid var(--xeno-text);outline-offset:2px}
@media(max-width:640px){
  .xc-edge-top{flex-direction:column;align-items:flex-start;padding:14px 16px 0;gap:10px}
  .xc-edge-bottom{padding:0 16px 14px}
  .xc-stage{padding:16px 14px}
  .xc-head-row,.xc-body,.xc-foot{padding-left:16px;padding-right:16px}
  .xc-stepper{padding:10px 14px;gap:5px}
  .xc-step{font-size:9.5px;letter-spacing:.04em;gap:5px}
  .xc-step__sep{min-width:6px}
}
@media(prefers-reduced-motion:reduce){.spin{animation:none}*{transition:none!important}}
`;

const BOOT_THEME_SCRIPT = `<script>(function(){var r=document.documentElement;try{var s=new URLSearchParams(location.search);var l=s.get('style')||s.get('design')||localStorage.getItem('xeno.gate-layout');var t=s.get('theme')||localStorage.getItem('xeno.gate-theme');r.setAttribute('data-layout',(l==='grid'||l==='platform'||l==='swiss')?l:'swiss');r.setAttribute('data-theme',(t==='dark'||t==='dim'||t==='light')?t:'dark');}catch(e){r.setAttribute('data-layout','swiss');r.setAttribute('data-theme','dark');}})();</script>`;

const INTERACTIVE_THEME_SCRIPT = `<script>(function(){var r=document.documentElement;function sync(){var l=r.getAttribute('data-layout')||'swiss',t=r.getAttribute('data-theme')||'dark';[].forEach.call(document.querySelectorAll('[data-set-layout]'),function(b){var on=b.getAttribute('data-set-layout')===l;b.setAttribute('data-active',String(on));b.setAttribute('aria-pressed',String(on));});[].forEach.call(document.querySelectorAll('[data-set-theme]'),function(b){var on=b.getAttribute('data-set-theme')===t;b.setAttribute('data-active',String(on));b.setAttribute('aria-pressed',String(on));});}sync();document.addEventListener('click',function(ev){var b=ev.target&&ev.target.closest&&ev.target.closest('[data-set-layout],[data-set-theme]');if(!b)return;var nl=b.getAttribute('data-set-layout'),nt=b.getAttribute('data-set-theme');if(nl){r.setAttribute('data-layout',nl);try{localStorage.setItem('xeno.gate-layout',nl);}catch(e){}}if(nt){r.setAttribute('data-theme',nt);try{localStorage.setItem('xeno.gate-theme',nt);}catch(e){}}sync();});})();</script>`;

export function escapeHtml(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function renderAuthShellPage({
  title = 'XENO',
  metaRefreshUrl = null,
  clientName = 'XENO Account',
  clientSubtitle = 'Single sign-on',
  steps = null,
  eyebrow = 'XENO Identity',
  heading = 'Signing you in…',
  bodyHtml = '',
  footerLeft = 'XENO Identity',
  footerRight = 'xenosystem.ai',
  spinner = false,
  siteOrigin = '',
}) {
  const origin = siteOrigin ? escapeHtml(siteOrigin.replace(/\/$/, '')) : '';
  const stepperHtml = Array.isArray(steps) && steps.length
    ? `<div class="xc-stepper" aria-label="Steps">${steps.map((s, idx) =>
        `${idx > 0 ? '<span class="xc-step__sep" aria-hidden="true"></span>' : ''}<div class="xc-step" data-state="${escapeHtml(s.state || 'pending')}"><span class="xc-step__sq" aria-hidden="true"></span><span>${escapeHtml(s.label)}</span></div>`
      ).join('')}</div>`
    : '';
  return `<!DOCTYPE html><html lang="en" data-layout="swiss" data-theme="dark"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
${metaRefreshUrl ? `<meta http-equiv="refresh" content="0;url=${escapeHtml(metaRefreshUrl)}">` : ''}
<title>${escapeHtml(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap">
${BOOT_THEME_SCRIPT}
<style>${AUTH_SHELL_CSS}</style>
</head><body>
<div class="xc-edge-top">
  <div class="xc-edge-left">
    <a class="xc-brand" href="${origin || '/'}">${XENO_MARK_SVG}<span class="xc-brand-w">XENO</span></a>
    <span class="xc-sep" aria-hidden="true"></span>
    <a class="xc-back" href="${origin || '/'}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>Back to home</a>
  </div>
  <div class="xc-controls">
    <div role="group" aria-label="Design layout" class="xc-seg">
      <button type="button" data-set-layout="grid">grid</button>
      <button type="button" data-set-layout="platform">platform</button>
      <button type="button" data-set-layout="swiss">swiss</button>
    </div>
    <div role="group" aria-label="Theme" class="xc-seg">
      <button type="button" data-set-theme="dark">dark</button>
      <button type="button" data-set-theme="dim">dim</button>
      <button type="button" data-set-theme="light">light</button>
    </div>
  </div>
</div>
<main class="xc-stage">
  <section class="xc-frame" aria-label="${escapeHtml(title)}">
    <span class="xc-cross xc-cross--tl" aria-hidden="true"></span>
    <span class="xc-cross xc-cross--tr" aria-hidden="true"></span>
    <span class="xc-cross xc-cross--bl" aria-hidden="true"></span>
    <span class="xc-cross xc-cross--br" aria-hidden="true"></span>
    <div class="xc-head">
      <div class="xc-head-row">
        <div class="xc-mark" aria-hidden="true">${XENO_MARK_SVG}</div>
        <div><div class="xc-cname">${escapeHtml(clientName)}</div><div class="xc-csub">${escapeHtml(clientSubtitle)}</div></div>
      </div>
      ${stepperHtml}
    </div>
    <div class="xc-body">
      <div class="xc-eyebrow">${escapeHtml(eyebrow)}</div>
      <div class="xc-status-row">${spinner ? '<div class="spin" aria-hidden="true"></div>' : ''}<h1 class="xc-title">${escapeHtml(heading)}</h1></div>
      ${bodyHtml}
    </div>
    <div class="xc-foot"><span>${escapeHtml(footerLeft)}</span><span class="xc-foot-mono">${escapeHtml(footerRight)}</span></div>
  </section>
</main>
<div class="xc-edge-bottom">
  <nav class="xc-links" aria-label="Legal and help">
    <a href="${origin}/privacy">Privacy</a><a href="${origin}/terms">Terms</a><a href="${origin}/support">Help</a><a href="${origin}/contact">Contact</a>
  </nav>
</div>
${INTERACTIVE_THEME_SCRIPT}
</body></html>`;
}
