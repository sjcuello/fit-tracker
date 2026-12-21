## 1. Implementación

- [x] 1.1 Información del producto en cada lectura; firmware y capacidades en `local_devices` (`upsertDevice` conserva lo conocido, con prueba)
- [x] 1.2 Tarjeta "Pulsera": batería, última lectura, firmware, capacidades y "Leer ahora"

## 2. Verificación

- [x] 2.1 lint, typecheck, tests (storage 64)
- [x] 2.2 Moto g84, 2026-12-21 11:07: "Leer ahora" mostró batería 55 %, firmware 5.0.0.167(C00M07) (el mismo de `DEVICE_CAPABILITIES.md`) y 26 servicios, 102 comandos
