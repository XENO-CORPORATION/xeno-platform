/**
 * workforceHandoffs.js — Executable Cross-Division & Cross-Principal Handoffs (HAND-01..HAND-05).
 *
 * Operates directly on the locked `workforce_handoffs` schema and honors every Postgres invariant:
 *   - HAND-03: `offered` is the only mutable state; terminal states (`accepted`, `declined`, `expired`) are final.
 *   - HAND-05: `payer_account_id` on acceptance is ALWAYS the executing side (`me.id`), never `source_principal_id`.
 *   - Authorization: only `target_principal_id` or the human owner of a target agent identity may accept/decline.
 *   - Side effects: emits real Automate platform bus events (`handoff.offered`, `handoff.accepted`) and live Overview
 *     SSE notifications (`emitWorkspaceEvent`) without ever failing the primary DB write.
 */
import { check } from '../utils/authzReBAC.js';
import * as divisions from './workforceDivisions.js';
import { emitWorkspaceEvent } from './commandCenter.js';

export class HandoffError extends Error {
  constructor(message, code, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WORK_TYPES = new Set(['task', 'project', 'run']);

const shape = (r) => ({
  id: String(r.id),
  sourcePrincipalId: String(r.source_principal_id),
  targetPrincipalId: String(r.target_principal_id),
  sourceName: r.source_name || null,
  targetName: r.target_name || null,
  workRefType: r.work_ref_type,
  workRefId: String(r.work_ref_id),
  artifactRef: r.artifact_ref || null,
  sourceWorkspaceId: r.source_workspace_id ? String(r.source_workspace_id) : null,
  targetWorkspaceId: r.target_workspace_id ? String(r.target_workspace_id) : null,
  sourceDivisionId: r.source_division_id ? String(r.source_division_id) : null,
  targetDivisionId: r.target_division_id ? String(r.target_division_id) : null,
  sourceDivisionName: r.source_division_name || null,
  targetDivisionName: r.target_division_name || null,
  state: r.state,
  expiresAt: r.expires_at || null,
  acceptedAt: r.accepted_at || null,
  resolvedAt: r.resolved_at || null,
  payerAccountId: r.payer_account_id ? String(r.payer_account_id) : null,
  revision: Number(r.revision || 1),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const SELECT_ENRICHED = `
  SELECT h.*,
         COALESCE(su.display_name, su.username) AS source_name,
         COALESCE(tu.display_name, tu.username) AS target_name,
         sd.name AS source_division_name,
         td.name AS target_division_name
    FROM workforce_handoffs h
    LEFT JOIN users su ON su.id = h.source_principal_id
    LEFT JOIN users tu ON tu.id = h.target_principal_id
    LEFT JOIN workforce_divisions sd ON sd.id = h.source_division_id
    LEFT JOIN workforce_divisions td ON td.id = h.target_division_id`;

/** List handoffs sent by or offered to the caller (including agents owned by the caller). */
export async function listHandoffs(db, me, { state = null, divisionId = null, limit = 50 } = {}) {
  const uid = String(me?.id || '');
  if (!UUID_RE.test(uid)) throw new HandoffError('Authentication required', 'unauthorized', 401);
  const lim = Math.min(Math.max(Number(limit) || 50, 1), 200);
  const params = [uid];
  const where = [
    `(h.source_principal_id = $1 OR h.target_principal_id = $1
      OR h.source_principal_id IN (SELECT user_id FROM agent_identities WHERE owner_user_id = $1)
      OR h.target_principal_id IN (SELECT user_id FROM agent_identities WHERE owner_user_id = $1))`,
  ];
  if (state && ['offered', 'accepted', 'declined', 'expired'].includes(String(state))) {
    params.push(String(state));
    where.push(`h.state = $${params.length}`);
  }
  if (divisionId) {
    if (!UUID_RE.test(String(divisionId))) throw new HandoffError('Invalid division id', 'invalid_division', 400);
    params.push(String(divisionId));
    where.push(`(h.source_division_id = $${params.length} OR h.target_division_id = $${params.length})`);
  }
  params.push(lim);
  const { rows } = await db.query(
    `${SELECT_ENRICHED} WHERE ${where.join(' AND ')} ORDER BY h.created_at DESC LIMIT $${params.length}`,
    params,
  );
  return { handoffs: rows.map(shape) };
}

/** Offer a work item (`task`, `project`, or `run`) to another principal / division. */
export async function offerHandoff(db, me, {
  targetPrincipalId,
  workRefType,
  workRefId,
  sourceDivisionId = null,
  targetDivisionId = null,
  artifactRef = null,
  expiresInHours = 72,
} = {}) {
  const sourceId = String(me?.id || '');
  if (!UUID_RE.test(sourceId)) throw new HandoffError('Authentication required', 'unauthorized', 401);
  if (!UUID_RE.test(String(targetPrincipalId || ''))) throw new HandoffError('Valid target principal is required', 'invalid_target', 400);
  if (String(targetPrincipalId) === sourceId) throw new HandoffError('You cannot hand off work to yourself', 'handoff_self', 400);
  if (!WORK_TYPES.has(String(workRefType || ''))) throw new HandoffError('workRefType must be task, project, or run', 'invalid_work_type', 400);
  if (!UUID_RE.test(String(workRefId || ''))) throw new HandoffError('Valid workRefId UUID is required', 'invalid_work_ref', 400);

  const targetUser = (await db.query('SELECT id FROM users WHERE id = $1', [targetPrincipalId])).rows[0];
  if (!targetUser) throw new HandoffError('Target principal not found', 'target_not_found', 404);

  let sourceWsId = null;
  let targetWsId = null;
  if (sourceDivisionId) {
    const sd = await divisions.readable(db, me, sourceDivisionId);
    sourceWsId = String(sd.workspace_id);
  }
  if (targetDivisionId) {
    const td = await divisions.readable(db, me, targetDivisionId);
    targetWsId = String(td.workspace_id);
  }
  if (!sourceWsId && targetWsId) sourceWsId = targetWsId;
  if (!targetWsId && sourceWsId) targetWsId = sourceWsId;
  if (sourceWsId) {
    const access = await check(db, { object: `workspace:${sourceWsId}`, relation: 'viewer', subject: `user:${sourceId}` });
    if (!access.allowed) throw new HandoffError('Not authorized in workspace', 'forbidden', 403);
  }

  const hours = Math.min(Math.max(Number(expiresInHours) || 72, 1), 24 * 30);
  const expiresAt = new Date(Date.now() + hours * 3600 * 1000).toISOString();
  const cleanArtifact = artifactRef ? String(artifactRef).trim().slice(0, 500) : null;

  const inserted = (await db.query(
    `INSERT INTO workforce_handoffs (
       source_principal_id, target_principal_id, work_ref_type, work_ref_id,
       artifact_ref, source_workspace_id, target_workspace_id,
       source_division_id, target_division_id, state, expires_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'offered',$10)
     RETURNING id`,
    [sourceId, targetPrincipalId, workRefType, workRefId, cleanArtifact, sourceWsId, targetWsId, sourceDivisionId || null, targetDivisionId || null, expiresAt],
  )).rows[0];

  const fullRow = (await db.query(`${SELECT_ENRICHED} WHERE h.id = $1`, [inserted.id])).rows[0];
  const out = shape(fullRow);

  // Fire Automate event bus & Overview SSE (non-blocking, fail-safe)
  try {
    const wf = await import('./xenoWorkflow.js');
    await wf.onHandoffOffered(db, { handoff: fullRow, actorId: sourceId });
  } catch (e) {
    console.error('[handoffs] Automate offer event failed:', e?.message);
  }
  emitWorkspaceEvent(sourceId, { type: 'command_center_dirty', source: 'handoff_offered', ref: out.id });
  emitWorkspaceEvent(String(targetPrincipalId), { type: 'command_center_dirty', source: 'handoff_offered', ref: out.id });
  return { handoff: out };
}

/** Accept or decline an offered handoff. Enforces HAND-03 (offered-only) and HAND-05 (executing-side payer). */
export async function decideHandoff(db, me, handoffId, { decision } = {}) {
  const actorId = String(me?.id || '');
  if (!UUID_RE.test(actorId)) throw new HandoffError('Authentication required', 'unauthorized', 401);
  if (!UUID_RE.test(String(handoffId || ''))) throw new HandoffError('Handoff not found', 'not_found', 404);
  if (!['accept', 'decline'].includes(decision)) throw new HandoffError('Decision must be accept or decline', 'invalid_decision', 400);

  const cur = (await db.query('SELECT * FROM workforce_handoffs WHERE id = $1', [handoffId])).rows[0];
  if (!cur) throw new HandoffError('Handoff not found', 'not_found', 404);

  // Check if caller is the target principal OR owns the target agent principal
  let isAuthorizedTarget = String(cur.target_principal_id) === actorId;
  if (!isAuthorizedTarget) {
    const own = (await db.query('SELECT 1 FROM agent_identities WHERE user_id = $1 AND owner_user_id = $2', [cur.target_principal_id, actorId])).rows[0];
    if (own) isAuthorizedTarget = true;
  }
  if (!isAuthorizedTarget) throw new HandoffError('Only the receiving principal or their owner can decide this handoff', 'forbidden', 403);
  if (decision === 'accept' && String(cur.source_principal_id) === actorId) {
    throw new HandoffError('The sender cannot accept their own handoff', 'handoff_self_accept', 409);
  }
  if (cur.state !== 'offered') {
    throw new HandoffError(`Handoff is already ${cur.state}`, 'already_resolved', 409);
  }
  if (cur.expires_at && new Date(cur.expires_at).getTime() <= Date.now()) {
    await db.query(
      `UPDATE workforce_handoffs SET state = 'expired', resolved_at = now(), revision = revision + 1 WHERE id = $1 AND state = 'offered'`,
      [cur.id],
    ).catch(() => {});
    throw new HandoffError('This handoff has expired', 'handoff_expired', 409);
  }

  let updated;
  if (decision === 'accept') {
    updated = (await db.query(
      `UPDATE workforce_handoffs
          SET state = 'accepted', accepted_at = now(), payer_account_id = $2, revision = revision + 1
        WHERE id = $1 AND state = 'offered'
        RETURNING *`,
      [cur.id, actorId],
    )).rows[0];
  } else {
    updated = (await db.query(
      `UPDATE workforce_handoffs
          SET state = 'declined', resolved_at = now(), revision = revision + 1
        WHERE id = $1 AND state = 'offered'
        RETURNING *`,
      [cur.id],
    )).rows[0];
  }
  if (!updated) throw new HandoffError('Handoff was already decided concurrently', 'already_resolved', 409);

  const fullRow = (await db.query(`${SELECT_ENRICHED} WHERE h.id = $1`, [cur.id])).rows[0];
  const out = shape(fullRow);

  if (decision === 'accept') {
    try {
      const wf = await import('./xenoWorkflow.js');
      await wf.onHandoffAccepted(db, { handoff: fullRow, actorId });
    } catch (e) {
      console.error('[handoffs] Automate accept event failed:', e?.message);
    }
  }
  emitWorkspaceEvent(actorId, { type: 'command_center_dirty', source: `handoff_${decision}ed`, ref: out.id });
  emitWorkspaceEvent(String(cur.source_principal_id), { type: 'command_center_dirty', source: `handoff_${decision}ed`, ref: out.id });
  return { handoff: out };
}
