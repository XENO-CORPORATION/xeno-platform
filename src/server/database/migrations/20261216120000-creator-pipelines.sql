-- UP
-- XENO Creator: pipelines that run on the owner's own machine, supervised from Creator.
--
-- A workspace registers a pipeline (its stages, approvals and engines as data). A runner on the owner's machine claims
-- one stage at a time over an outgoing connection, runs it there and reports back.
--
-- Strict invariants:
--   - Separate from creator_runs / creator_stage_jobs: the cloud media worker never reads these tables, so it can never
--     claim a stage, and nothing here holds or debits credits.
--   - Runner keys are stored hashed, belong to one workspace and can be revoked.
--   - At most one active job per run, and a job result is accepted only with the lease given to its claimant.
--   - Additive only: no existing row is changed.

CREATE TABLE IF NOT EXISTS creator_pipelines (
  id               text PRIMARY KEY,
  workspace_id     text NOT NULL REFERENCES creator_workspaces(id) ON DELETE CASCADE,
  channel_id       text NULL REFERENCES creator_channels(id) ON DELETE SET NULL,
  slug             text NOT NULL,
  name             text NOT NULL,
  version          text NOT NULL,
  definition_json  jsonb NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, slug)
);

CREATE TABLE IF NOT EXISTS creator_runners (
  id             text PRIMARY KEY,
  workspace_id   text NOT NULL REFERENCES creator_workspaces(id) ON DELETE CASCADE,
  name           text NOT NULL,
  key_hash       text NOT NULL UNIQUE,
  key_hint       text NOT NULL,
  created_by     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  info_json      jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_seen_at   timestamptz NULL,
  revoked_at     timestamptz NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_creator_runners_ws ON creator_runners (workspace_id, created_at ASC);

CREATE TABLE IF NOT EXISTS creator_pipeline_runs (
  id               text PRIMARY KEY,
  workspace_id     text NOT NULL REFERENCES creator_workspaces(id) ON DELETE CASCADE,
  pipeline_id      text NOT NULL REFERENCES creator_pipelines(id) ON DELETE CASCADE,
  external_key     text NOT NULL,
  title            text NOT NULL,
  topic            text NOT NULL DEFAULT '',
  mode             text NOT NULL DEFAULT 'step' CHECK (mode IN ('auto', 'step')),
  status           text NOT NULL DEFAULT 'ready'
                     CHECK (status IN ('ready', 'queued', 'running', 'stopping', 'paused', 'waiting', 'failed', 'done')),
  options_json     jsonb NOT NULL DEFAULT '{}'::jsonb,
  definition_json  jsonb NOT NULL,
  stages_json      jsonb NOT NULL,
  shots_json       jsonb NOT NULL DEFAULT '[]'::jsonb,
  engine_mix_json  jsonb NULL,
  result_json      jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (pipeline_id, external_key)
);

CREATE INDEX IF NOT EXISTS idx_creator_pipeline_runs_ws ON creator_pipeline_runs (workspace_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS creator_pipeline_jobs (
  id                   text PRIMARY KEY,
  workspace_id         text NOT NULL REFERENCES creator_workspaces(id) ON DELETE CASCADE,
  run_id               text NOT NULL REFERENCES creator_pipeline_runs(id) ON DELETE CASCADE,
  stage_id             text NOT NULL,
  attempt              integer NOT NULL DEFAULT 1 CHECK (attempt >= 1),
  state                text NOT NULL DEFAULT 'queued'
                         CHECK (state IN ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
  runner_id            text NULL REFERENCES creator_runners(id) ON DELETE SET NULL,
  lease_hash           text NULL,
  params_json          jsonb NOT NULL DEFAULT '{}'::jsonb,
  step_label           text NOT NULL DEFAULT '',
  log_json             jsonb NOT NULL DEFAULT '[]'::jsonb,
  note                 text NULL,
  cancel_requested_at  timestamptz NULL,
  heartbeat_at         timestamptz NULL,
  started_at           timestamptz NULL,
  finished_at          timestamptz NULL,
  created_at           timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_creator_pipeline_jobs_active
  ON creator_pipeline_jobs (run_id) WHERE state IN ('queued', 'running');
CREATE INDEX IF NOT EXISTS idx_creator_pipeline_jobs_poll
  ON creator_pipeline_jobs (workspace_id, created_at ASC) WHERE state = 'queued';
CREATE INDEX IF NOT EXISTS idx_creator_pipeline_jobs_run ON creator_pipeline_jobs (run_id, created_at DESC);

-- Who did what on a run: every start, result, approval, send-back, mode change and stop.
CREATE TABLE IF NOT EXISTS creator_pipeline_history (
  id          bigserial PRIMARY KEY,
  run_id      text NOT NULL REFERENCES creator_pipeline_runs(id) ON DELETE CASCADE,
  stage_id    text NULL,
  kind        text NOT NULL,
  actor       text NOT NULL,
  note        text NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_creator_pipeline_history_run ON creator_pipeline_history (run_id, id DESC);

ALTER TABLE creator_media_objects
  ADD COLUMN IF NOT EXISTS pipeline_run_id text NULL REFERENCES creator_pipeline_runs(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_creator_media_objects_pipeline_run
  ON creator_media_objects (pipeline_run_id, sha256) WHERE pipeline_run_id IS NOT NULL;

-- DOWN
DELETE FROM creator_media_objects WHERE pipeline_run_id IS NOT NULL;
ALTER TABLE creator_media_objects DROP COLUMN IF EXISTS pipeline_run_id;
DROP TABLE IF EXISTS creator_pipeline_history;
DROP TABLE IF EXISTS creator_pipeline_jobs;
DROP TABLE IF EXISTS creator_pipeline_runs;
DROP TABLE IF EXISTS creator_runners;
DROP TABLE IF EXISTS creator_pipelines;
