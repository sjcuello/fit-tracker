# ADR 0004 — App móvil: Expo (development build) y transporte BLE en Kotlin

- **Estado**: aceptado (2026-12-19, decisión de Santiago).
- **Contexto**: el maestro (§ stack) fija React Native/TypeScript con build nativa o Expo prebuild + development build (nunca Expo Go) y propone `react-native-ble-plx` como candidato para BLE, con la alternativa de un módulo Swift/Kotlin nativo si no resulta confiable. ADR 0003 pone el transporte BLE detrás del puerto `BleTransport` (`packages/protocols`), con Android primero. Versiones al 2026-12-19: Expo SDK 58 (`expo` 58.1.4), React Native 0.88.2, que corre solo con la arquitectura nueva.

## Opciones

1. **RN sin Expo** (`@react-native-community/cli`): control total, pero cada actualización de RN se hace a mano sobre `android/`/`ios/`.
2. **Expo con development build y Continuous Native Generation**: `android/` e `ios/` se generan con `expo prebuild` desde `app.json` y config plugins; builds locales con `expo run:android`.

Para BLE:

- a. **`react-native-ble-plx` 3.5.1**: último release 2026-02-18; módulo del bridge viejo (`ReactContextBaseJavaModule`, sin `codegenConfig`) sobre RxAndroidBle 1.17 (RxJava 2). En RN 0.88 depende de la capa de interoperabilidad, y los datos cruzan como base64.
- b. **Módulo Expo local en Kotlin** (`apps/mobile/modules/`, Expo Modules API, ya incluida en `expo`): solo lo que el puerto necesita (scan, conectar, MTU, suscribirse a `FE02`, escribir en `FE01`, desconexión), con la cola GATT serializada en nativo.

## Decisión

Opción 2 con b. Expo SDK 58 con development build y prebuild local (sin EAS: nada se compila ni publica en la nube). El transporte BLE es un módulo Expo local en Kotlin que implementa `BleTransport`; en iOS será su equivalente en Swift (ADR 0003).

## Consecuencias

- `android/` e `ios/` no se versionan ni se editan a mano: la configuración nativa va en `app.json` y config plugins.
- Sin dependencia BLE de terceros: menos superficie, pero el manejo de GATT (cola, reconexión, errores de Android como el status 133) es código propio a mantener y probar con la pulsera.
- Las peculiaridades de la Band 10 (orden de notificaciones, MTU) quedan en un único lugar del lado nativo.
- Si el módulo propio resultara frágil, se reabre este ADR; ble-plx queda como alternativa si publica soporte de la arquitectura nueva.
