-- UP
-- XENO Anima v3 ("One Agent to Rule Them All"):
--   1. Multi-engine execution routing: auto | personal_acp | cloud_agent | xeno_api
--   2. Division binding, 37-category XENOsystem MCP allowlist, and proactive executive brief cadence
--   3. Mechanical human-in-the-loop approval queue (`anima_approvals`) wired into Overview Needs You
--   4. Multi-channel outreach widening: comms, telegram, discord, slack, email, webhook
--   5. Tiered semantic Soul recall (`embedding`, `recall_count`) + Division Collective Skills (`shared_division_id`)
--   6. True sequential handoff & orchestrated swarm state on `anima_wake_queue`

ALTER TABLE anima_instances
  ADD COLUMN IF NOT EXISTS execution_engine text NOT NULL DEFAULT 'auto'
    CHECK (execution_engine IN ('auto', 'personal_acp', 'cloud_agent', 'xeno_api')),
  ADD COLUMN IF NOT EXISTS acp_provider_pref text
    CHECK (acp_provider_pref IS NULL OR char_length(acp_provider_pref) <= 80),
  ADD COLUMN IF NOT EXISTS division_id uuid REFERENCES workforce_divisions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS mcp_categories jsonb NOT NULL
    DEFAULT '["tasks","canvas","docs","storage","inbox","workforce","agents","skills","corpus","research"]'::jsonb,
  ADD COLUMN IF NOT EXISTS proactive_brief_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS proactive_brief_time text DEFAULT '08:30',
  ADD COLUMN IF NOT EXISTS last_brief_summary text,
  ADD COLUMN IF NOT EXISTS last_brief_at timestamptz;

ALTER TABLE anima_channels DROP CONSTRAINT IF EXISTS anima_channels_kind_check;
ALTER TABLE anima_channels ADD CONSTRAINT anima_channels_kind_check
  CHECK (kind IN ('comms', 'telegram', 'discord', 'slack', 'email', 'webhook'));

ALTER TABLE anima_soul_entries
  ADD COLUMN IF NOT EXISTS shared_division_id uuid REFERENCES workforce_divisions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS embedding jsonb,
  ADD COLUMN IF NOT EXISTS recall_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_recalled_at timestamptz;

ALTER TABLE anima_wake_queue DROP CONSTRAINT IF EXISTS anima_wake_queue_state_check;
ALTER TABLE anima_wake_queue ADD CONSTRAINT anima_wake_queue_state_check
  CHECK (state IN ('queued', 'waking', 'running', 'awaiting_approval', 'completed', 'failed', 'refused', 'merged'));

ALTER TABLE anima_wake_queue
  ADD COLUMN IF NOT EXISTS execution_engine_used text,
  ADD COLUMN IF NOT EXISTS swarm_run_id text,
  ADD COLUMN IF NOT EXISTS swarm_stage integer,
  ADD COLUMN IF NOT EXISTS swarm_output jsonb;

CREATE TABLE IF NOT EXISTS anima_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anima_id uuid NOT NULL REFERENCES anima_instances(id) ON DELETE CASCADE,
  wake_id uuid REFERENCES anima_wake_queue(id) ON DELETE SET NULL,
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action_kind text NOT NULL CHECK (char_length(action_kind) BETWEEN 1 AND 80),
  tool_name text NOT NULL DEFAULT '' CHECK (char_length(tool_name) <= 120),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 300),
  detail text NOT NULL DEFAULT '' CHECK (char_length(detail) <= 8000),
  action_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  risk_level text NOT NULL DEFAULT 'medium' CHECK (risk_level IN ('low', 'medium', 'high')),
  state text NOT NULL DEFAULT 'pending'
    CHECK (state IN ('pending', 'approved', 'rejected', 'expired', 'executed')),
  decision_note text,
  decided_at timestamptz,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '24 hours',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS anima_approvals_owner_pending_idx
  ON anima_approvals (owner_user_id, created_at DESC) WHERE state = 'pending';
CREATE INDEX IF NOT EXISTS anima_approvals_anima_idx
  ON anima_approvals (anima_id, created_at DESC);
CREATE INDEX IF NOT EXISTS anima_soul_entries_division_idx
  ON anima_soul_entries (shared_division_id) WHERE shared_division_id IS NOT NULL AND state = 'kept' AND enabled = true;
CREATE INDEX IF NOT EXISTS anima_wake_queue_swarm_idx
  ON anima_wake_queue (swarm_run_id, swarm_stage) WHERE swarm_run_id IS NOT NULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'xeno_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE anima_approvals TO xeno_app;
  END IF;
END $$;

-- DOWN
DROP TABLE IF EXISTS anima_approvals;
DROP INDEX IF EXISTS anima_wake_queue_swarm_idx;
DROP INDEX IF EXISTS anima_soul_entries_division_idx;
ALTER TABLE anima_wake_queue
  DROP COLUMN IF EXISTS swarm_output,
  DROP COLUMN IF EXISTS swarm_stage,
  DROP COLUMN IF EXISTS swarm_run_id,
  DROP COLUMN IF EXISTS execution_engine_used;
ALTER TABLE anima_soul_entries
  DROP COLUMN IF EXISTS last_recalled_at,
  DROP COLUMN IF EXISTS recall_count,
  DROP COLUMN IF EXISTS embedding,
  DROP COLUMN IF EXISTS shared_division_id;
ALTER TABLE anima_instances
  DROP COLUMN IF EXISTS last_brief_at,
  DROP COLUMN IF EXISTS last_brief_summary,
  DROP COLUMN IF EXISTS proactive_brief_time,
  DROP COLUMN IF EXISTS proactive_brief_enabled,
  DROP COLUMN IF EXISTS mcp_categories,
  DROP COLUMN IF EXISTS division_id,
  DROP COLUMN IF EXISTS acp_provider_pref,
  DROP COLUMN IF EXISTS execution_engine;
