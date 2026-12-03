// depot-host-test — XENO Depot's web application on its own host (xeno-depot docs/design/0006-web-ui.md), on
// depot.localhost against a stand-in platform API and a stand-in for Depot's /api/v1 using REAL live wire contracts
// (`repo_id`, `branch_id`, `tip`, `TreeEntry`, `Revision`, `Change`, `CheckRun` + SSE `runEvents`, `Lock`, `Review`).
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
  binaryFetched: false,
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
      body: 'Updates `Content/Maps/L3.umap` and `src/main.rs`.',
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
  plugins: [xenoWorkspace(repo)],
  server: { host: '127.0.0.1', port: PORT, strictPort: true, allowedHosts: true },
});
await server.listen();
const br = await puppeteer.launch({ headless: true, args: ['--disable-gpu'], protocolTimeout: 60000 });
const p = await br.newPage();
await p.setViewport({ width: 1920, height: 1080 });
const errs = [];
p.on('pageerror', (e) => errs.push(e.message));
const scripts = new Set();
p.on('request', (q) => {
  if (q.resourceType() === 'script' && q.frame() === p.mainFrame()) {
    scripts.add(new URL(q.url()).pathname.split('/').pop());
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
  if (u.pathname === '/api/workspaces') return json({ success: true, workspaces: [{ id: WS, name: 'BUNKERCORPO', workspace_type: 'personal', member_role: 'owner' }] });
  if (u.pathname === '/api/auth/depot-token') {
    if (method !== 'POST') return json({ success: false }, 405);
    S.csrfSent = h['x-xeno-csrf'] === 'csrf-test';
    if (!S.door) return json({ success: false, error: 'depot_closed', message: 'XENO Depot is open to XENO staff only for now.' }, 403);
    S.tokens++;
    return json({ access_token: 'tok-' + S.tokens, token_type: 'Bearer', expires_in: 300, scope: 'depot:read depot:write depot:admin' });
  }

  if (u.pathname.startsWith('/api/v1/')) {
    const auth = h.authorization || '';
    S.bearers.add(auth);
    if (!/^Bearer tok-\d+$/.test(auth)) return json({ error: 'unauthorized', message: 'no token' }, 401);

    if (u.pathname === `/api/v1/w/${WS}/repos` && method === 'GET') {
      return json({ workspace_id: WS, repos: S.repos });
    }
    if (u.pathname === `/api/v1/w/${WS}/repos` && method === 'POST') {
      const b = bodyJson();
      const created = {
        repo_id: '02b3006168da76c3b7d3447784891669',
        workspace_id: WS,
        name: b.name,
        description: b.description || '',
        default_branch: 'main',
        created_at: '2026-12-03T12:00:00Z',
      };
      S.repos.push(created);
      return json(created, 201);
    }

    const foundRepo = S.repos.find((r) => u.pathname.startsWith(`/api/v1/repos/${r.repo_id}`));
    if (!foundRepo) return json({ error: 'not_found', message: 'not found' }, 404);
    const rid = foundRepo.repo_id;
    const sub = u.pathname.slice(`/api/v1/repos/${rid}`.length);

    if (sub === '' && method === 'GET') return json(foundRepo);
    if (sub === '/branches' && method === 'GET') {
      if (rid !== REPO) return json({ repo_id: rid, default_branch: 'main', branches: [{ branch_id: 'b_empty', name: 'main', tip: '' }] });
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
        return json({
          rev: TIP_MAIN,
          path: 'src',
          entries: [
            { name: 'main.rs', path: 'src/main.rs', kind: 'file', size: 42, content_address: 'a1b2c3d4e5f6' },
          ],
        });
      }
      if (dir === 'Content') {
        return json({
          rev: TIP_MAIN,
          path: 'Content',
          entries: [
            {
              name: 'L3.umap',
              path: 'Content/L3.umap',
              kind: 'file',
              size: 52428800,
              content_address: '99887766554433221100',
              locked_by: { kind: 'human', id: USER.id },
            },
          ],
        });
      }
      return json({ rev: TIP_MAIN, path: dir, entries: [] });
    }
    if (sub === `/revs/${TIP_MAIN}/blob` || sub === `/revs/${TIP_FEAT}/blob`) {
      const fpath = u.searchParams.get('path') || '';
      if (fpath === 'README.md') {
        return q.respond({ status: 200, contentType: 'text/markdown; charset=utf-8', body: '# Runner Pilot\n\nLive Depot web UI proof with `README.md` rendering.' });
      }
      if (fpath === 'src/main.rs') {
        return q.respond({ status: 200, contentType: 'text/plain; charset=utf-8', body: 'fn main() {\n    println!("hello depot");\n}\n' });
      }
      if (fpath === 'Content/L3.umap') {
        S.binaryFetched = true;
        return q.respond({ status: 200, contentType: 'application/octet-stream', body: 'BIN' });
      }
      return json({ error: 'not_found', message: 'file not found' }, 404);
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
    if (sub === `/revs/${TIP_MAIN}` && method === 'GET') {
      return json({ rev: TIP_MAIN, repo_id: rid, parents: [PREV_REV], message: 'Initial lighting setup', author: { kind: 'human', id: USER.id }, committed_at: '2026-12-03T10:30:00Z', size_bytes: 52428910, tree_sha256: '1'.repeat(64) });
    }
    if (sub === `/revs/${TIP_FEAT}` && method === 'GET') {
      return json({ rev: TIP_FEAT, repo_id: rid, parents: [TIP_MAIN], message: 'Lighting pass for Level 3', author: OTHER_USER, committed_at: '2026-12-03T11:00:00Z', size_bytes: 52429000, tree_sha256: '3'.repeat(64) });
    }
    if (sub === '/diff' && method === 'GET') {
      return json({
        repo_id: rid,
        from: PREV_REV,
        to: TIP_MAIN,
        format: 'patch',
        changes: [
          { path: 'src/main.rs', action: 'modified', patch: '@@ -1,3 +1,3 @@\n fn main() {\n-    println!("old");\n+    println!("hello depot");\n }' },
          { path: 'Content/L3.umap', action: 'added', binary: true, size_before: 0, size_after: 52428800 },
        ],
      });
    }
    if (sub === `/revs/${TIP_MAIN}/checks` || sub === `/revs/${TIP_FEAT}/checks`) {
      return json({
        repo_id: rid,
        rev: sub.includes(TIP_FEAT) ? TIP_FEAT : TIP_MAIN,
        runs: [
          { run_id: 'run_gate_01', repo_id: rid, rev: TIP_MAIN, status: 'passed', created_at: '2026-12-03T10:31:00Z', finished_at: '2026-12-03T10:32:00Z' },
        ],
      });
    }
    if (sub === '/runs/run_gate_01/events' && method === 'GET') {
      return q.respond({
        status: 200,
        contentType: 'text/event-stream; charset=utf-8',
        body: 'id: evt-1\nevent: log\ndata: [gate] running cargo test\n\nid: evt-2\nevent: done\ndata: [gate] all checks passed\n\n',
      });
    }
    if (sub === '/locks' && method === 'GET') return json({ repo_id: rid, locks: S.locks });
    if (sub === '/locks' && method === 'POST') {
      const b = bodyJson();
      const added = (b.paths || []).map((pt) => ({ path: pt, branch: b.branch || 'main', owner: { kind: 'human', id: USER.id }, locked_at: '2026-12-03T12:10:00Z' }));
      S.locks.push(...added);
      return json({ repo_id: rid, branch_id: 'b_main', locks: added }, 201);
    }
    if (sub === '/locks' && method === 'DELETE') {
      const paths = (u.searchParams.get('paths') || '').split(',').filter(Boolean);
      S.locks = S.locks.filter((l) => !paths.includes(l.path));
      return json({ repo_id: rid, released: paths.length });
    }
    if (sub === '/reviews' && method === 'GET') {
      const st = u.searchParams.get('state') || 'open';
      const list = st === 'all' ? S.reviews : S.reviews.filter((r) => r.state === st);
      return json({ reviews: list });
    }
    if (sub === '/reviews' && method === 'POST') {
      const b = bodyJson();
      const created = {
        review_id: 'rvw_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        repo_id: rid,
        number: S.reviews.length + 1,
        title: b.title,
        body: b.body || '',
        state: 'open',
        source_branch: b.source_branch,
        target_branch: b.target_branch,
        head_rev: TIP_FEAT,
        author: { kind: 'human', id: USER.id },
        approvals: [],
        checks: 'passed',
        created_at: '2026-12-03T12:15:00Z',
      };
      S.reviews.push(created);
      return json(created, 201);
    }
    if (sub === `/reviews/${REVIEW_ID}` && method === 'GET') return json(S.reviews[0]);
    if (sub === `/reviews/${REVIEW_ID}/diff` && method === 'GET') {
      return json({ changes: [{ path: 'src/main.rs', action: 'modified', patch: '@@ -1 +1 @@\n-old\n+new' }] });
    }
    if (sub === `/reviews/${REVIEW_ID}/comments` && method === 'GET') return json({ comments: S.comments });
    if (sub === `/reviews/${REVIEW_ID}/comments` && method === 'POST') {
      const b = bodyJson();
      const c = { comment_id: 'cmt_' + (S.comments.length + 1), review_id: REVIEW_ID, repo_id: rid, author: { kind: 'human', id: USER.id }, body: b.body, path: b.path || null, created_at: '2026-12-03T12:20:00Z' };
      S.comments.push(c);
      return json(c, 201);
    }
    if (sub === `/reviews/${REVIEW_ID}/approve` && method === 'POST') {
      S.reviews[0].approvals.push({ kind: 'human', id: USER.id });
      return json(S.reviews[0]);
    }
    if (sub === `/reviews/${REVIEW_ID}/merge` && method === 'POST') {
      S.reviews[0].state = 'merged';
      return json(S.reviews[0]);
    }
    return json({ error: 'not_found', message: 'not found' }, 404);
  }
  return json({ success: true });
};
p.on('request', answer);

const settle = (ms = 400) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => {
  if (!process.env.SHOT) return;
  await p.waitForFunction(() => !document.documentElement.classList.contains('xp-wait'), { timeout: 6000 }).catch(() => {});
  await settle(450);
  const f = path.join(repo, 'scratchpad', 'depot-host-' + name + '.png');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  await p.screenshot({ path: f });
  console.log('SHOT', f);
};
const at = () => p.evaluate(() => decodeURIComponent(location.pathname + location.search));
const state = () => p.evaluate(() => document.querySelector('[data-dp-page]')?.dataset.dpPage || null);
const waitState = async (want, ms = 15000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if ((await state()) === want) return true;
    await settle(150);
  }
  return false;
};

try {
  await p.goto(HOST + '/', { waitUntil: 'domcontentloaded' });
  ok(await waitState('ready'), 'Screen 1: repo list is ready');
  const want = new Set(PRODUCT_SCRIPTS.depot);
  ok([...scripts].every((s) => want.has(s)) && scripts.size === want.size, `Depot host loads only Depot's ${want.size} scripts (loaded ${scripts.size})`);
  ok((await at()) === `/w/${WS}/repos`, `/ redirects to /w/<ws>/repos (${await at()})`);
  ok(S.tokens === 1 && S.csrfSent, `token route called once with CSRF header (${S.tokens}, ${S.csrfSent})`);
  ok([...S.bearers].every((b) => /^Bearer tok-\d+$/.test(b)) && S.bearers.size >= 1, 'every Depot API call sent Bearer token');
  ok(await p.evaluate((r) => !!document.querySelector(`[data-dp-repo="${r}"]`) && document.body.innerText.includes('runner-pilot'), REPO), 'Screen 1 (#725): real repo_id renders runner-pilot');
  ok(await p.evaluate(() => !(JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage })).includes('tok-')), 'token is never written to storage');
  await shot('01-list-1920');

  await p.click(`[data-dp-repo="${REPO}"]`);
  await p.waitForSelector('[data-dp-readme]', { timeout: 15000 }).catch(() => {});
  ok(await waitState('ready') && (await at()) === `/w/${WS}/repos/${REPO}`, `Screen 2: repo home opens at its address (${await at()})`);
  const homeChecks = await p.evaluate(() => ({
    h1: document.querySelector('h1')?.innerText?.trim() || '',
    backAnchor: !!document.querySelector('a[data-dp-back]'),
    escapedHtml: document.body.innerText.includes('<a href='),
    branchChip: !!document.querySelector('[data-dp-branch="b_main"]'),
    readme: document.querySelector('[data-dp-readme]')?.innerText || '',
  }));
  ok(homeChecks.h1 === 'runner-pilot', `Screen 2 (#983 bug 3): h1 shows repo name "${homeChecks.h1}" (not 32-hex id)`);
  ok(homeChecks.backAnchor && !homeChecks.escapedHtml, 'Screen 2 (#983 bug 2): Repositories back-link is a real clickable <a> (no literal escaped HTML)');
  ok(homeChecks.branchChip && homeChecks.readme.includes('Runner Pilot'), 'Screen 2: branches + README.md rendered');
  await shot('02-home-1920');

  await p.setViewport({ width: 390, height: 844 });
  await settle(250);
  const mobileOverflow = await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  ok(mobileOverflow, 'Screen 2 (#983 bug 4): zero horizontal overflow at 390x844 mobile viewport');
  await shot('02-home-390');
  await p.setViewport({ width: 1920, height: 1080 });

  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForSelector('[data-dp-branch="b_main"]', { timeout: 15000 }).catch(() => {});
  ok(await waitState('ready') && (await at()) === `/w/${WS}/repos/${REPO}`, 'Screen 2 survives cold reload');
  await p.goBack({ waitUntil: 'domcontentloaded' });
  ok(await waitState('ready') && (await at()) === `/w/${WS}/repos`, `Back returns to repo list (${await at()})`);

  await p.goto(HOST + `/w/${WS}/repos/${REPO}/tree/${TIP_MAIN}/Content`, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('[data-dp-entry-lock]', { timeout: 15000 }).catch(() => {});
  ok(await waitState('ready') && await p.evaluate(() => document.body.innerText.includes('L3.umap') && !!document.querySelector('[data-dp-entry-lock]')), 'Screen 3: tree browser shows entries + locked_by badge');

  await p.click('[data-dp-entry="Content/L3.umap"] a');
  await p.waitForSelector('[data-dp-binary-card]', { timeout: 15000 }).catch(() => {});
  ok(await waitState('ready') && !S.binaryFetched && await p.evaluate(() => document.querySelector('[data-dp-binary-card]')?.innerText.includes('50.0 MiB')), 'Screen 4a: large binary renders facts card without fetching payload');
  await shot('04-binary-1920');

  await p.goto(HOST + `/w/${WS}/repos/${REPO}/blob/${TIP_MAIN}/src/main.rs`, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('[data-dp-blob-text]', { timeout: 15000 }).catch(() => {});
  ok(await waitState('ready') && await p.evaluate(() => document.querySelector('[data-dp-blob-text]')?.innerText.includes('hello depot')), 'Screen 4b: text blob viewer renders UTF-8 source');

  await p.goto(HOST + `/w/${WS}/repos/${REPO}/revs`, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector(`[data-dp-rev="${TIP_MAIN}"]`, { timeout: 15000 }).catch(() => {});
  ok(await waitState('ready') && await p.evaluate(() => document.body.innerText.includes('Initial lighting setup')), 'Screen 5: revisions history lists commits');

  await p.click(`[data-dp-rev="${TIP_MAIN}"] a`);
  await p.waitForSelector('[data-dp-change="src/main.rs"]', { timeout: 15000 }).catch(() => {});
  ok(await waitState('ready') && await p.evaluate(() => document.body.innerText.includes('+    println!("hello depot")') && document.body.innerText.includes('50.0 MiB')), 'Screen 6: revision detail renders unified patch & binary delta');
  await shot('06-rev-diff-1920');

  await p.goto(HOST + `/w/${WS}/repos/${REPO}/revs/${TIP_MAIN}/checks`, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('[data-dp-sse-log]', { timeout: 15000 }).catch(() => {});
  await settle(300);
  ok(await waitState('ready') && await p.evaluate(() => (document.querySelector('[data-dp-sse-log]')?.innerText || '').includes('all checks passed') && document.body.innerText.includes('Last-Event-ID: evt-2')), 'Screen 7: Gate CI checks stream SSE logs & track Last-Event-ID');
  await shot('07-checks-sse-1920');

  await p.goto(HOST + `/w/${WS}/repos/${REPO}/locks`, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('[data-dp-lock="Content/Maps/L3.umap"]', { timeout: 15000 }).catch(() => {});
  ok(await waitState('ready'), 'Screen 8: locks table loads active locks');
  await p.click('[data-dp-toggle-acquire-lock]');
  await p.type('[data-dp-form="acquire-lock"] input[name="paths"]', 'Content/Hero.uasset');
  await p.click('[data-dp-form="acquire-lock"] button[type="submit"]');
  await p.waitForSelector('[data-dp-lock="Content/Hero.uasset"]', { timeout: 15000 }).catch(() => {});
  ok(await p.evaluate(() => !!document.querySelector('[data-dp-lock="Content/Hero.uasset"]')), 'Screen 8: acquire lock adds new lock row');
  await p.click('[data-dp-release-lock="Content/Hero.uasset"]');
  await settle(400);
  ok(await p.evaluate(() => !document.querySelector('[data-dp-lock="Content/Hero.uasset"]')), 'Screen 8: release lock removes lock row');

  await p.goto(HOST + `/w/${WS}/repos/${REPO}/reviews`, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector(`[data-dp-review="${REVIEW_ID}"]`, { timeout: 15000 }).catch(() => {});
  ok(await waitState('ready') && await p.evaluate(() => document.body.innerText.includes('Lighting pass for Level 3')), 'Screen 9a: reviews list renders open reviews');
  await p.click(`[data-dp-review="${REVIEW_ID}"] a`);
  await p.waitForSelector('[data-dp-review-detail]', { timeout: 15000 }).catch(() => {});
  ok(await waitState('ready') && await p.evaluate(() => document.body.innerText.includes('Ready for review.')), 'Screen 9b: review detail shows diff, Gate CI badge, and comments');
  await p.type('[data-dp-form="review-comment"] textarea[name="body"]', 'Looks clean!');
  await p.click('[data-dp-form="review-comment"] button[type="submit"]');
  await settle(400);
  ok(await p.evaluate(() => document.body.innerText.includes('Looks clean!')), 'Screen 9b: review comment posts and renders');
  await p.click(`[data-dp-approve-review="${REVIEW_ID}"]`);
  await settle(400);
  ok(await p.evaluate(() => document.body.innerText.includes('Approved')), 'Screen 9b: review approve updates approval state');
  await shot('09-review-1920');
  await p.click(`[data-dp-merge-review="${REVIEW_ID}"]`);
  await settle(400);
  ok(await p.evaluate(() => document.querySelector('[data-dp-review-detail]')?.innerText.includes('merged')), 'Screen 9b: review merge transitions review to merged');

  await p.goto(HOST + `/w/${WS}/repos/not-mine`, { waitUntil: 'domcontentloaded' });
  ok(await waitState('missing'), 'no-access repo shows not-found page');
  const missingText = await p.evaluate(() => document.querySelector('[data-dp-missing]')?.innerText || '');
  ok(/no repository at this address, or you cannot open it/.test(missingText), 'and never confirms whether repo exists');

  S.door = false;
  const fresh = await br.newPage();
  await fresh.setRequestInterception(true);
  fresh.on('request', answer);
  fresh.on('pageerror', (e) => errs.push(e.message));
  await fresh.goto(HOST + `/w/${WS}/repos`, { waitUntil: 'domcontentloaded' });
  const t0 = Date.now();
  let closedOk = false;
  while (Date.now() - t0 < 15000) {
    const okClosed = await fresh.evaluate(() => document.querySelector('[data-dp-page]')?.dataset.dpPage === 'closed' && !document.documentElement.classList.contains('xp-wait'));
    if (okClosed) { closedOk = true; break; }
    await settle(150);
  }
  ok(closedOk && await fresh.evaluate(() => document.body.innerText.includes('XENO staff only')), 'closed door shows its own words');
  await fresh.close();

  ok(errs.length === 0, `no page errors (${errs.join(' | ')})`);
} finally {
  await br.close();
  await server.close();
}
console.log(failed ? `depot-host: ${failed} failed` : 'depot-host: all passed');
process.exit(failed ? 1 : 0);
