/**
 * XENO Depot — the Platform half of its authority seam (xeno-depot/docs/decisions/0001-depot-foundation.md §3).
 *
 * Depot is a separate resource server, like XENO Connect: it VERIFIES, it never issues, and nothing reaches Lore except
 * through Depot's gate. The gate asks this module, over a service-authenticated route (routes/depotAuthorityRoutes.js),
 * what a token may do on one repo right now. Platform owns four things here:
 *
 *   1. The `xeno-depot` audience (utils/oidcProvider.js DEPOT_AUDIENCE). The first-party Depot CLI (`xeno-depot-cli`,
 *      device grant or loopback PKCE) acts as the PERSON. A self-registered agent CLI (RFC 7591, depot:* only) acts as
 *      that person's own agent for the app — the XENO Tasks rule, reusing its helpers rather than a second copy — with
 *      the person's access, the way a GitHub App's user-to-server token carries the user's access.
 *   2. The door: product_access_policy row 'depot' (staff-only until counsel clears the name; opening it is an UPDATE).
 *   3. Per-repo grants in relationship_tuples, in Depot's own vocabulary:
 *        depot_repo:<repo id>#workspace@workspace:<id>    the one workspace a repo belongs to
 *        depot_repo:<repo id>#<permission>@user:<id>      an explicit grant (a person or an agent)
 *      Depot's words are not the platform's ranked roles (viewer < editor < admin), so they are resolved HERE, never by
 *      the generic `parent` rewrite in authzReBAC.js: the workspace edge is named `workspace`, not `parent`, on purpose.
 *   4. The ceiling: what a repo grant allows is cut to what the token's scopes allow.
 *
 * Everything is derived at read time on every call: a suspension, a removed membership, a revoked grant or an ended
 * sign-in session takes effect on Depot's next request without anything having to propagate it.
 */
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import {
  ACCESS_TOKEN_TYP, DEPOT_AUDIENCE, DEPOT_SCOPES, depotLoginClaims, getClient, getSigningKey, verifyDepotAccessToken,
} from '../utils/oidcProvider.js';
import { rightsOf } from './agentAccess.js';
import { resolvePrincipal } from './agentIdentity.js';
import { isStaffPrincipal, loadProductPolicy, evaluateProductAccess } from './productAccess.js';
import { getActingEntitlements } from './effectivePlan.js';
import { boundAgentFor, mcpAgentFor, getTask, TaskError } from './xenoTasks.js';
import { withTransaction } from './chatProjectAuthority.js';
import { UUID_RE } from '../utils/workspaceContext.js';

export { DEPOT_AUDIENCE };
export const DEPOT_PRODUCT = 'depot';
export const REPO_TYPE = 'depot_repo';

/** Depot's per-repo permissions (decision 0001 §3), and what each one carries with it. */
export const PERMISSIONS = Object.freeze(['read', 'write', 'review', 'merge', 'lock', 'admin']);
const IMPLIES = Object.freeze({
  read: ['read'],
  lock: ['lock', 'read'],
  review: ['review', 'read'],
  write: ['write', 'lock', 'read'],
  merge: ['merge', 'review', 'write', 'lock', 'read'],
  admin: ['admin', 'merge', 'review', 'write', 'lock', 'read'],
});
/** What a member's workspace role gives on every repo of that workspace, before any explicit grant. GitHub's model:
 *  org owners administer every repo; members get a base permission. Merging stays an explicit grant (a protected
 *  main, which a game project's assets need), so a plain member writes, locks and reviews but does not merge. */
const WORKSPACE_BASE = Object.freeze({
  owner: ['admin'], admin: ['admin'], editor: ['write', 'review'], reviewer: ['review'], viewer: ['read'], client: ['read'],
});
/** What each token scope allows at most. */
const SCOPE_CEILING = Object.freeze({
  'depot:read': ['read'],
  'depot:write': ['read', 'write', 'lock', 'review', 'merge'],
  'depot:admin': [...PERMISSIONS],
});

const REPO_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

export class DepotAuthorityError extends Error {
  constructor(code, status, message) { super(message || code); this.code = code; this.status = status; }
}

export function expand(permissions) {
  const out = new Set();
  for (const p of permissions) for (const q of IMPLIES[p] || []) out.add(q);
  return out;
}
export function ceilingFor(scopes) {
  return new Set([...scopes].flatMap((s) => SCOPE_CEILING[s] || []));
}
const ordered = (set) => PERMISSIONS.filter((p) => set.has(p));
function repoIdOf(repoId) {
  const id = String(repoId || '');
  if (!REPO_ID_RE.test(id)) throw new DepotAuthorityError('invalid_repo_id', 400, 'repo id must be 1-64 letters, digits, - or _');
  return id;
}
function scopeList(value) {
  return [...new Set(String(value || '').split(/\s+/).filter((s) => DEPOT_SCOPES.includes(s)))];
}

// ── Who is acting ────────────────────────────────────────────────────────────

/**
 * The acting party behind a verified Depot token.
 *   first-party client (xeno-depot-cli)  → the person
 *   self-registered client               → the person's own agent for that app (or the agent they bound it to on the
 *                                          consent screen), acting with the PERSON's access — never as the person
 *   internal MCP proxy (xeno-depot-mcp)  → minted in-process for /api/mcp callers (human, agent_for_person, or owner-capped agent)
 * `accountable` is always the human who answers for what is done.
 */
async function actorForToken(db, payload) {
  if (payload.client_id === DEPOT_MCP_CLIENT) {
    const p = await resolvePrincipal(db, String(payload.sub || ''));
    if (!p || !p.usable) throw new DepotAuthorityError('invalid_token', 401);
    if (p.kind === 'agent') {
      const accountableId = String(p.owner?.id || '');
      if (!accountableId || String(payload.act?.sub || '') !== accountableId) throw new DepotAuthorityError('invalid_token', 401);
      const via = payload.depot_via === 'agent_for_person' ? 'agent_for_person' : 'agent';
      return { principal: p, accountableId, via, clientId: DEPOT_MCP_CLIENT, scopes: scopeList(payload.scope), expiresAt: Number(payload.exp) * 1000 };
    }
    if (p.kind !== 'human') throw new DepotAuthorityError('invalid_token', 401);
    return { principal: p, accountableId: String(p.id), via: 'person', clientId: DEPOT_MCP_CLIENT, scopes: scopeList(payload.scope), expiresAt: Number(payload.exp) * 1000 };
  }
  const client = payload.client_id ? await getClient(db, payload.client_id) : null;
  if (!client) throw new DepotAuthorityError('invalid_token', 401);
  const person = String(payload.sub);
  // A token the Depot web page got from its browser session (browserDepotToken) lives only while that session does:
  // signing out deletes the user_sessions row, and the token, and every per-repo token exchanged from it, stop at once.
  if (client.client_id === DEPOT_WEB_CLIENT && !(await browserSessionLive(db, payload.bsid, person))) throw new DepotAuthorityError('invalid_token', 401);
  let principal;
  let via;
  if (client.dynamic) {
    const agentId = await boundAgentFor(db, person, client.client_id) || await mcpAgentFor(db, person, client.name);
    principal = await resolvePrincipal(db, agentId);
    if (!principal || principal.kind !== 'agent' || String(principal.owner?.id) !== person) throw new DepotAuthorityError('invalid_token', 401);
    via = 'agent_for_person';
  } else {
    principal = await resolvePrincipal(db, person);
    via = 'person';
  }
  return { principal, accountableId: person, via, clientId: client.client_id, scopes: scopeList(payload.scope), expiresAt: Number(payload.exp) * 1000 };
}

/** A signed-in website person (the workspace screens): acts as themself, with every Depot scope as the ceiling. */
export async function actorForSession(db, userId) {
  const principal = await resolvePrincipal(db, userId);
  if (!principal) throw new DepotAuthorityError('unknown_principal', 401);
  const accountable = principal.kind === 'agent' ? String(principal.owner.id) : String(principal.id);
  return { principal, accountableId: accountable, via: principal.kind === 'agent' ? 'agent' : 'person', clientId: null, scopes: [...DEPOT_SCOPES], expiresAt: null };
}

// ── The Depot web page (depot.xenosystem.ai): its browser session → a short Depot token (design 0006 §3) ───────────

/** The host sign-in client of depot.xenosystem.ai (routes/authRoutes.js HOST_SIGNIN_CLIENTS, migrate-oidc-clients.js). */
export const DEPOT_WEB_CLIENT = 'xeno-depot-web';
export const DEPOT_MCP_CLIENT = 'xeno-depot-mcp';
export const BROWSER_TOKEN_SECONDS = 300;
export const MCP_TOKEN_SECONDS = 120;
export const BROWSER_TOKEN_SCOPE = 'depot:read';
async function browserSessionLive(db, bsid, userId) {
  if (!bsid || !UUID_RE.test(String(bsid))) return false;
  const r = await db.query('SELECT 1 FROM user_sessions WHERE id = $1 AND user_id = $2 AND expires_at > NOW()', [String(bsid), String(userId)]);
  return r.rows.length === 1;
}

/**
 * The Depot scopes a person is entitled to hold on the web surface, derived from active workspace memberships and
 * explicit depot_repo grants. Never includes obliterate (never minted into any token). Every per-repo token is still
 * intersected with the person's exact grants on that repository at exchange time.
 */
export async function authorizedDepotScopesForUser(db, userId) {
  const uid = String(userId);
  const scopes = new Set(['depot:read']);
  const ws = (await db.query(
    `SELECT (w.owner_user_id::text = $1) AS owns, t.relation
       FROM workspaces w
       LEFT JOIN relationship_tuples t
         ON t.object_type = 'workspace' AND t.object_id = w.id::text
        AND t.subject_type = 'user' AND t.subject_id = $1
      WHERE w.status = 'active'
        AND (w.owner_user_id::text = $1 OR t.subject_id IS NOT NULL)`,
    [uid],
  )).rows;
  for (const r of ws) {
    // Workspace owner, admin, and editor can create repos (registerRepo needs depot:admin); per-repo permissions
    // remain strictly capped by WORKSPACE_BASE[role] + explicit grants on every existing repo.
    if (r.owns || r.relation === 'owner' || r.relation === 'admin' || r.relation === 'editor') {
      scopes.add('depot:write');
      scopes.add('depot:admin');
    } else if (r.relation === 'reviewer') {
      scopes.add('depot:write');
    }
  }
  if (!scopes.has('depot:admin')) {
    const grants = (await db.query(
      `SELECT DISTINCT relation FROM relationship_tuples
        WHERE object_type = $1 AND subject_type = 'user' AND subject_id = $2`,
      [REPO_TYPE, uid],
    )).rows;
    for (const g of grants) {
      if (g.relation === 'admin') { scopes.add('depot:write'); scopes.add('depot:admin'); }
      else if (['write', 'lock', 'review', 'merge'].includes(g.relation)) scopes.add('depot:write');
    }
  }
  return DEPOT_SCOPES.filter((s) => scopes.has(s));
}

/**
 * The page's Depot token (design 0006 §3, expanded for web write/admin flows in phase 5): an RFC 8693-style exchange
 * of the browser session on the existing provider, never a second issuer. Audience `xeno-depot` only, so no other API
 * accepts it. The subject is the PERSON (a browser session is never an agent's). Five minutes, authorized scopes only
 * (never obliterate), no refresh: the page asks again. Bound to the session by `bsid`, so sign-out ends it. Held in the
 * page's memory, never in storage; the route that calls this is same-origin and CSRF-checked (POST /api/auth/depot-token).
 */
export async function browserDepotToken(db, { userId, browserSid, iss, env = process.env }) {
  if (!(await browserSessionLive(db, browserSid, userId))) throw new DepotAuthorityError('invalid_session', 401);
  const principal = await resolvePrincipal(db, userId);
  if (!principal || principal.kind !== 'human') throw new DepotAuthorityError('invalid_session', 401);
  const scopes = await authorizedDepotScopesForUser(db, principal.id);
  const scopeStr = scopes.join(' ');
  const actor = { principal, accountableId: String(principal.id), via: 'person', clientId: DEPOT_WEB_CLIENT, scopes, expiresAt: null };
  const door = await doorFor(db, actor);
  if (!door.allowed) throw new DepotAuthorityError('depot_closed', 403, door.message || 'XENO Depot is not open to this account');
  const key = await getSigningKey(db);
  const now = Math.floor(Date.now() / 1000);
  const token = jwt.sign({
    iss, iat: now, sub: String(principal.id), aud: [DEPOT_AUDIENCE],
    ...depotLoginClaims(DEPOT_AUDIENCE, principal.id, env),
    scope: scopeStr, typ: ACCESS_TOKEN_TYP, jti: crypto.randomUUID(),
    client_id: DEPOT_WEB_CLIENT, azp: DEPOT_WEB_CLIENT, bsid: String(browserSid),
  }, key.privatePem, { algorithm: key.alg, keyid: key.kid, expiresIn: BROWSER_TOKEN_SECONDS, header: { typ: ACCESS_TOKEN_TYP, kid: key.kid } });
  return { access_token: token, token_type: 'Bearer', expires_in: BROWSER_TOKEN_SECONDS, scope: scopeStr };
}

/**
 * Short-lived server-to-server Depot token minted in-process for /api/mcp callers (phase4-shared-mcp).
 * Never handed to external browsers; expires in 120s; enforces product_access_policy 'depot' and preserves
 * agent owner-capping (`via: 'agent'`) or person-delegated OAuth attribution (`via: 'agent_for_person'`).
 */
export async function mcpDepotToken(db, callerActor, { scopes = ['depot:read'], iss, env = process.env } = {}) {
  if (!callerActor || !callerActor.id) throw new DepotAuthorityError('unknown_principal', 401);
  const principal = await resolvePrincipal(db, callerActor.id);
  if (!principal || !principal.usable) throw new DepotAuthorityError('unknown_principal', 401);
  if (principal.kind === 'service') throw new DepotAuthorityError('service_not_allowed', 403, 'A service account has no one accountable for it; use an agent.');
  const accountableId = principal.kind === 'agent' ? String(principal.owner?.id || '') : String(principal.id);
  if (!accountableId) throw new DepotAuthorityError('unknown_principal', 401);
  const oauthForOwner = principal.kind === 'agent'
    && callerActor.token?.via === 'oauth'
    && String(callerActor.token?.ownerId || '') === accountableId;
  const via = principal.kind === 'agent' ? (oauthForOwner ? 'agent_for_person' : 'agent') : 'person';
  const requested = [...new Set([].concat(scopes || ['depot:read']).map(String).filter((s) => DEPOT_SCOPES.includes(s)))];
  if (!requested.length) requested.push('depot:read');
  const allowedByAccount = new Set(await authorizedDepotScopesForUser(db, accountableId));
  const finalScopes = requested.filter((s) => allowedByAccount.has(s));
  if (!finalScopes.length) finalScopes.push('depot:read');
  const actor = { principal, accountableId, via, clientId: DEPOT_MCP_CLIENT, scopes: finalScopes, expiresAt: null };
  const door = await doorFor(db, actor);
  if (!door.allowed) throw new DepotAuthorityError('depot_closed', 403, door.message || 'XENO Depot is not open to this account');
  const key = await getSigningKey(db);
  const now = Math.floor(Date.now() / 1000);
  const scopeStr = finalScopes.join(' ');
  const token = jwt.sign({
    iss, iat: now, sub: String(principal.id), aud: [DEPOT_AUDIENCE],
    ...depotLoginClaims(DEPOT_AUDIENCE, principal.id, env),
    ...(principal.kind === 'agent' ? { act: { sub: accountableId }, depot_via: via } : {}),
    scope: scopeStr, typ: ACCESS_TOKEN_TYP, jti: crypto.randomUUID(),
    client_id: DEPOT_MCP_CLIENT, azp: DEPOT_MCP_CLIENT,
  }, key.privatePem, { algorithm: key.alg, keyid: key.kid, expiresIn: MCP_TOKEN_SECONDS, header: { typ: ACCESS_TOKEN_TYP, kid: key.kid } });
  return { access_token: token, token_type: 'Bearer', expires_in: MCP_TOKEN_SECONDS, scope: scopeStr };
}

// ── Headless agents: xdp_ credentials (decision 0001 §3, 0002 §2) ──────────────────────────────────────────────

const XDP_RE = /^xdp_([a-z0-9]{12})_([A-Za-z0-9_-]{43})$/;
const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');

/** A live xdp_ credential → the agent acting as ITSELF: its own grants, cut to its owner's, under the credential's scopes. */
async function actorForCredential(db, raw) {
  const m = XDP_RE.exec(String(raw || ''));
  if (!m) return null;
  const row = (await db.query(`SELECT id, token_hash, agent_user_id, scopes, expires_at, revoked_at
    FROM depot_agent_credentials WHERE token_prefix = $1`, [m[1]])).rows[0];
  if (!row || row.revoked_at || new Date(row.expires_at) <= new Date()) return null;
  const a = Buffer.from(row.token_hash, 'hex'); const b = Buffer.from(sha256(raw), 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const principal = await resolvePrincipal(db, row.agent_user_id);
  if (!principal || principal.kind !== 'agent') return null;
  db.query('UPDATE depot_agent_credentials SET last_used_at = now() WHERE id = $1', [row.id]).catch(() => {});
  return { principal, accountableId: String(principal.owner.id), via: 'agent', clientId: null,
    scopes: row.scopes.filter((s) => DEPOT_SCOPES.includes(s)), expiresAt: new Date(row.expires_at).getTime(), credentialId: String(row.id) };
}

async function manageableAgent(db, me, agentId) {
  if (!me || me.kind !== 'human') throw new DepotAuthorityError('not_allowed', 403, 'only a person issues an agent credential');
  if (!UUID_RE.test(String(agentId || ''))) throw new DepotAuthorityError('agent_not_found', 404);
  const p = await resolvePrincipal(db, agentId);
  if (!p || p.kind !== 'agent' || !(await rightsOf(db, me.id, agentId)).manage) throw new DepotAuthorityError('agent_not_found', 404);
  return p;
}

/** Issue an xdp_ credential for one of the caller's agents. The secret is returned ONCE and never stored. Needs the right
 *  to manage the agent (its owner, or an admin of the workspace a company agent belongs to). */
export async function issueAgentCredential(db, me, { agentId, scopes, label, days } = {}) {
  const agent = await manageableAgent(db, me, agentId);
  const sc = [...new Set(Array.isArray(scopes) && scopes.length ? scopes.map(String) : ['depot:read'])];
  if (sc.some((s) => !DEPOT_SCOPES.includes(s))) throw new DepotAuthorityError('invalid_scope', 400, `scopes are ${DEPOT_SCOPES.join(', ')}`);
  const d = Math.min(Math.max(parseInt(days, 10) || 90, 1), 365);
  const prefix = crypto.randomBytes(9).toString('base64').replace(/[^a-z0-9]/gi, '').toLowerCase().padEnd(12, '0').slice(0, 12);
  const token = `xdp_${prefix}_${crypto.randomBytes(32).toString('base64url')}`;
  const row = (await db.query(`INSERT INTO depot_agent_credentials (token_prefix, token_hash, agent_user_id, owner_user_id, scopes, label, expires_at)
    VALUES ($1, $2, $3, $4, $5, $6, now() + ($7 || ' days')::interval) RETURNING id, expires_at, created_at`,
  [prefix, sha256(token), agent.id, me.id, sc, String(label || '').replace(/[\u0000-\u001f]/g, '').slice(0, 80), String(d)])).rows[0];
  return { id: String(row.id), token, hint: `xdp_${prefix}_…`, agent: { id: String(agent.id), handle: agent.handle }, scopes: sc, expiresAt: row.expires_at };
}

/** The caller's live credentials (never the secrets): those they issued, and those on agents they manage. */
export async function listAgentCredentials(db, me) {
  if (!me || me.kind !== 'human') return { credentials: [] };
  const rows = (await db.query(`SELECT c.id, c.token_prefix, c.agent_user_id, c.owner_user_id, c.scopes, c.label, c.expires_at, c.last_used_at, c.created_at,
      u.username FROM depot_agent_credentials c JOIN users u ON u.id = c.agent_user_id
    WHERE c.revoked_at IS NULL AND c.expires_at > now() ORDER BY c.created_at DESC`)).rows;
  const out = [];
  for (const r of rows) {
    if (String(r.owner_user_id) !== String(me.id) && !(await rightsOf(db, me.id, r.agent_user_id)).manage) continue;
    out.push({ id: String(r.id), hint: `xdp_${r.token_prefix}_…`, agent: { id: String(r.agent_user_id), handle: r.username },
      scopes: r.scopes, label: r.label, expiresAt: r.expires_at, lastUsedAt: r.last_used_at, createdAt: r.created_at });
  }
  return { credentials: out };
}

/** Revoke one credential: its issuer, or anyone who manages its agent. Takes effect on Depot's next request. */
export async function revokeAgentCredential(db, me, credentialId) {
  if (!me || me.kind !== 'human' || !UUID_RE.test(String(credentialId || ''))) throw new DepotAuthorityError('credential_not_found', 404);
  const row = (await db.query('SELECT id, agent_user_id, owner_user_id FROM depot_agent_credentials WHERE id = $1 AND revoked_at IS NULL', [credentialId])).rows[0];
  if (!row || (String(row.owner_user_id) !== String(me.id) && !(await rightsOf(db, me.id, row.agent_user_id)).manage)) {
    throw new DepotAuthorityError('credential_not_found', 404);
  }
  await db.query('UPDATE depot_agent_credentials SET revoked_at = now() WHERE id = $1', [row.id]);
  return { id: String(row.id), revoked: true };
}

// ── RFC 8693 token exchange for Lore (decision 0001 §3, amended: Lore v0.14.0 verifies at+jwt itself) ───────────
//
// Lore's server checks our JWTs natively (jwt_issuer, jwt_audience ["xeno-depot"], jwt_typ "at+jwt") and enforces
// per-repo grants carried IN the token (resource_claim "depot_resources", resource_id_template "depot-{id}"), so the
// Lore protocol path needs no call back here. Its client exchanges per repository ("partition"):
//   subject_token_type …:access_token  + resource=<DEPOT_ORIGIN>/repos/<repo id>  → a token for that ONE repo
//   subject_token_type urn:lore:params:oauth:token-type:api-key (an xdp_ credential), no resource
//                                                                                → the agent's own session token,
//                                                                                  which is then exchanged per repo
// The grants are read from relationship_tuples AT EXCHANGE TIME and the token lives at most 15 minutes, so a revoked
// grant, a closed door or a suspension takes effect on the next exchange. Mapping (XO - DEPOT, from Lore's source):
// read → [] (any entry implies read) · write, lock → write · merge → write, push-protected · review → none (Depot
// REST only) · admin → write, push-protected, owner, admin, migrate, presign. `obliterate` (destroying history) is
// never put in a token: it is irreversible and stays a deliberate operator act.
export const LORE_API_KEY_TOKEN_TYPE = 'urn:lore:params:oauth:token-type:api-key';
const ACCESS_TOKEN_TYPE = 'urn:ietf:params:oauth:token-type:access_token';
export const DEPOT_TOKEN_SECONDS = 900;
export const RUN_TOKEN_MAX_SECONDS = 7200;   // a CI run's archive token: the run's deadline, never more than 2 hours
const RUN_ID_RE = /^[A-Za-z0-9_-]{1,80}$/;
const LORE_ACTIONS = Object.freeze({
  read: [], write: ['write'], lock: ['write'], review: [], merge: ['write', 'push-protected'],
  admin: ['write', 'push-protected', 'owner', 'admin', 'migrate', 'presign'],
});
export function loreActions(permissions) {
  return [...new Set([...permissions].flatMap((p) => LORE_ACTIONS[p] || []))].sort();
}
export function depotOrigin(env = process.env) {
  const o = String(env.XENO_DEPOT_ORIGIN || 'https://depot.xenosystem.ai').replace(/\/+$/, '');
  try { const u = new URL(o); if (u.protocol === 'https:' && u.origin === o) return o; } catch { /* fall through */ }
  throw new Error('XENO_DEPOT_ORIGIN must be an https origin');
}
const exchangeError = (error, description, statusCode = 400) => Object.assign(new Error(description), { oauthError: error, statusCode });

/** Does this token-endpoint request belong to Depot? Decided before the platform's own (DPoP) exchange runs. */
export function isDepotExchange(body = {}, env = process.env) {
  if (body.subject_token_type === LORE_API_KEY_TOKEN_TYPE) return true;
  if (typeof body.resource === 'string' && body.resource.startsWith(`${depotOrigin(env)}/`)) return true;
  if (body.audience === DEPOT_AUDIENCE) return true;
  try { const aud = jwt.decode(String(body.subject_token || ''))?.aud; return Array.isArray(aud) ? aud.includes(DEPOT_AUDIENCE) : aud === DEPOT_AUDIENCE; }
  catch { return false; }
}

/** The actor behind an exchange subject: an xdp_ credential, a Depot sign-in, or an agent session token minted from an
 *  xdp_ credential (whose credential is checked again). A token minted for ONE repo is never a subject. */
async function actorForSubject(db, { subjectToken, subjectTokenType }) {
  if (subjectTokenType === LORE_API_KEY_TOKEN_TYPE) {
    const a = await actorForCredential(db, subjectToken);
    if (!a) throw exchangeError('invalid_grant', 'the credential is unknown, revoked or expired');
    return a;
  }
  if (subjectTokenType !== ACCESS_TOKEN_TYPE) throw exchangeError('invalid_request', 'unsupported subject_token_type');
  let payload;
  try { payload = await verifyDepotAccessToken(db, String(subjectToken || '')); } catch { payload = null; }
  if (!payload) throw exchangeError('invalid_grant', 'the subject token is not a valid XENO Depot token');
  if (payload.depot_resources !== undefined) throw exchangeError('invalid_grant', 'a token for one repo cannot be exchanged again');
  if (payload.xdp_cred) {
    const a = await actorForAgentSession(db, payload);
    if (!a) throw exchangeError('invalid_grant', 'the credential behind this token is no longer valid');
    return a;
  }
  try { return await actorForToken(db, payload); } catch { throw exchangeError('invalid_grant', 'the subject token is not a valid XENO Depot token'); }
}
/** A token minted from an agent's xdp_ credential: the credential is read again, so revoking it ends the token at once. */
async function actorForAgentSession(db, payload) {
  const row = (await db.query(`SELECT agent_user_id, scopes FROM depot_agent_credentials
    WHERE id = $1 AND revoked_at IS NULL AND expires_at > now()`, [String(payload.xdp_cred)])).rows[0];
  if (!row || String(row.agent_user_id) !== String(payload.sub)) return null;
  const principal = await resolvePrincipal(db, row.agent_user_id);
  if (!principal || principal.kind !== 'agent') return null;
  return { principal, accountableId: String(principal.owner.id), via: 'agent', clientId: null,
    scopes: row.scopes.filter((s) => DEPOT_SCOPES.includes(s)), expiresAt: Number(payload.exp) * 1000, credentialId: String(payload.xdp_cred) };
}
/** A token for ONE repo (XO - DEPOT, 2026-11-22: Depot's repo view asks "what may the bearer of this token do on the repo it
 *  names?"). Read-only by construction: its actor carries the repo (`onlyRepo`) and the Lore actions the token itself grants
 *  (`tokenActions`); authorityFor answers for that repo only, capped by them; every other route refuses the token. Who it
 *  speaks for is resolved live as for any token: a person's (its client), or an agent's (its credential, read again). */
async function actorForRepoToken(db, payload) {
  const res = Array.isArray(payload.depot_resources) && payload.depot_resources.length === 1 ? payload.depot_resources[0] : null;
  const m = res && /^depot-(.+)$/.exec(String(res.resource_id || ''));
  if (!m || !Array.isArray(res.permission)) return null;
  let repo; try { repo = repoIdOf(m[1]); } catch { return null; }
  let actor;
  if (payload.xdp_cred) actor = await actorForAgentSession(db, payload);
  else { try { actor = await actorForToken(db, payload); } catch { actor = null; } }
  if (!actor) return null;
  // its source's scopes stay as they are (they decide the live grants); the scopes the token was ISSUED with are a second
  // ceiling, applied in authorityFor (a run token is depot:read even when its agent's credential is depot:write)
  return { ...actor, issuedScopes: scopeList(payload.scope).filter((s) => DEPOT_SCOPES.includes(s)), onlyRepo: repo, tokenActions: res.permission.map(String), runId: payload.depot_run?.id ? String(payload.depot_run.id) : null };
}

/**
 * The exchange. Returns the RFC 8693 response. `iss` is the token endpoint's own issuer (oauth2Routes issuerForHost),
 * which must equal Lore's configured jwt_issuer and serve discovery at <iss>/.well-known/openid-configuration.
 */
export async function depotExchangeGrant(db, { subjectToken, subjectTokenType, resource, iss, scope: requestedScope, run = null, env = process.env }) {
  const origin = depotOrigin(env);
  // A RUN token (orchestrator ruling for XO - RUNNER, 2026-11-21): a CI machine fetches one repo's archive itself. Asked
  // by Runner's own agent with its xdp_ credential, never by a person's sign-in; read on exactly one repo, nothing else;
  // carries the run id; lives until the run's deadline, at most RUN_TOKEN_MAX_SECONDS. A broader request is refused, not
  // narrowed, so a caller can never believe it holds more than it does.
  let runDeadline = null;
  if (run) {
    if (subjectTokenType !== LORE_API_KEY_TOKEN_TYPE) throw exchangeError('invalid_request', 'a run token is asked for with an agent credential (xdp_)');
    if (!resource) throw exchangeError('invalid_target', `a run token names its repo: resource=${origin}/repos/<repo id>`);
    if (!RUN_ID_RE.test(String(run.id || ''))) throw exchangeError('invalid_request', 'depot_run_id must be 1-80 letters, digits, - or _');
    runDeadline = Number(run.deadline);
    if (!Number.isInteger(runDeadline) || runDeadline <= Math.floor(Date.now() / 1000)) throw exchangeError('invalid_request', 'depot_run_deadline must be a future unix time');
    const asked = String(requestedScope || 'depot:read').split(/\s+/).filter(Boolean);
    if (asked.some((s) => s !== 'depot:read')) throw exchangeError('invalid_scope', 'a run token is read-only: scope may only be depot:read');
  }
  const actor = await actorForSubject(db, { subjectToken, subjectTokenType });
  const door = await doorFor(db, actor);
  if (!door.allowed) throw exchangeError('access_denied', door.message || 'XENO Depot is not open to this account', 403);
  const claims = {};
  let scope = run ? ['depot:read'] : actor.scopes;
  if (resource !== undefined && resource !== null && resource !== '') {
    const m = new RegExp(`^${origin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/repos/([^/?#]+)$`).exec(String(resource));
    if (!m) throw exchangeError('invalid_target', `resource must be ${origin}/repos/<repo id>`);
    let id;
    try { id = repoIdOf(m[1]); } catch { throw exchangeError('invalid_target', 'not a Depot repo id'); }
    const workspaceId = await repoWorkspace(db, id);
    const perms = workspaceId ? await effectivePermissions(db, actor, id, workspaceId) : new Set();
    if (!perms.has('read')) throw exchangeError('invalid_target', 'no access to that repo');   // never confirms the repo exists
    claims.depot_resources = [{ resource_id: `depot-${id}`, permission: run ? [] : loreActions(perms) }];   // [] = read in Lore
    // an agent's per-repo token names the credential it came from, so the authority can read it again (actorForRepoToken)
    if (actor.credentialId) claims.xdp_cred = actor.credentialId;
    if (run) claims.depot_run = { id: String(run.id) };
  } else if (subjectTokenType === LORE_API_KEY_TOKEN_TYPE) {
    claims.xdp_cred = actor.credentialId;                       // the agent's session token; exchanged again per repo
  } else {
    throw exchangeError('invalid_target', `resource is required: ${origin}/repos/<repo id>`);
  }
  const p = actor.principal;
  const now = Math.floor(Date.now() / 1000);
  const subjectExp = actor.expiresAt ? Math.floor(actor.expiresAt / 1000) : now + DEPOT_TOKEN_SECONDS;
  const expiresIn = run
    ? Math.min(RUN_TOKEN_MAX_SECONDS, runDeadline - now, subjectExp - now)
    : Math.min(DEPOT_TOKEN_SECONDS, subjectExp - now);
  if (expiresIn <= 0) throw exchangeError('invalid_grant', 'the subject has expired');
  const sourcePayload = subjectTokenType === ACCESS_TOKEN_TYPE ? jwt.decode(String(subjectToken)) : null;
  const key = await getSigningKey(db);
  const token = jwt.sign({
    iss, iat: now, sub: String(p.id), aud: [DEPOT_AUDIENCE],
    // Lore records `identity` as creator and lock owner: the stable account id, never a display name (a rename must not
    // orphan a lock). For an agent it is the agent's own account id; the person who answers for it is `act`.
    identity: String(p.id),
    ...(p.kind === 'agent' ? { act: { sub: actor.accountableId } } : {}),
    ...(actor.clientId === DEPOT_MCP_CLIENT && p.kind === 'agent' ? { depot_via: actor.via } : {}),
    root_domains: [new URL(origin).hostname],                   // Lore's anti-exfiltration check (fixed claim name)
    scope: scope.join(' '), typ: ACCESS_TOKEN_TYP, jti: crypto.randomUUID(),
    ...(actor.clientId ? { client_id: actor.clientId, azp: actor.clientId } : {}),
    ...(sourcePayload?.sid ? { sid: sourcePayload.sid, auth_epoch: sourcePayload.auth_epoch, auth_time: sourcePayload.auth_time } : {}),
    ...(sourcePayload?.bsid ? { bsid: sourcePayload.bsid } : {}),   // a web page's token: its per-repo tokens end at sign-out too
    ...claims,
  }, key.privatePem, { algorithm: key.alg, keyid: key.kid, expiresIn, header: { typ: ACCESS_TOKEN_TYP, kid: key.kid } });
  return { access_token: token, issued_token_type: ACCESS_TOKEN_TYPE, token_type: 'Bearer', expires_in: expiresIn, scope: scope.join(' ') };
}

export async function verifyToken(db, token, { repoToken = false } = {}) {
  if (String(token || '').startsWith('xdp_')) {
    const actor = await actorForCredential(db, token);
    if (!actor) throw new DepotAuthorityError('invalid_token', 401);
    return actor;
  }
  // A token minted for ONE repo is accepted only where the caller asks what it may do on that repo (repoToken: the /token
  // route), read-only; everywhere else it is refused, as it is as an exchange subject.
  if (repoToken) {
    let payload; try { payload = await verifyDepotAccessToken(db, String(token || '')); } catch { payload = null; }
    if (payload && payload.depot_resources !== undefined) {
      const actor = await actorForRepoToken(db, payload);
      if (!actor) throw new DepotAuthorityError('invalid_token', 401);
      return actor;
    }
  }
  // A JWT: a Depot sign-in, or an agent session token from an xdp_ exchange (its credential checked again).
  try { return await actorForSubject(db, { subjectToken: token, subjectTokenType: ACCESS_TOKEN_TYPE }); } catch {
    throw new DepotAuthorityError('invalid_token', 401);
  }
}

/** The door: is this principal let into Depot at all (product_access_policy 'depot'). Fails closed on no row. */
export async function doorFor(db, actor) {
  // Re-read now, never from the actor object: a suspension between two calls must close the door on the second one.
  const p = actor.principal ? await resolvePrincipal(db, actor.principal.id) : null;
  if (!p || !p.usable) return { allowed: false, reason: p ? p.unusableReason : 'unknown_principal', message: null };
  if (p.kind === 'service') return { allowed: false, reason: 'service_not_allowed', message: 'A service account has no one accountable for it; use an agent.' };
  const policy = await loadProductPolicy(db, DEPOT_PRODUCT);
  if (!policy) return { allowed: false, reason: 'no_policy', message: 'XENO Depot is not open yet.' };
  const entitlements = policy.access === 'paid-plan' ? (await getActingEntitlements(db, actor.accountableId)).entitlements : {};
  const v = evaluateProductAccess({ product: DEPOT_PRODUCT, policy, entitlements, staff: isStaffPrincipal(p) });
  return { allowed: v.allowed, reason: v.reason, message: v.message };
}

// ── Repo grants ─────────────────────────────────────────────────────────────

/** The workspace a repo belongs to, or null if the repo is not registered. */
export async function repoWorkspace(db, repoId) {
  const r = (await db.query(
    `SELECT subject_id FROM relationship_tuples WHERE object_type = $1 AND object_id = $2 AND relation = 'workspace' AND subject_type = 'workspace'`,
    [REPO_TYPE, repoId])).rows;
  return r.length ? String(r[0].subject_id) : null;
}

/** The workspace relations a user holds, the owner column included; empty when the workspace is not active. */
async function workspaceRelations(db, workspaceId, userId) {
  const r = (await db.query(
    `SELECT (w.owner_user_id::text = $2) AS owns,
            ARRAY(SELECT t.relation FROM relationship_tuples t WHERE t.object_type = 'workspace' AND t.object_id = $1
                     AND t.subject_type = 'user' AND t.subject_id = $2) AS relations
       FROM workspaces w WHERE w.id::text = $1 AND w.status = 'active'`, [workspaceId, String(userId)])).rows[0];
  if (!r) return [];
  return [...(r.owns ? ['owner'] : []), ...(r.relations || [])];
}

/** One user's permissions on one repo: their workspace role's base, plus their explicit grants. No ceiling applied. */
async function userPermissions(db, repoId, workspaceId, userId) {
  const held = [];
  for (const rel of await workspaceRelations(db, workspaceId, userId)) held.push(...(WORKSPACE_BASE[rel] || []));
  const grants = (await db.query(
    `SELECT relation FROM relationship_tuples WHERE object_type = $1 AND object_id = $2 AND subject_type = 'user' AND subject_id = $3`,
    [REPO_TYPE, repoId, String(userId)])).rows.map((r) => r.relation).filter((rel) => PERMISSIONS.includes(rel));
  return expand([...held, ...grants]);
}

/** What `actor` may do on a registered repo, ceiling applied. An agent acting on its own holds its own grants cut to
 *  its owner's (agents are owner-capped everywhere); one acting for its person holds the person's. */
async function effectivePermissions(db, actor, repoId, workspaceId) {
  const p = actor.principal;
  let held;
  if (actor.via === 'agent_for_person' || actor.via === 'person') {
    held = await userPermissions(db, repoId, workspaceId, actor.accountableId);
  } else {
    const own = await userPermissions(db, repoId, workspaceId, p.id);
    const owner = await userPermissions(db, repoId, workspaceId, actor.accountableId);
    held = new Set([...own].filter((x) => owner.has(x)));
  }
  const ceiling = ceilingFor(actor.scopes);
  return new Set([...held].filter((x) => ceiling.has(x)));
}

function principalView(actor) {
  const p = actor.principal;
  return {
    id: String(p.id), kind: p.kind, handle: p.handle || null,
    accountableUserId: actor.accountableId, via: actor.via, clientId: actor.clientId,
  };
}

/**
 * The gate's question: what may this actor do, on this repo (optional), right now. Always answers; a refused door or an
 * unknown repo is a verdict, not an error, so the gate can say exactly why.
 */
export async function authorityFor(db, actor, { repoId = null } = {}) {
  const door = await doorFor(db, actor);
  const out = {
    principal: principalView(actor), door, scopes: actor.scopes,
    authorityExpiresAt: actor.expiresAt, repo: null,
  };
  // a token for one repo answers for that repo only (actorForRepoToken)
  if (actor.onlyRepo && (!repoId || repoIdOf(repoId) !== actor.onlyRepo)) throw new DepotAuthorityError('repo_not_in_token', 403, 'this token is for one repo; ask about that repo');
  if (!repoId) return out;
  const id = repoIdOf(repoId);
  const workspaceId = await repoWorkspace(db, id);
  let permissions = door.allowed && workspaceId ? ordered(await effectivePermissions(db, actor, id, workspaceId)) : [];
  // ...and never for more than the token itself grants: a permission counts only if every Lore action it needs is in the
  // token (read and review need none), so a read-only run token is never reported as able to write
  if (actor.onlyRepo) {
    const has = new Set(actor.tokenActions), issued = ceilingFor(actor.issuedScopes);
    permissions = permissions.filter((p) => issued.has(p) && (LORE_ACTIONS[p] || []).every((a) => has.has(a)));
    out.scopes = actor.issuedScopes; out.runId = actor.runId;
  }
  out.repo = { id, registered: Boolean(workspaceId), workspaceId, permissions };
  return out;
}

async function requireDoor(db, actor) {
  const door = await doorFor(db, actor);
  if (!door.allowed) throw new DepotAuthorityError('door_closed', 403, door.message || 'XENO Depot is not open to this account');
}
function requireScope(actor, scope) {
  if (!actor.scopes.includes(scope)) throw new DepotAuthorityError('insufficient_scope', 403, `this sign-in lacks ${scope}`);
}
async function requireRepoPermission(db, actor, repoId, permission) {
  const workspaceId = await repoWorkspace(db, repoId);
  if (!workspaceId) throw new DepotAuthorityError('repo_not_found', 404);
  const perms = await effectivePermissions(db, actor, repoId, workspaceId);
  if (!perms.has('read')) throw new DepotAuthorityError('repo_not_found', 404);   // never confirm a repo to someone who cannot read it
  if (!perms.has(permission)) throw new DepotAuthorityError('not_allowed', 403, `needs ${permission} on this repo`);
  return workspaceId;
}

/**
 * Depot created a repo: record which workspace it belongs to and make the accountable person its admin. Called by
 * Depot BEFORE it reports the repo as created, so a repo never exists without an owner here. Needs depot:admin and a
 * workspace role that may create (owner, admin or member). Repeating the same registration answers the same result.
 */
export async function registerRepo(db, actor, { repoId, workspaceId }) {
  const id = repoIdOf(repoId);
  if (!UUID_RE.test(String(workspaceId || ''))) throw new DepotAuthorityError('workspace_required', 400);
  await requireDoor(db, actor);
  requireScope(actor, 'depot:admin');
  const rels = await workspaceRelations(db, String(workspaceId), actor.accountableId);
  if (!rels.some((r) => ['owner', 'admin', 'editor'].includes(r))) throw new DepotAuthorityError('not_allowed', 403, 'only a workspace owner, admin or member can create a repo there');
  return withTransaction(db, async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`${REPO_TYPE}:${id}`]);
    const existing = await repoWorkspace(tx, id);
    if (existing && existing !== String(workspaceId)) throw new DepotAuthorityError('repo_exists', 409, 'that repo id belongs to another workspace');
    if (!existing) {
      await tx.query(`INSERT INTO relationship_tuples (object_type, object_id, relation, subject_type, subject_id)
        VALUES ($1, $2, 'workspace', 'workspace', $3), ($1, $2, 'admin', 'user', $4) ON CONFLICT DO NOTHING`,
      [REPO_TYPE, id, String(workspaceId), actor.accountableId]);
      // An agent acting as itself (an xdp_ credential) holds only its OWN grants, capped by its owner's. Without its own
      // admin it would hold nothing on the repo it just created (XO - DEPOT's service agent, 2026-11-21). The cap still
      // applies: its owner is the accountable admin above, and its credential's scopes cut what it may use.
      if (actor.via === 'agent' && actor.principal?.kind === 'agent') {
        await tx.query(`INSERT INTO relationship_tuples (object_type, object_id, relation, subject_type, subject_id)
          VALUES ($1, $2, 'admin', 'user', $3) ON CONFLICT DO NOTHING`, [REPO_TYPE, id, String(actor.principal.id)]);
      }
    }
    return { id, workspaceId: String(workspaceId), created: !existing };
  });
}

/** Depot deleted a repo: remove every tuple it had. Needs depot:admin and admin on the repo. */
export async function unregisterRepo(db, actor, { repoId }) {
  const id = repoIdOf(repoId);
  await requireDoor(db, actor);
  requireScope(actor, 'depot:admin');
  await requireRepoPermission(db, actor, id, 'admin');
  const r = await db.query('DELETE FROM relationship_tuples WHERE object_type = $1 AND object_id = $2', [REPO_TYPE, id]);
  return { id, removed: r.rowCount };
}

/** Everyone with an explicit grant on a repo, and the workspace it inherits from. Needs read on it. */
export async function listGrants(db, actor, { repoId }) {
  const id = repoIdOf(repoId);
  await requireDoor(db, actor);
  const workspaceId = await requireRepoPermission(db, actor, id, 'read');
  const rows = (await db.query(
    `SELECT t.relation, t.subject_id, t.created_at, COALESCE(u.display_name, u.username) AS name, u.username,
            (ai.user_id IS NOT NULL) AS is_agent
       FROM relationship_tuples t JOIN users u ON u.id::text = t.subject_id
       LEFT JOIN agent_identities ai ON ai.user_id = u.id
      WHERE t.object_type = $1 AND t.object_id = $2 AND t.subject_type = 'user'
      ORDER BY t.created_at, t.subject_id`, [REPO_TYPE, id])).rows;
  return {
    repoId: id, workspaceId,
    grants: rows.filter((r) => PERMISSIONS.includes(r.relation)).map((r) => ({
      userId: String(r.subject_id), handle: r.username, name: r.name, kind: r.is_agent ? 'agent' : 'human',
      permission: r.relation, grantedAt: r.created_at,
    })),
  };
}

/** Who may be granted on a repo: a usable person in its workspace, or a usable agent whose owner is one. */
async function assertGrantee(db, workspaceId, userId) {
  if (!UUID_RE.test(String(userId || ''))) throw new DepotAuthorityError('invalid_user', 400);
  const p = await resolvePrincipal(db, userId);
  if (!p || !p.usable || p.kind === 'service') throw new DepotAuthorityError('invalid_user', 400, 'that account cannot hold a grant');
  const member = p.kind === 'agent' ? String(p.owner.id) : String(p.id);
  if (!(await workspaceRelations(db, workspaceId, member)).length) throw new DepotAuthorityError('not_a_member', 400, 'grants go to people in the repo’s workspace, or to their agents');
  return p;
}

/** Give one permission on a repo. Needs depot:admin and admin on the repo. */
export async function grant(db, actor, { repoId, userId, permission }) {
  const id = repoIdOf(repoId);
  if (!PERMISSIONS.includes(permission)) throw new DepotAuthorityError('invalid_permission', 400, `permission is one of ${PERMISSIONS.join(', ')}`);
  await requireDoor(db, actor);
  requireScope(actor, 'depot:admin');
  const workspaceId = await requireRepoPermission(db, actor, id, 'admin');
  await assertGrantee(db, workspaceId, userId);
  const r = await db.query(`INSERT INTO relationship_tuples (object_type, object_id, relation, subject_type, subject_id)
    VALUES ($1, $2, $3, 'user', $4) ON CONFLICT DO NOTHING`, [REPO_TYPE, id, permission, String(userId)]);
  return { repoId: id, userId: String(userId), permission, added: r.rowCount === 1 };
}

/** Take one permission away. Needs depot:admin and admin on the repo. The last admin cannot be removed: a repo
 *  always has someone who can manage it (workspace owners and admins also administer it through their role). */
export async function revoke(db, actor, { repoId, userId, permission }) {
  const id = repoIdOf(repoId);
  if (!PERMISSIONS.includes(permission)) throw new DepotAuthorityError('invalid_permission', 400);
  await requireDoor(db, actor);
  requireScope(actor, 'depot:admin');
  await requireRepoPermission(db, actor, id, 'admin');
  return withTransaction(db, async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`${REPO_TYPE}:${id}`]);
    if (permission === 'admin') {
      const admins = (await tx.query(`SELECT count(*)::int AS n FROM relationship_tuples WHERE object_type = $1 AND object_id = $2
        AND relation = 'admin' AND subject_type = 'user'`, [REPO_TYPE, id])).rows[0].n;
      const holds = (await tx.query(`SELECT 1 FROM relationship_tuples WHERE object_type = $1 AND object_id = $2 AND relation = 'admin'
        AND subject_type = 'user' AND subject_id = $3`, [REPO_TYPE, id, String(userId)])).rows.length;
      if (holds && admins <= 1) throw new DepotAuthorityError('last_admin', 409, 'a repo keeps at least one admin; grant another first');
    }
    const r = await tx.query(`DELETE FROM relationship_tuples WHERE object_type = $1 AND object_id = $2 AND relation = $3
      AND subject_type = 'user' AND subject_id = $4`, [REPO_TYPE, id, permission, String(userId)]);
    return { repoId: id, userId: String(userId), permission, removed: r.rowCount === 1 };
  });
}

/** The repos an actor can read in one workspace (the workspace screens' repo list reads Depot for names; this says which ids). */
export async function readableRepos(db, actor, { workspaceId }) {
  if (!UUID_RE.test(String(workspaceId || ''))) throw new DepotAuthorityError('workspace_required', 400);
  await requireDoor(db, actor);
  const ids = (await db.query(`SELECT object_id FROM relationship_tuples WHERE object_type = $1 AND relation = 'workspace'
    AND subject_type = 'workspace' AND subject_id = $2 ORDER BY object_id`, [REPO_TYPE, String(workspaceId)])).rows.map((r) => r.object_id);
  const out = [];
  for (const id of ids) {
    const perms = await effectivePermissions(db, actor, id, String(workspaceId));
    if (perms.has('read')) out.push({ id, permissions: ordered(perms) });
  }
  return { workspaceId: String(workspaceId), repos: out };
}

const TASK_KEY_RE = /^T-(\d+)$/i;
const MAX_TASK_SUMMARY_KEYS = 50;
const MAX_RESOLVE_HANDLES = 100;

/**
 * Batch task-summary lookup for Depot Web + Desktop (`POST /api/depot/tasks-summary`).
 * Enforces active workspace membership and per-task read visibility (`xenoTasks.getTask`).
 * Caps lookups at 50 unique keys per call; invisible or cross-workspace tasks are silently omitted.
 */
export async function tasksSummaryForUser(db, me, { workspace_id, workspaceId, keys } = {}) {
  const wsId = String(workspace_id || workspaceId || '');
  if (!UUID_RE.test(wsId)) throw new DepotAuthorityError('workspace_required', 400, 'workspace_id must be a valid UUID');
  if (!me || !me.id) throw new DepotAuthorityError('unknown_principal', 401);
  const rels = await workspaceRelations(db, wsId, me.id);
  if (!rels.length) throw new DepotAuthorityError('not_a_member', 403, 'not a member of this workspace');
  const rawList = Array.isArray(keys) ? keys : [];
  const numbers = [];
  const seen = new Set();
  for (const raw of rawList) {
    const m = TASK_KEY_RE.exec(String(raw || '').trim());
    if (!m) continue;
    const n = Number(m[1]);
    if (!Number.isSafeInteger(n) || n <= 0 || seen.has(n)) continue;
    seen.add(n);
    numbers.push(n);
    if (numbers.length >= MAX_TASK_SUMMARY_KEYS) break;
  }
  if (!numbers.length) return { tasks: {} };

  const inWs = (await db.query(
    `SELECT DISTINCT t.number
       FROM tasks t
       LEFT JOIN chat_projects p ON p.id = t.project_id
       LEFT JOIN workspaces w ON w.id::text = $1 AND w.status = 'active'
      WHERE t.deleted_at IS NULL
        AND t.number = ANY($2::bigint[])
        AND (
              (t.project_id IS NOT NULL AND p.workspace_id::text = $1)
              OR (t.project_id IS NULL AND w.owner_user_id IS NOT NULL AND t.owner_user_id = w.owner_user_id)
            )
      ORDER BY t.number ASC`,
    [wsId, numbers],
  )).rows.map((r) => Number(r.number));

  const tasks = {};
  for (const n of inWs) {
    const key = `T-${n}`;
    try {
      const t = await getTask(db, me, key);
      tasks[t.key] = {
        key: t.key,
        title: t.title,
        status: t.status,
        assignee: t.assignee?.name || t.delegate?.name || null,
        url: `https://xenosystem.ai/workspace/tasks/${encodeURIComponent(t.key)}`,
      };
    } catch (e) {
      if (!(e instanceof TaskError)) throw e;
    }
  }
  return { tasks };
}

/**
 * Service-authenticated handle resolution for Depot CODEOWNERS (`POST /api/depot/authority/resolve-handles`).
 * Maps `@handle` / `handle` -> `user:<uuid>` strictly scoped to active members of an active workspace.
 */
export async function resolveHandles(db, { workspace_id, workspaceId, handles } = {}) {
  const wsId = String(workspace_id || workspaceId || '');
  if (!UUID_RE.test(wsId)) throw new DepotAuthorityError('workspace_required', 400, 'workspace_id must be a valid UUID');
  const rawList = Array.isArray(handles) ? handles : [];
  const normalized = [];
  const seen = new Set();
  for (const raw of rawList) {
    const h = String(raw || '').trim().replace(/^@+/, '').toLowerCase();
    if (!h || h.length > 80 || seen.has(h)) continue;
    seen.add(h);
    normalized.push(h);
    if (normalized.length >= MAX_RESOLVE_HANDLES) break;
  }
  if (!normalized.length) return { resolved: {} };

  const rows = (await db.query(
    `SELECT DISTINCT u.id, LOWER(u.username) AS handle
       FROM workspaces w
       JOIN users u
         ON (
              u.id = w.owner_user_id
              OR EXISTS (
                SELECT 1 FROM relationship_tuples t
                 WHERE t.object_type = 'workspace'
                   AND t.object_id = w.id::text
                   AND t.subject_type = 'user'
                   AND t.subject_id = u.id::text
              )
            )
      WHERE w.id::text = $1
        AND w.status = 'active'
        AND COALESCE(u.is_active, true) = true
        AND COALESCE(u.status, 'active') = 'active'
        AND LOWER(u.username) = ANY($2::text[])`,
    [wsId, normalized],
  )).rows;

  const resolved = {};
  for (const r of rows) {
    if (r.handle && r.id) resolved[r.handle] = `user:${String(r.id)}`;
  }
  return { resolved };
}
