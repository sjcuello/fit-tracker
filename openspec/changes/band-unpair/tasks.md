## 1. App

- [x] 1.1 `unpairBand()` y `pairedBand()` en `band.ts`; `readPairedBand` falla igual que sin pulsera cuando falta la clave
- [x] 1.2 Tarjeta "Pulsera" en Ajustes con el botón y el diálogo de consecuencias

## 2. Verificación

- [x] 2.1 lint, typecheck, tests
- [x] 2.2 En el teléfono: cancelar no cambia nada (visto en el moto g84 el 2026-12-21: diálogo con las consecuencias, "Cancelar" y la pulsera sigue vinculada). Confirmado con OK de Santiago (21/12 11:35): Ajustes pasa a "No hay una pulsera vinculada. Se vincula desde Diagnóstico." Para volver a vincularla hay que resetear la pulsera
