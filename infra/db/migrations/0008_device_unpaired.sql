-- When the person unpaired the band from the app (change device-unpaired-state; master §9, logical unpairing).
-- NULL = paired. Its data stays and can still arrive: the phone uploads what it read before.
ALTER TABLE devices ADD COLUMN unpaired_at timestamptz;
