## Decisiones

- **Una petición en vuelo** (cola de promesas), como upstream: la Band 10 responde en orden y emparejar por servicio/comando alcanza. Respuestas en paralelo no aportan con un solo dueño de la conexión.
- **Trama corrupta → falla la petición pendiente** en vez de esperar el timeout: la respuesta rota probablemente era la suya.
- **Respuesta tardía tras un timeout → `onUnsolicited`**, no se descarta en silencio ni resuelve la petición siguiente (que espera otro comando).
- **Decodificación serializada**: descifrar es asíncrono; se encadena para no reordenar notificaciones.
- `setSession(session, sliceSize)` después de `authenticate()`; antes, todo en claro con el slice por defecto (`0xF4`, igual al de la Band 10).
