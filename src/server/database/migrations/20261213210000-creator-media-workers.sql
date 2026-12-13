-- XENO Creator — Durable Media-Engine Stage Workers, R2 Media Object Index,
-- Human Gate Revision Diffs, Real SSE Progress/Cost Replay, and Publication Media Binding.
--
-- Strict invariants:
--   - Binary media and large JSON artifacts live in Cloudflare R2 (`creator/<ws>/<run>/...`)
--     via `artifactStorage.js` — NEVER stored inline in Postgres TOAST.
--   - Every stage execution is a durable row in `creator_stage_jobs` with lease ownership,
--     explicit cancel/retry/dead-letter states, and idempotent Credit Ledger v2 hold IDs.

CREATE TABLE IF NOT EXISTS creator_stage_jobs (
  id                  text PRIMARY KEY,
  workspace_id        text NOT NULL REFERENCES creator_workspaces(id) ON DELETE CASCADE,
  run_id              text NOT NULL REFERENCES creator_runs(id) ON DELETE CASCADE,
  owner_user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stage_index         integer NOT NULL CHECK (stage_index >= 0),
  stage_code          text NOT NULL,
  stage_kind          text NOT NULL,
  attempt             integer NOT NULL DEFAULT 1 CHECK (attempt >= 1),
  max_attempts        integer NOT NULL DEFAULT 3 CHECK (max_attempts >= 1),
  state               text NOT NULL DEFAULT 'queued'
                        CHECK (state IN ('queued', 'running', 'succeeded', 'failed', 'cancelled', 'dead_letter')),
  lease_owner         text NULL,
  lease_expires_at    timestamptz NULL,
  cancel_requested_at timestamptz NULL,
  progress            numeric(5, 4) NOT NULL DEFAULT 0,
  step_label          text NOT NULL DEFAULT '',
  hold_id             text NULL,
  reserved_micro      bigint NOT NULL DEFAULT 0,
  settled_micro       bigint NOT NULL DEFAULT 0,
  actual_credits      numeric(12, 4) NOT NULL DEFAULT 0,
  provider_job_id     text NULL,
  payload_json        jsonb NOT NULL DEFAULT '{}'::jsonb,
  result_summary_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  error_code          text NULL,
  error_message       text NULL,
  next_attempt_at     timestamptz NOT NULL DEFAULT now(),
  started_at          timestamptz NULL,
  finished_at         timestamptz NULL,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_creator_stage_jobs_poll
  ON creator_stage_jobs (state, next_attempt_at ASC, created_at ASC)
  WHERE state IN ('queued', 'running');

CREATE INDEX IF NOT EXISTS idx_creator_stage_jobs_run
  ON creator_stage_jobs (run_id, stage_index ASC, attempt DESC);

CREATE UNIQUE INDEX IF NOT EXISTS uq_creator_stage_jobs_active
  ON creator_stage_jobs (run_id, stage_index)
  WHERE state IN ('queued', 'running');

CREATE TABLE IF NOT EXISTS creator_media_objects (
  id            text PRIMARY KEY,
  workspace_id  text NOT NULL REFERENCES creator_workspaces(id) ON DELETE CASCADE,
  run_id        text NULL REFERENCES creator_runs(id) ON DELETE CASCADE,
  channel_id    text NULL REFERENCES creator_channels(id) ON DELETE CASCADE,
  stage_code    text NOT NULL DEFAULT '00',
  kind          text NOT NULL CHECK (kind IN (
                  'video', 'audio', 'image', 'thumbnail', 'slide', 'captions',
                  'script', 'brief', 'qa_report', 'export', 'json', 'pdf', 'persona_ref'
                )),
  filename      text NOT NULL,
  mime_type     text NOT NULL,
  storage_key   text NOT NULL UNIQUE,
  byte_size     bigint NOT NULL DEFAULT 0 CHECK (byte_size >= 0),
  sha256        text NOT NULL,
  duration_sec  numeric(10, 3) NULL,
  width         integer NULL,
  height        integer NULL,
  meta_json     jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_creator_media_objects_run
  ON creator_media_objects (workspace_id, run_id, stage_code, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_creator_media_objects_channel
  ON creator_media_objects (workspace_id, channel_id, kind, created_at DESC);

ALTER TABLE creator_runs
  ADD COLUMN IF NOT EXISTS cancel_requested_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS active_stage_job_id text NULL,
  ADD COLUMN IF NOT EXISTS script_version integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS revision_history_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS media_summary_json jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE creator_publications
  ADD COLUMN IF NOT EXISTS media_object_ids_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS external_media_ids_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS next_attempt_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS attempts integer NOT NULL DEFAULT 0;

ALTER TABLE creator_events
  ADD COLUMN IF NOT EXISTS cost_delta numeric(12, 4) NULL,
  ADD COLUMN IF NOT EXISTS artifact_id text NULL,
  ADD COLUMN IF NOT EXISTS progress numeric(5, 4) NULL;

CREATE INDEX IF NOT EXISTS idx_creator_events_ws_replay
  ON creator_events (workspace_id, id ASC);
