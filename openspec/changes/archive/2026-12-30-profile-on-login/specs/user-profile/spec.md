## ADDED Requirements

### Requirement: Año de nacimiento de la cuenta en sesión

La app MUST guardar en el teléfono el año de nacimiento de la cuenta en sesión, para usarlo sin red. Al iniciar sesión MUST borrar el año guardado y leer el perfil de la cuenta que entró; al abrir Yo MUST volver a guardarlo. Un año que no se pudo leer MUST quedar ausente, nunca el de otra cuenta.

#### Scenario: Otra cuenta en el mismo teléfono
- **WHEN** una persona cierra sesión y otra inicia sesión con su cuenta
- **THEN** los ⓘ de Hoy y las zonas de Ejercicio usan la edad de la cuenta nueva sin abrir Yo

#### Scenario: Perfil sin leer al iniciar sesión
- **WHEN** la lectura del perfil falla justo después de iniciar sesión
- **THEN** no queda ningún año guardado hasta que Yo lo lea
