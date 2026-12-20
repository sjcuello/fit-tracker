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
