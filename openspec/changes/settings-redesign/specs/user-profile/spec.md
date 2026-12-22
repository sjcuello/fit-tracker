## MODIFIED Requirements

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
