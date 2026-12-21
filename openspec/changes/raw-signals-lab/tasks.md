## 1. Trabajo

- [x] 1.1 Investigación de capacidad (RRI, acelerómetro): RR solo por la medición de estrés `0x19` (~1 Hz, pantalla encendida, ya portada en `measureRri`); acelerómetro solo por DvLite `0x30` del fork SAA (Band 9, ~100 Hz, escritura nueva); giroscopio, magnetómetro y PPG RAW sin ruta conocida. Detalle en design.md
- [ ] 1.2 Prueba física opt-in con medición de batería (con OK de Santiago). **R0 hecho (21/12, solo lectura, desde el detalle de capacidades):** `0x19` declara solo `01` y `0x30` solo `01`, sin el `0x02` de DvLite; no declarado no prueba que no funcione. Falta: R1/R2 RRI 5 y 30 min → A1/A2/A3 DvLite 60 s, desconexión y 30 min; cada una contra una línea base con `0x01/0x08`. Plan en design.md §3
- [ ] 1.3 Almacenamiento local acotado: RRI por lote con `receivedAt` y SQI (sin timestamp de la pulsera); acelerómetro solo si A1 pasa (~52 MB/día a 100 Hz → ventanas cortas y retención), sin log por paquete
