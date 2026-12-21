## 1. Implementación

- [x] 1.1 `readHours` con `spo2Count`, `spo2Min` y `spo2Max`, con prueba
- [x] 1.2 App: tarjeta "SpO2" en Hoy
- [x] 1.3 Web: tarjeta "SpO2" en Día, desde `timeseries(metric=spo2)`

## 2. Verificación

- [x] 2.1 Web con Playwright sobre datos sintéticos (Alice, Simulator 1): 18/12 "94 – 98 %, 13 mediciones"; 20/12, con datos pero sin SpO2, "— Sin datos"
- [x] 2.2 Moto g84 (21/12): después de "Actualizar", Hoy muestra "SpO2 95–99 %, 56 mediciones"; los mismos valores llegaron a PostgreSQL
