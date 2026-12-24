-- UP
-- BYO Storage & BYO Compute External Providers (XENO OPEN-SOURCE & MONETIZATION CHARTER, 2026-12-24).
-- Enables zero-vendor-lock-in routing per workspace:
--   - Storage: XENO Cloud (default), S3-compatible (AWS S3 / R2 / MinIO / B2), Google Drive, OneDrive, WebDAV, GitHub Repo
--   - Compute: XENO Compute (default all-in-one: Cloud Machines, Spot GPUs, Snapshots & XENO API),
--              Local PC Node (Anima Local PC Hand), Custom XENO Compute Backend, RunPod, Modal, Hetzner Cloud, AWS EC2, SSH Host.
--
-- Security invariants:
--   1. `secret_encrypted` is AES-256-GCM sealed via secretBox.js and NEVER selected in list/get endpoints.
--   2. Partial unique index guarantees at most one active BYO provider per (workspace_id, category).
--   3. Resolution fails closed when an active BYO provider becomes invalid (never silently falls back to paid XENO credits).

CREATE TABLE IF NOT EXISTS workspace_external_providers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('storage', 'compute')),
  provider_key text NOT NULL CHECK (provider_key ~ '^[a-z0-9][a-z0-9_-]{1,47}$'),
  label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 120),
  endpoint_url text CHECK (endpoint_url IS NULL OR char_length(endpoint_url) <= 512),
  config_json jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(config_json) = 'object'),
  secret_encrypted text,
  secret_fingerprint text CHECK (secret_fingerprint IS NULL OR char_length(secret_fingerprint) <= 32),
  secret_last4 text CHECK (secret_last4 IS NULL OR char_length(secret_last4) <= 8),
  is_active boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'invalid', 'pending')),
  last_verified_at timestamptz,
  last_error text CHECK (last_error IS NULL OR char_length(last_error) <= 400),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS workspace_external_providers_one_active_idx
  ON workspace_external_providers (workspace_id, category)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS workspace_external_providers_ws_cat_idx
  ON workspace_external_providers (workspace_id, category, created_at DESC);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'xeno_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE workspace_external_providers TO xeno_app;
  END IF;
END $$;

-- DOWN
DROP INDEX IF EXISTS workspace_external_providers_ws_cat_idx;
DROP INDEX IF EXISTS workspace_external_providers_one_active_idx;
DROP TABLE IF EXISTS workspace_external_providers;
