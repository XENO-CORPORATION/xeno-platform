// Unit tests for src/lib/liveDocs.ts (zero-redeploy Cloudflare R2 Markdown docs reader).
// Compiled on the fly with esbuild (same pattern as experimental-notice.test.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import os from 'node:os';
import fs from 'node:fs';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmpOut = path.join(os.tmpdir(), `xeno-live-docs-test-${process.pid}.mjs`);
await build({
  entryPoints: [path.join(ROOT, 'src/lib/liveDocs.ts')],
  outfile: tmpOut,
  bundle: true,
  format: 'esm',
  platform: 'neutral',
});
const liveDocs = await import(pathToFileURL(tmpOut).href);

test.after(() => { try { fs.unlinkSync(tmpOut); } catch {} });

test('mergeDocsHomeProducts merges live products over static docs with live winning on slug collision', () => {
  const staticDocs = [
    { slug: 'hub', productName: 'XENO Hub', tagline: 'Old tagline', version: '0.1.0', updated: '2026-08-01', sections: [] },
  ];
  const liveIndex = {
    schemaVersion: 1,
    updatedAt: '2026-12-03T13:56:06Z',
    products: [
      { slug: 'hub', productName: 'XENO Hub', tagline: 'New live tagline', version: '0.9.0', updated: '2026-12-03' },
      { slug: 'compute', productName: 'XENO Compute', tagline: 'Cloud + BYO GPU', version: '0.1.0', updated: '2026-12-03' },
    ],
  };
  const merged = liveDocs.mergeDocsHomeProducts(staticDocs, liveIndex);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].slug, 'hub');
  assert.equal(merged[0].version, '0.9.0');
  assert.equal(merged[0].tagline, 'New live tagline');
  assert.equal(merged[1].slug, 'compute');
  assert.equal(merged[1].productName, 'XENO Compute');
});

test('mergeDocRoutes deduplicates by productSlug/pageSlug with full live bundle > live index > static', () => {
  const staticRoutes = [
    { productSlug: 'hub', productName: 'XENO Hub', sectionTitle: 'Start', pageSlug: 'intro', title: 'Old Intro', description: 'old', body: 'old body' },
  ];
  const liveIndex = {
    schemaVersion: 1,
    updatedAt: '2026-12-03T13:56:06Z',
    products: [
      {
        slug: 'compute',
        productName: 'XENO Compute',
        pages: [{ slug: 'byo-gpu-nodes', title: 'Bring-Your-Own GPU Nodes', description: 'Connect your RTX desktop', sectionTitle: 'Guides' }],
      },
      {
        slug: 'hub',
        productName: 'XENO Hub',
        pages: [{ slug: 'intro', title: 'Live Intro', description: 'live desc', sectionTitle: 'Getting Started' }],
      },
    ],
  };
  const liveBundles = [
    {
      slug: 'compute',
      productName: 'XENO Compute',
      sections: [{ title: 'Guides', pages: [{ slug: 'byo-gpu-nodes', title: 'Bring-Your-Own GPU Nodes', description: 'Connect your RTX desktop', body: 'Full BYO GPU markdown body' }] }],
    },
  ];
  const routes = liveDocs.mergeDocRoutes(staticRoutes, liveIndex, liveBundles);
  assert.equal(routes.length, 2);
  const comp = routes.find((r) => r.productSlug === 'compute' && r.pageSlug === 'byo-gpu-nodes');
  assert.equal(comp.body, 'Full BYO GPU markdown body');
  const hub = routes.find((r) => r.productSlug === 'hub' && r.pageSlug === 'intro');
  assert.equal(hub.title, 'Live Intro');
});

test('fetchLiveDocsIndex & fetchLiveProductDocs cache, deduplicate single-flight, and fall back gracefully on 404/network error', async () => {
  liveDocs.__resetLiveDocsCacheForTests();
  let calls = 0;
  const mockFetch = async (url, init) => {
    calls++;
    assert.equal(init.cache, 'no-cache');
    if (url.endsWith('/docs/index.json')) {
      return { ok: true, status: 200, json: async () => ({ schemaVersion: 1, updatedAt: '2026-12-03T00:00:00Z', products: [{ slug: 'compute', productName: 'XENO Compute' }] }) };
    }
    if (url.endsWith('/docs/products/compute/bundle.json')) {
      return { ok: true, status: 200, json: async () => ({ schemaVersion: 1, slug: 'compute', productName: 'XENO Compute', sections: [{ title: 'Getting Started', pages: [{ slug: 'introduction', title: 'Introduction', body: '# Hi' }] }] }) };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
  const [a, b] = await Promise.all([liveDocs.fetchLiveDocsIndex(mockFetch), liveDocs.fetchLiveDocsIndex(mockFetch)]);
  assert.equal(calls, 1, 'single-flight deduplicates concurrent index fetches');
  assert.equal(a.products[0].slug, 'compute');
  assert.equal(b.products[0].slug, 'compute');

  const bundle = await liveDocs.fetchLiveProductDocs('compute', mockFetch);
  assert.equal(bundle.slug, 'compute');
  assert.equal(liveDocs.findDocPage(bundle, 'introduction').page.title, 'Introduction');

  const missing = await liveDocs.fetchLiveProductDocs('does-not-exist', mockFetch);
  assert.equal(missing, null);
  const badSlug = await liveDocs.fetchLiveProductDocs('../evil', mockFetch);
  assert.equal(badSlug, null);

  liveDocs.__resetLiveDocsCacheForTests();
  const netErr = await liveDocs.fetchLiveDocsIndex(async () => { throw new Error('offline'); });
  assert.equal(netErr, null);
});
