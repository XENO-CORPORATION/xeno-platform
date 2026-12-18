-- Unified Agent & Anima Architecture (Phase 2A + 2B):
--   1. Dedicated per-Anima AWS XENO Compute VM metadata + 4-tier permission posture on `anima_instances`
--   2. Per-Mind opt-in connector grants (`anima_connector_grants`, zero silent access)
--   3. Short-lived signed OAuth completion operations (`anima_connector_oauth_ops`)

ALTER TABLE anima_instances
  ADD COLUMN IF NOT EXISTS permission_profile text NOT NULL DEFAULT 'standard'
    CHECK (permission_profile IN ('read-only', 'standard', 'trusted-workspace', 'full-access')),
  ADD COLUMN IF NOT EXISTS vm_dedicated boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS vm_size text NOT NULL DEFAULT 'small',
  ADD COLUMN IF NOT EXISTS vm_region text NOT NULL DEFAULT 'eu-central-1',
  ADD COLUMN IF NOT EXISTS last_vm_snapshot_id text;

CREATE TABLE IF NOT EXISTS anima_connector_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anima_id uuid NOT NULL REFERENCES anima_instances(id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider text NOT NULL,
  source text NOT NULL DEFAULT 'xeno_post' CHECK (source IN ('xeno_post', 'account_oauth')),
  external_channel_id text NOT NULL,
  external_label text NOT NULL DEFAULT '',
  scopes text[] NOT NULL DEFAULT ARRAY['read', 'draft'],
  enabled boolean NOT NULL DEFAULT true,
  granted_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (anima_id, source, external_channel_id)
);

CREATE INDEX IF NOT EXISTS idx_anima_connector_grants_anima_enabled
  ON anima_connector_grants (anima_id, enabled);

CREATE INDEX IF NOT EXISTS idx_anima_connector_grants_owner
  ON anima_connector_grants (owner_user_id, anima_id);

CREATE TABLE IF NOT EXISTS anima_connector_oauth_ops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anima_id uuid NOT NULL REFERENCES anima_instances(id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform text NOT NULL,
  requested_scopes text[] NOT NULL DEFAULT ARRAY['read', 'draft'],
  prior_channel_ids text[] NOT NULL DEFAULT ARRAY[]::text[],
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '15 minutes'),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_anima_connector_oauth_ops_lookup
  ON anima_connector_oauth_ops (id, anima_id, owner_user_id);
