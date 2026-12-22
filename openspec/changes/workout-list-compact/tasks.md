## 1. Datos (packages/storage)

- [x] 1.1 `workoutDays` suma `calories` (de `calories_raw`) y `caloriesIncomplete` como `seconds`/`incomplete`; verificar con prueba en `workouts.test.ts`: día sin kcal en ninguno → `calories` ausente (no 0), una kcal `NULL` → incompleto y suma de las otras.
- [x] 1.2 `pnpm --filter @fit-tracker/storage test` en verde, con su salida.

## 2. Pantalla (apps/mobile/Workouts.tsx)

- [x] 2.1 `load()` deja de leer la FC; la FC se lee al desplegar una fila por primera vez y queda en el estado de esa fila mientras el día siga elegido, con "Cargando FC por minuto…" mientras tanto.
- [x] 2.2 Resumen del día: minutos, kcal, conteo por tipo ("N × nombre") y aviso si falta duración o kcal de alguno; "Sin datos" si no llegó ninguna.
- [x] 2.3 Fila compacta desplegable: tipo, `hora · min · kcal` ("Sin datos" por cada faltante), `accessibilityRole="button"`, `accessibilityState={{ expanded }}` y etiqueta con tipo, hora, duración y kcal; un solo entrenamiento arranca abierto; cambiar de día cierra todo. El detalle desplegado reutiliza las filas de hoy.
- [x] 2.4 Línea de FC con `react-native-svg` (`npx expo install`): corte en los minutos sin FC, guías cada 10 lpm, solo minutos enteros; `DayChart` vuelve a ser privado de Hoy.
- [x] 2.5 `pnpm lint` y `pnpm typecheck` en verde, con su salida.

## 3. Verificación en el teléfono (moto g84 con la base real)

- [x] 3.1 Instalar (`pnpm --filter @fit-tracker/mobile install:phone`) y abrir Ejercicio: el 22/12 muestra el resumen (3 entrenamientos, 88 min, kcal sumadas) y tres filas cerradas; desplegar las pesas muestra 18 min 33 s, 50 kcal, FC 61–84 y la curva; un día con un solo entrenamiento arranca abierto. Sin teléfono: `blocked/unverified`.
- [x] 3.2 Muchos entrenamientos en un día: no hay día real con 10. Se verifica con la prueba de `workoutDays` y leyendo el árbol de accesibilidad; en el teléfono queda `blocked/unverified` hasta que haya un día así.

## 4. Cierre

- [x] 4.1 Actualizar `docs/PROGRESS.md` y dar el mensaje de commit.

## Notas de cierre (22/12)

- 70 pruebas de storage en verde (nueva: kcal del día con faltantes); `pnpm typecheck` y `pnpm lint` en verde.
- Verificado en el moto g84: el 22/12 dice "88 min, 3 entrenamientos · 228 kcal" y "1 × Levantamiento de pesas · 2 × Caminata al aire libre"; tres filas cerradas (13:42 · 19 min · 50 kcal; 14:28 · 13 min · 35 kcal; 14:50 · 56 min · 143 kcal). Al desplegar, las pesas muestran 18 min 33 s, 50 kcal, FC 61–84 y la línea de 65 a 78 lpm (18 de 18 minutos); la caminata de 14:28, de 68 a 110 lpm (13 de 13). Etiquetas accesibles leídas del árbol de accesibilidad.
- `blocked/unverified`: un día con un solo entrenamiento abierto de entrada y un día con 10 (no hay días así en el teléfono; la suma por día está en la prueba); un minuto sin FC en el medio (los tres entrenamientos tienen todos los minutos); TalkBack con voz.
