## 1. Implementación

- [x] 1.1 `readableError` pura en `packages/storage/src/readable-error.ts`, exportada desde `index.ts`
- [x] 1.2 Usarla en "Mis datos" (errores de "Actualizar" y "Enviar", sueño sin leer) y en el detalle de `backgroundRun`
- [x] 1.3 Prueba con `node --test` de cada caso: GATT 133, timeout, mensajes ya legibles, desconocido
- [x] 1.4 La pantalla de diagnóstico (`App.tsx`) sin cambios: sigue mostrando el error crudo

## 2. Verificación

- [x] 2.1 `pnpm lint`, `pnpm -r typecheck`, `pnpm test`
- [ ] 2.2 Moto g84: con la pulsera lejos, "Actualizar" muestra la frase legible (blocked/unverified: sin teléfono en este change)
