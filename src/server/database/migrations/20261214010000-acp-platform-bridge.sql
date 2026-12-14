-- UP
-- XENO ACP Platform Bridge (XENO ACP PLATFORM BRIDGE - SPEC.md, 2026-12-14).
-- Fourth canonical relay surface (`acp`): lets a person's own local XENO Hub / xeno-acp host connect
-- outbound over DPoP-bound WSS so they can use their own unmodified ACP harnesses (Antigravity,
-- Claude Code, Codex, Gemini CLI, Kimi, OpenCode) across Chat, Agents, Tasks, and Places at 0 credits.
--
-- ADDITIVE ONLY:
--   1. Widens browser_installations.surface CHECK to include 'acp'.
--   2. Adds acp_providers jsonb (keeps `tools` empty so legacy browser resolvers never pick an ACP host).
--   3. Creates durable multi-replica `acp_turns` + `acp_turn_events` tables bound strictly to `user_id`.

ALTER TABLE browser_installations DROP CONSTRAINT IF EXISTS browser_installations_surface_check;
ALTER TABLE browser_installations ADD CONSTRAINT browser_installations_surface_check
  CHECK (surface IN ('browser', 'corpus', 'remote', 'acp'));

ALTER TABLE browser_installations ADD COLUMN IF NOT EXISTS acp_providers jsonb NOT NULL DEFAULT '[]'::jsonb
  CHECK (jsonb_typeof(acp_providers) = 'array');

CREATE TABLE IF NOT EXISTS acp_turns (
  turn_id uuid PRIMARY KEY,
  installation uuid NOT NULL REFERENCES browser_installations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider_id text NOT NULL CHECK (provider_id ~ '^[a-z0-9][a-z0-9._-]{0,63}$'),
  model_id text CHECK (model_id IS NULL OR char_length(model_id) <= 128),
  execution_mode text NOT NULL CHECK (execution_mode IN ('direct_ui', 'subagent_tool')),
  surface text NOT NULL DEFAULT 'chat' CHECK (surface IN ('chat', 'agent_subagent', 'places', 'tasks')),
  conversation_id text,
  prompt text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  state text NOT NULL DEFAULT 'queued'
    CHECK (state IN ('queued', 'sent', 'running', 'waiting_permission', 'done', 'cancelled', 'failed')),
  ok boolean,
  stop_reason text,
  final_text text,
  error_code text,
  error_message text,
  deadline timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS acp_turns_pending
  ON acp_turns (installation, created_at)
  WHERE state IN ('queued', 'sent', 'running', 'waiting_permission');
CREATE INDEX IF NOT EXISTS acp_turns_user_recent
  ON acp_turns (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS acp_turn_events (
  id bigserial PRIMARY KEY,
  turn_id uuid NOT NULL REFERENCES acp_turns(turn_id) ON DELETE CASCADE,
  seq integer NOT NULL CHECK (seq >= 0),
  event_type text NOT NULL CHECK (event_type IN (
    'delta', 'thought', 'tool_call', 'tool_update', 'plan',
    'permission_request', 'permission_resolved', 'usage', 'done', 'error'
  )),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (turn_id, seq)
);

CREATE INDEX IF NOT EXISTS acp_turn_events_turn_seq
  ON acp_turn_events (turn_id, seq);


DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'xeno_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE acp_turns, acp_turn_events TO xeno_app;
    GRANT USAGE, SELECT ON SEQUENCE acp_turn_events_id_seq TO xeno_app;
  END IF;
END $$;

-- DOWN
DROP TABLE IF EXISTS acp_turn_events;
DROP TABLE IF EXISTS acp_turns;
DELETE FROM browser_installations WHERE surface = 'acp';
ALTER TABLE browser_installations DROP COLUMN IF EXISTS acp_providers;
ALTER TABLE browser_installations DROP CONSTRAINT IF EXISTS browser_installations_surface_check;
ALTER TABLE browser_installations ADD CONSTRAINT browser_installations_surface_check
  CHECK (surface IN ('browser', 'corpus', 'remote'));
