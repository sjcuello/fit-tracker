## 1. Implementación

- [x] 1.1 Pedir la batería al final de cada lectura (`readPairedBand`), sin que su falla invalide la lectura; guardar porcentaje y hora en `local_settings` — en la misma sesión que la lectura, después de guardar los datos; si falla, lo anota en el registro en vivo
- [x] 1.2 Porcentaje a partir de la respuesta (nivel simple o el primero de los múltiples, como la Band 10) en una función pura con prueba — `batteryPercent` y `readBatteryPercent` en `packages/protocols`, probadas con los vectores de Gadgetbridge (nivel simple 80, múltiple 100); un valor mayor a 100 no es un porcentaje
- [x] 1.3 Hoy: "Pulsera: N % · a las HH:MM" (con fecha si es de otro día), aviso por debajo del 20 % — píldora debajo del estado, en rojo de advertencia por debajo del 20 %

## 2. Verificación

- [x] 2.1 `pnpm lint`, typecheck, `pnpm test` — lint y typecheck sin errores; 201 pruebas (protocols 120)
- [x] 2.2 Moto g84: el valor de Hoy coincide con el de la pulsera — 2026-12-20 16:58: Hoy "Pulsera: 62 % · a las 16:58" y la pantalla de la pulsera 62 %; la lectura y el envío siguieron bien. El diagnóstico no se comparó: lee la misma respuesta con el mismo parser
