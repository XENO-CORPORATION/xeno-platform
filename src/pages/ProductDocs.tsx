import React, { useEffect, useState } from 'react';
import { useParams, Navigate, useNavigate } from 'react-router-dom';
import { getProductDocs } from '../content/docs';
import type { ProductDocs as ProductDocsType } from '../content/docs/_types';
import DocsLayout from '../components/docs/DocsLayout';
import Header from '../components/landing-v3/Header';
import Footer from '../components/landing-v3/Footer';
import {
  fetchLiveProductDocs,
  findDocPage,
  firstPageOf,
  getCachedLiveProductDocs,
} from '../lib/liveDocs';

/* Clean skeleton matching DocsLayout's exact 3-column shell while a live-only R2
 * bundle is loading (prevents a premature redirect flash to /docs). */
const ProductDocsSkeleton: React.FC = () => {
  const navigate = useNavigate();
  return (
    <div className="flex min-h-screen flex-col bg-[#060606] text-white font-['Inter',sans-serif] overflow-x-clip antialiased">
      <Header onGetStarted={() => navigate('/login')} visible={true} />
      <div className="mx-auto flex w-full max-w-[1400px] flex-1 gap-8 px-[max(16px,2vw)] pt-[92px]">
        <aside className="hidden w-[250px] shrink-0 lg:block">
          <div className="space-y-3 pt-2">
            <div className="h-4 w-24 rounded-[2px] bg-white/[0.06]" />
            <div className="h-9 w-full rounded-[4px] bg-white/[0.05]" />
            <div className="mt-6 h-3 w-32 rounded-[2px] bg-white/[0.06]" />
            <div className="h-7 w-44 rounded-[3px] bg-white/[0.04]" />
            <div className="h-7 w-36 rounded-[3px] bg-white/[0.04]" />
            <div className="h-7 w-40 rounded-[3px] bg-white/[0.04]" />
          </div>
        </aside>
        <main className="min-w-0 flex-1 pb-20">
          <div className="mx-auto max-w-[820px] space-y-4">
            <div className="h-3.5 w-48 rounded-[2px] bg-white/[0.05]" />
            <div className="h-9 w-80 rounded-[3px] bg-white/[0.07]" />
            <div className="h-4 w-full rounded-[2px] bg-white/[0.04]" />
            <div className="h-4 w-11/12 rounded-[2px] bg-white/[0.04]" />
            <div className="h-4 w-4/5 rounded-[2px] bg-white/[0.04]" />
            <div className="mt-6 h-36 w-full rounded-[4px] bg-white/[0.04]" />
          </div>
        </main>
        <aside className="hidden w-[200px] shrink-0 xl:block" />
      </div>
      <Footer />
    </div>
  );
};

/* /docs/:slug and /docs/:slug/:page — renders a product's documentation.
 * Live R2 bundles (`updates.xenostudio.ai/docs/products/<slug>/bundle.json`) win
 * whenever available; statically bundled `src/content/docs/*.ts` render instantly
 * as a fallback and upgrade seamlessly once the live bundle arrives. */
const ProductDocs: React.FC = () => {
  const { slug, page } = useParams();
  const staticProduct = getProductDocs(slug);
  const cachedLive = getCachedLiveProductDocs(slug);

  const [liveProduct, setLiveProduct] = useState<ProductDocsType | null | undefined>(cachedLive);
  const [liveDone, setLiveDone] = useState<boolean>(cachedLive !== undefined);

  useEffect(() => {
    let cancelled = false;
    const cached = getCachedLiveProductDocs(slug);
    if (cached !== undefined) {
      setLiveProduct(cached);
      setLiveDone(true);
      return;
    }
    setLiveProduct(undefined);
    setLiveDone(false);
    fetchLiveProductDocs(slug).then((bundle) => {
      if (cancelled) return;
      setLiveProduct(bundle);
      setLiveDone(true);
    });
    return () => { cancelled = true; };
  }, [slug]);

  const product = liveProduct || staticProduct;
  if (!product) {
    if (!liveDone) return <ProductDocsSkeleton />;
    return <Navigate to="/docs" replace />;
  }

  const pageSlug = page || firstPageOf(product)?.slug;
  const found = pageSlug ? findDocPage(product, pageSlug) : undefined;
  if (!found) {
    // If we are still waiting on a live bundle upgrade for a statically bundled slug,
    // wait before redirecting in case the requested page was added in R2.
    if (!liveDone) return <ProductDocsSkeleton />;
    const first = firstPageOf(product);
    return first ? <Navigate to={`/docs/${product.slug}/${first.slug}`} replace /> : <Navigate to="/docs" replace />;
  }

  return <DocsLayout product={product} page={found.page} sectionTitle={found.sectionTitle} />;
};

export default ProductDocs;

/* /product/:slug/docs → /docs/:slug (canonical docs live under /docs). */
export const ProductDocsRedirect: React.FC = () => {
  const { slug } = useParams();
  return <Navigate to={`/docs/${slug || ''}`} replace />;
};
