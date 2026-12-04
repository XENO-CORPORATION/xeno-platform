-- XENO Compute GPU Rental Marketplace Pool & Host Credit Earnings.
-- Spec: xeno-compute/docs/specs/compute-console-and-rental-pool.md (handoff #2134, 2026-12-04).
--
-- Fail-closed invariants enforced by schema:
--   * compute_pool_listings.node_id references compute_nodes(id) (1 listing per enrolled node)
--   * listing on the public pool (pool_mode = 'listed') REQUIRES a linked RES-03 compute_workers row (worker_id IS NOT NULL)
--   * platform_fee_bps is data-driven (default 1500 = 15% XENO / 85% host, bounded 0..5000)
--   * payout_mode is 'credits' (live Phase 1) or 'stripe_connect' (schema-ready for Phase 2)
--   * compute_machines.pool_listing_id links rented marketplace machines so computeMeter settles host credit splits

CREATE TABLE IF NOT EXISTS compute_pool_listings (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  node_id              text UNIQUE NOT NULL REFERENCES compute_nodes(id) ON DELETE CASCADE,
  worker_id            uuid REFERENCES compute_workers(id) ON DELETE RESTRICT,
  host_user_id         uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  host_workspace_id    uuid NOT NULL REFERENCES workspaces(id) ON DELETE RESTRICT,
  pool_mode            text NOT NULL DEFAULT 'private' CHECK (pool_mode IN ('private', 'listed', 'draining', 'paused')),
  rate_micro_per_hour  bigint NOT NULL CHECK (rate_micro_per_hour > 0),
  platform_fee_bps     int NOT NULL DEFAULT 1500 CHECK (platform_fee_bps BETWEEN 0 AND 5000),
  max_session_hours    int NOT NULL DEFAULT 12 CHECK (max_session_hours BETWEEN 1 AND 168),
  schedule_json        jsonb NOT NULL DEFAULT '{}'::jsonb,
  payout_mode          text NOT NULL DEFAULT 'credits' CHECK (payout_mode IN ('credits', 'stripe_connect')),
  region               text,
  total_rental_seconds bigint NOT NULL DEFAULT 0 CHECK (total_rental_seconds >= 0),
  total_earned_micro   bigint NOT NULL DEFAULT 0 CHECK (total_earned_micro >= 0),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  created_at           timestamptz NOT NULL DEFAULT now(),
  CHECK (pool_mode <> 'listed' OR worker_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_compute_pool_listings_listed
  ON compute_pool_listings (pool_mode, updated_at DESC) WHERE pool_mode = 'listed';
CREATE INDEX IF NOT EXISTS idx_compute_pool_listings_host
  ON compute_pool_listings (host_user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS compute_pool_earnings (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id         uuid NOT NULL REFERENCES compute_pool_listings(id) ON DELETE RESTRICT,
  machine_id         text NOT NULL REFERENCES compute_machines(id) ON DELETE RESTRICT,
  host_user_id       uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  renter_user_id     uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  billed_seconds     int NOT NULL CHECK (billed_seconds > 0),
  gross_micro        bigint NOT NULL CHECK (gross_micro >= 0),
  platform_fee_micro bigint NOT NULL CHECK (platform_fee_micro >= 0),
  host_net_micro     bigint NOT NULL CHECK (host_net_micro >= 0),
  payout_mode        text NOT NULL CHECK (payout_mode IN ('credits', 'stripe_connect')),
  credit_grant_id    uuid,
  settled_at         timestamptz NOT NULL DEFAULT now(),
  CHECK (platform_fee_micro + host_net_micro = gross_micro)
);

CREATE INDEX IF NOT EXISTS idx_compute_pool_earnings_host
  ON compute_pool_earnings (host_user_id, settled_at DESC);
CREATE INDEX IF NOT EXISTS idx_compute_pool_earnings_listing
  ON compute_pool_earnings (listing_id, settled_at DESC);

ALTER TABLE compute_machines
  ADD COLUMN IF NOT EXISTS pool_listing_id uuid REFERENCES compute_pool_listings(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_compute_machines_pool_listing
  ON compute_machines (pool_listing_id) WHERE pool_listing_id IS NOT NULL;

ALTER TABLE compute_events DROP CONSTRAINT IF EXISTS compute_events_kind_check;
ALTER TABLE compute_events ADD CONSTRAINT compute_events_kind_check
  CHECK (kind IN (
    'created', 'started', 'stopped', 'deleted', 'failed', 'billed',
    'unfunded', 'funded', 'capped', 'idle_stop_set', 'agent_task',
    'port_opened', 'escalated', 'pool_rented', 'pool_settled'
  ));
