## Why

El gráfico de 7 días de la pestaña Ejercicio casi siempre queda vacío: con pocos entrenamientos por semana se ve una barra y seis columnas sin nada, y no dice nada del esfuerzo. Las apps del rubro (Huawhoop y Gadgetbridge, que usamos de inspiración; Huawei Health, Garmin, Fitbit, Strava, Whoop) miran la semana contra la propia historia y sacan lo más útil de la FC durante el entrenamiento: minutos en cada zona de esfuerzo. Ya guardamos la FC de cada minuto de los entrenamientos (`supported` en `DEVICE_CAPABILITIES.md`). Fase 4 del maestro (§11 Mobile, punto 4 "Entrenamiento", y §10 estadísticas propias con fórmula documentada y versión).

Es el primero de cinco pasos, en este orden:
1. **Este change**: zonas de FC en cada entrenamiento y semanas arriba.
2. Minutos de intensidad de la semana (sale de las zonas; change aparte).
3. Comparar con los propios entrenamientos del mismo tipo ("tu caminata más larga"; change aparte).
4. Carga de entrenamiento (TRIMP) de la semana contra las últimas 4; espera a tener al menos 4 semanas de entrenamientos (desde el 22/12, no antes del 19/01).

## What Changes

- **Zonas de FC por entrenamiento**: la línea "FC por minuto" se pinta por zona y debajo hay una barra con los minutos en cada una de las 5 zonas (50–60, 60–70, 70–80, 80–90 y 90–100 % de la FC máxima), más los minutos por debajo de la zona 1 y los sin dato aparte.
- **FC máxima**: estimada con Tanaka (208 − 0,7 × edad) a partir del año de nacimiento del Perfil; si en algún entrenamiento guardado un minuto llegó más alto, se usa ese valor. La pantalla dice de dónde salió. Sin año de nacimiento, las zonas dicen cómo cargarlo y no se inventan.
- **Semanas arriba**: barras con los minutos de entrenamiento de cada una de las últimas 12 semanas (lunes a domingo, la actual a la derecha) y, debajo, una tira de los 7 días de la semana elegida con un punto por día con entrenamientos (más grande cuanto más minutos) para elegir el día. Tocar una semana la elige.
- `packages/algorithms` nuevo (maestro §3), con la FC máxima estimada y los minutos por zona, versionados y con pruebas.
- Sin cambios en la API, el contrato, el esquema SQLite ni la pulsera. El año de nacimiento se guarda también en el teléfono al leer o guardar el Perfil, para que la pestaña ande sin red. Nada **BREAKING**.

## Capabilities

### New Capabilities
- `workout-hr-zones`: FC máxima estimada o observada y minutos por zona de un entrenamiento, con fórmula, versión y fuente declaradas.

### Modified Capabilities
- `app-workouts-tab`: el gráfico de 7 días pasa a semanas más tira de días; el detalle muestra zonas.

## Impact

- `packages/algorithms` (nuevo): `maxHeartRate`, `zoneMinutes`, constantes de zonas y `ZONES_VERSION`; pruebas en `node:test`. `recovery-index` también lo planea: el que llegue primero lo crea y el otro lo reutiliza.
- `packages/storage/src/workouts.ts`: agrupar por semana (`workoutDays` ya sirve por día; se usa con inicios de semana) y la FC más alta de minutos dentro de entrenamientos guardados.
- `apps/mobile/Workouts.tsx`: semanas, tira de días, zonas en el detalle. `apps/mobile/Profile.tsx`: guarda el año de nacimiento en el teléfono.
- Hardware: no escribe a la pulsera. Verificación en el moto g84; lo que no haya en los datos queda `blocked/unverified`.
- Uso de bienestar, no médico: las zonas son una estimación (error típico de la fórmula ~10 lpm) y la pantalla lo dice.
