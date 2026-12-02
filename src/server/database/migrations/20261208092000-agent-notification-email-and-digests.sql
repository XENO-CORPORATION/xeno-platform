-- UP
-- UI-04: Workspace notification /v3 verified email destinations, durable email
-- delivery queue, and hourly/daily/weekly digest buckets.
CREATE TABLE IF NOT EXISTS agent_notification_email_destinations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  verified_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_agent_notif_email_dest_active
  ON agent_notification_email_destinations (workspace_id, owner_user_id, created_at, id)
  WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS agent_notification_email_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scope_key text NOT NULL,
  rule_id text NOT NULL,
  destination_id uuid NOT NULL REFERENCES agent_notification_email_destinations(id) ON DELETE CASCADE,
  recipient_email text NOT NULL,
  event text NOT NULL,
  event_id text,
  digest_frequency text NOT NULL DEFAULT 'realtime' CHECK (
    digest_frequency IN ('realtime', 'hourly', 'daily', 'weekly')
  ),
  window_start timestamptz,
  window_end timestamptz,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  state text NOT NULL DEFAULT 'queued' CHECK (
    state IN ('queued', 'leased', 'delivered', 'failed', 'cancelled')
  ),
  attempt int NOT NULL DEFAULT 0,
  max_attempts int NOT NULL DEFAULT 5,
  lease_token uuid,
  lease_owner text,
  lease_expires_at timestamptz,
  fence bigint NOT NULL DEFAULT 0,
  error_code text,
  email_log_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  delivered_at timestamptz,
  next_retry_at timestamptz,
  cancelled_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_agent_notif_email_delivery_dedupe
  ON agent_notification_email_deliveries (destination_id, event_id)
  WHERE event_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_agent_notif_email_delivery_due
  ON agent_notification_email_deliveries (state, next_retry_at, lease_expires_at, created_at);

CREATE INDEX IF NOT EXISTS idx_agent_notif_email_delivery_scope
  ON agent_notification_email_deliveries (workspace_id, owner_user_id, scope_key, created_at DESC);

CREATE TABLE IF NOT EXISTS agent_notification_digest_buckets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scope_key text NOT NULL,
  rule_id text NOT NULL,
  channel text NOT NULL CHECK (channel IN ('webhook', 'slack', 'discord', 'email')),
  destination_id uuid NOT NULL,
  digest_frequency text NOT NULL CHECK (digest_frequency IN ('hourly', 'daily', 'weekly')),
  window_start timestamptz NOT NULL,
  window_end timestamptz NOT NULL,
  event_ids text[] NOT NULL DEFAULT '{}',
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  state text NOT NULL DEFAULT 'collecting' CHECK (state IN ('collecting', 'flushed', 'cancelled')),
  flushed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, owner_user_id, scope_key, rule_id, destination_id, digest_frequency, window_start)
);

CREATE INDEX IF NOT EXISTS idx_agent_notif_digest_due
  ON agent_notification_digest_buckets (state, window_end)
  WHERE state = 'collecting';

-- DOWN
DROP TABLE IF EXISTS agent_notification_digest_buckets;
DROP TABLE IF EXISTS agent_notification_email_deliveries;
DROP TABLE IF EXISTS agent_notification_email_destinations;
