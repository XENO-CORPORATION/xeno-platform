import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const svgPath = path.join(root, 'assets', 'logo.svg');
const outPath = path.join(root, 'ui', 'xeno-agent-app.html');

const logoSvg = fs.readFileSync(svgPath, 'utf8').trim();
const logoDataUri = `data:image/svg+xml;base64,${Buffer.from(logoSvg, 'utf8').toString('base64')}`;

const built = await esbuild.build({
  entryPoints: [path.join(__dirname, 'main.mjs')],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: ['es2022'],
  minify: true,
  write: false,
});

const js = built.outputFiles[0].text.replaceAll('</script>', '<\\/script>');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>XENO Agent</title>
<style>
  /* =====================================================================
   * XENO Platform Layout — Verbatim xeno-frontend data-layout="platform"
   * Source: xeno-frontend/elements/packages/elements-react/src/layout-platform.css
   *         xeno-frontend/elements/packages/elements/src/tokens/platform-theme.ts
   * ===================================================================== */
  @property --xeno-fr {
    syntax: '<length>';
    inherits: true;
    initial-value: 15px;
  }

  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    height: 100%;
    overflow: hidden;
    background: #0a0a0a;
    color: #fafafa;
    font-family: var(--font-sans, Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif);
    font-size: 13px;
    line-height: 1.45;
    -webkit-font-smoothing: antialiased;
  }

  #app { height: 100%; width: 100%; }

  .xeno[data-layout="platform"] {
    --xeno-layout-gap: 7px;
    --xeno-layout-gap-y: 7px;
    --xeno-layout-radius: 14px;
    --xeno-layout-rail-w: 56px;
    --xeno-layout-sidebar-w: 236px;
    --xeno-layout-flare: 15px;
    --xeno-ease-open: cubic-bezier(0.22, 0.9, 0.24, 1);
    --xeno-ease-close: cubic-bezier(0.45, 0, 0.2, 1);
    --xeno-font-sans: var(--font-sans, Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif);
    --xeno-font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;

    /* Dark Stop 0 */
    --xeno-canvas: #0a0a0a;
    --xeno-rail-bg: #171717;
    --xeno-rail-stroke: #242424;
    --xeno-surface: #111111;
    --xeno-viewport: #111111;
    --xeno-control: #1f1f1f;
    --xeno-elevated: #262626;
    --xeno-hover: rgba(255, 255, 255, 0.06);
    --xeno-hover-strong: #333333;
    --xeno-border: #242424;
    --xeno-border-subtle: rgba(255, 255, 255, 0.08);
    --xeno-plate-border: color-mix(in srgb, #fafafa 7.9%, #0a0a0a);
    --xeno-shell-border: color-mix(in srgb, #fafafa 14.2%, #0a0a0a);
    --xeno-text: #fafafa;
    --xeno-muted-text: #a3a3a3;
    --xeno-dim-text: #8b8b92;
    --xeno-accent: #fafafa;
    --xeno-accent-text: #0a0a0a;
    --xeno-success-text: #34d399;
    --xeno-warning-text: #fbbf24;
    --xeno-danger-text: #f87171;
    height: 100%;
    width: 100%;
    color-scheme: dark;
  }

  /* Dim Stop 10 (position 50) */
  .xeno[data-layout="platform"][data-theme="dim"] {
    --xeno-canvas: #181a1e;
    --xeno-rail-bg: #24272c;
    --xeno-rail-stroke: #3c4047;
    --xeno-surface: #202328;
    --xeno-viewport: #202328;
    --xeno-control: #2b2f36;
    --xeno-elevated: #30343a;
    --xeno-hover: rgba(255, 255, 255, 0.06);
    --xeno-hover-strong: #424751;
    --xeno-border: #3c4047;
    --xeno-border-subtle: rgba(255, 255, 255, 0.08);
    --xeno-plate-border: color-mix(in srgb, #f4f5f7 10%, #181a1e);
    --xeno-shell-border: color-mix(in srgb, #f4f5f7 16%, #181a1e);
    --xeno-text: #f4f5f7;
    --xeno-muted-text: #aeb2b8;
    --xeno-dim-text: #9499a1;
    --xeno-accent: #f4f5f7;
    --xeno-accent-text: #181a1e;
  }

  /* Light Stop 20 (position 100) */
  .xeno[data-layout="platform"][data-theme="light"] {
    --xeno-canvas: #e9e6e1;
    --xeno-rail-bg: #f3f1ed;
    --xeno-rail-stroke: #d6d2cb;
    --xeno-surface: #ffffff;
    --xeno-viewport: #ffffff;
    --xeno-control: #f2f0ec;
    --xeno-elevated: #ffffff;
    --xeno-hover: rgba(24, 23, 22, 0.05);
    --xeno-hover-strong: #e4e1db;
    --xeno-border: #dcd8d1;
    --xeno-border-subtle: #e9e6e0;
    --xeno-plate-border: #dcd8d1;
    --xeno-shell-border: #c5c0b7;
    --xeno-text: #181716;
    --xeno-muted-text: #5c5853;
    --xeno-dim-text: #746f68;
    --xeno-accent: #181716;
    --xeno-accent-text: #ffffff;
    --xeno-success-text: #059669;
    --xeno-warning-text: #b45309;
    --xeno-danger-text: #dc2626;
    color-scheme: light;
  }

  /* ── App Shell ────────────────────────────────────────────────────────── */
  .xeno-app-shell {
    position: relative;
    display: flex;
    height: 100%;
    width: 100%;
    min-height: 0;
    background: var(--xeno-canvas);
    color: var(--xeno-text);
    font-family: var(--xeno-font-sans);
    overflow: hidden;
  }

  /* Left Icon Rail (56px) */
  .xeno-app-rail {
    position: relative;
    flex: none;
    width: var(--xeno-layout-rail-w);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 10px 0;
    background: var(--xeno-rail-bg);
    z-index: 30;
  }
  .xeno-app-rail::after {
    content: '';
    position: absolute;
    right: 0;
    top: 0;
    bottom: 0;
    width: 1px;
    background: var(--xeno-rail-stroke);
    transition: top 260ms var(--xeno-ease-open), bottom 260ms var(--xeno-ease-open);
  }
  .xeno-app-shell[data-sidebar="open"] .xeno-app-rail::after {
    top: calc(var(--xeno-layout-flare) + 1px);
    bottom: calc(var(--xeno-layout-flare) + 1px);
  }

  .xeno-app-rail-logo {
    width: 40px;
    height: 40px;
    border-radius: 10px;
    border: 0;
    background: transparent;
    display: grid;
    place-items: center;
    margin-bottom: 4px;
    cursor: pointer;
    padding: 0;
    transition: background 150ms ease, transform 180ms var(--xeno-ease-open);
  }
  .xeno-app-rail-logo:hover { background: var(--xeno-hover); }
  .xeno-app-rail-logo:active { transform: scale(0.94); }
  .xeno-app-rail-logo img { width: 26px; height: 26px; border-radius: 6px; }

  .xeno-app-rail-btn {
    position: relative;
    width: 40px;
    height: 40px;
    border-radius: 10px;
    border: 0;
    background: transparent;
    color: var(--xeno-muted-text);
    display: grid;
    place-items: center;
    cursor: pointer;
    padding: 0;
    transition: background 150ms ease, color 150ms ease;
  }
  .xeno-app-rail-btn:hover { background: var(--xeno-hover); color: var(--xeno-text); }
  .xeno-app-rail-btn[aria-current="page"] { background: var(--xeno-hover-strong); color: var(--xeno-text); }
  .xeno-app-rail-btn svg {
    width: 18px;
    height: 18px;
    stroke: currentColor;
    fill: none;
    stroke-width: 1.75;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .xeno-app-rail-sep { width: 24px; height: 1px; background: var(--xeno-rail-stroke); margin: 5px 0; }
  .xeno-app-rail-grow { flex: 1 1 auto; }
  .xeno-app-rail-credits {
    appearance: none;
    display: grid;
    place-items: center;
    width: 40px;
    height: 22px;
    border-radius: 6px;
    border: 1px solid var(--xeno-plate-border);
    background: var(--xeno-surface);
    color: var(--xeno-muted-text);
    font: 600 10px var(--xeno-font-mono);
    font-variant-numeric: tabular-nums;
    cursor: pointer;
    padding: 0;
  }
  .xeno-app-rail-credits:hover { color: var(--xeno-text); background: var(--xeno-hover); }
  .xeno-app-rail-dot {
    position: absolute;
    top: 8px;
    right: 8px;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--xeno-warning-text);
    box-shadow: 0 0 0 2px var(--xeno-rail-bg);
  }
  .xeno-app-rail-dot.err { background: var(--xeno-danger-text); }

  /* Sidebar Slot + Signature 15px Outward Concave Corner Flares */
  .xeno-app-slot {
    position: relative;
    flex: none;
    width: calc(var(--xeno-layout-sidebar-w) + var(--xeno-layout-gap));
    padding: var(--xeno-layout-gap-y) 0 var(--xeno-layout-gap-y) var(--xeno-layout-gap);
    display: flex;
    min-height: 0;
    z-index: 20;
    --xeno-fr: var(--xeno-layout-flare);
    transition: width 280ms var(--xeno-ease-open), padding 280ms var(--xeno-ease-open), --xeno-fr 280ms var(--xeno-ease-open);
  }
  .xeno-app-shell[data-sidebar="closed"] .xeno-app-slot {
    width: 0;
    padding: 0;
    --xeno-fr: 0px;
    pointer-events: none;
    overflow: hidden;
    transition: width 240ms var(--xeno-ease-close), padding 240ms var(--xeno-ease-close), --xeno-fr 220ms var(--xeno-ease-close);
  }
  .xeno-app-slot::before,
  .xeno-app-slot::after {
    content: '';
    position: absolute;
    left: 0;
    width: calc(var(--xeno-fr) + 1px);
    height: calc(var(--xeno-fr) + 1px);
    pointer-events: none;
    z-index: 25;
  }
  .xeno-app-slot::before {
    top: 0;
    background: radial-gradient(
      circle at 100% 100%,
      transparent calc(var(--xeno-fr) - 0.4px),
      var(--xeno-rail-stroke) var(--xeno-fr),
      var(--xeno-rail-stroke) calc(var(--xeno-fr) + 0.6px),
      var(--xeno-rail-bg) calc(var(--xeno-fr) + 1px)
    );
  }
  .xeno-app-slot::after {
    bottom: 0;
    background: radial-gradient(
      circle at 100% 0%,
      transparent calc(var(--xeno-fr) - 0.4px),
      var(--xeno-rail-stroke) var(--xeno-fr),
      var(--xeno-rail-stroke) calc(var(--xeno-fr) + 0.6px),
      var(--xeno-rail-bg) calc(var(--xeno-fr) + 1px)
    );
  }

  /* Floating Sidebar Plate */
  .xeno-app-sidebar {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    background: var(--xeno-surface);
    border: 1px solid var(--xeno-border);
    border-radius: var(--xeno-layout-radius);
    overflow: hidden;
  }
  .sb-head {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 46px;
    padding: 0 10px 0 13px;
    flex: none;
    border-bottom: 1px solid var(--xeno-border-subtle);
  }
  .sb-head-ttl { flex: 1; min-width: 0; font-weight: 600; font-size: 13.5px; letter-spacing: -0.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sb-head-ttl small { display: block; font-weight: 400; font-size: 10.5px; color: var(--xeno-dim-text); font-family: var(--xeno-font-mono); }
  .sb-ib {
    width: 28px;
    height: 28px;
    border-radius: 7px;
    border: 0;
    background: transparent;
    color: var(--xeno-muted-text);
    display: grid;
    place-items: center;
    cursor: pointer;
    flex: none;
  }
  .sb-ib:hover { background: var(--xeno-hover); color: var(--xeno-text); }
  .sb-body { flex: 1 1 auto; overflow-y: auto; padding: 8px; display: flex; flex-direction: column; gap: 2px; }
  .sb-grp {
    padding: 10px 9px 4px;
    font-size: 10px;
    font-weight: 600;
    color: var(--xeno-dim-text);
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .sb-row {
    display: flex;
    align-items: center;
    gap: 9px;
    width: 100%;
    height: 32px;
    padding: 0 9px;
    border-radius: 8px;
    border: 0;
    background: transparent;
    color: var(--xeno-muted-text);
    font: 500 12.5px var(--xeno-font-sans);
    cursor: pointer;
    text-align: left;
    transition: background 120ms, color 120ms;
  }
  .sb-row:hover { background: var(--xeno-hover); color: var(--xeno-text); }
  .sb-row[aria-current="true"] { background: var(--xeno-hover-strong); color: var(--xeno-text); }
  .sb-row .meta { margin-left: auto; font-size: 10.5px; font-family: var(--xeno-font-mono); color: var(--xeno-dim-text); }
  .sb-row[aria-current="true"] .meta { color: var(--xeno-muted-text); }
  .sb-foot {
    flex: none;
    border-top: 1px solid var(--xeno-border-subtle);
    padding: 8px 10px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }

  /* Main Floating Workspace Plate */
  .xeno-app-main {
    flex: 1 1 auto;
    min-width: 0;
    min-height: 0;
    display: flex;
    padding: var(--xeno-layout-gap-y) var(--xeno-layout-gap) var(--xeno-layout-gap-y) var(--xeno-layout-gap);
  }
  .xeno-app-plate {
    container-type: inline-size;
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    background: var(--xeno-viewport);
    border: 1px solid var(--xeno-border);
    border-radius: var(--xeno-layout-radius);
    overflow: hidden;
  }
  .plate-topbar {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    height: 46px;
    padding: 0 14px;
    border-bottom: 1px solid var(--xeno-border-subtle);
  }
  .plate-crumb { display: flex; align-items: center; gap: 7px; font-size: 13px; color: var(--xeno-muted-text); min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .plate-crumb b { color: var(--xeno-text); font-weight: 600; }
  .plate-actions { display: flex; align-items: center; gap: 6px; flex: none; }
  .plate-scroll {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    padding: 12px 14px 18px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  /* ── Architectural Double-Plate Lining (.xeno-rp > .xeno-pl) ─────────── */
  .xeno-rp {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 4px;
    background: var(--xeno-canvas);
    border: 1px solid var(--xeno-shell-border);
    border-radius: 12px;
  }
  .xeno-rp--warn { border-color: color-mix(in srgb, var(--xeno-warning-text) 45%, var(--xeno-shell-border)); }
  .xeno-rp > .xeno-pl {
    background: var(--xeno-surface);
    border: 1px solid var(--xeno-plate-border);
    border-radius: 8px;
    overflow: hidden;
  }

  .rp-kpis {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 4px;
    padding: 4px;
    background: var(--xeno-canvas);
    border: 1px solid var(--xeno-shell-border);
    border-radius: 12px;
  }
  .rp-kpi {
    background: var(--xeno-surface);
    border: 1px solid var(--xeno-plate-border);
    border-radius: 8px;
    padding: 10px 11px;
    min-width: 0;
  }
  .rp-kpi-l { font-size: 11px; color: var(--xeno-dim-text); display: flex; align-items: center; justify-content: space-between; gap: 4px; }
  .rp-kpi-v { font-size: 17px; font-weight: 600; letter-spacing: -0.02em; margin-top: 3px; font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .rp-kpi-v span { font-size: 12px; font-weight: 400; color: var(--xeno-dim-text); }
  .rp-kpi-s { font-size: 10.5px; color: var(--xeno-muted-text); font-family: var(--xeno-font-mono); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  .pl-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 9px 12px;
    border-bottom: 1px solid var(--xeno-border-subtle);
    font-weight: 600;
    font-size: 12.5px;
    flex-wrap: wrap;
  }
  .pl-head small { font-weight: 400; color: var(--xeno-dim-text); font-family: var(--xeno-font-mono); font-size: 11px; }
  .pl-pad { padding: 9px 12px; }

  /* Controls & Inputs */
  .toolbar { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; justify-content: space-between; }
  .toolbar-group { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .input, .select, .textarea {
    background: var(--xeno-canvas);
    color: var(--xeno-text);
    border: 1px solid var(--xeno-border);
    border-radius: 7px;
    padding: 0 9px;
    font: 12px var(--xeno-font-sans);
    outline: none;
  }
  .input, .select { height: 30px; }
  .textarea { width: 100%; padding: 7px 9px; resize: vertical; margin-top: 6px; line-height: 1.45; }
  .input:focus, .select:focus, .textarea:focus { border-color: var(--xeno-shell-border); }
  .input { flex: 1; min-width: 150px; }
  .form-grid { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 6px; }
  .toggle { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--xeno-muted-text); cursor: pointer; white-space: nowrap; }

  .pl-btn {
    appearance: none;
    height: 28px;
    padding: 0 10px;
    border-radius: 7px;
    border: 1px solid var(--xeno-border);
    background: var(--xeno-control);
    color: var(--xeno-text);
    font: 500 12px var(--xeno-font-sans);
    cursor: pointer;
    white-space: nowrap;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    transition: background 120ms;
  }
  .pl-btn:hover { background: var(--xeno-hover-strong); }
  .pl-btn:disabled { opacity: 0.45; cursor: default; }
  .pl-btn--sm { height: 24px; padding: 0 8px; font-size: 11px; border-radius: 6px; }
  .pl-btn--primary { background: var(--xeno-accent); color: var(--xeno-accent-text); border-color: transparent; font-weight: 600; }
  .pl-btn--primary:hover { opacity: 0.9; background: var(--xeno-accent); }
  .pl-btn--ghost { background: transparent; border-color: transparent; color: var(--xeno-muted-text); }
  .pl-btn--ghost:hover { background: var(--xeno-hover); color: var(--xeno-text); }
  .pl-btn--danger { border-color: color-mix(in srgb, var(--xeno-danger-text) 55%, var(--xeno-border)); color: var(--xeno-danger-text); }

  .chip-row { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
  .chip {
    appearance: none;
    height: 26px;
    padding: 0 9px;
    border-radius: 7px;
    border: 1px solid var(--xeno-border);
    background: var(--xeno-control);
    color: var(--xeno-muted-text);
    font: 500 11.5px var(--xeno-font-sans);
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .chip:hover { color: var(--xeno-text); background: var(--xeno-hover-strong); }
  .chip--active { background: var(--xeno-accent); color: var(--xeno-accent-text); border-color: transparent; font-weight: 600; }

  /* Tables & Pills */
  .table-wrap { overflow-x: auto; }
  .pl-table { width: 100%; border-collapse: collapse; font-size: 12px; }
  .pl-table th, .pl-table td { text-align: left; padding: 7px 11px; border-bottom: 1px solid var(--xeno-border-subtle); vertical-align: middle; }
  .pl-table th { font-size: 10.5px; font-weight: 500; text-transform: uppercase; letter-spacing: 0.04em; color: var(--xeno-dim-text); white-space: nowrap; }
  .pl-table tbody tr:hover { background: var(--xeno-hover); }
  .pl-table tr.row--selected { background: var(--xeno-hover); }
  .pl-table tr:last-child td { border-bottom: 0; }
  .link { color: inherit; text-decoration: none; font-weight: 500; }
  .link:hover { text-decoration: underline; }

  .st-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 2px 7px;
    border-radius: 6px;
    font-size: 11px;
    font-family: var(--xeno-font-mono);
    background: var(--xeno-control);
    border: 1px solid var(--xeno-plate-border);
    color: var(--xeno-text);
    white-space: nowrap;
  }
  .st-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--xeno-success-text); flex: none; }
  .st-dot.warn { background: var(--xeno-warning-text); }
  .st-dot.err { background: var(--xeno-danger-text); }

  .tag {
    display: inline-block;
    padding: 1px 6px;
    border-radius: 5px;
    font-size: 10.5px;
    background: var(--xeno-control);
    border: 1px solid var(--xeno-border-subtle);
    color: var(--xeno-muted-text);
    font-family: var(--xeno-font-mono);
    white-space: nowrap;
  }

  .split-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .sub-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; padding: 8px; }
  .sub-cell {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    padding: 6px 9px;
    border-radius: 6px;
    background: var(--xeno-canvas);
    border: 1px solid var(--xeno-border-subtle);
    font-size: 11.5px;
    min-width: 0;
  }
  .sub-cell-main { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .list { display: flex; flex-direction: column; gap: 4px; padding: 8px; }
  .list-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 7px 10px;
    border-radius: 7px;
    background: var(--xeno-canvas);
    border: 1px solid var(--xeno-border-subtle);
    min-width: 0;
  }
  .list-row--unread { border-left: 2px solid var(--xeno-warning-text); }
  .list-row--selected { border-color: var(--xeno-shell-border); background: var(--xeno-control); }
  .row-actions { display: inline-flex; align-items: center; gap: 5px; flex-wrap: nowrap; flex-shrink: 0; }
  .mono { font-family: var(--xeno-font-mono); }
  .nowrap { white-space: nowrap; }
  .strong { font-weight: 600; }
  .muted { color: var(--xeno-muted-text); }
  .dim { color: var(--xeno-dim-text); }
  .warn-txt { color: var(--xeno-warning-text); }
  .sub-head { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: var(--xeno-dim-text); margin-bottom: 5px; }

  /* Platform-Lined Kanban Board */
  .kanban-wrap { overflow-x: auto; padding: 8px; }
  .kanban {
    display: grid;
    grid-template-columns: repeat(6, minmax(168px, 1fr));
    gap: 6px;
  }
  .kanban-col {
    background: var(--xeno-canvas);
    border: 1px solid var(--xeno-border-subtle);
    border-radius: 8px;
    display: flex;
    flex-direction: column;
    min-height: 196px;
  }
  .kanban-col-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 7px 9px;
    border-bottom: 1px solid var(--xeno-border-subtle);
    font-size: 10.5px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--xeno-dim-text);
  }
  .kanban-cards { padding: 6px; display: flex; flex-direction: column; gap: 5px; flex: 1; }
  .task-card {
    background: var(--xeno-surface);
    border: 1px solid var(--xeno-plate-border);
    border-radius: 7px;
    padding: 7px 8px;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 5px;
    transition: border-color 120ms, background 120ms;
  }
  .task-card:hover { border-color: var(--xeno-shell-border); }
  .task-card--selected { border-color: var(--xeno-accent); }
  .task-card-top, .task-card-foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 11px; }
  .task-card-title { font-weight: 500; font-size: 12px; line-height: 1.35; }
  .empty-col { color: var(--xeno-dim-text); font-size: 11px; text-align: center; padding: 14px 4px; }

  .pre-box {
    margin: 0;
    padding: 9px 11px;
    border-radius: 7px;
    background: var(--xeno-canvas);
    border: 1px solid var(--xeno-border-subtle);
    overflow: auto;
    max-height: 240px;
    white-space: pre-wrap;
    word-break: break-word;
    font-size: 11.5px;
    font-family: var(--xeno-font-mono);
  }
  .pre-box--tall { max-height: 360px; }

  .banner {
    padding: 7px 10px;
    border-radius: 8px;
    font-size: 12px;
    background: var(--xeno-control);
    border: 1px solid var(--xeno-plate-border);
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .banner--err { border-color: color-mix(in srgb, var(--xeno-danger-text) 55%, var(--xeno-border)); color: var(--xeno-danger-text); }
  .empty { padding: 22px 10px; text-align: center; color: var(--xeno-dim-text); font-size: 12px; }

  /* ── Container-Query Equilibrium for Aux Side Pane vs Global ─────────── */
  @container (max-width: 620px) {
    .rp-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .sub-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .split-2 { grid-template-columns: 1fr; }
    .form-grid { grid-template-columns: 1fr; }
    .pl-table th, .pl-table td { padding: 6px 8px; }
    .pl-table .col-opt { display: none; }
    .pl-head small { display: none; }
  }

  @media (max-width: 780px) {
    .xeno-app-slot { display: none; }
    .xeno-app-shell[data-sidebar="open"] .xeno-app-rail::after { top: 0; bottom: 0; }
  }

  @media (prefers-reduced-motion: reduce) {
    .xeno-app-rail::after, .xeno-app-rail-logo, .xeno-app-rail-btn, .xeno-app-slot { transition: none; }
  }
</style>
</head>
<body>
<div id="app"></div>
<script>window.__XENO_AGENT_LOGO__=${JSON.stringify(logoDataUri)};</script>
<script type="module">${js}</script>
</body>
</html>
`;

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, html, 'utf8');
console.log(`Built ${outPath} (${Buffer.byteLength(html, 'utf8')} bytes)`);
