## 1. Trabajo

- [x] 1.1 Investigación: SpO2, estrés y entrenamientos en GB/Huawhoop y en las capacidades leídas (ver `design.md`)
- [x] 1.2 SpO2: `enableAutomaticSpo2` (`0x07/0x24`) con prueba, y botón "SpO2 automático" con confirmación en Diagnóstico (no se envió nada a la pulsera)
- [ ] 1.3 SpO2: activación enviada y aceptada (2026-12-20 22:05, con OK de Santiago); las muestras automáticas llegan: en PostgreSQL local, 12 minutos reales con SpO2 entre el 20/12 10:29 y el 21/12 00:10, cada ~10 min desde las 22:07, valores 95–99 %. Falta compararlas con la pantalla de la pulsera
- [ ] 1.4 Entrenamientos (solo lectura): cantidad y totales portados con prueba y leídos en Diagnóstico. El 21/12 se leyó el entrenamiento #4 (22:41–22:55, 797 s, 441 pasos, 280 m, FC 76–108), queda `experimental`: falta un entrenamiento con su pantalla de resumen anotada para confirmar las unidades (calorías). **22/12, levantamiento de pesas comparado:** calorías en kcal sin multiplicar (50 = 50), duración y FC mín/máx coinciden; la FC promedio y "movimiento" de la pantalla no vienen en los totales. Falta: la unidad de la distancia (un entrenamiento con distancia)
- [x] 1.5 Estrés: resuelto en `stress-calibration` (archivado): calibración desde la app, mediciones automáticas cada ~30 min en `rrisqi_data.bin`, coinciden con la pulsera; `supported`
- [x] 1.6 Guardar y mostrar lo que haya: estrés (`stress-storage`), SpO2 (`spo2-day`) y entrenamientos (`workout-screens`, sin calorías ni distancia hasta 1.4). Cada métrica registrada en `DEVICE_CAPABILITIES.md` con su estado
