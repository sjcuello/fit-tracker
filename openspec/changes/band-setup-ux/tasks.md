## 1. Diseño

- [x] 1.1 Recorrido y textos del flujo en `design.md`, aprobados por Santiago el 21/12

## 2. Implementación

- [x] 2.1 Flujo "Vincular la pulsera" en Ajustes (`PairScreen.tsx`). `configureSteps`, `calibrateStress`, `disableStress` y `bindBand` salen de Diagnóstico a `band.ts` y las usan las dos pantallas
- [x] 2.2 Estado de las mediciones automáticas en Ajustes (`band.automatic` en `local_settings`, se vacía al desvincular) y "Cambiar", que abre el paso de configuración
- [x] 2.3 `noDataYet` (144001) con prueba: Hoy, segundo plano y Diagnóstico dicen que todavía no hay datos, sin rojo
- [x] 2.4 Diagnóstico: línea "Terminó bien / Falló / Esperá a que termine…" junto a los botones

## 3. Verificación

- [x] 3.1 typecheck, lint, tests (storage 67)
- [ ] 3.2 Vincular desde cero con una pulsera nueva o restablecida: **se hace con la pulsera de Meli en su teléfono** (decisión de Santiago, 2026-12-29), con el registro mirado por adb; la de Santiago no se vuelve a restablecer. El 29/12 no quedó probado: a las 09:33 la pulsera conservaba el historial desde el 27/12 y el registro no muestra una vinculación. Verificado el 21/12 sin reset: Ajustes muestra "Mediciones automáticas"; "Cambiar" con hora, FC y SpO2 → tres "✓", lectura y "Envío: 1 lote confirmado", y después "activada el 21/12"; Diagnóstico muestra "Terminó bien: Reconectar y leer" y el sueño sin rojo. Sin verificar: los pasos 1–3 (necesitan una pulsera recién reseteada) y la calibración desde el flujo (necesita a Santiago quieto) También mirar que después de vincular el registro diga "Clima enviado" (`band-live-link` 3.1).
