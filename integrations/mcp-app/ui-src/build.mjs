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
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    height: 100%;
    background: var(--color-background-primary, #0f1012);
    color: var(--color-text-primary, #ededec);
    font-family: var(--font-sans, system-ui, -apple-system, Segoe UI, sans-serif);
    font-size: 12.5px;
    line-height: 1.45;
  }
  code, .mono {
    font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace);
    font-size: 11.5px;
  }
  .muted { color: var(--color-text-secondary, #9a9b9f); }
  .shell { display: flex; flex-direction: column; min-height: 100%; }
  .topbar {
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
    padding: 8px 12px;
    border-bottom: 1px solid var(--color-border-primary, #2a2b2f);
    background: var(--color-background-secondary, #16171a);
    position: sticky; top: 0; z-index: 5;
  }
  .brand { display: flex; align-items: center; gap: 9px; min-width: 0; }
  .brand img { width: 22px; height: 22px; border-radius: 3px; flex: none; }
  .brand-title { font-weight: 600; font-size: 13px; white-space: nowrap; }
  .brand-sub { font-size: 11px; font-family: var(--font-mono, ui-monospace, monospace); color: var(--color-text-secondary, #9a9b9f); }
  .tabs {
    display: flex; align-items: center; gap: 3px; padding: 6px 12px 0;
    border-bottom: 1px solid var(--color-border-primary, #2a2b2f);
    background: var(--color-background-primary, #0f1012);
    overflow-x: auto;
  }
  .tab {
    appearance: none; border: 1px solid transparent; border-bottom: 0;
    border-radius: 3px 3px 0 0; background: transparent;
    color: var(--color-text-secondary, #9a9b9f);
    padding: 5px 10px; font: 500 12px var(--font-sans, system-ui, sans-serif);
    cursor: pointer; white-space: nowrap;
  }
  .tab:hover { color: var(--color-text-primary, #ededec); }
  .tab--active {
    background: var(--color-background-secondary, #16171a);
    border-color: var(--color-border-primary, #2a2b2f);
    color: var(--color-text-primary, #ededec);
  }
  .content { padding: 10px 12px 18px; display: flex; flex-direction: column; gap: 9px; flex: 1; }
  .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(155px, 1fr)); gap: 7px; }
  .kpi {
    border: 1px solid var(--color-border-primary, #2a2b2f);
    background: var(--color-background-secondary, #16171a);
    border-radius: 3px; padding: 8px 10px;
  }
  .kpi-label { font-size: 11px; color: var(--color-text-secondary, #9a9b9f); }
  .kpi-val { font-size: 15px; font-weight: 600; margin-top: 2px; font-variant-numeric: tabular-nums; }
  .kpi-sub { font-size: 11px; color: var(--color-text-secondary, #9a9b9f); margin-top: 2px; font-family: var(--font-mono, ui-monospace, monospace); }
  .panel {
    border: 1px solid var(--color-border-primary, #2a2b2f);
    background: var(--color-background-secondary, #16171a);
    border-radius: 3px; padding: 9px 10px;
  }
  .panel--warn { border-color: var(--color-border-warning, #b45309); }
  .panel-head {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    font-weight: 600; font-size: 12px; margin-bottom: 7px; flex-wrap: wrap;
  }
  .sub-head { font-weight: 600; font-size: 11.5px; color: var(--color-text-secondary, #9a9b9f); margin-bottom: 5px; }
  .split-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 9px; }
  .kv-list { display: flex; flex-direction: column; gap: 4px; }
  .kv-row {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    padding: 5px 8px; border-radius: 2px;
    background: var(--color-background-primary, #0f1012);
    border: 1px solid var(--color-border-primary, #2a2b2f);
    font-size: 12px; flex-wrap: wrap;
  }
  .check-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(215px, 1fr)); gap: 5px; }
  .check-row {
    display: flex; align-items: center; justify-content: space-between; gap: 6px;
    padding: 5px 8px; border-radius: 2px;
    background: var(--color-background-primary, #0f1012);
    border: 1px solid var(--color-border-primary, #2a2b2f);
    font-size: 12px;
  }
  .check-row .row-actions { flex-wrap: nowrap; flex-shrink: 0; }
  .check-row--core { border-color: var(--color-border-secondary, #3e4047); }
  .toolbar { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; justify-content: space-between; }
  .toolbar-group { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .row-actions { display: inline-flex; align-items: center; gap: 5px; flex-wrap: wrap; }
  .input, .select, .textarea {
    background: var(--color-background-primary, #0f1012);
    color: var(--color-text-primary, #ededec);
    border: 1px solid var(--color-border-primary, #2a2b2f);
    border-radius: 3px; padding: 5px 8px; font: inherit;
  }
  .input { min-width: 170px; flex: 1; }
  .textarea { width: 100%; resize: vertical; margin-top: 6px; }
  .form-grid { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 6px; }
  .toggle { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--color-text-secondary, #9a9b9f); cursor: pointer; }
  .btn {
    appearance: none; border: 1px solid var(--color-border-primary, #2a2b2f);
    border-radius: 3px; background: var(--color-background-primary, #0f1012);
    color: var(--color-text-primary, #ededec);
    padding: 4px 9px; font: 500 12px var(--font-sans, system-ui, sans-serif);
    cursor: pointer; white-space: nowrap;
  }
  .btn:hover { background: var(--color-background-tertiary, #22242a); }
  .btn:disabled { opacity: 0.5; cursor: default; }
  .btn--sm { padding: 2px 7px; font-size: 11px; }
  .btn--active { border-color: var(--color-text-primary, #ededec); background: var(--color-background-tertiary, #22242a); }
  .btn--primary { background: #1e3a5f; border-color: #2b548a; color: #f4f8ff; }
  .btn--primary:hover { background: #264a78; }
  .btn--danger { background: #5c1c1c; border-color: #8f2d2d; color: #ffecec; }
  .badge {
    display: inline-flex; align-items: center; padding: 1px 6px; border-radius: 2px;
    font-size: 10.5px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.03em;
    border: 1px solid var(--color-border-primary, #2a2b2f);
    background: var(--color-background-primary, #0f1012);
    color: var(--color-text-secondary, #9a9b9f);
  }
  .badge--ok { color: #34d399; border-color: #1c5c43; background: rgba(16, 185, 129, 0.12); }
  .badge--warn { color: #fbbf24; border-color: #6b4b12; background: rgba(245, 158, 11, 0.12); }
  .badge--err { color: #f87171; border-color: #6b2020; background: rgba(239, 68, 68, 0.12); }
  :root[data-theme="light"] .badge--ok { color: #047857; border-color: #6ee7b7; background: #ecfdf5; }
  :root[data-theme="light"] .badge--warn { color: #b45309; border-color: #fcd34d; background: #fffbeb; }
  :root[data-theme="light"] .badge--err { color: #b91c1c; border-color: #fca5a5; background: #fef2f2; }
  .banner {
    padding: 6px 9px; border-radius: 3px; font-size: 12px;
    border: 1px solid var(--color-border-primary, #2a2b2f);
  }
  .banner--err { border-color: #8f2d2d; background: rgba(239, 68, 68, 0.12); color: #fca5a5; }
  .banner--ok { border-color: #1c5c43; background: rgba(16, 185, 129, 0.12); color: #6ee7b7; }
  :root[data-theme="light"] .banner--err { border-color: #f87171; background: #fef2f2; color: #991b1b; }
  :root[data-theme="light"] .banner--ok { border-color: #34d399; background: #ecfdf5; color: #065f46; }
  .kanban {
    display: grid; grid-template-columns: repeat(6, minmax(175px, 1fr)); gap: 7px;
    overflow-x: auto; padding-bottom: 4px;
  }
  .kanban-col {
    border: 1px solid var(--color-border-primary, #2a2b2f);
    background: var(--color-background-secondary, #16171a);
    border-radius: 3px; display: flex; flex-direction: column; min-height: 210px;
  }
  .kanban-col-head {
    display: flex; align-items: center; justify-content: space-between;
    padding: 6px 8px; border-bottom: 1px solid var(--color-border-primary, #2a2b2f);
    font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em;
  }
  .kanban-cards { padding: 6px; display: flex; flex-direction: column; gap: 6px; flex: 1; }
  .task-card {
    border: 1px solid var(--color-border-primary, #2a2b2f);
    background: var(--color-background-primary, #0f1012);
    border-radius: 2px; padding: 7px; cursor: pointer;
    display: flex; flex-direction: column; gap: 5px;
  }
  .task-card:hover { border-color: var(--color-text-secondary, #9a9b9f); }
  .task-card--selected { border-color: #3b82f6; }
  .task-card-top, .task-card-foot { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 11px; }
  .task-card-title { font-weight: 500; font-size: 12px; line-height: 1.35; }
  .empty-col { color: var(--color-text-secondary, #9a9b9f); font-size: 11px; text-align: center; padding: 14px 4px; opacity: 0.7; }
  .tbl { width: 100%; border-collapse: collapse; font-size: 12px; }
  .tbl th, .tbl td { padding: 6px 8px; text-align: left; border-bottom: 1px solid var(--color-border-primary, #2a2b2f); }
  .tbl th { font-size: 11px; font-weight: 600; color: var(--color-text-secondary, #9a9b9f); text-transform: uppercase; }
  .row--selected { background: rgba(59, 130, 246, 0.1); }
  .link { color: inherit; text-decoration: none; font-weight: 500; }
  .link:hover { text-decoration: underline; }
  .code-box {
    margin: 0; padding: 8px; border-radius: 2px; overflow: auto; max-height: 220px;
    background: var(--color-background-primary, #0f1012);
    border: 1px solid var(--color-border-primary, #2a2b2f);
    font-family: var(--font-mono, ui-monospace, monospace); font-size: 11.5px; white-space: pre-wrap;
  }
  .feed { display: flex; flex-direction: column; gap: 6px; max-height: 360px; overflow: auto; }
  .feed-item {
    padding: 7px 8px; border-radius: 2px;
    background: var(--color-background-primary, #0f1012);
    border: 1px solid var(--color-border-primary, #2a2b2f);
  }
  .feed-item--unread { border-left: 2px solid #3b82f6; }
  .feed-meta { font-size: 11px; color: var(--color-text-secondary, #9a9b9f); margin-bottom: 3px; }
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
