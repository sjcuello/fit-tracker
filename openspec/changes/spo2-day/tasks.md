## 1. Implementación

- [x] 1.1 `readHours` con `spo2Count`, `spo2Min` y `spo2Max`, con prueba
- [x] 1.2 App: tarjeta "SpO2" en Hoy
- [x] 1.3 Web: tarjeta "SpO2" en Día, desde `timeseries(metric=spo2)`

## 2. Verificación

- [x] 2.1 Web con Playwright sobre datos sintéticos (Alice, Simulator 1): 18/12 "94 – 98 %, 13 mediciones"; 20/12, con datos pero sin SpO2, "— Sin datos"
- [ ] 2.2 Moto g84: "Leer ahora" con la pulsera real y ver la tarjeta con valores reales. **blocked/unverified** (21/12): app instalada, pero el teléfono estaba bloqueado con PIN
