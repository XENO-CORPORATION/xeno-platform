// depot-host-test — XENO Depot's web application mounting shared React 19 @xenosystem/depot-ui on depot.localhost
// against a stand-in platform API and a stand-in for Depot's /api/v1 using REAL live wire contracts.
//
//   node prototypes/xeno-workspace/tests/depot-host-test.mjs        (SHOT=1 saves screenshots to scratchpad/)
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import fs from 'node:fs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../../..');
const require = createRequire(import.meta.url);
const puppeteer = require('puppeteer');
const { createServer } = await import('vite');
const { xenoWorkspace, PRODUCT_SCRIPTS } = await import('../../../scripts/vite-workspace.mjs');

const PORT = await new Promise((r) => {
  const s = net.createServer().listen(0, '127.0.0.1', () => {
    const p = s.address().port;
    s.close(() => r(p));
  });
});
const HOST = 'http://depot.localhost:' + PORT;
let failed = 0;
const ok = (c, m) => { if (c) console.log('PASS', m); else { failed++; console.log('FAIL', m); } };

const USER = {
  id: '00000007-0000-4000-8000-000000000007',
  username: 'andreia',
  email: 'a@x.test',
  display_name: 'Andreia',
  avatar_url: null,
  email_verified: true,
  role: 'admin',
  kind: 'human',
};
const OTHER_USER = { kind: 'human', id: '00000009-0000-4000-8000-000000000009' };
const WS = '0000000b-0000-4000-8000-00000000000b';
const REPO = '01a2006168da76c3b7d3447784891668';
const TIP_MAIN = 'c'.repeat(64);
const TIP_FEAT = 'd'.repeat(64);
const PREV_REV = 'b'.repeat(64);
const REVIEW_ID = 'rvw_0123456789abcdef0123456789abcdef';

const S = {
  tokens: 0,
  csrfSent: false,
  bearers: new Set(),
  door: true,
  tasksSummaryCalls: 0,
  repos: [
    {
      repo_id: REPO,
      workspace_id: WS,
      name: 'runner-pilot',
      description: 'Pilot repository for XENO Gate and Depot',
      default_branch: 'main',
      created_at: '2026-11-21T12:00:00Z',
    },
  ],
  locks: [
    { path: 'Content/Maps/L3.umap', branch: 'main', owner: { kind: 'human', id: USER.id }, locked_at: '2026-12-03T10:00:00Z' },
  ],
  reviews: [
    {
      review_id: REVIEW_ID,
      repo_id: REPO,
      number: 1,
      title: 'Lighting pass for Level 3 (T-42)',
      body: 'Updates `Content/Maps/L3.umap` and `src/main.rs` for T-42.',
      state: 'open',
      source_branch: 'feat/lighting',
      target_branch: 'main',
      head_rev: TIP_FEAT,
      base_rev: TIP_MAIN,
      author: OTHER_USER,
      approvals: [],
      checks: 'passed',
      created_at: '2026-12-03T11:00:00Z',
    },
  ],
  comments: [
    {
      comment_id: 'cmt_1',
      review_id: REVIEW_ID,
      repo_id: REPO,
      author: OTHER_USER,
      body: 'Ready for review.',
      created_at: '2026-12-03T11:05:00Z',
    },
  ],
};

const server = await createServer({
  configFile: false,
  root: repo,
  logLevel: 'error',
  appType: 'custom',
  optimizeDeps: { noDiscovery: true, entries: [] },
  plugins: [
    {
      name: 'depot-strict-csp',
      configureServer(srv) {
        srv.middlewares.use((req, res, next) => {
          const pathname = new URL(req.url || '/', 'http://local').pathname;
          if (!pathname.startsWith('/workspace/') && !pathname.startsWith('/api/')) {
            res.setHeader(
              'Content-Security-Policy',
              "default-src 'self'; script-src 'self'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self' https://depot.xenosystem.ai https://xenosystem.ai; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
            );
          }
          next();
        });
      },
    },
    xenoWorkspace(repo),
  ],
  server: { host: '127.0.0.1', port: PORT, strictPort: true, allowedHosts: true, watch: null },
});
await server.listen();
const br = await puppeteer.launch({ headless: true, args: ['--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage'], protocolTimeout: 120000 });
const p = await br.newPage();
await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
await p.setViewport({ width: 1920, height: 1080 });
const errs = [];
p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
const scripts = new Set();
p.on('request', (q) => {
  if (q.resourceType() === 'script' && q.frame() === p.mainFrame()) {
    const pathname = new URL(q.url()).pathname;
    if (pathname.startsWith('/workspace/')) scripts.add(pathname.slice('/workspace/'.length));
  }
});
await br.setCookie({ name: 'xeno_csrf', value: 'csrf-test', domain: 'depot.localhost', path: '/' });
await p.setRequestInterception(true);

const answer = (q) => {
  const u = new URL(q.url());
  if (!/(^|\.)localhost$|^127\.0\.0\.1$/.test(u.hostname)) return q.respond({ status: 204, body: '' });
  if (!u.pathname.startsWith('/api/')) return q.continue();
  const json = (body, status = 200) => q.respond({ status, contentType: 'application/json', body: JSON.stringify(body) });
  const h = q.headers();
  const method = q.method();
  const bodyJson = () => { try { return JSON.parse(q.postData() || '{}'); } catch { return {}; } };

  if (u.pathname === '/api/auth/me') return json({ success: true, user: USER });
  if (u.pathname === '/api/workspaces') return json({ success: true, workspaces: [{ id: WS, name: 'BUNKERCORPO', workspace_type: 'team', member_role: 'owner' }] });
  if (u.pathname === '/api/auth/depot-token') {
    if (method !== 'POST') return json({ success: false }, 405);
    S.csrfSent = h['x-xeno-csrf'] === 'csrf-test';
    if (!S.door) return json({ success: false, error: 'depot_closed', message: 'XENO Depot is open to XENO staff only for now.' }, 403);
    S.tokens++;
    return json({ access_token: 'tok-' + S.tokens, token_type: 'Bearer', expires_in: 300, scope: 'depot:read depot:write depot:admin' });
  }
  if (u.pathname === '/api/depot/tasks-summary' && method === 'POST') {
    S.tasksSummaryCalls++;
    return json({
      success: true,
      tasks: {
        'T-42': { key: 'T-42', title: 'Lighting pass for Level 3', status: 'in_review', assignee: 'Andreia', url: 'https://xenosystem.ai/workspace/tasks/T-42' },
      },
    });
  }

  if (u.pathname.startsWith('/api/v1/')) {
    const auth = h.authorization || '';
    S.bearers.add(auth);
    if (!/^Bearer tok-\d+$/.test(auth)) return json({ error: 'unauthorized', message: 'no token' }, 401);

    if (u.pathname === `/api/v1/w/${WS}/repos` && method === 'GET') {
      return json({ workspace_id: WS, repos: S.repos });
    }
    if (u.pathname === `/api/v1/w/${WS}/search` && method === 'GET') {
      return json({ query: u.searchParams.get('q') || '', index_status: 'ready', took_ms: 4, total: 1, hits: [{ repo_id: REPO, repo_name: 'runner-pilot', rev: TIP_MAIN, path: 'src/main.rs', kind: 'code', line: 2, snippet: 'println!("hello depot");' }], next_cursor: null });
    }
    if (u.pathname === `/api/v1/w/${WS}/insights` && method === 'GET') {
      return json({
        workspace_id: WS,
        window: u.searchParams.get('window') || '30d',
        repo_count: S.repos.length,
        total_logical_bytes: 52428910,
        dedup_chunk_count: 14,
        do_sqlite_bytes: 16384,
        do_sqlite_pct: 1.2,
        open_reviews: 1,
        active_locks: 1,
        stale_lock_count: 0,
        pulse: [{ day: '2026-12-03', pushes: 2, reviews_opened: 1, reviews_merged: 0, locks_acquired: 1 }],
        repos: [{ repo_id: REPO, name: 'runner-pilot', file_count: 3, logical_bytes: 52428910, open_reviews: 1, active_locks: 1 }],
      });
    }

    const foundRepo = S.repos.find((r) => u.pathname.startsWith(`/api/v1/repos/${r.repo_id}`));
    if (!foundRepo) return json({ error: 'not_found', message: 'not found' }, 404);
    const rid = foundRepo.repo_id;
    const sub = u.pathname.slice(`/api/v1/repos/${rid}`.length);

    if (sub === '' && method === 'GET') return json(foundRepo);
    if (sub === '/branches' && method === 'GET') {
      return json({
        repo_id: rid,
        default_branch: 'main',
        branches: [
          { branch_id: 'b_main', name: 'main', tip: TIP_MAIN, protected: true },
          { branch_id: 'b_feat', name: 'feat/lighting', tip: TIP_FEAT, protected: false },
        ],
      });
    }
    if (sub === `/revs/${TIP_MAIN}/tree` || sub === `/revs/${TIP_FEAT}/tree`) {
      const dir = u.searchParams.get('path') || '';
      if (dir === '') {
        return json({
          rev: sub.includes(TIP_FEAT) ? TIP_FEAT : TIP_MAIN,
          path: '',
          entries: [
            { name: 'src', path: 'src', kind: 'directory' },
            { name: 'Content', path: 'Content', kind: 'directory' },
            { name: 'README.md', path: 'README.md', kind: 'file', size: 68, content_address: 'e3b0c44298fc' },
          ],
        });
      }
      if (dir === 'src') {
        return json({ rev: TIP_MAIN, path: 'src', entries: [{ name: 'main.rs', path: 'src/main.rs', kind: 'file', size: 42, content_address: 'a1b2c3d4e5f6' }] });
      }
      if (dir === 'Content') {
        return json({ rev: TIP_MAIN, path: 'Content', entries: [{ name: 'L3.umap', path: 'Content/L3.umap', kind: 'file', size: 52428800, content_address: '99887766554433221100', locked_by: { kind: 'human', id: USER.id } }] });
      }
      return json({ rev: TIP_MAIN, path: dir, entries: [] });
    }
    if (sub === `/revs/${TIP_MAIN}/paths` || sub === `/revs/${TIP_FEAT}/paths`) {
      return json({ rev: TIP_MAIN, paths: ['README.md', 'src/main.rs', 'Content/L3.umap'] });
    }
    if (sub === `/revs/${TIP_MAIN}/blob` || sub === `/revs/${TIP_FEAT}/blob`) {
      const fpath = u.searchParams.get('path') || '';
      if (fpath === 'README.md') return q.respond({ status: 200, contentType: 'text/markdown; charset=utf-8', body: '# Runner Pilot\n\nShared React 19 `@xenosystem/depot-ui` live mount.' });
      if (fpath === 'src/main.rs') return q.respond({ status: 200, contentType: 'text/plain; charset=utf-8', body: 'fn main() {\n    println!("hello depot");\n}\n' });
      return json({ error: 'not_found', message: 'file not found' }, 404);
    }
    if (sub === `/revs/${TIP_MAIN}/asset-meta` || sub === `/revs/${TIP_FEAT}/asset-meta`) {
      return json({ path: u.searchParams.get('path') || '', size: 52428800, mime: 'application/octet-stream', kind: 'uasset', content_address: '99887766554433221100' });
    }
    if (sub === '/revs' && method === 'GET') {
      return json({
        repo_id: rid,
        revs: [
          { rev: TIP_MAIN, repo_id: rid, parents: [PREV_REV], message: 'Initial lighting setup', author: { kind: 'human', id: USER.id }, committed_at: '2026-12-03T10:30:00Z', size_bytes: 52428910, tree_sha256: '1'.repeat(64) },
          { rev: PREV_REV, repo_id: rid, parents: [], message: 'Bootstrap repo', author: { kind: 'human', id: USER.id }, committed_at: '2026-12-02T09:00:00Z', size_bytes: 110, tree_sha256: '2'.repeat(64) },
        ],
        next_cursor: null,
      });
    }
    if (sub === `/revs/${TIP_MAIN}` && method === 'GET') return json({ rev: TIP_MAIN, repo_id: rid, parents: [PREV_REV], message: 'Initial lighting setup', author: { kind: 'human', id: USER.id }, committed_at: '2026-12-03T10:30:00Z', size_bytes: 52428910, tree_sha256: '1'.repeat(64) });
    if (sub === '/diff' && method === 'GET') {
      return json({ repo_id: rid, from: PREV_REV, to: TIP_MAIN, format: 'patch', changes: [{ path: 'src/main.rs', action: 'modified', patch: '@@ -1,3 +1,3 @@\n fn main() {\n-    println!("old");\n+    println!("hello depot");\n }' }] });
    }
    if (sub === '/compare' && method === 'GET') {
      return json({ repo_id: rid, base: PREV_REV, head: TIP_MAIN, ahead_by: 1, behind_by: 0, commits: [], changes: [{ path: 'src/main.rs', action: 'modified', patch: '@@ -1,3 +1,3 @@\n fn main() {\n-    println!("old");\n+    println!("hello depot");\n }' }] });
    }
    if (sub === `/revs/${TIP_MAIN}/checks` || sub === `/revs/${TIP_FEAT}/checks`) {
      return json({ repo_id: rid, rev: TIP_MAIN, runs: [{ run_id: 'run_gate_01', repo_id: rid, rev: TIP_MAIN, status: 'passed', created_at: '2026-12-03T10:31:00Z', finished_at: '2026-12-03T10:32:00Z' }] });
    }
    if (sub === '/runs/run_gate_01/events' && method === 'GET') {
      return q.respond({ status: 200, contentType: 'text/event-stream; charset=utf-8', body: 'id: evt-1\nevent: log\ndata: [gate] all checks passed\n\n' });
    }
    if (sub === '/locks' && method === 'GET') return json({ repo_id: rid, locks: S.locks });
    if (sub === '/reviews' && method === 'GET') return json({ reviews: S.reviews });
    if (sub === `/reviews/${REVIEW_ID}` && method === 'GET') return json(S.reviews[0]);
    if (sub === `/reviews/${REVIEW_ID}/diff` && method === 'GET') return json({ changes: [{ path: 'src/main.rs', action: 'modified', patch: '@@ -1 +1 @@\n-old\n+new' }] });
    if (sub === `/reviews/${REVIEW_ID}/comments` && method === 'GET') return json({ comments: S.comments });
    if (sub === `/reviews/${REVIEW_ID}/snapshots` && method === 'GET') return json({ snapshots: [] });
    if (sub === '/tags' && method === 'GET') return json({ repo_id: rid, tags: [{ repo_id: rid, name: 'v1.0.0', target_rev: TIP_MAIN, message: 'First release', created_at: '2026-12-03T10:40:00Z' }] });
    if (sub === '/releases' && method === 'GET') return json({ repo_id: rid, releases: [{ release_id: 'rel_1', repo_id: rid, tag_name: 'v1.0.0', title: 'v1.0.0 Launch', notes: 'Initial release', prerelease: false, created_at: '2026-12-03T10:45:00Z', assets: [] }] });
    if (sub === '/rulesets' && method === 'GET') return json({ repo_id: rid, rulesets: [{ ruleset_id: 'rs_1', repo_id: rid, pattern: 'main', require_approvals: 1, require_codeowners: true, require_gate_checks: true, require_audit_pass: false, block_force_push: true, exclusive_lock_globs: ['**/*.uasset', '**/*.umap'] }] });
    if (sub === '/search' && method === 'GET') return json({ query: u.searchParams.get('q') || '', index_status: 'ready', took_ms: 3, total: 1, hits: [{ repo_id: rid, repo_name: 'runner-pilot', rev: TIP_MAIN, path: 'src/main.rs', kind: 'code', line: 2, snippet: 'println!("hello depot");' }], next_cursor: null });
    if (sub === '/insights' && method === 'GET') {
      return json({
        repo_id: rid,
        window: u.searchParams.get('window') || '30d',
        file_count: 3,
        logical_bytes: 52428910,
        dedup_chunk_count: 14,
        stored_bytes: 38000000,
        do_sqlite_bytes: 16384,
        do_sqlite_pct: 1.2,
        review_latency_p50_ms: 120000,
        review_latency_p95_ms: 360000,
        open_reviews: 1,
        merged_reviews: 0,
        active_locks: 1,
        stale_locks: [],
        pulse: [{ day: '2026-12-03', pushes: 2, reviews_opened: 1, reviews_merged: 0, locks_acquired: 1 }],
        top_contributors: [{ actor: USER.id, events: 2 }],
        top_churn_paths: [{ path: 'src/main.rs', touches: 2 }],
        languages: [{ name: 'Rust', bytes: 42, files: 1, pct: 60 }, { name: 'Markdown', bytes: 68, files: 1, pct: 40 }],
        assets: [{ name: 'Unreal Map (.umap)', bytes: 52428800, files: 1, pct: 100 }],
        rule_noise: [],
      });
    }
    return json({ error: 'not_found', message: 'not found' }, 404);
  }
  return json({ success: true });
};
p.on('request', answer);

const settle = (ms = 350) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => {
  if (!process.env.SHOT) return;
  await p.waitForFunction(() => !document.documentElement.classList.contains('xp-wait'), { timeout: 6000 }).catch(() => {});
  await settle(450);
  const f = path.join(repo, 'scratchpad', 'depot-host-' + name + '.png');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  await p.screenshot({ path: f });
  console.log('SHOT', f);
};

try {
  await p.goto(HOST + `/w/${WS}/repos`, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('[data-testid="depot-shell"]', { timeout: 15000 }).catch(async (err) => {
    const diag = await p.evaluate(() => ({
      htmlClass: document.documentElement.className,
      product: document.documentElement.dataset.product,
      hasUi: !!window.XenoDepotUi,
      hasDepot: !!window.XENO_DEPOT,
      depotState: window.XENO_DEPOT?.state?.(),
      hasSdk: !!window.XenoDepotSdk,
      mainHtml: document.querySelector('#main')?.innerHTML?.slice(0, 600),
      xwState: window.XW?.S,
    }));
    console.error('DIAG:', JSON.stringify(diag, null, 2));
    console.error('ERRS:', errs);
    throw err;
  });
  await p.waitForFunction(() => document.body.innerText.includes('runner-pilot'), { timeout: 15000 });

  const coreScripts = [...scripts].filter((s) => !s.startsWith('depot-ui/assets/'));
  const want = new Set(PRODUCT_SCRIPTS.depot);
  ok(coreScripts.every((s) => want.has(s)) && coreScripts.includes('depot-ui/depot-ui.entry.js'), `Depot host loads depot-ui.entry.js and only Depot scripts (${coreScripts.length})`);
  ok(S.tokens === 1 && S.csrfSent, `token route called once with CSRF header (${S.tokens}, ${S.csrfSent})`);
  ok([...S.bearers].every((b) => /^Bearer tok-\d+$/.test(b)) && S.bearers.size >= 1, 'every Depot API call sent Bearer token');
  ok(await p.evaluate(() => !(JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage })).includes('tok-')), 'token is never written to storage');
  ok(await p.evaluate(() => {
    const pv = document.querySelector('#panel > .pv');
    return !!pv && pv.innerText.includes('runner-pilot') && !pv.innerText.includes('No Depot work yet');
  }), 'workspace sidebar rail populated with live Depot repositories');
  await shot('01-list-1920');

  // Keyboard guard: Ctrl+K opens EXACTLY 1 Depot command palette (workspace #palette stays closed)
  await p.keyboard.down('Control');
  await p.keyboard.press('KeyK');
  await p.keyboard.up('Control');
  await p.waitForSelector('[data-testid="depot-command-palette"]', { timeout: 5000 });
  const kGuard = await p.evaluate(() => ({
    depotDialogs: document.querySelectorAll('[data-testid="depot-command-palette"]').length,
    wsPaletteOpen: !!document.querySelector('#palette.on'),
  }));
  ok(kGuard.depotDialogs === 1 && !kGuard.wsPaletteOpen, `Ctrl+K opens exactly 1 Depot command palette (depot=${kGuard.depotDialogs}, wsPalette=${kGuard.wsPaletteOpen})`);
  await p.keyboard.press('Escape');
  await settle(150);

  // Keyboard guard: ? opens EXACTLY 1 Depot shortcuts modal (workspace #kbsheet stays closed)
  await p.keyboard.press('?');
  await p.waitForSelector('[data-testid="depot-shortcuts-modal"]', { timeout: 5000 });
  const qGuard = await p.evaluate(() => ({
    depotModals: document.querySelectorAll('[data-testid="depot-shortcuts-modal"]').length,
    wsSheetOpen: !!document.querySelector('#kbsheet.on'),
  }));
  ok(qGuard.depotModals === 1 && !qGuard.wsSheetOpen, `? opens exactly 1 Depot shortcuts modal (depot=${qGuard.depotModals}, wsSheet=${qGuard.wsSheetOpen})`);
  await p.keyboard.press('Escape');
  await settle(150);

  // Navigate to Repo Home & verify rendered React 19 UI + README
  await p.goto(HOST + `/w/${WS}/repos/${REPO}`, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('[data-testid="active-repo-name"]', { timeout: 15000 });
  await p.waitForFunction(() => document.body.innerText.includes('Runner Pilot'), { timeout: 15000 }).catch(async (err) => {
    console.error('HOME_TEXT:', await p.evaluate(() => document.body.innerText));
    console.error('ERRS:', errs);
    throw err;
  });
  ok(await p.evaluate(() => document.querySelector('[data-testid="active-repo-name"]')?.innerText.includes('runner-pilot')), 'Repo Home renders active-repo-name and README');
  await shot('02-home-1920');

  // 390x844 mobile zero-horizontal-overflow check
  await p.setViewport({ width: 390, height: 844 });
  await settle(300);
  const mobileOverflow = await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  ok(mobileOverflow, '390x844 mobile viewport has zero horizontal overflow');
  await shot('02-home-390');
  await p.setViewport({ width: 1920, height: 1080 });

  // Verify all Design 0006 + additive routes cold-load HTTP 200 with [data-testid="depot-shell"]
  const routes = [
    `/w/${WS}/repos/${REPO}/tree/${TIP_MAIN}/Content`,
    `/w/${WS}/repos/${REPO}/blob/${TIP_MAIN}/src/main.rs`,
    `/w/${WS}/repos/${REPO}/revs`,
    `/w/${WS}/repos/${REPO}/revs/${TIP_MAIN}`,
    `/w/${WS}/repos/${REPO}/revs/${TIP_MAIN}/checks`,
    `/w/${WS}/repos/${REPO}/locks`,
    `/w/${WS}/repos/${REPO}/reviews`,
    `/w/${WS}/repos/${REPO}/reviews/${REVIEW_ID}`,
    `/w/${WS}/repos/${REPO}/branches`,
    `/w/${WS}/repos/${REPO}/tags`,
    `/w/${WS}/repos/${REPO}/releases`,
    `/w/${WS}/repos/${REPO}/insights?window=30d`,
    `/w/${WS}/repos/${REPO}/search?q=depot`,
    `/w/${WS}/repos/${REPO}/settings/rules`,
    `/w/${WS}/repos/${REPO}/compare/${PREV_REV}...${TIP_MAIN}`,
    `/w/${WS}/search?q=pilot`,
    `/w/${WS}/insights?window=30d`,
  ];
  let routeFails = [];
  for (const r of routes) {
    const resp = await p.goto(HOST + r, { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('[data-testid="depot-shell"]', { timeout: 15000 });
    await settle(150);
    if (!resp || resp.status() !== 200) routeFails.push(`${r} (${resp?.status()})`);
    if (r.endsWith(`/reviews/${REVIEW_ID}`)) await shot('03-review-1920');
  }
  ok(routeFails.length === 0, `all ${routes.length} Design 0006 + additive routes cold-load HTTP 200 (${routeFails.join(', ')})`);
  ok(S.tasksSummaryCalls >= 1, `POST /api/depot/tasks-summary invoked on review detail (${S.tasksSummaryCalls})`);

  // Lifecycle invariant: unmount() cleanly tears down React root
  const unmounted = await p.evaluate(() => {
    window.XENO_DEPOT.unmount();
    const root = document.querySelector('#xeno-depot-root');
    return !window.XENO_DEPOT.state().mounted && (!root || root.children.length === 0);
  });
  ok(unmounted, 'window.XENO_DEPOT.unmount() tears down React root with zero leftover nodes');

  // Closed door (403) renders closed message cleanly
  S.door = false;
  const fresh = await br.newPage();
  await fresh.setRequestInterception(true);
  fresh.on('request', answer);
  fresh.on('pageerror', (e) => errs.push('fresh pageerror: ' + e.message));
  await fresh.goto(HOST + `/w/${WS}/repos`, { waitUntil: 'domcontentloaded' });
  await fresh.waitForSelector('[data-dp-closed="1"]', { timeout: 15000 });
  ok(await fresh.evaluate(() => document.body.innerText.includes('XENO staff only')), 'closed door (403) shows its own message');
  await fresh.close();

  ok(errs.length === 0, `zero page/console errors (${errs.join(' | ')})`);
} finally {
  await br.close();
  await server.close();
}
console.log(failed ? `depot-host: ${failed} failed` : 'depot-host: all passed');
process.exit(failed ? 1 : 0);
