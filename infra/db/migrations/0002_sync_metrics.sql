-- NULL always means "not measured", never 0. Times are UTC instants: the phone's received_at and
-- the server's ingested_at are kept apart from the measured time.

-- Identity: device + minute + source. The *_raw columns are in band units, not confirmed yet.
CREATE TABLE minute_metrics (
  device_id              uuid NOT NULL,
  user_id                uuid NOT NULL,
  bucket_start           timestamptz NOT NULL,
  source                 text NOT NULL,
  revision               integer NOT NULL CHECK (revision >= 1),
  steps_delta            integer CHECK (steps_delta >= 0),
  calories_raw           integer CHECK (calories_raw >= 0),
  distance_raw           integer CHECK (distance_raw >= 0),
  heart_rate_bpm         smallint CHECK (heart_rate_bpm BETWEEN 1 AND 254),
  resting_heart_rate_bpm smallint CHECK (resting_heart_rate_bpm BETWEEN 1 AND 254),
  spo2_percent           smallint CHECK (spo2_percent BETWEEN 1 AND 100),
  received_at            timestamptz NOT NULL,
  ingested_at            timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (device_id, bucket_start, source),
  FOREIGN KEY (device_id, user_id) REFERENCES devices (id, user_id)
);

-- Identity: device + source + start, stable even if the band corrects the end.
CREATE TABLE sleep_sessions (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id              uuid NOT NULL,
  user_id                uuid NOT NULL,
  source                 text NOT NULL,
  start_at               timestamptz NOT NULL,
  end_at                 timestamptz NOT NULL CHECK (end_at >= start_at),
  timezone               text NOT NULL,
  revision               integer NOT NULL CHECK (revision >= 1),
  -- SHA-256 of the measured content, stages included: tells a replay from a conflicting revision.
  content_hash           text NOT NULL,
  sleep_score            double precision CHECK (sleep_score >= 0),
  avg_hrv_ms             double precision CHECK (avg_hrv_ms >= 0),
  min_hrv_baseline_ms    double precision CHECK (min_hrv_baseline_ms >= 0),
  max_hrv_baseline_ms    double precision CHECK (max_hrv_baseline_ms >= 0),
  avg_heart_rate_bpm     double precision CHECK (avg_heart_rate_bpm >= 0),
  avg_spo2_percent       double precision CHECK (avg_spo2_percent >= 0),
  avg_breaths_per_minute double precision CHECK (avg_breaths_per_minute >= 0),
  received_at            timestamptz NOT NULL,
  ingested_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE (device_id, source, start_at),
  FOREIGN KEY (device_id, user_id) REFERENCES devices (id, user_id)
);

CREATE TABLE sleep_segments (
  session_id uuid NOT NULL REFERENCES sleep_sessions (id) ON DELETE CASCADE,
  seq        integer NOT NULL,
  start_at   timestamptz NOT NULL,
  end_at     timestamptz NOT NULL CHECK (end_at > start_at),
  stage      text NOT NULL CHECK (stage IN ('light', 'rem', 'deep', 'awake', 'nap', 'unknown')),
  code       integer NOT NULL,
  PRIMARY KEY (session_id, seq)
);

-- One row per committed batch: it is written in the same transaction as its records.
CREATE TABLE sync_batches (
  user_id            uuid NOT NULL,
  batch_id           uuid NOT NULL,
  device_id          uuid NOT NULL,
  schema_version     integer NOT NULL,
  payload_hash       text NOT NULL,
  inserted           integer NOT NULL DEFAULT 0 CHECK (inserted >= 0),
  updated            integer NOT NULL DEFAULT 0 CHECK (updated >= 0),
  duplicate_or_older integer NOT NULL DEFAULT 0 CHECK (duplicate_or_older >= 0),
  committed_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, batch_id),
  FOREIGN KEY (device_id, user_id) REFERENCES devices (id, user_id)
);
