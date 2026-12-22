## 1. Algoritmo

- [x] 1.1 `intensity.ts` con `intensityMinutes`, `INTENSITY_VERSION` y `WHO_WEEKLY_MODERATE`; pruebas con los umbrales (máxima 200: 127, 128, 153, 154, 190).

## 2. Pantalla

- [x] 2.1 `Workouts.tsx`: minutos de intensidad de la semana elegida, de los minutos enteros con FC de sus entrenamientos; umbrales en lpm y referencia OMS; nada sin FC máxima o sin entrenamientos.
- [x] 2.2 `pnpm lint`, `pnpm typecheck` y pruebas de algorithms en verde.

## 3. Verificación

- [x] 3.1 En el moto g84 con año de nacimiento cargado: la semana del 21/12 muestra sus minutos de intensidad. Sin año de nacimiento: `blocked/unverified` hasta que Santiago lo cargue.

## 4. Cierre

- [x] 4.1 `docs/PROGRESS.md` y mensaje de commit.

## Notas (22/12)

- 6 pruebas de algorithms en verde (2 de intensidad); `pnpm typecheck` y `pnpm lint` en verde.
- 3.1 `blocked/unverified`: el Perfil de Santiago no tiene año de nacimiento, así que en el teléfono no hay FC máxima ni minutos de intensidad (se ve que no aparecen, como pide el escenario "Sin año de nacimiento").
- Con el año de nacimiento cargado: semana del 21/12 "Minutos de intensidad: 0" (desde 120 y 144 lpm). Es un 0 medido: hubo minutos con FC y ninguno llegó al 64 %. Se movió debajo de la tira de días, junto a la carga.
