import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, ArrowRight, ArrowUpRight } from 'lucide-react';
import Header from '../components/landing-v3/Header';
import Footer from '../components/landing-v3/Footer';
import DocsSearch from '../components/docs/DocsSearch';
import { allDocProducts } from '../content/docs';
import { getProduct } from '../lib/productCatalog';
import { productIcon } from '../lib/productIcons';
import {
  fetchLiveDocsIndex,
  getCachedLiveDocsIndex,
  mergeDocsHomeProducts,
  type LiveDocsIndex,
} from '../lib/liveDocs';

/* /docs — the unified XENOsystem documentation hub.
 * Flat obsidian design system: 4px containers/buttons, 2–3px tags/keycaps,
 * 1px neutral hairlines, zero pills, immediate above-the-fold render (no hidden
 * scroll-reveal delay on the hero). Live R2 docs (`updates.xenostudio.ai/docs/index.json`)
 * merge over statically bundled docs so new products and version bumps appear
 * with zero site rebuild. */

// Shipping/beta products surfaced as "Docs soon" until their bundle lands on R2.
const COMING_SOON = ['storage', 'spawn', 'pixel', 'motion', 'sound', 'canvas', 'comms', 'post'];

const DocsHome: React.FC = () => {
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [liveIndex, setLiveIndex] = useState<LiveDocsIndex | null>(() => getCachedLiveDocsIndex());

  useEffect(() => {
    let cancelled = false;
    fetchLiveDocsIndex().then((idx) => {
      if (!cancelled && idx) setLiveIndex(idx);
    });
    return () => { cancelled = true; };
  }, []);

  const documented = useMemo(
    () => mergeDocsHomeProducts(allDocProducts(), liveIndex),
    [liveIndex],
  );
  const documentedSlugs = useMemo(
    () => new Set(documented.map((p) => p.slug)),
    [documented],
  );

  const liveSlugs = useMemo(
    () => new Set((liveIndex?.products || []).map((p) => p.slug)),
    [liveIndex],
  );

  const categories = useMemo(() => {
    const seen = new Set<string>();
    for (const p of documented) {
      const cat = getProduct(p.slug)?.category || 'Platform';
      seen.add(cat);
    }
    return ['All', ...Array.from(seen)];
  }, [documented]);

  const filteredDocumented = useMemo(() => {
    if (activeCategory === 'All') return documented;
    return documented.filter((p) => (getProduct(p.slug)?.category || 'Platform') === activeCategory);
  }, [documented, activeCategory]);

  const comingSoonProducts = useMemo(
    () =>
      COMING_SOON
        .filter((s) => !documentedSlugs.has(s))
        .map((s) => getProduct(s))
        .filter((p): p is NonNullable<typeof p> => !!p),
    [documentedSlugs],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[#060606] text-white font-['Inter',sans-serif] overflow-x-clip antialiased">
      <Header onGetStarted={() => navigate('/login')} visible={true} />
      <DocsSearch open={searchOpen} onClose={() => setSearchOpen(false)} />

      <main className="flex-1">
        {/* ── Hero band (renders immediately — no opacity-0 scroll gate) ── */}
        <section className="page-gutter relative border-b border-white/[0.07] pt-[clamp(86px,10vh,118px)] pb-[clamp(32px,4.5vh,52px)]">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[340px] bg-[radial-gradient(ellipse_55%_70%_at_50%_-10%,rgba(255,255,255,0.08),transparent_72%)]" />
          <div className="relative mx-auto max-w-[1320px]">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-[700px]">
                <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#827b71]">
                  <span className="h-1.5 w-1.5 rounded-[2px] bg-[#ece7df]" />
                  Documentation
                </div>
                <h1 className="mt-3 text-[clamp(2rem,3.4vw,3.1rem)] font-semibold leading-[1.06] tracking-[-0.025em] text-[#f2f0ec]">
                  XENOsystem docs
                </h1>
                <p className="mt-3 max-w-[600px] text-[15px] leading-[1.6] text-[#948d83]">
                  Guides, architecture notes, and API reference for every XENO app, agent, and runtime — updated live as products ship.
                </p>
              </div>

              <div className="flex w-full flex-col gap-2.5 lg:w-[440px] lg:shrink-0">
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  className="flex w-full items-center justify-between rounded-[4px] border border-white/[0.11] bg-[#0c0d0f] px-3.5 py-3 text-left transition-colors hover:border-white/[0.26] hover:bg-[#111215]"
                >
                  <span className="inline-flex items-center gap-2.5 text-[13.5px] text-[#8d867e]">
                    <Search className="h-4 w-4 text-[#756f66]" />
                    Search the documentation…
                  </span>
                  <kbd className="rounded-[2px] border border-white/[0.12] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10.5px] text-[#827b71]">⌘K</kbd>
                </button>
                <div className="flex items-center justify-between px-0.5 font-mono text-[11px] tabular-nums text-[#69635b]">
                  <span>{documented.length} documented products</span>
                  <span>Live docs index synced</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Product documentation grid ── */}
        <section className="page-gutter py-[clamp(32px,4.5vh,52px)]">
          <div className="mx-auto max-w-[1320px]">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#f2f0ec]">Browse by product</h2>
              </div>
              {categories.length > 2 && (
                <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter documentation by category">
                  {categories.map((cat) => {
                    const active = activeCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveCategory(cat)}
                        className={`rounded-[3px] border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                          active
                            ? 'border-[#f2f0ec] bg-[#f2f0ec] text-[#060606]'
                            : 'border-white/[0.08] bg-[#0c0d0f] text-[#948d83] hover:border-white/[0.18] hover:text-[#ece7df]'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredDocumented.map((p) => {
                const cat = getProduct(p.slug)?.category;
                const isLive = liveSlugs.has(p.slug);
                return (
                  <Link
                    key={p.slug}
                    to={`/docs/${p.slug}`}
                    className="group relative flex flex-col rounded-[4px] border border-white/[0.08] bg-[#0c0d0f] p-5 transition-colors hover:border-white/[0.24] hover:bg-[#111215]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[3px] border border-white/[0.09] bg-[#141518] text-[#ece7df] transition-colors group-hover:border-white/[0.20]">
                          {productIcon(p.slug)}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-[15px] font-semibold tracking-[-0.01em] text-[#f2f0ec]">
                            {p.productName}
                          </div>
                          {cat && (
                            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#69635b]">
                              {cat}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {isLive && (
                          <span className="rounded-[2px] border border-emerald-400/25 bg-emerald-400/[0.06] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-emerald-300/90">
                            Live
                          </span>
                        )}
                        {p.version && (
                          <span className="rounded-[2px] border border-white/[0.09] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10.5px] tabular-nums text-[#9b948a]">
                            v{p.version}
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="mt-3.5 flex-1 text-[13px] leading-[1.6] text-[#948d83]">
                      {p.tagline}
                    </p>

                    <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3">
                      <span className="font-mono text-[11px] tabular-nums text-[#69635b]">
                        {p.updated ? `Updated ${p.updated}` : (p.version ? `v${p.version}` : 'Reference')}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#d8d2ca] transition-colors group-hover:text-white">
                        Read docs
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>

            {/* ── Upcoming product docs ── */}
            {activeCategory === 'All' && comingSoonProducts.length > 0 && (
              <div className="mt-10">
                <div className="mb-3.5 flex items-center justify-between">
                  <h3 className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#756f66]">
                    Additional products
                  </h3>
                  <span className="text-[11.5px] text-[#5d5850]">Published automatically once authored</span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {comingSoonProducts.map((prod) => (
                    <Link
                      key={prod.slug}
                      to={`/product/${prod.slug}`}
                      className="group flex flex-col rounded-[4px] border border-white/[0.06] bg-[#090a0c] p-4 transition-colors hover:border-white/[0.15] hover:bg-[#0e0f12]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="text-[#756f66] transition-colors group-hover:text-[#cdc7be]">
                            {productIcon(prod.slug)}
                          </span>
                          <span className="truncate text-[13.5px] font-medium text-[#cdc7be] group-hover:text-[#f2f0ec]">
                            {prod.name}
                          </span>
                        </div>
                        <span className="shrink-0 rounded-[2px] border border-white/[0.08] px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-wider text-[#69635b]">
                          Soon
                        </span>
                      </div>
                      <p className="mt-2 line-clamp-2 text-[12px] leading-[1.55] text-[#756f66]">
                        {prod.tagline}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ── Quick-start strip ── */}
        <section className="page-gutter border-t border-white/[0.07] py-[clamp(36px,5vh,56px)]">
          <div className="mx-auto max-w-[1320px]">
            <h2 className="mb-5 text-[18px] font-semibold tracking-[-0.015em] text-[#f2f0ec]">Get started</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  num: '01',
                  title: 'Create an account',
                  desc: 'Sign up at xenosystem.ai for your workspace and unified access across XENO products.',
                  href: '/signup',
                },
                {
                  num: '02',
                  title: 'Install Hub',
                  desc: 'The desktop launcher installs, updates, and opens every XENO app with a single sign-in.',
                  href: '/product/hub/download',
                },
                {
                  num: '03',
                  title: 'Use the developer API',
                  desc: 'Create an API key, review usage-based inference billing, and call supported models from your own software.',
                  href: '/api-reference',
                },
                {
                  num: '04',
                  title: 'Connect the CLI',
                  desc: 'Install the Agent CLI, authenticate your workspace, and drive coding agents from your terminal.',
                  href: '/docs/agent-cli',
                },
              ].map((s) => (
                <Link
                  key={s.title}
                  to={s.href}
                  className="group flex flex-col rounded-[4px] border border-white/[0.07] bg-[#0c0d0f] p-4 transition-colors hover:border-white/[0.20] hover:bg-[#111215]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] tabular-nums text-[#69635b]">{s.num}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#5d5850] transition-colors group-hover:text-[#ece7df]" />
                  </div>
                  <div className="mt-3 text-[14px] font-semibold text-[#ece7df]">{s.title}</div>
                  <p className="mt-1.5 text-[12.5px] leading-[1.6] text-[#948d83]">{s.desc}</p>
                </Link>
              ))}
            </div>

            <div className="mt-8 flex flex-col items-start gap-4 rounded-[4px] border border-white/[0.08] bg-[#0c0d0f] px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-[15px] font-semibold text-[#f2f0ec]">Prefer learning by doing?</div>
                <p className="mt-1 text-[13px] text-[#948d83]">Step-by-step tutorials walk you through real projects in every XENO app.</p>
              </div>
              <Link
                to="/learn"
                className="inline-flex shrink-0 items-center gap-2 rounded-[4px] bg-[#f2f0ec] px-4 py-2.5 text-[13px] font-semibold text-[#060606] transition-colors hover:bg-white"
              >
                Browse tutorials <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default DocsHome;
