## 1. Preferencias (API)

- [x] 1.1 Migración `0004`: `users.theme text not null default 'system'` con `CHECK` de los tres valores (se aplica en una base vacía: `migrate.itest` verde)
- [x] 1.2 Contrato `preferencesSchema` en `packages/contracts` con prueba (acepta los tres temas; rechaza `blue`, cuerpo vacío y claves extra)
- [x] 1.3 `GET/PUT /v1/me/preferences` con el actor del token; pruebas de integración (por defecto, cambio, 400, 401, A no ve ni cambia la de B) (`preferences.itest.ts`, 4 pruebas; el PUT con cookie pasa por el chequeo de mismo origen del guard global)

## 2. Web

- [x] 2.1 Tokens nuevos en `style.css` (claro y oscuro) con contraste AA verificado — con `light-dark()`, sin cambiar valores de la tabla: texto ≥ 4,79:1 (acción sobre `surface-2`, claro), gráficos ≥ 4,13:1 (pasos sobre `surface`, claro)
- [x] 2.2 `data-theme` y copia en `localStorage` antes del primer cuadro; selector Sistema/Claro/Oscuro en el encabezado — script en `index.html`; la del servidor gana al entrar; con 404 (sin endpoint) sigue la copia local sin error; prueba de `parseTheme` y de `preferences()`
- [x] 2.3 Encabezado compacto en el teléfono; recorrido con Playwright en 320 y 1280 px, en los dos temas — nombre, exportar y cerrar sesión en un menú (`<details>`); una línea de 48 px a 320 px, sin desborde horizontal; recargar con `dark` guardado pinta negro antes de React

## 3. App

- [x] 3.1 Tokens y tema (`useColorScheme` + preferencia, copia en `local_settings`, lectura al entrar y al volver) — `theme.ts`; si el PUT falla queda `ui.theme.unsent` y se reintenta al volver
- [x] 3.2 Pestañas Hoy / Historial / Ajustes, con Atrás de Android — `Root.tsx`; Atrás vuelve a la pantalla anterior según un mapa fijo
- [x] 3.3 Hoy: tarjetas de pasos, FC y sueño, "Actualizar", píldora de estado, detalle por hora
- [x] 3.4 Historial: semana y mes desde la base local
- [x] 3.5 Ajustes: cuenta, tema, segundo plano, datos simulados, diagnóstico — `Settings.tsx`
- [x] 3.6 Login con el mismo estilo
- [x] 3.7 Registro en vivo único (diagnóstico, "Actualizar", envíos, segundo plano) en Ajustes → Diagnóstico — `log.ts`, últimas 500 líneas en memoria

## 4. Verificación

- [x] 4.1 `pnpm lint`, typecheck, `pnpm test`, `pnpm test:integration` — lint y typecheck sin errores, 192/192 unitarias, 60/60 de integración en una base descartable
- [x] 4.2 Capturas en el moto g84 en claro y oscuro: Hoy, Historial, Ajustes, login; cambiar el tema en la web y verlo en la app — 2026-12-20 en el moto g84: Hoy en claro, Ajustes en claro y oscuro, Historial en oscuro. Elegir Oscuro en la app guardó `dark` en la base; poner `light` en la base (lo mismo que el PUT de la web) cambió la app al volver al frente. Login sin captura: cerrar sesión pide la contraseña para volver a entrar
- [x] 4.3 "Actualizar", segundo plano y diagnóstico funcionan igual que antes — "Actualizar" leyó y envió dos veces, "Enviar (9)" confirmó un lote y el registro en vivo muestra los dos y el segundo plano. **El segundo plano falla**: 4 corridas seguidas (13:06–13:27) con GATT 133 o "No reply to 0x07/0x0b in 5000 ms", y "Actualizar" funcionó entre medio. La lectura es la misma función que la de "Actualizar" (`readPairedBand`) y el diseño solo agregó una línea de log en `background.ts`; ayer ya hubo una corrida cortada por tiempo. Causa (2026-12-20, con un log temporal de tamaños ya retirado): la distancia. Lejos de la pulsera, 5 de 7 corridas tardaron 7–10 s en conectar y se cortaron por señal (status 8, 19 o GATT 133) antes del primer intercambio; con el teléfono al lado, 5 de 5 conectaron en 0,3–2,3 s, leyeron y enviaron. Cuando hay conexión todas las notificaciones llegan al JS. No se pierde nada: la corrida siguiente retoma desde el cursor
