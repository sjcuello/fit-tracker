## 1. Protocolo

- [ ] 1.1 Portar los paquetes de clima de GB (`0x0F`: inicio, unidad, soporte, soporte extendido, sol y luna, actual, pronóstico) con tests de bytes
- [ ] 1.2 Conversión WMO → ícono de Huawei (tablas de Huawhoop y GB), con desconocido = 0x63
- [ ] 1.3 Armado de las filas (hoy = hora de la observación, +86400·n) y saneo de salida/puesta del sol; test con un caso de diciembre en Córdoba

## 2. App

- [ ] 2.1 `expo-location` (dependencia autorizada) con permiso en primer plano; ubicación al abrir la app y con "Actualizar ubicación"; guardada redondeada
- [ ] 2.2 Consulta a Open-Meteo (actual, 24 h, 8 días, UTC)
- [ ] 2.3 En el segundo plano y en "Actualizar": enviar si pasaron 30 min o más; registrar en el log
- [ ] 2.4 Ajustes: estado (ubicación, último envío) y crédito de Open-Meteo

## 3. Verificación

- [ ] 3.1 lint, typecheck, tests
- [ ] 3.2 Con OK de Santiago para escribir: primer envío desde Diagnóstico; registrar las respuestas de soporte y si paran los `0x0F/0x04`
- [ ] 3.3 Comparar lo que muestra la pulsera con Open-Meteo (actual y pronóstico); registrar en `DEVICE_CAPABILITIES.md` y `third-party.md`
