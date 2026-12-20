## Decisiones

- **Cada día depende solo de la semilla y la fecha**, nunca de la ventana pedida. Volver a cargar más tarde agrega lo nuevo y no duplica ni corrige lo anterior.
- **Genera las mismas estructuras que los parsers de la pulsera** y las guarda con las funciones de la app: ejercita el camino real en vez de insertar en PostgreSQL.
- **Un dispositivo sintético por usuario, semilla y firmware.** Si el generador cambia, la API responde 409 a esa semilla porque el contenido ya no coincide: se usa otra.
- **La URL es siempre loopback**, sin opción para cambiarla. Producción además rechaza los tokens de desarrollo.
- **Los valores son supuestos.** Ni los rangos ni la frecuencia de un dato por minuto describen a la Band 10.
