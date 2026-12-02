/**
 * Workspace Security Policies (UI-08).
 *
 * Enforces per-workspace 2FA requirement, IPv4/IPv6 CIDR allowlist, and session
 * timeout ceilings with fail-closed validation, anti-lockout guards on update,
 * and full audit/security-event logging on changes and refusals.
 */
import net from 'node:net';
import { clientIp, normalizeIp } from '../utils/clientIp.js';
import * as twoStep from './twoStep.js';
import { EVENTS, recordSecurityEvent, recordSecurityEventTransactional } from './securityEvents.js';

export const DEFAULT_WORKSPACE_SECURITY_POLICY = Object.freeze({
  require2FA: false,
  sessionTimeoutMinutes: null,
  ipAllowlist: [],
  auditRetentionDays: 90,
  updatedBy: null,
  updatedAt: null,
});

const MAX_ALLOWLIST_ENTRIES = 100;
const MIN_SESSION_TIMEOUT = 5;
const MAX_SESSION_TIMEOUT = 43200;
const MIN_AUDIT_RETENTION = 7;
const MAX_AUDIT_RETENTION = 3650;

export class WorkspaceSecurityPolicyError extends Error {
  constructor(status, code, message) {
    super(message || code);
    this.status = status;
    this.code = code;
  }
}

function parseIpv4ToBigInt(ip) {
  if (net.isIPv4(ip) !== true) return null;
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let value = 0n;
  for (const part of parts) {
    if (!/^(?:0|[1-9]\d*)$/.test(part)) return null;
    const n = Number(part);
    if (!Number.isInteger(n) || n < 0 || n > 255) return null;
    value = (value << 8n) | BigInt(n);
  }
  return value;
}

function parseIpv6ToBigInt(ip) {
  if (net.isIPv6(ip) !== true) return null;
  // Handle zone identifiers safely: fail closed if present
  if (ip.includes('%')) return null;
  let raw = ip.toLowerCase();
  // Convert embedded IPv4 tail (e.g. ::ffff:192.0.2.128) into two 16-bit hex groups
  const lastColon = raw.lastIndexOf(':');
  if (lastColon !== -1 && raw.slice(lastColon + 1).includes('.')) {
    const v4 = parseIpv4ToBigInt(raw.slice(lastColon + 1));
    if (v4 === null) return null;
    const hi = Number((v4 >> 16n) & 0xffffn).toString(16);
    const lo = Number(v4 & 0xffffn).toString(16);
    raw = `${raw.slice(0, lastColon)}:${hi}:${lo}`;
  }
  const halves = raw.split('::');
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const missing = halves.length === 2 ? 8 - (left.length + right.length) : 0;
  if (missing < 0 || (halves.length === 1 && left.length !== 8)) return null;
  const groups = [...left, ...Array(missing).fill('0'), ...right];
  if (groups.length !== 8) return null;
  let value = 0n;
  for (const g of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
    value = (value << 16n) | BigInt(parseInt(g, 16));
  }
  return value;
}

function parseIpAddress(rawIp) {
  const normalized = normalizeIp(rawIp);
  if (!normalized) return null;
  const v4 = parseIpv4ToBigInt(normalized);
  if (v4 !== null) return { family: 4, value: v4, bits: 32, canonical: normalized };
  const v6 = parseIpv6ToBigInt(normalized);
  if (v6 !== null) return { family: 6, value: v6, bits: 128, canonical: normalized.toLowerCase() };
  return null;
}

export function parseCidr(entry) {
  if (typeof entry !== 'string') {
    throw new WorkspaceSecurityPolicyError(400, 'invalid_ip_allowlist', 'IP allowlist entries must be strings');
  }
  const trimmed = entry.trim();
  if (!trimmed || /\s/.test(trimmed)) {
    throw new WorkspaceSecurityPolicyError(400, 'invalid_ip_allowlist', `Invalid IP/CIDR entry: ${entry}`);
  }
  const slashIdx = trimmed.indexOf('/');
  const hasPrefix = slashIdx !== -1;
  if (hasPrefix && trimmed.indexOf('/', slashIdx + 1) !== -1) {
    throw new WorkspaceSecurityPolicyError(400, 'invalid_ip_allowlist', `Invalid CIDR entry: ${entry}`);
  }
  const addrPart = hasPrefix ? trimmed.slice(0, slashIdx) : trimmed;
  const prefixPart = hasPrefix ? trimmed.slice(slashIdx + 1) : null;
  const parsed = parseIpAddress(addrPart);
  if (!parsed) {
    throw new WorkspaceSecurityPolicyError(400, 'invalid_ip_allowlist', `Invalid IP address: ${entry}`);
  }
  let prefix = parsed.bits;
  if (hasPrefix) {
    if (!/^(?:0|[1-9]\d*)$/.test(prefixPart)) {
      throw new WorkspaceSecurityPolicyError(400, 'invalid_ip_allowlist', `Invalid CIDR prefix: ${entry}`);
    }
    prefix = Number(prefixPart);
    if (!Number.isInteger(prefix) || prefix < 0 || prefix > parsed.bits) {
      throw new WorkspaceSecurityPolicyError(400, 'invalid_ip_allowlist', `CIDR prefix out of range: ${entry}`);
    }
  }
  const shift = BigInt(parsed.bits - prefix);
  const network = prefix === 0 ? 0n : (parsed.value >> shift) << shift;
  return {
    family: parsed.family,
    bits: parsed.bits,
    prefix,
    network,
    canonical: hasPrefix ? `${parsed.canonical}/${prefix}` : parsed.canonical,
  };
}

export function ipMatchesCidr(ip, cidrEntry) {
  const addr = parseIpAddress(ip);
  if (!addr) return false;
  let cidr;
  try {
    cidr = typeof cidrEntry === 'string' ? parseCidr(cidrEntry) : cidrEntry;
  } catch {
    return false;
  }
  if (!cidr || addr.family !== cidr.family) return false;
  if (cidr.prefix === 0) return true;
  const shift = BigInt(cidr.bits - cidr.prefix);
  return (addr.value >> shift) === (cidr.network >> shift);
}

export function ipMatchesAllowlist(ip, allowlist) {
  if (!Array.isArray(allowlist) || allowlist.length === 0) return true;
  if (!ip) return false;
  return allowlist.some((entry) => ipMatchesCidr(ip, entry));
}

function shapePolicy(workspaceId, row) {
  if (!row) {
    return {
      workspaceId,
      require2FA: false,
      sessionTimeoutMinutes: null,
      ipAllowlist: [],
      auditRetentionDays: 90,
      updatedBy: null,
      updatedAt: null,
    };
  }
  return {
    workspaceId: row.workspace_id || workspaceId,
    require2FA: Boolean(row.require_2fa),
    sessionTimeoutMinutes: row.session_timeout_minutes == null ? null : Number(row.session_timeout_minutes),
    ipAllowlist: Array.isArray(row.ip_allowlist) ? [...row.ip_allowlist] : [],
    auditRetentionDays: Number(row.audit_retention_days ?? 90),
    updatedBy: row.updated_by || null,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
  };
}

export async function getWorkspaceSecurityPolicy(db, workspaceId) {
  const { rows } = await db.query(
    `SELECT workspace_id, require_2fa, session_timeout_minutes, ip_allowlist,
            audit_retention_days, updated_by, updated_at
       FROM workspace_security_policies
      WHERE workspace_id = $1`,
    [workspaceId],
  );
  return shapePolicy(workspaceId, rows[0] || null);
}

function normalizePatch(patch, current) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    throw new WorkspaceSecurityPolicyError(400, 'invalid_security_policy', 'Policy update payload must be an object');
  }
  const allowedKeys = new Set([
    'require2FA', 'require_2fa',
    'sessionTimeoutMinutes', 'session_timeout_minutes',
    'ipAllowlist', 'ip_allowlist',
    'auditRetentionDays', 'audit_retention_days',
  ]);
  for (const key of Object.keys(patch)) {
    if (!allowedKeys.has(key)) {
      throw new WorkspaceSecurityPolicyError(400, 'invalid_security_policy', `Unknown policy field: ${key}`);
    }
  }

  const rawRequire2FA = patch.require2FA !== undefined ? patch.require2FA : patch.require_2fa;
  const require2FA = rawRequire2FA !== undefined ? rawRequire2FA : current.require2FA;
  if (typeof require2FA !== 'boolean') {
    throw new WorkspaceSecurityPolicyError(400, 'invalid_security_policy', 'require2FA must be a boolean');
  }

  const rawTimeout = patch.sessionTimeoutMinutes !== undefined
    ? patch.sessionTimeoutMinutes
    : patch.session_timeout_minutes;
  let sessionTimeoutMinutes = rawTimeout !== undefined ? rawTimeout : current.sessionTimeoutMinutes;
  if (sessionTimeoutMinutes !== null) {
    if (!Number.isInteger(sessionTimeoutMinutes) || sessionTimeoutMinutes < MIN_SESSION_TIMEOUT || sessionTimeoutMinutes > MAX_SESSION_TIMEOUT) {
      throw new WorkspaceSecurityPolicyError(
        400,
        'invalid_security_policy',
        `sessionTimeoutMinutes must be null or an integer between ${MIN_SESSION_TIMEOUT} and ${MAX_SESSION_TIMEOUT}`,
      );
    }
  }

  const rawAllowlist = patch.ipAllowlist !== undefined ? patch.ipAllowlist : patch.ip_allowlist;
  let ipAllowlist = current.ipAllowlist;
  if (rawAllowlist !== undefined) {
    if (!Array.isArray(rawAllowlist) || rawAllowlist.length > MAX_ALLOWLIST_ENTRIES) {
      throw new WorkspaceSecurityPolicyError(
        400,
        'invalid_ip_allowlist',
        `ipAllowlist must be an array of at most ${MAX_ALLOWLIST_ENTRIES} IP/CIDR entries`,
      );
    }
    const seen = new Set();
    const cleaned = [];
    for (const entry of rawAllowlist) {
      const parsed = parseCidr(entry);
      if (!seen.has(parsed.canonical)) {
        seen.add(parsed.canonical);
        cleaned.push(parsed.canonical);
      }
    }
    ipAllowlist = cleaned;
  }

  const rawRetention = patch.auditRetentionDays !== undefined
    ? patch.auditRetentionDays
    : patch.audit_retention_days;
  const auditRetentionDays = rawRetention !== undefined ? rawRetention : current.auditRetentionDays;
  if (!Number.isInteger(auditRetentionDays) || auditRetentionDays < MIN_AUDIT_RETENTION || auditRetentionDays > MAX_AUDIT_RETENTION) {
    throw new WorkspaceSecurityPolicyError(
      400,
      'invalid_security_policy',
      `auditRetentionDays must be an integer between ${MIN_AUDIT_RETENTION} and ${MAX_AUDIT_RETENTION}`,
    );
  }

  return {
    require2FA,
    sessionTimeoutMinutes,
    ipAllowlist,
    auditRetentionDays,
  };
}

export async function updateWorkspaceSecurityPolicy(db, workspaceId, actorUserId, patch, reqContext = {}) {
  const current = await getWorkspaceSecurityPolicy(db, workspaceId);
  const next = normalizePatch(patch, current);

  if (next.require2FA) {
    const actorTwoStep = await twoStep.status(db, actorUserId);
    if (!actorTwoStep?.on) {
      throw new WorkspaceSecurityPolicyError(
        409,
        'two_step_enrollment_required',
        'Enable two-step verification on your own account before requiring 2FA for this workspace.',
      );
    }
  }

  if (next.ipAllowlist.length > 0) {
    const actorIp = reqContext.ip !== undefined
      ? normalizeIp(reqContext.ip)
      : (reqContext.req ? clientIp(reqContext.req) : null);
    if (!actorIp || !ipMatchesAllowlist(actorIp, next.ipAllowlist)) {
      throw new WorkspaceSecurityPolicyError(
        409,
        'self_lockout_refused',
        'Your current IP address must match the allowlist to prevent locking yourself out.',
      );
    }
  }

  const client = typeof db.connect === 'function' ? await db.connect() : db;
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO workspace_security_policies (
         workspace_id, require_2fa, session_timeout_minutes, ip_allowlist,
         audit_retention_days, updated_by, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, NOW())
       ON CONFLICT (workspace_id) DO UPDATE SET
         require_2fa = EXCLUDED.require_2fa,
         session_timeout_minutes = EXCLUDED.session_timeout_minutes,
         ip_allowlist = EXCLUDED.ip_allowlist,
         audit_retention_days = EXCLUDED.audit_retention_days,
         updated_by = EXCLUDED.updated_by,
         updated_at = NOW()
       RETURNING workspace_id, require_2fa, session_timeout_minutes, ip_allowlist,
                 audit_retention_days, updated_by, updated_at`,
      [
        workspaceId,
        next.require2FA,
        next.sessionTimeoutMinutes,
        next.ipAllowlist,
        next.auditRetentionDays,
        actorUserId,
      ],
    );
    const saved = shapePolicy(workspaceId, rows[0]);
    const diffMetadata = {
      workspace_id: workspaceId,
      before: {
        require2FA: current.require2FA,
        sessionTimeoutMinutes: current.sessionTimeoutMinutes,
        ipAllowlist: current.ipAllowlist,
        auditRetentionDays: current.auditRetentionDays,
      },
      after: {
        require2FA: saved.require2FA,
        sessionTimeoutMinutes: saved.sessionTimeoutMinutes,
        ipAllowlist: saved.ipAllowlist,
        auditRetentionDays: saved.auditRetentionDays,
      },
    };
    await client.query(
      `INSERT INTO workspace_audit (workspace_id, actor_user_id, action, target, metadata)
       VALUES ($1, $2, $3, $4, $5)`,
      [workspaceId, actorUserId, 'security_policy.update', workspaceId, diffMetadata],
    );
    await recordSecurityEventTransactional(client, EVENTS.WORKSPACE_SECURITY_POLICY_UPDATED, {
      userId: actorUserId,
      req: reqContext.req || null,
      metadata: diffMetadata,
    });
    await client.query('COMMIT');
    return saved;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    if (client !== db) client.release();
  }
}

async function logPolicyRefusal(db, req, workspaceId, reason, extra = {}) {
  const userId = req.user?.id || null;
  const meta = {
    workspace_id: workspaceId,
    reason,
    method: req.method,
    path: req.originalUrl || req.path || null,
    ...extra,
  };
  await db.query(
    `INSERT INTO workspace_audit (workspace_id, actor_user_id, action, target, metadata)
     VALUES ($1, $2, 'security_policy.refused', $3, $4)`,
    [workspaceId, userId, workspaceId, meta],
  ).catch(() => {});
  await recordSecurityEvent(db, EVENTS.WORKSPACE_SECURITY_POLICY_REFUSED, {
    userId,
    req,
    metadata: meta,
  });
}

export async function enforceWorkspaceSecurityPolicy(db, req, workspaceId) {
  if (!db || !workspaceId || !req?.user?.id) return { allowed: true };

  let row;
  try {
    const res = await db.query(
      `SELECT workspace_id, require_2fa, session_timeout_minutes, ip_allowlist, audit_retention_days
         FROM workspace_security_policies
        WHERE workspace_id = $1`,
      [workspaceId],
    );
    row = res.rows[0] || null;
  } catch (error) {
    // Allow isolated non-production test schemas that run a minimal migration subset.
    if (error?.code === '42P01' && process.env.NODE_ENV !== 'production') {
      return { allowed: true };
    }
    throw error;
  }

  if (!row) return { allowed: true };

  if (row.require_2fa === true) {
    const status = await twoStep.status(db, req.user.id);
    if (!status?.on) {
      await logPolicyRefusal(db, req, workspaceId, 'two_step_required');
      return {
        allowed: false,
        status: 403,
        code: 'two_step_required',
        error: 'This workspace requires two-step verification on your account.',
      };
    }
  }

  if (Array.isArray(row.ip_allowlist) && row.ip_allowlist.length > 0) {
    const ip = clientIp(req);
    if (!ip || !ipMatchesAllowlist(ip, row.ip_allowlist)) {
      await logPolicyRefusal(db, req, workspaceId, 'ip_not_allowed', { ip: ip || null });
      return {
        allowed: false,
        status: 403,
        code: 'ip_not_allowed',
        error: 'Your IP address is not permitted by this workspace security policy.',
      };
    }
  }

  if (row.session_timeout_minutes != null) {
    const rawAuthTime = req.auth?.authTime;
    if (rawAuthTime != null && Number.isFinite(Number(rawAuthTime)) && Number(rawAuthTime) > 0) {
      const n = Number(rawAuthTime);
      const authTimeMs = n > 1e12 ? n : n * 1000;
      const limitMs = Number(row.session_timeout_minutes) * 60_000;
      if (Date.now() - authTimeMs > limitMs) {
        await logPolicyRefusal(db, req, workspaceId, 'session_timeout_exceeded', {
          sessionTimeoutMinutes: Number(row.session_timeout_minutes),
        });
        return {
          allowed: false,
          status: 401,
          code: 'session_timeout_exceeded',
          error: 'Your session has exceeded this workspace session timeout. Sign in again to continue.',
        };
      }
    }
  }

  return { allowed: true };
}
