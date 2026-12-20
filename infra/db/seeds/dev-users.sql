-- Synthetic accounts for local development and tests. Never real people.
INSERT INTO users (id, auth_issuer, auth_subject, display_name, timezone) VALUES
  ('00000000-0000-4000-8000-00000000000a', 'fit-tracker-dev', 'alice', 'Alice (dev)', 'America/Argentina/Cordoba'),
  ('00000000-0000-4000-8000-00000000000b', 'fit-tracker-dev', 'bob', 'Bob (dev)', 'America/Argentina/Cordoba')
ON CONFLICT DO NOTHING;
