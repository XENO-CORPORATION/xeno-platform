/**
 * animaConnectors.js — Opt-in per-Mind external connector engine backed by XENO Post.
 *
 * Security invariants (fail-closed):
 *   1. ZERO SILENT ACCESS: A channel connected in XENO Post is NEVER accessible to an Anima Mind
 *      until the human owner explicitly inserts/enables a row in `anima_connector_grants` for that Mind.
 *   2. STRICT OAUTH RETURN ALLOWLIST: `returnTo` passed to XENO Post OAuth is strictly limited to
 *      `https://xenosystem.ai/anima/oauth-complete` (or `https://xenostudio.ai/anima/oauth-complete`).
 *      Caller-supplied arbitrary redirect URLs are refused fail-closed.
 *   3. SCOPED RUNTIME GUARD: `assertMindConnectorGranted()` checks `anima_connector_grants` before
 *      any `post_*` or external channel tool dispatches; missing/disabled grants refuse `403 connector_not_granted`.
 *   4. NON-DESTRUCTIVE REVOKE: Turning off a Mind's connector grant revokes access for that Mind immediately
 *      without deleting the user's XENO Post channel (unless `revokeAtPost: true` is explicitly passed to DELETE).
 */
import * as xenoPost from './xenoPost.js';
import { AnimaError } from './animaService.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PLATFORM_RE = /^[a-z][a-z0-9_-]{1,40}$/;
const CHANNEL_ID_RE = /^[A-Za-z0-9_.:-]{1,200}$/;
const ALLOWED_SCOPES = new Set(['read', 'draft', 'publish', 'analytics', 'inbox']);
const ALLOWED_RETURN_ORIGINS = new Set(['https://xenosystem.ai', 'https://xenostudio.ai']);

function assertUuid(value, label, code = 'invalid_id') {
  const s = String(value || '').trim();
  if (!UUID_RE.test(s)) throw new AnimaError(`Invalid ${label}`, code, 400);
  return s;
}

function normalizeScopes(raw, fallback = ['read', 'draft']) {
  if (!Array.isArray(raw) || raw.length === 0) return [...fallback];
  const out = [...new Set(raw.map((s) => String(s || '').trim().toLowerCase()).filter((s) => ALLOWED_SCOPES.has(s)))];
  return out.length > 0 ? out : [...fallback];
}

export function validateAnimaOAuthReturnTo(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    throw new AnimaError('Invalid OAuth returnTo URL', 'invalid_return_to', 400);
  }
  if (!ALLOWED_RETURN_ORIGINS.has(parsed.origin) || parsed.pathname !== '/anima/oauth-complete') {
    throw new AnimaError('OAuth returnTo URL is not allowlisted', 'forbidden_return_to', 400);
  }
  return parsed.toString();
}

export function buildOAuthReturnTo(operationId) {
  const op = assertUuid(operationId, 'operation id', 'invalid_operation_id');
  return validateAnimaOAuthReturnTo(`https://xenosystem.ai/anima/oauth-complete?op=${encodeURIComponent(op)}`);
}

async function requireOwnedMind(db, ownerUserId, animaId) {
  const owner = assertUuid(ownerUserId, 'owner user id', 'not_signed_in');
  const id = assertUuid(animaId, 'anima id', 'invalid_anima_id');
  const row = (await db.query(
    'SELECT * FROM anima_instances WHERE id = $1 AND owner_user_id = $2',
    [id, owner],
  )).rows[0];
  if (!row) throw new AnimaError('Anima not found', 'anima_not_found', 404);
  return row;
}

function categoryForPlatform(platform) {
  const p = String(platform || '').toLowerCase();
  if (['youtube', 'tiktok', 'twitch', 'vimeo'].includes(p)) return 'video';
  if (['discord', 'telegram', 'slack', 'whatsapp'].includes(p)) return 'messaging';
  if (['github', 'gitlab', 'linear', 'notion', 'google'].includes(p)) return 'productivity';
  return 'social';
}

function labelForPlatform(platform, explicit) {
  if (explicit && String(explicit).trim()) return String(explicit).trim();
  const map = {
    twitter: 'X / Twitter',
    x: 'X / Twitter',
    youtube: 'YouTube',
    linkedin: 'LinkedIn',
    instagram: 'Instagram',
    tiktok: 'TikTok',
    reddit: 'Reddit',
    discord: 'Discord',
    telegram: 'Telegram',
    facebook: 'Facebook',
    threads: 'Threads',
    bluesky: 'Bluesky',
    pinterest: 'Pinterest',
    mastodon: 'Mastodon',
    github: 'GitHub',
    google: 'Google',
  };
  const key = String(platform || '').toLowerCase();
  return map[key] || (key ? key.charAt(0).toUpperCase() + key.slice(1) : 'Channel');
}

/**
 * List the full opt-in connector catalog for a specific Anima Mind.
 * Pre-existing XENO Post channels NEVER appear as granted until an explicit `anima_connector_grants` row exists.
 */
export async function listAnimaConnectors(db, ownerUserId, animaId, {
  xenoPostSvc = xenoPost,
  fetchImpl,
} = {}) {
  const mind = await requireOwnedMind(db, ownerUserId, animaId);
  const actor = { id: String(ownerUserId), kind: 'human' };
  const workspace = mind.workspace_id || undefined;

  const grantRows = (await db.query(
    `SELECT * FROM anima_connector_grants WHERE anima_id = $1 AND owner_user_id = $2`,
    [mind.id, ownerUserId],
  )).rows || [];
  const grantByChannel = new Map(grantRows.map((g) => [`${g.source}:${g.external_channel_id}`, g]));

  let postStatus = { configured: false, linked: false, postWorkspaceId: null };
  try {
    postStatus = await xenoPostSvc.status(db, actor, { workspace });
  } catch {
    postStatus = { configured: false, linked: false, postWorkspaceId: null };
  }

  let platforms = [];
  let channels = [];
  if (postStatus.configured) {
    try {
      const pRes = await xenoPostSvc.listPlatforms(db, actor, { workspace, fetchImpl });
      platforms = Array.isArray(pRes?.platforms) ? pRes.platforms : [];
    } catch {
      platforms = [];
    }
    if (postStatus.linked) {
      try {
        const cRes = await xenoPostSvc.listChannels(db, actor, { workspace, fetchImpl });
        channels = Array.isArray(cRes?.channels) ? cRes.channels : [];
      } catch {
        channels = [];
      }
    }
  }

  const connectors = [];
  const platformsWithChannels = new Set();

  // 1. Connected XENO Post channels — explicitly OFF (`available_to_grant`) unless granted to THIS Mind.
  for (const ch of channels) {
    const provider = String(ch.platform || '').toLowerCase();
    platformsWithChannels.add(provider);
    const channelId = String(ch.id);
    const grant = grantByChannel.get(`xeno_post:${channelId}`);
    const granted = Boolean(grant && grant.enabled === true);
    connectors.push({
      id: `xeno_post:${provider}:${channelId}`,
      provider,
      label: labelForPlatform(provider, null),
      category: categoryForPlatform(provider),
      source: 'xeno_post',
      status: granted ? 'granted' : 'available_to_grant',
      configuredOnServer: true,
      channelId,
      externalLabel: String(ch.handle || ch.name || channelId),
      scopes: granted && Array.isArray(grant.scopes) ? grant.scopes.map(String) : ['read', 'draft'],
      enabled: granted,
    });
  }

  // 2. Remaining XENO Post catalog platforms not yet connected in the workspace.
  for (const p of platforms) {
    const provider = String(p.platform || p.id || '').toLowerCase();
    if (!provider) continue;
    if (platformsWithChannels.has(provider)) continue;
    const configuredOnServer = p.ready !== false && p.configured !== false && p.available !== false;
    connectors.push({
      id: `xeno_post:${provider}:unlinked`,
      provider,
      label: labelForPlatform(provider, p.label || p.name),
      category: categoryForPlatform(provider),
      source: 'xeno_post',
      status: 'not_connected',
      configuredOnServer,
      channelId: null,
      externalLabel: null,
      scopes: [],
      enabled: false,
    });
  }

  return {
    postConfigured: Boolean(postStatus.configured),
    postLinked: Boolean(postStatus.linked),
    postWorkspaceId: postStatus.postWorkspaceId || null,
    connectors,
  };
}

/**
 * Start an opt-in browser OAuth flow via XENO Post for a platform.
 * Captures `prior_channel_ids` and records a short-lived `anima_connector_oauth_ops` operation (15 min TTL).
 */
export async function startAnimaConnectorConnect(db, ownerUserId, animaId, {
  platform,
  scopes,
  xenoPostSvc = xenoPost,
  fetchImpl,
} = {}) {
  const mind = await requireOwnedMind(db, ownerUserId, animaId);
  const cleanPlatform = String(platform || '').trim().toLowerCase();
  if (!PLATFORM_RE.test(cleanPlatform)) {
    throw new AnimaError('Invalid connector platform', 'invalid_platform', 400);
  }
  const requestedScopes = normalizeScopes(scopes, ['read', 'draft']);
  const actor = { id: String(ownerUserId), kind: 'human' };
  const workspace = mind.workspace_id || undefined;

  let priorIds = [];
  try {
    const listed = await xenoPostSvc.listChannels(db, actor, { workspace, fetchImpl });
    priorIds = (listed?.channels || []).map((c) => String(c.id));
  } catch {
    priorIds = [];
  }

  const opRow = (await db.query(
    `INSERT INTO anima_connector_oauth_ops (anima_id, owner_user_id, platform, requested_scopes, prior_channel_ids)
     VALUES ($1, $2, $3, $4::text[], $5::text[])
     RETURNING *`,
    [mind.id, ownerUserId, cleanPlatform, requestedScopes, priorIds],
  )).rows[0];

  const returnTo = buildOAuthReturnTo(opRow.id);
  const connectRes = await xenoPostSvc.connectChannelUrl(db, actor, {
    workspace,
    platform: cleanPlatform,
    returnTo,
    fetchImpl,
  });

  return {
    operationId: String(opRow.id),
    authorizeUrl: String(connectRes.url),
    platform: cleanPlatform,
    state: 'waiting',
  };
}

/**
 * Complete an opt-in OAuth operation: verifies ownership + TTL, discovers the newly connected channel
 * in XENO Post, and grants THIS Mind explicit scoped access in `anima_connector_grants`.
 */
export async function completeAnimaConnectorConnect(db, ownerUserId, animaId, {
  operationId,
  xenoPostSvc = xenoPost,
  fetchImpl,
} = {}) {
  const mind = await requireOwnedMind(db, ownerUserId, animaId);
  const opId = assertUuid(operationId, 'operation id', 'invalid_operation_id');

  const op = (await db.query(
    `SELECT * FROM anima_connector_oauth_ops
      WHERE id = $1 AND anima_id = $2 AND owner_user_id = $3`,
    [opId, mind.id, ownerUserId],
  )).rows[0];
  if (!op) throw new AnimaError('Connector OAuth operation not found', 'oauth_op_not_found', 404);
  if (op.completed_at) throw new AnimaError('Connector OAuth operation already completed', 'oauth_op_completed', 409);
  if (op.expires_at && Date.parse(op.expires_at) <= Date.now()) {
    throw new AnimaError('Connector OAuth operation expired — please start Connect again', 'oauth_op_expired', 410);
  }

  const actor = { id: String(ownerUserId), kind: 'human' };
  const workspace = mind.workspace_id || undefined;
  const listed = await xenoPostSvc.listChannels(db, actor, { workspace, fetchImpl });
  const prior = new Set((Array.isArray(op.prior_channel_ids) ? op.prior_channel_ids : []).map(String));
  const matching = (listed?.channels || []).filter(
    (c) => String(c.platform || '').toLowerCase() === String(op.platform || '').toLowerCase(),
  );
  const discovered = matching.find((c) => !prior.has(String(c.id))) || matching[matching.length - 1];
  if (!discovered) {
    throw new AnimaError(
      `No connected ${op.platform} account found yet — finish signing in via the browser tab first.`,
      'connector_not_linked_yet',
      409,
    );
  }

  const channelId = String(discovered.id);
  const externalLabel = String(discovered.handle || discovered.name || channelId);
  const scopes = normalizeScopes(op.requested_scopes, ['read', 'draft']);

  await db.query(
    `INSERT INTO anima_connector_grants (
       anima_id, owner_user_id, provider, source, external_channel_id,
       external_label, scopes, enabled, granted_by_user_id
     ) VALUES ($1, $2, $3, 'xeno_post', $4, $5, $6::text[], true, $2)
     ON CONFLICT (anima_id, source, external_channel_id)
     DO UPDATE SET enabled = true, scopes = EXCLUDED.scopes, external_label = EXCLUDED.external_label, updated_at = now()`,
    [mind.id, ownerUserId, op.platform, channelId, externalLabel, scopes],
  );
  await db.query(`UPDATE anima_connector_oauth_ops SET completed_at = now() WHERE id = $1`, [op.id]);

  return {
    granted: true,
    channelId,
    channel: {
      id: channelId,
      provider: String(op.platform),
      externalLabel,
      scopes,
    },
  };
}

/** Explicitly toggle per-Mind opt-in access for an existing channel (zero silent grant). */
export async function setAnimaConnectorGrant(db, ownerUserId, animaId, channelId, {
  enabled,
  scopes,
  provider = 'unknown',
  externalLabel = '',
  source = 'xeno_post',
} = {}) {
  const mind = await requireOwnedMind(db, ownerUserId, animaId);
  const cid = String(channelId || '').trim();
  if (!CHANNEL_ID_RE.test(cid)) throw new AnimaError('Invalid channelId', 'invalid_channel_id', 400);
  if (typeof enabled !== 'boolean') throw new AnimaError('enabled boolean is required', 'invalid_enabled', 400);
  const cleanSource = source === 'account_oauth' ? 'account_oauth' : 'xeno_post';
  const cleanProvider = String(provider || 'unknown').trim().toLowerCase().slice(0, 48) || 'unknown';
  const cleanScopes = normalizeScopes(scopes, ['read', 'draft']);

  await db.query(
    `INSERT INTO anima_connector_grants (
       anima_id, owner_user_id, provider, source, external_channel_id,
       external_label, scopes, enabled, granted_by_user_id
     ) VALUES ($1, $2, $3, $4, $5, $6, $7::text[], $8, $2)
     ON CONFLICT (anima_id, source, external_channel_id)
     DO UPDATE SET
       enabled = EXCLUDED.enabled,
       scopes = CASE WHEN array_length(EXCLUDED.scopes, 1) > 0 THEN EXCLUDED.scopes ELSE anima_connector_grants.scopes END,
       external_label = CASE WHEN EXCLUDED.external_label <> '' THEN EXCLUDED.external_label ELSE anima_connector_grants.external_label END,
       updated_at = now()`,
    [mind.id, ownerUserId, cleanProvider, cleanSource, cid, String(externalLabel || '').slice(0, 160), cleanScopes, enabled],
  );

  return { granted: enabled, enabled, channelId: cid, scopes: cleanScopes };
}

/** Revoke a Mind's connector grant; disconnects in XENO Post ONLY when `revokeAtPost === true`. */
export async function deleteAnimaConnector(db, ownerUserId, animaId, channelId, {
  revokeAtPost = false,
  xenoPostSvc = xenoPost,
  fetchImpl,
} = {}) {
  const mind = await requireOwnedMind(db, ownerUserId, animaId);
  const cid = String(channelId || '').trim();
  if (!CHANNEL_ID_RE.test(cid)) throw new AnimaError('Invalid channelId', 'invalid_channel_id', 400);

  await db.query(
    `DELETE FROM anima_connector_grants WHERE anima_id = $1 AND owner_user_id = $2 AND external_channel_id = $3`,
    [mind.id, ownerUserId, cid],
  );

  if (revokeAtPost) {
    const actor = { id: String(ownerUserId), kind: 'human' };
    await xenoPostSvc.disconnectChannel(db, actor, {
      workspace: mind.workspace_id || undefined,
      channelId: cid,
      fetchImpl,
    });
  }
  return { deleted: true, channelId: cid, revokedAtPost: Boolean(revokeAtPost) };
}

/**
 * Runtime fail-closed guard invoked by `animaHandBus` before EVERY `post_*` / channel tool call.
 * Throws `403 connector_not_granted` unless every targeted channelId has an enabled grant for THIS Mind.
 */
export async function assertMindConnectorGranted(db, {
  animaId,
  channelIds = [],
  requiredScope = 'read',
} = {}) {
  const id = assertUuid(animaId, 'anima id', 'invalid_anima_id');
  const ids = [...new Set((Array.isArray(channelIds) ? channelIds : [channelIds]).map((x) => String(x || '').trim()).filter(Boolean))];
  if (ids.length === 0) {
    // Tools targeting a post without explicit channelIds (e.g. list_channels / generic) must still have >=1 enabled grant
    const anyRow = (await db.query(
      `SELECT external_channel_id, scopes FROM anima_connector_grants WHERE anima_id = $1 AND enabled = true LIMIT 1`,
      [id],
    )).rows[0];
    if (!anyRow) {
      throw new AnimaError(
        'This Anima does not have permission to access any XENO Post channels yet. Grant a channel in Connect to Anima.',
        'connector_not_granted',
        403,
        { animaId: id, missingChannelIds: [], requiredScope },
      );
    }
    return { allowed: true, grantedChannelIds: [String(anyRow.external_channel_id)] };
  }

  const rows = (await db.query(
    `SELECT external_channel_id, scopes, enabled
       FROM anima_connector_grants
      WHERE anima_id = $1 AND external_channel_id = ANY($2::text[]) AND enabled = true`,
    [id, ids],
  )).rows || [];
  const byId = new Map(rows.map((r) => [String(r.external_channel_id), r]));

  const missing = [];
  const insufficientScope = [];
  for (const cid of ids) {
    const grant = byId.get(cid);
    if (!grant) {
      missing.push(cid);
      continue;
    }
    const scopes = Array.isArray(grant.scopes) ? grant.scopes.map((s) => String(s).toLowerCase()) : [];
    if (requiredScope && scopes.length > 0 && !scopes.includes(requiredScope) && !scopes.includes('publish')) {
      insufficientScope.push(cid);
    }
  }

  if (missing.length > 0 || insufficientScope.length > 0) {
    throw new AnimaError(
      'This Anima is not permitted to use the requested channel(s). Explicitly allow access in Connect to Anima.',
      'connector_not_granted',
      403,
      { animaId: id, missingChannelIds: missing, insufficientScopeChannelIds: insufficientScope, requiredScope },
    );
  }

  return { allowed: true, grantedChannelIds: ids };
}
