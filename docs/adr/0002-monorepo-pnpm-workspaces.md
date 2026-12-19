# ADR 0002 — Monorepo con pnpm workspaces, sin Turborepo por ahora

- **Estado**: aceptado (2026-12-19). Santiago confirmó el monorepo.
- **Contexto**: el maestro §3.2–§3.3 pide un monorepo pnpm con `apps/` y `packages/`, y deja Turborepo como opcional ("o pnpm scripts si Turbo no agrega valor; documentar").

## Opciones

1. pnpm workspaces + scripts recursivos (`pnpm -r`, `--filter`).
2. pnpm workspaces + Turborepo (cache de tareas y grafo de dependencias).
3. Nx: más framework del que se necesita para tres apps y cuatro paquetes.

## Decisión

Opción 1. La raíz ya existe (`package.json`, `pnpm-workspace.yaml` con `apps/*` y `packages/*`) y por ahora solo contiene OpenSpec. Turborepo se agrega cuando un build o test completo sea perceptiblemente lento o cuando CI necesite cache; agregarlo después no cambia la estructura.

## Consecuencias

- Sin cache de tareas: cada `pnpm -r test` corre todo.
- Expo/Metro en un monorepo pnpm necesita configuración explícita (resolución de symlinks); se valida en la Fase 1 junto con el ADR de workflow RN.
