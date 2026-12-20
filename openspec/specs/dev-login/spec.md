# dev-login Specification

## Purpose
Entrar rápido en desarrollo sin abrir una puerta fuera de la propia máquina.

## Requirements

### Requirement: Solo local

El sistema MUST ofrecer el login sin contraseña únicamente en modo de desarrollo y escuchando en loopback.

#### Scenario: API abierta a la red
- **WHEN** la API está configurada para escuchar en `0.0.0.0`
- **THEN** la ruta no existe y responde 404

#### Scenario: Página de otro dominio
- **WHEN** el pedido llega con un `Host` que no es local
- **THEN** responde 401 sin entregar un token

### Requirement: Sin rastro en el navegador

La web MUST conservar el token solo en memoria.

#### Scenario: Recarga
- **WHEN** se recarga la página
- **THEN** pide elegir usuario otra vez
