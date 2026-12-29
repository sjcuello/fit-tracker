## 1. Qué manda la pulsera durante un ejercicio

- [x] 1.1 Investigación: Gadgetbridge no tiene ejercicio en vivo para Huawei; solo entrenamientos terminados y FC en tiempo real a pedido
- [x] 1.2 Registro: con la conexión permanente, anotar en vivo las primeras 3 veces de cada mensaje nuevo de la pulsera (servicio/comando y contenido), sin contar música (`25/*`) ni clima (`0f/04`)
- [x] 1.3 Prueba física (2026-12-29 11:59–12:20, conexión sostenida, ejercicio "Otro" en la pulsera, pausado a los 2:51): la pulsera no mandó nada con tiempo, calorías, FC ni tipo de ejercicio. Mensajes propios en 20 min: `01/10` (lista de servicios, al conectar), `01/38` (permiso), `01/3d` `01:02` a las 12:05:41 (estado de uso, `WearStatus` en Gadgetbridge) y `07/0f` `01:08 02:00000000` a las 12:19:13 (aviso de datos de actividad nuevos, sin interpretar en Gadgetbridge). Falta confirmar con Santiago si esas horas coinciden con el inicio y el fin del ejercicio. Gadgetbridge tampoco tiene FC en vivo: `0x07/0x1c` solo pone la medición automática en modo continuo
- [x] 1.4 Santiago eligió el aviso al terminar (2026-12-29): la pulsera no informa el ejercicio en curso. El ejercicio de la prueba duró ~10:05 (Santiago); la pulsera lo guardó con 10 min 7 s, así que el `07/0f` de las 12:19:13 cuadra con su final

## 2. Aviso de ejercicio terminado

- [x] 2.1 Con la conexión permanente, leer los entrenamientos al conectar y con cada `07/0f`; notificar una vez los terminados en los últimos 15 min: tipo, duración, kcal y FC mínima–máxima (lo que falte se dice "sin dato", nunca 0). Canal de Android `workouts`, con `expo-notifications` como las alertas del clima
- [x] 2.2 Verificado en el moto g84 (12:23): la notificación "Otro terminado · 10 min 7 s · 29 kcal · FC 65–88" quedó publicada (`dumpsys notification`)
- [ ] 2.3 Prueba física: ejercicio corto con el celular bloqueado; el aviso llega al terminar, sin abrir la app. Con la pantalla bloqueada el contenido se ve según el ajuste de Android de contenido sensible: la app no puede forzarlo (el canal pedido como público queda "sin cambio", -1000)
- [ ] 2.4 Lo avisado se recuerda solo en memoria: reiniciar la app dentro de los 15 min avisa de nuevo (visto al reinstalar). Aceptable mientras la conexión permanente es un prototipo

## 3. ¿La pulsera lista el ejercicio en curso? (2026-12-29)

- [x] 3.1 Sondeo cada 5 s de la lista de entrenamientos y los totales del día, solo lectura y sin guardar (12:41 y 12:43): funciona una y otra vez hasta que la pulsera pide el permiso `01/38`, ~25 s después de conectar; desde ahí rechaza todo (entrenamientos, música, clima) con 100004, se le conteste el permiso con estado 0, con 1 o no se le conteste. Ventanas de 1 h y 24 h dan igual
- [x] 3.2 El entrenamiento de la prueba figura de 12:05:40 a 12:19:12 (607 s, 29 kcal): `01/3d` (12:05:41) marca el inicio y `07/0f` (12:19:13) el final
- [x] 3.3 `01/10` es la pulsera pidiendo los datos del teléfono (`PhoneInfo`). Sin respuesta lo repite 3 veces; ahora se contesta como Gadgetbridge (incluida su versión de Huawei Salud 16.1.3.320) y la pulsera lo acepta (`7f:000186a0`). No cambió el rechazo posterior; falta ver si cambia la música
- [x] 3.4 (Resuelto en band-live-link 2.4d: con la configuración de Gadgetbridge en cada conexión la pulsera ya no rechaza a los 25 s; una lectura al minuto funcionó. `07/0f` vuelve a leer directo, sin reconectar.) Consecuencia para 2.1: la lectura que dispara `07/0f` en una conexión larga llega después de los 25 s y probablemente la rechace la pulsera; a las 12:23 funcionó porque fue la lectura al conectar. Verificar en 2.3; si falla, reconectar al recibir `07/0f`
- [x] 3.5 La lista no muestra un ejercicio antes de terminarlo: Santiago empezó uno a las 12:48 y la lectura de las 12:49:23 ("Reconectar y leer", dentro de los primeros 25 s) dio solo el #2 de 12:05–12:19; los totales del día tampoco cambiaron (116 pasos, 11 cal). En vivo solo hay inicio (`01/3d`) y fin (`07/0f`)

## 4. Ejercicio en curso con cronómetro

- [x] 4.1 Santiago eligió (2026-12-29) la notificación "Ejercicio en curso" con cronómetro que al terminar pasa a mostrar el resumen
- [x] 4.2 Nativo (`workoutNotification`, id 4022, canal `workouts`): con la hora de inicio, fija y con el cronómetro de Android (sin temporizador de JS); sin ella, el resumen la reemplaza y se puede descartar. Visible con la pantalla bloqueada (`VISIBILITY_PUBLIC` en la notificación, que Android sí respeta)
- [x] 4.3 Con la conexión permanente: `01/3d` con `01:02` muestra "Ejercicio en curso"; otro valor solo se anota. `07/0f` lee los entrenamientos y arma el resumen (en la 1.ª prueba reconectaba primero, por el rechazo de los 25 s; ya no hace falta). Reemplaza la lectura directa con `07/0f` de 2.1 (tarea 3.4)
- [ ] 4.4 Prueba física. 1.ª (2026-12-29, celular bloqueado, app en segundo plano): `01/3d` 13:06:10 → "Ejercicio en curso · Desde las 13:06" con cronómetro, visible bloqueado (Santiago); `07/0f` 13:14:24 → reconexión en 6 s → 13:14:31 "Otro terminado · 8 min 8 s · 22 kcal · FC 66–90" (Santiago lo vio; `dumpsys notification`). Van 2 de 2 `01/3d` al empezar un ejercicio. Falta: 1 o 2 repeticiones más, y sacarse/ponerse la pulsera sin ejercicio para ver si `01/3d` salta solo.
  Prueba original: ejercicio corto con el celular bloqueado y la app en segundo plano; aparece "en curso" con el cronómetro al empezar y el resumen al terminar. Repetir 2 o 3 veces para confirmar `01/3d` = inicio (podría saltar también al sacarse o ponerse la pulsera)

