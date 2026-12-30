# user-profile Specification

## Purpose
TBD - created by archiving change user-profile. Update Purpose after archive.

## Requirements

### Requirement: Perfil guardado en la cuenta

Cada usuario MUST tener un perfil con altura (cm, entero de 100 a 250), peso (kg, de 20 a 300 con un decimal), año de nacimiento (de 1900 al año actual) y sexo (`female` o `male`). Cada dato MUST poder quedar ausente (`null`), y un dato ausente MUST NOT mostrarse ni guardarse como 0.

#### Scenario: Cuenta nueva
- **WHEN** un usuario que nunca cargó su perfil lo pide
- **THEN** la API responde los cuatro datos en `null`

#### Scenario: Guardar y volver a leer
- **WHEN** el usuario guarda altura 178 y peso 74,5 y deja el resto vacío
- **THEN** al pedirlo de nuevo recibe 178 y 74,5, y el año y el sexo siguen en `null`

#### Scenario: Valor fuera de rango
- **WHEN** el usuario manda una altura de 30 o un campo desconocido
- **THEN** la API responde 400 y el perfil guardado no cambia

### Requirement: Solo el propio perfil

El perfil MUST leerse y cambiarse solo para el actor del token verificado; el cuerpo MUST NOT poder nombrar otro usuario.

#### Scenario: Otro usuario
- **WHEN** Alice guarda su perfil
- **THEN** Bob sigue viendo el suyo sin cambios

#### Scenario: Sin sesión
- **WHEN** alguien pide o cambia el perfil sin token
- **THEN** la API responde 401

### Requirement: Editar el perfil en la app y en la web

La app (Ajustes) y la web MUST mostrar el perfil guardado y permitir cambiarlo con "Guardar". En la app el perfil MUST verse como una fila con el resumen de los datos que se abre para editar, con el error de cada campo debajo del campo y "Guardar" activo solo si algo cambió. Un campo vacío MUST guardarse como ausente. Si la API no responde, MUST avisarlo y MUST NOT dar el cambio por guardado.

#### Scenario: Editar
- **WHEN** la persona cambia el peso y toca "Guardar"
- **THEN** el perfil queda guardado y la web y la app muestran el mismo valor

#### Scenario: Sin conexión
- **WHEN** la persona toca "Guardar" sin red
- **THEN** ve un aviso y el perfil guardado no cambia

#### Scenario: Campo fuera de rango en la app
- **WHEN** la persona escribe una altura de 30 en la app
- **THEN** debajo de Altura dice el rango válido, el resto de los campos no muestra error y no se manda nada a la API

#### Scenario: Perfil sin leer
- **WHEN** Ajustes no pudo leer el perfil
- **THEN** la fila del perfil dice que no se pudo leer y ofrece "Reintentar"

### Requirement: Año de nacimiento de la cuenta en sesión

La app MUST guardar en el teléfono el año de nacimiento de la cuenta en sesión, para usarlo sin red. Al iniciar sesión MUST borrar el año guardado y leer el perfil de la cuenta que entró; al abrir Yo MUST volver a guardarlo. Un año que no se pudo leer MUST quedar ausente, nunca el de otra cuenta.

#### Scenario: Otra cuenta en el mismo teléfono
- **WHEN** una persona cierra sesión y otra inicia sesión con su cuenta
- **THEN** los ⓘ de Hoy y las zonas de Ejercicio usan la edad de la cuenta nueva sin abrir Yo

#### Scenario: Perfil sin leer al iniciar sesión
- **WHEN** la lectura del perfil falla justo después de iniciar sesión
- **THEN** no queda ningún año guardado hasta que Yo lo lea
