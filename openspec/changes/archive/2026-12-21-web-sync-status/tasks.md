## 1. Implementación

- [x] 1.1 `syncStatus` en `api.ts`
- [x] 1.2 `syncLines` en `sync.ts`, con prueba (ausente, zona local, atraso)
- [x] 1.3 `SyncSection` en el dashboard

## 2. Verificación

- [x] 2.1 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `openspec validate web-sync-status`
- [x] 2.2 Web (Playwright) con Alice y datos simulados, contra la API del worktree y una base descartable: la sección muestra subida, lotes y fechas por fuente
