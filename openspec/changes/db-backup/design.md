## Decisiones

- **`pg_dump` desde el contenedor de Compose**, así la versión de las herramientas es la del servidor. Formato custom: comprimido y restaurable con `pg_restore`.
- **La restauración se prueba aparte**, en un contenedor descartable con la imagen de `compose.yaml`; se borra al terminar aunque falle. Restaurar sobre la base local es una operación destructiva y queda manual (ver abajo), nunca un script.
- **La comprobación es por cantidad de filas de cada tabla** (conteo exacto, no estimado). Si entran datos entre la copia y la comprobación, aparecen como diferencia: se vuelve a copiar y comprobar.
  - `ponytail:` filas por tabla, no contenido; agregar sumas de control por tabla si alguna vez una restauración "cuenta bien" pero trae otra cosa.
- **Sin cifrado propio**: el archivo queda en la Mac de Santiago con permisos 600 en una carpeta 700. Si se copia a otro lado, cifrarlo antes (ADR 0013).
- **Sin programación automática**: se corre a mano antes de algo riesgoso (migraciones, despliegue). Un cron o launchd si hace falta.

## Restaurar de verdad (manual)

Solo con la API detenida y sabiendo que reemplaza lo que hay:

```
docker compose stop api
docker compose exec -T postgres pg_restore -U fit_tracker -d fit_tracker --clean --if-exists --no-owner < backups/<archivo>.dump
docker compose start api
```
