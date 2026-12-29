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
