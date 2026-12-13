-- Wave 5 performance indexes + incremental ledger chain verification checkpoints.
--
-- On production these indexes were pre-created CONCURRENTLY with zero table locks;
-- IF NOT EXISTS makes this migration an instant no-op there while ensuring fresh
-- environments and tests receive the exact same indexes and checkpoint table.

CREATE TABLE IF NOT EXISTS ledger_chain_verified_checkpoints (
  account_id         uuid NOT NULL REFERENCES credit_accounts(id) ON DELETE CASCADE,
  epoch              integer NOT NULL,
  verified_seq       bigint NOT NULL CHECK (verified_seq >= 0),
  verified_head_hash text NOT NULL,
  verified_at        timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, epoch)
);

-- 24h error / usage rollups scan by created_at instead of walking all 580K+ rows via user_id index.
CREATE INDEX IF NOT EXISTS idx_api_usage_logs_created_at
  ON api_usage_logs (created_at DESC);

-- Background expiry sweep for DPoP & OIDC broker assertion replay tables (eliminates per-request Seq Scan).
CREATE INDEX IF NOT EXISTS idx_oauth_dpop_replays_expires_at
  ON oauth_dpop_replays (expires_at);

CREATE INDEX IF NOT EXISTS idx_oauth_broker_assertion_replays_expires_at
  ON oauth_broker_assertion_replays (expires_at);

-- XEP gateway tables live in the same database on production (owned by xeno-api-proxy)
-- and are absent on isolated xeno-platform-only test databases.
DO $$
BEGIN
  IF to_regclass('public.xep_jobs') IS NOT NULL THEN
    ALTER TABLE xep_jobs ADD COLUMN IF NOT EXISTS inputs_scrubbed_at timestamptz;

    CREATE INDEX IF NOT EXISTS idx_xep_jobs_inputs_unscrubbed
      ON xep_jobs (updated_at)
      WHERE status IN ('succeeded', 'failed', 'cancelled', 'expired')
        AND inputs_scrubbed_at IS NULL;

    CREATE INDEX IF NOT EXISTS idx_xep_jobs_admission_pending
      ON xep_jobs (created_at)
      WHERE status = 'queued' AND admission_state = 'pending';

    CREATE INDEX IF NOT EXISTS idx_xep_jobs_active_status
      ON xep_jobs (updated_at)
      WHERE status IN ('queued', 'running', 'cancel_requested');
  END IF;

  IF to_regclass('public.xep_assets') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_xep_assets_user_created
      ON xep_assets (user_id, created_at DESC);
  END IF;
END $$;
