## MODIFIED Requirements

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
