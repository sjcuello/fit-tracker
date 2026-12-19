# AGENTS.md — fit-tracker

## Proyecto
Plataforma personal de salud y actividad: Huawei Band 10 → app React Native (Android + iOS, BLE, SQLite offline-first) → NestJS REST → PostgreSQL 17, con dashboard React + Vite. Monorepo pnpm (Fase 1). Especificación principal: `docs/CLAUDE_CODE_HUAWEI_BAND_10_MASTER.md`. Estado por fase: `docs/PROGRESS.md`. Trabajo en curso: `openspec list` / `openspec/changes/`.

## Comandos
Todavía no existen: se crean en la Fase 1 (maestro §4.2). Objetivo: `pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm test:integration` · `pnpm test:e2e` · `docker compose up -d --build` · `pnpm db:migrate:local` · `pnpm db:seed:local`. Verificar en `package.json` antes de usarlos.

## Estilo y convenciones
- TypeScript strict, Node >=24, pnpm. Conventional Commits (`<type>(<scope>): <subject>`).
- Código e identificadores en inglés; docs, ADRs y artefactos de OpenSpec en español.
- Base de datos: `snake_case`, tablas en plural, `timestamptz` en UTC, migraciones SQL canónicas en `infra/db/migrations`.

## Reglas
- Leé `docs/constitution.md` (principios innegociables), `CLAUDE.md` (reglas operativas y trampas) y la spec OpenSpec activa antes de tocar código de dominio.
- El artefacto de spec lo genera OpenSpec (`/opsx:propose`, formato `### Requirement:`/`#### Scenario:` en `openspec/changes/<NNN>/specs/`): no uses la skill `spec-generator` acá, es para proyectos sin OpenSpec.
- Si existe `.codegraph/`, preferí `codegraph explore "<pregunta o símbolo>"` a grep/lectura de archivos sueltos.
- Antes de crear código NestJS/TypeORM/PostgreSQL, consultá las skills en `.agents/skills/` (`nodejs-backend-patterns`, `nodejs-best-practices`): no se cargan solas, hay que invocarlas.
- Ownership del lado del servidor (actor del token + verificación por registro), nunca solo en el cliente.
- Nada de hardware, iPhone, AWS, credenciales reales, commits ni deploys sin autorización explícita de Santiago. No inventar resultados de pruebas físicas.
- OpenSpec: `/opsx:propose|explore|apply|update|sync|archive` mapean a las skills en `.claude/skills/openspec-*/SKILL.md`: leer la que corresponda antes de ejecutar la operación.

## Al terminar cualquier tarea
- `pnpm lint && pnpm typecheck && pnpm test` (agregá `pnpm test:integration` si tocaste esquema o queries, contra el PostgreSQL real de Docker Compose, no en memoria). Actualizá `docs/PROGRESS.md` si cambió el estado de una fase.
