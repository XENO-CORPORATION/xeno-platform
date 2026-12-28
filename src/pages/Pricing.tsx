import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import MarketingPage, { Section } from '../components/marketing/MarketingPage';
import { PlanCard } from '../components/onboarding/OnboardingPieces';
import { startCheckout, startTeamCheckout, isAuthed, getBillingConfig, getBillingAvailability, type BillingAvailability, type BillingItem } from '../services/billingService';
import { useSearchParams } from 'react-router-dom';
import CheckoutConsent from '../components/billing/CheckoutConsent';
import {
  PRICING_TIERS,
  formatPrice,
  type PricingTier,
} from '../config/pricing';

type BillingInterval = 'month' | 'year';

const planKey = (plan: string, interval: string = 'month') => `${plan}:${interval}`;

function billingNote(item: BillingItem, currency: string): string {
  const parts = item.interval === 'year'
    ? [`Billed annually at ${formatPrice(item.price, currency)}`]
    : ['Billed monthly'];
  if (item.perSeat) parts.push('per seat');
  parts.push('cancel any time');
  return `${parts.join(' · ')}.`;
}

function foundingPromise(item?: BillingItem, currency = 'eur'): string | undefined {
  if (!item?.founding || !item.becomes) return undefined;
  const then = item.becomes.perMonth ?? item.becomes.price;
  const unit = item.becomes.perMonth != null || item.interval !== 'year' ? '/mo' : '';
  return `${formatPrice(then, currency)}${unit} for everyone who joins later. You keep this price for as long as you stay.`;
}

/** The toggle changes every personal/team card, so its saving claim uses the
 * smallest exact saving in the live catalog. */
function annualSavingFrom(catalog: BillingItem[]): number | null {
  const savings = catalog
    .filter((item) => item.kind === 'subscription' && item.interval === 'year')
    .map((yearly) => {
      const monthly = catalog.find((item) =>
        item.kind === 'subscription' && item.plan === yearly.plan && (item.interval || 'month') === 'month');
      if (!monthly?.price || !yearly.price) return null;
      const yearOfMonths = monthly.price * 12;
      return ((yearOfMonths - yearly.price) * 100) / yearOfMonths;
    })
    .filter((saving): saving is number => typeof saving === 'number' && saving > 0);
  return savings.length ? Math.floor(Math.min(...savings)) : null;
}

/** Shared Stripe Checkout starter: signed-out users go to /auth first, signed-in users
 *  are redirected to Stripe. Reuses the existing billing flow — no new billing surface. */
function useCheckout() {
  const navigate = useNavigate();
  /* A download intent, if the visitor arrived here from a Download button. It
   * rides through Stripe on the session metadata so the WEBHOOK can attribute
   * the purchase — that is the only channel that survives the round trip. */
  const [params] = useSearchParams();
  const downloadIntent = params.get('i');
  const [busyId, setBusyId] = React.useState<string | null>(null);
  /* 🔴 Checkout REFUSES without a recorded consent (fail-closed, server side), so
   * the purchase is staged here until the buyer has actually given it. Jumping
   * straight to Stripe would 400 for every customer. */
  const [pending, setPending] = React.useState<{ itemId: string } | null>(null);
  /* 'unknown' until the config answers, and 'unknown' behaves exactly like
   * today — the button stays live and the server remains the authority. Only a
   * definite 'disabled' changes what the page says. */
  const [availability, setAvailability] = React.useState<BillingAvailability>('unknown');
  React.useEffect(() => {
    let on = true;
    getBillingAvailability().then((v) => { if (on) setAvailability(v); }).catch(() => {});
    return () => { on = false; };
  }, []);
  const start = React.useCallback(
    async (itemId: string) => {
      if (!isAuthed()) {
        /* 🔴 `returnUrl`, NOT `return`. AuthContent.tsx reads `returnUrl`; the
         * old `return` was silently ignored, so every signed-out visitor who
         * clicked a plan CTA authenticated and then never came back to pricing.
         * A dropped parameter on the one page that takes money. */
        const back = downloadIntent
          ? `/pricing?i=${encodeURIComponent(downloadIntent)}`
          : '/pricing';
        navigate(`/login?returnUrl=${encodeURIComponent(back)}`);
        return;
      }
      /* Stage it. The consent dialog calls back with a consent id. */
      setPending({ itemId });
      // On success the browser is redirected to Stripe Checkout.
    },
    [navigate, downloadIntent],
  );
  /* Called by the consent dialog once the buyer has agreed and it is recorded. */
  const proceed = React.useCallback(async (itemId: string, consentId: string) => {
    setPending(null);
    setBusyId(itemId);
    const r = itemId === 'team_seat' || itemId === 'team_annual'
      ? await startTeamCheckout(itemId, { consentId, downloadIntent: downloadIntent || undefined })
      : await startCheckout(itemId, downloadIntent || undefined, consentId);
    if (!r.ok) {
      setBusyId(null);
      toast.error(r.error || 'Could not start checkout');
    }
  }, [downloadIntent]);

  return { start, busyId, availability, downloadIntent, pending, setPending, proceed };
}

const ctaClass = (featured?: boolean) =>
  `mt-6 block rounded-[4px] px-4 py-2.5 text-center text-[13.5px] font-semibold transition-colors ${
    featured
      ? 'bg-[#f2f0ec] text-[#060606] hover:bg-white'
      : 'border border-white/[0.12] text-[#ece7df] hover:border-white/[0.24]'
  }`;

/** A plan's call-to-action: one-click Stripe Checkout for billing plans (Pro/Team),
 *  a plain link for Free (download) / Enterprise (contact). */
/* 🔴 A refused download sends people here. If checkout is off, the honest answer
 * is to say so — not to render a Buy button whose only outcome is a red toast
 * reading "Billing is not configured on this server", which blames our
 * infrastructure for a decision we made and leaves the visitor with nowhere to
 * go. The download gate refuses, points at /pricing, and /pricing has to be a
 * real destination or the whole loop is closed. */
const PlanCTA: React.FC<{ plan: PricingTier; checkout: ReturnType<typeof useCheckout> }> = ({ plan, checkout }) => {
  if (plan.itemId) {
    const busy = checkout.busyId === plan.itemId;
    if (checkout.availability === 'disabled') {
      return (
        <div className="mt-6">
          <div className="w-full cursor-not-allowed rounded-[4px] border border-white/[0.09] px-4 py-2.5 text-center text-[13px] font-semibold text-[#69635b]">
            Not yet purchasable
          </div>
          <p className="mt-2 text-[11px] leading-[1.5] text-[#69635b]">
            Plans aren't on sale yet. Create a free account and you'll be first to know when they open.
          </p>
        </div>
      );
    }
    return (
      <button
        type="button"
        onClick={() => checkout.start(plan.itemId!)}
        disabled={busy}
        className={`${ctaClass(plan.featured)} w-full disabled:opacity-60`}
      >
        {busy ? 'Redirecting…' : plan.cta}
      </button>
    );
  }
  return (
    <Link to={plan.href} className={ctaClass(plan.featured)}>
      {plan.cta}
    </Link>
  );
};

const Pricing: React.FC = () => {
  const checkout = useCheckout();
  const navigate = useNavigate();
  const [billingInterval, setBillingInterval] = React.useState<BillingInterval>('month');

  // Prefer the LIVE catalog price (which mirrors the Stripe Price actually charged) so the
  // advertised price always equals the charged price; fall back to the static value.
  const [offered, setOffered] = React.useState<Record<string, BillingItem>>({});
  const [catalog, setCatalog] = React.useState<BillingItem[]>([]);
  React.useEffect(() => {
    let on = true;
    getBillingConfig().then((cfg) => {
      if (!on) return;
      const plans: Record<string, BillingItem> = {};
      for (const item of cfg.catalog) {
        if (item.kind === 'subscription' && item.plan) plans[planKey(item.plan, item.interval)] = item;
      }
      setOffered(plans);
      setCatalog(cfg.catalog);
    }).catch(() => {});
    return () => { on = false; };
  }, []);

  /* The server offers exactly one Everything generation (founding OR list).
   * Replace the static fallback id and amount with that offered item together,
   * so the button can never advertise one price and submit another SKU. */
  const displayPlans = PRICING_TIERS.map((plan) => {
    const interval = plan.id === 'studio' ? 'month' : billingInterval;
    const livePlan = plan.id === 'free' ? undefined : offered[planKey(plan.id, interval)];
    if (!livePlan) return plan;
    return {
      ...plan,
      itemId: livePlan.id,
      price: livePlan.perMonth ?? livePlan.price,
      currency: livePlan.currency,
      cadence: plan.id === 'team' ? '/seat/mo' : '/mo',
      note: billingNote(livePlan, livePlan.currency),
    } satisfies PricingTier;
  });

  const primaryPlans = displayPlans.filter((plan) => plan.id !== 'studio');
  const studioPlan = displayPlans.find((plan) => plan.id === 'studio')!;
  const displayedItems = Object.fromEntries(displayPlans.map((plan) => [
    plan.id,
    plan.itemId ? catalog.find((item) => item.id === plan.itemId) : undefined,
  ])) as Record<string, BillingItem | undefined>;
  const hasAnnual = catalog.some((item) => item.kind === 'subscription' && item.interval === 'year');
  const annualSaving = annualSavingFrom(catalog);

  const priceLabel = (plan: PricingTier): string => {
    if (plan.price === 'custom') return 'Custom';
    return formatPrice(plan.price, plan.currency);
  };

  const pendingPlan = checkout.pending
    ? displayPlans.find((plan) => plan.itemId === checkout.pending!.itemId)
    : undefined;
  const pendingItem = checkout.pending
    ? catalog.find((item) => item.id === checkout.pending!.itemId)
    : undefined;
  const consentPrice = pendingItem?.interval === 'year'
    ? `${formatPrice(pendingItem.price, pendingItem.currency)}/year (${formatPrice(pendingItem.perMonth ?? pendingItem.price, pendingItem.currency)}/month)`
    : priceLabel(pendingPlan || displayPlans[0]);

  return (
  <>
  {checkout.pending && (
    <CheckoutConsent
      itemId={checkout.pending.itemId}
      planLabel={pendingPlan?.name || 'XENO'}
      priceLabel={consentPrice}
      onCancel={() => checkout.setPending(null)}
      onConsented={(consentId) => void checkout.proceed(checkout.pending!.itemId, consentId)}
    />
  )}
  <MarketingPage
    eyebrow="PRICING"
    title="Open-source XENOsystem. Optional XENO Cloud & Compute."
    subtitle="Run open-source XENOsystem (AGPLv3) free with your own AI subscriptions, storage, and compute — or plug in XENO Cloud and XENO Compute for one unified, all-in-one stack."
    heroAlign="center"
    showHomeLink={false}
    heroActions={(
      <div className="flex flex-col items-center gap-4">
        {hasAnnual && (
          <div
            role="group"
            aria-label="Billing interval"
            className="inline-flex gap-[2px] rounded-[4px] border border-white/[0.09] bg-[#08080a]/90 p-1 shadow-[0_18px_55px_rgba(0,0,0,0.38)] backdrop-blur-xl"
          >
            {([
              { id: 'month' as const, label: 'Monthly' },
              { id: 'year' as const, label: 'Yearly', hint: annualSaving ? `save ${annualSaving}%` : undefined },
            ]).map((option) => {
              const selected = billingInterval === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setBillingInterval(option.id)}
                  className={`rounded-[3px] px-5 py-2.5 text-[12.5px] font-medium transition-all duration-200 ${
                    selected
                      ? 'bg-[#292929] text-white shadow-[0_1px_0_rgba(255,255,255,0.08)_inset]'
                      : 'text-white/40 hover:text-white/70'
                  }`}
                >
                  {option.label}
                  {option.hint && (
                    <span className={`ml-2 text-[10.5px] ${selected ? 'text-white/45' : 'text-white/25'}`}>
                      {option.hint}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
        <div aria-label="Purchase assurances" className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11.5px] text-white/35">
          <span>Cancel any time</span>
          <span aria-hidden="true" className="h-[3px] w-[3px] bg-white/25" />
          <span>Secure checkout</span>
        </div>
      </div>
    )}
    contentMaxWidth={1240}
  >
    <Section className="mx-auto max-w-[1040px]">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {primaryPlans.map((plan) => {
          const item = displayedItems[plan.id];
          const isFree = plan.id === 'free';
          const available = isFree || (checkout.availability !== 'disabled' && (item?.available ?? true));
          return (
            <PlanCard
              key={plan.id}
              label={plan.name}
              price={priceLabel(plan)}
              interval={isFree ? '' : 'month'}
              note={isFree ? 'No card, no expiry.' : (item ? billingNote(item, item.currency) : plan.note)}
              description={plan.line}
              promise={foundingPromise(item, item?.currency)}
              features={plan.features.slice(0, 6)}
              locked={isFree ? PRICING_TIERS.find((tier) => tier.id === 'pro')!.features.slice(0, 6) : []}
              highlighted={plan.featured}
              badge={plan.featured ? 'Most popular' : undefined}
              available={available}
              busy={Boolean(plan.itemId && checkout.busyId === plan.itemId)}
              ctaLabel={plan.cta}
              footerNote={isFree ? 'No card · No expiry' : undefined}
              onSelect={() => isFree ? navigate(plan.href) : checkout.start(plan.itemId!)}
            />
          );
        })}
      </div>

      <div className="mt-7 grid gap-[2px] rounded-[4px] border border-white/[0.08] bg-[#08080a] p-1.5 lg:grid-cols-[minmax(0,1fr)_minmax(360px,0.72fr)]">
        <div className="rounded-[3px] bg-[#161616] px-6 py-5 sm:px-7">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/40">{studioPlan.name}</div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-[32px] font-semibold leading-none tracking-[-0.035em] text-white/85">{priceLabel(studioPlan)}</span>
                <span className="text-[12px] text-white/35">/month</span>
              </div>
            </div>
            <p className="max-w-[420px] text-[13px] leading-relaxed text-white/45">{studioPlan.line}</p>
          </div>
          <p className="mt-4 text-[11.5px] leading-relaxed text-white/30">{studioPlan.note}</p>
        </div>
        <div className="rounded-[3px] bg-[#111111] px-6 py-5">
          <div className="grid gap-x-5 gap-y-2 sm:grid-cols-2">
            {studioPlan.features.map((feature) => (
              <div key={feature} className="flex items-start gap-2 text-[12.5px] leading-snug text-white/60">
                <span className="mt-[7px] h-1 w-1 shrink-0 bg-white/45" />
                {feature}
              </div>
            ))}
          </div>
          <PlanCTA plan={studioPlan} checkout={checkout} />
        </div>
      </div>
    </Section>

    <Section className="mt-[clamp(72px,9vw,120px)] border-t border-white/[0.07] pt-[clamp(64px,8vw,104px)]">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,0.78fr)_minmax(560px,1.22fr)] lg:gap-[clamp(64px,8vw,120px)]">
        <div className="lg:pt-4">
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-[#756f66]">The access boundary</div>
          <h2 className="mt-4 max-w-[520px] text-[clamp(2rem,3.6vw,3.5rem)] font-semibold leading-[1.04] tracking-[-0.045em] text-[#f1ede6]">
            Open-source software, pluggable infrastructure.
          </h2>
          <p className="mt-6 max-w-[520px] text-[14.5px] leading-[1.75] text-[#968f85]">
            XENOsystem is open source under AGPLv3 with zero watermarks or lock-in. Download desktop apps,
            pair your existing AI subscriptions over Personal ACP, connect your own commercial API keys,
            and route storage or compute to your own cloud or local hardware at €0 XENO credits.
          </p>
          <div className="mt-7 flex flex-wrap gap-2" aria-label="Free account assurances">
            {['AGPLv3 Open Source', 'BYO AI, Storage & Compute', 'No watermark · No expiry'].map((item) => (
              <span key={item} className="rounded-[2px] border border-white/[0.09] bg-white/[0.025] px-2.5 py-1 text-[11.5px] text-[#8d867d]">
                {item}
              </span>
            ))}
          </div>
        </div>

        <div className="relative overflow-hidden rounded-[4px] border border-white/[0.09] bg-[#0b0b0b]">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_82%_78%,rgba(255,255,255,0.06),transparent_38%)]" />
          <div className="relative grid min-h-[220px] grid-cols-[48px_1fr] gap-1 border-b border-white/[0.07] p-6 sm:grid-cols-[64px_1fr] sm:p-8">
            <div className="pt-0.5 text-[11px] font-medium tabular-nums text-white/25">01</div>
            <div>
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#756f66]">Open-Source XENOsystem (Free)</div>
              <h3 className="mt-3 text-[clamp(1.25rem,2vw,1.7rem)] font-semibold tracking-[-0.025em] text-[#ece7df]">Bring your own stack</h3>
              <p className="mt-3 max-w-[600px] text-[13.5px] leading-[1.75] text-[#918a81]">
                Download desktop installers, connect Personal ACP subscriptions (Antigravity, Claude Code, Codex,
                Gemini CLI, OpenCode) or BYO commercial API keys, and point storage (S3/R2, Drive, OneDrive, WebDAV,
                GitHub) and compute (Local PC, Custom backend, RunPod, Hetzner, AWS) at your own infrastructure.
              </p>
            </div>
          </div>
          <div className="relative grid min-h-[238px] grid-cols-[48px_1fr] gap-1 bg-white/[0.025] p-6 sm:grid-cols-[64px_1fr] sm:p-8">
            <div className="pt-0.5 text-[11px] font-medium tabular-nums text-white/45">02</div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#d8d2c9]">XENO Cloud &amp; XENO Compute</div>
                <span className="rounded-[2px] bg-[#f2f0ec] px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#060606]">All-in-one</span>
              </div>
              <h3 className="mt-3 text-[clamp(1.25rem,2vw,1.7rem)] font-semibold tracking-[-0.025em] text-[#f3efe8]">Everything wired in one place</h3>
              <p className="mt-3 max-w-[600px] text-[13.5px] leading-[1.75] text-[#a49d93]">
                Upgrade when your workflow outgrows a single laptop: 24/7 Cloud Anima, multi-device sync,
                managed OAuth connectors, team collaboration with unlimited agents, commercial dual-licensing
                (no AGPL copyleft obligation), and 1-click XENO Compute.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-10 border-t border-white/[0.07] pt-8" data-utility-graduation-grid>
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-[#756f66]">
            Why teams graduate from Free — zero artificial paywalls
          </div>
          <p className="text-[12.5px] text-[#817a72]">
            Every XENOsystem app stays free and open source; paid plans cover always-on cloud execution, team scale, and commercial rights.
          </p>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              n: '01',
              title: '24/7 Cloud Anima',
              body: 'Local Personal ACP stops when your laptop sleeps. Keep Anima minds, schedules, webhooks, and morning briefs running around the clock.',
            },
            {
              n: '02',
              title: 'Team collaboration',
              body: 'Personal AI subscriptions are strictly 1:1 by provider terms. Teams get unlimited agents, shared workspaces, roles, and one invoice.',
            },
            {
              n: '03',
              title: 'Parallel Cloud & GPUs',
              body: 'Spin up burst sandboxes, headless Cloud Browsers, Spot GPUs, and Layer 2 Blueprint Snapshots whenever a single machine hits its limit.',
            },
            {
              n: '04',
              title: 'Zero-DevOps operations',
              body: 'Skip maintaining self-hosted containers, backups, and Google/Meta/X OAuth approvals. One login and one wallet replace six vendor bills.',
            },
          ].map((wall) => (
            <div key={wall.n} className="rounded-[3px] border border-white/[0.08] bg-[#0b0b0b] p-5">
              <div className="text-[10.5px] font-medium tabular-nums tracking-[0.16em] text-white/35">{wall.n}</div>
              <h3 className="mt-2.5 text-[14.5px] font-semibold tracking-[-0.02em] text-[#ece7df]">{wall.title}</h3>
              <p className="mt-2 text-[12.5px] leading-[1.65] text-[#8d867d]">{wall.body}</p>
            </div>
          ))}
        </div>
      </div>
    </Section>

    <Section className="mt-[clamp(72px,9vw,120px)]">
      <div className="overflow-hidden rounded-[4px] border border-white/[0.09] bg-[#0a0a0a]">
        <div className="border-b border-white/[0.07] px-6 py-8 sm:px-9 lg:flex lg:items-end lg:justify-between lg:gap-12 lg:px-11 lg:py-10">
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-[#756f66]">One clear commercial boundary</div>
            <h2 className="mt-3 max-w-[720px] text-[clamp(1.7rem,3vw,2.7rem)] font-semibold leading-[1.08] tracking-[-0.035em] text-[#f1ede6]">
              Platform subscriptions and API usage are separate.
            </h2>
          </div>
          <p className="mt-4 max-w-[370px] shrink-0 text-[13px] leading-[1.65] text-[#817a72] lg:mt-0">
            Use XENOsystem with your own providers for free, or plug in XENO Compute for machines, GPUs, and XENO API on one wallet.
          </p>
        </div>
        <div className="grid lg:grid-cols-2">
          <div className="relative p-6 sm:p-9 lg:border-r lg:border-white/[0.07] lg:p-11">
            <div className="absolute right-6 top-6 text-[44px] font-semibold leading-none tracking-[-0.06em] text-white/[0.035] sm:right-9 sm:top-9">01</div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#d8d2c9]">This page</div>
            <h3 className="mt-4 text-[20px] font-semibold tracking-[-0.025em] text-[#ece7df]">XENO Cloud &amp; Commercial Licensing</h3>
            <p className="mt-3 max-w-[500px] text-[13.5px] leading-[1.75] text-[#918a81]">
              The plans above cover managed XENO Cloud sync, private projects, collaboration, governance,
              and commercial dual-licensing. Open-source desktop installers stay free on every account.
            </p>
            <div className="mt-7 text-[11px] font-medium uppercase tracking-[0.15em] text-white/35">Recurring subscription</div>
          </div>
          <div className="relative border-t border-white/[0.07] p-6 sm:p-9 lg:border-t-0 lg:p-11">
            <div className="absolute right-6 top-6 text-[44px] font-semibold leading-none tracking-[-0.06em] text-white/[0.035] sm:right-9 sm:top-9">02</div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#756f66]">XENO Compute &amp; XENO API</div>
            <h3 className="mt-4 text-[20px] font-semibold tracking-[-0.025em] text-[#ece7df]">Metered execution grid &amp; model routing</h3>
            <p className="mt-3 max-w-[500px] text-[13.5px] leading-[1.75] text-[#918a81]">
              Managed Cloud Agent VMs, disposable Burst Sandboxes, Cloud Browsers, Spot GPU pools,
              Layer 2 Snapshots, official commercial XENO API, and fast xeno-rt open-weight routing
              share one pay-as-you-go wallet — or bring your own compute and keys at €0.
            </p>
            <Link to="/api-reference" className="mt-7 inline-flex items-center gap-2 text-[12.5px] font-medium text-[#e8e3da] transition-colors hover:text-white">
              Read the API reference <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </div>
    </Section>

    <Section className="mt-[clamp(72px,9vw,120px)] border-t border-white/[0.07] pt-[clamp(64px,8vw,104px)]">
      <div className="grid gap-10 lg:grid-cols-[minmax(280px,0.62fr)_minmax(0,1.38fr)] lg:gap-[clamp(64px,8vw,120px)]">
        <div>
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-[#756f66]">Questions</div>
          <h2 className="mt-4 text-[clamp(2rem,3.2vw,3.1rem)] font-semibold leading-[1.05] tracking-[-0.04em] text-[#f1ede6]">Frequently asked.</h2>
          <p className="mt-5 max-w-[360px] text-[13.5px] leading-[1.7] text-[#8d867d]">
            The practical details about access, models, billing, and changing your plan.
          </p>
        </div>
        <div className="divide-y divide-white/[0.07] border-y border-white/[0.07]">
          {[
            {
              q: 'Is the free open-source version a trial?',
              a: <>No. XENOsystem is open source under AGPLv3 with no card requirement, watermarks, or expiry. Every signed-in account can download available desktop installers, pair existing AI subscriptions via Personal ACP, connect commercial API keys (BYOK), and plug in BYO Storage or BYO Compute at €0 XENO credits.</>,
            },
            {
              q: 'Are agents billed per seat?',
              a: <>No. Agents are unlimited on every plan — you pay for human seats on Team plans, never per agent. You only pay for metered execution when agents run on managed XENO Compute instead of your own local hardware or keys.</>,
            },
            {
              q: 'What actually changes when I upgrade to XENO Cloud?',
              a: <>Everything unlocks the managed server-backed platform: cloud sync, private cloud projects, hosted agent identities, cross-app workflows, commercial dual-license rights (no AGPL copyleft obligation), and seamless 1-click XENO Compute integration. Team adds real-time collaboration and workspace governance per paid seat.</>,
            },
            {
              q: 'How does XENO Compute & XENO API work with BYO providers?',
              a: <>XENOsystem never locks you in. You can attach your own S3/R2/Drive/WebDAV/GitHub storage, your own local PC or RunPod/Hetzner/AWS/custom compute backend, and your own AI keys or ACP plans. Choosing private XENO Compute brings cloud machines, Spot GPUs, Blueprint Snapshots, and XENO API together under one unified credit wallet.</>,
            },
            {
              q: 'Which AI models can I run?',
              a: <>You can run your existing local AI subscriptions via Personal ACP (Google Antigravity, Claude Code, Codex CLI, Gemini CLI, Kimi CLI, OpenCode at €0 credits), bring your own commercial API keys (OpenAI, Anthropic, Google, OpenRouter, Azure, Ollama / xeno-rt), or use managed multi-model routing through XENO API.</>,
            },
            {
              q: 'Can I change plans?',
              a: <>Yes. Upgrade or downgrade at any time from your <Link to="/workspace/settings/plan" className="text-[#ece7df] underline decoration-white/20 underline-offset-4 hover:decoration-white/60">account billing</Link> — changes take effect on your next cycle. See the <Link to="/refunds" className="text-[#ece7df] underline decoration-white/20 underline-offset-4 hover:decoration-white/60">refund policy</Link> for eligibility and timing.</>,
            },
          ].map((item, index) => (
            <details key={item.q} className="group py-5 sm:py-6" open={index === 0}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[15px] font-medium text-[#e7e2d9] marker:hidden sm:text-[16px]">
                <span>{item.q}</span>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[3px] border border-white/[0.09] text-[17px] font-light text-[#7b746b] transition-all duration-200 group-open:rotate-45 group-open:border-white/[0.16] group-open:text-[#d8d2c9]" aria-hidden="true">+</span>
              </summary>
              <div className="grid grid-rows-[0fr] transition-[grid-template-rows] duration-300 group-open:grid-rows-[1fr]">
                <div className="overflow-hidden">
                  <p className="max-w-[740px] pb-1 pr-10 pt-4 text-[13.5px] leading-[1.75] text-[#918a81]">{item.a}</p>
                </div>
              </div>
            </details>
          ))}
        </div>
      </div>
    </Section>
  </MarketingPage>
  </>
  );
};

export default Pricing;
