## Why

Una auditoría encontró reglas y utilidades definidas más de una vez: el umbral de "día incompleto" (12 horas con FC) está escrito por separado en la web y en el almacenamiento del teléfono, el texto de un error se arma igual en ocho lugares, el diagnóstico de la app lee la batería a mano aunque `@fit-tracker/protocols` ya lo hace, la autoprueba cripto copia `fromHex`, y la barrera pública de protocolos exporta nombres que nadie de afuera usa. Dos copias de una regla terminan divergiendo en silencio. Es limpieza del maestro §16 (calidad del código), sin cambio de comportamiento.

## What Changes

- `@fit-tracker/contracts` define `INCOMPLETE_DAY_HOURS` (12); la web (`period.ts`) y el almacenamiento (`coverage.ts`) lo importan en vez de sus constantes propias.
- `@fit-tracker/storage` exporta `errorText` (el texto de cualquier cosa lanzada); `readableError`, `band-reading.ts` y la app móvil (`App.tsx`, `Root.tsx`, `DayScreen.tsx`, `Login.tsx`, `Settings.tsx`, `band.ts`) lo usan. Protocolos conserva su copia: no puede depender de storage.
- El diagnóstico de la app (`App.tsx`) lee la batería con `readBatteryPercent` de protocolos. Sigue diciendo "Batería: N %" o "?".
- La barrera de protocolos exporta `fromHex` y la autoprueba cripto deja su copia. Las copias de `toHex` quedan: la de protocolos da mayúsculas (la clave del PIN depende de eso) y las otras minúsculas (UUID, clave de SQLCipher, vectores de la autoprueba).
- La barrera de protocolos deja de exportar 36 nombres que ni otro paquete ni las pruebas importan; siguen exportados desde su archivo.
- Fuera de alcance: cambiar textos, umbrales o formatos; la copia de protocolos del texto de error.

## Capabilities

### New Capabilities

- `cleanup-duplicates`: cada regla o utilidad compartida tiene una sola definición.

### Modified Capabilities

Ninguna: el comportamiento no cambia.

## Impact

- `packages/contracts/src/daily.ts`, `packages/storage/src/{coverage,readable-error,band-reading}.ts`, `apps/web/src/period.ts`.
- `packages/protocols/src/huawei/index.ts`.
- `apps/mobile/{App,Root,DayScreen,Login,Settings}.tsx`, `apps/mobile/band.ts`, `apps/mobile/modules/huawei-ble/cryptoSelfTest.ts`.
