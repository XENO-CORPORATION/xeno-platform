-- XENO Community Bots (MEE6-grade community moderation, leveling, custom commands, webhooks)
-- + Expand Dev > Automate workspace_workflows trigger_event check constraint for community.* events.

CREATE TABLE IF NOT EXISTS community_bots (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id             UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  division_id              UUID NULL,
  name                     TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  platform                 TEXT NOT NULL CHECK (platform IN ('discord', 'telegram', 'slack', 'xeno_comms')),
  external_server_id       TEXT NULL,
  external_server_name     TEXT NOT NULL DEFAULT '',
  command_prefix           TEXT NOT NULL DEFAULT '!' CHECK (char_length(command_prefix) BETWEEN 1 AND 4),
  status                   TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused', 'error')),
  bot_token_encrypted      TEXT NULL,
  bot_token_last4          TEXT NULL,
  public_key               TEXT NULL,
  signing_secret_encrypted TEXT NULL,
  webhook_secret_encrypted TEXT NULL,
  welcome_config           JSONB NOT NULL DEFAULT '{"enabled":true,"channelName":"welcome","message":"Welcome to {server}, {user}! Check the rules and say hi.","goodbyeEnabled":false,"goodbyeMessage":"{user} left {server}.","autoRole":""}'::jsonb,
  leveling_config          JSONB NOT NULL DEFAULT '{"enabled":true,"xpMin":15,"xpMax":25,"cooldownSec":60,"announceLevelUp":true,"levelUpMessage":"{user} reached Level {level}!","roleRewards":[]}'::jsonb,
  ai_config                JSONB NOT NULL DEFAULT '{"enabled":false,"corpusProjectId":null,"animaId":null,"systemTone":"Helpful, concise community moderator grounded in workspace knowledge."}'::jsonb,
  created_by               UUID NULL REFERENCES users(id) ON DELETE SET NULL,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_community_bots_workspace
  ON community_bots (workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS community_bot_rules (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bot_id          UUID NOT NULL REFERENCES community_bots(id) ON DELETE CASCADE,
  name            TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  rule_type       TEXT NOT NULL CHECK (rule_type IN ('bad_words', 'invite_filter', 'link_filter', 'caps_flood', 'mention_spam', 'anti_spam')),
  enabled         BOOLEAN NOT NULL DEFAULT TRUE,
  config          JSONB NOT NULL DEFAULT '{}'::jsonb,
  action          TEXT NOT NULL DEFAULT 'warn' CHECK (action IN ('warn', 'delete', 'mute', 'kick', 'ban')),
  warn_threshold  INTEGER NOT NULL DEFAULT 3 CHECK (warn_threshold BETWEEN 1 AND 50),
  escalate_action TEXT NOT NULL DEFAULT 'mute' CHECK (escalate_action IN ('none', 'mute', 'kick', 'ban')),
  priority        INTEGER NOT NULL DEFAULT 100,
  hits_count      INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_community_bot_rules_bot
  ON community_bot_rules (bot_id, priority ASC, created_at ASC);

CREATE TABLE IF NOT EXISTS community_bot_commands (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bot_id            UUID NOT NULL REFERENCES community_bots(id) ON DELETE CASCADE,
  trigger           TEXT NOT NULL CHECK (char_length(trigger) BETWEEN 1 AND 64),
  description       TEXT NOT NULL DEFAULT '',
  response_type     TEXT NOT NULL DEFAULT 'text' CHECK (response_type IN ('text', 'embed', 'ai_corpus', 'workflow', 'ticket')),
  response_template TEXT NOT NULL DEFAULT '',
  cooldown_sec      INTEGER NOT NULL DEFAULT 5 CHECK (cooldown_sec BETWEEN 0 AND 86400),
  allowed_roles     JSONB NOT NULL DEFAULT '[]'::jsonb,
  enabled           BOOLEAN NOT NULL DEFAULT TRUE,
  uses_count        INTEGER NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (bot_id, trigger)
);

CREATE INDEX IF NOT EXISTS idx_community_bot_commands_bot
  ON community_bot_commands (bot_id, trigger ASC);

CREATE TABLE IF NOT EXISTS community_bot_members (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bot_id           UUID NOT NULL REFERENCES community_bots(id) ON DELETE CASCADE,
  external_user_id TEXT NOT NULL,
  handle           TEXT NOT NULL,
  display_name     TEXT NOT NULL DEFAULT '',
  xp               INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0),
  level            INTEGER NOT NULL DEFAULT 0 CHECK (level >= 0),
  messages_count   INTEGER NOT NULL DEFAULT 0 CHECK (messages_count >= 0),
  warnings_count   INTEGER NOT NULL DEFAULT 0 CHECK (warnings_count >= 0),
  muted_until      TIMESTAMPTZ NULL,
  banned           BOOLEAN NOT NULL DEFAULT FALSE,
  last_xp_at       TIMESTAMPTZ NULL,
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (bot_id, external_user_id)
);

CREATE INDEX IF NOT EXISTS idx_community_bot_members_leaderboard
  ON community_bot_members (bot_id, xp DESC, messages_count DESC);

CREATE TABLE IF NOT EXISTS community_bot_events (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bot_id           UUID NOT NULL REFERENCES community_bots(id) ON DELETE CASCADE,
  event_type       TEXT NOT NULL CHECK (event_type IN ('member_joined', 'member_left', 'mod_action', 'level_up', 'command_invoked', 'ticket_created', 'webhook_received', 'simulation')),
  external_user_id TEXT NULL,
  handle           TEXT NULL,
  channel_id       TEXT NULL,
  summary          TEXT NOT NULL,
  payload          JSONB NOT NULL DEFAULT '{}'::jsonb,
  action_taken     TEXT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_community_bot_events_bot
  ON community_bot_events (bot_id, created_at DESC);

-- Expand Dev > Automate workspace_workflows trigger_event check constraint for Community Bot events
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'workspace_workflows') THEN
    ALTER TABLE workspace_workflows
      DROP CONSTRAINT IF EXISTS workspace_workflows_trigger_event_check;

    ALTER TABLE workspace_workflows
      ADD CONSTRAINT workspace_workflows_trigger_event_check
      CHECK (trigger_event = ANY (ARRAY[
        'task.created'::text,
        'task.status_changed'::text,
        'handoff.offered'::text,
        'handoff.accepted'::text,
        'canvas.exported'::text,
        'anima.wake.completed'::text,
        'community.member_joined'::text,
        'community.mod_action'::text,
        'community.level_up'::text,
        'community.command_invoked'::text,
        'support.ticket_created'::text,
        'form.response_submitted'::text,
        'schedule'::text,
        'webhook'::text
      ]));
  END IF;
END $$;
