## Why

Tras el bind con nuestra app la pulsera autentica pero sigue en la pantalla de enlazar y reporta 0 pasos y 0 minutos. Huawhoop documenta que en la Band 10 la configuración post-auth de Gadgetbridge es necesaria para un estado conectado estable; sin ella no hay datos.

## What Changes

- `setupDevice`: información de producto (lectura), hora y huso, cuenta extendida sin cuenta, ajustes relacionados, aceptación de acuerdos, capacidades inversas, estado de configuración (dispositivo principal), estado de uso y de conexión, en el orden de GB y solo si la pulsera declara cada comando o capacidad.
- Un paso rechazado o fallido se informa y no corta los siguientes.
- Botón "Configuración inicial" en la pantalla de diagnóstico, con confirmación.
- Fuera de alcance: perfil de usuario (falta que Santiago pase los valores), TruSleep, no molestar, notificaciones, idioma, metas; cualquier reset o firmware.

Reutilización: GB `b7bbf2c3b` `DeviceConfig` (`TimeRequest`, `SettingRelated`, `AcceptAgreement`, `ConnectStatusRequest`, `WearStatus`, `SetUpDeviceStatusRequest`, `ReverseCapabilities`), `AccountRelated.SendExtendedAccountToDevice`, `HuaweiUtil.getTimeAndZoneId`, cola de init de `HuaweiSupportProvider`; gates de `HuaweiState`. Huawhoop: solo `FINDINGS.md`.

Hardware: escrituras de configuración aprobadas por Santiago el 2026-12-19.

## Capabilities

### New Capabilities

- `huawei-device-setup`: configuración inicial de la pulsera después de autenticar.

### Modified Capabilities

(ninguna)

## Impact

- `packages/protocols/src/huawei/device-setup.ts` y su test; `apps/mobile/App.tsx`.
- Sin dependencias nuevas.
