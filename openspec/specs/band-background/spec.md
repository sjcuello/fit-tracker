# band-background Specification

## Purpose
TBD - created by archiving change background-sync. Update Purpose after archive.

## Requirements

### Requirement: Lectura y envío periódicos

Con la tarea encendida, el teléfono MUST leer la pulsera vinculada y, si hay sesión, enviar, sin que la persona abra la app, con el mismo resultado que "Actualizar".

#### Scenario: Corrida con la pulsera cerca y red
- **WHEN** el sistema corre la tarea
- **THEN** se guarda lo leído desde la última vez, se envía y la pantalla muestra la hora y el resultado de esa corrida

#### Scenario: Pulsera lejos
- **WHEN** la conexión falla
- **THEN** no se pierde nada, el motivo queda registrado y la próxima corrida recupera lo atrasado

### Requirement: Nunca pide nada en segundo plano

La tarea MUST NOT mostrar diálogos de permisos ni de login.

#### Scenario: Permiso de Bluetooth revocado
- **WHEN** falta el permiso
- **THEN** la corrida termina sin conectar y registra "falta el permiso de Bluetooth"

#### Scenario: Sin sesión
- **WHEN** no hay sesión guardada
- **THEN** lee y guarda, no envía, y registra que falta iniciar sesión

### Requirement: Apagada por defecto

La tarea MUST quedar apagada hasta que la persona la encienda, y MUST poder apagarse desde "Mis datos".

#### Scenario: Apagarla
- **WHEN** la persona la apaga
- **THEN** el sistema deja de programarla y "Actualizar" sigue funcionando
