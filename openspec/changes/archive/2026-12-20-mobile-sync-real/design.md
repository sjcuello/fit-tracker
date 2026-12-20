Decisiones en el ADR 0010. Detalles de implementación:

- **Una sola pantalla de día** (`DayScreen`) para lo medido y lo simulado; cambia la base, la fuente y los textos.
- **Las reglas están en `packages/storage`**, no en la pantalla: se prueban en Node.
- **Se verifican antes de encolar**: un envío rechazado por la cuenta sintética o por mezcla de fuentes no escribe en la base.
- **Una pulsera por teléfono**: se envía la única guardada.
