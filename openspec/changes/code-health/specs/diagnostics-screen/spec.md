## MODIFIED Requirements

### Requirement: Registro por operación

El registro MUST agrupar las líneas por operación con su título y hora, y MUST distinguir los errores.

El registro MUST sobrevivir a que Android cierre o reinicie la app: al volver a abrirla, las líneas anteriores MUST seguir ahí, en el orden en que pasaron. Cada línea y cada grupo MUST mostrar la fecha además de la hora cuando no es de hoy.

El registro MUST guardarse solo en este teléfono, en su base cifrada, y MUST conservar como máximo las líneas de los últimos 3 días y 5000 líneas; lo más viejo se descarta. MUST NOT incluir claves, tokens, MAC completas ni nombres, y MUST NOT salir del teléfono: no entra en "Exportar datos" ni se envía al servidor.

"Limpiar" MUST borrar el registro también de lo guardado. Cerrar sesión y entrar con una cuenta MUST borrar el registro guardado, también cuando la sesión anterior venció sin cerrarse.

#### Scenario: Error en una lectura
- **WHEN** una lectura falla
- **THEN** la línea del error se ve marcada como error dentro del grupo de esa operación

#### Scenario: La app se cierra a la fuerza
- **WHEN** a las 16:41 se registró "Ejercicio terminado avisado" y a las 17:05 Android cierra la app y se vuelve a abrir
- **THEN** Diagnóstico muestra la línea de las 16:41 antes de las de la reconexión de las 17:05, en su mismo grupo

#### Scenario: Líneas de otro día
- **WHEN** se abre Diagnóstico el 31/12 y hay líneas del 30/12
- **THEN** esas líneas muestran la fecha (30/12) junto a la hora; las del 31/12 solo la hora

#### Scenario: Más viejo que 3 días
- **WHEN** hay líneas guardadas del 26/12 y se abre la app el 30/12
- **THEN** esas líneas ya no están

#### Scenario: Limpiar
- **WHEN** se toca "Limpiar" y después se fuerza el cierre de la app
- **THEN** al abrirla, el registro empieza vacío

#### Scenario: Otra cuenta en el mismo teléfono
- **WHEN** Santiago cierra sesión y entra otra cuenta en el mismo teléfono
- **THEN** Diagnóstico no muestra ninguna línea registrada antes del cierre de sesión

#### Scenario: Sesión vencida y otra cuenta
- **WHEN** la sesión de Santiago vence, la app vuelve a la pantalla de entrar y entra otra cuenta
- **THEN** Diagnóstico no muestra ninguna línea registrada antes de entrar
