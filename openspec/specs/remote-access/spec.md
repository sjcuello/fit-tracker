# remote-access Specification

## Purpose
TBD - created by archiving change remote-access. Update Purpose after archive.

## Requirements

### Requirement: Login con contraseña por el nombre del tailnet

La API MUST aceptar el login con contraseña cuando el `Host` es de loopback o es `PUBLIC_HOST`, y MUST rechazar cualquier otro nombre.

#### Scenario: Por el nombre del tailnet
- **WHEN** llega un login con contraseña con `Host` igual a `PUBLIC_HOST`
- **THEN** abre la sesión y, si es por cookie, la cookie lleva `Secure`

#### Scenario: Otro nombre
- **WHEN** el `Host` no es loopback ni `PUBLIC_HOST`
- **THEN** responde 401

### Requirement: Login sin contraseña solo local

El login sin contraseña MUST rechazar todo pedido que no tenga `Host` de loopback o que traiga encabezados de proxy (`Forwarded`, `X-Forwarded-*`, `Tailscale-*`).

#### Scenario: Por el tailnet
- **WHEN** llega por `tailscale serve`
- **THEN** responde 401

### Requirement: URL de la API configurable en la app

La app MUST usar `EXPO_PUBLIC_API_URL` si se definió al empaquetar, y el USB (`http://127.0.0.1:3000`) si no.

#### Scenario: Sin variable
- **WHEN** se empaqueta sin `EXPO_PUBLIC_API_URL`
- **THEN** la app sigue llegando a la API por `adb reverse`

### Requirement: Web legible en un teléfono

La web MUST NOT desbordar a lo ancho en pantallas de 320 px o más.

#### Scenario: Teléfono angosto
- **WHEN** se abren Día, Semana o Mes a 320 px
- **THEN** la página no se desplaza a lo ancho; solo las tablas anchas se desplazan dentro de su tarjeta
