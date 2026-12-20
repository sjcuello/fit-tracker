-- What each user chose, the same on every client (ADR 0012). A new account follows the system theme.
ALTER TABLE users
  ADD COLUMN theme text NOT NULL DEFAULT 'system'
  CHECK (theme IN ('system', 'light', 'dark'));
