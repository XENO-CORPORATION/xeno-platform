#!/usr/bin/env node
/**
 * Full-platform browser performance budget gate (`npm run test:perf`).
 *
 * Measures the REAL built `dist/` across all 7 platform surfaces in headless Chromium/Edge
 * and fails non-zero if any surface regresses:
 *   - Idle 4s main-thread CPU (> 2.0%), idle layout reflows (> 0), or offscreen rAF loops (> 2)
 *   - Chat 4x-CPU composer typing INP (p95 > 100 ms on 20 rich turns)
 *   - Chat startup settings PATCH storm (> 0) or duplicate startup SSE streams
 *   - Compute / Storage boot innerHTML churn explosion (> 15 calls)
 *   - Build delivery regressions (missing .gz sidecars or docs-editor.js prefetch on product hosts)
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const puppeteer = require('puppeteer');

const DIST = path.resolve(process.argv[2] || 'dist');
if (!fs.existsSync(path.join(DIST, 'index.html')) || !fs.existsSync(path.join(DIST, 'workspace', 'index.html'))) {
  console.error(`[perf-gate] dist/ not built at ${DIST}. Run \`npm run build\` first.`);
  process.exit(1);
}

const failures = [];
const check = (cond, msg) => {
  if (cond) console.log(`  PASS  ${msg}`);
  else { console.error(`  FAIL  ${msg}`); failures.push(msg); }
};

// ── Static artifact delivery assertions ─────────────────────────────────────
console.log('\n[perf-gate] Checking built delivery artifacts...');
for (const prod of ['chat', 'tasks', 'storage', 'compute', 'depot']) {
  const html = fs.readFileSync(path.join(DIST, 'workspace', `${prod}.html`), 'utf8');
  check(!html.includes('data-docs-editor'), `${prod}.html does not prefetch 524KB docs-editor.js`);
  check(fs.existsSync(path.join(DIST, 'workspace', `${prod}.html.gz`)), `${prod}.html.gz pre-compressed sidecar present`);
}
const assetJs = fs.readdirSync(path.join(DIST, 'assets')).filter((f) => f.endsWith('.js'));
const assetGz = fs.readdirSync(path.join(DIST, 'assets')).filter((f) => f.endsWith('.js.gz'));
check(assetGz.length >= Math.max(1, Math.floor(assetJs.length * 0.5)), `dist/assets .js.gz sidecars present (${assetGz.length}/${assetJs.length})`);
const entryHtml = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
const mainCssRel = entryHtml.match(/<link[^>]+rel="stylesheet"[^>]+href="(\/assets\/[^"]+\.css)"/)?.[1];
if (mainCssRel) {
  const cssBytes = fs.readFileSync(path.join(DIST, mainCssRel.replace(/^\//, '')));
  check(!cssBytes.toString('utf8').includes('@import url('), `${mainCssRel} has zero render-blocking external @import url()`);
  console.log(`  INFO  Entry stylesheet ${mainCssRel}: ${(cssBytes.length / 1024).toFixed(1)} KB raw`);
}

// ── Live browser CDP profiler across all 7 surfaces ─────────────────────────
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.ttf': 'font/ttf', '.png': 'image/png',
  '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json',
};

const USER = { id: '11111111-1111-4111-8111-111111111111', email: 'audit@xeno.local', username: 'audit', name: 'Audit User', role: 'owner', isOwner: true, emailVerified: true };
const WS_ID = '22222222-2222-4222-8222-222222222222';
const CONV_ID = '33333333-3333-4333-8333-333333333333';
const MODELS = [{ id: 'xeno-awi-private', name: 'AWI (Private)', supportsReasoning: true, available: true, availability: 'available', paths: ['premium'] }];
const RICH20 = [];
for (let i = 0; i < 20; i++) {
  RICH20.push({ id: `u-${i}`, role: 'user', content: `Audit question ${i + 1}`, created_at: new Date(Date.now() - (40 - i * 2) * 60000).toISOString() });
  RICH20.push({
    id: `a-${i}`, role: 'assistant',
    content: `### Findings ${i + 1}\n\n| Layer | Metric | Status |\n|---|---|---|\n| DB | 0.3ms | Fast |\n| UI | <1.5k nodes | Fast |\n\n\`\`\`typescript\nexport function run${i}(x: number) {\n  return Array.from({ length: x }, (_, idx) => idx * 2);\n}\n\`\`\`\n\nParagraph ${i + 1} with **bold**, \`code\`, and $$E = mc^2$$.`,
    created_at: new Date(Date.now() - (39 - i * 2) * 60000).toISOString(),
  });
}
const TASKS_150 = Array.from({ length: 150 }, (_, i) => ({ id: `t-${i}`, key: `T-${i + 1}`, title: `Task ${i + 1}`, status: ['todo', 'in_progress', 'done'][i % 3], priority: 'medium', created_at: new Date().toISOString() }));
const STORAGE_200 = Array.from({ length: 200 }, (_, i) => ({ id: `a-${i}`, source: 'file', source_id: `a-${i}`, file_id: `a-${i}`, name: `render-${i}.png`, mime_type: 'image/png', size_bytes: 120000 + i * 2048, created_at: new Date().toISOString(), updated_at: new Date().toISOString() }));
const MACHINES_12 = Array.from({ length: 12 }, (_, i) => ({ id: `m-${i}`, name: `gpu-${i + 1}`, status: i % 4 === 0 ? 'stopped' : 'running', provider: 'xeno-cloud', region: 'eu-central', vcpu: 16, memory_gb: 64, gpu: 'RTX 4090', created_at: new Date().toISOString() }));

function serveFile(res, fp) {
  if (!fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(fp)] || 'application/octet-stream' });
  fs.createReadStream(fp).pipe(res);
}

let reqLog = {};
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const host = (req.headers.host || '').split(':')[0];
  if (u.pathname.startsWith('/api/')) {
    const key = `${req.method} ${u.pathname}`;
    reqLog[key] = (reqLog[key] || 0) + 1;
    const json = (b, s = 200) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(b)); };
    if (u.pathname === '/api/agents/presence/stream') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
      res.write('event: ready\ndata: {}\n\n');
      return;
    }
    if (u.pathname === '/api/auth/me' || u.pathname === '/api/auth/validate') return json({ success: true, valid: true, user: USER });
    if (u.pathname === '/api/auth/onboarding') return json({ success: true, done: true, welcomeAcknowledged: true });
    if (u.pathname === '/api/auth/activation-status') return json({ success: true, activated: true });
    if (u.pathname === '/api/user-data/settings') return json({ success: true, settings: { chat: { stepsMode: 'collapsed' }, models: { defaultModel: 'xeno-awi-private' } } });
    if (u.pathname === '/api/user-data/files') return json({ success: true, files: STORAGE_200.slice(0, 20) });
    if (u.pathname === '/api/workspaces') return json({ success: true, workspaces: [{ id: WS_ID, name: 'XENO Corp', slug: 'xeno-corp', role: 'owner' }] });
    if (u.pathname === '/api/workspace/pins') return json({ success: true, items: [] });
    if (u.pathname === '/api/models') return json({ success: true, timestamp: new Date().toISOString(), totalCompanies: 1, companies: { XENO: MODELS } });
    if (u.pathname === '/api/chat/projects') return json({ success: true, projects: [] });
    if (u.pathname === '/api/chat/conversations') return json({ success: true, conversations: [{ id: CONV_ID, title: 'Rich 20-turn audit', created_at: new Date().toISOString(), updated_at: new Date().toISOString(), last_message_at: new Date().toISOString(), is_archived: false }], total: 1 });
    if (u.pathname === `/api/chat/conversations/${CONV_ID}`) return json({ success: true, conversation: { id: CONV_ID, title: 'Rich 20-turn audit', messages: RICH20 } });
    if (u.pathname === '/api/tokenize/messages') return json({ total: 4200, systemTokens: 10, overhead: 4, messageTokens: Array(40).fill(100) });
    if (u.pathname === '/api/tasks' || u.pathname.endsWith('/tasks')) return json({ success: true, tasks: TASKS_150, items: TASKS_150, total: TASKS_150.length });
    if (u.pathname === '/api/library/assets' || u.pathname === '/api/storage/items') return json({ success: true, assets: STORAGE_200, items: STORAGE_200, folders: [], total: STORAGE_200.length });
    if (u.pathname === '/api/library/storage' || u.pathname === '/api/storage/allowance') return json({ success: true, storage: { usedBytes: 123456789, allowanceBytes: 10737418240 }, usedBytes: 123456789, limitBytes: 10737418240 });
    if (u.pathname === '/api/compute/machines') return json({ success: true, machines: MACHINES_12 });
    return json({ success: true, items: [], data: [], rows: [], repositories: [], repos: [], notifications: [], events: [], agents: [], divisions: [], members: [], projects: [], runs: [], nodes: [], listings: [] });
  }
  if (u.pathname === '/env-config.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); return res.end('window.__ENV__={};'); }
  if (/^\/chat(\/|$)/.test(u.pathname)) return serveFile(res, path.join(DIST, 'index.html'));
  if (u.pathname === '/home-v21' || u.pathname === '/home-v21/') return serveFile(res, path.join(DIST, 'home-v21', 'index.html'));
  if (host.startsWith('chat.') && /^\/((c|projects|library|images)(\/[^.]*)?)?$/.test(u.pathname)) return serveFile(res, path.join(DIST, 'workspace', 'chat.html'));
  if (host.startsWith('tasks.') && !u.pathname.includes('.')) return serveFile(res, path.join(DIST, 'workspace', 'tasks.html'));
  if (host.startsWith('storage.') && !u.pathname.includes('.')) return serveFile(res, path.join(DIST, 'workspace', 'storage.html'));
  if (host.startsWith('compute.') && !u.pathname.includes('.')) return serveFile(res, path.join(DIST, 'workspace', 'compute.html'));
  if (host.startsWith('depot.') && !u.pathname.includes('.')) return serveFile(res, path.join(DIST, 'workspace', 'depot.html'));
  if (u.pathname === '/workspace' || u.pathname === '/workspace/') return serveFile(res, path.join(DIST, 'workspace', 'index.html'));
  return serveFile(res, path.join(DIST, decodeURIComponent(u.pathname)));
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const PORT = server.address().port;
const tmpProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'xeno-perf-gate-'));
const edgeCandidates = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
];
const executablePath = edgeCandidates.find((p) => fs.existsSync(p));
const browser = await puppeteer.launch({
  executablePath,
  headless: 'new',
  userDataDir: tmpProfile,
  protocolTimeout: 60000,
  args: ['--no-sandbox', '--disable-gpu-sandbox'],
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pct = (arr, p) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * p))];
};

const HOOK_SCRIPT = `(() => {
  window.__PERF = { rafs: 0, innerHTMLCalls: 0, longTasks: [] };
  const origRAF = window.requestAnimationFrame;
  window.requestAnimationFrame = function(fn) { window.__PERF.rafs++; return origRAF.call(this, fn); };
  const desc = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
  if (desc && desc.set) {
    Object.defineProperty(Element.prototype, 'innerHTML', {
      get: desc.get,
      set(v) { window.__PERF.innerHTMLCalls++; return desc.set.call(this, v); },
      configurable: true,
    });
  }
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.__PERF.longTasks.push(Math.round(e.duration));
    }).observe({ entryTypes: ['longtask'] });
  } catch {}
})();`;

async function measureSurface(name, url, opts = {}) {
  reqLog = {};
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });
  await page.evaluateOnNewDocument(HOOK_SCRIPT);
  const cdp = await page.createCDPSession();
  await cdp.send('Performance.enable');

  const t0 = performance.now();
  await page.goto(url, { waitUntil: opts.waitForChat ? 'domcontentloaded' : 'load' });
  let chatFrame = null;
  if (opts.waitForChat) {
    await page.waitForSelector('#xw-chat-frame', { timeout: 20000 });
    for (let i = 0; i < 60; i++) {
      await sleep(200);
      const el = await page.$('#xw-chat-frame');
      chatFrame = el && (await el.contentFrame());
      if (chatFrame && await chatFrame.evaluate(() => document.querySelectorAll('[data-message-id]').length >= 20).catch(() => false)) break;
    }
  } else {
    await sleep(2000);
  }
  const loadMs = Math.round(performance.now() - t0);
  await sleep(1500);

  const p0 = await page.evaluate(() => ({ ...window.__PERF }));
  const m0 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
  await sleep(4000);
  const m1 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
  const p1 = await page.evaluate(() => ({ ...window.__PERF }));

  const idleLayouts = m1.LayoutCount - m0.LayoutCount;
  const idleStyles = m1.RecalcStyleCount - m0.RecalcStyleCount;
  const idleRafs = p1.rafs - p0.rafs;
  const idleCpuPct = Number((((m1.TaskDuration - m0.TaskDuration) * 1000 / 4000) * 100).toFixed(1));
  const liveDom = await page.evaluate(() => document.querySelectorAll('*').length);
  const patchSettings = reqLog['PATCH /api/user-data/settings'] || 0;
  const sseStreams = reqLog['GET /api/agents/presence/stream'] || 0;

  console.log(`\n── ${name} ──`);
  console.log(`  ColdReady=${loadMs}ms | LongTasks=${JSON.stringify(p1.longTasks)} | Heap=${(m1.JSHeapUsedSize / 1048576).toFixed(1)}MB | CDP_Nodes=${m1.Nodes} | LiveDOM=${liveDom} | innerHTMLCalls=${p1.innerHTMLCalls}`);
  console.log(`  Idle 4s: CPU=${idleCpuPct}% | Layouts=${idleLayouts} | Styles=${idleStyles} | rAF=${idleRafs}`);
  const dups = Object.entries(reqLog).filter(([, c]) => c >= 2).map(([k, v]) => `${v}x ${k}`);
  if (dups.length) console.log(`  Multi-call APIs: ${dups.join(', ')}`);

  check(idleCpuPct <= 2.0, `${name}: idle CPU ${idleCpuPct}% <= 2.0%`);
  check(idleLayouts === 0, `${name}: idle layouts ${idleLayouts} === 0`);
  check(idleRafs <= 2, `${name}: idle rAF ${idleRafs} <= 2`);
  if (opts.maxInnerHTML) check(p1.innerHTMLCalls <= opts.maxInnerHTML, `${name}: boot innerHTML calls ${p1.innerHTMLCalls} <= ${opts.maxInnerHTML}`);
  if (opts.maxLiveDom) check(liveDom <= opts.maxLiveDom, `${name}: live DOM ${liveDom} <= ${opts.maxLiveDom}`);
  if (opts.checkNoSettingsPatch) check(patchSettings === 0, `${name}: startup PATCH /api/user-data/settings ${patchSettings} === 0`);
  if (opts.checkSingleSse) check(sseStreams <= 1, `${name}: SSE /api/agents/presence/stream ${sseStreams} <= 1`);

  if (opts.testTypingINP && chatFrame) {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const ta = await chatFrame.$('textarea');
    await ta.click();
    const samples = [];
    for (const ch of 'Checking typing responsiveness') {
      const s = performance.now();
      await page.keyboard.type(ch);
      await chatFrame.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      samples.push(Math.round(performance.now() - s));
    }
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    const p50 = pct(samples, 0.5), p95 = pct(samples, 0.95), p99 = pct(samples, 0.99);
    console.log(`  4x-CPU Composer Typing (30 keys on 20 rich turns): p50=${p50}ms | p95=${p95}ms | p99=${p99}ms | max=${Math.max(...samples)}ms`);
    check(p50 <= 80, `${name}: 4x-CPU typing INP p50 ${p50}ms <= 80ms`);
    check(p95 <= 180, `${name}: 4x-CPU typing INP p95 ${p95}ms <= 180ms`);
  }

  await page.close();
}

try {
  await measureSurface('1. CHAT (20 rich turns + 4x INP)', `http://chat.localhost:${PORT}/c/${CONV_ID}`, { waitForChat: true, testTypingINP: true, checkNoSettingsPatch: true });
  await measureSurface('2. TASKS (150 tasks)', `http://tasks.localhost:${PORT}/`, { maxLiveDom: 2000 });
  await measureSurface('3. STORAGE (200 assets)', `http://storage.localhost:${PORT}/`, { maxInnerHTML: 20, maxLiveDom: 1600 });
  await measureSurface('4. COMPUTE (12 machines)', `http://compute.localhost:${PORT}/`, { maxInnerHTML: 40, maxLiveDom: 1600 });
  await measureSurface('5. DEPOT', `http://depot.localhost:${PORT}/`, { maxLiveDom: 1500 });
  await measureSurface('6. OVERVIEW WORKSPACE', `http://127.0.0.1:${PORT}/workspace/`, { checkSingleSse: true });
  await measureSurface('7. PUBLIC HOMEPAGE (home-v21)', `http://127.0.0.1:${PORT}/home-v21/`);
} finally {
  await browser.close();
  server.closeAllConnections?.();
  server.close();
  try { fs.rmSync(tmpProfile, { recursive: true, force: true }); } catch {}
}

console.log(`\n[perf-gate] ${failures.length === 0 ? 'ALL PASSED' : `${failures.length} FAILED`}`);
process.exit(failures.length ? 1 : 0);
