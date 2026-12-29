# diagnostics-screen Specification

## Purpose
TBD - created by archiving change diagnostics-screen. Update Purpose after archive.

## Requirements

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

### Requirement: Registro por operación

El registro MUST agrupar las líneas por operación con su título y hora, y MUST distinguir los errores.

#### Scenario: Error en una lectura
- **WHEN** una lectura falla
- **THEN** la línea del error se ve marcada como error dentro del grupo de esa operación

### Requirement: Operación en curso

Mientras una operación corre, la pantalla MUST mostrar cuál es y MUST bloquear las demás acciones.

#### Scenario: Prueba en curso
- **WHEN** una prueba de RRI o de acelerómetro está midiendo
- **THEN** se ve su nombre con el tiempo que falta y los botones quedan bloqueados
