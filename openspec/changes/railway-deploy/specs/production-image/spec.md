## ADDED Requirements

### Requirement: Imagen de producción

El `Dockerfile` MUST tener una etapa `production`, la última, que compile API y web y corra solo `node` sobre la API compilada, sin procesos de compilación en marcha. La imagen MUST incluir las migraciones SQL y poder correr el runner de migraciones y el de cuentas sin otra imagen.

#### Scenario: Arranque contra una base vacía
- **WHEN** se corre el runner de migraciones con la imagen y después la imagen sola con `DATABASE_URL` y `AUTH_MODE=password`
- **THEN** se aplican todas las migraciones, `/health/ready` responde 200 y `/docs` responde 404

#### Scenario: Memoria en reposo
- **WHEN** la API de la imagen está en reposo
- **THEN** usa del orden de 100 MiB, no los ~436 MiB de la imagen de desarrollo

### Requirement: Web en el mismo origen

Con `WEB_ROOT` la API MUST servir esa carpeta en `/`, y las rutas de la API (`/v1`, `/health`) MUST seguir respondiendo igual. Sin `WEB_ROOT` MUST NOT servir archivos.

#### Scenario: Web y login por el nombre público
- **WHEN** el navegador pide `/` y después hace login con el `Origin` del nombre público
- **THEN** recibe la web y una cookie `HttpOnly; SameSite=Strict; Secure`

#### Scenario: Origen ajeno
- **WHEN** una página de otro origen intenta el login
- **THEN** recibe 401
