## 1. Lectura

- [x] 1.1 Lector mínimo de CAP (SMN con prefijo `cap:`, INMET sin prefijo) y de los RSS, con fixtures reales
- [x] 1.2 Punto en polígono y filtro de vigencia (`expires`, `msgType`)
- [x] 1.3 Elegir la fuente por país; cachear los CAP ya leídos

## 2. App

- [x] 2.1 `expo-notifications` (con OK de Santiago): una notificación por alerta, reaviso solo si sube la severidad
- [x] 2.2 Consulta cada 30 min en el segundo plano y en "Actualizar"
- [x] 2.3 Ajustes: alertas vigentes, estado de la fuente ("no disponible" si falla) y crédito SMN/INMET

## 3. Verificación

- [x] 3.1 lint, typecheck, tests
- [x] 3.2 En el teléfono: con una alerta vigente real en Córdoba (o el fixture inyectado en desarrollo), llega una sola notificación
- [x] 3.3 Registrar en `third-party.md`

## Notas de la implementación

- Las alertas comparten la ubicación y el interruptor del clima en la pulsera: sin el clima activado no se consultan.
- Una notificación por evento y servicio (`SMN|tormentas`), no por identificador: el SMN publica la misma alerta en varios CAP (uno por zona) y una actualización trae otro identificador. Vuelve a avisar si sube el nivel o si la anterior ya venció.
- El RSS del SMN trae ~280 CAP con la misma fecha, así que no sirve para filtrar: la primera consulta los lee todos (de a 6) y después solo los nuevos, porque cada CAP se recuerda por enlace y servicio.
- Sin permiso de notificaciones no se marca nada como avisado: se avisa cuando se da el permiso.
- 3.2, 2026-12-21 10:07, moto g84, Córdoba: había alertas reales del SMN (tormentas, grave desde el lun 15:00 hasta el mar 08:59; moderado el mar 09:00–14:59). Llegó una sola notificación ("Tormentas", nivel grave) y una segunda consulta no la repitió. Falta confirmar que coinciden con smn.gob.ar/alertas. Brasil (INMET) solo con el fixture: `not_tested_on_platform` en el teléfono.
