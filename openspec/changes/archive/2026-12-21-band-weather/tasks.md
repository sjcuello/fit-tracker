## 1. Protocolo

- [x] 1.1 Portar los paquetes de clima de GB (`0x0F`: inicio, unidad, soporte, soporte extendido, sol y luna, actual, pronóstico) con tests de bytes
- [x] 1.2 Conversión WMO → ícono de Huawei, con desconocido = 0x63 (tabla propia WMO 4677 → íconos de GB: Huawhoop no tiene licencia, no se copió)
- [x] 1.3 Armado de las filas (hoy = hora de la observación, +86400·n) y saneo de salida/puesta del sol; test con un caso de diciembre en Córdoba

## 2. App

- [x] 2.1 `expo-location` (dependencia autorizada) con permiso en primer plano; ubicación al abrir la app y con "Actualizar ubicación"; guardada redondeada
- [x] 2.2 Consulta a Open-Meteo (actual, 24 h, 8 días, UTC)
- [x] 2.3 En el segundo plano y en "Actualizar": enviar si pasaron 30 min o más; registrar en el log
- [x] 2.4 Ajustes: estado (ubicación, último envío) y crédito de Open-Meteo; apagado hasta que Santiago lo activa (escribe en la pulsera). Diagnóstico: "Enviar clima ahora" con confirmación para la primera prueba

## 3. Verificación

- [x] 3.1 lint, typecheck, tests
- [x] 3.2 Con OK de Santiago para escribir: primer envío desde Diagnóstico; registrar las respuestas de soporte y si paran los `0x0F/0x04`
  - 21/12 09:53: ubicación aproximada con permiso "mientras la app está en uso"; envío: start ok (100000; `0x0F/0x09` funciona aunque la pulsera no lo declare), unit, support, extended-support, sun-moon-support, current y forecast ok. Open-Meteo (centro de Córdoba) a las 09:45: 30,3 °C, código 2, UV 5,2; hoy máx. 37,1 / mín. 22,3, sale 06:08 y se pone 20:21. Falta mirar si paran los `0x0F/0x04` (solo se ven durante la calibración)
- [x] 3.3 (21/12: Santiago confirmó que todo coincide; envío cada 30 min activado en Ajustes) Comparar lo que muestra la pulsera con Open-Meteo (actual y pronóstico); registrar en `DEVICE_CAPABILITIES.md` y `third-party.md`
