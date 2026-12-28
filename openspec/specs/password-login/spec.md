# password-login Specification

## Purpose
Que cada persona acceda solo a sus datos.

## Requirements

### Requirement: Credenciales

El sistema MUST guardar solo el hash de la contraseña y de la sesión, y MUST responder igual ante un usuario inexistente y una contraseña incorrecta.

#### Scenario: Usuario inexistente
- **WHEN** alguien intenta entrar con un usuario que no existe
- **THEN** recibe la misma respuesta que con una contraseña incorrecta

### Requirement: Límite de intentos

El sistema MUST admitir como máximo 5 intentos por usuario cada 15 minutos.

#### Scenario: Intentos simultáneos
- **WHEN** llegan 8 intentos incorrectos a la vez
- **THEN** 5 se verifican y 3 reciben 429 con el tiempo de espera

### Requirement: Sesión revocable

Una sesión SHALL terminar al cerrarla, al cambiar la contraseña o a los 30 días sin uso.

#### Scenario: Cookie copiada
- **WHEN** se reutiliza la cookie de una sesión cerrada
- **THEN** el sistema responde 401

#### Scenario: Cerrar sesión sin conexión
- **WHEN** la API no responde
- **THEN** la pantalla informa que la sesión sigue abierta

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

### Requirement: Acceso sin contraseña

El acceso de desarrollo MUST NOT abrir una cuenta con contraseña.

#### Scenario: Token de desarrollo con un nombre real
- **WHEN** se firma un token de desarrollo con el usuario de una cuenta real
- **THEN** el sistema responde 401

### Requirement: Datos ligados a su cuenta

El teléfono MUST NOT enviar los datos de una cuenta con la sesión de otra.

#### Scenario: Cambio de cuenta
- **WHEN** entra otra persona y toca Enviar
- **THEN** no se envía nada y se informa el motivo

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

### Requirement: Zona horaria de las cuentas nuevas

`accounts-cli create` MUST guardar la zona horaria como nombre IANA completo, tal como se la pasa (por ejemplo `America/Argentina/Cordoba`), y sin argumento MUST usar `America/Argentina/Cordoba`. MUST NOT guardar un alias viejo que el PostgreSQL de producción no reconozca (por ejemplo `America/Cordoba`). Una zona desconocida MUST cortar la creación con error.

#### Scenario: Sin zona
- **WHEN** se crea una cuenta sin pasar zona
- **THEN** queda con `America/Argentina/Cordoba`

#### Scenario: Zona desconocida
- **WHEN** se pasa una zona que no existe
- **THEN** no se crea la cuenta y el comando termina con error
