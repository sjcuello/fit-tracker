## 1. Entorno

- [x] 1.1 Imagen de desarrollo, `.dockerignore` y servicios `api` y `web`
- [x] 1.2 Login de desarrollo en el contenedor y proxy que conserva el `Host`
- [x] 1.3 `README.md`

## 2. Verificación

- [x] 2.1 Desde cero en un proyecto aparte: levantar, migrar, cargar usuarios y simular dos veces sin duplicados
- [x] 2.2 Recarga al guardar en API, contratos y web
- [x] 2.3 Datos intactos tras `down` y `up`; respaldo y restauración
- [x] 2.4 Puertos cerrados desde la IP de la red local; `Host` ajeno rechazado por la API y por Vite
- [x] 2.5 Imágenes sin `.env` ni `.research`, con usuario sin privilegios
- [x] 2.6 `pnpm -r typecheck`, `pnpm test` (153/153) y `pnpm test:integration` (27/27)
