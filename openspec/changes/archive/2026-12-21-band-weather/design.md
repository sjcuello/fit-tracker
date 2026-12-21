## Contexto

Relevado el 21/12 en Gadgetbridge @ b7bbf2c3b (`HuaweiWeatherManager.java`, `packets/Weather.java`, `HuaweiState.java:448-510`), en Huawhoop (`connect.py:676-795, 2499, 2614-2790`, `FINDINGS.md:46`) y en la documentación de Open-Meteo.

**Secuencia en la pulsera.** Todo va por el servicio `0x0F`, cifrado y en slices.

| Paso | Comando | Qué lleva |
|---|---|---|
| Inicio | `0x09` | `01=03`. Responde 100000 o 100003; cualquier otro valor corta la secuencia |
| Unidad | `0x05` | `01=00` (°C) |
| Soporte | `0x02` | Responde un byte de bits: clima, viento, PM2.5, rango de temperatura, lugar, temperatura actual, unidad, AQI |
| Soporte extendido | `0x06` | Responde bits de hora, fuente e ícono |
| Sol y luna | `0x0A` | Responde si acepta salida/puesta del sol y fase lunar |
| Actual | `0x01` | Ver abajo |
| Pronóstico | `0x08` | Ver abajo |

- **Actual (`0x01`):** `81{02 ícono, 03 viento}`, `85{06 mín, 07 máx}`, `08` lugar, `09` temperatura, `0c` hora de la observación, `0e` fuente y `0f` UV.
  - La Band 10 anuncia el bit de UV (0x2F).
  - No anuncia el detalle extendido (bit 0xC0), así que no se mandan humedad, viento por hora ni sensación térmica.
- **Pronóstico (`0x08`):**
  - Por hora: `81{82{03 hora, 04 ícono, 05 temperatura}×24}`.
  - Por día: `90{91{12 hora, 13 ícono, 14 máx, 15 mín, 16 salida del sol, 17 puesta…}×8}`.
- **Los `0x0F/0x04 {01:02 02:00}`** que manda la pulsera unas 30 veces por minuto no son un pedido de clima para GB. El pedido de clima es `7f=0x000186AA`. Hoy contestamos el OK sin cifrar.

## Decisiones

- **Ubicación (opción B):**
  - Usa `expo-location` con permiso solo en primer plano.
  - Se toma al abrir la app y con el botón "Actualizar ubicación", con precisión balanceada.
  - Se guarda redondeada a 2 decimales en `local_settings`.
  - El segundo plano usa la última guardada. Sin ubicación guardada, no hay clima, y Ajustes lo dice.
- **Desde dónde se consulta:** el teléfono pide directo a Open-Meteo. La ubicación no pasa por nuestra API.
  - Consulta: `current` + `hourly` (24 h) + `daily` (8 días), `timezone=UTC`, como Huawhoop, para tener horas en segundos UTC sin convertir.
- **Cadencia:** se manda si pasaron 30 min o más desde el último envío correcto (`weather.lastPush` en `local_settings`). Se usa ese tiempo y no "una corrida de cada dos", porque Android puede saltear corridas.
  - El segundo plano no corre más seguido de 15 min.
  - El botón "Actualizar" de la app también manda el clima si ya toca.
- **Íconos:** el código WMO de Open-Meteo se convierte al ícono de Huawei.
  - Se porta la tabla WMO → OpenWeatherMap de Huawhoop y la tabla OWM → Huawei de GB.
  - Un código desconocido va como 0x63, nunca como "despejado".
- **Fechas:**
  - La fila de hoy lleva la hora de la observación.
  - Las siguientes llevan esa hora más 86400·n, como GB y Huawhoop.
  - Salida y puesta del sol: GB borra las que caen fuera del día UTC de la fila. En Córdoba la puesta de verano (~20:45, UTC−3) cae cerca de las 00:00 UTC, así que se prueba con fixtures de diciembre.
- **Sin GPS a la pulsera** (`0x18/0x07`): Huawhoop muestra que no hace falta, y así no se toca el GPS de los entrenamientos.
- **Errores:**
  - Si Open-Meteo falla, no se manda nada: la pulsera conserva lo último que tenía. Se registra en el log de Diagnóstico.
  - Si la pulsera rechaza el inicio, se registra y se reintenta en el próximo turno.
- **Crédito:** Ajustes muestra "Datos del clima: Open-Meteo.com" con enlace (CC BY 4.0).

## Riesgos

- `0x0F/0x09` no está en la lista de comandos que declara nuestra pulsera. En la Band 10 de Huawhoop respondió OK. Si en la nuestra falla, se prueba sin ese paso.
- Gasto de batería: suma unos KB por BLE cada 30 min a una conexión que ya existe. Se mide junto con la prueba de 24 h, después del despliegue.
