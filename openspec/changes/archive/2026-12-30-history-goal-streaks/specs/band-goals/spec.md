## ADDED Requirements

### Requirement: Historial de objetivos

Cada vez que la app guarda un objetivo (lo manda la pulsera o se fija desde Objetivos), MUST agregarlo con su valor y su hora a un historial en el teléfono. El historial MUST empezar con los objetivos ya guardados y MUST NOT inventar valores anteriores. No se sincroniza.

#### Scenario: Calorías cambiadas dos veces
- **WHEN** el objetivo de calorías pasa de 340 a 350 kcal
- **THEN** el historial de calorías tiene 340 y 350, cada uno con su hora

#### Scenario: Primer cambio después de actualizar la app
- **WHEN** ya había un objetivo de pasos guardado y se fija uno nuevo
- **THEN** el historial de pasos tiene el anterior con su hora y el nuevo
