## Why

La Band 10 no muestra el clima: se lo mandaba Huawei Health, que no usamos (modo exclusivo, Fase 0). Santiago lo pidió el 21/12. Gadgetbridge y Huawhoop ya lo mandan a pulseras Huawei, y Huawhoop lo probó en una Band 10.

## What Changes

- La app toma la ubicación aproximada por GPS al abrirse, y también con el botón "Actualizar ubicación". La guarda redondeada a unos 1 km. No hay ubicación en segundo plano.
- Cada 30 min, dentro de la tarea de segundo plano que ya se conecta a la pulsera, la app pide el pronóstico a Open-Meteo (gratis, sin cuenta) y se lo manda a la pulsera: estado actual, 24 h y 8 días.
- Ajustes muestra el crédito "Datos del clima: Open-Meteo.com" (CC BY 4.0) y la hora del último envío.
- Escribe en la pulsera: el clima y la unidad °C. No se manda la ubicación GPS a la pulsera.

## Capabilities

### New Capabilities
- `band-weather`: el clima de Open-Meteo en la pulsera, con la ubicación aproximada del teléfono.

### Modified Capabilities
- Ninguna.

## Impact

- Código:
  - `packages/protocols`: paquetes de clima del servicio `0x0F`, portados de Gadgetbridge (AGPL).
  - `apps/mobile`: ubicación, consulta a Open-Meteo, segundo plano y Ajustes.
  - `docs/third-party.md`, `docs/DEVICE_CAPABILITIES.md`.
- **Dependencia nueva:** `expo-location`, autorizada por Santiago al pedir la opción B el 21/12.
- **Terceros:** Open-Meteo recibe la ubicación redondeada. No recibe datos de salud ni la identidad.
- **Escrituras en la pulsera:** necesitan el OK de Santiago antes de la primera prueba física.
