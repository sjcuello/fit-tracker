## Context

`Workouts.tsx` arma 7 días con `workoutDays` y dibuja la FC por minuto con `react-native-svg`. El Perfil (cuenta, API) ya tiene `birthYear`; la pestaña funciona sin red, así que necesita una copia local. No existe `packages/algorithms` todavía.

## Goals / Non-Goals

**Goals:**
- Minutos en cada zona de FC de cada entrenamiento, con fórmula y versión declaradas.
- Una vista de semanas que tenga sentido con pocos entrenamientos por semana.

**Non-Goals:**
- Minutos de intensidad, comparaciones y carga (TRIMP): changes siguientes.
- FC máxima ingresada a mano o zonas por FC de reserva (Karvonen): se agregan si las zonas no se sienten bien en la práctica.
- La web.

## Decisions

### FC máxima: Tanaka por edad, subida por lo observado

Investigado (Tanaka, Monahan y Seals 2001, https://pubmed.ncbi.nlm.nih.gov/11153730/; comparaciones en https://pmc.ncbi.nlm.nih.gov/articles/PMC7523886 y https://pmc.ncbi.nlm.nih.gov/articles/PMC8362801; % de máxima vs. Karvonen en https://the5krunner.com/2026/07/31/karvonen-versus-max-hr-which-hr-zone-method-should-you-use/):
- **220 − edad**: la más conocida, error típico ~7–12 lpm y sesgo que crece con la edad.
- **Tanaka, 208 − 0,7 × edad** (meta-análisis de 351 estudios y 18.712 personas, 2001): error parecido (~10 lpm) pero sin ese sesgo; no difiere entre hombres y mujeres ni por nivel de actividad. Para alguien de 30 años da 187 (220 − edad da 190).
- **Medida en una prueba máxima**: la mejor, pero pide un esfuerzo máximo; no la vamos a pedir.
- **Observada**: si en un entrenamiento un minuto pasó la estimada, la estimada era baja para vos. Garmin hace algo parecido (detectar una máxima más alta).

Decisión: `max(Tanaka(edad), FC más alta de un minuto dentro de un entrenamiento guardado)`. Se usa el valor de los minutos (`minute_metrics`), no el máximo del resumen del entrenamiento, y solo si hay al menos 2 minutos seguidos por encima, para que un pico suelto del sensor óptico no mueva todas las zonas. La pantalla dice "FC máxima 187 lpm, estimada por edad" u "observada el 22/12". La edad es año actual − año de nacimiento (sin día de nacimiento, error de hasta 1 año = 0,7 lpm).

### Zonas: % de la FC máxima, 5 zonas

50–60, 60–70, 70–80, 80–90 y ≥ 90 %, los límites que usan por defecto la mayoría de los relojes (por comodidad: solo necesitan la edad). Karvonen (FC de reserva) correlaciona algo mejor con el consumo de oxígeno pero necesita una FC en reposo confiable: la pulsera manda `resting_heart_rate` en los minutos, aún sin validar; queda como mejora. Un minuto debajo del 50 % cuenta como "debajo de zona 1"; un minuto sin FC, como "sin dato", nunca en una zona.

### Dónde viven

- `packages/algorithms/src/heart-zones.ts`: `tanakaMaxHeartRate(age)`, `observedMaxHeartRate(minutes)`, `zoneOf(bpm, max)`, `zoneMinutes(minutes, max)` y `HEART_ZONES_VERSION = 'heart-zones@1'`. Puras, sin RN ni SQLite.
- `packages/storage`: la lectura de los minutos con FC dentro de los entrenamientos guardados (una consulta con `JOIN` por rango) para la máxima observada.
- Año de nacimiento local: `writeSetting('birthYear', …)` cada vez que el Perfil se lee o se guarda bien (ya existe `readSetting`/`writeSetting` en `weather.ts`).

### Semanas arriba

- 12 barras (minutos por semana lunes–domingo, la actual a la derecha), con el mismo `workoutDays` usando inicios de semana; elegida en `colors.action`. Debajo, una tira de 7 días de la semana elegida: un círculo por día con entrenamientos, radio según minutos; un día sin entrenamientos es un punto chico gris, nunca 0. Tocar semana o día elige; por defecto, la semana actual y hoy.
- 12 semanas porque es lo que entra a 360 dp con barras tocables (~24 dp cada una con la escala) y alcanza para ver una tendencia de 3 meses.
- Hoy hay datos desde el 22/12: 11 barras vacías al principio. Es la verdad; la pantalla no las rellena.

### Línea por zona

La `Polyline` se parte en tramos por zona (cada tramo con el color de la zona del minuto donde termina). Colores: una rampa secuencial de 5 pasos del rojo de FC, distinguibles también por la barra rotulada con números, no solo por el color.

## Risks / Trade-offs

- [Error de la fórmula ~10 lpm] → la pantalla dice que es una estimación y de dónde sale la máxima; la observada la corrige hacia arriba.
- [Un pico falso del sensor sube la máxima para siempre] → se pide al menos 2 minutos seguidos por encima.
- [Sin año de nacimiento no hay zonas] → la pantalla dice "Cargá tu año de nacimiento en Ajustes → Perfil", nunca zonas inventadas.
- [Paquete nuevo con poco adentro] → el maestro ya lo fija y `recovery-index` lo va a usar.
