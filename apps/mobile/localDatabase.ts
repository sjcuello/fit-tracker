// Local database (ADR 0005): expo-sqlite built with SQLCipher, keyed with a random 256-bit key kept
// in the Keystore-backed secure store. Never log the key.

import { migrate, readSetting as readStored, uuid, writeSetting as writeStored, type SqlDatabase, type SqlValue } from '@fit-tracker/storage';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { nativeRandomBytes, secureStore } from './modules/huawei-ble';

/** Invented data has its own file: it can never end up among the readings of the band. */
export type DatabaseName = 'fit-tracker.db' | 'simulator.db';
const DB_KEY_NAME = 'storage.sqlcipherKey';

const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

async function databaseKey(): Promise<Uint8Array> {
  const stored = await secureStore.get(DB_KEY_NAME);
  if (stored) return stored;
  const key = nativeRandomBytes(32);
  await secureStore.set(DB_KEY_NAME, key);
  return key;
}

/**
 * Every call runs on one keyed connection, in order. expo's withExclusiveTransactionAsync opens a
 * second connection without the SQLCipher key, so transactions are BEGIN IMMEDIATE on this one,
 * with the queue keeping other calls out until COMMIT/ROLLBACK.
 */
function wrap(db: SQLiteDatabase): SqlDatabase {
  let queue: Promise<unknown> = Promise.resolve();
  const serialize = <T>(task: () => Promise<T>): Promise<T> => {
    const result = queue.then(task);
    queue = result.catch(() => undefined);
    return result;
  };
  const direct: SqlDatabase = {
    exec: (sql) => db.execAsync(sql),
    run: async (sql, params: readonly SqlValue[] = []) => ({ changes: (await db.runAsync(sql, [...params])).changes }),
    all: <T>(sql: string, params: readonly SqlValue[] = []) => db.getAllAsync<T>(sql, [...params]),
    transaction: () => Promise.reject(new Error('Nested transactions are not supported')),
  };
  return {
    exec: (sql) => serialize(() => direct.exec(sql)),
    run: (sql, params) => serialize(() => direct.run(sql, params)),
    all: <T>(sql: string, params?: readonly SqlValue[]) => serialize(() => direct.all<T>(sql, params)),
    transaction: (task) =>
      serialize(async () => {
        await db.execAsync('BEGIN IMMEDIATE');
        try {
          const result = await task(direct);
          await db.execAsync('COMMIT');
          return result;
        } catch (error) {
          await db.execAsync('ROLLBACK').catch(() => undefined);
          throw error;
        }
      }),
  };
}

const open = new Map<DatabaseName, Promise<SqlDatabase>>();

/** Opens (once), keys and migrates the database. */
export function openLocalDatabase(name: DatabaseName = 'fit-tracker.db'): Promise<SqlDatabase> {
  const current = open.get(name);
  if (current) return current;
  const opening = (async () => {
    const hexKey = toHex(await databaseKey());
    const raw = await openDatabaseAsync(name);
    // Must be the first statement on the connection; a raw key skips SQLCipher's passphrase KDF.
    await raw.execAsync(`PRAGMA key = "x'${hexKey}'"`);
    const db = wrap(raw);
    await migrate(db);
    return db;
  })();
  open.set(name, opening);
  opening.catch(() => open.delete(name));
  return opening;
}

/** Local id of a band: random, so the BLE address never travels as an identifier. */
export async function localDeviceId(db: SqlDatabase, address: string): Promise<string> {
  const [row] = await db.all<{ id: string }>('SELECT id FROM local_devices WHERE address = ?', [address]);
  return row?.id ?? uuid(nativeRandomBytes);
}

/** The app's settings, in the band's database (`null` deletes). Another database's go through @fit-tracker/storage. */
export const readSetting = async <T>(key: string) => readStored<T>(await openLocalDatabase(), key);
export const writeSetting = async (key: string, value: unknown) => writeStored(await openLocalDatabase(), key, value);
