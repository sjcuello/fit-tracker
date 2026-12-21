-- Workouts recorded on the band (change workout-screens). Identity: device + source + start.
-- NULL = not measured. The *_raw columns are in band units, not confirmed against its summary screen yet.
CREATE TABLE workouts (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id          uuid NOT NULL,
  user_id            uuid NOT NULL,
  source             text NOT NULL,
  start_at           timestamptz NOT NULL,
  end_at             timestamptz NOT NULL CHECK (end_at >= start_at),
  revision           integer NOT NULL CHECK (revision >= 1),
  -- SHA-256 of the measured content: tells a replay from a conflicting revision.
  content_hash       text NOT NULL,
  activity_code      integer CHECK (activity_code >= 0),
  duration_seconds   integer CHECK (duration_seconds >= 0),
  steps              integer CHECK (steps >= 0),
  calories_raw       integer CHECK (calories_raw >= 0),
  distance_raw       integer CHECK (distance_raw >= 0),
  min_heart_rate_bpm smallint CHECK (min_heart_rate_bpm BETWEEN 1 AND 254),
  max_heart_rate_bpm smallint CHECK (max_heart_rate_bpm BETWEEN 1 AND 254),
  received_at        timestamptz NOT NULL,
  ingested_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (device_id, source, start_at),
  FOREIGN KEY (device_id, user_id) REFERENCES devices (id, user_id)
);
