-- Multi-tenant cloud control planes & durable workers for:
--   1. XENO Clip   (clip.xenosystem.ai,   /api/clip/studio/*)
--   2. XENO Cinema (cinema.xenosystem.ai, /api/cinema/*)
--
-- Strictly additive & idempotent. All binary media lives in private Cloudflare R2
-- (`clip/<userId>/...` and `cinema/<userId>/...`) via artifactStorage; Postgres
-- holds only indexed metadata, plans, jobs, and audit logs.

-- ============================================================================
-- 1. XENO CLIP
-- ============================================================================

CREATE TABLE IF NOT EXISTS clip_media_objects (
  id              text PRIMARY KEY,
  owner_user_id   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id      text NULL,
  clip_id         text NULL,
  kind            text NOT NULL CHECK (kind IN (
                    'source', 'render', 'poster', 'filmstrip',
                    'transcript', 'signals', 'captions', 'json'
                  )),
  filename        text NOT NULL,
  mime_type       text NOT NULL,
  storage_key     text NOT NULL UNIQUE,
  byte_size       bigint NOT NULL DEFAULT 0 CHECK (byte_size >= 0),
  sha256          text NOT NULL,
  duration_sec    numeric(10, 3) NULL,
  width           integer NULL,
  height          integer NULL,
  meta_json       jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_clip_media_owner_project
  ON clip_media_objects (owner_user_id, project_id, created_at DESC);

CREATE TABLE IF NOT EXISTS clip_projects (
  id                    text PRIMARY KEY,
  owner_user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name                  text NOT NULL,
  source_url            text NULL,
  source_media_id       text NULL REFERENCES clip_media_objects(id) ON DELETE SET NULL,
  source_sha256         text NULL,
  source_width          integer NOT NULL DEFAULT 1920,
  source_height         integer NOT NULL DEFAULT 1080,
  source_fps            numeric(8, 3) NOT NULL DEFAULT 30,
  source_duration_secs  numeric(10, 3) NOT NULL DEFAULT 0,
  source_audio_lufs     numeric(6, 2) NOT NULL DEFAULT -16.0,
  mode                  text NOT NULL DEFAULT 'montage' CHECK (mode IN ('single', 'montage')),
  default_preset        text NOT NULL DEFAULT 'kinetic-pro',
  source_prompt         text NULL,
  source_topics_json    jsonb NOT NULL DEFAULT '[]'::jsonb,
  status                text NOT NULL DEFAULT 'analyzing' CHECK (status IN ('analyzing', 'ready', 'rendering', 'failed')),
  signals_media_id      text NULL REFERENCES clip_media_objects(id) ON DELETE SET NULL,
  transcript_media_id   text NULL REFERENCES clip_media_objects(id) ON DELETE SET NULL,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_clip_projects_owner
  ON clip_projects (owner_user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS clip_items (
  id                    text PRIMARY KEY,
  project_id            text NOT NULL REFERENCES clip_projects(id) ON DELETE CASCADE,
  owner_user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sort_order            integer NOT NULL DEFAULT 0,
  title                 text NOT NULL,
  description           text NOT NULL DEFAULT '',
  hashtags_json         jsonb NOT NULL DEFAULT '[]'::jsonb,
  status                text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'rendered', 'rejected')),
  starred               boolean NOT NULL DEFAULT false,
  duration_secs         numeric(10, 3) NOT NULL DEFAULT 30,
  source_start_sec      numeric(10, 3) NOT NULL DEFAULT 0,
  source_end_sec        numeric(10, 3) NOT NULL DEFAULT 30,
  aspect                text NOT NULL DEFAULT '9:16',
  layout                text NOT NULL DEFAULT 'dynamic-crop',
  reframe_mode          text NOT NULL DEFAULT 'track',
  reframe_speed         text NOT NULL DEFAULT 'default',
  viral_json            jsonb NOT NULL DEFAULT '{}'::jsonb,
  captions_json         jsonb NOT NULL DEFAULT '{}'::jsonb,
  polish_json           jsonb NOT NULL DEFAULT '{}'::jsonb,
  hook_json             jsonb NOT NULL DEFAULT '{}'::jsonb,
  outro_json            jsonb NOT NULL DEFAULT '{}'::jsonb,
  brand_json            jsonb NOT NULL DEFAULT '{}'::jsonb,
  words_json            jsonb NOT NULL DEFAULT '[]'::jsonb,
  beats_json            jsonb NOT NULL DEFAULT '[]'::jsonb,
  broll_json            jsonb NOT NULL DEFAULT '[]'::jsonb,
  keyframes_json        jsonb NOT NULL DEFAULT '[]'::jsonb,
  waveform_json         jsonb NOT NULL DEFAULT '[]'::jsonb,
  filmstrip_ids_json    jsonb NOT NULL DEFAULT '[]'::jsonb,
  rendered_media_id     text NULL REFERENCES clip_media_objects(id) ON DELETE SET NULL,
  measured_lufs         numeric(6, 2) NULL,
  measured_true_peak    numeric(6, 2) NULL,
  rendered_bytes        bigint NULL,
  rendered_sha256       text NULL,
  rendered_at           timestamptz NULL,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_clip_items_project
  ON clip_items (project_id, sort_order ASC, created_at ASC);

CREATE TABLE IF NOT EXISTS clip_renders (
  id                    text PRIMARY KEY,
  project_id            text NOT NULL REFERENCES clip_projects(id) ON DELETE CASCADE,
  clip_id               text NOT NULL REFERENCES clip_items(id) ON DELETE CASCADE,
  owner_user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_name          text NOT NULL,
  clip_title            text NOT NULL,
  preset                text NOT NULL DEFAULT 'kinetic-pro',
  status                text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'encoding', 'measuring', 'completed', 'failed')),
  progress_pct          integer NOT NULL DEFAULT 0,
  stage                 text NOT NULL DEFAULT 'Queued for native xeno-edit render',
  wall_secs             numeric(10, 2) NULL,
  output_size_mb        numeric(10, 2) NULL,
  output_media_id       text NULL REFERENCES clip_media_objects(id) ON DELETE SET NULL,
  measured_lufs         numeric(6, 2) NULL,
  measured_true_peak    numeric(6, 2) NULL,
  fingerprint           text NULL,
  error                 text NULL,
  started_at            timestamptz NOT NULL DEFAULT now(),
  finished_at           timestamptz NULL,
  created_at            timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_clip_renders_owner
  ON clip_renders (owner_user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS clip_jobs (
  id                    text PRIMARY KEY,
  owner_user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id            text NULL REFERENCES clip_projects(id) ON DELETE CASCADE,
  clip_id               text NULL REFERENCES clip_items(id) ON DELETE CASCADE,
  render_id             text NULL REFERENCES clip_renders(id) ON DELETE SET NULL,
  kind                  text NOT NULL CHECK (kind IN ('ingest', 'render')),
  state                 text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued', 'running', 'completed', 'failed', 'canceled')),
  stage                 text NOT NULL DEFAULT 'Queued',
  progress_pct          integer NOT NULL DEFAULT 0,
  payload_json          jsonb NOT NULL DEFAULT '{}'::jsonb,
  logs_json             jsonb NOT NULL DEFAULT '[]'::jsonb,
  result_json           jsonb NULL,
  error                 text NULL,
  credit_hold_id        text NULL,
  estimated_credits     numeric(12, 4) NOT NULL DEFAULT 0,
  settled_credits       numeric(12, 4) NULL,
  worker_id             text NULL,
  lease_expires_at      timestamptz NULL,
  attempts              integer NOT NULL DEFAULT 0,
  max_attempts          integer NOT NULL DEFAULT 2,
  next_attempt_at       timestamptz NOT NULL DEFAULT now(),
  created_at            timestamptz NOT NULL DEFAULT now(),
  started_at            timestamptz NULL,
  finished_at           timestamptz NULL,
  updated_at            timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_clip_jobs_poll
  ON clip_jobs (state, next_attempt_at ASC, created_at ASC)
  WHERE state IN ('queued', 'running');

CREATE INDEX IF NOT EXISTS idx_clip_jobs_owner
  ON clip_jobs (owner_user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS clip_templates (
  id                    text PRIMARY KEY,
  owner_user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name                  text NOT NULL,
  description           text NOT NULL DEFAULT '',
  is_default            boolean NOT NULL DEFAULT false,
  config_json           jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at            timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_clip_templates_owner
  ON clip_templates (owner_user_id, updated_at DESC);

-- ============================================================================
-- 2. XENO CINEMA
-- ============================================================================

CREATE TABLE IF NOT EXISTS cinema_films (
  id                    text PRIMARY KEY,
  owner_user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slug                  text NOT NULL,
  title                 text NOT NULL,
  premise               text NOT NULL,
  genre                 text NOT NULL DEFAULT 'drama',
  format                text NOT NULL DEFAULT 'short' CHECK (format IN ('scene', 'short', 'feature', 'episode')),
  target_minutes        numeric(6, 2) NOT NULL DEFAULT 3,
  budget_cap_credits    numeric(12, 4) NOT NULL DEFAULT 50,
  gate_defaults         text NOT NULL DEFAULT 'recommended' CHECK (gate_defaults IN ('recommended', 'all_person')),
  status_json           jsonb NOT NULL DEFAULT '{}'::jsonb,
  checkpoint_json       jsonb NOT NULL DEFAULT '{"completed":[],"current":null,"failed":[],"last_update":null}'::jsonb,
  settings_json         jsonb NOT NULL DEFAULT '{}'::jsonb,
  waiting_gate          text NULL,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_user_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_cinema_films_owner
  ON cinema_films (owner_user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS cinema_media_objects (
  id                    text PRIMARY KEY,
  film_id               text NOT NULL REFERENCES cinema_films(id) ON DELETE CASCADE,
  owner_user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  dept                  text NOT NULL DEFAULT '00',
  kind                  text NOT NULL CHECK (kind IN ('image', 'video', 'audio', 'json', 'markdown', 'srt', 'export')),
  filename              text NOT NULL,
  mime_type             text NOT NULL,
  storage_key           text NOT NULL UNIQUE,
  byte_size             bigint NOT NULL DEFAULT 0 CHECK (byte_size >= 0),
  sha256                text NOT NULL,
  duration_sec          numeric(10, 3) NULL,
  width                 integer NULL,
  height                integer NULL,
  meta_json             jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at            timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cinema_media_film
  ON cinema_media_objects (film_id, dept, created_at ASC);

CREATE TABLE IF NOT EXISTS cinema_gates (
  id                    text PRIMARY KEY,
  film_id               text NOT NULL REFERENCES cinema_films(id) ON DELETE CASCADE,
  owner_user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  gate_id               text NOT NULL CHECK (gate_id IN ('G1','G2','G3','G4','LOCK','G5','G6','G7','PUB')),
  dept                  text NOT NULL,
  name                  text NOT NULL,
  mode                  text NOT NULL CHECK (mode IN ('auto', 'person')),
  fixed                 boolean NOT NULL DEFAULT false,
  state                 text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued', 'running', 'wait', 'passed', 'failed')),
  result_text           text NULL,
  score                 numeric(6, 2) NULL,
  checks_json           jsonb NOT NULL DEFAULT '[]'::jsonb,
  decided_by            text NULL,
  decided_at            timestamptz NULL,
  note                  text NULL,
  route_to              text NULL,
  updated_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE (film_id, gate_id)
);

CREATE INDEX IF NOT EXISTS idx_cinema_gates_film
  ON cinema_gates (film_id);

CREATE TABLE IF NOT EXISTS cinema_runs (
  id                    text PRIMARY KEY,
  film_id               text NOT NULL REFERENCES cinema_films(id) ON DELETE CASCADE,
  owner_user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode                  text NOT NULL DEFAULT 'resume' CHECK (mode IN ('resume', 'only', 'start_from')),
  target_dept           text NULL,
  force_board           boolean NOT NULL DEFAULT false,
  state                 text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued', 'running', 'stopped', 'finished', 'paused_at_gate', 'failed')),
  current_dept          text NULL,
  cli_preview           text NOT NULL DEFAULT '',
  logs_json             jsonb NOT NULL DEFAULT '[]'::jsonb,
  error                 text NULL,
  worker_id             text NULL,
  lease_expires_at      timestamptz NULL,
  credit_hold_id        text NULL,
  started_at            timestamptz NULL,
  ended_at              timestamptz NULL,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cinema_runs_poll
  ON cinema_runs (state, created_at ASC)
  WHERE state IN ('queued', 'running');

CREATE INDEX IF NOT EXISTS idx_cinema_runs_film
  ON cinema_runs (film_id, created_at DESC);

CREATE TABLE IF NOT EXISTS cinema_entities (
  id                    text PRIMARY KEY,
  film_id               text NOT NULL REFERENCES cinema_films(id) ON DELETE CASCADE,
  owner_user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entity_id             text NOT NULL,
  name                  text NOT NULL,
  kind                  text NOT NULL DEFAULT 'character',
  description           text NOT NULL DEFAULT '',
  ref_media_id          text NULL REFERENCES cinema_media_objects(id) ON DELETE SET NULL,
  variants_json         jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE (film_id, entity_id)
);

CREATE TABLE IF NOT EXISTS cinema_shots (
  id                    text PRIMARY KEY,
  film_id               text NOT NULL REFERENCES cinema_films(id) ON DELETE CASCADE,
  owner_user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  shot_id               text NOT NULL,
  scene_num             integer NOT NULL DEFAULT 1,
  sort_order            integer NOT NULL DEFAULT 0,
  size                  text NOT NULL DEFAULT 'MEDIUM',
  angle                 text NOT NULL DEFAULT 'EYE LEVEL',
  movement              text NOT NULL DEFAULT 'STATIC',
  lens                  text NOT NULL DEFAULT '35mm',
  duration_s            numeric(6, 2) NOT NULL DEFAULT 5.0,
  trim_frames           integer NOT NULL DEFAULT 0,
  characters_json       jsonb NOT NULL DEFAULT '[]'::jsonb,
  prompt_text           text NOT NULL DEFAULT '',
  prompt_override       text NULL,
  frame_media_id        text NULL REFERENCES cinema_media_objects(id) ON DELETE SET NULL,
  video_media_id        text NULL REFERENCES cinema_media_objects(id) ON DELETE SET NULL,
  qc_state              text NOT NULL DEFAULT 'queued' CHECK (qc_state IN ('queued', 'rendering', 'pass', 'retry_1', 'retry_2', 'flagged', 'approved')),
  qc_note               text NULL,
  identity_json         jsonb NOT NULL DEFAULT '[]'::jsonb,
  takes_json            jsonb NOT NULL DEFAULT '[]'::jsonb,
  selected_take         integer NULL,
  continuity_json       jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE (film_id, shot_id)
);

CREATE INDEX IF NOT EXISTS idx_cinema_shots_film
  ON cinema_shots (film_id, sort_order ASC);

CREATE TABLE IF NOT EXISTS cinema_files (
  id                    text PRIMARY KEY,
  film_id               text NOT NULL REFERENCES cinema_films(id) ON DELETE CASCADE,
  owner_user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  path                  text NOT NULL,
  kind                  text NOT NULL DEFAULT 'json',
  dept                  text NOT NULL DEFAULT '01_development',
  written_by            text NOT NULL DEFAULT 'pipeline',
  media_id              text NULL REFERENCES cinema_media_objects(id) ON DELETE SET NULL,
  inline_text           text NULL,
  byte_size             bigint NOT NULL DEFAULT 0,
  updated_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE (film_id, path)
);

CREATE INDEX IF NOT EXISTS idx_cinema_files_film
  ON cinema_files (film_id, path ASC);

CREATE TABLE IF NOT EXISTS cinema_spend_events (
  id                    bigserial PRIMARY KEY,
  film_id               text NOT NULL REFERENCES cinema_films(id) ON DELETE CASCADE,
  owner_user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  dept                  text NOT NULL,
  kind                  text NOT NULL,
  model                 text NOT NULL,
  credits               numeric(12, 4) NOT NULL DEFAULT 0,
  duration_s            numeric(10, 3) NULL,
  tokens                integer NULL,
  created_at            timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cinema_spend_film
  ON cinema_spend_events (film_id, created_at ASC);

CREATE TABLE IF NOT EXISTS cinema_comments (
  id                    text PRIMARY KEY,
  film_id               text NOT NULL REFERENCES cinema_films(id) ON DELETE CASCADE,
  owner_user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target                text NOT NULL DEFAULT 'film',
  author                text NOT NULL,
  text                  text NOT NULL,
  created_at            timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cinema_comments_film
  ON cinema_comments (film_id, created_at ASC);

CREATE TABLE IF NOT EXISTS cinema_audit_log (
  id                    bigserial PRIMARY KEY,
  film_id               text NOT NULL REFERENCES cinema_films(id) ON DELETE CASCADE,
  owner_user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor                 text NOT NULL,
  action                text NOT NULL,
  target                text NOT NULL,
  note                  text NOT NULL DEFAULT '',
  flagged               boolean NOT NULL DEFAULT false,
  created_at            timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cinema_audit_film
  ON cinema_audit_log (film_id, id DESC);

CREATE TABLE IF NOT EXISTS cinema_events (
  id                    bigserial PRIMARY KEY,
  film_id               text NOT NULL REFERENCES cinema_films(id) ON DELETE CASCADE,
  owner_user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type                  text NOT NULL,
  data_json             jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at            timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cinema_events_film_replay
  ON cinema_events (film_id, id ASC);
