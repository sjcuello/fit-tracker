## 1. Datos

- [x] 1.1 Migración `0007_minute_stress.sql` (aplicada en desarrollo con OK de Santiago, con backup previo) y migración 4 del teléfono
- [x] 1.2 `stressScore` en el contrato, la ingesta, `metric=stress` y la exportación
- [x] 1.3 `saveStressEntries` con prueba (minuto, revisión, no pisa los pasos, fuera de rango) y lectura del archivo en `readAndStore`

## 2. Pantallas

- [x] 2.1 Hoy: tarjeta "Estrés" (mínimo y máximo, mediciones)
- [x] 2.2 Web, Día: recuadro "Estrés"

## 3. Verificación

- [x] 3.1 lint, typecheck, tests (storage 63) e integración (76, con `metric=stress`)
- [x] 3.2 Moto g84, 2026-12-21 11:00: "Estrés 15–51, 19 mediciones" en Hoy después de leer la pulsera
- [x] 3.3 Web con Playwright: Alice con dos puntajes de prueba en el 20/12 mostró "22 – 47 · 2 mediciones" (después se volvieron a NULL); un día sin mediciones muestra "—"
- [x] 3.4 Estrés real en la API (21/12, por Tailscale): el día tiene 19 mediciones, 15–51, en PostgreSQL, igual que en el teléfono, y sin minutos duplicados. La tarjeta de la web se verificó con datos sintéticos; con la cuenta de Santiago no se entró (pide su contraseña)
