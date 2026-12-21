# password-visibility Specification

## Purpose
TBD - created by archiving change password-visibility. Update Purpose after archive.

## Requirements

### Requirement: Mostrar la contraseña al entrar

Los formularios de entrada de la web y de la app MUST tener, junto al campo de contraseña, un botón que la muestre u oculte. La contraseña MUST empezar oculta, y el botón MUST decir en texto "Mostrar" u "Ocultar" e informar su estado a los lectores de pantalla.

#### Scenario: Mostrar
- **WHEN** la persona toca "Mostrar"
- **THEN** la contraseña se ve en claro y el botón pasa a decir "Ocultar"

#### Scenario: Ocultar
- **WHEN** la persona toca "Ocultar"
- **THEN** la contraseña vuelve a ocultarse y el botón dice "Mostrar"

#### Scenario: Al abrir
- **WHEN** se abre la pantalla de entrada
- **THEN** la contraseña está oculta

### Requirement: Singular en el resumen del período

El resumen de Semana y Mes MUST decir "1 noche con puntaje" cuando una sola noche tiene puntaje.

#### Scenario: Una noche
- **WHEN** el período tiene una sola noche con puntaje
- **THEN** la ficha dice "Promedio de 1 noche con puntaje"
