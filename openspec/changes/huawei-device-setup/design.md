## Decisiones

- **Solo el tramo que saca a la pulsera de la pantalla de enlazar**: lo que Huawhoop marca como necesario en la Band 10. El resto de la cola de GB (notificaciones, DND, metas, idioma…) cambia ajustes del usuario y queda para cuando haga falta.
- **Mismo gate que GB**: la hora siempre; cuenta extendida si están `0x1A/0x05` y `0x1A/0x06`; ajustes, acuerdos y estado de conexión por comando; capacidades inversas por la capacidad extendida 182; estado de configuración y de uso por la 109 (multi-dispositivo).
- **Sin cuenta Huawei**: la cuenta extendida va con un byte `0`, como GB sin cuenta configurada; nunca se manda la clave de cuenta.
- **`0x01/0x3E` sin esperar respuesta**: GB documenta que la pulsera no contesta; se escribe con `link.send`.
- **El huso viaja como hora y minuto** (hora + 128 si es negativo), como GB; el id de zona que GB calcula no se envía.
- **Valores fijos de GB**: versión de acuerdos `20230508-20230508-0-0` y bits de capacidades inversas `FD F7 33 FA 29 37` (Huawhoop manda los de una versión anterior de GB, `FD F7 73 7A`).
