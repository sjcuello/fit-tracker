# ADR 0013 — Despliegue en AWS

- **Estado**: Propuesta (pendiente de autorización de Santiago).
- **Contexto**: la Fase 5 del maestro (§13) pide API, base, auth y web en AWS a costo cercano a 0, con una prueba previa obligatoria. Hoy todo corre en la Mac por Tailscale (ADR 0011). El maestro propone Amplify Gen 3 (base, auth y web) y Lambda + API Gateway (API). La investigación (`docs/research/2026-12-20-aws.md`) confirmó que Amplify Gen 3 existe como lo describe el maestro, pero encontró cuatro problemas: la subida cada 15 min no entra en los 100 BCU-h del plan Basic, Amplify no aloja NestJS, sus migraciones usan otro formato y su auth no documenta cómo verificarla desde otro servidor ni desde React Native. Además, hoy la API no tiene un modo de autenticación que pueda correr en producción (`AUTH_MODE` solo admite `dev`).

## Opciones

- **Base**: Amplify Gen 3 Basic; Aurora Serverless v2 con auto-pausa; RDS `db.t4g.micro`; Aurora DSQL; seguir en la Mac.
- **API**: Lambda Event Function con Lambda Web Adapter; Event Function con `@codegenie/serverless-express`; Lambda Web Functions. Delante: Function URL o API Gateway HTTP API.
- **Auth**: login propio (ADR 0009); Amplify Auth (Better Auth administrado); Cognito.
- **Web**: Amplify Hosting; S3 + CloudFront (plan Free).
- **IaC**: SAM, CDK, OpenTofu, junto a `amplify.jsonc`.
- **Fuera de Lambda y Amplify** (agregado 2026-12-23, `docs/research/2026-12-23-hosting.md`): un VPS con el `docker compose` actual (Lightsail o Akamai en São Paulo, ~USD 7–15/mes) o Railway Hobby (~USD 5–10/mes, sin región en Sudamérica). Ninguno pide cambios de código. Pendiente de decisión de Santiago junto con esta propuesta.

## Decisión propuesta

- **Región** `us-east-1`. Amplify no tiene backend en São Paulo.
- **API**: NestJS sin cambios de framework en una Lambda Event Function arm64 con la capa Lambda Web Adapter, detrás de una Function URL con streaming de respuesta (la exportación pasa de 6 MB). Concurrencia reservada baja. Las Web Functions se miden en la prueba previa: cobran la memoria mientras el entorno vive y no está documentado cuánto vive ocioso.
- **Base**: Amplify Gen 3 Basic, condicionada a la prueba previa (< 70 BCU-h proyectados al mes). La app sigue leyendo la pulsera cada 15 min, pero **sube a la nube cada 4 h** (change `upload-every-4h`, 2026-12-28; antes 1 h), y "Actualizar" envía en el momento. Si no entra: Aurora Serverless v2 con auto-pausa, con aprobación del costo.
- **Migraciones**: el runner de ADR 0007, por comando, una vez por ambiente, con un token de un solo uso. No se usa la carpeta `migrations/` de Amplify (dos runners). `aws amplifygen3 db lint` confirma que la Data API no expone tablas.
- **Conexión**: `@aws-amplifygen3/db-js` (dependencia nueva, a autorizar) para el token IAM; una conexión por pedido, cerrada al terminar, para no mantener la base despierta.
- **Auth**: el login propio. Un modo de producción nuevo (p. ej. `AUTH_MODE=password`) habilita solo el login con contraseña; `dev` sigue sin arrancar en `production`.
- **Web**: S3 + CloudFront plan Free, con `/v1/*` hacia la Function URL en el mismo origen, para que la cookie de ADR 0009 siga siendo `SameSite=Strict`. CloudFront agrega un encabezado secreto que la API exige.
- **IaC**: `amplify.jsonc` para Amplify y una plantilla SAM para Lambda, CloudFront, S3 y Budgets. Nada más.
- **Gasto**: AWS Budgets con avisos de USD 1/5/10 antes del primer recurso. Topes reales: Basic se pausa en vez de cobrar, CloudFront Free no tiene excedentes, concurrencia reservada. Logs con retención corta.

## Alternativas descartadas

- **Aurora DSQL**: no corre nuestras migraciones (una DDL por transacción, DDL y DML separados, solo Repeatable Read).
- **RDS `db.t4g.micro`**: siempre encendida, ≈ USD 12–15/mes (fuente secundaria).
- **API Gateway HTTP API**: sin streaming; la exportación no pasa. Cuesta poco, pero no suma nada sobre la Function URL.
- **RDS Proxy**: impide la auto-pausa de Aurora y no hace falta con 2 usuarios.
- **Amplify Auth**: sin JWKS documentado para un servidor externo, sin React Native documentado, y cada login despierta la base.
- **Cognito**: gratis hasta 10.000 MAU, pero obliga a rehacer el login en la web y la app sin ganar nada sobre el propio.
- **Amplify Hosting para la web**: la API quedaría en otro dominio y la cookie no viajaría.
- **CDK u OpenTofu**: suman una dependencia npm o una herramienta con estado, para unos pocos recursos.

## Consecuencias

- Antes de tocar AWS hacen falta tres cambios locales: subida agrupada (hecha: cada 4 h), modo de auth de producción, y chequeos de `Host`/`Origin` que funcionen detrás de CloudFront.
  - Actualización 2026-12-20: modo de auth y chequeos hechos en el change `api-production-auth` (`AUTH_MODE=password` y `PUBLIC_ORIGIN`, ver ADR 0009). Falta el encabezado secreto de CloudFront.
- Los datos de salud quedan en AWS: requiere autorización explícita.
- Basic no tiene PITR: respaldo con `aws amplifygen3 db dump`, cifrado y guardado por Santiago, con restauración probada en Compose.
- Si se pasa la cuota, la API cae hasta el mes siguiente; el outbox conserva los datos, y hace falta una alerta para enterarse.
- Salir de Amplify es `pg_dump` + otro `DATABASE_URL`: el esquema y el runner son nuestros.

## Sin verificar

- Si una conexión PostgreSQL abierta y sin uso cuenta como tráfico para Amplify.
- Versión exacta de PostgreSQL de Amplify; si un deploy de Amplify exige la carpeta `migrations/`.
- Cómo renueva `db-js` el token pasada la hora.
- Arranque en frío de Nest en Lambda y memoria mínima.
- Cuánto vive un entorno ocioso de Web Functions y si tienen gratuito.
- Precio arm64 por GB-s, RDS en São Paulo, Secrets Manager, Parameter Store, IPv4 pública, límites actuales de HTTP API.
- Qué gratuito de 12 meses aplica a una cuenta nueva hoy.
- Proxy de Amplify Hosting a una URL externa.
