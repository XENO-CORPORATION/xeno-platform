-- UP
-- XENO ANIMA v4 ("Agent of Agents — One to Rule Them All")
-- Additive migration adding:
--   1. anima_workstreams (Claude Duet-style focused channels per Mind)
--   2. anima_session_events (append-only event-sourced durable replay journal + IFC taint log)
--   3. anima_memory_blocks (MemGPT bounded Core Working Memory RAM blocks)
--   4. anima_soul_commits (Ed25519/SHA-256 Merkle-DAG Soul checkpoints + <50ms rollback)
--   5. anima_dream_runs (2-phase Sleep-Time Compute Prepare -> Validate -> Publish)
--   6. anima_outbox_operations (Apollo Priority Display P0-P4 + causal delta + idempotent op-ID dedup)
--   7. Additive columns on anima_instances, anima_swarms, anima_wake_queue, anima_soul_entries
--   8. Widening browser_installations_surface_check with 'anima_local' for local xeno-anima desktop/7-app relay

CREATE TABLE IF NOT EXISTS anima_workstreams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anima_id uuid NOT NULL REFERENCES anima_instances(id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9][a-z0-9_-]{0,63}$'),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  kind text NOT NULL DEFAULT 'custom'
    CHECK (kind IN ('general', 'briefings', 'approvals', 'project', 'division', 'custom')),
  project_id uuid,
  division_id uuid REFERENCES workforce_divisions(id) ON DELETE SET NULL,
  last_event_at timestamptz,
  unread_count integer NOT NULL DEFAULT 0 CHECK (unread_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (anima_id, slug)
);

CREATE TABLE IF NOT EXISTS anima_session_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anima_id uuid NOT NULL REFERENCES anima_instances(id) ON DELETE CASCADE,
  workstream_id uuid REFERENCES anima_workstreams(id) ON DELETE SET NULL,
  wake_id uuid REFERENCES anima_wake_queue(id) ON DELETE CASCADE,
  seq bigint NOT NULL CHECK (seq >= 1),
  event_type text NOT NULL CHECK (event_type IN (
    'wake_started', 'user_message', 'llm_request', 'llm_response',
    'tool_call', 'tool_result', 'taint_elevated', 'verifier_decision',
    'approval_paused', 'approval_resolved', 'hand_provisioned', 'hand_released',
    'memory_staged', 'swarm_handoff', 'delivery_queued', 'wake_completed', 'wake_failed'
  )),
  taint_level smallint NOT NULL DEFAULT 0 CHECK (taint_level BETWEEN 0 AND 3),
  operation_id text,
  payload_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  tokens_in integer NOT NULL DEFAULT 0,
  tokens_out integer NOT NULL DEFAULT 0,
  credits_delta numeric(12,6) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS anima_session_events_wake_seq_uidx
  ON anima_session_events (wake_id, seq) WHERE wake_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS anima_session_events_op_uidx
  ON anima_session_events (anima_id, operation_id) WHERE operation_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS anima_session_events_anima_idx
  ON anima_session_events (anima_id, created_at DESC, seq DESC);

CREATE TABLE IF NOT EXISTS anima_memory_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anima_id uuid NOT NULL REFERENCES anima_instances(id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  block_key text NOT NULL CHECK (block_key ~ '^[a-z][a-z0-9_-]{0,47}$'),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  content text NOT NULL DEFAULT '',
  max_chars integer NOT NULL DEFAULT 4000 CHECK (max_chars BETWEEN 256 AND 16000),
  read_only boolean NOT NULL DEFAULT false,
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  updated_by text NOT NULL DEFAULT 'owner' CHECK (updated_by IN ('owner', 'dreamer', 'mind', 'import')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (anima_id, block_key)
);

CREATE TABLE IF NOT EXISTS anima_soul_commits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anima_id uuid NOT NULL REFERENCES anima_instances(id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  soul_version integer NOT NULL CHECK (soul_version >= 1),
  parent_commit_id uuid REFERENCES anima_soul_commits(id) ON DELETE SET NULL,
  merkle_root text NOT NULL CHECK (char_length(merkle_root) BETWEEN 16 AND 128),
  signature_ed25519 text,
  summary text NOT NULL DEFAULT '' CHECK (char_length(summary) <= 500),
  snapshot_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  coverage_until_event_id uuid,
  created_by text NOT NULL DEFAULT 'owner' CHECK (created_by IN ('owner', 'dreamer', 'rollback', 'import')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (anima_id, soul_version)
);

CREATE TABLE IF NOT EXISTS anima_dream_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anima_id uuid NOT NULL REFERENCES anima_instances(id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  state text NOT NULL DEFAULT 'preparing'
    CHECK (state IN ('preparing', 'prepared', 'publishing', 'published', 'failed', 'skipped')),
  from_event_seq bigint NOT NULL DEFAULT 0,
  to_event_seq bigint NOT NULL DEFAULT 0,
  prepared_patch_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  validation_report_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  published_commit_id uuid REFERENCES anima_soul_commits(id) ON DELETE SET NULL,
  model_used text,
  credits_used numeric(12,6) NOT NULL DEFAULT 0,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE TABLE IF NOT EXISTS anima_outbox_operations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anima_id uuid NOT NULL REFERENCES anima_instances(id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workstream_id uuid REFERENCES anima_workstreams(id) ON DELETE SET NULL,
  wake_id uuid REFERENCES anima_wake_queue(id) ON DELETE SET NULL,
  operation_id text NOT NULL CHECK (char_length(operation_id) BETWEEN 8 AND 200),
  priority smallint NOT NULL DEFAULT 2 CHECK (priority BETWEEN 0 AND 4),
  dedupe_topic text,
  channel_id uuid REFERENCES anima_channels(id) ON DELETE SET NULL,
  title text NOT NULL DEFAULT '' CHECK (char_length(title) <= 300),
  body text NOT NULL DEFAULT '' CHECK (char_length(body) <= 16000),
  action_cards_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  state text NOT NULL DEFAULT 'queued'
    CHECK (state IN ('queued', 'shed_to_brief', 'delivered', 'acknowledged', 'failed', 'superseded')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_attempt_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (anima_id, operation_id)
);

ALTER TABLE anima_instances
  ADD COLUMN IF NOT EXISTS soul_version integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS head_commit_id uuid,
  ADD COLUMN IF NOT EXISTS interrupt_budget_per_hour integer NOT NULL DEFAULT 4
    CHECK (interrupt_budget_per_hour BETWEEN 0 AND 30),
  ADD COLUMN IF NOT EXISTS quiet_hours_json jsonb NOT NULL
    DEFAULT '{"enabled":false,"start":"22:00","end":"07:30","allowP0":true}'::jsonb,
  ADD COLUMN IF NOT EXISTS dream_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS dream_model_pref text NOT NULL DEFAULT 'auto_fast',
  ADD COLUMN IF NOT EXISTS model_routing_json jsonb NOT NULL
    DEFAULT '{"fast":"auto_fast","deep":"auto","verifier":"auto_fast"}'::jsonb,
  ADD COLUMN IF NOT EXISTS proactive_research_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS proactive_research_interval_min integer NOT NULL DEFAULT 60
    CHECK (proactive_research_interval_min BETWEEN 15 AND 1440),
  ADD COLUMN IF NOT EXISTS local_bridge_id uuid,
  ADD COLUMN IF NOT EXISTS last_brief_cursor_event_id uuid;

ALTER TABLE anima_swarms
  ADD COLUMN IF NOT EXISTS supervision_strategy text NOT NULL DEFAULT 'rest_for_one'
    CHECK (supervision_strategy IN ('one_for_one', 'rest_for_one', 'one_for_all')),
  ADD COLUMN IF NOT EXISTS max_restarts integer NOT NULL DEFAULT 3
    CHECK (max_restarts BETWEEN 0 AND 10),
  ADD COLUMN IF NOT EXISTS restart_window_sec integer NOT NULL DEFAULT 300
    CHECK (restart_window_sec BETWEEN 30 AND 86400),
  ADD COLUMN IF NOT EXISTS require_independent_acceptance boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS acceptor_anima_id uuid,
  ADD COLUMN IF NOT EXISTS circuit_state text NOT NULL DEFAULT 'closed'
    CHECK (circuit_state IN ('closed', 'open')),
  ADD COLUMN IF NOT EXISTS circuit_opened_at timestamptz;

ALTER TABLE anima_wake_queue
  ADD COLUMN IF NOT EXISTS workstream_id uuid REFERENCES anima_workstreams(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS checkpoint_seq bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS taint_level smallint NOT NULL DEFAULT 0 CHECK (taint_level BETWEEN 0 AND 3),
  ADD COLUMN IF NOT EXISTS read_only_mode boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS orchestrator_plan_id text,
  ADD COLUMN IF NOT EXISTS orchestrator_step_id text;

ALTER TABLE anima_soul_entries
  ADD COLUMN IF NOT EXISTS taint_level smallint NOT NULL DEFAULT 0 CHECK (taint_level BETWEEN 0 AND 3),
  ADD COLUMN IF NOT EXISTS vetting_status text NOT NULL DEFAULT 'passed'
    CHECK (vetting_status IN ('pending', 'passed', 'quarantined', 'rejected')),
  ADD COLUMN IF NOT EXISTS vetting_report_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS source_event_id uuid;

ALTER TABLE browser_installations DROP CONSTRAINT IF EXISTS browser_installations_surface_check;
ALTER TABLE browser_installations ADD CONSTRAINT browser_installations_surface_check
  CHECK (surface IN ('browser', 'corpus', 'remote', 'acp', 'anima_local'));

CREATE INDEX IF NOT EXISTS anima_workstreams_anima_idx
  ON anima_workstreams (anima_id, last_event_at DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS anima_memory_blocks_anima_idx
  ON anima_memory_blocks (anima_id, block_key);
CREATE INDEX IF NOT EXISTS anima_soul_commits_anima_idx
  ON anima_soul_commits (anima_id, soul_version DESC);
CREATE INDEX IF NOT EXISTS anima_dream_runs_anima_idx
  ON anima_dream_runs (anima_id, created_at DESC);
CREATE INDEX IF NOT EXISTS anima_outbox_owner_state_idx
  ON anima_outbox_operations (owner_user_id, state, priority ASC, created_at DESC);
CREATE INDEX IF NOT EXISTS anima_outbox_anima_recent_idx
  ON anima_outbox_operations (anima_id, created_at DESC);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'xeno_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
      anima_workstreams,
      anima_session_events,
      anima_memory_blocks,
      anima_soul_commits,
      anima_dream_runs,
      anima_outbox_operations
    TO xeno_app;
  END IF;
END $$;

-- DOWN
DROP INDEX IF EXISTS anima_outbox_anima_recent_idx;
DROP INDEX IF EXISTS anima_outbox_owner_state_idx;
DROP INDEX IF EXISTS anima_dream_runs_anima_idx;
DROP INDEX IF EXISTS anima_soul_commits_anima_idx;
DROP INDEX IF EXISTS anima_memory_blocks_anima_idx;
DROP INDEX IF EXISTS anima_workstreams_anima_idx;
DELETE FROM browser_installations WHERE surface = 'anima_local';
ALTER TABLE browser_installations DROP CONSTRAINT IF EXISTS browser_installations_surface_check;
ALTER TABLE browser_installations ADD CONSTRAINT browser_installations_surface_check
  CHECK (surface IN ('browser', 'corpus', 'remote', 'acp'));
ALTER TABLE anima_soul_entries
  DROP COLUMN IF EXISTS source_event_id,
  DROP COLUMN IF EXISTS vetting_report_json,
  DROP COLUMN IF EXISTS vetting_status,
  DROP COLUMN IF EXISTS taint_level;
ALTER TABLE anima_wake_queue
  DROP COLUMN IF EXISTS orchestrator_step_id,
  DROP COLUMN IF EXISTS orchestrator_plan_id,
  DROP COLUMN IF EXISTS read_only_mode,
  DROP COLUMN IF EXISTS taint_level,
  DROP COLUMN IF EXISTS checkpoint_seq,
  DROP COLUMN IF EXISTS workstream_id;
ALTER TABLE anima_swarms
  DROP COLUMN IF EXISTS circuit_opened_at,
  DROP COLUMN IF EXISTS circuit_state,
  DROP COLUMN IF EXISTS acceptor_anima_id,
  DROP COLUMN IF EXISTS require_independent_acceptance,
  DROP COLUMN IF EXISTS restart_window_sec,
  DROP COLUMN IF EXISTS max_restarts,
  DROP COLUMN IF EXISTS supervision_strategy;
ALTER TABLE anima_instances
  DROP COLUMN IF EXISTS last_brief_cursor_event_id,
  DROP COLUMN IF EXISTS local_bridge_id,
  DROP COLUMN IF EXISTS proactive_research_interval_min,
  DROP COLUMN IF EXISTS proactive_research_enabled,
  DROP COLUMN IF EXISTS model_routing_json,
  DROP COLUMN IF EXISTS dream_model_pref,
  DROP COLUMN IF EXISTS dream_enabled,
  DROP COLUMN IF EXISTS quiet_hours_json,
  DROP COLUMN IF EXISTS interrupt_budget_per_hour,
  DROP COLUMN IF EXISTS head_commit_id,
  DROP COLUMN IF EXISTS soul_version;
DROP TABLE IF EXISTS anima_outbox_operations;
DROP TABLE IF EXISTS anima_dream_runs;
DROP TABLE IF EXISTS anima_soul_commits;
DROP TABLE IF EXISTS anima_memory_blocks;
DROP TABLE IF EXISTS anima_session_events;
DROP TABLE IF EXISTS anima_workstreams;
