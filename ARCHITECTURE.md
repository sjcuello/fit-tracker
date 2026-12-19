# Arquitectura

**Arquitectura objetivo, todavía sin implementar** (2026-12-19). Resume el maestro (`docs/CLAUDE_CODE_HUAWEI_BAND_10_MASTER.md` §3, §5.3, §7–§9); cuando exista código, este archivo pasa a describir lo verificado contra el código y, si difiere, gana el código.

## Visión general

```mermaid
flowchart TB
  A[Band 10 Android] -->|BLE| M[App RN Android]
  B[Band 10 iOS] -->|BLE| I[App RN iOS]
  M --> S1[(SQLite + outbox)]
  I --> S2[(SQLite + outbox)]
  S1 -->|HTTPS batch ~2h| API[NestJS REST /v1]
  S2 -->|HTTPS batch ~2h| API
  API --> DB[(PostgreSQL 17)]
  W[React + Vite] -->|HTTPS| API
  AUTH[Proveedor Auth] -->|identidad verificada| API
```

Monolito modular. Capas: dominio y contratos → casos de uso → puertos/adaptadores → infraestructura. Solo se abstraen los puntos reales de variación: dispositivo, repositorio, auth, reloj y transporte.

## Monorepo (Fase 1)

```
apps/
├── mobile/        # UI, navegación, transporte BLE nativo, SQLite, outbox
├── api/           # NestJS: HTTP, auth, casos de uso, repositorios TypeORM
└── web/           # React + Vite
packages/
├── contracts/     # schemas, tipos wire, unidades, contratos de API (sin dependencias de Node)
├── protocols/     # codecs y state machine Huawei puros (bytes in/out, sin RN ni DB)
├── algorithms/    # cálculos deterministas y versionados
└── simulator/     # generador determinista + replay de fixtures sanitizados
infra/
├── db/migrations/ # SQL canónico versionado: única fuente del esquema
├── db/seeds/      # solo datos sintéticos
└── aws/           # IaC (Fase 5, solo con autorización)
```

## Piezas clave

- **BLE**: `BleTransport` (nativo por plataforma) desacoplado de `WearableAdapter` (Huawei sobre `packages/protocols`). Un solo dueño de la conexión por pulsera; operaciones GATT serializadas. Credencial de sesión BLE solo en Keychain/Keystore.
- **Offline-first**: observación + cursor persistidos atómicamente en SQLite; lotes inmutables en `outbox_batches` (`pending → in_flight → acked | retryable_error | blocked | dead_letter`).
- **Sync**: `POST /v1/sync/batches` idempotente: mismo `batchId` + payload → mismo ACK; mismo `batchId` con otro payload → 409. Lote all-or-nothing en una transacción. Revisiones: igual = noop, anterior no pisa a nueva.
- **Ownership**: el actor sale del token verificado; cada `device` pertenece a un `user` y toda consulta filtra por dueño. Dos cuentas independientes; compartir entre pareja es opt-in posterior.
- **Backend stateless**: nada durable en memoria ni en disco del contenedor/Lambda; el estado vive en PostgreSQL.
- **Analytics**: resultados persistidos con `algorithm_version` + `input_digest`; recálculo bajo demanda de ventanas afectadas, sin cron.

## Qué NO vive acá

Requisitos, roadmap y gates → el maestro. Principios → `docs/constitution.md`. Decisiones → `docs/adr/`. Trabajo en curso → `openspec/changes/`.
