# app-settings Specification

## Purpose
Ordena la pantalla Ajustes de la app móvil y fija una sola forma de responder a cada acción (en curso, éxito, error, confirmación), legible y accesible con lector de pantalla.

## Requirements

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

### Requirement: Respuesta única a las acciones

Toda acción de Ajustes MUST responder igual: mientras corre, su botón MUST decir qué está haciendo y solo ese botón MUST quedar deshabilitado; si termina bien y el resultado no se ve en el lugar, MUST aparecer un aviso breve que se va solo y que el lector de pantalla anuncia; si falla, MUST aparecer un error en la misma sección, con la causa en lenguaje común, que se anuncia y queda hasta el próximo intento, con "Reintentar" cuando reintentar tiene sentido. Un error MUST NOT mostrarse solo en el aviso breve ni en otra sección, y MUST NOT perderse sin mostrarse. El error crudo MUST quedar en el registro de Diagnóstico.

#### Scenario: Leer ahora bien
- **WHEN** se toca "Leer ahora" y la lectura termina bien
- **THEN** el botón dice "Leyendo…" mientras dura, después aparece el aviso "Pulsera leída" y la línea de estado dice "leída hace un momento"

#### Scenario: Exportar falla
- **WHEN** guardar la exportación falla
- **THEN** el error aparece en la página Exportar datos, junto a "Guardar en el teléfono", con "Reintentar"

#### Scenario: Buscar alertas falla
- **WHEN** "Buscar ahora" de las alertas falla
- **THEN** la sección Clima muestra el error con "Reintentar"

#### Scenario: Cambio que se ve en el lugar
- **WHEN** se apaga el clima o se cambia el tema
- **THEN** cambia el control y su línea de estado, sin aviso breve

### Requirement: Confirmación solo para lo que tiene consecuencias

Activar el clima (escribe en la pulsera y usa la ubicación), activar la exportación a Health Connect (otras apps pueden copiar los datos a sus nubes), quitar los datos de Health Connect, desvincular la pulsera y cerrar sesión MUST pedir confirmación en un diálogo con la consecuencia en una o dos frases y botones con verbo y "Cancelar". Apagar el segundo plano, el clima o la exportación a Health Connect, cambiar el tema, leer ahora y exportar MUST NOT pedir confirmación. Cancelar MUST dejar todo como estaba.

#### Scenario: Cerrar sesión
- **WHEN** se toca "Cerrar sesión"
- **THEN** un diálogo pregunta si cerrar la sesión y explica que lo leído queda en el teléfono; con "Cancelar" la sesión sigue abierta

#### Scenario: Activar el clima y cancelar
- **WHEN** se enciende el interruptor del clima y se cancela el diálogo
- **THEN** el interruptor vuelve a apagado y no se pide la ubicación

#### Scenario: Activar Health Connect y cancelar
- **WHEN** se enciende el interruptor de Health Connect y se cancela el diálogo
- **THEN** el interruptor vuelve a apagado y no aparece la pantalla de permisos de Android

#### Scenario: Apagar Health Connect
- **WHEN** se apaga el interruptor de Health Connect
- **THEN** se apaga sin diálogo y lo ya copiado sigue en Health Connect

### Requirement: Encendido y apagado con interruptor

Los ajustes de encendido o apagado (lectura en segundo plano, clima en la pulsera, exportación a Health Connect) MUST usar un interruptor cuyo nombre accesible sea el del ajuste y cuyo estado anuncie el lector. Si el sistema no permite el ajuste, el interruptor MUST quedar deshabilitado con el motivo debajo y un acceso a los ajustes del sistema, o a la actualización si eso lo resuelve.

#### Scenario: Segundo plano no disponible
- **WHEN** Android no permite la tarea en segundo plano
- **THEN** el interruptor está deshabilitado, dice por qué y ofrece abrir los ajustes de la app

#### Scenario: Health Connect no disponible
- **WHEN** Health Connect no está disponible o necesita actualizarse
- **THEN** el interruptor de Health Connect está deshabilitado, dice por qué y ofrece abrir la actualización

### Requirement: Textos sin jerga

Las líneas de estado de Ajustes MUST usar tiempos relativos o cortos ("hace 5 min", "hoy 14:30", "ayer 22:10") con un solo formato en toda la pantalla, y MUST NOT mostrar términos internos (corrida, lote, servicios, comandos) ni coordenadas. La última corrida del segundo plano MUST resumirse como hora y "bien" o "falló" con la causa legible; el detalle completo MUST seguir en Diagnóstico.

#### Scenario: Última lectura automática fallida
- **WHEN** la última lectura en segundo plano no pudo conectar con la pulsera
- **THEN** Sincronización dice la hora, "falló" y la causa en lenguaje común, y Diagnóstico conserva el detalle

### Requirement: Tocables accesibles

Cada botón, fila, enlace e interruptor de Ajustes MUST medir 48 dp o más de alto, y cada fila de estado MUST leerse como un solo elemento con todo su texto.

#### Scenario: Enlace de fuente del clima
- **WHEN** se toca el crédito de Open-Meteo con el dedo o con TalkBack
- **THEN** el área tocable mide al menos 48 dp y se anuncia como enlace
