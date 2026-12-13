-- XENO Creator — Multi-tenant Cloud Workspace, Channels, Runs, Publications,
-- Topics, Hooks, Comments, Jobs, Activity, Events, and Exports.
-- Strict tenant boundary: every workspace belongs to an owner user (and optionally
-- links to a platform workspace for team ReBAC + XENO Post publishing).

CREATE TABLE IF NOT EXISTS creator_workspaces (
  id                     text PRIMARY KEY,
  owner_user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform_workspace_id  uuid NULL REFERENCES workspaces(id) ON DELETE SET NULL,
  name                   text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  kind                   text NOT NULL DEFAULT 'personal' CHECK (kind IN ('personal', 'company')),
  slug                   text NOT NULL CHECK (char_length(slug) BETWEEN 1 AND 80),
  gate_mode              text NOT NULL DEFAULT 'strict' CHECK (gate_mode IN ('strict', 'publish')),
  daily_cap              numeric(12, 2) NOT NULL DEFAULT 80 CHECK (daily_cap > 0),
  spent_today            numeric(12, 4) NOT NULL DEFAULT 0,
  spent_today_date       date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date,
  spent_month            numeric(12, 4) NOT NULL DEFAULT 0,
  spent_month_key        text NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM'),
  engine_json            jsonb NOT NULL DEFAULT '{}'::jsonb,
  notify_json            jsonb NOT NULL DEFAULT '{}'::jsonb,
  snoozed_json           jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_creator_workspaces_owner
  ON creator_workspaces (owner_user_id, created_at ASC);

CREATE TABLE IF NOT EXISTS creator_channels (
  id                     text PRIMARY KEY,
  workspace_id           text NOT NULL REFERENCES creator_workspaces(id) ON DELETE CASCADE,
  owner_user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name                   text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  slug                   text NOT NULL CHECK (char_length(slug) BETWEEN 1 AND 80),
  niche                  text NOT NULL DEFAULT 'general',
  tagline                text NOT NULL DEFAULT '',
  audience               text NOT NULL DEFAULT 'General audience',
  tone                   text NOT NULL DEFAULT 'Clear, structured, authentic',
  visual_style           text NOT NULL DEFAULT 'Clean editorial frames and diagrams',
  voice                  text NOT NULL DEFAULT 'Studio Narrator (150 WPM)',
  primary_lang           text NOT NULL DEFAULT 'en',
  langs_json             jsonb NOT NULL DEFAULT '["en"]'::jsonb,
  blueprints_json        jsonb NOT NULL DEFAULT '["long-video"]'::jsonb,
  cadence_json           jsonb NOT NULL DEFAULT '[]'::jsonb,
  compliance_json        jsonb NOT NULL DEFAULT '{"banned":[],"sponsorDefault":false,"madeForKids":false}'::jsonb,
  persona_json           jsonb NULL,
  budget_json            jsonb NOT NULL DEFAULT '{"dailyCap":50,"spentToday":0,"monthlyCap":400,"spentMonth":0}'::jsonb,
  budget_day_date        date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date,
  budget_month_key       text NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM'),
  storage_path           text NOT NULL,
  sample                 boolean NOT NULL DEFAULT false,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_creator_channels_ws
  ON creator_channels (workspace_id, created_at ASC);

CREATE TABLE IF NOT EXISTS creator_channel_accounts (
  id                        text PRIMARY KEY,
  channel_id                text NOT NULL REFERENCES creator_channels(id) ON DELETE CASCADE,
  workspace_id              text NOT NULL REFERENCES creator_workspaces(id) ON DELETE CASCADE,
  net                       text NOT NULL,
  lang                      text NOT NULL DEFAULT 'en',
  handle                    text NOT NULL DEFAULT '',
  route                     text NOT NULL DEFAULT 'xeno-post',
  health                    text NOT NULL DEFAULT 'missing' CHECK (health IN ('ok', 'expiring', 'broken', 'missing', 'pending')),
  external_post_channel_id  text NULL,
  checked_at                timestamptz NULL,
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_creator_channel_accounts_ws
  ON creator_channel_accounts (workspace_id, channel_id);

CREATE TABLE IF NOT EXISTS creator_runs (
  id                     text PRIMARY KEY,
  workspace_id           text NOT NULL REFERENCES creator_workspaces(id) ON DELETE CASCADE,
  channel_id             text NOT NULL REFERENCES creator_channels(id) ON DELETE CASCADE,
  blueprint_id           text NOT NULL,
  title                  text NOT NULL,
  topic                  text NOT NULL,
  angle                  text NOT NULL DEFAULT '',
  target_minutes         numeric(6, 2) NOT NULL DEFAULT 0,
  opening                text NOT NULL DEFAULT 'none',
  langs_json             jsonb NOT NULL DEFAULT '["en"]'::jsonb,
  dests_json             jsonb NOT NULL DEFAULT '[]'::jsonb,
  skip_video             boolean NOT NULL DEFAULT false,
  sponsor                boolean NOT NULL DEFAULT false,
  source_run_id          text NULL,
  stages_json            jsonb NOT NULL DEFAULT '[]'::jsonb,
  gates_json             jsonb NOT NULL DEFAULT '{}'::jsonb,
  log_json               jsonb NOT NULL DEFAULT '[]'::jsonb,
  edits_json             jsonb NOT NULL DEFAULT '{}'::jsonb,
  artifacts_json         jsonb NOT NULL DEFAULT '{}'::jsonb,
  pub_ok                 boolean NOT NULL DEFAULT false,
  credits_used           numeric(12, 4) NOT NULL DEFAULT 0,
  storage_uri            text NOT NULL,
  tags_json              jsonb NOT NULL DEFAULT '[]'::jsonb,
  summary                text NOT NULL DEFAULT '',
  error                  text NULL,
  sample                 boolean NOT NULL DEFAULT false,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_creator_runs_ws_created
  ON creator_runs (workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS creator_publications (
  id                     text PRIMARY KEY,
  workspace_id           text NOT NULL REFERENCES creator_workspaces(id) ON DELETE CASCADE,
  channel_id             text NOT NULL REFERENCES creator_channels(id) ON DELETE CASCADE,
  run_id                 text NOT NULL REFERENCES creator_runs(id) ON DELETE CASCADE,
  acct_id                text NOT NULL,
  surf                   text NOT NULL,
  title                  text NOT NULL DEFAULT '',
  caption                text NOT NULL DEFAULT '',
  tags_json              jsonb NOT NULL DEFAULT '[]'::jsonb,
  ai_label               boolean NOT NULL DEFAULT false,
  made_for_kids          boolean NOT NULL DEFAULT false,
  paid                   boolean NOT NULL DEFAULT false,
  republish              boolean NOT NULL DEFAULT false,
  scheduled_for          timestamptz NOT NULL,
  state                  text NOT NULL DEFAULT 'scheduled' CHECK (state IN ('draft', 'scheduled', 'publishing', 'published', 'failed', 'cancelled')),
  external_post_id       text NULL,
  published_url          text NULL,
  published_at           timestamptz NULL,
  error                  text NULL,
  stats_json             jsonb NULL,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_creator_publications_ws
  ON creator_publications (workspace_id, scheduled_for ASC);

CREATE INDEX IF NOT EXISTS idx_creator_publications_due
  ON creator_publications (state, scheduled_for ASC)
  WHERE state = 'scheduled';

CREATE TABLE IF NOT EXISTS creator_ideas (
  id                     text PRIMARY KEY,
  workspace_id           text NOT NULL REFERENCES creator_workspaces(id) ON DELETE CASCADE,
  channel_id             text NOT NULL REFERENCES creator_channels(id) ON DELETE CASCADE,
  title                  text NOT NULL,
  angle                  text NOT NULL DEFAULT '',
  blueprint_id           text NOT NULL,
  status                 text NOT NULL DEFAULT 'backlog' CHECK (status IN ('backlog', 'shortlist', 'in-production', 'archived')),
  demand                 integer NULL,
  freshness              integer NULL,
  fit                    integer NULL,
  source                 text NOT NULL DEFAULT 'you' CHECK (source IN ('you', 'engine-scout', 'series')),
  run_id                 text NULL,
  sample                 boolean NOT NULL DEFAULT false,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_creator_ideas_ws
  ON creator_ideas (workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS creator_hooks (
  id                     text PRIMARY KEY,
  workspace_id           text NOT NULL REFERENCES creator_workspaces(id) ON DELETE CASCADE,
  channel_id             text NOT NULL REFERENCES creator_channels(id) ON DELETE CASCADE,
  text                   text NOT NULL,
  score                  numeric(5, 3) NOT NULL DEFAULT 0.80,
  uses                   integer NOT NULL DEFAULT 0,
  sample                 boolean NOT NULL DEFAULT false,
  created_at             timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_creator_hooks_ws
  ON creator_hooks (workspace_id, score DESC);

CREATE TABLE IF NOT EXISTS creator_comments (
  id                     text PRIMARY KEY,
  workspace_id           text NOT NULL REFERENCES creator_workspaces(id) ON DELETE CASCADE,
  channel_id             text NOT NULL REFERENCES creator_channels(id) ON DELETE CASCADE,
  run_id                 text NOT NULL,
  net                    text NOT NULL,
  author                 text NOT NULL,
  text                   text NOT NULL,
  kind                   text NOT NULL DEFAULT 'question' CHECK (kind IN ('question', 'feedback', 'praise', 'negative')),
  draft                  text NOT NULL DEFAULT '',
  state                  text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'skip-suggested', 'skipped', 'sent')),
  sent_at                timestamptz NULL,
  sample                 boolean NOT NULL DEFAULT false,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_creator_comments_ws
  ON creator_comments (workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS creator_jobs (
  id                     text PRIMARY KEY,
  workspace_id           text NOT NULL REFERENCES creator_workspaces(id) ON DELETE CASCADE,
  action                 text NOT NULL,
  label                  text NOT NULL,
  run_id                 text NULL,
  channel_id             text NULL,
  state                  text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued', 'running', 'done', 'cancelled', 'failed')),
  progress               numeric(5, 4) NOT NULL DEFAULT 0,
  log_json               jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_creator_jobs_ws
  ON creator_jobs (workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS creator_activity (
  id                     text PRIMARY KEY,
  workspace_id           text NOT NULL REFERENCES creator_workspaces(id) ON DELETE CASCADE,
  who                    text NOT NULL CHECK (who IN ('you', 'agent', 'engine')),
  text                   text NOT NULL,
  ref                    text NULL,
  created_at             timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_creator_activity_ws
  ON creator_activity (workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS creator_events (
  id                     bigserial PRIMARY KEY,
  workspace_id           text NOT NULL REFERENCES creator_workspaces(id) ON DELETE CASCADE,
  type                   text NOT NULL,
  run_id                 text NULL,
  stage                  text NULL,
  msg                    text NULL,
  error                  text NULL,
  done                   integer NULL,
  total                  integer NULL,
  created_at             timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_creator_events_ws
  ON creator_events (workspace_id, id DESC);

CREATE TABLE IF NOT EXISTS creator_exports (
  id                     bigserial PRIMARY KEY,
  workspace_id           text NOT NULL REFERENCES creator_workspaces(id) ON DELETE CASCADE,
  run_id                 text NOT NULL REFERENCES creator_runs(id) ON DELETE CASCADE,
  app                    text NOT NULL,
  path                   text NOT NULL,
  created_at             timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_creator_exports_ws
  ON creator_exports (workspace_id, created_at DESC);
