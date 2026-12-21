## 1. Implementación

- [x] 1.1 Migración `0005_user_profiles.sql` con `CHECK` de rangos y FK a `users`
- [x] 1.2 Contrato `profileSchema` en `packages/contracts` con prueba
- [x] 1.3 API: entidad `UserProfile` y `GET`/`PUT /v1/me/profile`, con prueba de integración (A vs B, 400, 401)
- [x] 1.4 App: tarjeta "Perfil" en Ajustes
- [x] 1.5 Web: sección "Perfil"

## 2. Verificación

- [x] 2.1 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:integration` (Postgres descartable), `openspec validate user-profile`
- [x] 2.2 Migración en la base de desarrollo (con OK de Santiago), y en la web y el moto g84: guardar, ver el mismo valor en el otro cliente
- [x] 2.3 Cerrar `huawei-device-setup` 2.4 con la decisión
