## 1. Protocolo y cálculo

- [x] 1.1 Portar `HuaweiStressHRVCalculation` y `HuaweiStressScoreCalculation` a `stress-hrv.ts` con tests
- [x] 1.2 Paquetes: abrir/cerrar prueba RR (`0x19/0x01`), parsear RR (`0x19/0x05`), activar/desactivar (`0x20/0x09`), emotion (`0x37/0x01`), con tests de bytes
- [x] 1.3 Flujo `calibrateStress(link)`: abrir, juntar RR 60 s, cerrar, calcular

## 2. App

- [x] 2.1 Diagnóstico: botón "Calibrar estrés" (60 s, quieto), diálogo con puntaje y ajuste, confirmación antes de escribir
- [x] 2.2 Botón "Desactivar estrés" con confirmación

## 3. Verificación

- [x] 3.1 lint, typecheck, tests
- [x] 3.2 En el teléfono con la pulsera: calibrar, activar, comprobar en la pulsera que el estrés queda habilitado
  - 20/12 22:38: 6 RR válidos en 60 s; 22:42: 0 RR. La pulsera acepta abrir y cerrar (`0x19/0x01` → 100000) pero manda un solo `0x19/0x05` con status 125002 (`0x0001e84a`). No se escribió nada. Después, en la misma sesión, las lecturas vuelven vacías (batería sin dato, totales 0, entrenamientos 100004): la calibración ya no lee en la misma sesión.
  - Huawhoop vio lo mismo en la Band 10 (status `0x0001ec38`) hasta un reset de fábrica y reconexión; después juntó 81 RR y activó el estrés con `0x20/0x09`. El protocolo anda en este modelo; el bloqueo es de estado de la pulsera.
  - 23:04 y 23:11, contestando el PermissionCheck `0x01/0x38` (como Huawhoop): ya no hay error; llegan 2 `0x19/0x05` con `0x01:00000000 0x06:00 0x07:00 0x08:00` y entradas `0x83{0x04 rri=0, 0x05 sqi=0}`, todas en cero. La pulsera muestra un cartel de medición que se cierra solo. También llegan `0x0f/0x04 {01:02 02:00}`, `0x25/0x03 {01:64}`, `0x25/0x01`. Comparado con Huawhoop/GB (subagente): la ventana de 60 s es igual; la diferencia probable es que Huawhoop calibró tras la inicialización completa en la misma sesión. Con OK de Santiago (20/12), la calibración corre antes `setupDevice` y contesta `0x0f/0x04 {01:000186a0}` sin cifrar y `0x25/0x01 {7f:000186a0}`. Falta probarlo.
  - 21/12 00:51: con `setupDevice` antes y los acks, **funcionó**: 14 paquetes `0x19/0x05`, 58 RR válidos (996 891 907 1036…), puntaje 25, nivel 1. Activación a las 00:52:56: `0x20/0x09` respondió, emotion (`0x37/0x01`) sin respuesta. La confirmación se tocó durante un deslizamiento del agente para leer el registro (no fue un toque deliberado); la activación estaba autorizada por Santiago para este change. En la pulsera, la app de Estrés ya no pide calibrar y muestra "no hay registros"; no tiene botón para medir a mano (solo automático).
- [x] 3.3 (21/12 09:32: el archivo trae 16 registros cada ~30 min; Santiago confirmó que coinciden con la pantalla; la atribución va en el encabezado de cada archivo portado) Al otro día: leer `rrisqi_data.bin` y comparar con la pantalla de la pulsera; registrar en `DEVICE_CAPABILITIES.md` y `third-party.md`

## 4. Revisión (subagente, 20/12)

- [x] 4.1 Entrenamientos: `0x7f = 100000` es OK y no corta la lectura; el log de entrenamientos ya no puede frenar la lectura que se guarda
- [x] 4.2 El permiso que pide la pulsera durante la calibración queda en el registro y el diálogo de confirmación lo menciona
- [x] 4.3 `log.ts`: valores de salud solo en líneas de Diagnóstico, para comparar con la pantalla
- Sin cambiar: el archivo exportado queda en la caché (borrarlo después de compartir puede cortar a la app que lo recibe; se pisa al día siguiente); `calibrateScoreFactor` se queda (verificado contra el Java, sirve si el puntaje no coincide con lo que uno siente)
