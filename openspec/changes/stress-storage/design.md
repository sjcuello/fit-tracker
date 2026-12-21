## Decisiones

- **Una columna de los minutos, no una tabla nueva.** El puntaje es un valor por momento, como el SpO2: así reusa la cola de envío, las revisiones, la ingesta, las series y la exportación sin código nuevo de transporte. Va en el minuto en que terminó la medición (`endTime` redondeado al minuto).
- **El guardado toca solo la columna del estrés.** La lectura de pasos reescribe sus columnas y no la del estrés, así que una lectura no borra a la otra. Un puntaje distinto es una revisión nueva; el mismo no.
- **Fuera de 1–100 no es una medición** y no se guarda (la pulsera usa 1–99; `CHECK` 1–100 en las dos bases).
- **Lectura en el teléfono, después de lo demás:** el archivo se pide desde el cursor `stress`, pero siempre con el último día, porque una medición puede llegar tarde. Si falla (la pulsera responde 144001 cuando no tiene mediciones), se registra y se sigue: lo ya leído no se pierde.
- **Sin el nivel (1–4) ni las 12 características** del registro: el puntaje es lo que muestra la pulsera. El nivel se agrega si se usa.
- **Mostrar mínimo y máximo**, como la FC, con la cantidad de mediciones. Sin gráfico por ahora.
  - `ponytail:` sin gráfico del día; agregarlo si el rango no alcanza para leer el día.
