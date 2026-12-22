## 1. Web

- [x] 1.1 Sueño: etapas fuera de la sesión (`sleep.ts` + test, `SleepView.tsx`)
- [x] 1.2 Período: "Sin datos" en minutos con pasos y sesiones; inicio en el primer día con datos; promedios sin días incompletos (`period.ts` + test, `PeriodView.tsx`)
- [x] 1.3 Tarjeta "Sueño promedio" y textos sin "fuente" (`PeriodView.tsx`, `DayView.tsx`)

## 2. App

- [x] 2.1 Hoy sin "Al día" mientras carga (`DayScreen.tsx`)

## 3. Verificación

- [x] 3.1 `pnpm typecheck`, `pnpm lint`, tests de la web
- [x] 3.2 Playwright con los datos de Santiago (noche del 21/12, Semana y Mes de diciembre), en computadora y teléfono. Hecho el 22/12: la noche del 21 dice "21 min despierto antes del inicio de la sesión (02:03 a 02:24)" y la del 20, 11 min antes y 6 min después; Mes empieza el 19, pasos por día 3.843 y calorías 140 kcal "de 2 de 4 días; 1 incompleto afuera", tabla sin ceros. La píldora de la app (2.1) se verificó solo con typecheck y lint: el estado intermedio dura un instante
