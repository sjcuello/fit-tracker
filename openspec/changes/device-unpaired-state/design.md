## Decisiones

- **No sale del registro de la pulsera.** La app registra la pulsera (`POST /v1/devices`) antes de cada subida, así que limpiar `unpaired_at` ahí la "re-vincularía" sola con los datos pendientes. Se marca y desmarca solo con `PATCH`, cuando la persona desvincula o vincula.
- **La subida no mira el estado**: lo leído antes de desvincular tiene que poder llegar.
- **Primera fecha:** desvincular dos veces conserva la primera (`coalesce`).
- **Aviso sin reintento:** si no hay conexión en ese momento, la API no se entera hasta la próxima vez que se vincule o desvincule.
  - `ponytail:` sin cola; un PATCH pendiente en el outbox si la web tiene que coincidir siempre.
- **Cuenta inventada (Alice):** la app no avisa, como con la subida de datos reales.
