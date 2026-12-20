## Decisiones

- **Más estricto que upstream donde upstream rompe**: GB tira `BufferUnderflowException` con un detalle truncado y comprueba `length % 4` en las etapas aunque cada registro mide 8 bytes; acá ambos son un error `MALFORMED_SEQUENCE`. Con una versión de datos distinta de 1, GB no consume el resumen y lo lee como el registro siguiente; acá se saltea.
- **Ausente en vez de `-1`**: un campo no informado o fuera de rango no aparece; el consumidor no confunde `-1` con un dato.
- **Segmentos en vez de muestras por minuto**: GB expande cada registro a una muestra por minuto; un segmento `{start, end, stage}` es lo mismo con menos datos. Los registros inválidos se saltean sin avanzar el reloj, como GB.
- **Supuestos sin verificar** (a confirmar con la primera noche capturada): horarios en segundos Unix (GB los multiplica por 1000 para milisegundos); gates de capacidad extendida 143 (sueño por diccionario) y 199 (hora de acostarse) según `HuaweiState`.
