## Por qué

Hoy la tarjeta de Calorías muestra solo lo que da la pulsera, y esas kcal son de actividad: el 20/12 a las 21:21 marcaba 208 kcal para el día entero con 5.570 pasos, cuando el gasto de una persona en reposo ronda las 1.500 a 2.000 por día. El perfil (peso, altura, año de nacimiento y sexo) ya está cargado y no se usa para nada. Con él se puede estimar el metabolismo basal y dar una idea del gasto total del día.

## Qué cambia

- `packages/algorithms`: metabolismo basal con la ecuación de Mifflin-St Jeor (1990), solo si están los cuatro datos.
- La app guarda en el teléfono el perfil completo, no solo el año de nacimiento. Lo lee al abrir la app con sesión, al iniciar sesión y al abrir Yo.
- Hoy, tarjeta de Calorías: debajo de las kcal de la pulsera, una línea con el gasto total estimado (basal de las horas ya pasadas + actividad). El ⓘ explica el cálculo y su margen de error.
- Sin alguno de los cuatro datos, no se muestra la estimación (ausente, no cero) y el ⓘ dice qué falta cargar.

## Fuera de alcance

- La web, Historial y las rachas: siguen con las kcal de la pulsera.
- Mandar el perfil a la pulsera (`0x07/0x02`).
- Consejos de dieta o de ingesta.

## Capacidades

### Modificadas
- `day-calories`: gasto total estimado en Hoy.

## Impacto

- `packages/algorithms/src/basal-metabolism.ts` (nuevo) y su test.
- `apps/mobile`: `weather.ts` (clave del perfil), `Profile.tsx`, `Root.tsx`, `DayScreen.tsx`, `Workouts.tsx`, `healthRanges.ts`.
