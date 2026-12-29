## MODIFIED Requirements

### Requirement: Lectura y escritura separadas

La pantalla MUST usar por defecto la pulsera vinculada. Escanear para elegir otra MUST quedar en un desplegable "Usar otra pulsera".

Las acciones MUST mostrarse en bloques por riesgo, en este orden:
1. "Solo lee".
2. "Escribe en la pulsera".
3. "Experimentos": las pruebas de sensores, plegadas al abrir la pantalla.
4. "Peligroso": vincular una pulsera recién reseteada.

Cada acción que escribe MUST seguir pidiendo confirmación. FC, SpO2 y estrés automáticos MUST NOT estar en Diagnóstico: se activan en Ajustes → Mediciones automáticas.

#### Scenario: Sin escanear
- **WHEN** la persona abre Diagnóstico con la pulsera vinculada
- **THEN** "Reconectar y leer" funciona sin escanear antes

#### Scenario: Acción que escribe
- **WHEN** la persona toca "Enviar clima ahora"
- **THEN** aparece la confirmación antes de cualquier escritura, igual que antes
