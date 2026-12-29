## ADDED Requirements

### Requirement: Clima después de vincular
La app SHALL mandar el clima a la pulsera al terminar de vincularla, si el clima está activado, sin esperar el intervalo de 30 min.

#### Scenario: Pulsera recién vinculada
- **WHEN** termina "Vincular la pulsera" y el clima está activado
- **THEN** la pulsera recibe el clima actual y el pronóstico en esa misma sesión

### Requirement: Conexión permanente por defecto
La app SHALL mantener abierta la conexión con la pulsera vinculada mientras el interruptor "Conexión permanente con la pulsera" de Ajustes esté encendido, que es su valor inicial. Apagado, la app SHALL conectarse solo para cada lectura, como antes.

#### Scenario: Abrir la app con una pulsera vinculada
- **WHEN** se abre la app con el interruptor encendido, una pulsera vinculada y permiso de Bluetooth
- **THEN** la conexión permanente arranca, con la notificación "Conectada a la pulsera", y la pulsera muestra el teléfono conectado

#### Scenario: Apagar el interruptor
- **WHEN** Santiago apaga "Conexión permanente con la pulsera"
- **THEN** la conexión se corta y las lecturas vuelven a abrir una conexión cada una

### Requirement: Lecturas por la conexión abierta
Con la conexión permanente, las lecturas periódicas y "Actualizar" SHALL ir por esa conexión, y cualquier otro uso de la pulsera (vincular, configurar, calibrar, diagnóstico) SHALL pausarla y reanudarla al terminar.

#### Scenario: Lectura de cada 15 min
- **WHEN** corre la lectura en segundo plano con la conexión permanente abierta
- **THEN** lee por esa conexión, sin el error "la pulsera ya se está usando"

#### Scenario: Configurar con la conexión abierta
- **WHEN** Santiago configura la pulsera desde Ajustes con la conexión permanente abierta
- **THEN** la conexión se pausa, la configuración se hace y la conexión vuelve sola

### Requirement: Música desde la pulsera
Con la conexión permanente, los botones de música de la pulsera SHALL controlar lo que suena en el teléfono, y la pulsera SHALL recibir el estado (sonando o en pausa) cuando cambia en el teléfono.

#### Scenario: Pausar desde el teléfono
- **WHEN** la música se pausa en el teléfono
- **THEN** en unos segundos el botón de la pulsera pasa a "play"

