/**
 * Multi-replica streaming relay for personal ACP hosts (`surface = 'acp'`).
 * Contract: XENO ACP PLATFORM BRIDGE - SPEC.md (LOCKED 2026-12-14).
 *
 * Mirrors `services/browserRelay.js` delivery architecture:
 *   - Postgres `acp_turns` + `acp_turn_events` are the durable source of truth across replicas.
 *   - Postgres `LISTEN acp_turns` wakes whichever replica holds the user's ACP host socket
 *     (for `acp_start`, `acp_permission`, `acp_cancel`) AND wakes whichever replica is streaming
 *     SSE events back to the user's browser or awaiting a `subagent_tool` completion.
 *   - Strict 1:1 owner isolation (`assertPersonalOwner`) enforced on EVERY read, stream, permission,
 *     cancel, and dispatch — a teammate or admin can never route onto another user's ACP host.
 *   - Zero credit metering (€0 XENO credits).
 */
import { randomUUID } from 'node:crypto';
import { outbound } from '../utils/browserRelayProtocol.js';
import {
  AcpComplianceError,
  ALLOWED_SURFACES,
  PROVIDER_ID_RE,
  assertAllowedExecutionMode,
  assertNoCredentialCustody,
  assertPersonalOwner,
  validateAcpProviders,
  ACP_PROVIDER_DISCLOSURES,
} from '../utils/acpComplianceShield.js';
import * as browserRelay from './browserRelay.js';

export const ACP_TURN_DEADLINE_MS = 10 * 60_000; // 10 min interactive agentic turn ceiling
export const ACP_SUBAGENT_DEADLINE_MS = 8 * 60_000;
export const ACP_CONNECTED_WITHIN_MS = 60_000;
/** Strictly greater than max client seq (1_000_000) so concurrent acp_event + acp_done can never collide. */
const TERMINAL_EVENT_SEQ = 2_000_000;

const CHANNEL = 'acp_turns';
let notifier = null;
let notifyConnecting = null;
const turnWaiters = new Map(); // turnId -> Set<() => void>
const userWatchers = new Map(); // userId -> Set<() => void>

function signalTurn(turnId) {
  const set = turnWaiters.get(String(turnId));
  if (set) for (const fn of set) { try { fn(); } catch {} }
}

function signalUserBridges(userId) {
  const set = userWatchers.get(String(userId));
  if (set) for (const fn of set) { try { fn(); } catch {} }
}

/** Notify all replicas (and local SSE watchers) that a user's ACP bridge list or online state changed. */
export async function notifyUserBridgesChanged(db, userId) {
  if (!userId) return;
  const key = String(userId);
  signalUserBridges(key);
  if (db) await notify(db, { kind: 'bridges_changed', userId: key });
}

/** Subscribe to real-time bridge status changes for one user across all replicas. */
export function subscribeUserBridges(db, userId, listener) {
  const key = String(userId);
  let set = userWatchers.get(key);
  if (!set) { set = new Set(); userWatchers.set(key, set); }
  set.add(listener);
  ensureListening(db).catch(() => {});
  return () => {
    const cur = userWatchers.get(key);
    if (!cur) return;
    cur.delete(listener);
    if (cur.size === 0) userWatchers.delete(key);
  };
}

function waitForTurnSignal(turnId, ms) {
  const key = String(turnId);
  return new Promise((resolve) => {
    let set = turnWaiters.get(key);
    if (!set) { set = new Set(); turnWaiters.set(key, set); }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      set.delete(finish);
      if (set.size === 0) turnWaiters.delete(key);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    if (typeof timer.unref === 'function') timer.unref();
    set.add(finish);
  });
}

async function notify(db, payload) {
  try {
    await db.query('SELECT pg_notify($1, $2)', [CHANNEL, JSON.stringify(payload)]);
  } catch {}
}

function getLiveConnection(installationId) {
  return browserRelay._internals.connections.get(String(installationId)) || null;
}

function sendToConnection(entry, frame) {
  if (!entry?.socket || entry.socket.readyState !== 1) return false;
  try {
    entry.socket.send(JSON.stringify(frame));
    return true;
  } catch {
    return false;
  }
}

async function deliverPendingTurnsHere(db, installationId) {
  const entry = getLiveConnection(installationId);
  if (!entry) return;
  const { rows } = await db.query(
    `SELECT * FROM acp_turns
      WHERE installation = $1 AND state = 'queued' AND deadline > now()
      ORDER BY created_at LIMIT 16`,
    [installationId],
  );
  for (const row of rows) {
    const claimed = (await db.query(
      `UPDATE acp_turns SET state = 'sent', updated_at = now()
        WHERE turn_id = $1 AND state = 'queued' RETURNING turn_id`,
      [row.turn_id],
    )).rows[0];
    if (!claimed) continue;
    sendToConnection(entry, outbound.acpStart({
      turnId: String(row.turn_id),
      providerId: row.provider_id,
      modelId: row.model_id || null,
      executionMode: row.execution_mode,
      surface: row.surface,
      conversationId: row.conversation_id || null,
      prompt: row.prompt,
      history: Array.isArray(row.payload?.history) ? row.payload.history : undefined,
      mcpConfigHint: row.payload?.mcpConfigHint || null,
    }));
  }
}

function onNotification(db, rawPayload) {
  let msg;
  try { msg = JSON.parse(rawPayload); } catch { return; }
  if (msg.kind === 'bridges_changed' && msg.userId) {
    signalUserBridges(msg.userId);
    return;
  }
  if (msg.turnId) signalTurn(msg.turnId);
  const key = msg.installation ? String(msg.installation) : null;
  if (!key) return;
  const entry = getLiveConnection(key);
  if (!entry) return;

  if (msg.kind === 'turn_queued') {
    deliverPendingTurnsHere(db, key).catch((e) => console.error('[acp-relay] deliver failed', e && e.message));
  } else if (msg.kind === 'permission' && msg.turnId && msg.permissionId) {
    sendToConnection(entry, outbound.acpPermission({
      turnId: String(msg.turnId),
      permissionId: String(msg.permissionId),
      decision: msg.decision,
      optionId: msg.optionId || null,
    }));
  } else if (msg.kind === 'cancel' && msg.turnId) {
    sendToConnection(entry, outbound.acpCancel({ turnId: String(msg.turnId), reason: msg.reason || 'cancelled' }));
  }
}

export function ensureListening(db) {
  if (notifier) return Promise.resolve(notifier);
  if (notifyConnecting) return notifyConnecting;
  if (!db || typeof db.connect !== 'function') return Promise.resolve(null);
  notifyConnecting = (async () => {
    const client = await db.connect();
    client.on('notification', (msg) => {
      if (msg.channel === CHANNEL && msg.payload) onNotification(db, msg.payload);
    });
    const drop = () => {
      if (notifier === client) notifier = null;
      try { client.release(true); } catch {}
      if (turnWaiters.size || userWatchers.size || browserRelay._internals.connections.size) {
        setTimeout(() => { ensureListening(db).catch(() => {}); }, 2000);
      }
    };
    client.on('error', drop);
    client.on('end', drop);
    await client.query(`LISTEN ${CHANNEL}`);
    notifier = client;
    notifyConnecting = null;
    return client;
  })().catch((e) => {
    notifyConnecting = null;
    console.error('[acp-relay] LISTEN failed', e && e.message);
    return null;
  });
  return notifyConnecting;
}

export function stopListening() {
  const c = notifier;
  notifier = null;
  if (c) {
    c.removeAllListeners('end');
    c.removeAllListeners('error');
    try { c.release(true); } catch {}
  }
}

/** Record an ACP host's declared providers from its `hello` frame (validated by compliance shield). */
export async function recordAcpHello(db, installationId, { providers, bridgeVersion = null }) {
  const validated = validateAcpProviders(providers);
  const ver = typeof bridgeVersion === 'string' ? bridgeVersion.trim().slice(0, 40) || null : null;
  const { rows } = await db.query(
    `UPDATE browser_installations
        SET acp_providers = $2::jsonb,
            extension_version = COALESCE($3, extension_version),
            last_seen_at = now(),
            updated_at = now()
      WHERE id = $1 AND surface = 'acp' AND revoked_at IS NULL
      RETURNING user_id`,
    [installationId, JSON.stringify(validated), ver],
  );
  if (rows[0]?.user_id) {
    await notifyUserBridgesChanged(db, rows[0].user_id);
  }
  return validated;
}

/** Deliver any queued ACP turns immediately when an ACP host connects or reconnects. */
export async function deliverPendingFor(db, installationId) {
  await ensureListening(db);
  await deliverPendingTurnsHere(db, installationId);
}

/** Mark an active ACP turn acknowledged/running when the bridge confirms start. */
export async function markTurnAcked(db, installationId, turnId) {
  const { rows } = await db.query(
    `UPDATE acp_turns SET state = 'running', updated_at = now()
      WHERE turn_id = $1 AND installation = $2 AND state IN ('queued', 'sent')
      RETURNING turn_id`,
    [turnId, installationId],
  );
  if (rows[0]) await notify(db, { turnId: String(turnId) });
  return Boolean(rows[0]);
}

/** Append one structured ACP event to the durable stream and wake waiting SSE/subagent consumers. */
export async function recordTurnEvent(db, installationId, { turnId, seq, eventType, payload }) {
  // Block any credential keys sneaking through structured event payloads
  assertNoCredentialCustody(payload, { checkStringValues: false, path: `acp_event.${eventType}` });
  const turn = (await db.query(
    `SELECT turn_id, state FROM acp_turns WHERE turn_id = $1 AND installation = $2`,
    [turnId, installationId],
  )).rows[0];
  if (!turn || ['done', 'cancelled', 'failed'].includes(turn.state)) return false;

  await db.query(
    `INSERT INTO acp_turn_events (turn_id, seq, event_type, payload)
     VALUES ($1, $2, $3, $4::jsonb)
     ON CONFLICT (turn_id, seq) DO NOTHING`,
    [turnId, seq, eventType, JSON.stringify(payload ?? {})],
  );
  const nextState = eventType === 'permission_request'
    ? 'waiting_permission'
    : (turn.state === 'waiting_permission' && eventType !== 'permission_resolved' ? 'waiting_permission' : 'running');
  await db.query(
    `UPDATE acp_turns SET state = $2, updated_at = now() WHERE turn_id = $1 AND state NOT IN ('done', 'cancelled', 'failed')`,
    [turnId, nextState],
  );
  await browserRelay.touch(db, installationId);
  await notify(db, { turnId: String(turnId), seq });
  return true;
}

/** Complete (or fail) an ACP turn once and strip its transient prompt payload for hygiene. */
export async function recordTurnDone(db, installationId, { turnId, ok, stopReason = null, finalText = null, error = null }) {
  if (error) assertNoCredentialCustody(error, { checkStringValues: true, path: 'acp_done.error' });
  const nextState = ok ? 'done' : (error?.code === 'cancelled' ? 'cancelled' : 'failed');
  const { rows } = await db.query(
    `UPDATE acp_turns
        SET state = $3,
            ok = $4,
            stop_reason = $5,
            final_text = $6,
            error_code = $7,
            error_message = $8,
            payload = '{}'::jsonb,
            updated_at = now()
      WHERE turn_id = $1 AND installation = $2 AND state NOT IN ('done', 'cancelled', 'failed')
      RETURNING turn_id`,
    [
      turnId,
      installationId,
      nextState,
      Boolean(ok),
      typeof stopReason === 'string' ? stopReason.slice(0, 64) : null,
      typeof finalText === 'string' ? finalText.slice(0, 200_000) : null,
      !ok && error?.code ? String(error.code).slice(0, 64) : null,
      !ok && error?.message ? String(error.message).slice(0, 2000) : null,
    ],
  );
  if (!rows[0]) return false;

  await db.query(
    `INSERT INTO acp_turn_events (turn_id, seq, event_type, payload)
     VALUES ($1, $2, $3, $4::jsonb)
     ON CONFLICT (turn_id, seq) DO NOTHING`,
    [
      turnId,
      TERMINAL_EVENT_SEQ,
      ok ? 'done' : 'error',
      JSON.stringify(ok
        ? { stopReason: stopReason || 'end_turn', finalText: finalText || null }
        : { code: error?.code || 'acp_failed', message: error?.message || 'ACP turn failed.' }),
    ],
  );
  await browserRelay.touch(db, installationId);
  await notify(db, { turnId: String(turnId), done: true });
  // If this turn backs a Personal ACP Platform Agent run, finalize the run & revoke its one-time xtk_ credential immediately.
  await import('./agentCloudRuns.js').then((m) => m.syncAcpTurnCompletion(db, turnId)).catch(() => {});
  return true;
}

/** Fail all active ACP turns on an installation when it is disabled or revoked. */
export async function failActiveTurns(db, installationId, code = 'revoked', message = 'This ACP host was disconnected.') {
  const { rows } = await db.query(
    `UPDATE acp_turns
        SET state = 'failed', ok = false, error_code = $2, error_message = $3, payload = '{}'::jsonb, updated_at = now()
      WHERE installation = $1 AND state IN ('queued', 'sent', 'running', 'waiting_permission')
      RETURNING turn_id`,
    [installationId, code, message],
  );
  for (const r of rows) {
    await db.query(
      `INSERT INTO acp_turn_events (turn_id, seq, event_type, payload)
       VALUES ($1, $2, 'error', $3::jsonb)
       ON CONFLICT (turn_id, seq) DO NOTHING`,
      [r.turn_id, TERMINAL_EVENT_SEQ, JSON.stringify({ code, message })],
    ).catch(() => {});
    await notify(db, { turnId: String(r.turn_id), done: true });
    await import('./agentCloudRuns.js').then((m) => m.syncAcpTurnCompletion(db, r.turn_id)).catch(() => {});
  }
  return rows.length;
}

/**
 * List the signed-in user's connected ACP hosts + normalized providers + required compliance disclosures.
 * Strictly scoped to `userId` — never leaks another user's bridges.
 */
export async function listUserAcpBridges(db, userId) {
  const { rows } = await db.query(
    `SELECT id, installation_id AS "installationId", label, os, enabled,
            extension_version AS "bridgeVersion", acp_providers AS "acpProviders",
            last_seen_at AS "lastSeenAt", created_at AS "createdAt"
       FROM browser_installations
      WHERE user_id = $1 AND surface = 'acp' AND revoked_at IS NULL
      ORDER BY created_at`,
    [userId],
  );
  const now = Date.now();
  return rows.map((r) => {
    const connected = browserRelay.liveOrSeenRecently({ id: r.id, lastSeenAt: r.lastSeenAt }, now);
    const providers = Array.isArray(r.acpProviders) ? r.acpProviders : [];
    return {
      id: String(r.id),
      installationId: String(r.installationId),
      label: r.label,
      os: r.os,
      enabled: Boolean(r.enabled),
      connected,
      bridgeVersion: r.bridgeVersion,
      lastSeenAt: r.lastSeenAt,
      createdAt: r.createdAt,
      compliancePosture: 'personal_1to1_zero_custody',
      creditCost: 0,
      providers: providers.map((p) => ({
        ...p,
        disclosureDetails: (Array.isArray(p.disclosures) ? p.disclosures : ['personal_subscription_1to1'])
          .map((code) => ACP_PROVIDER_DISCLOSURES[code])
          .filter(Boolean),
      })),
    };
  });
}

/** Verify bridge ownership, enabled state, online status, and provider availability. */
async function resolveUsableBridge(db, actorUserId, installationId, providerId) {
  if (!PROVIDER_ID_RE.test(String(providerId || ''))) {
    throw new AcpComplianceError('invalid_provider', 'A valid providerId is required.', 400);
  }
  const { rows } = await db.query(
    `SELECT id, user_id, label, enabled, acp_providers, last_seen_at, revoked_at
       FROM browser_installations
      WHERE id = $1 AND surface = 'acp'`,
    [installationId],
  );
  const row = rows[0];
  if (!row || row.revoked_at) {
    throw new AcpComplianceError('bridge_not_found', 'ACP host not found or revoked.', 404);
  }
  // HARD 1:1 ISOLATION — never allow another user (even a workspace admin) to invoke this bridge
  assertPersonalOwner(row.user_id, actorUserId);
  if (!row.enabled) {
    throw new AcpComplianceError('bridge_disabled', 'This ACP host is turned off in your XENO account.', 403);
  }
  if (!browserRelay.liveOrSeenRecently({ id: row.id, lastSeenAt: row.last_seen_at })) {
    throw new AcpComplianceError('bridge_offline', `ACP host "${row.label}" is currently offline. Open XENO Hub or run xeno-acp connect.`, 503);
  }
  const providers = Array.isArray(row.acp_providers) ? row.acp_providers : [];
  const provider = providers.find((p) => p.providerId === providerId);
  if (!provider) {
    throw new AcpComplianceError('provider_unavailable', `Provider "${providerId}" is not available on "${row.label}".`, 404);
  }
  return { bridge: row, provider };
}

/**
 * Create a durable ACP turn (strictly `direct_ui` or `subagent_tool`, strictly owned by `actorUserId`)
 * and notify whichever replica holds the user's ACP host socket.
 */
export async function startTurn(db, {
  actorUserId,
  installationId,
  providerId,
  modelId = null,
  executionMode = 'direct_ui',
  surface = 'chat',
  conversationId = null,
  prompt,
  history = null,
  mcpConfigHint = null,
  deadlineMs = ACP_TURN_DEADLINE_MS,
}) {
  assertAllowedExecutionMode(executionMode);
  if (!ALLOWED_SURFACES.includes(surface)) {
    throw new AcpComplianceError('invalid_surface', `Unsupported ACP surface '${String(surface)}'.`, 400);
  }
  const trimmedPrompt = typeof prompt === 'string' ? prompt.trim() : '';
  if (!trimmedPrompt || trimmedPrompt.length > 200_000) {
    throw new AcpComplianceError('invalid_prompt', 'Prompt must be a non-empty string under 200,000 characters.', 400);
  }
  if (mcpConfigHint != null) {
    assertNoCredentialCustody(mcpConfigHint, { checkStringValues: true, path: 'mcpConfigHint' });
  }
  const { bridge, provider } = await resolveUsableBridge(db, actorUserId, installationId, providerId);
  await ensureListening(db);

  const turnId = randomUUID();
  const safeHistory = Array.isArray(history)
    ? history
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .slice(-40)
        .map((m) => ({ role: m.role, content: m.content.slice(0, 32_768) }))
    : undefined;
  const payload = {
    ...(safeHistory ? { history: safeHistory } : {}),
    ...(mcpConfigHint ? { mcpConfigHint } : {}),
  };

  await db.query(
    `INSERT INTO acp_turns (
       turn_id, installation, user_id, provider_id, model_id,
       execution_mode, surface, conversation_id, prompt, payload, state, deadline
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, 'queued', now() + ($11::int * interval '1 millisecond'))`,
    [
      turnId,
      bridge.id,
      actorUserId,
      provider.providerId,
      typeof modelId === 'string' && modelId.trim() ? modelId.trim().slice(0, 128) : null,
      executionMode,
      surface,
      typeof conversationId === 'string' ? conversationId.slice(0, 128) : null,
      trimmedPrompt,
      JSON.stringify(payload),
      Math.max(10_000, Math.min(Number(deadlineMs) || ACP_TURN_DEADLINE_MS, ACP_TURN_DEADLINE_MS)),
    ],
  );

  // Deliver immediately if this replica holds the socket, AND notify all replicas via Postgres LISTEN
  await deliverPendingTurnsHere(db, bridge.id);
  await notify(db, { kind: 'turn_queued', installation: String(bridge.id), turnId });

  return { turnId, bridgeId: String(bridge.id), bridgeLabel: bridge.label, provider };
}

/** Stream ordered ACP turn events across replicas until terminal state or client abort. */
export async function* streamTurnEvents(db, { actorUserId, turnId, signal = null }) {
  await ensureListening(db);
  const initial = (await db.query(
    `SELECT turn_id, user_id, installation, state, deadline FROM acp_turns WHERE turn_id = $1`,
    [turnId],
  )).rows[0];
  if (!initial) throw new AcpComplianceError('turn_not_found', 'ACP turn not found.', 404);
  assertPersonalOwner(initial.user_id, actorUserId);

  let lastSeq = -1;
  while (true) {
    if (signal?.aborted) {
      await cancelTurn(db, { actorUserId, turnId, reason: 'client_aborted' }).catch(() => {});
      return;
    }
    const { rows: events } = await db.query(
      `SELECT seq, event_type AS "eventType", payload, created_at AS "createdAt"
         FROM acp_turn_events
        WHERE turn_id = $1 AND seq > $2
        ORDER BY seq ASC LIMIT 128`,
      [turnId, lastSeq],
    );
    for (const ev of events) {
      lastSeq = Number(ev.seq);
      yield ev;
      if (ev.eventType === 'done' || ev.eventType === 'error') return;
    }

    const row = (await db.query(
      `SELECT state, ok, stop_reason AS "stopReason", final_text AS "finalText",
              error_code AS "errorCode", error_message AS "errorMessage",
              (deadline <= now()) AS expired
         FROM acp_turns WHERE turn_id = $1`,
      [turnId],
    )).rows[0];
    if (!row) return;
    if (row.state === 'done' || row.state === 'cancelled' || row.state === 'failed') {
      // Drain any final events written concurrently before exiting
      let sawTerminal = false;
      const { rows: tail } = await db.query(
        `SELECT seq, event_type AS "eventType", payload, created_at AS "createdAt"
           FROM acp_turn_events WHERE turn_id = $1 AND seq > $2 ORDER BY seq ASC`,
        [turnId, lastSeq],
      );
      for (const ev of tail) {
        lastSeq = Number(ev.seq);
        if (ev.eventType === 'done' || ev.eventType === 'error') sawTerminal = true;
        yield ev;
      }
      if (!sawTerminal) {
        yield row.state === 'done'
          ? { seq: TERMINAL_EVENT_SEQ, eventType: 'done', payload: { stopReason: row.stopReason || 'end_turn', finalText: row.finalText || null } }
          : { seq: TERMINAL_EVENT_SEQ, eventType: 'error', payload: { code: row.errorCode || row.state, message: row.errorMessage || 'ACP turn ended.' } };
      }
      return;
    }
    if (row.expired) {
      await db.query(
        `UPDATE acp_turns SET state = 'failed', ok = false, error_code = 'timeout', error_message = 'ACP turn timed out.', updated_at = now()
          WHERE turn_id = $1 AND state NOT IN ('done', 'cancelled', 'failed')`,
        [turnId],
      );
      yield { seq: lastSeq + 1, eventType: 'error', payload: { code: 'timeout', message: 'ACP turn timed out.' } };
      return;
    }

    await waitForTurnSignal(turnId, 400);
  }
}

/** Submit the owning user's decision for an interactive ACP permission prompt. */
export async function respondPermission(db, { actorUserId, turnId, permissionId, decision, optionId = null }) {
  if (decision !== 'allow' && decision !== 'deny') {
    throw new AcpComplianceError('invalid_decision', "decision must be 'allow' or 'deny'.", 400);
  }
  const pid = typeof permissionId === 'string' ? permissionId.trim().slice(0, 128) : '';
  if (!pid) throw new AcpComplianceError('invalid_permission_id', 'permissionId is required.', 400);

  const turn = (await db.query(
    `SELECT turn_id, user_id, installation, state FROM acp_turns WHERE turn_id = $1`,
    [turnId],
  )).rows[0];
  if (!turn) throw new AcpComplianceError('turn_not_found', 'ACP turn not found.', 404);
  assertPersonalOwner(turn.user_id, actorUserId);
  if (['done', 'cancelled', 'failed'].includes(turn.state)) {
    throw new AcpComplianceError('turn_closed', 'That ACP turn has already finished.', 409);
  }

  const maxSeqRow = (await db.query(`SELECT COALESCE(MAX(seq), -1) AS m FROM acp_turn_events WHERE turn_id = $1`, [turnId])).rows[0];
  await db.query(
    `INSERT INTO acp_turn_events (turn_id, seq, event_type, payload)
     VALUES ($1, $2, 'permission_resolved', $3::jsonb)
     ON CONFLICT (turn_id, seq) DO NOTHING`,
    [turnId, Number(maxSeqRow?.m ?? -1) + 1, JSON.stringify({ permissionId: pid, decision, optionId })],
  );
  await db.query(`UPDATE acp_turns SET state = 'running', updated_at = now() WHERE turn_id = $1 AND state = 'waiting_permission'`, [turnId]);

  const entry = getLiveConnection(turn.installation);
  if (entry) {
    sendToConnection(entry, outbound.acpPermission({ turnId: String(turnId), permissionId: pid, decision, optionId }));
  }
  await notify(db, { kind: 'permission', installation: String(turn.installation), turnId: String(turnId), permissionId: pid, decision, optionId });
  return { ok: true, turnId: String(turnId), permissionId: pid, decision };
}

/** Cancel the owning user's in-flight ACP turn. */
export async function cancelTurn(db, { actorUserId, turnId, reason = 'user_cancelled' }) {
  const turn = (await db.query(
    `SELECT turn_id, user_id, installation, state FROM acp_turns WHERE turn_id = $1`,
    [turnId],
  )).rows[0];
  if (!turn) throw new AcpComplianceError('turn_not_found', 'ACP turn not found.', 404);
  assertPersonalOwner(turn.user_id, actorUserId);

  if (!['done', 'cancelled', 'failed'].includes(turn.state)) {
    await db.query(
      `UPDATE acp_turns SET state = 'cancelled', ok = false, error_code = 'cancelled', error_message = $2, payload = '{}'::jsonb, updated_at = now()
        WHERE turn_id = $1`,
      [turnId, String(reason).slice(0, 200)],
    );
    const entry = getLiveConnection(turn.installation);
    if (entry) sendToConnection(entry, outbound.acpCancel({ turnId: String(turnId), reason: String(reason).slice(0, 64) }));
    await notify(db, { kind: 'cancel', installation: String(turn.installation), turnId: String(turnId), reason: String(reason).slice(0, 64) });
  }
  return { ok: true, turnId: String(turnId), state: 'cancelled' };
}

/**
 * Execute one self-contained `subagent_tool` delegation on the owning user's personal ACP host
 * and collect its final output (strictly ToS-permitted "calling it as a tool or subagent from another harness").
 */
export async function dispatchSubagentTurn(db, {
  actorUserId,
  installationId,
  providerId,
  modelId = null,
  surface = 'agent_subagent',
  conversationId = null,
  prompt,
  mcpConfigHint = null,
  signal = null,
  onEvent = null,
}) {
  const started = await startTurn(db, {
    actorUserId,
    installationId,
    providerId,
    modelId,
    executionMode: 'subagent_tool',
    surface,
    conversationId,
    prompt,
    mcpConfigHint,
    deadlineMs: ACP_SUBAGENT_DEADLINE_MS,
  });

  let text = '';
  const toolCalls = [];
  for await (const ev of streamTurnEvents(db, { actorUserId, turnId: started.turnId, signal })) {
    try { onEvent?.(ev); } catch {}
    if (ev.eventType === 'delta' && typeof ev.payload?.text === 'string') {
      text += ev.payload.text;
    } else if (ev.eventType === 'tool_call') {
      toolCalls.push({ title: ev.payload?.title || 'tool', status: ev.payload?.status || 'running' });
    } else if (ev.eventType === 'done') {
      const finalText = typeof ev.payload?.finalText === 'string' && ev.payload.finalText.length > 0
        ? ev.payload.finalText
        : text;
      return {
        ok: true,
        turnId: started.turnId,
        bridgeLabel: started.bridgeLabel,
        providerId: started.provider.providerId,
        stopReason: ev.payload?.stopReason || 'end_turn',
        output: { text: finalText, toolCallsCount: toolCalls.length },
      };
    } else if (ev.eventType === 'error') {
      return {
        ok: false,
        turnId: started.turnId,
        error: { code: ev.payload?.code || 'acp_failed', message: ev.payload?.message || 'ACP subagent failed.' },
      };
    }
  }
  return {
    ok: false,
    turnId: started.turnId,
    error: { code: 'cancelled', message: 'ACP subagent stream ended early.' },
  };
}
