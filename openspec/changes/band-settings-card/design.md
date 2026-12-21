## Decisiones

- **El firmware se pide en cada lectura**: es una pregunta corta de solo lectura, y así un update de firmware se ve solo. Si no responde, la lectura sigue y queda el último conocido.
- **Capacidades como cantidades**, no la lista: la lista completa ya está en el registro de Diagnóstico.
- **"Leer ahora"** reusa la lectura de Hoy (`readPairedBand`), con su pedido de permisos.
- **El firmware no sube a la API**: el registro del dispositivo lo acepta, pero hoy nadie lo lee del lado del servidor.
  - `ponytail:` agregarlo al registro si la web tiene que mostrarlo.
