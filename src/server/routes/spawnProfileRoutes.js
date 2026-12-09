/**
 * /api/v2/spawn/profiles — account-synced Spawn profile definitions
 * (xeno-spawn/docs/specs/2026-10-23-account-profile-sync.md).
 *
 * Mounted behind the same OIDC/DPoP auth as /api/v2/me: the account is ALWAYS
 * req.user.id from the token, never anything in the body, so one account can
 * never read or write another's rows. Writes are optimistic: the client names
 * the revision its bundle is based on, and a stale base is a 409, never a
 * silent overwrite (the VS Code sync lesson). The bundle is profile
 * definitions and non-credential config only; the server additionally refuses
 * the credential filenames outright, so a buggy client cannot upload a vendor
 * token here even by accident.
 */
import express from 'express';

export const PROFILE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
export const BUNDLE_MAX_BYTES = 256 * 1024;
const CREDENTIAL_NAMES = new Set(['.credentials.json', 'auth.json', 'credentials.json']);

/** Names in a bundle the server refuses outright. @param {unknown} bundle @returns {string[]} */
export function bundleViolations(bundle) {
  /** @type {string[]} */ const bad = [];
  if (!bundle || typeof bundle !== 'object' || Array.isArray(bundle)) return ['bundle must be an object'];
  const files = /** @type {any} */ (bundle).files;
  if (files !== undefined) {
    if (!files || typeof files !== 'object' || Array.isArray(files)) bad.push('files must be an object of path -> text');
    else for (const name of Object.keys(files)) {
      const base = name.split(/[\\/]/).pop() ?? name;
      if (CREDENTIAL_NAMES.has(base)) bad.push(`credential file refused: ${name}`);
      if (/(^|[\\/])(projects|sessions|history)([\\/]|$)/.test(name)) bad.push(`session transcript refused: ${name}`);
    }
  }
  if (JSON.stringify(bundle).length > BUNDLE_MAX_BYTES) bad.push(`bundle exceeds ${BUNDLE_MAX_BYTES} bytes`);
  return bad;
}

/*
 * The allow list, mirrored from xeno-spawn/server/src/profileSync.js (since Spawn rc.111): only the files it names are kept, so
 * device state an older Spawn uploaded (Claude Code's .claude.json with the account email, machine id and local project paths, its
 * paste cache) is never stored again and never handed to another device. Stripped rather than refused, so an older Spawn that has
 * not updated yet keeps syncing what it is allowed to.
 */
const VENDOR_DIRS = new Set(['claude', 'codex', 'xeno-agent', 'agy', 'opencode']);
const SYNCED_FILES = new Set(['settings.json', 'keybindings.json', 'config.toml', 'config.json', 'opencode.json', 'CLAUDE.md', 'AGENTS.md', 'GEMINI.md']);
const SYNCED_DIRS = new Set(['agents', 'commands', 'prompts', 'output-styles']);
const DEVICE_SETTINGS = ['env', 'apiKeyHelper', 'awsAuthRefresh', 'awsCredentialExport', 'otelHeadersHelper'];

/** True only for a path the allow list names. @param {string} rel */
export function isSyncedPath(rel) {
  const parts = String(rel).split(/[\\/]/).filter(Boolean);
  if (!parts.length || parts.some(p => p === '..' || p === '.')) return false;
  if (CREDENTIAL_NAMES.has(parts[parts.length - 1])) return false;
  const inner = VENDOR_DIRS.has(parts[0]) && parts.length > 1 ? parts.slice(1) : parts;
  if (inner.length === 1) return SYNCED_FILES.has(inner[0]);
  return SYNCED_DIRS.has(inner[0]) && !inner.some(p => p.startsWith('.'));
}

/** A bundle with only the files the allow list names, and settings.json without its device-only keys. Never mutates its input.
 * @param {any} bundle @returns {{bundle: any, dropped: string[]}} */
export function allowListed(bundle) {
  if (!bundle || typeof bundle !== 'object' || Array.isArray(bundle) || !bundle.files || typeof bundle.files !== 'object') return { bundle, dropped: [] };
  /** @type {Record<string, unknown>} */ const files = {}; /** @type {string[]} */ const dropped = [];
  for (const [name, text] of Object.entries(bundle.files)) {
    if (!isSyncedPath(name)) { dropped.push(name); continue; }
    let value = text;
    if (typeof text === 'string' && name.split(/[\\/]/).pop() === 'settings.json') {
      try {
        const json = JSON.parse(text);
        if (json && typeof json === 'object' && !Array.isArray(json) && DEVICE_SETTINGS.some(k => Object.hasOwn(json, k))) {
          for (const k of DEVICE_SETTINGS) delete json[k];
          value = JSON.stringify(json, null, 2) + '\n';
        }
      } catch { /* not JSON: kept as text */ }
    }
    files[name] = value;
  }
  return { bundle: { ...bundle, files }, dropped };
}

const PROFILE_CACHE_MAX = 256;
/** Per-user cache keyed by userId -> { etag, json }. Always validated against a sub-ms indexed rev digest. */
const profileCache = new Map();

function setProfileCache(userId, entry) {
  if (profileCache.has(userId)) profileCache.delete(userId);
  profileCache.set(userId, entry);
  if (profileCache.size > PROFILE_CACHE_MAX) {
    const oldest = profileCache.keys().next().value;
    profileCache.delete(oldest);
  }
}

/** The handlers, with the database injected so tests need no server.
 * @param {{query: (sql: string, params?: unknown[]) => Promise<{rows: any[]}>}} db */
export function spawnProfileHandlers(db) {
  return {
    /** Lightweight indexed digest of a user's profile revisions (skips reading/detoasting JSONB bundles). */
    async etag(userId) {
      const r = await db.query(
        `SELECT COUNT(*)::int AS cnt,
                COALESCE(MAX(rev), 0)::bigint AS max_rev,
                COALESCE(SUM(rev), 0)::bigint AS sum_rev,
                COALESCE((EXTRACT(EPOCH FROM MAX(updated_at)) * 1000)::bigint, 0) AS max_ms
           FROM spawn_profile_sync WHERE user_id = $1`,
        [userId]);
      const row = r.rows[0] || { cnt: 0, max_rev: 0, sum_rev: 0, max_ms: 0 };
      return `W/"sp-${row.cnt}-${row.max_rev}-${row.sum_rev}-${row.max_ms}"`;
    },
    /** @param {string} userId */
    async list(userId) {
      const r = await db.query(
        'SELECT profile_id, rev, bundle, deleted, updated_at FROM spawn_profile_sync WHERE user_id = $1 ORDER BY updated_at DESC',
        [userId]);
      return { profiles: r.rows.map(row => ({ profileId: row.profile_id, rev: row.rev, ...(row.deleted ? { deleted: true } : { bundle: allowListed(row.bundle).bundle }), updatedAt: row.updated_at })) };
    },
    /** @param {string} userId @param {string} profileId @param {number} baseRev @param {unknown} bundle */
    async put(userId, profileId, baseRev, bundle) {
      if (!PROFILE_ID.test(profileId)) return { status: 400, body: { error: { code: 'BAD_PROFILE_ID', message: 'profileId format' } } };
      if (!Number.isInteger(baseRev) || baseRev < 0) return { status: 400, body: { error: { code: 'BAD_REV', message: 'baseRev must be a non-negative integer' } } };
      const bad = bundleViolations(bundle);
      if (bad.length) return { status: 400, body: { error: { code: 'BAD_BUNDLE', message: bad.join('; ') } } };
      const { bundle: kept, dropped } = allowListed(bundle);
      const cur = await db.query('SELECT rev, deleted FROM spawn_profile_sync WHERE user_id = $1 AND profile_id = $2', [userId, profileId]);
      const currentRev = cur.rows.length ? cur.rows[0].rev : 0;
      if (baseRev !== currentRev) return { status: 409, body: { error: { code: 'REV_CONFLICT', message: `based on rev ${baseRev}, current is ${currentRev}`, currentRev } } };
      const rev = currentRev + 1;
      await db.query(
        `INSERT INTO spawn_profile_sync (user_id, profile_id, rev, bundle, deleted, updated_at) VALUES ($1,$2,$3,$4,FALSE,now())
         ON CONFLICT (user_id, profile_id) DO UPDATE SET rev = EXCLUDED.rev, bundle = EXCLUDED.bundle, deleted = FALSE, updated_at = now()`,
        [userId, profileId, rev, JSON.stringify(kept)]);
      profileCache.delete(userId);
      return { status: 200, body: { profileId, rev, ...(dropped.length ? { dropped } : {}) } };
    },
    /** @param {string} userId @param {string} profileId @param {number} baseRev */
    async remove(userId, profileId, baseRev) {
      if (!PROFILE_ID.test(profileId)) return { status: 400, body: { error: { code: 'BAD_PROFILE_ID', message: 'profileId format' } } };
      const cur = await db.query('SELECT rev FROM spawn_profile_sync WHERE user_id = $1 AND profile_id = $2', [userId, profileId]);
      const currentRev = cur.rows.length ? cur.rows[0].rev : 0;
      if (baseRev !== currentRev) return { status: 409, body: { error: { code: 'REV_CONFLICT', message: `based on rev ${baseRev}, current is ${currentRev}`, currentRev } } };
      const rev = currentRev + 1;
      await db.query(
        `INSERT INTO spawn_profile_sync (user_id, profile_id, rev, bundle, deleted, updated_at) VALUES ($1,$2,$3,NULL,TRUE,now())
         ON CONFLICT (user_id, profile_id) DO UPDATE SET rev = EXCLUDED.rev, bundle = NULL, deleted = TRUE, updated_at = now()`,
        [userId, profileId, rev]);
      profileCache.delete(userId);
      return { status: 200, body: { profileId, rev, deleted: true } };
    },
  };
}

const router = express.Router();
const wrap = (/** @type {(h: any, req: any) => Promise<{status?: number, body: unknown}>} */ fn) =>
  async (/** @type {any} */ req, /** @type {any} */ res) => {
    try {
      const out = await fn(spawnProfileHandlers(req.db), req);
      res.status(out.status ?? 200).json(out.body);
    } catch (e) {
      console.error('[spawn/profiles] error:', e instanceof Error ? e.message : String(e));
      res.status(500).json({ error: { code: 'PLATFORM_ERROR', message: 'profile sync failed' } });
    }
  };

router.get('/', async (req, res) => {
  try {
    const h = spawnProfileHandlers(req.db);
    const userId = req.user.id;
    const etag = await h.etag(userId);
    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', 'private, no-cache');
    const inm = req.headers['if-none-match'];
    if (typeof inm === 'string' && (inm === etag || inm.split(',').map((s) => s.trim()).includes(etag))) {
      return res.status(304).end();
    }
    const cached = profileCache.get(userId);
    if (cached && cached.etag === etag) {
      return res.status(200).type('application/json').send(cached.json);
    }
    const body = await h.list(userId);
    const json = JSON.stringify(body);
    setProfileCache(userId, { etag, json });
    return res.status(200).type('application/json').send(json);
  } catch (e) {
    console.error('[spawn/profiles] error:', e instanceof Error ? e.message : String(e));
    res.status(500).json({ error: { code: 'PLATFORM_ERROR', message: 'profile sync failed' } });
  }
});
router.put('/:profileId', wrap(async (h, req) => h.put(req.user.id, req.params.profileId, req.body?.baseRev, req.body?.bundle)));
router.delete('/:profileId', wrap(async (h, req) => h.remove(req.user.id, req.params.profileId, req.body?.baseRev ?? -1)));

export default router;
