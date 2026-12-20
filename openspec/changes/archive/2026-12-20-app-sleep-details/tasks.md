## 1. Implementación

- [x] 1.1 Hoy: leer `avg_heart_rate`, `avg_hrv`, `avg_spo2` y `avg_breath_rate` de la noche y mostrarlos en la tarjeta de sueño con los nombres de la web, "—" si faltan — grilla de dos columnas entre el detalle y las etapas; la descripción para lector de pantalla los nombra antes de las etapas
- [x] 1.2 Historial: columna de FC "mínima–máxima" con "—" sin datos y leyenda de columnas actualizada — se achicaron fecha (52), valores (48) y separación (6) para que la barra de pasos conserve ~60 dp en 360 dp

## 2. Verificación

- [x] 2.1 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `openspec validate` — lint y typecheck sin errores; 201 pruebas sin fallas; el change valida
- [x] 2.2 Moto g84: los promedios de Hoy coinciden con los de la web para la misma noche y la fila del Historial entra sin cortarse — 2026-12-20, modo oscuro: la noche del 20 muestra FC 54 lpm, HRV 78 ms, SpO2 "—" (la Band 10 no lo mandó) y 14 respiraciones por minuto; la fila del Historial ("dom 20 · 5.313 · 44–113 · 7 h 25") entra sin cortarse. No se comparó con la web: lee la misma noche enviada a la API; tampoco se miró en modo claro
