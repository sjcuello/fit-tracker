// Local persistence port (ADR 0005): the same SQL runs on expo-sqlite in the app and on
// node:sqlite in tests.

export type SqlValue = string | number | null | Uint8Array;

export interface SqlDatabase {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: readonly SqlValue[]): Promise<{ changes: number }>;
  all<T>(sql: string, params?: readonly SqlValue[]): Promise<T[]>;
  /** Exclusive transaction: commits if the task resolves, rolls back if it throws. */
  transaction<T>(task: (tx: SqlDatabase) => Promise<T>): Promise<T>;
}

// v1 ids were 32 hex digits; the wire contract uses the dashed UUID form.
const dashed = (column: string) =>
  `CASE WHEN length(${column}) = 32 THEN substr(${column}, 1, 8) || '-' || substr(${column}, 9, 4) || '-' ||
     substr(${column}, 13, 4) || '-' || substr(${column}, 17, 4) || '-' || substr(${column}, 21) ELSE ${column} END`;

/** Applied in order; `user_version` holds how many ran. Never edit a migration that shipped. */
export const MIGRATIONS: readonly string[] = [
  `
  CREATE TABLE local_devices (
    id TEXT PRIMARY KEY,
    -- BLE address: needed to reconnect; stays in this encrypted database, never in logs.
    address TEXT NOT NULL UNIQUE,
    name TEXT,
    model TEXT,
    firmware TEXT,
    capabilities_json TEXT,
    created_at INTEGER NOT NULL,
    last_seen_at INTEGER
  ) STRICT;

  -- One row per device, minute and source. NULL = not measured (never 0).
  -- calories_raw / distance_raw: band units, not confirmed yet.
  CREATE TABLE minute_metrics (
    device_id TEXT NOT NULL REFERENCES local_devices(id),
    bucket_start INTEGER NOT NULL,
    source TEXT NOT NULL,
    steps INTEGER CHECK (steps >= 0),
    calories_raw INTEGER CHECK (calories_raw >= 0),
    distance_raw INTEGER CHECK (distance_raw >= 0),
    heart_rate INTEGER CHECK (heart_rate BETWEEN 1 AND 255),
    spo2 INTEGER CHECK (spo2 BETWEEN 1 AND 100),
    resting_heart_rate INTEGER CHECK (resting_heart_rate BETWEEN 1 AND 255),
    received_at INTEGER NOT NULL,
    revision INTEGER NOT NULL DEFAULT 1,
    synced_revision INTEGER,
    PRIMARY KEY (device_id, bucket_start, source)
  ) STRICT;

  CREATE TABLE sleep_sessions (
    id TEXT PRIMARY KEY,
    device_id TEXT NOT NULL REFERENCES local_devices(id),
    source TEXT NOT NULL,
    -- Start time of the band record: stable identity even if the band corrects the end.
    source_record_start INTEGER NOT NULL,
    start_at INTEGER NOT NULL,
    end_at INTEGER NOT NULL CHECK (end_at >= start_at),
    timezone TEXT NOT NULL,
    -- REAL: the band may encode these as doubles.
    sleep_score REAL,
    avg_hrv REAL,
    min_hrv_baseline REAL,
    max_hrv_baseline REAL,
    avg_heart_rate REAL,
    avg_spo2 REAL,
    avg_breath_rate REAL,
    summary_json TEXT NOT NULL,
    received_at INTEGER NOT NULL,
    revision INTEGER NOT NULL DEFAULT 1,
    synced_revision INTEGER,
    UNIQUE (device_id, source, source_record_start)
  ) STRICT;

  CREATE TABLE sleep_segments (
    session_id TEXT NOT NULL REFERENCES sleep_sessions(id) ON DELETE CASCADE,
    seq INTEGER NOT NULL,
    start_at INTEGER NOT NULL,
    end_at INTEGER NOT NULL CHECK (end_at > start_at),
    stage TEXT NOT NULL CHECK (stage IN ('light', 'rem', 'deep', 'awake', 'nap', 'unknown')),
    code INTEGER NOT NULL,
    PRIMARY KEY (session_id, seq)
  ) STRICT;

  -- Last history position read and durably stored, per device and kind.
  CREATE TABLE sync_cursors (
    device_id TEXT NOT NULL REFERENCES local_devices(id),
    kind TEXT NOT NULL,
    cursor INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (device_id, kind)
  ) STRICT;

  -- Immutable upload batches (master §8); the protocol comes with packages/contracts.
  CREATE TABLE outbox_batches (
    batch_id TEXT PRIMARY KEY,
    payload_hash TEXT NOT NULL,
    payload TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('pending', 'in_flight', 'acked', 'retryable_error', 'blocked', 'dead_letter')),
    retries INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    last_attempt_at INTEGER,
    acked_at INTEGER,
    error TEXT
  ) STRICT;

  -- Preferences only, never secrets.
  CREATE TABLE local_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  ) STRICT;

  CREATE INDEX minute_metrics_unsynced ON minute_metrics (device_id, bucket_start) WHERE synced_revision IS NOT revision;
  CREATE INDEX sleep_sessions_start ON sleep_sessions (device_id, start_at);
  `,
  // ADR 0006: UUID device ids, the contract's source name and the outbox bookkeeping.
  `
  PRAGMA defer_foreign_keys = ON;
  UPDATE local_devices SET id = ${dashed('id')};
  UPDATE sync_cursors SET device_id = ${dashed('device_id')};
  UPDATE minute_metrics SET device_id = ${dashed('device_id')}, source = 'huawei_history';
  UPDATE sleep_sessions SET device_id = ${dashed('device_id')}, source = 'huawei_history';
  UPDATE sleep_segments SET session_id = (
    SELECT device_id || ':' || source || ':' || (source_record_start / 1000) FROM sleep_sessions WHERE id = session_id);
  UPDATE sleep_sessions SET id = device_id || ':' || source || ':' || (source_record_start / 1000);

  -- Last revision put in a batch; synced_revision is the last one the server confirmed.
  ALTER TABLE minute_metrics ADD COLUMN queued_revision INTEGER;
  ALTER TABLE sleep_sessions ADD COLUMN queued_revision INTEGER;
  ALTER TABLE outbox_batches ADD COLUMN next_attempt_at INTEGER NOT NULL DEFAULT 0;
  DROP INDEX minute_metrics_unsynced;
  CREATE INDEX minute_metrics_unqueued ON minute_metrics (device_id, bucket_start) WHERE queued_revision IS NOT revision;
  CREATE INDEX outbox_batches_due ON outbox_batches (status, created_at);
  `,
  // Change stress-storage: the band's stress score, in the minute its measurement ended. NULL = not measured.
  `
  ALTER TABLE minute_metrics ADD COLUMN stress INTEGER CHECK (stress BETWEEN 1 AND 100);
  `,
  // Change workout-screens: workouts recorded on the band. NULL = not measured; *_raw in band units.
  `
  CREATE TABLE workouts (
    device_id TEXT NOT NULL REFERENCES local_devices(id),
    source TEXT NOT NULL,
    start_at INTEGER NOT NULL,
    end_at INTEGER NOT NULL CHECK (end_at >= start_at),
    activity_code INTEGER CHECK (activity_code >= 0),
    duration_seconds INTEGER CHECK (duration_seconds >= 0),
    steps INTEGER CHECK (steps >= 0),
    calories_raw INTEGER CHECK (calories_raw >= 0),
    distance_raw INTEGER CHECK (distance_raw >= 0),
    min_heart_rate INTEGER CHECK (min_heart_rate BETWEEN 1 AND 254),
    max_heart_rate INTEGER CHECK (max_heart_rate BETWEEN 1 AND 254),
    received_at INTEGER NOT NULL,
    revision INTEGER NOT NULL DEFAULT 1,
    synced_revision INTEGER,
    queued_revision INTEGER,
    PRIMARY KEY (device_id, start_at, source)
  ) STRICT;
  `,
  // Change code-health: the Diagnóstico log, kept on the phone so it survives a restart. Never keys, tokens or full MACs.
  `
  CREATE TABLE diagnostic_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id INTEGER NOT NULL,
    group_title TEXT NOT NULL,
    group_at INTEGER NOT NULL,
    at INTEGER NOT NULL,
    text TEXT NOT NULL,
    error INTEGER NOT NULL DEFAULT 0 CHECK (error IN (0, 1)),
    detail TEXT
  ) STRICT;
  CREATE INDEX diagnostic_log_at ON diagnostic_log (at);
  `,
  // Change code-health: every setting is JSON now; the theme was stored as raw text ("dark", "1").
  `
  UPDATE local_settings SET value = json_quote(value) WHERE key IN ('ui.theme', 'ui.theme.unsent');
  `,
];

/** WAL, foreign keys and pending migrations, each in its own transaction. Returns the schema version. */
export async function migrate(db: SqlDatabase): Promise<number> {
  await db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const [{ user_version: current } = { user_version: 0 }] = await db.all<{
    user_version: number;
  }>('PRAGMA user_version');
  if (current > MIGRATIONS.length) {
    throw new Error(
      `Database schema ${current} is newer than this app (${MIGRATIONS.length})`,
    );
  }
  for (let version = current; version < MIGRATIONS.length; version++) {
    await db.transaction(async tx => {
      await tx.exec(MIGRATIONS[version]!);
      await tx.exec(`PRAGMA user_version = ${version + 1}`);
    });
  }
  return MIGRATIONS.length;
}
