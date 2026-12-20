# local-stack Specification

## Purpose
Levantar el sistema completo en cualquier máquina sin exponer datos.

## Requirements

### Requirement: Un solo comando

`docker compose up` SHALL levantar base, API y web, cada una cuando la anterior está sana.

#### Scenario: Máquina nueva
- **WHEN** se levanta con un volumen vacío, se migra y se cargan los usuarios
- **THEN** la web permite entrar y ver los datos simulados

### Requirement: Solo la propia máquina

Los servicios MUST publicarse únicamente en loopback.

#### Scenario: Otro equipo de la red
- **WHEN** se intenta conectar a la IP de la red local
- **THEN** los puertos de la web, la API y la base están cerrados

### Requirement: Datos persistentes

El sistema MUST conservar la base al detener y volver a levantar.

#### Scenario: Reinicio
- **WHEN** se ejecuta `docker compose down` y después `up`
- **THEN** los datos son los mismos

### Requirement: Imagen sin secretos

La imagen MUST NOT contener archivos `.env` ni material de referencia de terceros.

#### Scenario: Archivo nuevo en la raíz
- **WHEN** aparece en el repo un archivo no permitido
- **THEN** no llega a la imagen
