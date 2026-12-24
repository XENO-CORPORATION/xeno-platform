/**
 * OIDC first-party clients — ADDITIVE migration (XENO AUTH - SPEC.md §3.5, §13).
 *
 * Adds the `loopback` flag column to oauth_clients and SEEDS every first-party
 * public client_id so desktop/CLI/web products can authenticate against the one
 * origin without a manual DB write (the §13 "register-client" onboarding blocker).
 * All first-party clients are PUBLIC (PKCE-S256; client_secret decorative, L3).
 *
 * Desktop/native clients are `loopback = true`: they receive the OAuth callback on
 * an ephemeral 127.0.0.1 / [::1] port (RFC 8252), matched by PATH via the provider's
 * loopback-flex redirect check. Web is exact-match.
 *
 * Idempotent: IF NOT EXISTS + INSERT … ON CONFLICT DO UPDATE. Safe to re-run.
 *
 *   node database/migrate-oidc-clients.js
 */
import pg from 'pg';
import { siteUrlVariants } from '../config/hosts.js';
import { assertAuthorityPolicy, scopesForClient } from '../config/oidcAuthorityPolicy.js';

const { Pool } = pg;

// slug → { name, loopback, redirects, scopes, surface }. Redirects for loopback
// clients register the canonical 127.0.0.1 / [::1] callback PATH (any port matches).
const LOOPBACK_CB = ['http://127.0.0.1/callback', 'http://[::1]/callback'];
export const FIRST_PARTY_CLIENTS = [
  // Desktop / Electron (loopback PKCE)
  { id: 'xeno-hub', name: 'XENO Hub', loopback: true },
  { id: 'xeno-pixel', name: 'XENO Pixel', loopback: true },
  { id: 'xeno-motion', name: 'XENO Motion', loopback: true },
  { id: 'xeno-sound', name: 'XENO Sound', loopback: true },
  { id: 'xeno-canvas', name: 'XENO Canvas', loopback: true },
  { id: 'xeno-browser', name: 'XENO Browser', loopback: true },
  // XENO Extension (MV3): device grant only (RFC 8628). No redirect: an extension page is not a loopback
  // listener, and chrome-extension:// redirect URIs would tie the client to one extension id per build.
  { id: 'xeno-extension', name: 'XENO Extension', loopback: false, redirects: [] },
  { id: 'xeno-docs', name: 'XENO Docs', loopback: true },
  { id: 'xeno-sheets', name: 'XENO Sheets', loopback: true },
  { id: 'xeno-slides', name: 'XENO Slides', loopback: true },
  { id: 'xeno-notes', name: 'XENO Notes', loopback: true },
  { id: 'xeno-architect', name: 'XENO Architect', loopback: true },
  { id: 'xeno-form', name: 'XENO Form', loopback: true }, // renamed from xeno-3d 2026-09-03; the old row, if present, is inert
  { id: 'xeno-engine', name: 'XENO Engine', loopback: true },
  { id: 'xeno-workflow', name: 'XENO Workflow', loopback: true },
  { id: 'xeno-comms', name: 'XENO Comms', loopback: true },
  { id: 'xeno-shell', name: 'XENO Shell', loopback: true },
  { id: 'xeno-rt', name: 'XENO RT', loopback: true },
  // XENO Storage desktop (Electron + Rust, xeno-storage): signs in with loopback PKCE like every desktop app, then
  // uses the same /api/library routes as the web Storage page. Its version floor and door are operator rows
  // (client_version_policy, product_access_policy for 'storage'), set when it ships, never by this seed.
  { id: 'xeno-storage', name: 'XENO Storage', loopback: true },
  // XENO Corpus desktop (xeno-corpus/desktop): loopback PKCE like every desktop app. Its door asks only
  // "who is this, and may they use Corpus"; the corpus itself is local files, so it needs no product scopes.
  { id: 'xeno-corpus', name: 'XENO Corpus', loopback: true },
  // XENO View desktop (xeno-view): loopback PKCE like every desktop app. AI Restyle runs on the person's account.
  { id: 'xeno-view', name: 'XENO View', loopback: true },
  // CLI (device grant + loopback PKCE)
  { id: 'xeno-agent-cli', name: 'XENO Agent CLI', loopback: true },
  { id: 'xeno-anima', name: 'XENO Anima', loopback: true },
  // XENO Depot CLI (xeno-depot/docs/decisions/0001-depot-foundation.md §2-3): device grant or loopback PKCE, and its
  // tokens name Depot's audience, not 'xeno-api' — `audience` is written to access_audience by the upsert below.
  { id: 'xeno-depot-cli', name: 'XENO Depot CLI', loopback: true, audience: 'xeno-depot' },
  // XENO Corpus CLI and remote members (xeno-corpus docs/specs/2026-11-28-corpus-remote-1.md §3, D241): device grant on a
  // terminal, loopback PKCE on a desktop, for a hosted corpus at corpus.xenosystem.ai. Its tokens name 'xeno-corpus',
  // which every platform API refuses. NOT the desktop's own client ('xeno-corpus' above), whose tokens are the platform's
  // because its agent panel spends credits; the two never share a token.
  { id: 'xeno-corpus-cli', name: 'XENO Corpus CLI', loopback: true, audience: 'xeno-corpus' },
  // Standalone Agent (loopback PKCE; no client secret)
  { id: 'xeno-agent-interface', name: 'XENO Agent', loopback: true },
  // XENO Spawn — a local web UI served by its own loopback Node server. The SERVER
  // receives the callback at /auth/callback on whatever free port it bound (default
  // 7340), so it registers that PATH instead of /callback; clientAllowsRedirect
  // accepts any port on the loopback literals (RFC 8252 §7.3). A loopback client
  // may declare its own loopback paths; assertLoopbackRedirects refuses anything else.
  { id: 'xeno-spawn', name: 'XENO Spawn', loopback: true, redirects: ['http://127.0.0.1/auth/callback', 'http://[::1]/auth/callback'] },
  // XENO Workshop run LOCALLY by an operator: its own loopback Node server receives the
  // callback at /auth/callback on whatever port it bound (default 5251) — xeno-spawn's shape.
  { id: 'xeno-workshop-local', name: 'XENO Workshop (local)', loopback: true, redirects: ['http://127.0.0.1/auth/callback', 'http://[::1]/auth/callback'] },
  // Web (exact-match redirect; the SPA handles OIDC in-browser)
  // DUAL-HOME: siteUrlVariants() returns the callback on the canonical site
  // origin AND on every host in XENO_ALIAS_SITE_ORIGINS. Accepting both is the
  // safe move — this upsert REPLACES the whole redirect_uris array
  // (ON CONFLICT DO UPDATE below), so a host omitted here is a host that stops
  // working the moment this migration re-runs.
  { id: 'xeno-web', name: 'XENO Web', loopback: false, redirects: siteUrlVariants('/auth/callback') },
  { id: 'xeno-post', name: 'XENO Post', loopback: false, redirects: ['https://post.xenosystem.ai/api/v1/platform/xeno/callback', 'https://post.xenostudio.ai/api/v1/platform/xeno/callback', 'https://post.xenosystem.ai/api/site-gate/callback'] },
  // XENO Workshop HOSTED — a backend-for-frontend: the workshop server does the code exchange
  // and holds the tokens; the browser only ever has an httpOnly session cookie. A separate
  // client_id from the local one so each deployment can be revoked on its own.
  { id: 'xeno-workshop', name: 'XENO Workshop', loopback: false, redirects: ['https://workshop.xenosystem.ai/auth/callback'] },
  // XENO GameDev — the Workshop's shape (owner, 2026-11-03: "Yes, like Workshop"; xeno-gamedev
  // docs/decisions/0001-hosted-studio.md). Hosted: a backend-for-frontend at gamedev.xenosystem.ai whose service
  // exchanges the code and keeps the tokens; the browser holds only an httpOnly cookie. Local: the studio's own
  // loopback service on the owner's PC. Two ids so either deployment can be revoked on its own.
  { id: 'xeno-gamedev', name: 'XENO GameDev', loopback: false, redirects: ['https://gamedev.xenosystem.ai/auth/callback'] },
  { id: 'xeno-gamedev-local', name: 'XENO GameDev (local)', loopback: true, redirects: ['http://127.0.0.1/auth/callback', 'http://[::1]/auth/callback'] },
  // XENO Tools on its own host — a backend-for-frontend on the platform itself (authRoutes /api/auth/host/*): the
  // code is exchanged in-process and becomes an ordinary browser session on tools.xenosystem.ai; no token is kept.
  { id: 'xeno-tools-web', name: 'XENO Tools', loopback: false, redirects: ['https://tools.xenosystem.ai/api/auth/host/callback'] },
  // Motion in the browser: the host sign-in (authRoutes HOST_SIGNIN_CLIENTS) ends in a browser session; no token is kept.
  { id: 'xeno-motion-web', name: 'XENO Motion (web)', loopback: false, redirects: ['https://motion.xenosystem.ai/api/auth/host/callback'] },
  // XENO Creator in the browser (creator.xenosystem.ai): the same host sign-in, ending in a browser session; no token is kept.
  { id: 'xeno-creator-web', name: 'XENO Creator (web)', loopback: false, redirects: ['https://creator.xenosystem.ai/api/auth/host/callback'] },
  // XENO Clip in the browser (clip.xenosystem.ai) + CLI/companion loopback client.
  { id: 'xeno-clip-web', name: 'XENO Clip (web)', loopback: false, redirects: ['https://clip.xenosystem.ai/api/auth/host/callback'] },
  { id: 'xeno-clip', name: 'XENO Clip', loopback: true },
  // XENO Cinema in the browser (cinema.xenosystem.ai) + local studio loopback client.
  { id: 'xeno-cinema-web', name: 'XENO Cinema (web)', loopback: false, redirects: ['https://cinema.xenosystem.ai/api/auth/host/callback'] },
  { id: 'xeno-cinema', name: 'XENO Cinema', loopback: true },
  // XENO Tasks on its own host (tasks.xenosystem.ai): the same host sign-in, ending in a browser session; no token is kept.
  { id: 'xeno-tasks-web', name: 'XENO Tasks (web)', loopback: false, redirects: ['https://tasks.xenosystem.ai/api/auth/host/callback'] },
  // XENO Chat on its own host (chat.xenosystem.ai): the same host sign-in, ending in a browser session; no token is kept.
  { id: 'xeno-chat-web', name: 'XENO Chat (web)', loopback: false, redirects: ['https://chat.xenosystem.ai/api/auth/host/callback'] },
  // XENO Storage on its own host (storage.xenosystem.ai): the same host sign-in, ending in a browser session; no token is kept.
  // Not the desktop app's client (xeno-storage, loopback PKCE): a browser host is its own first-party client.
  { id: 'xeno-storage-web', name: 'XENO Storage (web)', loopback: false, redirects: ['https://storage.xenosystem.ai/api/auth/host/callback'] },
  // XENO Depot on the web (depot.xenosystem.ai, xeno-depot design 0006): the same host sign-in, ending in a browser
  // session; no token is kept. Its Depot calls use a five-minute token from that session (depotAuthority.js
  // browserDepotToken). Not the CLI's client (xeno-depot-cli, device grant / loopback PKCE).
  { id: 'xeno-depot-web', name: 'XENO Depot (web)', loopback: false, redirects: ['https://depot.xenosystem.ai/api/auth/host/callback'] },
  // XENO Compute on its own host (compute.xenosystem.ai): the same host sign-in, ending in a browser session; no token is kept.
  { id: 'xeno-compute-web', name: 'XENO Compute (web)', loopback: false, redirects: ['https://compute.xenosystem.ai/api/auth/host/callback'] },
  // XENO Places — a public browser SPA (no backend): authorization code + PKCE-S256 in the browser, access token in
  // memory only. One exact-match redirect; no localhost redirect (no other web client registers one).
  { id: 'xeno-places', name: 'XENO Places', loopback: false, redirects: ['https://places.xenosystem.ai/auth/callback'] },
  // XENO Agent remote control in a browser: a public SPA on its own host, code + PKCE, its token bound to a key the page
  // cannot read (xeno-agent-interface decision 0006). One exact-match redirect, like Places.
  { id: 'xeno-remote-web', name: 'XENO Agent Remote', loopback: false, redirects: ['https://remote.xenosystem.ai/callback'] },
  // XENO Mail — web relying party; mail-core (backend) handles the code exchange.
  { id: 'xeno-mail', name: 'XENO Mail', loopback: false, redirects: ['https://mail-api.xenostudio.ai/api/auth/xeno/callback'] },
  // Mobile (registered ahead of build; app-scheme redirect)
  { id: 'xeno-mobile-ios', name: 'XENO (iOS)', loopback: false, redirects: ['ai.xenostudio.app://auth/callback'] },
  { id: 'xeno-mobile-android', name: 'XENO (Android)', loopback: false, redirects: ['ai.xenostudio.app://auth/callback'] },
];

const SQL = `
ALTER TABLE oauth_clients ADD COLUMN IF NOT EXISTS loopback boolean NOT NULL DEFAULT false;
-- Dynamic client registration (RFC 7591) for MCP clients: a self-registered client is
-- flagged, gets tokens for its own audience (never 'xeno-api'), and is shown a consent screen.
ALTER TABLE oauth_clients ADD COLUMN IF NOT EXISTS dynamic boolean NOT NULL DEFAULT false;
ALTER TABLE oauth_clients ADD COLUMN IF NOT EXISTS access_audience text NOT NULL DEFAULT 'xeno-api';
ALTER TABLE oauth_clients ADD COLUMN IF NOT EXISTS registered_from text;
CREATE INDEX IF NOT EXISTS idx_oauth_clients_dynamic ON oauth_clients(created_at) WHERE dynamic;
`;

/** The redirect set a client is seeded with. A loopback client defaults to the
 *  canonical /callback pair and may declare its own loopback PATHS instead. */
export function redirectsForClient(c) {
  if (!c.loopback) return c.redirects || [];
  const redirects = c.redirects || LOOPBACK_CB;
  assertLoopbackRedirects(c.id, redirects);
  return redirects;
}

/** A loopback client's registered redirects must be port-less http URIs on the
 *  127.0.0.1 / [::1] literals — never `localhost` (RFC 8252 §8.3) or another host. */
export function assertLoopbackRedirects(clientId, redirects) {
  if (!Array.isArray(redirects) || redirects.length === 0) throw new Error(`loopback client ${clientId} has no redirects`);
  for (const u of redirects) {
    const url = new URL(u);
    const host = url.hostname.replace(/^\[|\]$/g, '');
    if (url.protocol !== 'http:' || (host !== '127.0.0.1' && host !== '::1') || url.port || url.search || url.hash) {
      throw new Error(`loopback client ${clientId} registers a non-loopback redirect ${u}`);
    }
  }
}

export async function migrateOidcClients(pool) {
  assertAuthorityPolicy();
  await pool.query(SQL);
  for (const c of FIRST_PARTY_CLIENTS) {
    const redirects = redirectsForClient(c);
    const scopes = scopesForClient(c.id);
    if (!scopes) throw new Error(`missing checked-in authority policy for ${c.id}`);
    await pool.query(
      // access_audience is the seed's too: a first-party client with no `audience` is a platform client ('xeno-api').
      // Measured before this line was added (2026-11-21): no non-dynamic production client carried another value.
      `INSERT INTO oauth_clients (client_id, client_secret, name, redirect_uris, allowed_scopes, surface, is_first_party, loopback, access_audience)
       VALUES ($1, NULL, $2, $3, $4, $5, true, $6, $7)
       ON CONFLICT (client_id) DO UPDATE SET
         name = EXCLUDED.name,
         redirect_uris = EXCLUDED.redirect_uris,
         allowed_scopes = EXCLUDED.allowed_scopes,
         surface = EXCLUDED.surface,
         is_first_party = true,
         loopback = EXCLUDED.loopback,
         access_audience = EXCLUDED.access_audience`,
      [c.id, c.name, redirects, scopes, c.id, c.loopback, c.audience || 'xeno-api'],
    );
  }
  // The API portal predates this migration and its exact production redirect
  // is deployment-owned. Tighten its authority if present without replacing
  // that registered redirect set or inventing a new one.
  await pool.query(
    `UPDATE oauth_clients SET allowed_scopes = $2, is_first_party = true
      WHERE client_id = $1`,
    ['xeno-api-portal', scopesForClient('xeno-api-portal')],
  );
}

// Allow running standalone.
if (import.meta.url === `file://${process.argv[1]}`) {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    host: process.env.DB_HOST,
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
    database: process.env.DB_NAME || process.env.POSTGRES_DB,
    user: process.env.DB_USER || process.env.POSTGRES_USER,
    password: process.env.DB_PASSWORD || process.env.POSTGRES_PASSWORD,
  });
  migrateOidcClients(pool)
    .then(() => {
      console.log(`✅ OIDC first-party clients seeded (${FIRST_PARTY_CLIENTS.length}), loopback column added`);
      return pool.end();
    })
    .catch((err) => {
      console.error('❌ oidc-clients migration failed:', err.message);
      process.exit(1);
    });
}
