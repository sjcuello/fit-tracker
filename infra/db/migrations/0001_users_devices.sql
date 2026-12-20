-- Accounts are provisioned by hand: a valid token without a row here has no access.
CREATE TABLE users (
  id           uuid PRIMARY KEY,
  auth_issuer  text NOT NULL,
  auth_subject text NOT NULL,
  display_name text NOT NULL,
  timezone     text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (auth_issuer, auth_subject)
);

-- The id comes from the phone, so registering again after a lost response is harmless.
-- The BLE address never leaves the phone.
CREATE TABLE devices (
  id           uuid PRIMARY KEY,
  user_id      uuid NOT NULL REFERENCES users (id),
  manufacturer text NOT NULL,
  model        text NOT NULL,
  firmware     text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  -- Target of the composite foreign keys that keep a row and its device under the same owner.
  UNIQUE (id, user_id)
);

CREATE INDEX devices_user_id ON devices (user_id);
