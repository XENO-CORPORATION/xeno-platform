// storage-file-manager-test — real-browser /isg proof for XENO Storage's Drive-like web file manager
// on storage.xenosystem.ai (dist/workspace/storage.html):
//   1. WAI-ARIA role="grid", columnheader aria-sort, keyboard navigation (ArrowDown, F2, Escape, i, v).
//   2. Shared XCM right-click context menu on files & folders + "..." button + Details inspector pane.
//   3. List <-> Grid view toggle, sorting (Name / Changed / Size), zero horizontal overflow (1440 & 390).
//   4. Pagination beyond limit=200 (offset + has_more) AND windowed list virtualisation (DOM rows << 400).
//   5. Live in-place upload row inside the open folder during an active chunked upload.
//   npx vite build && node prototypes/xeno-workspace/tests/storage-file-manager-test.mjs
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../../..');
const dist = path.join(repo, 'dist');
const shotDir = process.env.SHOT_DIR || path.join(repo, 'scratchpad', 'storage-isg');
const require = createRequire(import.meta.url);
const puppeteer = require('puppeteer');

if (!fs.existsSync(path.join(dist, 'workspace', 'storage.html'))) throw new Error('build first: npx vite build');
fs.mkdirSync(shotDir, { recursive: true });

let failed = 0;
const ok = (c, m) => { if (c) console.log('PASS', m); else { failed++; console.log('FAIL', m); } };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png' };
const USER = { id: '7a5e3c1e-0000-4000-8000-000000000007', username: 'emilian', email: 'e@x.test', display_name: 'Emilian', avatar_url: null, email_verified: true, role: 'user', kind: 'human' };
const FOLDERS = [
  { id: '3f2a1b4c-5d6e-4f70-8a9b-0c1d2e3f4a5b', name: 'Design Specs', parent_id: null, items: 14, folders: 2, updated_at: '2026-12-01T10:00:00Z' },
  { id: '4f2a1b4c-5d6e-4f70-8a9b-0c1d2e3f4a5c', name: 'Releases', parent_id: null, items: 7, folders: 0, updated_at: '2026-12-02T14:00:00Z' },
  { id: '5f2a1b4c-5d6e-4f70-8a9b-0c1d2e3f4a5d', name: '.xeno-store', parent_id: null, items: 99, folders: 1, updated_at: '2026-12-02T14:00:00Z' },
];
// 1x1 PNG bytes for thumbnail responses
const TINY_PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
// Build 450 synthetic files for pagination + virtualisation proof
const ALL_FILES = Array.from({ length: 450 }, (_, idx) => {
  const n = idx + 1;
  const isImg = n % 5 === 1;
  const isPdf = n % 5 === 2;
  const isVid = n % 5 === 3;
  const isCode = n % 5 === 4;
  return {
    source: 'file',
    source_id: `rev-${String(n).padStart(4, '0')}`,
    file_id: `file-${String(n).padStart(4, '0')}`,
    asset_id: `asset-${String(n).padStart(4, '0')}`,
    name: isImg ? `Hero_Frame_${String(n).padStart(3, '0')}.png`
      : isPdf ? `Architecture_${String(n).padStart(3, '0')}.pdf`
      : isVid ? `Capture_${String(n).padStart(3, '0')}.mp4`
      : isCode ? `module_${String(n).padStart(3, '0')}.ts`
      : `Notes_${String(n).padStart(3, '0')}.md`,
    mime_type: isImg ? 'image/png' : isPdf ? 'application/pdf' : isVid ? 'video/mp4' : isCode ? 'text/typescript' : 'text/markdown',
    size_bytes: 12000 + n * 48000,
    starred: n === 1,
    shared: n === 2,
    mine: true,
    created_at: '2026-11-28T09:00:00Z',
    updated_at: new Date(Date.UTC(2026, 11, 2, 12, 0, 0) - idx * 60000).toISOString(),
  };
});

const PART = 16 * 1024 * 1024;
const sessions = new Map();
const asked = [];
let modeBig = false;
const readStatic = (res, f) => { try { const b = fs.readFileSync(f); res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); } };
const readBody = (req) => new Promise((r) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => r(Buffer.concat(c))); });

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const host = String(req.headers.host || '');
  const storageHost = host.startsWith('storage.');
  const json = (b, status = 200) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(b)); };
  if (u.pathname.startsWith('/api/')) {
    asked.push(`${req.method} ${u.pathname}${u.search}`);
    if (u.pathname === '/api/auth/me' || u.pathname === '/api/auth/validate') return json({ success: true, valid: true, user: USER });
    if (u.pathname === '/api/auth/activation-status') return json({ success: true, activated: true });
    if (u.pathname === '/api/auth/onboarding') return json({ success: true, done: true, welcomeAcknowledged: true });
    if (u.pathname === '/api/workspaces') return json({ success: true, workspaces: [{ id: '2eed1f58-4dc1-465e-bc69-9552c0fa87cd', name: 'BUNKERCORPO', workspace_type: 'team' }] });
    if (u.pathname === '/api/library/storage') return json({ success: true, storage: { usedBytes: 133_100_000, allowanceBytes: null, files: 450, byKind: [{ kind: 'image', bytes: 80_000_000, files: 90 }, { kind: 'video', bytes: 40_000_000, files: 90 }], pools: [{ id: '2eed1f58-4dc1-465e-bc69-9552c0fa87cd', name: 'BUNKERCORPO', role: 'owner', usedBytes: 253, allowanceBytes: null }] } });
    if (u.pathname === '/api/library/folders' && req.method === 'GET') return json({ success: true, folders: FOLDERS, path: [] });
    if (/^\/api\/library\/assets\/[^/]+\/content$/.test(u.pathname)) { res.writeHead(200, { 'content-type': 'image/png' }); return res.end(TINY_PNG); }
    if (u.pathname === '/api/library/assets' && req.method === 'GET') {
      const limit = Math.min(200, Number(u.searchParams.get('limit') || 200));
      const offset = Number(u.searchParams.get('offset') || 0);
      const pool = modeBig ? ALL_FILES : ALL_FILES.slice(0, 12);
      const slice = pool.slice(offset, offset + limit);
      return json({ success: true, items: slice, total: pool.length, has_more: offset + slice.length < pool.length });
    }
    if (u.pathname === '/api/library/uploads' && req.method === 'POST') {
      const b = JSON.parse((await readBody(req)).toString() || '{}');
      const s = { id: crypto.randomUUID(), name: b.name, size: b.size, partCount: Math.max(1, Math.ceil(b.size / PART)), parts: new Map(), state: 'uploading', file: null };
      sessions.set(s.id, s);
      return json({ success: true, session: { id: s.id, name: s.name, size: s.size, partSize: PART, partCount: s.partCount, state: s.state, parts: [], transport: { kind: 'platform', partUrl: `/api/library/uploads/${s.id}/parts/{n}` } } }, 201);
    }
    let m;
    if ((m = /^\/api\/library\/uploads\/([\w-]+)\/parts\/(\d+)$/.exec(u.pathname)) && req.method === 'PUT') {
      const s = sessions.get(m[1]); const data = await readBody(req);
      await new Promise((r) => setTimeout(r, 900)); // hold open long enough to observe the in-place upload row
      s.parts.set(Number(m[2]), data.length);
      return json({ success: true, part: { n: Number(m[2]), size: data.length } });
    }
    if ((m = /^\/api\/library\/uploads\/([\w-]+)\/complete$/.exec(u.pathname)) && req.method === 'POST') {
      const s = sessions.get(m[1]); req.resume();
      s.state = 'done'; s.file = { id: 'rev-new', fileId: 'file-new', name: s.name, size: s.size };
      return json({ success: true, session: { id: s.id, name: s.name, size: s.size, partSize: PART, partCount: s.partCount, state: 'done', parts: [], file: s.file, transport: null } }, 202);
    }
    if ((m = /^\/api\/library\/uploads\/([\w-]+)$/.exec(u.pathname)) && req.method === 'GET') {
      const s = sessions.get(m[1]);
      return json({ success: true, session: { id: s.id, name: s.name, size: s.size, partSize: PART, partCount: s.partCount, state: s.state, parts: [], file: s.file, transport: null } });
    }
    return json({ success: true });
  }
  if (u.pathname === '/env-config.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); return res.end('window.__ENV__={};'); }
  if (storageHost && /^\/[^.]*$/.test(u.pathname)) return readStatic(res, path.join(dist, 'workspace', 'storage.html'));
  return readStatic(res, path.join(dist, decodeURIComponent(u.pathname)));
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const HOST = `http://storage.localhost:${port}`;
const br = await puppeteer.launch({ headless: true, protocolTimeout: 120000 });
const errors = [];

const openPage = async (w, h) => {
  const p = await br.newPage();
  await p.setViewport({ width: w, height: h });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(`${HOST}/`, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.xst [data-xst-list]', { timeout: 30000 });
  await p.waitForFunction(() => document.querySelectorAll('.xst [data-xst-item]').length > 0, { timeout: 30000 });
  await new Promise((r) => setTimeout(r, 400));
  return p;
};

try {
  // 1. List view + WAI-ARIA role="grid" + .xeno-store hidden + context menu + Details inspector
  const p = await openPage(1440, 900);
  const aria = await p.evaluate(() => ({
    grid: !!document.querySelector('.xst [role="grid"]'),
    colSort: document.querySelector('.xst [role="columnheader"][aria-sort]')?.getAttribute('aria-sort') || null,
    rows: document.querySelectorAll('.xst [role="row"][data-xst-key]').length,
    hasXenoStore: (document.querySelector('.xst')?.textContent || '').includes('.xeno-store'),
    overflowX: document.documentElement.scrollWidth - innerWidth,
  }));
  ok(aria.grid && aria.colSort === 'ascending' && aria.rows >= 14, `WAI-ARIA role="grid" + aria-sort present (${JSON.stringify(aria)})`);
  ok(!aria.hasXenoStore, '.xeno-store hidden from user folder listing');
  ok(aria.overflowX <= 0, `1440px list view has zero sideways overflow (${aria.overflowX} px)`);

  // Right-click a file row -> shared XCM context menu opens with Details / Rename / Move / Trash
  const itemBox = await p.$eval('.xst [data-xst-item]', (el) => { const r = el.getBoundingClientRect(); return { x: r.left + 80, y: r.top + r.height / 2 }; });
  await p.mouse.click(itemBox.x, itemBox.y, { button: 'right' });
  await p.waitForSelector('.xcm[role="menu"]', { timeout: 5000 });
  const menuItems = await p.evaluate(() => [...document.querySelectorAll('.xcm .xcm-i')].map((b) => b.textContent.trim()));
  ok(menuItems.some((m) => m.includes('Open preview')) && menuItems.some((m) => m.includes('Details')) && menuItems.some((m) => m.includes('Rename')) && menuItems.some((m) => m.includes('Move to trash')),
    `Right-click XCM file menu has full Drive actions (${menuItems.length} items)`);

  // Click Details inside the context menu -> inspector pane opens
  await p.evaluate(() => { const b = [...document.querySelectorAll('.xcm .xcm-i')].find((el) => el.textContent.includes('Details')); b?.click(); });
  await p.waitForSelector('.xst [data-xst-inspector]', { timeout: 5000 });
  const insText = await p.$eval('.xst [data-xst-inspector]', (el) => el.textContent);
  ok(insText.includes('Architecture_002.pdf') && insText.includes('application/pdf') && insText.includes('file-0002'), 'Details inspector shows selected file metadata & ID');
  await p.screenshot({ path: path.join(shotDir, 'list-details-1440.png') });
  console.log('SHOT', path.join(shotDir, 'list-details-1440.png'));

  // Keyboard navigation: focus first row, ArrowDown moves focus, F2 opens inline rename, Escape closes
  await p.focus('.xst [data-xst-folder]');
  const beforeKey = await p.evaluate(() => document.activeElement?.dataset?.xstKey);
  await p.keyboard.press('ArrowDown');
  const afterKey = await p.evaluate(() => document.activeElement?.dataset?.xstKey);
  ok(beforeKey && afterKey && beforeKey !== afterKey, `ArrowDown moved grid focus (${beforeKey} -> ${afterKey})`);
  await p.keyboard.press('F2');
  await p.waitForSelector('.xst [data-xst-name]', { timeout: 5000 });
  ok(await p.evaluate(() => !!document.querySelector('.xst [data-xst-name]')), 'F2 opened inline rename input');
  await p.keyboard.press('Escape');
  await new Promise((r) => setTimeout(r, 150));
  ok(await p.evaluate(() => !document.querySelector('.xst [data-xst-name]')), 'Escape closed inline rename cleanly');

  // Column sort click (Size)
  await p.click('.xst [data-xst="sort"][data-col="size"]');
  await new Promise((r) => setTimeout(r, 350));
  ok(asked.some((a) => a.includes('sort=size')), 'Clicking Size column header requested sort=size');
  ok(await p.$eval('.xst [data-xst="sort"][data-col="size"]', (el) => el.closest('[role="columnheader"]')?.getAttribute('aria-sort')) === 'descending', 'Size column aria-sort updated to descending');

  // Switch to Grid view + open "..." context menu on folder card
  await p.click('.xst [data-xst="view-grid"]');
  await new Promise((r) => setTimeout(r, 350));
  const gridState = await p.evaluate(() => ({
    isGrid: document.querySelector('.xst [data-xst-grid]')?.dataset.xstGrid === 'grid',
    cards: document.querySelectorAll('.xst .xst-card').length,
    overflowX: document.documentElement.scrollWidth - innerWidth,
  }));
  ok(gridState.isGrid && gridState.cards >= 14 && gridState.overflowX <= 0, `Grid view renders ${gridState.cards} cards with 0 sideways overflow`);
  await p.click('.xst .xst-card [data-xst="menu"]');
  await p.waitForSelector('.xcm[role="menu"]', { timeout: 5000 });
  await p.screenshot({ path: path.join(shotDir, 'grid-menu-1440.png') });
  console.log('SHOT', path.join(shotDir, 'grid-menu-1440.png'));
  await p.keyboard.press('Escape');

  // In-place upload row inside the open folder
  await p.click('.xst [data-xst="view-list"]');
  await new Promise((r) => setTimeout(r, 300));
  await p.evaluate(() => {
    const f = new File([new Uint8Array(64 * 1024)], 'Live_InPlace_Upload.bin', { type: 'application/octet-stream' });
    window.XENO_STORAGE_UPLOADS.add([f], { folder: null, workspace: null });
  });
  await p.waitForSelector('.xst [data-xst-up]', { timeout: 5000 });
  const upText = await p.$eval('.xst [data-xst-up]', (el) => el.textContent);
  ok(upText.includes('Live_InPlace_Upload.bin'), `In-place upload row rendered inside folder list ("${upText.trim().slice(0, 60)}")`);
  await new Promise((r) => setTimeout(r, 1200));
  await p.close();

  // 2. Pagination beyond limit=200 + Windowed Virtualisation (450 files!)
  modeBig = true;
  const pv = await openPage(1440, 900);
  await pv.evaluate(() => { localStorage.setItem('xeno.storage.view', 'list'); localStorage.setItem('xeno.storage.details', '0'); });
  await pv.reload({ waitUntil: 'domcontentloaded' });
  await pv.waitForSelector('.xst [data-xst-vlist]', { timeout: 30000 });
  await new Promise((r) => setTimeout(r, 350));
  const v1 = await pv.evaluate(() => ({
    st: window.XENO_STORAGE.state(),
    domRows: document.querySelectorAll('.xst [data-xst-vlist] .xst-r').length,
    hasLoadMore: !!document.querySelector('.xst [data-xst="load-more"]'),
  }));
  ok(v1.st.items === 200 && v1.st.total === 450 && v1.st.hasMore && v1.hasLoadMore, `Pagination page 1 loaded 200 of 450 with Load more (${JSON.stringify(v1.st)})`);
  await pv.click('.xst [data-xst="load-more"]');
  await pv.waitForFunction(() => window.XENO_STORAGE.state().items === 400, { timeout: 10000 });
  await new Promise((r) => setTimeout(r, 250));
  const v2 = await pv.evaluate(() => ({
    items: window.XENO_STORAGE.state().items,
    domRows: document.querySelectorAll('.xst [data-xst-vlist] .xst-r').length,
    totalAttr: Number(document.querySelector('.xst [data-xst-vlist]')?.dataset.total || 0),
  }));
  ok(v2.items === 400 && v2.totalAttr >= 402 && v2.domRows < 150, `Windowed virtualisation kept DOM bounded (${v2.domRows} DOM rows for ${v2.totalAttr} logical rows)`);
  await pv.close();

  // 3. Mobile 390px layout check
  modeBig = false;
  const pm = await openPage(390, 844);
  const mob = await pm.evaluate(() => ({ overflowX: document.documentElement.scrollWidth - innerWidth, rows: document.querySelectorAll('.xst [data-xst-item]').length }));
  ok(mob.overflowX <= 0 && mob.rows > 0, `390px mobile layout clean (overflowX=${mob.overflowX}, rows=${mob.rows})`);
  await pm.screenshot({ path: path.join(shotDir, 'mobile-390.png') });
  console.log('SHOT', path.join(shotDir, 'mobile-390.png'));
  await pm.close();

  ok(!errors.length, `Zero page errors (${errors.join(' | ')})`);
} finally {
  await br.close();
  server.close();
}

console.log(failed ? `${failed} FAILED` : 'storage-file-manager: all passed');
process.exit(failed ? 1 : 0);
