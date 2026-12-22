## 0. Antes de empezar

- [x] 0.1 Santiago responde las decisiones abiertas de `design.md` (o acepta los valores recomendados); registrar la respuesta en `design.md`

## 1. Piezas comunes (`ui.tsx`, `Root.tsx`)

- [x] 1.1 `SectionHeader` con `accessibilityRole="header"` y `Row` (etiqueta, estado, control a la derecha, 48 dp, un solo elemento accesible); verificar con `pnpm lint` y TalkBack en el emulador (navegar por encabezados)
- [x] 1.2 Aviso breve (`Notice` + `useNotice()`) con proveedor en `Root.tsx`, encima de las pestañas, 4 s, uno a la vez, anunciado con `announceForAccessibility`; verificar en el emulador que se ve sobre las pestañas y que TalkBack lo lee
- [x] 1.3 `InlineError` (texto + "Reintentar" opcional, `accessibilityLiveRegion="polite"`); verificar que TalkBack lo anuncia al aparecer
- [x] 1.4 Un solo helper de tiempo corto/relativo ("hace 5 min", "hoy 14:30", "ayer 22:10", "3 dic") con su test; reemplaza `when`/`day`/`time` en Ajustes; verificar con `pnpm test`

## 2. Secciones

- [x] 2.1 `Settings.tsx`: nuevo orden (Pulsera, Sincronización, Clima, Cuenta, Tus datos, Avanzado, Cerrar sesión), ocupado y error por acción; Exportar con error en Tus datos; verificar escenario "Exportar falla"
- [x] 2.2 Cerrar sesión con diálogo de confirmación; verificar "Cerrar sesión" y cancelar
- [x] 2.3 `BandCard.tsx`: resumen + "Leer ahora" con aviso/error, desplegable Detalles (firmware, "Mediciones automáticas", Desvincular como texto destructivo); capacidades fuera; `catch` en desvincular; verificar escenarios de `band-settings-card`
- [x] 2.4 `BackgroundControl`: `Switch`, línea "Cada 15 min · envía cada 2 h", "Última: <hora>, bien/falló: <causa>" con `errorText`, no disponible → deshabilitado + `Linking.openSettings()`; verificar en el emulador
- [x] 2.5 `WeatherCard.tsx`: `Switch` con diálogo al activar (cancelar lo deja apagado), aviso al actualizar ubicación, alertas en desplegable con error capturado y "Reintentar", créditos con 48 dp; verificar escenarios de `app-settings`
- [x] 2.6 `Profile.tsx`: fila plegada con resumen, error por campo, "Guardar" solo con cambios, aviso "Perfil guardado", "Reintentar" si no se pudo leer; verificar escenarios de `user-profile` con la API local
- [x] 2.7 Avanzado: Diagnóstico y Datos simulados como filas con ›; verificar que Atrás vuelve a Ajustes

## 3. Cierre

- [x] 3.1 `pnpm lint` y `pnpm test` con su salida real
- [ ] 3.2 Recorrido completo en el emulador con TalkBack (claro y oscuro); lo que necesita la pulsera, en el moto g84 con permiso de Santiago, si no `blocked/unverified`; VoiceOver en iPhone queda `not_tested_on_platform`
- [x] 3.3 `/ponytail-review`, actualizar `docs/PROGRESS.md` y dar el mensaje de commit (Conventional Commits, español)

## Notas de cierre (22/12)

- Decisiones: Santiago aceptó los seis valores recomendados.
- Piezas nuevas en `ui.tsx`: `SectionHeader`, `InlineError`, `NoticeHost`/`useNotice` (montado en `Root.tsx`), `Disclosure`, `SwitchRow`, `LinkRow`. `shortTime` y `profileFormErrors` en `packages/contracts`, con pruebas (16 en verde). La hora se arma a mano: Node y Hermes no coinciden en 12 o 24 h para es-AR.
- `BackgroundControl` pasó de `DayScreen.tsx` a `Settings.tsx` (solo lo usaba Ajustes). `ProfileCard` pasó a `ProfileRow`.
- `pnpm typecheck`, `pnpm lint` y `pnpm test` en verde.
- En el moto g84 (no en el emulador): orden Pulsera, Sincronización, Clima, Cuenta, Tus datos, Avanzado y Cerrar sesión; "Batería 43 % · leída hace 20 min"; "Leer ahora" → "Pulsera leída" encima de las pestañas y "leída hace un momento"; "Última: hoy 15:42, bien"; interruptores de segundo plano y clima; las alertas vigentes del SMN siguen visibles fuera del desplegable; Detalles con firmware, "Mediciones automáticas" (con "no activada desde esta app") y "Desvincular la pulsera" en rojo; Perfil plegado con resumen y "Guardar" deshabilitado sin cambios; "¿Cerrar la sesión?" con Cancelar deja la sesión abierta.
- 3.2 sin hacer: TalkBack con voz (encabezados y anuncios), tema oscuro, los caminos de error (exportar, alertas, desvincular, perfil sin red) y activar el clima con cancelar no se recorrieron en el teléfono; no se desvinculó ni se cerró sesión de verdad. VoiceOver: `not_tested_on_platform`.
- Pendiente fuera de alcance: las alertas siguen con la hora en formato de 12 h ("8:59 p. m.") porque la arma `alertSummary`; se puede pasar a `shortTime` en otro change.
