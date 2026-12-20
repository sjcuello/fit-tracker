## 1. Implementación

- [x] 1.1 `readableError` pura en `packages/storage/src/readable-error.ts`, exportada desde `index.ts`
- [x] 1.2 Usarla en "Mis datos" (errores de "Actualizar" y "Enviar", sueño sin leer) y en el detalle de `backgroundRun`
- [x] 1.3 Prueba con `node --test` de cada caso: GATT 133, timeout, mensajes ya legibles, desconocido
- [x] 1.4 La pantalla de diagnóstico (`App.tsx`) sin cambios: sigue mostrando el error crudo
- [x] 1.5 El timeout de un pedido ya conectado (`No reply to 0x…/0x… in N ms`, de `HuaweiLink`) da la misma frase que el de conexión; visto crudo en el segundo plano el 2026-12-20

## 2. Verificación

- [x] 2.1 `pnpm lint`, `pnpm -r typecheck`, `pnpm test`
- [x] 2.2 Moto g84: con la pulsera lejos, "Actualizar" muestra la frase legible — 2026-12-20, con la pulsera lejos: la última corrida en segundo plano mostró en Ajustes "No se pudo conectar con la pulsera. Acercala al teléfono y probá de nuevo." (GATT 133). Fue el segundo plano y no "Actualizar", pero los dos pasan por `readableError`
