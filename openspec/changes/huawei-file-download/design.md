## Decisiones

- **Pedidos de bloque y cierre sin esperar respuesta**: GB los registra como peticiones con respuesta pero el flujo nunca depende de ella; el avance lo marcan los chunks `0x05`. Así funciona confirme o no la pulsera; una confirmación tardía va a `onUnsolicited` y se ignora.
- **Timeout por chunk** = `timeout` de `0x2C/0x03` en segundos (unidad sin confirmar upstream), 10 s si viene 0.
- **Offset verificado**: GB concatena sin mirar el offset del chunk. Acá un offset distinto de lo recibido aborta (mejor fallar que corromper el archivo). Supuesto sin verificar: el offset es absoluto en el archivo; si la Band 10 lo usa relativo al bloque, se ajusta en una línea.
- **Estado `0x7F`**: 100000 es OK aunque vengan metadatos (Huawhoop); cualquier otro valor es error. Tamaño `0xFFFFFFFF` es error; tamaño 0 es archivo vacío (se cierra igual).
- **Cierre con estado 1** siempre: la verificación SHA-256 (estado 2) de GB solo aplica a archivos que empuja la pulsera.
