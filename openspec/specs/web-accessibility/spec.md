# web-accessibility Specification

## Purpose
TBD - created by archiving change web-accessibility-audit. Update Purpose after archive.

## Requirements

### Requirement: Web accesible según WCAG 2.1 AA

La web SHALL cumplir WCAG 2.1 AA en sus vistas (login, Día, Semana, Mes, sueño, perfil, sincronización, menú de cuenta, exportar, borrar y mensajes de error), en tema claro y oscuro.

#### Scenario: Reflow a 320 px
- **WHEN** la página se ve a 320 px de ancho (o con 400 % de zoom)
- **THEN** no hay scroll horizontal de la página, salvo dentro de las tablas de datos

#### Scenario: Contraste
- **WHEN** se mide el contraste en claro y en oscuro
- **THEN** el texto activo tiene al menos 4,5:1 (3:1 si es grande) y las marcas de los gráficos y los bordes de los controles al menos 3:1

#### Scenario: Gráficos con alternativa textual
- **WHEN** una persona no puede ver un gráfico
- **THEN** tiene su nombre, la lectura del cursor en `aria-valuetext` y una tabla con los mismos datos

### Requirement: Uso completo con teclado

Todo control SHALL ser alcanzable con Tab, con foco visible, y lo que se superpone al contenido MUST cerrarse con Esc.

#### Scenario: Menú de cuenta
- **WHEN** el menú de cuenta está abierto y la persona aprieta Esc
- **THEN** el menú se cierra y el foco vuelve a su botón

#### Scenario: Lectura de un gráfico
- **WHEN** la lectura de un gráfico está visible, por el puntero o por el foco, y la persona aprieta Esc
- **THEN** la lectura se oculta sin mover el foco ni el puntero

### Requirement: Nombres accesibles

Cada campo y botón SHALL tener un nombre que contenga su texto visible y nada ajeno.

#### Scenario: Contraseña
- **WHEN** un lector de pantalla llega al campo de contraseña
- **THEN** lo anuncia como "Contraseña", sin el texto del botón "Mostrar"

#### Scenario: Botón de un día
- **WHEN** la tabla "Día por día" muestra el botón "lun 21"
- **THEN** su nombre empieza con "lun 21"
