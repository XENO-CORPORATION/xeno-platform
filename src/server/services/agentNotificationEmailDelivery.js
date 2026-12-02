/**
 * Durable email notification delivery & digest bucket flushing (UI-04).
 *
 * PostgreSQL owns every email delivery and digest window; workers lease rows
 * with monotonic fences, flush due hourly/daily/weekly buckets into either
 * `agent_notification_email_deliveries` or `webhook_deliveries`, and settle
 * outcomes honestly (opt-out and unconfigured mail providers are NEVER marked
 * delivered).
 */
import crypto from 'node:crypto';
import { sendEmail } from './emailService.js';
import { emailNotificationDeliveryAllowed, notificationDeliveryAllowed } from './workspaceNotificationAuthority.js';
import { webhookRetryDelay } from './webhookRetryPolicy.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DEFAULT_LEASE_MS = 30_000;
const REQUEST_TIMEOUT_MS = 10_000;

export const DIGEST_FREQUENCIES = Object.freeze(['realtime', 'hourly', 'daily', 'weekly']);

/** Compute UTC-aligned [windowStart, windowEnd] ISO timestamps for hourly/daily/weekly digests. */
export function computeDigestWindow(frequency, occurredAt) {
  const ts = Date.parse(occurredAt);
  if (!Number.isFinite(ts)) {
    throw new TypeError('Invalid occurredAt timestamp for digest window');
  }
  const d = new Date(ts);
  let start;
  let end;
  if (frequency === 'hourly') {
    start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), 0, 0, 0));
    end = new Date(start.getTime() + 60 * 60 * 1000);
  } else if (frequency === 'daily') {
    start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
    end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  } else if (frequency === 'weekly') {
    // ISO week starting Monday 00:00:00 UTC
    const day = d.getUTCDay(); // 0=Sun..6=Sat
    const daysSinceMonday = (day + 6) % 7;
    start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - daysSinceMonday, 0, 0, 0, 0));
    end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
  } else {
    throw new TypeError(`Unsupported digest frequency: ${frequency}`);
  }
  return { windowStart: start.toISOString(), windowEnd: end.toISOString() };
}

async function withTx(db, fn) {
  const client = typeof db.connect === 'function' ? await db.connect() : db;
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    if (client !== db) client.release();
  }
}

/**
 * Flush due collecting digest buckets (up to `limit`) into durable email or
 * webhook deliveries. Returns the number of buckets processed.
 */
export async function flushDueDigestBuckets(db, { now = null, limit = 25 } = {}) {
  let processed = 0;
  for (let i = 0; i < limit; i += 1) {
    const didOne = await withTx(db, async (client) => {
      const { rows } = await client.query(
        `SELECT *
           FROM agent_notification_digest_buckets
          WHERE state = 'collecting'
            AND window_end <= COALESCE($1::timestamptz, clock_timestamp())
          ORDER BY window_end ASC, id ASC
          FOR UPDATE SKIP LOCKED
          LIMIT 1`,
        [now ? new Date(now).toISOString() : null],
      );
      const bucket = rows[0];
      if (!bucket) return false;

      const items = Array.isArray(bucket.items) ? bucket.items : [];
      if (items.length === 0) {
        await client.query(
          `UPDATE agent_notification_digest_buckets
              SET state = 'cancelled', updated_at = clock_timestamp()
            WHERE id = $1`,
          [bucket.id],
        );
        return true;
      }

      const firstScope = items[0]?.scope || { workspaceId: String(bucket.workspace_id) };
      const digestPayload = {
        event: 'agent.digest',
        digestFrequency: bucket.digest_frequency,
        windowStart: new Date(bucket.window_start).toISOString(),
        windowEnd: new Date(bucket.window_end).toISOString(),
        workspaceId: firstScope.workspaceId || String(bucket.workspace_id),
        scope: firstScope,
        items,
        eventIds: Array.isArray(bucket.event_ids) ? bucket.event_ids : [],
        occurredAt: new Date(bucket.window_end).toISOString(),
      };

      if (bucket.channel === 'email') {
        const allowed = await emailNotificationDeliveryAllowed(client, {
          workspace_id: bucket.workspace_id,
          owner_user_id: bucket.owner_user_id,
          scope_key: bucket.scope_key,
          rule_id: bucket.rule_id,
          destination_id: bucket.destination_id,
          event: 'agent.digest',
          digest_frequency: bucket.digest_frequency,
        });
        const dest = allowed
          ? (await client.query(
              `SELECT id, email
                 FROM agent_notification_email_destinations
                WHERE id = $1 AND workspace_id = $2 AND owner_user_id = $3
                  AND is_active = true AND deleted_at IS NULL`,
              [bucket.destination_id, bucket.workspace_id, bucket.owner_user_id],
            )).rows[0]
          : null;
        if (!allowed || !dest) {
          await client.query(
            `UPDATE agent_notification_digest_buckets
                SET state = 'cancelled', updated_at = clock_timestamp()
              WHERE id = $1`,
            [bucket.id],
          );
          return true;
        }
        await client.query(
          `INSERT INTO agent_notification_email_deliveries (
             workspace_id, owner_user_id, scope_key, rule_id, destination_id,
             recipient_email, event, event_id, digest_frequency, window_start,
             window_end, payload, state, attempt
           ) VALUES ($1,$2,$3,$4,$5,$6,'agent.digest',$7,$8,$9,$10,$11::jsonb,'queued',0)
           ON CONFLICT (destination_id, event_id) WHERE event_id IS NOT NULL DO NOTHING`,
          [
            bucket.workspace_id,
            bucket.owner_user_id,
            bucket.scope_key,
            bucket.rule_id,
            dest.id,
            dest.email,
            `digest:${bucket.id}`,
            bucket.digest_frequency,
            bucket.window_start,
            bucket.window_end,
            JSON.stringify(digestPayload),
          ],
        );
      } else {
        const allowed = await notificationDeliveryAllowed(client, {
          notification_workspace_id: bucket.workspace_id,
          notification_owner_id: bucket.owner_user_id,
          notification_scope_key: bucket.scope_key,
          notification_rule_id: bucket.rule_id,
          webhook_id: bucket.destination_id,
          event: 'agent.digest',
        });
        const hook = allowed
          ? (await client.query(
              `SELECT id, url, updated_at
                 FROM webhooks
                WHERE id = $1 AND notification_workspace_id = $2 AND user_id = $3
                  AND is_active = true AND deleted_at IS NULL`,
              [bucket.destination_id, bucket.workspace_id, bucket.owner_user_id],
            )).rows[0]
          : null;
        if (!allowed || !hook) {
          await client.query(
            `UPDATE agent_notification_digest_buckets
                SET state = 'cancelled', updated_at = clock_timestamp()
              WHERE id = $1`,
            [bucket.id],
          );
          return true;
        }
        await client.query(
          `INSERT INTO webhook_deliveries (
             webhook_id, event, event_id, payload, destination_url, destination_updated_at,
             attempt, notification_workspace_id, notification_owner_id,
             notification_scope_key, notification_rule_id
           ) VALUES ($1,'agent.digest',$2,$3::jsonb,$4,$5,0,$6,$7,$8,$9)
           ON CONFLICT (webhook_id, event_id) DO NOTHING`,
          [
            hook.id,
            `digest:${bucket.id}`,
            JSON.stringify(digestPayload),
            hook.url,
            hook.updated_at,
            bucket.workspace_id,
            bucket.owner_user_id,
            bucket.scope_key,
            bucket.rule_id,
          ],
        );
      }

      await client.query(
        `UPDATE agent_notification_digest_buckets
            SET state = 'flushed', flushed_at = clock_timestamp(), updated_at = clock_timestamp()
          WHERE id = $1`,
        [bucket.id],
      );
      return true;
    });
    if (!didOne) break;
    processed += 1;
  }
  return processed;
}

export class AgentNotificationEmailWorker {
  constructor(db, { send = sendEmail, owner = crypto.randomUUID(), leaseMs = DEFAULT_LEASE_MS } = {}) {
    if (!Number.isInteger(leaseMs) || leaseMs <= REQUEST_TIMEOUT_MS + 1000 || leaseMs > 300_000) {
      throw new TypeError('Invalid email delivery lease');
    }
    this.db = db;
    this.send = send;
    this.owner = owner;
    this.leaseMs = leaseMs;
    this.closed = false;
  }

  async claim() {
    await this.db.query(
      `UPDATE agent_notification_email_deliveries d
          SET state = 'cancelled', cancelled_at = clock_timestamp(), fence = d.fence + 1,
              error_code = 'destination_changed', lease_token = NULL, lease_owner = NULL, lease_expires_at = NULL
         FROM agent_notification_email_destinations dest
        WHERE d.destination_id = dest.id
          AND d.state IN ('queued', 'leased')
          AND (NOT dest.is_active OR dest.deleted_at IS NOT NULL OR lower(dest.email) IS DISTINCT FROM lower(d.recipient_email))`,
    );
    await this.db.query(
      `UPDATE agent_notification_email_deliveries
          SET state = 'failed', error_code = 'attempts_exhausted',
              lease_token = NULL, lease_owner = NULL, lease_expires_at = NULL
        WHERE attempt >= max_attempts
          AND (state = 'queued' OR (state = 'leased' AND lease_expires_at <= clock_timestamp()))`,
    );
    const token = crypto.randomUUID();
    const { rows } = await this.db.query(
      `WITH candidate AS (
         SELECT id
           FROM agent_notification_email_deliveries
          WHERE attempt < max_attempts
            AND (
              (state = 'queued' AND COALESCE(next_retry_at, created_at) <= clock_timestamp())
              OR (state = 'leased' AND lease_expires_at <= clock_timestamp())
            )
          ORDER BY COALESCE(next_retry_at, created_at), id
          FOR UPDATE SKIP LOCKED
          LIMIT 1
       )
       UPDATE agent_notification_email_deliveries d
          SET state = 'leased',
              lease_token = $1,
              lease_owner = $2,
              lease_expires_at = clock_timestamp() + ($3::int * interval '1 millisecond'),
              fence = d.fence + 1,
              attempt = d.attempt + 1
         FROM candidate c
        WHERE d.id = c.id
        RETURNING d.*`,
      [token, this.owner, this.leaseMs],
    );
    return rows[0] || null;
  }

  async settle(delivery, { state, code = null, emailLogId = null, delayMs = 0 }) {
    const result = await this.db.query(
      `UPDATE agent_notification_email_deliveries
          SET state = $1,
              error_code = $2,
              email_log_id = COALESCE($3, email_log_id),
              delivered_at = CASE WHEN $1 = 'delivered' THEN clock_timestamp() ELSE delivered_at END,
              cancelled_at = CASE WHEN $1 = 'cancelled' THEN clock_timestamp() ELSE cancelled_at END,
              next_retry_at = CASE WHEN $1 = 'queued' THEN clock_timestamp() + ($4::int * interval '1 millisecond') ELSE NULL END,
              lease_token = NULL,
              lease_owner = NULL,
              lease_expires_at = NULL
        WHERE id = $5
          AND state = 'leased'
          AND lease_token = $6
          AND lease_owner = $7
          AND fence = $8
          AND lease_expires_at > clock_timestamp()`,
      [state, code, emailLogId, delayMs, delivery.id, delivery.lease_token, this.owner, delivery.fence],
    );
    return result.rowCount === 1;
  }

  async tick({ now = null } = {}) {
    if (this.closed) return false;
    await flushDueDigestBuckets(this.db, { now });
    const delivery = await this.claim();
    if (!delivery) return false;

    try {
      if (!(await emailNotificationDeliveryAllowed(this.db, delivery))) {
        await this.db.query(
          `UPDATE agent_notification_email_deliveries
              SET state = 'cancelled', cancelled_at = clock_timestamp(),
                  error_code = 'scope_authority_revoked', fence = fence + 1,
                  lease_token = NULL, lease_owner = NULL, lease_expires_at = NULL
            WHERE id = $1 AND state = 'leased' AND lease_token = $2 AND fence = $3`,
          [delivery.id, delivery.lease_token, delivery.fence],
        );
        return true;
      }

      const { rows } = await this.db.query(
        `SELECT dest.email
           FROM agent_notification_email_destinations dest
           JOIN agent_notification_email_deliveries d ON d.destination_id = dest.id
          WHERE d.id = $1 AND d.state = 'leased' AND d.lease_token = $2 AND d.lease_owner = $3 AND d.fence = $4
            AND d.lease_expires_at > clock_timestamp() + ($5::int * interval '1 millisecond')
            AND dest.is_active = true AND dest.deleted_at IS NULL
            AND lower(dest.email) = lower(d.recipient_email)`,
        [delivery.id, delivery.lease_token, this.owner, delivery.fence, REQUEST_TIMEOUT_MS],
      );
      if (!rows.length || this.closed) return true;

      const payload = delivery.payload || {};
      const isDigest = delivery.event === 'agent.digest' || (delivery.digest_frequency && delivery.digest_frequency !== 'realtime');
      const template = isDigest ? 'agent_notification_digest' : 'agent_notification';
      const templateData = isDigest
        ? {
            digestFrequency: delivery.digest_frequency,
            windowStart: delivery.window_start || payload.windowStart,
            windowEnd: delivery.window_end || payload.windowEnd,
            workspaceId: payload.scope?.workspaceId || payload.workspaceId || delivery.workspace_id,
            items: Array.isArray(payload.items) ? payload.items : [],
            deliveryId: delivery.id,
          }
        : {
            event: delivery.event,
            workspaceId: payload.scope?.workspaceId || delivery.workspace_id,
            conversationId: payload.conversationId,
            requestId: payload.requestId,
            occurredAt: payload.occurredAt || delivery.created_at,
            deliveryId: delivery.id,
          };

      const result = await this.send(this.db, template, rows[0].email, templateData, delivery.owner_user_id);

      // Honesty contract: ONLY `result.success === true` marks a delivery delivered.
      // Suppressed (opted-out) or skipped (no provider configured) MUST fail honestly.
      if (result && result.success === true) {
        await this.settle(delivery, { state: 'delivered', code: null, emailLogId: result.emailId || null });
      } else if (result?.suppressed) {
        await this.settle(delivery, { state: 'failed', code: 'recipient_opted_out', emailLogId: result.emailId || null });
      } else if (result?.skipped) {
        await this.settle(delivery, { state: 'failed', code: 'email_provider_unconfigured', emailLogId: result.emailId || null });
      } else {
        const retry = delivery.attempt < delivery.max_attempts;
        await this.settle(delivery, {
          state: retry ? 'queued' : 'failed',
          code: 'email_delivery_failed',
          emailLogId: result?.emailId || null,
          delayMs: retry ? webhookRetryDelay(delivery.attempt) : 0,
        });
      }
    } catch {
      const retry = delivery.attempt < delivery.max_attempts;
      await this.settle(delivery, {
        state: retry ? 'queued' : 'failed',
        code: 'email_delivery_failed',
        delayMs: retry ? webhookRetryDelay(delivery.attempt) : 0,
      });
    }
    return true;
  }

  close() {
    this.closed = true;
  }
}

export async function controlEmailDelivery(db, userId, destinationId, deliveryId, operation, { workspaceId = null } = {}) {
  if (![userId, destinationId, deliveryId].every((value) => UUID.test(value)) || !['cancel', 'retry'].includes(operation)) {
    throw new TypeError('Invalid email delivery control');
  }
  if (workspaceId !== null && !UUID.test(workspaceId)) {
    throw new TypeError('Invalid email delivery workspace');
  }
  const params = [
    operation === 'cancel' ? 'cancelled' : 'queued',
    deliveryId,
    destinationId,
    userId,
    ...(workspaceId === null ? [] : [workspaceId]),
  ];
  const wsPred = workspaceId === null ? '' : 'AND d.workspace_id = $5::uuid AND dest.workspace_id = $5::uuid';
  const { rows } = await db.query(
    `UPDATE agent_notification_email_deliveries d
        SET state = $1,
            fence = d.fence + 1,
            lease_token = NULL,
            lease_owner = NULL,
            lease_expires_at = NULL,
            cancelled_at = CASE WHEN $1 = 'cancelled' THEN clock_timestamp() ELSE NULL END,
            next_retry_at = CASE WHEN $1 = 'queued' THEN clock_timestamp() ELSE NULL END,
            max_attempts = CASE WHEN $1 = 'queued' THEN GREATEST(d.max_attempts, d.attempt + 5) ELSE d.max_attempts END,
            error_code = CASE WHEN $1 = 'cancelled' THEN 'cancelled_by_owner' ELSE NULL END
       FROM agent_notification_email_destinations dest
      WHERE d.id = $2
        AND d.destination_id = $3
        AND dest.id = d.destination_id
        AND dest.owner_user_id = $4
        ${wsPred}
        AND (
          ($1 = 'cancelled' AND d.state IN ('queued', 'leased'))
          OR ($1 = 'queued' AND d.state IN ('failed', 'cancelled') AND dest.is_active = true AND dest.deleted_at IS NULL AND lower(dest.email) = lower(d.recipient_email))
        )
      RETURNING d.id, d.state, d.attempt, d.max_attempts`,
    params,
  );
  return rows[0] || null;
}

export function startAgentNotificationEmailWorker(
  db,
  {
    intervalMs = 2000,
    onError = () => console.error('[NotificationEmail] Durable worker database operation failed'),
    ...options
  } = {},
) {
  const worker = new AgentNotificationEmailWorker(db, options);
  let pending = null;
  const wake = () => {
    if (pending || worker.closed) return;
    pending = worker.tick().catch(onError).finally(() => { pending = null; });
  };
  const timer = setInterval(wake, intervalMs);
  timer.unref();
  wake();
  return {
    async close() {
      clearInterval(timer);
      worker.close();
      await pending;
    },
  };
}
