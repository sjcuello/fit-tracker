## MODIFIED Requirements

### Requirement: Otros sitios

El sistema MUST rechazar las escrituras con cookie que no vienen de la propia web: el `Origin` MUST coincidir con el `Host` o estar en `PUBLIC_ORIGIN`. Los encabezados `X-Forwarded-*` MUST NOT contar como origen.

#### Scenario: Página en otro puerto
- **WHEN** otra página de la misma máquina envía un pedido con la cookie
- **THEN** el sistema responde 401

#### Scenario: Escritura desde el origen público
- **WHEN** la web de `PUBLIC_ORIGIN` envía un pedido con la cookie y el `Host` es otro (el de la Function URL)
- **THEN** el pedido se atiende

#### Scenario: Otro origen que nombra el público en un encabezado reenviado
- **WHEN** una página de otro origen envía la cookie con `X-Forwarded-Host` igual al nombre público
- **THEN** el sistema responde 401

## ADDED Requirements

### Requirement: Login detrás de un proxy

El login con contraseña SHALL aceptar un pedido cuyo `Host` es de loopback o `PUBLIC_HOST`, o cuyo `Origin` está en `PUBLIC_ORIGIN`; en `AUTH_MODE=password` también uno sin `Origin`. Por `PUBLIC_HOST` o desde `PUBLIC_ORIGIN` la cookie MUST llevar `Secure` y `SameSite=Strict`. Sin `PUBLIC_ORIGIN`, el comportamiento local MUST NOT cambiar.

#### Scenario: Web detrás de CloudFront
- **WHEN** la web de `PUBLIC_ORIGIN` entra con cookie y el `Host` es el de la Function URL
- **THEN** responde 200 con una cookie `Secure` y `SameSite=Strict`

#### Scenario: Teléfono detrás de CloudFront
- **WHEN** en modo `password` el teléfono entra con token, sin `Origin`, con el `Host` de la Function URL
- **THEN** recibe un token que abre `/v1/me`

#### Scenario: Página de otro origen
- **WHEN** una página de un origen que no está en `PUBLIC_ORIGIN` intenta entrar, con cookie o con token
- **THEN** el sistema responde 401

#### Scenario: Uso local sin variables nuevas
- **WHEN** no hay `PUBLIC_ORIGIN` y la web entra por `localhost:5173` o por el nombre del tailnet
- **THEN** funciona como antes, y un `Host` desconocido sin `Origin` en modo `dev` recibe 401
