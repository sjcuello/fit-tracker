## 0. Antes de empezar

- [ ] 0.1 Santiago responde las decisiones abiertas de `design.md` (o acepta los valores recomendados); registrar la respuesta en `design.md`

## 1. Piezas comunes (`ui.tsx`, `Root.tsx`)

- [ ] 1.1 `SectionHeader` con `accessibilityRole="header"` y `Row` (etiqueta, estado, control a la derecha, 48 dp, un solo elemento accesible); verificar con `pnpm lint` y TalkBack en el emulador (navegar por encabezados)
- [ ] 1.2 Aviso breve (`Notice` + `useNotice()`) con proveedor en `Root.tsx`, encima de las pestañas, 4 s, uno a la vez, anunciado con `announceForAccessibility`; verificar en el emulador que se ve sobre las pestañas y que TalkBack lo lee
- [ ] 1.3 `InlineError` (texto + "Reintentar" opcional, `accessibilityLiveRegion="polite"`); verificar que TalkBack lo anuncia al aparecer
- [ ] 1.4 Un solo helper de tiempo corto/relativo ("hace 5 min", "hoy 14:30", "ayer 22:10", "3 dic") con su test; reemplaza `when`/`day`/`time` en Ajustes; verificar con `pnpm test`

## 2. Secciones

- [ ] 2.1 `Settings.tsx`: nuevo orden (Pulsera, Sincronización, Clima, Cuenta, Tus datos, Avanzado, Cerrar sesión), ocupado y error por acción; Exportar con error en Tus datos; verificar escenario "Exportar falla"
- [ ] 2.2 Cerrar sesión con diálogo de confirmación; verificar "Cerrar sesión" y cancelar
- [ ] 2.3 `BandCard.tsx`: resumen + "Leer ahora" con aviso/error, desplegable Detalles (firmware, "Mediciones automáticas", Desvincular como texto destructivo); capacidades fuera; `catch` en desvincular; verificar escenarios de `band-settings-card`
- [ ] 2.4 `BackgroundControl`: `Switch`, línea "Cada 15 min · envía cada 2 h", "Última: <hora>, bien/falló: <causa>" con `errorText`, no disponible → deshabilitado + `Linking.openSettings()`; verificar en el emulador
- [ ] 2.5 `WeatherCard.tsx`: `Switch` con diálogo al activar (cancelar lo deja apagado), aviso al actualizar ubicación, alertas en desplegable con error capturado y "Reintentar", créditos con 48 dp; verificar escenarios de `app-settings`
- [ ] 2.6 `Profile.tsx`: fila plegada con resumen, error por campo, "Guardar" solo con cambios, aviso "Perfil guardado", "Reintentar" si no se pudo leer; verificar escenarios de `user-profile` con la API local
- [ ] 2.7 Avanzado: Diagnóstico y Datos simulados como filas con ›; verificar que Atrás vuelve a Ajustes

## 3. Cierre

- [ ] 3.1 `pnpm lint` y `pnpm test` con su salida real
- [ ] 3.2 Recorrido completo en el emulador con TalkBack (claro y oscuro); lo que necesita la pulsera, en el moto g84 con permiso de Santiago, si no `blocked/unverified`; VoiceOver en iPhone queda `not_tested_on_platform`
- [ ] 3.3 `/ponytail-review`, actualizar `docs/PROGRESS.md` y dar el mensaje de commit (Conventional Commits, español)
