// The XENO workspace (prototypes/xeno-workspace) on the platform, at /workspace/.
// Dev: served straight from its source folder. Build: copied into dist/workspace.
// It is plain scripts with no build step, so nothing here transforms it. Tests and notes are never served or shipped.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { transformSync } from 'esbuild';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' }; // .txt: licence notices of vendored code (vendor/xterm/LICENSE.txt)
export const shipped = (rel) => { const r = rel.split(path.sep).join('/'); return !r.startsWith('tests/') && !r.startsWith('node_modules/') && !/(^|\/)\./.test(r) && Object.hasOwn(TYPES, path.extname(r)) && !/(^|\/)package(-lock)?\.json$/.test(r); };

// Every local script and stylesheet address in the page gets ?v=<hash of that file's bytes>.
// The file names carry no content hash, and a CDN or browser may keep a .js for hours whatever the
// origin says. A changed file gets a new address, so it is fetched; an unchanged one keeps its address.
// hashOf(name) returns the hash, or null when the file is not shipped. A reference to a missing file fails the build.
export function stampAssets(html, hashOf) {
  let count = 0;
  const out = html.replace(/\b(src|href)="([^"#?:]+\.(?:js|css))"/g, (whole, attr, name) => {
    const h = hashOf(name);
    if (!h) throw new Error('xeno-workspace: index.html refers to ' + name + ', which is not shipped');
    count++; return attr + '="' + name + '?v=' + h + '"';
  });
  return { html: out, count };
}

// A PRODUCT HOST's page (address.js PRODUCT; owner, 2026-11-21: Tasks "full viewport, alone, fast"): the workspace
// page itself, keeping only the scripts that product needs. One source: index.html; this derives the product's page
// from it, in development (the dev server) and in the build (dist/workspace/<product>.html, served by nginx on the
// product's host). A script missing here is a page error on that host, and the product's browser test fails on it.
export const PRODUCT_SCRIPTS = Object.freeze({
  tasks: ['address.js', 'theme-palette.js', 'theme.js', 'mark-loader.js', 'report-client.js', 'report-capture.js', 'report-view.js', 'platform.js', 'keys.js', 'net.js',
    'history-core.js', 'history.js', 'select-core.js', 'select.js', 'drag.js', 'mode-marks.js', 'data.js', 'nav.js', 'xeno-icons.js', 'ctx-menu.js', 'custom-modes.js',
    'pages-data.js', 'platform-work.js', 'pages.js', 'modals.js', 'actions.js', 'visibility.js', 'search.js', 'canvas-timeline.js', 'canvas-director3d.js', 'canvas-tools.js', 'platform-canvas.js', 'platform-tasks.js', 'app.js', 'panel-sel.js'],
  // chat.xenosystem.ai: the chat, its Library and Studio's generation pages (Images), on the same shell core
  chat: ['address.js', 'theme-palette.js', 'theme.js', 'mark-loader.js', 'report-client.js', 'report-capture.js', 'report-view.js', 'platform.js', 'keys.js', 'net.js',
    'history-core.js', 'history.js', 'select-core.js', 'select.js', 'drag.js', 'mode-marks.js', 'data.js', 'nav.js', 'live-chat.js', 'xeno-icons.js', 'ctx-menu.js',
    'library-files.js', 'custom-modes.js', 'pages-data.js', 'platform-work.js', 'platform-library.js', 'platform-generations.js', 'platform-chat.js',
    'pages.js', 'modals.js', 'actions.js', 'visibility.js', 'search.js', 'app.js', 'panel-sel.js'],
  // storage.xenosystem.ai: XENO Storage alone, Drive-like (its uploads, folders, sharing and connected clouds)
  storage: ['address.js', 'theme-palette.js', 'theme.js', 'mark-loader.js', 'report-client.js', 'report-capture.js', 'report-view.js', 'platform.js', 'keys.js', 'net.js',
    'history-core.js', 'history.js', 'select-core.js', 'select.js', 'drag.js', 'mode-marks.js', 'data.js', 'nav.js', 'xeno-icons.js', 'ctx-menu.js', 'custom-modes.js',
    'pages-data.js', 'platform-work.js', 'platform-storage-uploads.js', 'platform-storage.js', 'platform-storage-clouds.js',
    'pages.js', 'modals.js', 'actions.js', 'visibility.js', 'search.js', 'app.js', 'panel-sel.js'],
  // depot.xenosystem.ai: XENO Depot's repositories (xeno-depot design 0006), behind Depot's Worker
  depot: ['address.js', 'theme-palette.js', 'theme.js', 'mark-loader.js', 'report-client.js', 'report-capture.js', 'report-view.js', 'platform.js', 'keys.js', 'net.js',
    'history-core.js', 'history.js', 'select-core.js', 'select.js', 'drag.js', 'mode-marks.js', 'data.js', 'nav.js', 'xeno-icons.js', 'ctx-menu.js', 'custom-modes.js',
    'pages-data.js', 'platform-work.js', 'depot-sdk-api.js', 'depot-ui/depot-ui.entry.js', 'platform-depot.js',
    'pages.js', 'modals.js', 'actions.js', 'visibility.js', 'search.js', 'app.js', 'panel-sel.js'],
  // compute.xenosystem.ai: XENO Compute's native workspace host (Machines, BYO GPU Pool, Rent GPUs, Host Earnings, Usage, Budgets)
  compute: ['address.js', 'theme-palette.js', 'theme.js', 'mark-loader.js', 'report-client.js', 'report-capture.js', 'report-view.js', 'platform.js', 'keys.js', 'net.js',
    'history-core.js', 'history.js', 'select-core.js', 'select.js', 'drag.js', 'mode-marks.js', 'data.js', 'nav.js', 'xeno-icons.js', 'ctx-menu.js', 'custom-modes.js',
    'pages-data.js', 'platform-work.js', 'compute-display-viewer.js', 'platform-compute.js', 'product-onboarding.js', 'compute-onboarding.js',
    'pages.js', 'modals.js', 'actions.js', 'visibility.js', 'search.js', 'app.js', 'panel-sel.js'],
});
/** index.html → the page for one product: the same markup and styles, only that product's scripts */
export function productPage(html, product) {
  const keep = new Set(PRODUCT_SCRIPTS[product] || []);
  if (!keep.size) throw new Error('xeno-workspace: no script list for product ' + product);
  let kept = 0, dropped = 0;
  let out = html.replace(/<script(?:\s+type="module")?\s+src="([^"?#]+)(\?[^"]*)?"><\/script>\n?/g, (whole, name) => { if (keep.has(name)) { kept++; return whole; } dropped++; return ''; });
  if (product !== 'compute') {
    out = out.replace(/<link rel="stylesheet" href="compute\.css(?:\?[^"]*)?">\n?/g, '');
  }
  if (product !== 'depot') {
    out = out.replace(/<link rel="stylesheet" href="depot-ui\/depot-ui\.css(?:\?[^"]*)?">\n?/g, '');
    out = out.replace(/<link rel="stylesheet" href="depot-workspace\.css(?:\?[^"]*)?">\n?/g, '');
  } else {
    // depot.html runs under strict self-only CSP (no external Google Fonts stylesheet)
    out = out.replace(/<link[^>]+href="https:\/\/fonts\.googleapis\.com[^"]*"[^>]*>\n?/g, '');
  }
  // Product hosts do not mount Write/Notes — never prefetch the 524 KB Docs editor on them.
  out = out.replace(/<link[^>]+data-docs-editor[^>]*>(?:<!--[\s\S]*?-->)?\n?/g, '');
  if (kept !== keep.size) throw new Error(`xeno-workspace: ${product} lists ${keep.size} scripts but index.html has ${kept} of them`);
  return { html: out.replace('<html lang="en">', `<html lang="en" data-product="${product}">`), kept, dropped };
}

function walk(dir, base = dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, e.name);
    if (e.isSymbolicLink()) continue;
    if (e.isDirectory()) walk(abs, base, out); else if (e.isFile()) out.push(path.relative(base, abs));
  }
  return out;
}

export function buildWorkspace(rootDir, dest = path.join(rootDir, 'dist', 'workspace')) {
  const src = path.join(rootDir, 'prototypes', 'xeno-workspace');
  if (!fs.existsSync(path.join(src, 'index.html'))) throw new Error('xeno-workspace: ' + src + ' has no index.html, so /workspace would ship empty');
  const files = walk(src).filter(shipped);
  const PREBUNDLED = /(^|\/)(vendor\/|depot-ui\/|docs-editor\.js$|live-client\.js$|shell-terminal\.js$|compute-display-viewer\.js$)|\.min\.(js|css)$/;
  let rawBefore = 0, rawAfter = 0, gzCount = 0;
  const writeGz = (absPath, buf) => {
    if (buf.length < 1024) return;
    const gz = zlib.gzipSync(buf, { level: 9 });
    if (gz.length < buf.length) { fs.writeFileSync(absPath + '.gz', gz); gzCount++; }
  };
  for (const rel of files) {
    const from = path.join(src, rel);
    const to = path.join(dest, rel);
    const posixRel = rel.split(path.sep).join('/');
    fs.mkdirSync(path.dirname(to), { recursive: true });
    const ext = path.extname(rel).toLowerCase();
    if ((ext === '.js' || ext === '.css') && !PREBUNDLED.test(posixRel)) {
      const source = fs.readFileSync(from, 'utf8');
      rawBefore += Buffer.byteLength(source, 'utf8');
      try {
        const loader = ext === '.css' ? 'css' : 'js';
        const min = transformSync(source, { loader, minify: true, target: 'es2022', legalComments: 'none' }).code;
        const buf = Buffer.from(min, 'utf8');
        rawAfter += buf.length;
        fs.writeFileSync(to, buf);
        writeGz(to, buf);
      } catch {
        fs.copyFileSync(from, to);
        const buf = fs.readFileSync(to);
        rawAfter += buf.length;
        writeGz(to, buf);
      }
    } else {
      fs.copyFileSync(from, to);
      if (ext === '.js' || ext === '.css' || ext === '.svg' || ext === '.json') {
        writeGz(to, fs.readFileSync(to));
      }
    }
  }
  const page = path.join(dest, 'index.html');
  const stamped = stampAssets(fs.readFileSync(page, 'utf8'), (name) => { const p = path.join(dest, name); return files.includes(name.split('/').join(path.sep)) && fs.existsSync(p) ? crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').slice(0, 12) : null; });
  if (stamped.count === 0) throw new Error('xeno-workspace: no script or stylesheet address was stamped, so index.html was not recognised');
  fs.writeFileSync(page + '.tmp', stamped.html, 'utf8'); fs.renameSync(page + '.tmp', page);
  writeGz(page, Buffer.from(stamped.html, 'utf8'));
  // each product host's page, from the stamped page, so its scripts keep their ?v=<hash> addresses
  for (const product of Object.keys(PRODUCT_SCRIPTS)) {
    const pp = productPage(stamped.html, product), to = path.join(dest, product + '.html');
    fs.writeFileSync(to + '.tmp', pp.html, 'utf8'); fs.renameSync(to + '.tmp', to);
    writeGz(to, Buffer.from(pp.html, 'utf8'));
    console.log(`xeno-workspace: ${product}.html keeps ${pp.kept} scripts, drops ${pp.dropped}`);
  }
  if (!fs.existsSync(path.join(dest, 'index.html')) || !fs.existsSync(path.join(dest, 'platform.js'))) throw new Error('xeno-workspace: the copy is missing index.html or platform.js');
  console.log(`xeno-workspace: ${files.length} files -> ${path.relative(rootDir, dest)}, ${stamped.count} addresses stamped, minified ${(rawBefore / 1024).toFixed(0)}KB -> ${(rawAfter / 1024).toFixed(0)}KB, ${gzCount} .gz sidecars`);
}

export function xenoWorkspace(rootDir) {
  const src = path.join(rootDir, 'prototypes', 'xeno-workspace');
  let outDir = path.join(rootDir, 'dist'), building = false;
  return {
    name: 'xeno-workspace',
    // Other sessions' worktrees live under the repo. Watching them starves everything else in the process: on 2026-10-31,
    // with 72 of them, puppeteer.launch never returned and every browser test hung with no output.
    config: () => ({ server: { watch: { ignored: ['**/.claude/**', '**/scratchpad/**'] } } }),
    configResolved(config) { outDir = path.resolve(config.root, config.build.outDir); building = config.command === 'build'; },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const u = new URL(req.url || '/', 'http://local');
        if (u.pathname === '/workspace') { res.statusCode = 301; res.setHeader('Location', '/workspace/' + u.search); return res.end(); }
        // a product host (address.js PRODUCT: tasks.localhost here, tasks.xenosystem.ai behind nginx): its own
        // addresses (/, /T-4, /My tasks) are the workspace page, which shows that product alone
        // The chat host's /chat/… is the platform's chat app itself (the frame the chat page shows), never this page.
        const productHost = (/^(tasks|chat|storage|depot|compute)\.localhost(:\d+)?$/i.exec(String(req.headers.host || '')) || [])[1];
        const depotAppPath = productHost && productHost.toLowerCase() === 'depot' && /^\/w\/[^/]+\/(repos|search|insights)(\/|$)/.test(u.pathname);
        if (productHost && !u.pathname.startsWith('/workspace/') && !u.pathname.startsWith('/api/') && (depotAppPath || !/\.[a-z0-9]+$/i.test(u.pathname))
          && !(productHost === 'chat' && /^\/chat(\/|$)/.test(u.pathname))) {
          const page = productPage(fs.readFileSync(path.join(src, 'index.html'), 'utf8'), productHost.toLowerCase()).html;
          res.setHeader('Content-Type', TYPES['.html']); res.setHeader('Cache-Control', 'no-cache'); return res.end(page);
        }
        if (!u.pathname.startsWith('/workspace/')) return next();
        let rel; try { rel = decodeURIComponent(u.pathname.slice('/workspace/'.length)) || 'index.html'; } catch { rel = ''; }
        // an app address (no file extension: /workspace/studio/tasks/T-4) is the workspace itself; a missing FILE stays a 404
        if (rel && !/\.[a-z0-9]+$/i.test(rel)) rel = 'index.html';
        const abs = path.resolve(src, rel);
        if (!rel || !abs.startsWith(src + path.sep) || !shipped(path.relative(src, abs)) || !fs.existsSync(abs) || !fs.statSync(abs).isFile()) { res.statusCode = 404; return res.end('Not found'); }
        res.setHeader('Content-Type', TYPES[path.extname(abs)]); res.setHeader('Cache-Control', 'no-cache');
        fs.createReadStream(abs).pipe(res);
      });
    },
    closeBundle() {
      if (!building || process.env.XENO_SKIP_WORKSPACE_BUILD === '1') return; // the dev server also closes a bundle when it stops; Dockerfile.frontend builds workspace in its own fast stage
      buildWorkspace(rootDir, path.join(outDir, 'workspace'));
    },
  };
}
