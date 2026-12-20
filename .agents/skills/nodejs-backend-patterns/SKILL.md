---
name: nodejs-backend-patterns
description: Build production-ready backend features for this project's NestJS + TypeORM + PostgreSQL 17 API (apps/api) — module/controller/service/repository split, DTOs validated against packages/contracts, structured errors, per-user ownership guards (no IDOR), idempotent sync batch ingestion, and TypeORM mapped onto canonical SQL migrations. Use when creating a NestJS module, controller, service, guard, entity, migration, or endpoint in this repo.
---

# NestJS Backend Patterns (this repo's stack)

Guidance for `apps/api`: **NestJS + TypeScript + TypeORM + PostgreSQL 17**, REST `/v1`, deployable both as a local HTTP server (Docker Compose) and later behind a Lambda adapter. Source of truth: `docs/CLAUDE_CODE_HUAWEI_BAND_10_MASTER.md` §7 (data model), §8 (sync), §9 (backend), §12 (security). This skill turns those sections into code patterns; it does not override them.

> **Status (2026-12-19):** `apps/api` exists with config, errors, auth, devices, batch ingestion and minute timeseries (ADR 0007); reading sleep is not there yet. Bodies are validated with the `packages/contracts` zod schemas through `ZodPipe`, not with `class-validator`. The "single place" table below is where each concern MUST live once created. Before writing one, check whether it already exists; if it does, extend it.

## When to Use This Skill

- Creating a domain module (`users`, `devices`, `sync`, `metrics`, `sleep`, `workouts`, `analytics`, `export`, `health`)
- Designing controllers, DTOs and validation for a new endpoint
- Adding a domain error or deciding its HTTP mapping
- Enforcing ownership (user A must never reach user B's data)
- Writing the sync ingestion path or any idempotent write
- Adding an entity, a migration, or a query against PostgreSQL

## One Place Per Concern

| Concern | Single place (once created) | Rule |
|---|---|---|
| Wire contracts / DTO shapes | `packages/contracts` | Nest DTOs adapt the shared schema; never redefine a payload in the API |
| Typed config | `apps/api/src/config` (schema-validated, fail-fast) | No `process.env` reads elsewhere; prod refuses to boot with `AUTH_MODE=dev` |
| Domain errors | `apps/api/src/libs/errors` (`BaseError` + subclasses) | Services throw domain errors, never `HttpException` |
| Error → HTTP mapping | global exception filter(s) registered as `APP_FILTER` | Response body `{ code, message, requestId }`; no stack traces or health data |
| Current actor | auth guard + `@CurrentUser()` decorator | Actor comes from a verified token, never from body/query/header `userId` |
| DB connection | one `TypeOrmModule.forRoot` (`synchronize: false`, no `migrationsRun`) | Entities register with `forFeature`; never a second connection |
| Schema | `infra/db/migrations/*.sql` | TypeORM maps entities; it never generates or applies schema |
| Pure algorithms | `packages/algorithms` | The API calls them; no formulas inside services |

If you're about to hand-map an error to a status, read `process.env`, or accept a `userId` from the client: stop, one of the above owns it.

## Module Anatomy

Controllers/DTOs → services (use cases) → repositories (TypeORM). Thin `@Module`, registered once in the API's root aggregator module.

```
apps/api/src/modules/<domain>/
├── <domain>.module.ts
├── <domain>.controller.ts
├── dto/                      # adapters over packages/contracts schemas
├── <domain>.service.ts       # use cases; receives the actor explicitly
└── <domain>.entity.ts        # TypeORM mapping of a table defined in infra/db/migrations
```

No interface-per-service by default: add a port only at a real variation point (device, repository, auth provider, clock, transport — master §3.1).

## DTOs and Validation

Global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`, registered once in bootstrap. Nested payloads validated too (`@ValidateNested()` + `@Type()`), including discriminated unions in sync records. Every endpoint documented with `@nestjs/swagger` decorators: OpenAPI is the contract for mobile and web, covered by contract tests.

```typescript
export class TimeseriesQuery {
  @IsUUID()
  @ApiProperty()
  public deviceId: string;

  @IsISO8601({ strict: true })
  @ApiProperty({ description: 'Inclusive start, ISO 8601 with explicit offset' })
  public from: string;

  @IsISO8601({ strict: true })
  @ApiProperty()
  public to: string;

  @IsIn(METRIC_ALLOWLIST)
  @ApiProperty({ enum: METRIC_ALLOWLIST })
  public metric: Metric;
}
```

Enforce absolute window and page-size limits in the service: a timeseries endpoint never returns a lifetime of data.

## Errors

Domain errors are plain classes extending `BaseError` with a stable `code`; a global filter maps them to HTTP and attaches `requestId`. Reuse the filter, add a mapping entry, don't add a per-module filter.

```typescript
export class BatchConflictError extends BaseError {
  public readonly code = 'SYNC_BATCH_CONFLICT'; // same batchId, different payload → 409
}
```

## Ownership (no IDOR)

Two independent accounts. Defense in depth, not either/or:

1. Auth guard verifies signature, issuer, audience, expiry → `req.user` (local user resolved from `issuer + sub`).
2. Every repository query filters by the actor's `user_id`. Loading by `id` alone is a bug.
3. Schema backstop: `devices.user_id` + composite FK `(device_id, user_id)` wherever `user_id` is denormalized, so a row can't point to another user's device.
4. Not found and not yours return the **same** 404: don't leak existence.

Every module with user data ships an integration test where user A tries to read/modify B's device, metrics, batch and export. See `references/advanced-patterns.md`.

## Sync Ingestion (idempotent)

`POST /v1/sync/batches` is the critical write path (master §8.3):

- One transaction: `INSERT ... ON CONFLICT (user_id, batch_id) DO NOTHING` into `sync_batches` with the **server-computed** `payload_hash` (deterministic canonicalization). Existing row with the same hash → return the stored ACK; different hash → `BatchConflictError` (409).
- Records upserted with revision rules: same revision + same content = noop; older revision never overwrites newer; same revision + different content = explicit conflict.
- All-or-nothing: no partial ACK. Body size and record count limits (500 records / 512 KiB initial).
- Idempotency lives in PostgreSQL (unique keys + transaction), never in memory: survives Lambda recycling and concurrent retries.

Full code: `references/advanced-patterns.md`.

## Database (TypeORM + PostgreSQL 17)

- Schema lives in `infra/db/migrations/*.sql`, applied by the single runner chosen in an ADR. TypeORM: `synchronize: false`, no `migrationsRun`, no `migration:generate`. Never apply migrations when a Lambda boots.
- Naming: `snake_case`, plural tables, `id uuid` PKs, `created_at`/`updated_at timestamptz`. Entity property names in camelCase mapped with `name:`.
- Time: `timestamptz` always, stored as UTC; keep `recorded_at`, `received_at`, `ingested_at` separate.
- Nullable means "absent", never default to `0`. `CHECK` constraints for `end_at > start_at`, non-negative counts, reasonable physical ranges.
- Seeds only for local/test, only synthetic data, in `infra/db/seeds`.
- No partitioning, JSONB EAV, or raw BLE frames in PostgreSQL without a measured reason.

## Testing

- Unit: `Test.createTestingModule` with mocked providers for controller/service logic; pure functions tested directly in their package.
- Integration: against the **real PostgreSQL** from Docker Compose (fresh migrations), never an in-memory substitute. Mandatory for any schema/query change, idempotency, concurrency (two identical batches at once) and ownership (A vs B).
- Contract: OpenAPI vs `packages/contracts`.

## Best Practices

1. Actor from the verified token; ownership filter in every query.
2. Never throw `HttpException` from a service; extend `BaseError`.
3. Never read `process.env` outside the config module.
4. Absent is `null`, not `0`; derived values carry source and algorithm version.
5. Idempotency and durable state in PostgreSQL, not memory: the backend is stateless.
6. No logs of request bodies, tokens, emails, MACs or health payloads; log `requestId`/`batchId` and sizes.
7. Run lint, typecheck and the relevant suites before closing a task; report real output.

## Advanced Patterns

Ownership guard + scoped repository, idempotent batch ingestion, a PostgreSQL entity with ownership FK, and integration tests against real Postgres: [references/advanced-patterns.md](references/advanced-patterns.md).
