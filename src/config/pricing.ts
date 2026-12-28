// Canonical PUBLIC pricing — the single front-end source of truth for tiers + features.
//
// v3 Electricity-Utility Model (LOCKED 2026-12-28; supersedes 2026-08-24 paid-installer
// override and retires the unshipped €9 One-app / €19 One-suite app-gating rungs):
//   • Open Source (Free, €0) — Every XENOsystem app & desktop installer (AGPL-3.0-only),
//              Personal ACP (1:1 existing AI plans at €0), BYO commercial API keys,
//              BYO storage & compute, and 1-command self-hosting. Zero lock-in.
//   • Everything (€24/mo founding, €39/mo list) — Managed XENO Cloud for individuals:
//              24/7 Cloud Anima when your PC sleeps, cross-device sync, managed OAuth
//              connectors, private cloud projects, commercial dual-license, and 1-click
//              XENO Compute.
//   • Team (€40/seat/mo) — Pay for people, never agents (agents are unlimited). Everything
//              in Cloud PLUS shared agents beyond 1:1 ACP limits, real-time collaboration,
//              shared provider vaults, consolidated invoice, spend caps, ReBAC & audit log.
//   • Studio (€99/mo) — Up to 25 members, 1 TB managed cloud storage + BYO routing,
//              priority XENO Compute & Blueprint Snapshots, commercial licensing;
//              custom enterprise/AGPL buyout & ee/ (SSO/SCIM, VPC) quoted separately.
//
// METERED XENO COMPUTE & XENO API ARE ORTHOGONAL. Subscriptions cover managed platform
// continuity and team collaboration; metered compute (Cloud VMs, Burst Sandboxes, Cloud
// Browsers, Spot GPUs, official commercial XENO API, and xeno-rt open-weight inference)
// stays on the dedicated developer/account surfaces and is never marketed as a credit funnel
// on this public subscription module.
//
// Prices here are the LOCKED values and mirror the server billing catalog
// (src/server/services/billingService.js), which in turn mirrors the Stripe Price objects.
// Components should PREFER the live price from GET /api/billing/config (getLivePriceMap,
// matched by `itemId`) and fall back to `price` here — so the ADVERTISED price
// always equals the CHARGED price, even if Stripe is re-priced.
//
// Currency is EUR (EU entity + Impressum + Stripe VAT). Live plan keys: pro_monthly (€24),
// team_seat (€40/seat), studio_monthly (€99).
//
// NOTE: features must be TRUE (enforced or real). No vaporware, no "remove watermark"
// (watermarking is retired), and no false "replaces X / exclusive models" claims — XENO
// aggregates official commercial APIs + open models + Personal ACP (honest boundary).

export type TierId = 'free' | 'pro' | 'team' | 'studio';

export interface PricingTier {
  id: TierId;
  name: string;
  /** Billing-catalog item id for one-click Checkout (undefined = Free / contact-sales). */
  itemId?: string;
  /** Static fallback amount in `currency`; the live catalog price wins when available. */
  price: number | 'custom';
  currency: string;      // ISO code, lowercase ('eur')
  cadence?: string;      // '/mo', '/seat/mo'
  line: string;          // one-line positioning
  features: string[];    // must be true/enforced — no vaporware claims
  /** Small print under the card (founding price, seat minimum, annual note). */
  note?: string;
  cta: string;
  href: string;          // fallback link (Checkout is used when itemId is set + authed)
  featured?: boolean;
}

const CURRENCY_SYMBOLS: Record<string, string> = { eur: '€', usd: '$', gbp: '£' };

/** Currency symbol for an ISO code (defaults to €). */
export function currencySymbol(code?: string): string {
  return CURRENCY_SYMBOLS[(code || 'eur').toLowerCase()] || (code ? code.toUpperCase() + ' ' : '€');
}

/** Format an amount like "€24" (or "Custom"). */
export function formatPrice(amount: number | 'custom', code?: string): string {
  if (amount === 'custom') return 'Custom';
  return `${currencySymbol(code)}${amount}`;
}

export const PRICING_TIERS: PricingTier[] = [
  {
    id: 'free',
    name: 'Open Source (Free)',
    price: 0,
    currency: 'eur',
    line: 'Open-source XENOsystem (AGPLv3). Download desktop apps and bring your own AI, storage, and compute at €0 credits.',
    features: [
      'Every available XENO desktop installer (AGPLv3)',
      'Personal ACP agents with your existing AI plans (€0 credits)',
      'Bring your own commercial API keys & local xeno-rt / Ollama',
      'Bring your own storage (S3/R2, Google Drive, OneDrive, WebDAV, GitHub)',
      'Bring your own compute (Local PC, Custom backend, RunPod, Hetzner, AWS)',
      'Clean, full-resolution exports with no watermarks or expiry',
    ],
    note: 'No card or expiry. AGPL-3.0-only open source — run standalone on your own infrastructure forever.',
    cta: 'Start free',
    href: '/signup',
  },
  {
    id: 'pro',
    name: 'Everything',
    itemId: 'pro_monthly',
    price: 24,
    currency: 'eur',
    cadence: '/mo',
    line: 'Managed XENO Cloud for individuals — 24/7 Cloud Anima, multi-device sync, managed OAuth, commercial license, and 1-click XENO Compute.',
    features: [
      '24/7 Cloud Anima & automated cloud runs while your PC sleeps',
      'Managed XENO Cloud storage, sync & multi-device continuity',
      '1-click Managed OAuth connectors & cross-app workflows',
      'Private cloud projects & encrypted workspace secrets',
      '1-click XENO Compute (Cloud VMs, Burst Sandboxes, Spot GPUs & XENO API)',
      'Commercial-use license (no AGPL copyleft obligation)',
    ],
    note: 'Founding price €24/mo or €228/year — locked while subscribed. List price is €39/mo or €348/year.',
    cta: 'Choose Everything',
    href: '/signup',
    featured: true,
  },
  {
    id: 'team',
    name: 'Team',
    itemId: 'team_seat',
    price: 40,
    currency: 'eur',
    cadence: '/seat/mo',
    line: 'Everything in Cloud for companies — unlimited agents, shared team workspaces, pooled spend caps, and one invoice.',
    features: [
      'Everything, for every paid human seat (agents are unlimited)',
      'Shared agents & workspaces beyond 1:1 Personal ACP limits',
      'Real-time collaboration across projects, canvases & tasks',
      'Shared BYO provider vaults, budgets & hard spend caps',
      'Admin roles, ReBAC governance & immutable audit logs',
      'Commercial dual-license for team & client output',
    ],
    note: '€40 per seat monthly, or €384 per seat yearly (€32/month). Starts with one paid seat.',
    cta: 'Start a team',
    href: '/signup',
  },
  {
    id: 'studio',
    name: 'Studio',
    itemId: 'studio_monthly',
    price: 99,
    currency: 'eur',
    cadence: '/mo',
    line: 'Higher-capacity managed workspace, priority XENO Compute, and commercial licensing for studios and organizations.',
    features: [
      'Everything in Team',
      'Unlimited agents across up to 25 workspace members',
      '1 TB managed XENO Cloud storage + BYO storage routing',
      'Priority managed XENO Compute & Blueprint Snapshots',
      'Commercial dual-license & custom enterprise terms available',
    ],
    note: 'Self-hosted Commercial Dual-License (AGPLv3 buyout), SSO/SCIM, and dedicated XENO Compute clusters quoted separately.',
    cta: 'Choose Studio',
    href: '/signup',
  },
];
