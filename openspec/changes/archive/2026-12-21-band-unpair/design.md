## Contexto

El vínculo es la clave de sesión (`huawei.authToken.<dirección>`) que devolvió el bind, cifrada con el Keystore. `local_devices` guarda la pulsera, y los minutos, noches y outbox apuntan a ella con FK.

## Decisiones

- **Solo se borra la clave**, no la fila de `local_devices`: los datos sin enviar la necesitan para subir con su `deviceId`. Sin clave, `readPairedBand` dice "no hay una pulsera vinculada", que es lo mismo que ve alguien que nunca vinculó.
- **Nada se escribe en la pulsera.** Escribirle o resetearla pide OK de Santiago, y no investigamos si tiene un comando para soltar el vínculo. Para aceptar otro vínculo, hoy la pulsera pide un reset desde su menú (ver PROGRESS, Fase 0).
- **El segundo plano no se apaga solo**: sus corridas quedan registradas con el error "no hay una pulsera vinculada", así se ve en Ajustes por qué no lee.
- **Servidor:** la desvinculación lógica del `DevicesModule` (maestro §9) queda para cuando haga falta un estado en `devices`; hoy no cambia nada que la API sepa.
  - `ponytail:` sin estado en la API; agregar `devices.status` con migración si la web tiene que mostrar "desvinculada".

## Riesgos

- Volver a vincular pide resetear la pulsera, y el reset borra lo que no se leyó. El diálogo lo dice antes de confirmar.
