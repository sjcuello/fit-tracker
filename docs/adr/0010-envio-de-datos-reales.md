# ADR 0010 — Envío de datos reales a la API local

- **Estado**: aceptado (2026-12-20, plan aprobado por Santiago).
- **Contexto**: el teléfono guarda lo medido por la pulsera y ya enviaba datos simulados. Los datos de salud son sensibles (maestro §12), así que enviarlos necesitaba una decisión propia.

## Decisión

- **Destino**: solo la API de la Mac, por USB. Nada sale a la red ni a terceros.
- **Cuándo**: solo al tocar Enviar. La primera vez se confirma la cuenta, porque los datos del teléfono quedan ligados a ella (ADR 0009).
- **Qué**: los minutos y las noches del contrato (ADR 0006), el modelo y un identificador al azar. La MAC, el nombre Bluetooth, las claves y el resumen completo del sueño no salen del teléfono.
- **Cuentas sin contraseña**: no reciben datos de la pulsera. Lo impiden la app, antes de usar la red, y la API, con un 403.
- **Fuentes separadas**: cada base local admite una sola fuente; si aparece otra, no se envía nada.

## Consecuencias

- PostgreSQL no cifra por su cuenta: la protección en reposo es FileVault, activado en la Mac al decidir esto. Los respaldos contienen datos de salud.
- No hay una forma de borrar lo enviado desde la app ni la web.
- Envío automático, Wi-Fi y nube son decisiones aparte.

## Actualización 2026-12-20: sin cable (ADR 0011)

- El destino sigue siendo solo la API de la Mac, ahora también por el tailnet con HTTPS. Tailscale ve metadatos, no el contenido.
