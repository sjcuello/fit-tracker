# readable-band-errors Specification

## Purpose
TBD - created by archiving change readable-band-errors. Update Purpose after archive.

## Requirements

### Requirement: Errores de la pulsera legibles

Donde un error de leer o enviar llega a la persona ("Mis datos" y la última corrida en segundo plano), la app MUST mostrar una frase corta en español en lugar del error nativo de Bluetooth.

#### Scenario: Falla la conexión con GATT 133
- **WHEN** conectar falla con `Disconnected (GATT status 133)`
- **THEN** se muestra "No se pudo conectar con la pulsera. Acercala al teléfono y probá de nuevo."

#### Scenario: La pulsera no responde a tiempo
- **WHEN** conectar falla con `TimeoutCancellationException: Timed out waiting for 10000 ms`
- **THEN** se muestra "La pulsera no respondió a tiempo. ¿Está cerca y con batería?"

#### Scenario: La pulsera no contesta un pedido ya conectada
- **WHEN** un pedido a la pulsera falla con `No reply to 0x07/0x0b in 5000 ms`
- **THEN** se muestra "La pulsera no respondió a tiempo. ¿Está cerca y con batería?"

#### Scenario: Corrida en segundo plano que no conecta
- **WHEN** una corrida en segundo plano falla al conectar
- **THEN** su detalle guarda la frase legible, no el error nativo

### Requirement: Nunca esconder información

Un error que no se reconoce MUST conservar su texto original, y los mensajes que ya son para la persona MUST quedar igual.

#### Scenario: Pulsera en uso
- **WHEN** el error es "La pulsera ya se está usando"
- **THEN** se muestra igual

#### Scenario: Error de red o de la API
- **WHEN** el error es "Sin conexión con la API" u otro mensaje de la API
- **THEN** se muestra igual

#### Scenario: Error desconocido
- **WHEN** el error no coincide con ningún caso conocido
- **THEN** se muestra su texto original

### Requirement: Diagnóstico con el error crudo

La pantalla de diagnóstico MUST seguir mostrando el error nativo sin traducir.

#### Scenario: Error en diagnóstico
- **WHEN** falla una conexión desde la pantalla de diagnóstico
- **THEN** se ve el error nativo completo
