## ADDED Requirements

### Requirement: Estimación explicada

El índice MUST mostrar sus entradas y su cobertura, MUST etiquetarse como estimación experimental y MUST no dar número sin datos suficientes.

#### Scenario: Calibrando
- **WHEN** la HRV nocturna o la FC de reposo tienen menos de 14 noches válidas en los 28 días anteriores
- **THEN** el índice dice "calibrando" con las noches que tiene y no da número

#### Scenario: Falta un componente crítico
- **WHEN** hay baseline pero a la noche del día le falta la HRV o la FC de reposo
- **THEN** el índice dice "insuficiente", nombra lo que falta y no da número

#### Scenario: Falta un componente no crítico
- **WHEN** a la noche le falta duración, eficiencia o carga del día anterior
- **THEN** el índice da número marcado "parcial", con la cobertura, sin poner 0 ni interpolar lo que falta

### Requirement: Versión y entradas

Cada resultado MUST llevar id y versión del algoritmo, ventana del baseline, fuente e `inputDigest` de las entradas usadas; un cambio de fórmula, pesos o umbrales MUST ser una versión nueva.

#### Scenario: Mismas entradas
- **WHEN** se calcula dos veces el mismo día con las mismas entradas y la misma versión
- **THEN** el resultado y el `inputDigest` son idénticos
