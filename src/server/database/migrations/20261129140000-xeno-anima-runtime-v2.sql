-- UP
-- XENO Anima Runtime v2: session continuity, daily credit spend accounting,
-- structured Soul proposal counts, and outbound channel delivery receipts.

ALTER TABLE anima_instances ADD COLUMN IF NOT EXISTS last_session_id TEXT;
ALTER TABLE anima_instances ADD COLUMN IF NOT EXISTS daily_credits_used NUMERIC(12,4) NOT NULL DEFAULT 0;
ALTER TABLE anima_instances ADD COLUMN IF NOT EXISTS daily_credits_date DATE;
ALTER TABLE anima_wake_queue ADD COLUMN IF NOT EXISTS session_id TEXT;
ALTER TABLE anima_wake_queue ADD COLUMN IF NOT EXISTS credits_used NUMERIC(12,4) NOT NULL DEFAULT 0;
ALTER TABLE anima_wake_queue ADD COLUMN IF NOT EXISTS soul_proposals_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE anima_wake_queue ADD COLUMN IF NOT EXISTS channel_deliveries JSONB NOT NULL DEFAULT '[]'::jsonb;

-- DOWN
ALTER TABLE anima_wake_queue DROP COLUMN IF EXISTS channel_deliveries;
ALTER TABLE anima_wake_queue DROP COLUMN IF EXISTS soul_proposals_count;
ALTER TABLE anima_wake_queue DROP COLUMN IF EXISTS session_id;
ALTER TABLE anima_instances DROP COLUMN IF EXISTS daily_credits_date;
ALTER TABLE anima_instances DROP COLUMN IF EXISTS daily_credits_used;
ALTER TABLE anima_instances DROP COLUMN IF EXISTS last_session_id;
