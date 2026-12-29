# ADR 0014 — Conexión permanente con la pulsera, por defecto

- **Estado**: aceptado (2026-12-29, decisión de Santiago).
- **Contexto**: la app se conectaba a la pulsera unos segundos cada 15 min (ADR 0004, change `background-sync`) y cortaba. Así, la pulsera muestra "sin conexión" y pide conectar el teléfono, no puede manejar la música del teléfono ni avisar un ejercicio en curso. Huawei Salud y Gadgetbridge mantienen la conexión abierta. El prototipo del change `band-live-link` probó en el moto g84 que la conexión se sostiene, que la pulsera se ve conectada, que la música (play/pausa, siguiente, volumen) funciona y que el inicio y el fin de un ejercicio llegan en el momento (change `band-live-workout`). Detalle y mediciones en `openspec/changes/band-live-link/tasks.md`.

## Decisión

- La app mantiene la conexión con la pulsera abierta mientras la pulsera está vinculada. Es el modo por defecto; un interruptor en Ajustes ("Conexión permanente con la pulsera") vuelve a la conexión por cada lectura.
- Un servicio en primer plano de Android (`connectedDevice`, `BandLinkService`) con notificación fija mantiene vivo el proceso; la conexión y el protocolo siguen en JS (`band.ts`), sin port a Kotlin.
- En cada conexión se manda la configuración posterior a la autenticación de Gadgetbridge (`setupDevice`: hora, cuenta, acuerdos, estado de configuración y de conexión). Sin ella, ~25 s después de conectar la pulsera rechaza todo con 100004.
- Las lecturas (la tarea de cada 15 min y "Actualizar") van por la conexión abierta. Cualquier otro uso de la pulsera (vincular, configurar, calibrar, diagnóstico) la pausa y la reanuda al terminar.
- Arranca con la app en pantalla (al abrirla o volver a ella): Android no deja iniciar un servicio en primer plano desde segundo plano.

## Alternativas descartadas

- **Seguir con la conexión cada 15 min**: la pulsera sigue "sin conexión", sin música ni ejercicio en curso, que es lo que Santiago pidió.
- **Protocolo en Kotlin dentro del servicio**: más robusto en segundo plano, pero duplica el protocolo que vive en `packages/protocols`. Se revisa si JS en segundo plano no alcanza (ver consecuencias).

## Consecuencias

- Batería: sin medir todavía en uso real (tareas 2.5–2.7 de `band-live-link`). El gasto grande del prototipo eran pedidos de música repetidos por los rechazos, ya resueltos.
- Los temporizadores de JS se congelan con la app en segundo plano: la espera de 30 s para reconectar puede no cumplirse. La tarea de cada 15 min la despierta, así que una conexión perdida vuelve en 15 min como mucho. Lo que necesita tiempo exacto usa temporizadores nativos (cronómetro de la notificación de ejercicio, estado de la música).
- Si Android cierra la app o se reinicia el teléfono, la conexión permanente no vuelve sola hasta abrir la app; mientras tanto la tarea de cada 15 min lee como antes.
- Railway no cambia: los envíos siguen agrupados (ADR 0013); la conexión permanente es solo Bluetooth.
- Supersede la parte de ADR 0004 que asume una conexión corta por lectura; ADR 0003 (Android primero, iOS por adaptadores) sigue: iOS necesitará su propio mecanismo para mantener la conexión.
