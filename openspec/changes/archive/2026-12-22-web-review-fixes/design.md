## Context

Hallazgos de la revisión del 22/12 (proposal). Todo se resuelve en la web y en una línea de la app; la API ya manda lo necesario por día.

## Decisions

1. **Sueño fuera de la sesión.** No se cambia la duración ni el horario de la sesión (es lo que informa la pulsera, requisito "Sin interpretación"). Se calcula en `sleep.ts` cuánto de las etapas cae antes del inicio y después del fin, y se dice debajo de la tabla de totales. Alternativa descartada: recortar las etapas a la sesión, que escondería datos de la pulsera.
2. **Inicio del período.** Se descartan los días del principio sin ningún dato (pasos, calorías, FC ni sueño), en los gráficos, la tabla y los conteos "N de M días". Los días vacíos del medio se siguen mostrando: son huecos reales. El caption dice desde qué día se cuenta.
3. **Promedios.** Se calculan en la web con los días que tienen el dato y no son incompletos (mismo criterio que hoy usa la FC: un día pasado con FC en menos de 12 h). Un día sin FC no es incompleto, porque no hay con qué juzgarlo. El total de pasos sigue sumando todos los días. El detalle dice cuántos incompletos quedaron afuera.
4. **App.** Sin `day` cargado, la píldora de estado no se muestra.
