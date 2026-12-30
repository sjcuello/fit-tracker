## MODIFIED Requirements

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
