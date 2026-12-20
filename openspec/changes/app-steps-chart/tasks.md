## 1. Implementación

- [x] 1.1 Gráfico de pasos por hora en la tarjeta de pasos de Hoy, con escala, horas, horas sin datos en gris y horas futuras vacías — reusa `readHours` (ya suma deltas por minuto); el marco (escala, área y horas) se extrajo a `DayChart` y lo comparten FC y pasos; sin cambios en `packages/storage`, así que sin prueba nueva

## 2. Verificación

- [x] 2.1 `pnpm lint`, typecheck, `pnpm test`, `openspec validate`
- [x] 2.2 Moto g84: el gráfico con los datos reales de hoy, en claro y oscuro — 2026-12-20 17:05, modo oscuro: 24 columnas con escala 0–1.703; de 03 a 10 (durmiendo) y la hora en curso se ven grises, coincide con "Sin datos" de la tabla Por hora; después de las 17 vacías. Modo claro sin mirar (`unverified`), usa los mismos colores del tema que el gráfico de FC
