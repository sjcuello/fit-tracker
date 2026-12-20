## 1. App

- [x] 1.1 Lectura al abrir y al volver al frente si la última lectura tiene más de 15 minutos, sin permisos ni alertas (`readPairedBand(false)`), con la guarda "una a la vez" — la última lectura sale del cursor de pasos; si no hace falta, lo dice en el registro en vivo. Moto g84: a las 15:07 no leyó (la última, del segundo plano, fue a las 14:53) y a las 15:09 leyó sola. El listener de volver al frente usa el día y la sesión de ese momento, no los del montaje
- [x] 1.2 "Tirar para actualizar" en Hoy (`RefreshControl` de React Native) — moto g84: leyó y envió
- [x] 1.3 Etapas del sueño en la tarjeta de Hoy, desde `sleep_segments`; "Sin etapas" si no hay — `sleepStages` en `packages/storage`, con pruebas. Moto g84, noche real: profundo 1 h 47, liviano 4 h 37, REM 59 min, despierto 19 min. Las etapas suman 7 h 42 porque incluyen el rato despierto en la cama (02:42–10:24); la noche (02:53–10:18) cuenta solo el sueño
- [x] 1.4 Historial: tocar un día abre Hoy en esa fecha; Atrás vuelve a Historial — moto g84: "sáb 19" abre Hoy en el sábado y Atrás vuelve a Historial

## 2. Web

- [x] 2.1 Tarjeta de sueño en el resumen del día, con enlace a la sección Sueño; "Sin datos" sin noche — la noche es la sesión más larga que terminó ese día (una siesta no la tapa); "Último dato del día" pasó a una línea debajo del resumen para que las 4 tarjetas no se partan
- [x] 2.2 Sin selectores de pulsera y fuente con una sola pulsera; nombres repetidos distinguibles — el nombre repetido suma la fecha y hora en que se agregó; los selectores tienen un ancho máximo
- [x] 2.3 La unidad de la tarjeta de FC mínima y máxima no se parte — espacios duros: el valor solo puede cortar después del guion

## 3. Verificación

- [x] 3.1 `pnpm lint`, typecheck, `pnpm test` (pruebas para la lógica pura nueva: cuándo leer, proporciones de etapas, nombres de pulseras) — lint y typecheck sin errores; 199 pruebas (storage 44, web 18, protocols 119, contracts 8, simulator 7, api 3)
- [x] 3.2 Web recorrida con el MCP de Playwright a 320 y 1280 px, en claro y oscuro, con Alice (datos simulados) — y con Bob (una sola pulsera): sin selectores, con el aviso de simulados; el enlace lleva a `#sueno`
- [x] 3.3 App en el moto g84: lectura al abrir, tirar para actualizar, etapas, abrir un día desde Historial — 2026-12-20. Una vez el envío automático falló con "Sin conexión con la API" justo al volver a la app, con la API andando; el siguiente envío funcionó
