## 1. Investigación

- [x] 1.1 Causa del "sin conexión", el aviso de conectar el teléfono y la música: conexión de ~1 min cada 15 min; la pulsera declara `0x01/0x35` y `0x25` (`02`, `0e`) (2026-12-29)
- [x] 1.2 Clima: se manda cada 30 min dentro de una lectura; no tras vincular
- [x] 1.3 Santiago decide (2026-12-29): prototipo de conexión permanente para medir antes de decidir

## 2. Prototipo de conexión permanente

- [x] 2.1 Servicio en primer plano `connectedDevice` (`BandLinkService.kt`) con notificación fija; `startKeepAlive`/`stopKeepAlive` en el módulo nativo
- [x] 2.2 `startHolding`/`stopHolding` en `band.ts`: conecta, autentica, manda `0x01/0x35`, el clima si toca, contesta lo que pide la pulsera, espera el corte y reconecta a los 30 s. Diagnóstico → "Conexión permanente (prueba)"
- [x] 2.3 typecheck y lint; instalado en el moto g84
- [ ] 2.4 Con la app en pantalla: la pulsera muestra "conectado" y deja de pedir el teléfono
- [ ] 2.5 Con la app en segundo plano y la pantalla apagada, unas horas: sigue conectada, reconecta sola tras alejarse, y el temporizador de reconexión corre
- [ ] 2.6 Batería del teléfono (desenchufado) y de la pulsera, antes y después
- [ ] 2.7 Con la app cerrada desde recientes: qué pasa con la conexión
- [ ] 2.8 Decidir con los datos: versión real (lecturas por la misma conexión, música, ADR) o descartar

## 3. Clima tras vincular (si se aprueba)

- [ ] 3.1 Mandar el clima al final de "Vincular la pulsera"
