## Context

Ver `proposal.md` (Why) y las tareas 1.3, 3.1–3.5: la pulsera no lista un ejercicio hasta que termina y no manda tiempo, calorías ni FC durante el ejercicio. En vivo solo hay dos avisos propios: `01/3d` con `01:02` (estado de uso, `WearStatus` en Gadgetbridge) al empezar y `07/0f` (datos de actividad nuevos) al terminar. La conexión permanente (`band-live-link`, ADR 0014) es la que los recibe, con su notificación fija de Android. Con la app en segundo plano los temporizadores de JS se congelan, pero los mensajes de la pulsera se atienden al momento.

## Goals / Non-Goals

**Goals:**
- El inicio y el fin de un ejercicio visibles con el teléfono bloqueado, sin abrir la app.
- Que un reinicio de la app, una lectura repetida o un entrenamiento en curso no dupliquen ni corten los avisos.

**Non-Goals:**
- Datos en vivo del ejercicio (FC, kcal, tipo) mientras dura: la pulsera no los manda, y la FC en tiempo real de Gadgetbridge (`0x07/0x1c`) solo pone la medición automática en continuo.
- Avisar entrenamientos que terminaron con la pulsera desconectada hace más de 15 minutos: se ven en la pestaña Ejercicio.
- iOS (ADR 0003: Android primero).

## Decisions

1. **Inicio por `01/3d`, fin por `07/0f`.** Son los únicos avisos que la pulsera manda sola; 3 de 3 ejercicios empezaron con `01/3d` `01:02`. Alternativa descartada: sondear la lista de entrenamientos cada pocos segundos (3.1): la pulsera no lista el ejercicio en curso (3.5) y sondear rechazaba lecturas antes de la configuración de `band-live-link` 2.4d. `01/3d` resultó ser el estado de uso (4.4, 30/12): `01:01` al sacársela y `01:02` al ponérsela, y la pulsera repite `01:02` al empezar un ejercicio. Por eso la app recuerda el último estado: `01:02` después de `01:01` es "puesta", sin ejercicio; `01:02` con la pulsera ya puesta es inicio. `01:01` quita un "en curso" que haya quedado a la vista (solo si es la notificación fija, para no borrar un resumen). Alternativa descartada (Santiago, 30/12): sacar el "en curso" y dejar solo el aviso de terminado.
2. **El cronómetro lo cuenta Android.** La notificación nativa (`workoutNotification`, id 4022, canal `workouts`) recibe la hora de inicio y usa el cronómetro de la notificación, fija mientras dura. Alternativa descartada: actualizarla desde JS, que se congela en segundo plano. Con la pantalla bloqueada se muestra con `VISIBILITY_PUBLIC` en la notificación; el ajuste del canal Android no lo deja cambiar desde la app.
3. **`07/0f` lee por la misma conexión.** Antes reconectaba para evitar el rechazo de los 25 s; desde `band-live-link` 2.4d ya no hace falta. La lectura de entrenamientos va después del resto de la lectura, así un fallo solo la saltea hasta la siguiente.
4. **Lo avisado se recuerda como una marca de tiempo.** Se guarda la hora de fin del último entrenamiento avisado (`workouts.notified` en los ajustes locales) y solo se avisan los que terminaron después, del más viejo al más nuevo. Alternativa descartada: un conjunto de entrenamientos avisados en memoria (la primera versión), que se perdía al reiniciar la app y volvía a avisar. Un conjunto guardado haría falta solo si la pulsera pudiera mandar un entrenamiento con fin anterior a otro ya avisado, cosa que no se vio.
5. **Rechazo de un entrenamiento = saltarlo.** La pulsera rechaza con 123001 los totales del ejercicio en curso; solo ese rechazo (`COMMAND_REJECTED`) se salta, y cualquier otro error corta. La ventana de lectura vuelve sobre el último día, así que se reintenta solo.
6. **Lógica pura con test en `packages/storage`.** La lectura de totales con el salto del rechazo (`readWorkoutTotals`) y el filtro de qué avisar (`workoutsToNotify`) viven en `packages/storage/src/workouts.ts` con sus tests (change `code-health`); la app hace el pedido por Bluetooth, la notificación y el guardado de la marca.

## Risks / Trade-offs

- [El último estado de uso vive en memoria] → Después de reiniciar la app, ponerse la pulsera antes de habérsela sacado muestra un "en curso" falso una vez; sacársela lo quita. Marcado con `ponytail:`; se guarda en el teléfono si pasa seguido.
- [Empezar un ejercicio apenas puesta la pulsera] → Si la pulsera manda un solo `01:02`, falta el "en curso"; el aviso de terminado llega igual.
- [Sin la conexión permanente no hay "en curso"] → El aviso de terminado igual llega con la lectura siguiente si cae dentro de los 15 minutos.
- [Contenido oculto con la pantalla bloqueada] → Depende del ajuste de Android de contenido sensible; la app no lo puede forzar (2.3).
- [Reinstalar a mitad de un ejercicio pierde el "en curso"] → Solo pasa en desarrollo; el aviso de terminado llega igual.
