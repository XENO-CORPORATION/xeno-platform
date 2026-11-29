-- UP
-- XENO Anima 24/7 Runtime (Item 10): always-on Minds with earned Souls, durable triggers,
-- leased wake queue, channels (XENO Comms, Telegram, Webhook), and coordinated Swarms.
-- All tables are owner-scoped (`owner_user_id`) and idempotent.

CREATE TABLE IF NOT EXISTS anima_instances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_id uuid REFERENCES workspaces(id) ON DELETE SET NULL,
  agent_identity_id uuid REFERENCES agent_identities(user_id) ON DELETE SET NULL,
  compute_machine_id text REFERENCES compute_machines(id) ON DELETE SET NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  role text NOT NULL DEFAULT '' CHECK (char_length(role) <= 240),
  purpose text NOT NULL DEFAULT '' CHECK (char_length(purpose) <= 8000),
  state text NOT NULL DEFAULT 'asleep'
    CHECK (state IN ('provisioned', 'asleep', 'waking', 'awake', 'paused', 'archived')),
  autonomy_mode text NOT NULL DEFAULT 'within'
    CHECK (autonomy_mode IN ('ask', 'within', 'act')),
  model_pref text NOT NULL DEFAULT 'auto' CHECK (char_length(model_pref) <= 120),
  allowed_tools jsonb NOT NULL DEFAULT '{"web":true,"files":true,"mail":false,"code":false,"spend":false}'::jsonb,
  rules_text text NOT NULL DEFAULT '' CHECK (char_length(rules_text) <= 32000),
  idle_sleep_seconds integer NOT NULL DEFAULT 900 CHECK (idle_sleep_seconds BETWEEN 60 AND 86400),
  daily_credit_cap integer NOT NULL DEFAULT 200 CHECK (daily_credit_cap BETWEEN 1 AND 100000),
  soul_fingerprint text,
  soul_signed_at timestamptz,
  last_wake_at timestamptz,
  last_heartbeat_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS anima_triggers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anima_id uuid NOT NULL REFERENCES anima_instances(id) ON DELETE CASCADE,
  kind text NOT NULL
    CHECK (kind IN ('cron', 'heartbeat', 'channel_message', 'mention', 'task_event', 'webhook')),
  label text NOT NULL DEFAULT '' CHECK (char_length(label) <= 200),
  rrule text,
  cron_expr text,
  interval_minutes integer CHECK (interval_minutes IS NULL OR interval_minutes BETWEEN 1 AND 43200),
  timezone text NOT NULL DEFAULT 'UTC' CHECK (char_length(timezone) <= 100),
  prompt_template text NOT NULL DEFAULT '' CHECK (char_length(prompt_template) <= 16000),
  event_filter jsonb NOT NULL DEFAULT '{}'::jsonb,
  misfire_policy text NOT NULL DEFAULT 'coalesce'
    CHECK (misfire_policy IN ('coalesce', 'skip', 'catch_up')),
  overlap_policy text NOT NULL DEFAULT 'skip'
    CHECK (overlap_policy IN ('skip', 'queue_one', 'allow')),
  enabled boolean NOT NULL DEFAULT true,
  next_run_at timestamptz,
  last_run_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS anima_wake_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anima_id uuid NOT NULL REFERENCES anima_instances(id) ON DELETE CASCADE,
  trigger_id uuid REFERENCES anima_triggers(id) ON DELETE SET NULL,
  dedupe_key text,
  source_kind text NOT NULL DEFAULT 'manual' CHECK (char_length(source_kind) <= 60),
  prompt text NOT NULL CHECK (char_length(prompt) BETWEEN 1 AND 32000),
  payload_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  state text NOT NULL DEFAULT 'queued'
    CHECK (state IN ('queued', 'waking', 'running', 'completed', 'failed', 'refused', 'merged')),
  lease_owner text,
  lease_until timestamptz,
  admission_id text,
  run_ref text,
  result_summary text,
  error_message text,
  credits_used numeric(12,4) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  ended_at timestamptz
);

CREATE TABLE IF NOT EXISTS anima_channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anima_id uuid NOT NULL REFERENCES anima_instances(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('comms', 'telegram', 'webhook')),
  label text NOT NULL DEFAULT '' CHECK (char_length(label) <= 200),
  external_chat_id text,
  bot_mode text NOT NULL DEFAULT 'dm' CHECK (char_length(bot_mode) <= 60),
  config_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS anima_soul_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anima_id uuid NOT NULL REFERENCES anima_instances(id) ON DELETE CASCADE,
  entry_kind text NOT NULL CHECK (entry_kind IN ('memory', 'skill')),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 300),
  body text NOT NULL DEFAULT '' CHECK (char_length(body) <= 32000),
  tags jsonb NOT NULL DEFAULT '[]'::jsonb,
  state text NOT NULL DEFAULT 'kept' CHECK (state IN ('new', 'kept', 'discarded')),
  pinned boolean NOT NULL DEFAULT false,
  enabled boolean NOT NULL DEFAULT true,
  source_run_id uuid REFERENCES anima_wake_queue(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS anima_swarms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_id uuid REFERENCES workspaces(id) ON DELETE SET NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  mode text NOT NULL DEFAULT 'handoff' CHECK (mode IN ('handoff', 'broadcast', 'orchestrate')),
  member_anima_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  instructions text NOT NULL DEFAULT '' CHECK (char_length(instructions) <= 16000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS anima_instances_owner_idx
  ON anima_instances (owner_user_id, state, created_at DESC);
CREATE INDEX IF NOT EXISTS anima_instances_workspace_idx
  ON anima_instances (workspace_id) WHERE workspace_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS anima_triggers_anima_idx
  ON anima_triggers (anima_id, created_at DESC);
CREATE INDEX IF NOT EXISTS anima_triggers_due_idx
  ON anima_triggers (next_run_at) WHERE enabled = true AND next_run_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS anima_wake_queue_anima_idx
  ON anima_wake_queue (anima_id, created_at DESC);
CREATE INDEX IF NOT EXISTS anima_wake_queue_active_idx
  ON anima_wake_queue (state, created_at) WHERE state IN ('queued', 'waking', 'running');
CREATE UNIQUE INDEX IF NOT EXISTS anima_wake_queue_dedupe_uidx
  ON anima_wake_queue (anima_id, dedupe_key) WHERE dedupe_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS anima_channels_anima_idx
  ON anima_channels (anima_id, kind);
CREATE INDEX IF NOT EXISTS anima_soul_entries_anima_idx
  ON anima_soul_entries (anima_id, entry_kind, state, pinned DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS anima_swarms_owner_idx
  ON anima_swarms (owner_user_id, created_at DESC);

-- DOWN
DROP TABLE IF EXISTS anima_swarms;
DROP TABLE IF EXISTS anima_soul_entries;
DROP TABLE IF EXISTS anima_channels;
DROP TABLE IF EXISTS anima_wake_queue;
DROP TABLE IF EXISTS anima_triggers;
DROP TABLE IF EXISTS anima_instances;
