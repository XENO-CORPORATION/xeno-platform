// Canonical PUBLIC pricing — the single front-end source of truth for tiers + features.
//
// v2 model (LOCKED). The free/paid line is ENFORCEABILITY, not cosmetics:
//   • Free   — the account and web surface. Existing local installs keep working,
//              but a new desktop installer requires a paid plan. BYOK and hosted
//              in-house inference are not advertised until they are serveable.
//   • Everything — €24/mo founding, €39/mo list. The connected PLATFORM, for individuals.
//              Desktop installers PLUS
//              cloud sync + multi-device, cross-app workflows, agents/automation, private
//              cloud projects, managed-premium inference priority, and the commercial license.
//   • Team   — €40/seat/mo. Everything in Everything PLUS real-time collaboration,
//              shared workspace billing, one consolidated invoice, usage budgets,
//              admin/governance, and workspace tenancy. Per-seat is ALWAYS >= individual Pro.
//   • Studio — €99/mo. The shipped higher-capacity tier; custom enterprise terms are
//              discussed separately and are not represented as shipped capabilities.
//
// MANAGED API USAGE IS ORTHOGONAL. Subscriptions gate platform features; hosted
// inference is a separate developer product. Its catalog and purchase controls stay on
// the API/account surfaces and must not be promoted by this public subscription module.
//
// Prices here are the LOCKED values and mirror the server billing catalog
// (src/server/services/billingService.js), which in turn mirrors the Stripe Price objects.
// Components should PREFER the live price from GET /api/billing/config (getLivePriceMap,
// matched by `itemId`) and fall back to `price` here — so the ADVERTISED price
// always equals the CHARGED price, even if Stripe is re-priced.
//
// Currency is EUR (EU entity + Impressum + Stripe VAT). Live plan keys: pro_monthly (€24),
// team_seat (€40/seat). Managed API usage products deliberately do not live in this public
// subscription module; they are offered only on the developer/account billing surfaces.
//
// NOTE: features must be TRUE (enforced or real). No vaporware, no "remove watermark"
// (watermarking is retired), and no false "replaces X / exclusive models" claims — XENO
// aggregates API-accessible + open models (honest boundary).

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
    line: 'Managed XENO Cloud for individuals — sync, cloud agents, commercial license, and 1-click XENO Compute.',
    features: [
      'Managed XENO Cloud storage, sync & multi-device continuity',
      'Cross-app workflow layer across the XENO suite',
      'Hosted agent identities and automated cloud runs',
      'Private cloud projects & encrypted workspace secrets',
      '1-click XENO Compute (Cloud Machines, Spot GPUs, Snapshots & XENO API)',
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
    line: 'Everything in Cloud, with real-time collaboration, team workspaces, and consolidated billing.',
    features: [
      'Everything, for every paid seat',
      'Real-time collaboration across projects, canvases & agents',
      'Shared BYO provider vaults & team usage controls',
      'One consolidated invoice & spend caps',
      'Admin roles, ReBAC governance & audit logs',
      'Commercial dual-license for team output',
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
    line: 'Higher-capacity workspace & commercial licensing for studios and growing organizations.',
    features: [
      'Everything in Team',
      'Up to 25 workspace members included',
      '1 TB managed XENO Cloud storage + BYO storage routing',
      'Priority managed XENO Compute & Blueprint Snapshots',
      'Commercial dual-license & custom enterprise terms available',
    ],
    note: 'Self-hosted Commercial Dual-License (AGPLv3 buyout), SSO/SCIM, and dedicated XENO Compute clusters quoted separately.',
    cta: 'Choose Studio',
    href: '/signup',
  },
];
