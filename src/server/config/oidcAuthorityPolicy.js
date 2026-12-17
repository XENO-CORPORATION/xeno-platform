/**
 * Checked-in first-party authority ceiling. A client can receive only scopes in
 * its own row; provider and gateway route policies further reduce authority.
 */
import { WORKSPACE_SCOPES } from '../capabilities/scopes.js';
export const OIDC_SCOPES = Object.freeze([
  'openid', 'profile', 'email',
  'ledger', // bounded legacy compatibility; route policy prefers ledger:read/spend
  'inference:run', 'ledger:read', 'ledger:spend',
  'projects:read', 'projects:write', 'sync:use',
  'agent-identity:use', 'team:read', 'team:manage', 'collaboration:use',
  'workforce:read', 'workforce:manage',
  'billing:read', 'billing:manage', 'marketplace:payout', 'account:logout',
  'broker:enroll', 'broker:exchange',
  // XENO Tasks over MCP: the only scopes a self-registered (RFC 7591) client can ever hold
  'tasks:read', 'tasks:write',
  // XENO Extension: let platform chats use THIS browser (register an installation, hold the relay connection).
  // Separate from inference on purpose: driving a browser is a different authority from spending credits.
  'browser:connect',
  // XENO Corpus desktop: hold the connection that lets agents on XENO MCP read a project the person turned on, on this PC. Also its own
  // authority: reading someone's documents is not spending their credits.
  'corpus:connect',
  // XENO Agent desktop: hold the socket remote control runs over (decision 0006). Its own scope: reaching a person's PC
  // is a different authority from spending their credits, and the app asks for it only when the person turns this on.
  'remote:connect',
  // XENO ACP Platform Bridge (XENO ACP PLATFORM BRIDGE - SPEC.md, 2026-12-14): connect a person's own local ACP host
  // (Hub / CLI / Spawn) over DPoP-bound WSS so their own unmodified ACP harnesses run for THEM at €0 credits.
  // Strictly local/desktop/CLI clients only — never granted to web clients or third-party apps.
  'acp:connect',
  // XENO Anima v4 local PC daemon hand (RELAY_SURFACES.anima_local): connects this person's own PC as a local Anima host
  // over DPoP-bound WSS (`/api/v2/anima/local/connect`). Strictly local/desktop/CLI clients only — never web/third-party.
  'anima_local:connect',
  // XENO Depot (decision 0001 §3): its own resource server and audience ('xeno-depot'). A ceiling on the token; what a
  // person may do on ONE repo is that repo's grants (services/depotAuthority.js). Mirrors oidcProvider DEPOT_SCOPES.
  'depot:read', 'depot:write', 'depot:admin',
  // XENO Corpus, hosted (corpus-remote/1, D241): its own audience ('xeno-corpus'). corpus:read reads a corpus the person
  // can see (context, tenet, lapsed, consumers, unmanaged, can_ship, sources); corpus:write adds sources and notes and
  // proposes tenets, never writes one (D211). A ceiling; what a corpus shows is its scope's ReBAC relation.
  // Mirrors oidcProvider CORPUS_SCOPES.
  'corpus:read', 'corpus:write',
  // XENO workspace agent surface (WORKSPACE AGENT SURFACE SPEC P2, approved 2026-10-20): the per-area scopes a
  // self-registered client may hold on the 'xeno-workspace' audience (capabilities/scopes.js, minus the two Tasks ones above)
  ...WORKSPACE_SCOPES.filter((s) => s !== 'tasks:read' && s !== 'tasks:write'),
]);

const IDENTITY = ['openid', 'profile', 'email'];
const PRODUCT = [...IDENTITY, 'ledger', 'inference:run', 'ledger:read', 'ledger:spend', 'projects:read', 'projects:write', 'sync:use'];
// A ceiling permits consent to be REQUESTED; it never expands an existing token.
// Workforce configuration authorizes neither billing, principal minting nor execution --
// those stay on their own scopes, so a workforce grant cannot become a spend grant.
const WORKFORCE = ['workforce:read', 'workforce:manage'];
const HUB = [...PRODUCT, ...WORKFORCE, 'agent-identity:use', 'team:read', 'team:manage', 'collaboration:use', 'billing:read', 'billing:manage', 'account:logout', 'broker:enroll', 'broker:exchange'];
const WEB = [...HUB, 'marketplace:payout'];
const COLLAB_PRODUCT = [...PRODUCT, 'team:read', 'collaboration:use'];
const AGENT_PRODUCT = [...PRODUCT, ...WORKFORCE, 'agent-identity:use'];

export const CLIENT_AUTHORITY = Object.freeze({
  'xeno-hub': [...HUB, 'acp:connect', 'anima_local:connect'],
  'xeno-pixel': PRODUCT,
  'xeno-motion': PRODUCT,
  'xeno-sound': PRODUCT,
  'xeno-view': PRODUCT,
  'xeno-canvas': [...PRODUCT, 'collaboration:use'],
  'xeno-browser': PRODUCT,
  // XENO Extension (MV3, RFC 8628 device grant + DPoP): its own metered model loop, plus browser:connect so a
  // platform chat can use this browser (CHAT-TOOL-CALLING-PLAN.md, "Browser tools"). No projects, team or billing.
  'xeno-extension': [...IDENTITY, 'inference:run', 'ledger:read', 'ledger:spend', 'browser:connect'],
  // XENO Storage desktop: the product set (its files go through /api/library, which ReBAC decides) plus team:read,
  // so it can list the person's team workspaces and show their team folders. No team:manage: membership is managed
  // on the web, never from a sync client.
  'xeno-storage': [...PRODUCT, 'team:read'],
  'xeno-docs': PRODUCT,
  'xeno-sheets': PRODUCT,
  'xeno-slides': PRODUCT,
  'xeno-notes': PRODUCT,
  'xeno-architect': PRODUCT,
  'xeno-form': PRODUCT, // renamed from xeno-3d 2026-09-03 (the modeler is XENO Form; xeno-3d is now the generator and has no OIDC client yet)
  'xeno-engine': PRODUCT,
  'xeno-workflow': PRODUCT,
  'xeno-comms': COLLAB_PRODUCT,
  'xeno-shell': AGENT_PRODUCT,
  'xeno-anima': [...AGENT_PRODUCT, 'anima_local:connect'],
  // Standalone Agent is a public loopback PKCE client. Keep its authority identical
  // to the existing agent surfaces; unsupported requested scopes are downscoped by
  // the provider, never added to the policy by guesswork.
  // `team:read` (2026-11-12): its Account and members page lists the person's workspaces, members and invitations,
  // and every one of those reads was refused for want of it (measured on desktop 0.3.42: account:INVALID_TOKEN).
  // `team:manage` (2026-11-12): the same page invites and removes members and lists and makes workspace keys; even
  // the key LIST is a team:manage read. The app's own design set this ceiling (xeno-agent-interface
  // docs/ACCOUNT-WORKSPACE-INTEGRATION.md). Role checks are unchanged: the server still lets only an owner or admin
  // of that workspace change it, whatever the token holds.
  // `billing:read` + `billing:manage` (UI-07, 2026-12-02): the Agent desktop Account/Workspace Billing
  // surface reads workspace wallets/budgets and triggers admin/owner budget & transfer actions; server-side
  // ReBAC and owner checks remain enforced on every workspace billing route.
  'xeno-agent-interface': [...AGENT_PRODUCT, 'team:read', 'team:manage', 'collaboration:use', 'billing:read', 'billing:manage', 'remote:connect', 'acp:connect', 'anima_local:connect'],
  // A browser reaching the person's own PC. It spends nothing and reads nothing here: the relay is all it needs.
  'xeno-remote-web': [...IDENTITY, 'remote:connect'],
  'xeno-rt': ['openid', 'profile', 'inference:run', 'ledger:read', 'ledger:spend'],
  'xeno-agent-cli': [...AGENT_PRODUCT, 'acp:connect', 'anima_local:connect'],
  // XENO Depot CLI (`xeno depot`, gh-grade; decision 0001 §2-3): device grant on a headless terminal, loopback PKCE on a
  // desktop. Identity plus Depot's own scopes and nothing else: its tokens name 'xeno-depot' (migrate-oidc-clients
  // `audience`), which every platform API refuses, so it can never spend credits or read files here.
  'xeno-depot-cli': [...IDENTITY, 'depot:read', 'depot:write', 'depot:admin'],
  // XENO Corpus CLI (corpus-remote/1 §3): identity plus Corpus's own two scopes and nothing else. Its tokens name
  // 'xeno-corpus' (migrate-oidc-clients `audience`), which every platform API refuses: it spends nothing, reads no files.
  'xeno-corpus-cli': [...IDENTITY, 'corpus:read', 'corpus:write'],
  // XENO Spawn: identity, read the credits balance, and run inference through the XENO
  // gateway on the user's behalf (which spends credits). Nothing more: no projects/sync,
  // no workforce, no billing, team or broker authority. Widen by a reviewed change only.
  'xeno-spawn': [...IDENTITY, 'inference:run', 'ledger:read', 'ledger:spend', 'acp:connect'],
  // XENO Corpus desktop: identity, plus gateway inference and the credits balance since 0.3.0 mounted the XENO Agent
  // panel: an agent turn a person starts in Corpus runs on, and bills, that person's own account (surface-account seam,
  // the same set as xeno-workshop's without its storage). The corpus itself stays the person's local files: no projects or team.
  'xeno-corpus': [...IDENTITY, 'inference:run', 'ledger:read', 'ledger:spend', 'corpus:connect'],
  // XENO Workshop: identity, the credits balance, and gateway inference — an agent turn a person
  // starts in the workshop runs on, and bills, that person's own account (surface-account seam).
  // storage:read/write (owner, 2026-10-23): a project's files live in the person's XENO Storage
  // (/api/storage/projects/xeno-workshop/*, which checks both and reaches only the Workshop's own projects).
  'xeno-workshop': [...IDENTITY, 'inference:run', 'ledger:read', 'ledger:spend', 'storage:read', 'storage:write', 'sites:read', 'sites:write'],
  'xeno-workshop-local': [...IDENTITY, 'inference:run', 'ledger:read', 'ledger:spend', 'storage:read', 'storage:write', 'sites:read', 'sites:write'],   // sites:*: the Workshop reports each publish to the site record AS THE PERSON (/api/sites/events, xeno-sites 0001 §3)
  // XENO GameDev: the Workshop's set, for the same reasons. The Director and the image lane run on, and bill, the
  // person's own account; a game's project lives in the person's XENO Storage (/api/storage/projects/xeno-gamedev/*).
  'xeno-gamedev': [...IDENTITY, 'inference:run', 'ledger:read', 'ledger:spend', 'storage:read', 'storage:write'],
  'xeno-gamedev-local': [...IDENTITY, 'inference:run', 'ledger:read', 'ledger:spend', 'storage:read', 'storage:write'],
  // XENO Tools on its own host: identity only. The platform's host sign-in (authRoutes /api/auth/host/*) uses the code
  // to learn WHO signed in and opens an ordinary browser session on tools.xenosystem.ai; it keeps no token.
  'xeno-tools-web': IDENTITY,
  // Identity only, like tools.: the sign-in becomes a browser session and the token is revoked at once, so a scope
  // here would be unused. Storage is reached as the person through that session.
  'xeno-motion-web': IDENTITY,
  // XENO Creator in the browser: the same host sign-in as motion., identity only.
  'xeno-creator-web': IDENTITY,
  // XENO Clip & XENO Cinema in the browser: host sign-in ending in a browser session, identity only.
  'xeno-clip-web': IDENTITY,
  'xeno-clip': IDENTITY,
  'xeno-cinema-web': IDENTITY,
  'xeno-cinema': IDENTITY,
  'xeno-tasks-web': IDENTITY,
  'xeno-chat-web': IDENTITY,
  // XENO Storage on its own host (storage.xenosystem.ai): identity only; the files are reached with the browser session
  'xeno-storage-web': IDENTITY,
  // XENO Depot on the web (depot.xenosystem.ai): identity only; Depot is reached with a token from the browser session
  'xeno-depot-web': IDENTITY,
  // XENO Compute on its own host (compute.xenosystem.ai): identity only; Compute APIs use the browser session
  'xeno-compute-web': IDENTITY,
  'xeno-web': WEB,
  'xeno-post': [...COLLAB_PRODUCT, 'team:manage', 'billing:read'],
  'xeno-api-portal': [...IDENTITY, 'inference:run', 'ledger:read', 'ledger:spend', 'billing:read', 'billing:manage'],
  'xeno-mail': IDENTITY,
  // XENO Places: /api/places checks no scope beyond an xeno-api token, so identity + workforce:read is the floor.
  // No ledger, inference, billing, team or broker authority. Widen by a reviewed change only.
  'xeno-places': [...IDENTITY, 'workforce:read'],
  'xeno-mobile-ios': [...IDENTITY, 'projects:read', 'projects:write', 'sync:use', 'team:read', 'collaboration:use'],
  'xeno-mobile-android': [...IDENTITY, 'projects:read', 'projects:write', 'sync:use', 'team:read', 'collaboration:use'],
});

export function scopesForClient(clientId) {
  return CLIENT_AUTHORITY[clientId] ? [...CLIENT_AUTHORITY[clientId]] : null;
}

export function assertAuthorityPolicy() {
  const known = new Set(OIDC_SCOPES);
  for (const [clientId, scopes] of Object.entries(CLIENT_AUTHORITY)) {
    if (new Set(scopes).size !== scopes.length) throw new Error(`duplicate OIDC scope for ${clientId}`);
    for (const scope of scopes) {
      if (!known.has(scope)) throw new Error(`unknown OIDC scope ${scope} for ${clientId}`);
    }
    if (!scopes.includes('openid')) throw new Error(`first-party client ${clientId} lacks openid`);
  }
  return true;
}

// ── XENO Connect (audience `xeno-connect`) ──────────────────────────────────
// Connect is a separate resource server (xeno-connect/docs/STORAGE-HANDOFF.md §1). A client reaches it ONLY by
// RFC 8693-exchanging its own DPoP-bound `xeno-api` token for a short `xeno-connect` token bound to the same key.
// These scopes are therefore NOT OIDC scopes and never appear in an authorize request or a `xeno-api` token: the
// two ceilings are kept apart so neither audience can carry the other's authority.
export const CONNECT_SCOPES = Object.freeze(['connect:read', 'connect:use', 'connect:manage']);
// connect:manage (link/revoke/grant) is honoured for HUMAN principals only; an agent asking for it is refused.
export const CONNECT_HUMAN_ONLY_SCOPES = Object.freeze(['connect:manage']);
const DRIVE_READ = ['drive.files.list', 'drive.files.stat', 'drive.files.read', 'drive.quota.read', 'drive.changes.read', 'drive.drives.list'];
const DRIVE_WRITE = ['drive.files.create', 'drive.files.rename', 'drive.files.move', 'drive.files.trash', 'drive.files.restore',
  'drive.uploads.start', 'drive.uploads.status', 'drive.uploads.write', 'drive.uploads.finish', 'drive.uploads.cancel'];
// Overwriting an existing file's content in place. A separate grant from upload, so an upload ceiling never implies
// overwrite. Added 2026-10-19 once Connect (ca099bd) qualified it with an md5/version precondition; Storage needs it
// to save edits made on a mounted Google Drive.
const DRIVE_REPLACE = ['drive.files.replace'];
// The client ceiling: which Connect scopes and provider operations a consumer may ever hold.
export const CONNECT_CLIENT_AUTHORITY = Object.freeze({
  'xeno-storage': Object.freeze({ scopes: CONNECT_SCOPES, operations: Object.freeze([...DRIVE_READ, ...DRIVE_WRITE, ...DRIVE_REPLACE]) }),
  // The WEBSITE's Storage (services/webConnect.js). Not an OIDC client: no browser ever holds its token. It is minted
  // in-process for a live website session and is NEVER reachable by RFC 8693 exchange (connectExchangeGrant refuses it).
  'xeno-web-storage': Object.freeze({ scopes: CONNECT_SCOPES, operations: Object.freeze([...DRIVE_READ, ...DRIVE_WRITE, ...DRIVE_REPLACE]) }),
});
/** The website's first-party Connect consumer: minted server-side only, bound to a website session. */
export const CONNECT_WEB_CONSUMER = 'xeno-web-storage';

export function connectAuthorityForClient(clientId) {
  const c = CONNECT_CLIENT_AUTHORITY[clientId];
  return c ? { scopes: [...c.scopes], operations: [...c.operations] } : null;
}
