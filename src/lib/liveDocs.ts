/* ──────────────────────────────────────────────────────────────────────
 * Live Cloudflare R2 Markdown Documentation loader.
 *
 * Reads the global docs index and per-product Markdown bundles published by
 * `xeno-product-docs` (`scripts/xeno-docs.mjs`) to:
 *   <UPDATES_ORIGIN>/docs/index.json
 *   <UPDATES_ORIGIN>/docs/products/<slug>/bundle.json
 *
 * Keeps ZERO imports of static `src/content/docs/*.ts` modules so importing
 * `fetchLiveDocsIndex()` on landing pages adds no prose to the entry bundle.
 * All requests use `cache: 'no-cache'` (ETag/revalidation), single-flight
 * deduplication, in-memory session caching, and graceful `null` fallback.
 * ────────────────────────────────────────────────────────────────────── */

import { UPDATES_ORIGIN } from '../config/hosts';
import type { ProductDocs, DocPage, DocRoute } from '../content/docs/_types';

export interface LiveDocsIndexPage {
  slug: string;
  title: string;
  description?: string;
  sectionTitle: string;
}

export interface LiveDocsIndexProduct {
  slug: string;
  productName: string;
  tagline?: string;
  version?: string;
  updated?: string;
  bundleUrl?: string;
  sha256?: string;
  pageCount?: number;
  firstPageSlug?: string;
  pages?: LiveDocsIndexPage[];
}

export interface LiveDocsIndex {
  schemaVersion: number;
  updatedAt: string;
  products: LiveDocsIndexProduct[];
}

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;
const DOCS_ORIGIN = UPDATES_ORIGIN.replace(/\/+$/, '');

let indexCache: LiveDocsIndex | null = null;
let indexInflight: Promise<LiveDocsIndex | null> | null = null;

const bundleCache = new Map<string, ProductDocs | null>();
const bundleInflight = new Map<string, Promise<ProductDocs | null>>();
const listeners = new Set<() => void>();

function notifyListeners(): void {
  for (const fn of listeners) {
    try { fn(); } catch { /* ignore */ }
  }
}

/** Subscribe to live bundle loads (e.g. DocsSearch picking up newly fetched full bodies). */
export function subscribeLiveDocs(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function isValidIndex(data: unknown): data is LiveDocsIndex {
  if (!data || typeof data !== 'object') return false;
  const o = data as Record<string, unknown>;
  return typeof o.schemaVersion === 'number' && Array.isArray(o.products);
}

function isValidBundle(data: unknown, expectedSlug: string): data is ProductDocs {
  if (!data || typeof data !== 'object') return false;
  const o = data as Record<string, unknown>;
  if (typeof o.slug !== 'string' || o.slug !== expectedSlug) return false;
  if (typeof o.productName !== 'string' || !o.productName) return false;
  if (!Array.isArray(o.sections) || o.sections.length === 0) return false;
  return o.sections.every((s) => {
    if (!s || typeof s !== 'object') return false;
    const sec = s as Record<string, unknown>;
    return typeof sec.title === 'string' && Array.isArray(sec.pages);
  });
}

/** Synchronously read cached live docs index if already fetched this session. */
export function getCachedLiveDocsIndex(): LiveDocsIndex | null {
  return indexCache;
}

/** Synchronously read a cached live product bundle if already fetched this session. */
export function getCachedLiveProductDocs(slug?: string): ProductDocs | null | undefined {
  if (!slug) return undefined;
  return bundleCache.get(slug);
}

/** All live product bundles loaded so far in this session (for full-body search). */
export function getCachedLiveBundles(): ProductDocs[] {
  const out: ProductDocs[] = [];
  for (const b of bundleCache.values()) if (b) out.push(b);
  return out;
}

/** Fetch `<UPDATES_ORIGIN>/docs/index.json` with single-flight deduplication and graceful null fallback. */
export async function fetchLiveDocsIndex(
  fetchImpl: typeof fetch = fetch,
): Promise<LiveDocsIndex | null> {
  if (indexCache) return indexCache;
  if (indexInflight) return indexInflight;
  indexInflight = (async () => {
    try {
      const res = await fetchImpl(`${DOCS_ORIGIN}/docs/index.json`, { cache: 'no-cache' });
      if (!res.ok) return null;
      const parsed: unknown = await res.json();
      if (!isValidIndex(parsed)) return null;
      indexCache = parsed;
      notifyListeners();
      return parsed;
    } catch {
      return null;
    } finally {
      indexInflight = null;
    }
  })();
  return indexInflight;
}

/** Fetch `<UPDATES_ORIGIN>/docs/products/<slug>/bundle.json` with per-slug session cache. */
export async function fetchLiveProductDocs(
  slug?: string,
  fetchImpl: typeof fetch = fetch,
): Promise<ProductDocs | null> {
  if (!slug || !SLUG_RE.test(slug)) return null;
  if (bundleCache.has(slug)) return bundleCache.get(slug) ?? null;
  const inflight = bundleInflight.get(slug);
  if (inflight) return inflight;
  const task = (async () => {
    try {
      const res = await fetchImpl(`${DOCS_ORIGIN}/docs/products/${encodeURIComponent(slug)}/bundle.json`, { cache: 'no-cache' });
      if (res.status === 404) {
        bundleCache.set(slug, null);
        return null;
      }
      if (!res.ok) return null;
      const parsed: unknown = await res.json();
      if (!isValidBundle(parsed, slug)) return null;
      bundleCache.set(slug, parsed);
      notifyListeners();
      return parsed;
    } catch {
      return null;
    } finally {
      bundleInflight.delete(slug);
    }
  })();
  bundleInflight.set(slug, task);
  return task;
}

/** Resolve a page (and its section title) inside any ProductDocs object (static or live). */
export function findDocPage(
  product: ProductDocs,
  pageSlug?: string,
): { page: DocPage; sectionTitle: string } | undefined {
  const target = pageSlug || product.sections[0]?.pages[0]?.slug;
  if (!target) return undefined;
  for (const s of product.sections) {
    const found = s.pages.find((p) => p.slug === target);
    if (found) return { page: found, sectionTitle: s.title };
  }
  return undefined;
}

/** First page of any ProductDocs object (static or live). */
export function firstPageOf(product?: ProductDocs | null): DocPage | undefined {
  return product?.sections?.[0]?.pages?.[0];
}

/** Merge live R2 docs index entries over statically bundled ProductDocs (live wins on slug collision). */
export interface DocsHomeItem {
  slug: string;
  productName: string;
  tagline?: string;
  version?: string;
  updated?: string;
}

export function mergeDocsHomeProducts(
  staticProducts: readonly ProductDocs[],
  liveIndex: LiveDocsIndex | null,
): DocsHomeItem[] {
  const map = new Map<string, DocsHomeItem>();
  for (const p of staticProducts) {
    map.set(p.slug, {
      slug: p.slug,
      productName: p.productName,
      tagline: p.tagline,
      version: p.version,
      updated: p.updated,
    });
  }
  if (liveIndex) {
    for (const lp of liveIndex.products) {
      if (!lp.slug || !lp.productName) continue;
      const prev = map.get(lp.slug);
      map.set(lp.slug, {
        slug: lp.slug,
        productName: lp.productName,
        tagline: lp.tagline ?? prev?.tagline,
        version: lp.version ?? prev?.version,
        updated: lp.updated ?? prev?.updated,
      });
    }
  }
  return [...map.values()];
}

/**
 * Merge static DocRoute[] with live index pages and any loaded live full bundles.
 * Deduplicates by `${productSlug}/${pageSlug}` with full live bundle > live index > static.
 */
export function mergeDocRoutes(
  staticRoutes: readonly DocRoute[],
  liveIndex: LiveDocsIndex | null,
  liveBundles: readonly ProductDocs[] = [],
): DocRoute[] {
  const map = new Map<string, DocRoute>();
  for (const r of staticRoutes) {
    map.set(`${r.productSlug}/${r.pageSlug}`, r);
  }
  if (liveIndex) {
    for (const prod of liveIndex.products) {
      for (const p of prod.pages || []) {
        const key = `${prod.slug}/${p.slug}`;
        const prev = map.get(key);
        map.set(key, {
          productSlug: prod.slug,
          productName: prod.productName,
          sectionTitle: p.sectionTitle || prev?.sectionTitle || 'Documentation',
          pageSlug: p.slug,
          title: p.title,
          description: p.description ?? prev?.description,
          body: prev?.body || p.description || '',
        });
      }
    }
  }
  for (const b of liveBundles) {
    for (const sec of b.sections) {
      for (const p of sec.pages) {
        map.set(`${b.slug}/${p.slug}`, {
          productSlug: b.slug,
          productName: b.productName,
          sectionTitle: sec.title,
          pageSlug: p.slug,
          title: p.title,
          description: p.description,
          body: p.body,
        });
      }
    }
  }
  return [...map.values()];
}

/** Reset caches — strictly for automated tests. */
export function __resetLiveDocsCacheForTests(): void {
  indexCache = null;
  indexInflight = null;
  bundleCache.clear();
  bundleInflight.clear();
}
