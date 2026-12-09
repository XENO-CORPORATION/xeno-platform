import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath, URL } from 'node:url';

import fs from 'node:fs';
import zlib from 'node:zlib';
import { xenoWorkspace } from './scripts/vite-workspace.mjs';

/** Pre-compress dist/assets/*.{js,css,svg} and dist/home-v21/*.{html,js,css} so nginx gzip_static serves at 0% CPU. */
function gzipStaticAssets() {
  let outDir = 'dist';
  let building = false;
  const compressDir = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { compressDir(full); continue; }
      if (!/\.(js|css|svg|html|json)$/i.test(entry.name)) continue;
      const buf = fs.readFileSync(full);
      if (buf.length < 1024) continue;
      const gz = zlib.gzipSync(buf, { level: 9 });
      if (gz.length < buf.length) fs.writeFileSync(full + '.gz', gz);
    }
  };
  return {
    name: 'xeno-gzip-static',
    configResolved(config: { root: string; build: { outDir: string }; command: string }) {
      outDir = path.resolve(config.root, config.build.outDir);
      building = config.command === 'build';
    },
    closeBundle() {
      if (!building) return;
      compressDir(path.join(outDir, 'assets'));
      compressDir(path.join(outDir, 'home-v21'));
    },
  };
}

/** Path to XENO elements packages (in-repo vendor or sibling repo). */
const localPackages = fileURLToPath(new URL('./packages/', import.meta.url));
const siblingPackages = fileURLToPath(new URL('../xeno-elements/packages/', import.meta.url));
const foundationPackages = fileURLToPath(new URL('../xeno-elements-foundations/packages/', import.meta.url));

const XENO_PACKAGES = fs.existsSync(localPackages)
  ? localPackages
  : fs.existsSync(siblingPackages)
  ? siblingPackages
  : foundationPackages;

const xeno = (p: string) => path.join(XENO_PACKAGES, p);

// Keep the browser on a same-origin `/api` contract in every environment. Local
// qualification can point that proxy at a local backend without exposing a
// backend URL (or any credentials) in the client bundle. The hosted platform
// remains the default so the existing development workflow is unchanged.
const developmentApiTarget = process.env.XENO_DEV_API_TARGET?.trim() || 'https://xenostudio.ai';
if (!/^https?:\/\/[^\s]+$/i.test(developmentApiTarget)) {
  throw new Error('XENO_DEV_API_TARGET must be an absolute http(s) URL');
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), xenoWorkspace(fileURLToPath(new URL('.', import.meta.url))), gzipStaticAssets(),
    // /tools and /tools/<id> are the tool page (nginx does the same in production: default.conf `location ^~ /tools`)
    { name: 'xeno-tools-page', configureServer(server) { server.middlewares.use((req, _res, next) => { if (req.url && /^\/tools(\/[^.?]*)?(\?.*)?$/.test(req.url)) req.url = '/tool-host.html'; next(); }); } }],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // Published @xenosystem/elements, @xenosystem/elements-react, @xenosystem/components,
      // and @xenosystem/blocks resolve directly from node_modules. Only @xenosystem/generate
      // stays aliased to the local helper package while tests reference it.
      '@xenosystem/generate': xeno('generate/src/index.ts'),
    },
    // Two copies of React is the classic failure of linking a package from outside the tree: the
    // library would resolve its own, hooks would break, and the error ("Invalid hook call") points at
    // the library rather than at the wiring. The library keeps React as a peer dependency only; this
    // is the other half of that contract.
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    // @xenosystem/components/auth renders the sign-in page. Found late, it was re-bundled mid-load on a cold dev start and
    // the page ran two Reacts ("Invalid hook call", the sign-up form crashed) until a reload. Dev only (2026-11-03).
    include: ['react', 'react-dom', 'react-router-dom', 'axios', 'lucide-react', '@xenosystem/components/auth'],
  },
  build: {
    chunkSizeWarningLimit: 1200,
    // the tool page (tool-host.html, src/toolHost) is its own entry: XENO tools run there, not in the app bundle
    rollupOptions: {
      input: { main: fileURLToPath(new URL('./index.html', import.meta.url)), toolHost: fileURLToPath(new URL('./tool-host.html', import.meta.url)) },
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (/[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(id)) return 'react-vendor';
          if (/[\\/]node_modules[\\/](katex|rehype-|remark-|unified|micromark|mdast|hast|unist|vfile|parse5|react-syntax-highlighter|refractor|prismjs|highlight\.js)/.test(id)) return 'markdown-highlight';
          if (/[\\/]node_modules[\\/](@tiptap|prosemirror)/.test(id)) return 'tiptap-editor';
          return undefined;
        },
      },
    },
  },
  server: {
    host: true, // Accept connections from any host
    // The elements library is a sibling repo, outside this project root — Vite will not serve files
    // from there unless the directory is explicitly allowed.
    fs: { allow: [fileURLToPath(new URL('.', import.meta.url)), XENO_PACKAGES] },
    allowedHosts: ['.trycloudflare.com', 'localhost', '127.0.0.1'],
    port: 5183,
    strictPort: false,
    hmr: true,
    // Completely disable host checking by removing allowedHosts restriction
    watch: {
      ignored: ['**/node_modules/**', '**/dist/**', '**/build/**', '**/coverage/**'],
    },
    proxy: {
      // Put more specific proxies first
      // Proxy for Piston Runtimes API V2 (Try removing rewrite)
      '/api/piston/runtimes': {
        target: 'https://emkc.org', // Target base domain
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/piston\/runtimes/, '/api/v2/piston/runtimes'), // Rewrite to correct path
        secure: false,
      },
      // Proxy for Piston Execute API V2
      '/api/piston/execute': {
        target: 'https://emkc.org/api/v2/piston',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/piston\/execute/, '/execute'), // More specific rewrite
        secure: false,
      },
      // General /api proxy - points to our backend server
      // Note: File uploads bypass this proxy and go directly to backend due to Vite's 1MB body limit
      '/api': {
        target: process.env.DOCKER_ENV ? 'http://backend:8080' : (process.env.NODE_ENV === 'production' ? 'http://backend:8080' : developmentApiTarget),
        changeOrigin: true,
        secure: false,
        configure: (proxy, options) => {
          proxy.on('error', (err, req, res) => {
            console.log('proxy error', err);
          });
          proxy.on('proxyReq', (proxyReq, req, res) => {
            console.log('Sending Request to the Target:', req.method, req.url);
          });
          proxy.on('proxyRes', (proxyRes, req, res) => {
            console.log('Received Response from the Target:', proxyRes.statusCode, req.url);
          });
        },
      }
    }
  },
});
