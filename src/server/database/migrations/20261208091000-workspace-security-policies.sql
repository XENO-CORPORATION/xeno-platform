-- UP
-- UI-08: Allow OIDC sessions (oauth_session_state.sid) alongside browser sessions
-- (user_sessions.id) to record account confirmation proofs, and add enforced
-- per-workspace security policies.
ALTER TABLE IF EXISTS account_confirmations
  DROP CONSTRAINT IF EXISTS account_confirmations_sid_fkey;

CREATE TABLE IF NOT EXISTS workspace_security_policies (
  workspace_id uuid PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
  require_2fa boolean NOT NULL DEFAULT false,
  session_timeout_minutes int CHECK (
    session_timeout_minutes IS NULL
    OR (session_timeout_minutes >= 5 AND session_timeout_minutes <= 43200)
  ),
  ip_allowlist text[] NOT NULL DEFAULT '{}',
  audit_retention_days int NOT NULL DEFAULT 90 CHECK (
    audit_retention_days >= 7 AND audit_retention_days <= 3650
  ),
  updated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- DOWN
DROP TABLE IF EXISTS workspace_security_policies;
