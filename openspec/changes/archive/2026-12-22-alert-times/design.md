## Context

`alertSummary` arma "Nivel grave, desde el mar, 9:00 p. m. hasta el mié, 2:59 a. m. (SMN)" con `toLocaleString('es-AR', { weekday, hour, minute })`, que en Hermes sale en 12 h. `shortTime` (de `settings-redesign`) arma la hora a mano en 24 h, pero está pensado para lo que ya pasó: para mañana o después devuelve solo la fecha, sin hora, y una alerta necesita la hora.

## Decisions

- **`dayAndHour(at, now)` nuevo en `time-text.ts`**, al lado de `shortTime` y con el mismo `hour()` armado a mano: "hoy 20:59", "mañana 02:59", "ayer 22:10" (una alerta que empezó ayer) y, más lejos, "el jue 24 02:59". Devuelve la frase con su artículo para que la oración se lea bien ("hasta hoy", "hasta el jue 24").
- No se cambia `shortTime`: sigue sirviendo para "hace 5 min" y estados pasados.
- El día de la semana se arma a mano también (`['dom', 'lun', …]`), por la misma razón que la hora: Node y Hermes no coinciden en el formato de es-AR.

## Risks / Trade-offs

- [Una notificación vieja dice "hoy" aunque se lea al otro día] → es el texto de cuando se mandó; las alertas duran horas y el Ajustes se recalcula al abrir.
