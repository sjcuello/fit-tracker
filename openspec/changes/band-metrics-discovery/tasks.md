## 1. Trabajo

- [x] 1.1 Investigación: SpO2, estrés y entrenamientos en GB/Huawhoop y en las capacidades leídas (ver `design.md`)
- [x] 1.2 SpO2: `enableAutomaticSpo2` (`0x07/0x24`) con prueba, y botón "SpO2 automático" con confirmación en Diagnóstico (no se envió nada a la pulsera)
- [ ] 1.3 SpO2: enviar la activación (escritura, **con OK de Santiago**) y comparar una medición de la pulsera con los registros por minuto
- [ ] 1.4 Entrenamientos (solo lectura): portar cantidad y totales del servicio `0x17`, registrar una caminata en la pulsera y leerla
- [ ] 1.5 Estrés: portar `parseRri` con fixtures; probar si una medición manual llena `rrisqi_data.bin`; activación automática solo con OK de Santiago
- [ ] 1.6 Guardar y mostrar lo que haya, y registrar cada métrica en `DEVICE_CAPABILITIES.md`
