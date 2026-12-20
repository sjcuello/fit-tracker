## Why

ADR 0005 (aceptado 2026-12-19): lo leído de la pulsera tiene que sobrevivir a la app cerrada y al teléfono sin red (maestro §8, offline-first), cifrado en reposo y sin que el cursor de sincronización avance antes que los datos.

## What Changes

- Nuevo paquete `packages/storage`: puerto `SqlDatabase`, migraciones por `PRAGMA user_version`, esquema v1 (`local_devices`, `minute_metrics`, `sleep_sessions`, `sleep_segments`, `sync_cursors`, `outbox_batches`, `local_settings`) y repositorios para pasos/FC por minuto y noches de sueño.
- Adaptador `node:sqlite` para tests (sin dependencias) y adaptador `expo-sqlite` con SQLCipher en la app; clave aleatoria de 256 bits en el almacén seguro (Keystore).
- `android.allowBackup=false`.
- La pantalla de diagnóstico guarda lo que lee.
- Fuera de alcance: protocolo del outbox y contratos (ADR aparte), unidades de calorías/distancia (columnas `*_raw`), sesión de sueño en la fecha de despertar (maestro §7.1), iOS.

## Capabilities

### New Capabilities

- `local-storage`: persistencia local cifrada de métricas por minuto, sueño y cursores de sincronización.

### Modified Capabilities

(ninguna)

## Impact

- `packages/storage/` (nuevo), `apps/mobile/localDatabase.ts` (nuevo), `apps/mobile/App.tsx`, `apps/mobile/app.json`, `apps/mobile/package.json`.
- Dependencia nueva aprobada: `expo-sqlite ~58.0.19` con el plugin `useSQLCipher`.
