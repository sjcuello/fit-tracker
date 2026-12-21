## 1. Implementación

- [x] 1.1 Diseño: qué se borra (salud, lotes, perfil; quedan cuenta, pulseras y tema) y cómo se confirma
- [x] 1.2 Contrato `dataDeletionSchema` y resultado, con prueba
- [x] 1.3 API `POST /v1/me/data/delete`, con prueba de integración A vs B, 400 y 401
- [x] 1.4 Web: "Borrar mis datos" en el menú de la cuenta

## 2. Verificación

- [x] 2.1 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:integration` (Postgres descartable), `openspec validate data-deletion`
- [x] 2.2 Web (Playwright) con Alice y datos simulados: borrar, ver el día vacío y la cuenta de Bob intacta
