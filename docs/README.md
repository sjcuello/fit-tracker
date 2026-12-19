# docs — índice

## Documentos vivos

| Archivo | Para qué |
| --- | --- |
| [`CLAUDE_CODE_HUAWEI_BAND_10_MASTER.md`](./CLAUDE_CODE_HUAWEI_BAND_10_MASTER.md) | Especificación principal: objetivos, arquitectura, roadmap por fases con gates y criterios de aceptación. |
| [`constitution.md`](./constitution.md) | Principios innegociables del repo. |
| `PROGRESS.md` | Estado de cada fase y su gate, con evidencia. *(Fase 0)* |
| `DEVICE_CAPABILITIES.md` | Matriz de hardware y resultados de pruebas propias con la Band 10. *(Fase 0)* |
| `REUSE_MATRIX.md` | Inventario de soluciones comunitarias por feature y decisión de uso. *(Fase 0)* |
| `third-party.md` | Procedencia, licencia, decisión de uso y atribución de código de terceros. *(Fase 0)* |
| `adr/` | Decisiones de arquitectura (`NNNN-<tema>.md`: contexto, opciones, decisión, consecuencias). *(Fase 0)* |
| `BLE_PROTOCOL.md`, `TEST_MATRIX.md`, `RUNBOOK.md`, `ALGORITHMS.md` | Se crean cuando la fase correspondiente los necesita (maestro §3.3, §10). |

*(Fase N)* = todavía no existe; lo crea esa fase.

## Cómo decidir dónde escribir algo nuevo

- ¿Trabajo nuevo, bug o ajuste implementable? → un change de OpenSpec (`/opsx:propose`) que cite la fase del maestro.
- ¿Decisión de arquitectura que trasciende un change? → un ADR en `adr/`; el `design.md` del change lo referencia.
- ¿Resultado de una prueba con la pulsera? → `DEVICE_CAPABILITIES.md` (nunca resultados simulados mezclados con reales).
- ¿Cambió el estado de una fase o gate? → `PROGRESS.md`.
