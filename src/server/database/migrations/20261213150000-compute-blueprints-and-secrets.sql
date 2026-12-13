-- XENO Compute Layer 2: Encrypted Workspace Secrets, Environment Blueprints,
-- Reusable AWS Snapshot AMIs, and Account-Level Git Author Identity.
-- Spec: xeno-compute/docs/specs/blueprints-and-snapshots.md

-- 1. Workspace Secrets (AES-256-GCM at rest via secretBox v1.<iv>.<tag>.<ct>; DB refuses plaintext).
CREATE TABLE IF NOT EXISTS compute_workspace_secrets (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id       uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name               text NOT NULL CHECK (name ~ '^[A-Z_][A-Z0-9_]{0,63}$'),
  encrypted_value    text NOT NULL CHECK (encrypted_value LIKE 'v1.%'),
  description        text CHECK (description IS NULL OR char_length(description) <= 240),
  created_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, name)
);

CREATE INDEX IF NOT EXISTS idx_compute_workspace_secrets_ws
  ON compute_workspace_secrets (workspace_id, name);

-- 2. Environment Blueprints (declarative YAML + extracted metadata & knowledge docs).
CREATE TABLE IF NOT EXISTS compute_blueprints (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id       uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name               text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  slug               text NOT NULL CHECK (slug ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
  yaml               text NOT NULL CHECK (char_length(yaml) BETWEEN 1 AND 262144),
  os                 text NOT NULL DEFAULT 'windows' CHECK (os IN ('windows', 'linux')),
  size               text NOT NULL DEFAULT 'gpu-l4',
  min_free_gib       integer NOT NULL DEFAULT 50 CHECK (min_free_gib >= 1 AND min_free_gib <= 2000),
  knowledge_json     jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(knowledge_json) = 'array'),
  latest_snapshot_id text,
  latest_ami_id      text,
  created_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_compute_blueprints_ws
  ON compute_blueprints (workspace_id, updated_at DESC);

-- 3. Snapshot Builds (reusable AWS AMI captures built from Blueprints; never stores secret values).
CREATE TABLE IF NOT EXISTS compute_snapshots (
  snapshot_id         text PRIMARY KEY CHECK (snapshot_id ~ '^snp_[0-9a-f]{32}$'),
  blueprint_id        uuid REFERENCES compute_blueprints(id) ON DELETE SET NULL,
  workspace_id        uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  blueprint_name      text,
  blueprint_slug      text,
  os                  text CHECK (os IS NULL OR os IN ('windows', 'linux')),
  size                text,
  state               text NOT NULL DEFAULT 'building' CHECK (state IN ('building', 'ready', 'failed', 'cancelled')),
  stage               text NOT NULL DEFAULT 'launching',
  ami_id              text,
  ami_name            text,
  manifest_json       jsonb,
  error               text,
  secret_keys         text[] NOT NULL DEFAULT '{}',
  estimated_build_usd numeric(10, 4),
  created_by_user_id  uuid REFERENCES users(id) ON DELETE SET NULL,
  started_at          timestamptz NOT NULL DEFAULT now(),
  finished_at         timestamptz,
  updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_compute_snapshots_ws
  ON compute_snapshots (workspace_id, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_compute_snapshots_bp
  ON compute_snapshots (blueprint_id, started_at DESC)
  WHERE blueprint_id IS NOT NULL;

-- 4. Track which Snapshot & Blueprint launched each Cloud machine.
ALTER TABLE compute_machines
  ADD COLUMN IF NOT EXISTS snapshot_id  text,
  ADD COLUMN IF NOT EXISTS blueprint_id uuid REFERENCES compute_blueprints(id) ON DELETE SET NULL;

-- 5. Optional account-level Git author overrides (defaults to users.display_name + users.email).
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS git_author_name  text CHECK (git_author_name IS NULL OR char_length(git_author_name) <= 120),
  ADD COLUMN IF NOT EXISTS git_author_email text CHECK (git_author_email IS NULL OR char_length(git_author_email) <= 160);
