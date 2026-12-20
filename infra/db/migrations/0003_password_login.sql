-- Only accounts created with `pnpm user:create` have a row: the synthetic ones cannot log in here.
CREATE TABLE credentials (
  user_id       uuid PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  password_hash text NOT NULL,
  updated_at    timestamptz NOT NULL DEFAULT now()
);

-- The token itself is never stored, so a copy of this table opens no session.
CREATE TABLE sessions (
  token_hash bytea PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES credentials (user_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

CREATE INDEX sessions_user_id ON sessions (user_id);

-- By name and not by account, so an unknown name is limited exactly like a known one.
CREATE TABLE login_attempts (
  username     text PRIMARY KEY,
  attempts     integer NOT NULL,
  window_start timestamptz NOT NULL DEFAULT now()
);
