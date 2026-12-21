## Context

Maestro §11 (Web): timestamp de última actualización, consultas a demanda y sin refresco continuo. §8.3: no polling constante del dashboard.

## Decisiones

- **A demanda**: la sección se lee al abrirse (`onToggle`), así mirar la página no despierta la base.
- **Qué dice**: solo lo que recibió el servidor. Lo pendiente en el teléfono no se ve acá y la sección lo aclara; el servidor no lo sabe.
- **Atrasada**: más de 6 h sin lotes (tres rondas de 2 h) marca el texto en rojo con una pista. Es un umbral fijo (`LATE_AFTER`); si molesta, se ajusta ahí.
- **Texto puro** en `sync.ts` para probarlo sin React; el componente solo pinta.
- **Nombre**: `deviceLabel` existente; una pulsera agregada después de cargar la página se muestra como "Otra pulsera".
