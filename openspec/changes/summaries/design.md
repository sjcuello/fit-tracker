## Contexto

`sleep-read` dejó la lectura de noches y la vista diaria; ver su `design.md`. Las reglas de dueño (`DevicesService.assertOwned`, 404 igual para ajena e inexistente) y de fuentes separadas se reutilizan tal cual (ADR 0007).

## Decisiones

- **Un endpoint por días, no uno por semana y otro por mes.** `GET /v1/metrics/daily?deviceId&source&from&to` con fechas locales `[from, to)` y como máximo 31 días: una semana son 7 y un mes de 28 a 31. La web elige el rango. Descartado: `/weekly` y `/monthly`, que repetirían la misma consulta con otro corte.
- **Los días los corta la API en la zona del usuario** (`users.timezone`, del token), con `AT TIME ZONE` de PostgreSQL, que sabe de cambios de hora. A diferencia de `sleep-read` (donde el cliente pone los instantes), acá agrupar exige conocer la zona; tomarla del usuario evita un parámetro más y una zona distinta a la de la vista diaria. La respuesta dice qué zona usó.
- **Semana ISO, de lunes a domingo; mes calendario.** Lo calcula la web (`period.ts`).
- **Sumas y conteos, no promedios.** La consulta devuelve por día suma y cantidad de minutos; el promedio del día y el del rango salen de ahí, así cada minuto pesa igual y no hay media de medias. Pasos: suma de `steps_delta` (deltas por minuto); nunca se suman acumulados.
- **Ausente ≠ 0.** Un día sin minutos con pasos no trae `steps`; un minuto medido con 0 sí. Cada total dice en cuántos días hay datos, y los promedios por día usan solo esos días. La web dice "N de M días", sombrea los días sin datos y no cuenta los que todavía no pasaron.
- **Sueño por fecha de despertar, sin sumar sesiones.** Cada día trae cuántas sesiones terminaron ese día y la duración de la más larga (con su puntaje). El rango promedia la sesión más larga de los días con sueño. Descartado: sumar sesiones (doble conteo de siestas o solapes) y calcular tiempo dormido (supone etapas que pueden faltar). Las etapas siguen en la vista diaria.
- **Una sola consulta** (`generate_series` + `LEFT JOIN`): un lote que llega en el medio no deja días de dos momentos. Sin índice nuevo: la clave `(device_id, bucket_start, source)` ya acota un mes, unos 45.000 minutos por pulsera.
- **Sin `daily_metrics`.** El maestro la propone, pero con dos usuarios y 31 días por pedido calcular al vuelo es barato y no hay que invalidar nada al llegar una corrección. Se agrega si se mide que hace falta (decisión de rollup pendiente de ADR, maestro §17).
- **Gráficos por día con el mismo `Chart`.** El eje cuenta días, no instantes. FC como línea de mínima a máxima y punto en el promedio; pasos y sueño en barras. Tabla equivalente y teclado como en la vista diaria. En el mes el eje muestra solo el número de día, para que entre en 320 px.

## Riesgos

- Si la zona del usuario cambia, los días pasados se recortan con la nueva. Aceptable para dos usuarios en Córdoba.
- El día de hoy cuenta como día con datos aunque esté a medias: la tabla muestra sus minutos medidos.
