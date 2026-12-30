## Por qué

El año de nacimiento que usan los ⓘ de Hoy y las zonas de frecuencia cardíaca de Ejercicio queda guardado en el teléfono y solo se actualiza al abrir Yo. Si otra cuenta inicia sesión en el mismo teléfono, hasta abrir Yo se usa la edad de la cuenta anterior.

## Qué cambia

- Al iniciar sesión, la app borra el año de nacimiento guardado y lee el perfil de la cuenta que entró; si lo consigue, guarda su año.
- Si la lectura falla, queda sin año (los ⓘ muestran la referencia general y las zonas quedan sin calcular, como con un perfil sin año) hasta abrir Yo.

## Capacidades

### Modificadas
- `user-profile`: el año de nacimiento guardado en el teléfono sigue a la cuenta en sesión.

## Impacto

- `apps/mobile/Root.tsx`: lectura del perfil al terminar el inicio de sesión.
