## Why

Santiago quiere ver en el teléfono, en la barra de notificaciones y con la pantalla bloqueada, el ejercicio que está haciendo con la pulsera: nombre, tiempo, calorías, intensidad y otros datos, en vivo.

Hoy la app lee los entrenamientos (`0x17`) cuando ya terminaron. La conexión permanente del change `band-live-link` ya tiene una notificación fija mientras la pulsera está conectada: es el lugar natural para mostrarlo.

Investigación (2026-12-29):

- Gadgetbridge no implementa ejercicio en vivo para Huawei: lee los entrenamientos terminados (`0x17/0x07`, `0x0a`, `0x0c`) y tiene frecuencia cardíaca en tiempo real a pedido (`0x07` `EnableRealtimeHeartRate`). No se sabe si la Band 10 avisa sola al empezar, durante o al terminar un ejercicio.
- Con la app en segundo plano los temporizadores de JS se congelan (hallazgo 2.4c de `band-live-link`); los mensajes de la pulsera sí se atienden al momento. El tiempo transcurrido lo puede contar la propia notificación de Android (cronómetro), sin temporizador en JS.

## What Changes

Decidido (tarea 1.4): aviso al terminar el ejercicio, porque la pulsera no informa el ejercicio en curso.


- Primero una prueba: con la conexión sostenida, Santiago hace un ejercicio corto en la pulsera y la app registra todo lo que la pulsera manda por su cuenta (servicio/comando y contenido).
- Según lo que aparezca, a decidir por Santiago:
  - si la pulsera avisa el ejercicio en curso: la notificación fija muestra nombre, tiempo (cronómetro), calorías, FC/intensidad con lo que mande;
  - si no avisa: frecuencia cardíaca en tiempo real a pedido y totales del día, sin nombre de ejercicio, o descartar.

## Capabilities

### New Capabilities
- `band-live-workout`: aviso en el teléfono del ejercicio recién terminado (la pulsera no informa el ejercicio en curso; tarea 1.3).

## Impact

- `apps/mobile` (registro de la conexión permanente, notificación de `BandLinkService`), `docs/DEVICE_CAPABILITIES.md`.
- Depende de la conexión permanente (`band-live-link`), todavía en prueba.
- La prueba solo escucha: no escribe nada nuevo en la pulsera.
