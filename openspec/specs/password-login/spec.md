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

El sistema MUST rechazar las escrituras con cookie que no vienen de la propia web.

#### Scenario: Página en otro puerto
- **WHEN** otra página de la misma máquina envía un pedido con la cookie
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
