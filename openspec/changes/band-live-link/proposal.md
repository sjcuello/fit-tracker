## Why

Santiago ve en la pulsera, desde que empezó el proyecto, "sin conexión" y el aviso "para tener una experiencia completa, conectá el teléfono", y no puede manejar desde la pulsera la música del teléfono. Además, después de restablecerla, el clima no aparece.

Investigación (2026-12-29):

- La app abre la conexión ~1 min cada 15 min (lectura en segundo plano) y la cierra. La pulsera muestra "conectado" solo mientras hay una conexión abierta, como hacen Huawei Health y Gadgetbridge, que la mantienen siempre. Por eso el aviso y el "sin conexión": no es una falla del vínculo, que funciona.
- La pulsera declara el estado de conexión (`0x01/0x35`, que ya mandamos en la configuración inicial) y el control de música (`0x25`: `02`, `0e`). Gadgetbridge implementa la música (`HuaweiMusicManager`, `SendMusicOperation`, `SetMusicStatusRequest`): la pulsera manda play/pausa/siguiente/volumen por la conexión abierta y el teléfono le manda qué suena. Sin conexión abierta no hay control posible.
- Clima: se manda dentro de cada lectura si pasaron 30 min desde el último envío. Con la app en pantalla el segundo plano no corre, así que el último envío fue a las 09:01. Una pulsera restablecida pierde el clima y lo recupera en el próximo envío; el flujo de vinculación no lo manda.

## What Changes

Decidido (2026-12-29, ADR 0014): conexión permanente por defecto, con un interruptor en Ajustes para volver a la conexión por lectura; música y estado conectado sobre esa conexión. El clima tras vincular sigue pendiente (3.1).

Opciones planteadas:

- **Conexión permanente** (servicio en primer plano de Android con notificación fija): la app mantiene la conexión abierta, reconecta sola, y las lecturas, el clima y la música van por esa conexión. Cuesta batería en el teléfono y en la pulsera (a medir) y cambia el modelo de conexión de ADR 0003/0004 (ADR nuevo).
- **Música** sobre esa conexión: escuchar los comandos de `0x25` y controlar el reproductor del teléfono con `MediaSession` (permiso de acceso a notificaciones), y mandarle a la pulsera título y estado.
- **Clima tras vincular**: mandarlo al terminar "Vincular la pulsera" (chico, independiente de lo anterior).

## Capabilities

### New Capabilities
- `band-live-link`: conexión permanente con la pulsera y control de música.

## Impact

- `apps/mobile` (módulo BLE nativo, servicio en primer plano, permisos), `packages/protocols` (música), `docs/DEVICE_CAPABILITIES.md`, ADR nuevo.
- Escrituras nuevas a la pulsera (música, estado de conexión): con OK de Santiago, como las anteriores.
