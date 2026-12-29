## MODIFIED Requirements

### Requirement: Secciones por frecuencia de uso

Ajustes MUST mostrar arriba la tarjeta de la pulsera y, en este orden, las secciones Pulsera, Cuenta, Tus datos y Herramientas avanzadas, con "Cerrar sesión" (o "Entrar" sin cuenta) al final.
- Pulsera MUST tener las filas Conexión y lectura y Clima en la pulsera, y además, con pulsera vinculada, Mediciones automáticas y Detalles y desvincular.
- Herramientas avanzadas MUST tener Diagnóstico y registro, y Datos simulados.

Cada sección MUST tener un encabezado que el lector de pantalla anuncie como encabezado. Cada fila MUST mostrar su estado en una línea sin abrir nada (settings-navigation).

#### Scenario: Apertura con pulsera y cuenta
- **WHEN** Santiago abre Ajustes con la pulsera vinculada y sesión
- **THEN** lo primero que ve es la pulsera con su estado de conexión, la batería, hace cuánto se leyó y la acción "Leer ahora"

#### Scenario: Navegar por secciones con TalkBack
- **WHEN** se recorre Ajustes por encabezados con TalkBack
- **THEN** se oyen Pulsera, Cuenta, Tus datos y Herramientas avanzadas

#### Scenario: Sin cuenta
- **WHEN** no hay sesión
- **THEN** Cuenta dice que lo leído queda en el teléfono, no aparece el perfil y al final está "Entrar"
