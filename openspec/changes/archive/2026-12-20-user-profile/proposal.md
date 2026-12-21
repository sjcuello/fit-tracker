## Why

El maestro pide un perfil por persona en la experiencia cotidiana (P1, `UsersModule`), y `huawei-device-setup` 2.4 lo dejó con una decisión pendiente. Santiago decidió el 2026-12-20 la versión simple: guardar el perfil en la cuenta, verlo y editarlo en la app y en la web, sin mandarlo a la pulsera. Hace falta para calcular calorías y distancia más adelante, y para que cada persona (Santiago y Meli) tenga sus datos.

## What Changes

- Tabla nueva `user_profiles` (migración `0005`), una fila por usuario: altura en cm, peso en kg con un decimal, año de nacimiento y sexo. Todo opcional: lo que no se cargó queda ausente (`null`), nunca 0.
- `GET` y `PUT /v1/me/profile`: el actor sale del token y solo ve y cambia su propio perfil. Rangos físicos razonables validados en el contrato y con `CHECK` en la base.
- App, Ajustes: tarjeta "Perfil" con los cuatro datos y "Guardar". Necesita conexión: sin red avisa y no guarda.
- Web: sección "Perfil" plegable con el mismo formulario.
- Fuera de alcance: escribir el perfil en la pulsera (es una escritura y necesita autorización aparte), calcular calorías o distancia, y guardar sin conexión.

## Capabilities

### New Capabilities
- `user-profile`: el perfil de cada persona, guardado en su cuenta y editable desde la app y la web.

### Modified Capabilities
- Ninguna.

## Impact

- `infra/db/migrations/0005_user_profiles.sql`, `packages/contracts/src/profile.ts`, `apps/api/src/users/` (entidad y endpoints), `apps/mobile/Settings.tsx` y `api.ts`, `apps/web/src/App.tsx` y `api.ts`.
- Correr la migración en la base de desarrollo necesita el OK de Santiago; hasta entonces `/v1/me/profile` falla, pero el resto de la API sigue andando porque `users` no cambia.
