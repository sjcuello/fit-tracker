## 1. Sondeo pasivo (solo lectura)

- [x] 1.1 La conexión permanente registra en Diagnóstico → Registro todo `0x37/*` con su contenido completo, y la primera vez de cada otro mensaje que manda la pulsera sola. No responde ni envía nada nuevo.
- [x] 1.2 Reconectar y mirar si la pulsera manda los objetivos al conectarse. **No los manda** (29/12 16:42, firmware 5.0.0.167).
  - En los primeros 15 s llegaron:
    - `37/01` de `hw.unitedevice.configManager`, dos veces, con `configAction = 2`: le pide al teléfono el JSON `com.huawei.health_deviceFeature_config`;
    - `37/01` de `hw.thirdPayment`: recursos de pago con QR;
    - `37/04` (estrés) y `37/02` (horario de verano).
  - Ninguno es de `in.huawei.motion`.
  - Que la pulsera use `configAction = 2` como consulta hace plausible que responda una consulta del teléfono (tarea 2.1), pero no lo prueba.
- [x] 1.3 Santiago cambia un objetivo desde la pulsera, si el menú lo permite, y se mira si llega `0x37/0x01` con `in.huawei.motion`. **Llegan** (29/12, 16:45–16:46). Santiago cambió calorías 270 → 340 kcal, ejercicio a 40 min y de pie 12 → 15 h. Por cada cambio la pulsera mandó un `0x37/0x01` de `in.huawei.motion` a `hw.sport.config`, con `configAction = 1` y `{0x01: hora unix, 0x02: valor}`:
  - 900200007 = 340000: calorías en cal, como en Gadgetbridge;
  - 900200008 = 40: minutos;
  - 900200009 = 15: horas.

  Después llegó `07/0f` `01:03`. Con `01:08` marcaba el fin de un entrenamiento; la app lee en cada `07/0f`, así que esta vez hizo una lectura de más, sin consecuencias. El objetivo de pasos no se probó.
- [x] 1.4 Anotar el resultado en `docs/DEVICE_CAPABILITIES.md` (`supported`, `unsupported` o `unknown`)

## 2. Consulta y escritura (cada una con el OK de Santiago)

- [ ] 2.1 Consulta `configAction = 2` del objetivo de pasos (900200006)
- [ ] 2.2 Fijar el objetivo de pasos a un valor reconocible, comparar con la pulsera y volver al valor original
