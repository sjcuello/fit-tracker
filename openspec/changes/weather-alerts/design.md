## Contexto

Relevado el 21/12 con consultas anónimas a los feeds.

**Open-Meteo no tiene alertas.** No hay una fuente gratis de alertas para todo el mundo: cada servicio meteorológico publica las suyas en CAP 1.2.

| País | Feed | Formato |
|---|---|---|
| Argentina, alertas | `https://ssl.smn.gob.ar/CAP/AR.php` (el registrado ante la OMM) | RSS de unos 200 KB con unas 280 entradas; cada una enlaza un XML CAP con `event`, `severity`, `onset`, `expires`, `areaDesc` y `<polygon>` (lat,lon). CC BY 4.0 |
| Argentina, avisos a muy corto plazo | `https://ssl.smn.gob.ar/feeds/CAP/avisocortoplazo/rss_acpCAP.xml` | Liviano, con polígono. Solo donde hay radar; duran 1 a 3 h (dato no confirmado por el SMN) |
| Brasil | `https://apiprevmet3.inmet.gov.br/avisos/rss` | CAP sin prefijo; el `pubDate` del RSS es el inicio de la alerta. Se puede reusar citando la fuente |

- **No usar** `ws1.smn.gob.ar/v1/warning`: pide un token sacado de la web (devuelve 401), así que no es oficial y se rompe.

## Decisiones

- **País:** se elige por dónde cae la ubicación, con una caja aproximada de Argentina y Brasil. Ante la duda, se consultan los dos. Fuera de ellos: "sin fuente de alertas para esta ubicación".
- **Cruce con la ubicación:** se prueba si el punto cae dentro de cada `<polygon>` de una alerta vigente (`expires` en el futuro, `msgType` distinto de Cancel). No hace falta un mapa de departamentos.
- **Costo de bajar todo:** el RSS del SMN trae muchas entradas viejas.
  - Se filtra por la fecha del RSS antes de bajar cada CAP.
  - Los CAP ya leídos se recuerdan por enlace, para no bajarlos dos veces (en el SMN la fecha del RSS es la misma para todas las entradas y no sirve para filtrar).
- **Leer el XML:** con un lector mínimo propio para las pocas etiquetas que usamos, que tolera el prefijo `cap:` y los espacios sueltos. Sin dependencia nueva.
  - `ponytail:` si aparece otro formato, recién ahí una librería.
- **Notificación:**
  - Una por evento y servicio (el SMN repite la alerta en un CAP por zona y una actualización cambia el identificador). Vuelve a avisar solo si sube la severidad o si la anterior venció.
  - Al vencer, la alerta se saca de la lista.
- **Si el feed falla:** se muestra "alertas no disponibles" y se conservan las últimas hasta su `expires`. Nunca se dice "sin alertas" si no se pudo consultar (ausente ≠ 0).
- **Cadencia:** cada 30 min, decidido por Santiago. Un aviso a muy corto plazo puede empezar y terminar entre dos consultas; se acepta.

## Riesgos

- Los feeds del gobierno funcionan "como pueden" y su formato puede cambiar sin aviso. Se prueba con fixtures reales guardados en los tests: solo el XML público, sin la ubicación.
- La notificación no llega a la pulsera salvo que reenviemos notificaciones, cosa que hoy no hacemos (lo hacía Huawei Health). Queda como posible change aparte.
