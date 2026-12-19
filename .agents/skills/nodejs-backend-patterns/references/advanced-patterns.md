# Advanced Patterns

Reference shapes for the patterns in `SKILL.md`. None of this exists yet: these are the shapes to follow when Phase 1 builds `apps/api`. Names are illustrative; the real contract comes from `packages/contracts` and the master §7–§9.

## Actor and Ownership

The auth guard (provider chosen by ADR) resolves the local user from the verified token's `issuer + sub`. Controllers receive the actor through a decorator, never from the payload:

```typescript
export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): Actor => ctx.switchToHttp().getRequest().user,
);

@Get(':id')
public get(@CurrentUser() actor: Actor, @Param('id', ParseUUIDPipe) id: string) {
  return this.devices.findOwned(actor.userId, id);
}
```

Repository methods take the owner as a required argument, so an unscoped lookup can't be written by accident:

```typescript
public async findOwned(userId: string, id: string): Promise<Device> {
  const device = await this.repo.findOneBy({ id, userId });
  if (!device) throw new NotFoundError('Device not found'); // same 404 whether missing or foreign
  return device;
}
```

## Entity With Ownership Backstop

Schema defined in SQL (single source), entity only maps it:

```sql
-- infra/db/migrations/0002_devices.sql
CREATE TABLE devices (
  id          uuid PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users(id),
  manufacturer text NOT NULL,
  model       text NOT NULL,
  firmware    text,                       -- NULL = unknown, never ''
  last_seen_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, user_id)                    -- target for composite FKs below
);

CREATE TABLE minute_metrics (
  device_id     uuid NOT NULL,
  user_id       uuid NOT NULL,
  bucket_start  timestamptz NOT NULL,
  source        text NOT NULL,
  revision      integer NOT NULL CHECK (revision >= 1),
  hr_avg        numeric,                  -- NULL = no samples, never 0
  hr_count      integer CHECK (hr_count >= 0),
  steps_delta   integer CHECK (steps_delta >= 0),
  coverage_seconds integer NOT NULL CHECK (coverage_seconds BETWEEN 0 AND 60),
  PRIMARY KEY (device_id, bucket_start, source),
  FOREIGN KEY (device_id, user_id) REFERENCES devices (id, user_id) -- can't point at someone else's device
);
```

```typescript
@Entity('devices')
export class Device {
  @PrimaryColumn('uuid') public id: string;
  @Column('uuid', { name: 'user_id' }) public userId: string;
  @Column('text', { name: 'firmware', nullable: true }) public firmware: string | null;
  @Column('timestamptz', { name: 'last_seen_at', nullable: true }) public lastSeenAt: Date | null;
}
```

## Idempotent Batch Ingestion

```typescript
public async ingest(actor: Actor, batch: SyncBatch): Promise<BatchAck> {
  const hash = payloadHash(batch); // server-side, deterministic canonicalization (packages/contracts)

  return this.dataSource.transaction(async (tx) => {
    await this.devices.findOwned(actor.userId, batch.deviceId); // inside tx: ownership first

    const inserted = await tx.query(
      `INSERT INTO sync_batches (user_id, device_id, batch_id, payload_hash, schema_version, status)
       VALUES ($1, $2, $3, $4, $5, 'processing')
       ON CONFLICT (user_id, batch_id) DO NOTHING
       RETURNING batch_id`,
      [actor.userId, batch.deviceId, batch.batchId, hash, batch.schemaVersion],
    );

    if (inserted.length === 0) {
      // Concurrent duplicate waits on the unique index until the first tx commits.
      const existing = await this.batches.findAck(tx, actor.userId, batch.batchId);
      if (existing.payloadHash !== hash) throw new BatchConflictError();
      return existing.ack; // replay after lost response: same ACK, no writes
    }

    const counts = await this.upsertRecords(tx, actor.userId, batch); // revision rules below
    return this.batches.commit(tx, actor.userId, batch.batchId, counts);
  });
}
```

Revision rule as a single upsert (no read-modify-write race):

```sql
INSERT INTO minute_metrics (...) VALUES (...)
ON CONFLICT (device_id, bucket_start, source) DO UPDATE
  SET hr_avg = EXCLUDED.hr_avg, ..., revision = EXCLUDED.revision
  WHERE minute_metrics.revision < EXCLUDED.revision;   -- older or equal never overwrites
```

Rows not updated and not inserted are counted as `duplicateOrOlder`. Same revision with different content is detected by comparing the stored row and raised as an explicit conflict, not silently ignored.

## Integration Tests Against Real PostgreSQL

Run against the Docker Compose PostgreSQL with fresh migrations applied. Minimum set for the sync module:

```typescript
it('replays the same ACK for an identical batch (lost response)', async () => {
  const first = await post(userA, batch);
  const second = await post(userA, batch);
  expect(second.body).toEqual(first.body);
  expect(await countMinuteMetrics(deviceA)).toBe(batch.records.length);
});

it('rejects the same batchId with a different payload', async () => {
  await post(userA, batch);
  await post(userA, { ...batch, records: otherRecords }).expect(409);
});

it('handles two identical batches in parallel without duplicates', async () => {
  await Promise.all([post(userA, batch), post(userA, batch)]);
  expect(await countMinuteMetrics(deviceA)).toBe(batch.records.length);
});

it('does not let user B ingest into user A device', async () => {
  await post(userB, { ...batch, deviceId: deviceA.id }).expect(404);
});
```
