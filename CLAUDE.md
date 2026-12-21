# fit-tracker

Plataforma personal (no comercial) de salud y actividad para Santiago y Meli: app móvil React Native (Android + iOS) que lee una **Huawei Band 10** por BLE, guarda offline-first en SQLite y sincroniza por lotes a un backend NestJS + PostgreSQL propio, con dashboard web React + Vite.

**Especificación principal: `docs/CLAUDE_CODE_HUAWEI_BAND_10_MASTER.md`** (el "maestro"). Objetivos, arquitectura, roadmap por fases con gates y criterios de aceptación viven ahí; este archivo solo resume reglas operativas y no lo reemplaza. Si algo de acá contradice al maestro, gana el maestro (y se corrige este archivo).

## Estado
Código de producto en curso: `packages/protocols` (codec y protocolo Huawei), `packages/storage` (persistencia local y outbox, ADR 0005 y 0006), `packages/contracts` (contrato de sincronización, ADR 0006), `packages/simulator` (datos sintéticos), `apps/api` (NestJS + PostgreSQL local, ADR 0007), `apps/web` (React + Vite, ADR 0008) y `apps/mobile` (Expo SDK 58 con development build, ADR 0004). El resto del stack se crea en la Fase 1 (maestro §15): **no afirmar que un comando, paquete o carpeta existe sin verificarlo**. Estado de cada fase y su gate: `docs/PROGRESS.md` (se crea en la Fase 0).

## Dónde vive cada cosa
| Qué | Dónde |
|---|---|
| Visión, requisitos, roadmap, gates | `docs/CLAUDE_CODE_HUAWEI_BAND_10_MASTER.md` |
| Principios innegociables | `docs/constitution.md` |
| Estado por fase/gate (lo pide el maestro §0) | `docs/PROGRESS.md` |
| Decisiones de arquitectura transversales | `docs/adr/NNNN-<tema>.md` (contexto, opciones, decisión, consecuencias) |
| Capacidades reales de la Band 10 (pruebas propias) | `docs/DEVICE_CAPABILITIES.md` |
| Inventario de soluciones comunitarias | `docs/REUSE_MATRIX.md`, procedencia/licencias en `docs/third-party.md` |
| Unidades de trabajo implementables | OpenSpec: `openspec/changes/<NNN-nombre>/` (`/opsx:propose`) |

**Cómo se combinan**: el maestro fija fases; cada entregable verificable de una fase es un change de OpenSpec que cita la fase (`Fase N`, sección del maestro). Una decisión que trasciende un change va a un ADR y el `design.md` del change lo referencia en vez de repetirlo. Al cerrar un change, actualizar `docs/PROGRESS.md`.

## Arquitectura objetivo (maestro §3)
```
apps/        mobile (RN + BLE + SQLite + outbox) · api (NestJS) · web (React + Vite)
packages/    contracts · protocols (codecs Huawei puros) · algorithms · simulator
infra/       db/migrations (SQL canónico, única fuente) · db/seeds (solo sintéticos) · aws/
docs/        adr/ y documentos vivos
```
Monolito modular; dominio puro sin imports de RN/TypeORM/AWS. **Android primero**: lo dependiente de plataforma va detrás de un puerto (adaptador Android ahora, iOS después; ADR 0003). Detalle en `ARCHITECTURE.md`.

## Trampas que fallan en silencio
- **Ausente ≠ 0**: métrica no soportada o faltante se guarda/muestra como ausente (`null`/`unavailable`), nunca como cero ni interpolada.
- **Evidencia física**: que Gadgetbridge/Huawhoop lo implemente, que un test con mocks pase o que el sensor exista NO prueba que nuestra Band 10/firmware lo soporte. Estados de `DEVICE_CAPABILITIES.md`: `unknown`, `supported`, `unsupported`, `experimental`, `failed_on_current_firmware`, `not_tested_on_platform`.
- **Tiempo**: UTC en persistencia (`timestamptz`), conservar `recordedAt`/`receivedAt`/`ingestedAt` por separado, zona IANA `America/Argentina/Cordoba`; sueño se asocia a la fecha de despertar.
- **Pasos/calorías**: distinguir acumulado vs delta; nunca sumar acumulados. Media de medias sin ponderar es incorrecta.
- **Identidad**: el actor sale del token verificado, nunca de un `userId` del cliente. Ownership verificado en cada acceso (tests de IDOR A vs B).
- **Migraciones**: SQL canónico en `infra/db/migrations`, `synchronize=false`, un solo runner por entorno, nunca al arrancar una Lambda.

## Nunca sin autorización explícita de Santiago
Conectar/escribir a la pulsera más allá de lecturas no destructivas, resetearla o actualizar firmware, instalar en iPhone, usar credenciales reales, crear recursos AWS, desplegar, enviar datos de salud o claves a terceros, hacer commits/pushes. No inventar resultados de pruebas físicas: lo no probado queda `blocked/unverified`.

## Convenciones
- Código e identificadores en **inglés**; docs, ADRs y artefactos de OpenSpec en **español**.
- Conventional Commits (`<type>(<scope>): <subject>`), ver `CONTRIBUTING.md`.
- pnpm como package manager. TypeScript strict.
- Reutilizar antes de desarrollar (maestro §2.1): usar tal cual → adaptar/portar → implementar solo el gap, registrado en `REUSE_MATRIX.md`. Copias de referencia de repos comunitarios en `.research/` (gitignoreado), nunca dentro del producto.
- SDD con **OpenSpec** (`@fission-ai/openspec`): `/opsx:propose`, `/opsx:explore`, `/opsx:apply`, `/opsx:update`, `/opsx:sync`, `/opsx:archive`. Guía por operación en `openspec/config.yaml`. Antes de escribir código backend, invocar `.agents/skills/nodejs-backend-patterns` o `nodejs-best-practices`.
- Los atajos diferidos a propósito se marcan con un comentario `ponytail:` en el punto exacto del código (cosechables con `/ponytail-debt`).

## Herramientas de agente
**CodeGraph**: índice local en `.codegraph/` (gitignoreado). `codegraph_explore` antes que grep/read para ubicar código y ver el impacto antes de editar; no releer con `cat` lo que ya devolvió. Si falta el índice, el agente puede correr `codegraph init`. Dos límites: puede inventar llamadas entre paquetes con funciones del mismo nombre, y marca sin tests lo que se prueba por HTTP.

**Ponytail**: antes de escribir código, recorrer su escalera (¿hace falta?, ¿ya existe en el repo?, ¿lo resuelve la stdlib o una dependencia instalada?); al cerrar un change, `/ponytail-review`.

**Una change para cada tarea**: todo trabajo, aunque sea chico o lo haga un subagente, empieza con su change en `openspec/changes/<nombre>/` (decisiones, verificación y pendientes quedan ahí, no solo en el chat). Se archiva después de que Santiago commitea.

**Subagentes en worktree**: el worktree puede arrancar en un commit viejo; el brief pide primero `git switch --detach main`. Para integrar: `git -C <wt> add -N . && git -C <wt> diff > patch && git -C <wt> reset -q`, y en main `git apply patch` (sin `--3way`, que stagea). Después `git worktree remove --force <wt>` y borrar su rama `worktree-agent-*`. Mientras exista un worktree en `.claude/worktrees`, `pnpm lint` falla (no tiene `node_modules`).

**Teléfono y emulador**: Santiago deja que el agente maneje el moto g84 por adb (comandos en el README). Si no está conectado, el emulador sirve para lo que no necesita la pulsera; lo que necesita la Band 10 o la base cifrada real queda `blocked/unverified`, y una prueba en el emulador no cuenta como prueba en el teléfono.

**Entidades y migraciones**: el contenedor `api` recompila al guardar, así que una columna nueva en una entidad sin su migración aplicada da 500 en toda la API de desarrollo (también al segundo plano del teléfono). Correr la migración necesita el OK de Santiago; hasta tenerlo, la columna no entra al árbol de trabajo de main, o va en una tabla nueva que el resto de la API no lee.

## Comandos de la API local
`docker compose up -d --build` levanta PostgreSQL, API y web (con recarga al guardar); una base nueva necesita `pnpm db:migrate:local` y `pnpm db:seed:local`. Web en `http://127.0.0.1:5173`, OpenAPI en `http://127.0.0.1:3000/docs`. Config en `apps/api/.env` (copiar `.env.example`). `pnpm simulate alice --days 7` carga datos sintéticos. `pnpm user:create <usuario> "<nombre>"` crea una cuenta con contraseña (ADR 0009; la contraseña la escribe Santiago). `pnpm token:dev alice` da un token de 1 hora (después de compilar). Sin contenedores para la API y la web: `pnpm db:up` y `pnpm --filter @fit-tracker/api start` / `@fit-tracker/web start`. `pnpm lint` revisa todo el monorepo. Los flujos y pruebas de uso de la web se recorren con el **MCP de Playwright**, no con `@playwright/test`. `pnpm test` no necesita Docker; `pnpm test:integration` sí. Nunca `docker compose down -v`: borra la base. `pnpm db:backup:local` copia la base a `backups/` (fuera de git) y `pnpm db:restore:check` comprueba la última copia en un PostgreSQL descartable.

## Definition of Done (maestro §16)
Compila, lint/typecheck y tests pertinentes corridos con su salida real; sin secretos/PII en git; docs/migraciones actualizados; hardware probado físicamente o marcado `blocked/unverified`; funciona local sin AWS. Reporte final: qué se implementó, archivos, cómo correrlo, qué se verificó y qué no, bloqueos y próximo paso. **Al cerrar cada paso, dar el mensaje de commit listo (Conventional Commits, en español, sin atribución de IA), sin commitear**: Santiago revisa, stagea y commitea.
