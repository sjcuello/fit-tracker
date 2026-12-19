# ADR 0003 — Android primero, iOS por adaptadores

- **Estado**: aceptado (2026-12-19, decisión de Santiago).
- **Contexto**: el maestro pone el soporte multiplataforma como P0 (§1.3) y la Fase 3 (iOS real) a continuación de Android. Hoy solo hay un teléfono Android disponible para desarrollo y pruebas; el iPhone es de Meli y la segunda pulsera no está comprada.

## Opciones

1. Avanzar Android e iOS en paralelo, como sugiere el maestro.
2. **Android primero, con todo lo dependiente de plataforma detrás de puertos**, e iOS después agregando adaptadores.
3. Solo Android, sin preparar iOS: más rápido al principio, pero obliga a reescribir el núcleo cuando llegue iOS.

## Decisión

Opción 2. Puertos explícitos para lo que varía por plataforma: transporte BLE (`BleTransport`), almacenamiento seguro de claves, scheduler de background, cifrado nativo (`AesCipher`, ya existente en `packages/protocols`) y permisos. El núcleo (protocolo, dominio, SQLite/outbox, sync, contratos) no conoce la plataforma. Principio en `docs/constitution.md`.

## Consecuencias

- La Fase 3 (iOS) se posterga; los pasos de Fase 0 sobre iOS (signing, prueba mínima de discover/connect) quedan diferidos, no descartados.
- El riesgo principal de iOS (background y restauración de CoreBluetooth, maestro §6) se valida tarde: si obligara a cambiar el núcleo, se reabre este ADR.
- Cada puerto nace con una sola implementación (Android) y fakes para tests; se justifica porque la segunda implementación (iOS) está decidida, no es especulativa.
