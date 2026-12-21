## 1. Trabajo

- [x] 1.1 Investigación: SpO2, estrés y entrenamientos en GB/Huawhoop y en las capacidades leídas (ver `design.md`)
- [x] 1.2 SpO2: `enableAutomaticSpo2` (`0x07/0x24`) con prueba, y botón "SpO2 automático" con confirmación en Diagnóstico (no se envió nada a la pulsera)
- [ ] 1.3 SpO2: activación enviada y aceptada (2026-12-20 22:05, con OK de Santiago); falta ver llegar las muestras automáticas y compararlas con la pulsera
- [ ] 1.4 Entrenamientos (solo lectura): cantidad y totales portados con prueba y leídos en Diagnóstico; la cantidad responde (0 en 7 días). Falta leer una caminata registrada en la pulsera y compararla
- [ ] 1.5 Estrés: portar `parseRri` con fixtures; probar si una medición manual llena `rrisqi_data.bin`; activación automática solo con OK de Santiago
  - `parseRri` portado (`stress.ts`, 2 tests). Diagnóstico pide `rrisqi_data.bin` (tipo 0x10, 7 días) solo lectura: el 20/12 a las 22:16 la pulsera lo rechazó con status 144001 (sin mediciones de estrés previas). Falta: medición manual y volver a pedirlo
- [ ] 1.6 Guardar y mostrar lo que haya, y registrar cada métrica en `DEVICE_CAPABILITIES.md`
