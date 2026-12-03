-- XENO Compute GPU sizes, workspace BYO GPU nodes, and mid-session escalation.
-- Spec: xeno-compute/docs/specs/gpu-compute-byo-nodes-and-streaming.md (handoff #915, 2026-12-03).
--
-- Rules held by the database:
--   * metered sizes (small, medium, large, gpu-l4, gpu-l40s) require vcpus/memory_gb/disk_gb > 0 and either
--     rate_micro_per_hour IS NULL (unpriced, fail-closed) or > 0
--   * byo_free sizes (byo) allow NULL host specs and pin rate_micro_per_hour = 0 (never metered)
--   * compute_sessions.rate_micro_per_hour allows 0 so BYO sessions still record an audit row
--   * compute_nodes stores workspace-owned private BYO GPU nodes strictly separate from RES-03 contributedCompute.js

ALTER TABLE compute_rates
  ADD COLUMN IF NOT EXISTS billing_mode text NOT NULL DEFAULT 'metered' CHECK (billing_mode IN ('metered', 'byo_free')),
  ADD COLUMN IF NOT EXISTS gpu_model    text,
  ADD COLUMN IF NOT EXISTS gpu_vram_gb  int CHECK (gpu_vram_gb IS NULL OR gpu_vram_gb > 0),
  ADD COLUMN IF NOT EXISTS driver       text NOT NULL DEFAULT 'cloudflare';

ALTER TABLE compute_rates ALTER COLUMN vcpus DROP NOT NULL;
ALTER TABLE compute_rates ALTER COLUMN memory_gb DROP NOT NULL;
ALTER TABLE compute_rates ALTER COLUMN disk_gb DROP NOT NULL;

ALTER TABLE compute_rates DROP CONSTRAINT IF EXISTS compute_rates_vcpus_check;
ALTER TABLE compute_rates DROP CONSTRAINT IF EXISTS compute_rates_memory_gb_check;
ALTER TABLE compute_rates DROP CONSTRAINT IF EXISTS compute_rates_disk_gb_check;
ALTER TABLE compute_rates DROP CONSTRAINT IF EXISTS compute_rates_rate_micro_per_hour_check;

ALTER TABLE compute_rates
  ADD CONSTRAINT compute_rates_vcpus_check
    CHECK ((billing_mode = 'byo_free' AND (vcpus IS NULL OR vcpus > 0)) OR (billing_mode = 'metered' AND vcpus IS NOT NULL AND vcpus > 0)),
  ADD CONSTRAINT compute_rates_memory_gb_check
    CHECK ((billing_mode = 'byo_free' AND (memory_gb IS NULL OR memory_gb > 0)) OR (billing_mode = 'metered' AND memory_gb IS NOT NULL AND memory_gb > 0)),
  ADD CONSTRAINT compute_rates_disk_gb_check
    CHECK ((billing_mode = 'byo_free' AND (disk_gb IS NULL OR disk_gb > 0)) OR (billing_mode = 'metered' AND disk_gb IS NOT NULL AND disk_gb > 0)),
  ADD CONSTRAINT compute_rates_rate_micro_per_hour_check
    CHECK (
      rate_micro_per_hour IS NULL
      OR (billing_mode = 'byo_free' AND rate_micro_per_hour = 0)
      OR (billing_mode = 'metered' AND rate_micro_per_hour > 0)
    );

INSERT INTO compute_rates (size, rank, vcpus, memory_gb, disk_gb, rate_micro_per_hour, billing_mode, gpu_model, gpu_vram_gb, driver) VALUES
  ('gpu-l4',   10,  8, 32, 120, NULL, 'metered',  'NVIDIA L4',   24,   'gpu-pool'),
  ('gpu-l40s', 20, 16, 64, 250, NULL, 'metered',  'NVIDIA L40S', 48,   'gpu-pool'),
  ('byo',       0, NULL, NULL, NULL, 0, 'byo_free', 'host',      NULL, 'byo-node')
ON CONFLICT (size) DO NOTHING;

ALTER TABLE compute_sessions DROP CONSTRAINT IF EXISTS compute_sessions_rate_micro_per_hour_check;
ALTER TABLE compute_sessions ADD CONSTRAINT compute_sessions_rate_micro_per_hour_check CHECK (rate_micro_per_hour >= 0);

CREATE TABLE IF NOT EXISTS compute_nodes (
  id                  text PRIMARY KEY CHECK (id ~ '^nd_[0-9a-f]{32}$'),
  workspace_id        uuid NOT NULL REFERENCES workspaces(id) ON DELETE RESTRICT,
  enrolled_by_user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  label               text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 80),
  public_key_jwk      jsonb NOT NULL,
  capabilities        jsonb NOT NULL DEFAULT '{}'::jsonb,
  revoked_at          timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS compute_nodes_workspace ON compute_nodes (workspace_id) WHERE revoked_at IS NULL;

ALTER TABLE compute_machines
  ADD COLUMN IF NOT EXISTS node_id        text REFERENCES compute_nodes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS os             text CHECK (os IS NULL OR os IN ('linux', 'windows')),
  ADD COLUMN IF NOT EXISTS escalated_from text REFERENCES compute_machines(id) ON DELETE SET NULL;

ALTER TABLE compute_events DROP CONSTRAINT IF EXISTS compute_events_kind_check;
ALTER TABLE compute_events ADD CONSTRAINT compute_events_kind_check
  CHECK (kind IN ('created', 'started', 'stopped', 'deleted', 'failed', 'billed', 'unfunded', 'funded', 'capped', 'idle_stop_set', 'agent_task', 'port_opened', 'escalated'));
