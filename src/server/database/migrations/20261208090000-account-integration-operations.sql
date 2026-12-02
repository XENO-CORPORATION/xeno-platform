-- UP
-- UI-03: Account integrations OAuth linking operations for canonical OIDC/DPoP clients.
CREATE TABLE IF NOT EXISTS account_integration_operations (
  operation_id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id text NOT NULL,
  provider text NOT NULL CHECK (provider IN ('google', 'github', 'twitter')),
  scopes text[] NOT NULL DEFAULT '{}',
  state text NOT NULL CHECK (state IN ('waiting', 'exchanging', 'committed', 'rejected', 'cancelled')),
  oauth_state text,
  authorization_url text,
  linked_email text,
  linked_username text,
  rejection text,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_account_integration_ops_user
  ON account_integration_operations (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_account_integration_ops_oauth_state
  ON account_integration_operations (oauth_state)
  WHERE oauth_state IS NOT NULL;

-- DOWN
DROP TABLE IF EXISTS account_integration_operations;
