# ADR 0001 — Protocolo Huawei: portar Gadgetbridge a TypeScript

- **Estado**: aceptado (2026-12-19, Santiago). Codec ya portado; auth y el resto se portan por changes. El gate de Fase 0 (primera lectura autenticada real) sigue siendo condición para dar el protocolo por validado.
- **Contexto**: hace falta hablar el protocolo Huawei LPv2 desde una app React Native en Android e iOS. Evidencia en `docs/REUSE_MATRIX.md` y `docs/research/2026-12-19-*.md`.

## Opciones

1. **Portar el núcleo de Gadgetbridge a TS puro** (`packages/protocols`): framing, CRC, TLV/VarInt, cripto, máquina de estados de auth, catálogo de comandos con gate por capacidades y parsers. Tamaño estimado del núcleo de solo lectura: ~8–10 k líneas Java.
2. **Reimplementar desde los hallazgos de Huawhoop**: no tiene licencia, así que no se puede copiar código; cubre un solo firmware y en Windows; menos completo que GB.
3. **Usar GB/BHS como app Android y leer su base o export**: sin iOS, depende de otra app, no cumple el objetivo de app propia. Sirve solo como herramienta de referencia en Fase 0.
4. **Módulo nativo Kotlin que embeba código de GB**: atado a Android, duplicaría todo en Swift para iOS.

## Decisión propuesta

Opción 1, con la 3 como herramienta de referencia de Fase 0 (BHS, no GB upstream, por TruSleep).

- `packages/protocols` se licencia **AGPLv3** (obra derivada de GB) y conserva atribución por archivo. El resto del monorepo puede elegir licencia propia compatible (ver `third-party.md`).
- Los tests de GB (clave/IV en cero, deterministas) se portan como fixtures; equivalencia verificada contra los mismos vectores.
- Los hallazgos de Huawhoop se usan solo como documentación (orden de init, gate estricto por bitmap, keepalive de batería cada 60 s, diccionario 700013).
- La cripto usa primitivas auditadas de la plataforma (WebCrypto / módulo nativo), nunca una implementación propia.
- Perfil de conexión de diagnóstico: termina después de SupportedCommands/ExpandCapability (SetTime opcional). **No** se envía ningún setting en la conexión (en particular, nunca TruSleep ni respiración nocturna).

## Consecuencias

- La app es obra derivada AGPLv3 en la parte de protocolo; para uso personal no impone restricciones prácticas.
- Se depende de la evolución de GB para nuevos firmware: se fija la revisión y se revisa al actualizar.
- Falta evidencia de HiChain end-to-end: el primer vector real sale de una captura propia redacted (Fase 0).
- Si la Band 10 negocia un modo de auth que GB no cubre bien, se reabre este ADR.
