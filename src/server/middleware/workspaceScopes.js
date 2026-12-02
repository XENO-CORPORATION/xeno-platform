import { scopesForClient } from '../config/oidcAuthorityPolicy.js';
import { requireDpopIfBound } from './dpopResource.js';
import { enforceWorkspaceSecurityPolicy } from '../services/workspaceSecurityPolicy.js';

const WORKSPACE_PATH_ID = /^\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/|$)/i;
const SECURITY_POLICY_PATH = /^\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/security-policy\/?$/i;

export function workspaceRequiredScope(req) {
  if (/^\/[^/]+\/api-keys(?:\/|$)/i.test(req.path)) return 'team:manage';
  const read = req.method === 'GET' || req.method === 'HEAD';
  if (/^\/[^/]+\/(?:billing(?:\/|$)|budget(?:\/|$))/i.test(req.path)) {
    return read ? 'billing:read' : 'billing:manage';
  }
  // Selecting a workspace changes only the caller's active view, not membership.
  if (req.method === 'POST' && /^\/[^/]+\/select\/?$/i.test(req.path)) return 'team:read';
  return read ? 'team:read' : 'team:manage';
}

async function runWorkspacePolicyGate(req, res, next) {
  const match = WORKSPACE_PATH_ID.exec(String(req.path || ''));
  if (!match || !req.db) return next();
  const workspaceId = match[1];
  try {
    // Allow workspace owners to reach GET/PATCH /security-policy for recovery if locked out
    // (e.g. ISP IP change or session timeout), while still enforcing policy on every other
    // workspace resource and for all non-owner members.
    if (SECURITY_POLICY_PATH.test(String(req.path || '')) && (req.method === 'GET' || req.method === 'PATCH')) {
      const ownerCheck = await req.db.query(
        'SELECT 1 FROM workspaces WHERE id = $1 AND owner_user_id = $2',
        [workspaceId, req.user.id],
      );
      if (ownerCheck.rows.length > 0) return next();
    }
    const verdict = await enforceWorkspaceSecurityPolicy(req.db, req, workspaceId);
    if (!verdict.allowed) {
      return res.status(verdict.status).json({
        success: false,
        error: verdict.error,
        code: verdict.code,
      });
    }
    return next();
  } catch (error) {
    console.error('[workspaces] security policy check error:', error.message);
    return res.status(500).json({ success: false, error: 'Security policy check failed' });
  }
}

/** OAuth scopes narrow server-side ReBAC; they never replace it. Mounted inside
 * both workspace routers, behind authMiddleware. Browser legacy/API-key sessions
 * already verified by that middleware retain their pre-existing route semantics.
 * No renderer role, cookie string, or header can set req.user/req.auth.
 */
export function requireWorkspaceAuthority(req, res, next) {
  if (!req.user?.id) return res.status(401).json({ success: false, error: 'Authentication required' });
  if (req.auth?.kind !== 'oidc') return runWorkspacePolicyGate(req, res, next);
  return requireDpopIfBound(req, res, () => {
    const required = workspaceRequiredScope(req);
    const granted = new Set(String(req.auth.scope || '').split(/\s+/).filter(Boolean));
    const ceiling = scopesForClient(req.auth.clientId);
    if (!granted.has(required) || !ceiling?.includes(required)) {
      res.set('WWW-Authenticate', `DPoP error="insufficient_scope", scope="${required}"`);
      return res.status(403).json({ success: false, error: 'insufficient_scope', required_scope: required });
    }
    return runWorkspacePolicyGate(req, res, next);
  });
}
