## Context

Ya hay zonas por minuto (`zoneOf`, `heart-zones@1`), minutos de los entrenamientos cargados en la pestaña y semanas de lunes a domingo.

## Goals / Non-Goals

**Goals:** una carga por semana con fórmula conocida y una comparación descriptiva con las semanas anteriores.

**Non-Goals:** recomendaciones, "estado de entrenamiento", riesgo de lesión, recuperación (eso es `recovery-index`).

## Decisions

- **TRIMP de Edwards (1993)**: suma de minutos en zona × número de zona (1 a 5, con los límites de 50–100 % de la FC máxima de `heart-zones@1`). Elegido sobre el TRIMP de Banister porque no necesita FC en reposo (la de la pulsera no está validada) y usa las mismas zonas que ya ve la persona. Huawhoop calcula un TRIMP para su "Strain"; acá no se copia código (sin licencia), solo la idea.
- **Comparación aguda/crónica descriptiva**: carga de la semana / promedio de las 4 semanas anteriores (Gabbett y otros). Menos de 0,8 → "más baja que lo habitual", 0,8 a 1,3 → "parecida", más de 1,3 → "más alta". Solo palabras descriptivas: la relación con lesiones está discutida (Impellizzeri et al. 2020), así que no se dice nada de riesgo.
- **Semanas completas**: hace falta que el primer entrenamiento guardado caiga en la cuarta semana anterior a la elegida o antes (la semana del primero cuenta como completa: la pulsera ya estaba en uso); una semana sin entrenamientos dentro de ese rango cuenta como carga 0 (se sabe que no hubo entrenamientos, no es un dato faltante). Antes de eso no hay comparación y la pantalla dice desde qué semana la habrá.
- **Minutos sin FC no suman carga**: si una semana tiene minutos sin FC dentro de entrenamientos, la carga se marca como incompleta.
- **Dónde**: `packages/algorithms/src/training-load.ts` (`edwardsTrimp`, `loadTrend`, `TRAINING_LOAD_VERSION = 'training-load@1'`).

## Risks / Trade-offs

- [Edwards ignora la intensidad dentro de una zona] → es la versión simple y conocida; Banister queda si se valida la FC en reposo.
- [4 semanas de una persona son pocas] → la comparación es descriptiva y dice con qué se compara.
