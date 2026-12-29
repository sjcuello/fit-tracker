## Why

Hoy la pulsera se lee y se envía solo al tocar "Actualizar". Es el paso 2 de 3 del segundo plano (maestro §6 y §15, Fase 2: "historial backlog; probar background 24 h"). `band-catch-up` ya recupera lo atrasado: falta que algo lo dispare solo.

## What Changes

- Una tarea periódica diferible (WorkManager en Android, maestro §6) que hace lo mismo que "Actualizar": lee desde la última vez y, si hay sesión, envía.
- Activarla y desactivarla desde "Mis datos", apagada por defecto; la pantalla muestra la última corrida y su resultado.
- Fuera de alcance: conexión permanente (foreground service `connectedDevice` o CompanionDeviceManager), Wi-Fi/HTTPS (`docs/research/2026-12-20-https-wifi.md`), iOS (ADR 0003), escrituras nuevas en la pulsera.

Reutilización: `readPairedBand` y `syncDevice`, sin cambios de protocolo.

## Capabilities

### New Capabilities

- `band-background`: lectura y envío periódicos sin abrir la app.

### Modified Capabilities

- Ninguna: "Actualizar" sigue igual.

## Impact

- `apps/mobile` (`band.ts`, `DayScreen.tsx`, un archivo nuevo para la tarea).
- **Dependencia nueva, pendiente de autorización de Santiago** (ver `design.md`). Sin migraciones.
