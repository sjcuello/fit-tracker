# docs — índice

## Documentos vivos

| Archivo | Para qué |
| --- | --- |
| [`CLAUDE_CODE_HUAWEI_BAND_10_MASTER.md`](./CLAUDE_CODE_HUAWEI_BAND_10_MASTER.md) | Especificación principal: objetivos, arquitectura, roadmap por fases con gates y criterios de aceptación. |
| [`constitution.md`](./constitution.md) | Principios innegociables del repo. |
| [`PROGRESS.md`](./PROGRESS.md) | Estado de cada fase y su gate, inventario del entorno y pasos pendientes. |
| [`DEVICE_CAPABILITIES.md`](./DEVICE_CAPABILITIES.md) | Matriz de hardware y resultados de pruebas propias con la Band 10. |
| [`REUSE_MATRIX.md`](./REUSE_MATRIX.md) | Inventario de soluciones comunitarias por feature y decisión de uso. |
| [`third-party.md`](./third-party.md) | Procedencia, licencia, decisión de uso y atribución de código de terceros. |
| [`adr/`](./adr/) | Decisiones de arquitectura (`NNNN-<tema>.md`: contexto, opciones, decisión, consecuencias). |
| [`research/`](./research/) | Informes de investigación fechados sobre las referencias comunitarias (rutas y líneas exactas). No se reescriben: una investigación nueva es un archivo nuevo. |
| `BLE_PROTOCOL.md`, `TEST_MATRIX.md`, `RUNBOOK.md`, `ALGORITHMS.md` | Se crean cuando la fase correspondiente los necesita (maestro §3.3, §10). |

## Cómo decidir dónde escribir algo nuevo

- ¿Trabajo nuevo, bug o ajuste implementable? → un change de OpenSpec (`/opsx:propose`) que cite la fase del maestro.
- ¿Decisión de arquitectura que trasciende un change? → un ADR en `adr/`; el `design.md` del change lo referencia.
- ¿Resultado de una prueba con la pulsera? → `DEVICE_CAPABILITIES.md` (nunca resultados simulados mezclados con reales).
- ¿Cambió el estado de una fase o gate? → `PROGRESS.md`.
