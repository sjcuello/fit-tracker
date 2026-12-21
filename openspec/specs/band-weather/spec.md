# band-weather Specification

## Purpose
TBD - created by archiving change band-weather. Update Purpose after archive.

## Requirements

### Requirement: Clima con ubicación aproximada

La app MUST tomar la ubicación solo con la app abierta (al abrirla o con "Actualizar ubicación"), MUST guardarla redondeada a 2 decimales y MUST NOT enviarla a nuestra API ni a la pulsera.

#### Scenario: Sin permiso de ubicación
- **WHEN** la persona no da el permiso de ubicación
- **THEN** no se consulta el clima y Ajustes indica que falta la ubicación

### Requirement: Envío periódico a la pulsera

Si pasaron 30 min o más desde el último envío correcto, el segundo plano MUST consultar Open-Meteo y mandar a la pulsera el estado actual y el pronóstico, con solo los campos que la pulsera declara soportar.

#### Scenario: Open-Meteo no responde
- **WHEN** la consulta falla
- **THEN** no se escribe nada en la pulsera, queda en el registro y se reintenta en la próxima corrida

#### Scenario: Código de clima desconocido
- **WHEN** Open-Meteo devuelve un código WMO sin equivalente
- **THEN** se manda el ícono "desconocido", nunca uno inventado

### Requirement: Crédito de los datos

La app MUST mostrar el crédito de Open-Meteo donde muestra el estado del clima.

#### Scenario: Crédito visible
- **WHEN** la persona abre Ajustes
- **THEN** ve "Datos del clima: Open-Meteo.com" y la hora del último envío
