## 1. Estructura

- [x] 1.1 Secciones Hoy, Tendencias, Ajustes y Desarrollo con dirección en el hash (`route.ts`, con prueba)
- [x] 1.2 Barra superior con secciones y menú de cuenta (nombre y cerrar sesión)
- [x] 1.3 Navegador de fecha `‹ fecha ›` con el selector nativo al tocar el título; Semana | Mes en Tendencias
- [x] 1.4 Pulsera por defecto: la real más reciente; elección recordada en el navegador

## 2. Vistas

- [x] 2.1 Hoy: seis indicadores (Pasos, FC, Sueño, SpO2, Estrés, Calorías) con unidad chica y sin cortes; FC y pasos lado a lado; sueño junto a entrenamientos; línea de base plegada
- [x] 2.2 Tendencias: FC mínima y máxima dentro del indicador de FC; gráficos en grilla
- [x] 2.3 Ajustes: apariencia, pulsera (con más de una real), sincronización, perfil, exportar y borrar
- [x] 2.4 Desarrollo (solo `vite` en desarrollo): pulsera, fuente, recarga y ayuda del simulador; aviso de simulados en todas las secciones
- [x] 2.5 Login: formulario en tarjeta con acción principal; usuarios simulados plegados y solo en desarrollo en esta Mac

## 3. Verificación

- [x] 3.1 `pnpm typecheck`, `pnpm lint` y tests de `apps/web`
- [x] 3.2 Playwright: Hoy, Tendencias, Ajustes, Desarrollo y login a 1440 px y 390 px; tema claro y oscuro
- [ ] 3.3 Santiago revisa la web con sus datos reales y marca lo que no le guste. Revisión del agente con los datos de Santiago (22/12): siete hallazgos, arreglados en el change `web-review-fixes`; falta la mirada de Santiago
