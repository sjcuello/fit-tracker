## 1. Qué manda la pulsera durante un ejercicio

- [x] 1.1 Investigación: Gadgetbridge no tiene ejercicio en vivo para Huawei; solo entrenamientos terminados y FC en tiempo real a pedido
- [x] 1.2 Registro: con la conexión permanente, anotar en vivo las primeras 3 veces de cada mensaje nuevo de la pulsera (servicio/comando y contenido), sin contar música (`25/*`) ni clima (`0f/04`)
- [x] 1.3 Prueba física (2026-12-29 11:59–12:20, conexión sostenida, ejercicio "Otro" en la pulsera, pausado a los 2:51): la pulsera no mandó nada con tiempo, calorías, FC ni tipo de ejercicio. Mensajes propios en 20 min: `01/10` (lista de servicios, al conectar), `01/38` (permiso), `01/3d` `01:02` a las 12:05:41 (estado de uso, `WearStatus` en Gadgetbridge) y `07/0f` `01:08 02:00000000` a las 12:19:13 (aviso de datos de actividad nuevos, sin interpretar en Gadgetbridge). Falta confirmar con Santiago si esas horas coinciden con el inicio y el fin del ejercicio. Gadgetbridge tampoco tiene FC en vivo: `0x07/0x1c` solo pone la medición automática en modo continuo
- [ ] 1.4 Decidir con Santiago según 1.3

## 2. Notificación del ejercicio en curso

- [ ] 2.1 A definir después de 1.4
