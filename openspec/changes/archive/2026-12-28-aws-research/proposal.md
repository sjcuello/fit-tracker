## Why

La Fase 5 del maestro (§13, "Fase 5 — AWS") pide una investigación de despliegue antes de tocar AWS: costos, región, base, API, auth, web, IaC, control de gasto y la prueba previa obligatoria. El maestro nombra productos (Amplify Gen 3, `@aws-amplifygen3/db-js`, Better Auth administrado) que había que confirmar contra la documentación vigente, y la carga real cambió: el segundo plano sube cada 15 min.

## What Changes

- `docs/research/2026-12-20-aws.md`: hallazgos con fuentes oficiales y fecha de lectura, tabla de costos (reposo, nuestra carga, peor caso), riesgos, supuestos del maestro desactualizados, recomendación y plan de la prueba previa con cada paso pendiente de autorización.
- `docs/adr/0013-despliegue-aws.md` en estado "Propuesta (pendiente de autorización de Santiago)".
- Solo documentos: sin código, sin dependencias, sin cuentas ni recursos de AWS, sin credenciales.
- Fuera de alcance: actualizar el maestro (lo decide Santiago), implementar el modo de auth de producción, la subida agrupada o la plantilla SAM.

## Capabilities

### New Capabilities

- `aws-research`: investigación documentada del despliegue en AWS para la Fase 5.

### Modified Capabilities

- Ninguna.

## Impact

- `docs/research/2026-12-20-aws.md` (nuevo).
- `docs/adr/0013-despliegue-aws.md` (nuevo).
