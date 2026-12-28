## ADDED Requirements

### Requirement: Zona horaria de las cuentas nuevas

`accounts-cli create` MUST guardar la zona horaria como nombre IANA completo, tal como se la pasa (por ejemplo `America/Argentina/Cordoba`), y sin argumento MUST usar `America/Argentina/Cordoba`. MUST NOT guardar un alias viejo que el PostgreSQL de producción no reconozca (por ejemplo `America/Cordoba`). Una zona desconocida MUST cortar la creación con error.

#### Scenario: Sin zona
- **WHEN** se crea una cuenta sin pasar zona
- **THEN** queda con `America/Argentina/Cordoba`

#### Scenario: Zona desconocida
- **WHEN** se pasa una zona que no existe
- **THEN** no se crea la cuenta y el comando termina con error
