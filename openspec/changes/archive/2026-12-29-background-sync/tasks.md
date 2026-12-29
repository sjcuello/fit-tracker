## 0. Decisión

- [x] 0.1 Opción A (`expo-background-task` `~58.0.15` y `expo-task-manager` `~58.0.16`), instalación autorizada por Santiago

## 1. Implementación

- [x] 1.1 Tarea periódica que llama a la lectura y el envío existentes, con permisos comprobados sin diálogo
- [x] 1.2 Encender/apagar y última corrida en "Mis datos"
- [x] 1.3 Pruebas de la lógica de la corrida (`backgroundRun` en `packages/storage`: ok, sin permiso, pulsera lejos, sin enviar, envío fallido, nunca tira)

## 2. Verificación

- [x] 2.1 `pnpm lint`, `pnpm typecheck`, `pnpm test`
- [x] 2.2 Emulador (Android 16, sin pulsera): encender registra el trabajo en WorkManager; forzado con la app en primer plano se saltea; con la app en el fondo registra "Falta el permiso de Bluetooth" sin diálogo; con el permiso y la app cerrada a la fuerza corre sin interfaz y registra "Todavía no hay una pulsera vinculada"; apagar borra el trabajo y "Actualizar" sigue igual
- [x] 2.5 Moto g84 con la pulsera (2026-12-20), app en el fondo, corrida forzada: leyó 2 minutos y envió 1 lote, sin duplicados en PostgreSQL. Otra corrida forzada no conectó (timeout de 10 s), lo registró sin perder nada y "Actualizar" leyó enseguida. La última corrida se ve al volver a la app, sin salir de la pantalla
- [x] 2.3 Moto g84: 24 h con la tarea encendida, corridas registradas, batería antes y después, sin duplicados en PostgreSQL. **Después del despliegue** (decisión de Santiago, 2026-12-20: no dejar la Mac prendida un día entero). Hecho 2026-12-28 12:50 → 29/12 09:34 (~21 h, más de 18 h según Santiago, con Railway): lecturas cada 15–20 min de día; de noche Android las frenó de 01:32 a 08:26 y la de 08:26 recuperó esas horas; 0 minutos duplicados en Railway. Batería sin medir (no se anotó antes y después)
- [x] 2.4 Moto g84 (2026-12-20): con una corrida forzada en curso, "Actualizar" respondió "La pulsera ya se está usando" sin abrir otra conexión; la corrida terminó bien (14 minutos, 1 lote) y se cerró una sola conexión. La tarea corrió en el mismo runtime de JS que la app, que estaba viva en el fondo
