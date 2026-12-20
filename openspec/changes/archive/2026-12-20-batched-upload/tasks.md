## 1. Implementación

- [x] 1.1 `UPLOAD_EVERY_MS` (1 h, con comentario `ponytail:`) y función pura `uploadDue` en `packages/storage/src/background-run.ts`; prueba `node:test` en `background-run.test.ts` (nunca envió, antes y después del intervalo, reloj hacia atrás)
- [x] 1.2 `syncDay` guarda `sync.lastSentAt` en `local_settings` solo cuando el envío termina bien; `nextUpload` y `batched` en `apps/mobile/syncDay.ts` (`time` se mueve ahí)
- [x] 1.3 Segundo plano: lee siempre; si no toca enviar, la corrida dice "Envío: se agrupa, el próximo a las HH:MM"
- [x] 1.4 Hoy: la lectura al abrir/volver agrupa el envío; "Actualizar", tirar para actualizar y "Enviar" envían enseguida (tirar es un gesto explícito: decisión de la sesión principal al revisar)
- [x] 1.5 Ajustes → Segundo plano: "Lee cada 15 min o más; sube cada 1 h, con red; próximo envío HH:MM"

## 2. Verificación

- [x] 2.1 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `openspec validate batched-upload`
- [x] 2.2 moto g84: el segundo plano lee y no envía antes de 1 h; Enviar y Actualizar envían enseguida — 2026-12-20, con la pulsera puesta: "Actualizar" a las 20:21 envió ("1 lote confirmado"); la tarea forzada a las 20:23 leyó y dejó "Envío: se agrupa, el próximo a las 21:21"; tirar para actualizar envió enseguida ("1 lote confirmado"); Ajustes dice "sube cada 1 h, con red; próximo envío 21:21". La lectura al abrir no se vio agrupando (no tocaba leer: la última tenía menos de 15 min)
