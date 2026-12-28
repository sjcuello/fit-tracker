# ADR 0013 — Despliegue en la nube (Railway; AWS descartado)

- **Estado**: Aceptada (2026-12-28): Railway Hobby. La propuesta anterior de AWS quedó descartada y se conserva abajo como antecedente.
- **Contexto**: la Fase 5 del maestro (§13) pide API, base, auth y web en la nube a costo cercano a 0, con una prueba previa obligatoria. Hasta el 2026-12-28 todo corría en la Mac por Tailscale (ADR 0011). El maestro proponía Amplify Gen 3 (base, auth y web) y Lambda + API Gateway (API). La investigación (`docs/research/2026-12-20-aws.md`) confirmó que Amplify Gen 3 existe como lo describe el maestro, pero encontró cuatro problemas: la subida cada 15 min no entraba en los 100 BCU-h del plan Basic, Amplify no aloja NestJS, sus migraciones usan otro formato y su auth no documenta cómo verificarla desde otro servidor ni desde React Native. La comparación con VPS y Railway (`docs/research/2026-12-23-hosting.md`, change `hosting-comparison`) se rehízo con la subida cada 4 h y la memoria medida de la imagen de producción.

## Opciones

- **Railway Hobby**: corre la imagen Docker del repo y un Postgres administrado. ~USD 5/mes. Sin región en Sudamérica.
- **VPS** con el `docker compose` actual (Lightsail o Akamai en São Paulo, ~USD 7–15/mes): datos más cerca, pero sistema operativo, TLS y respaldos a cargo nuestro.
- **AWS** (Amplify Gen 3 + Lambda + S3/CloudFront): la propuesta del maestro, detallada abajo. Podía costar ~USD 0, a cambio del mayor trabajo: IaC, una dependencia nueva para la conexión IAM, prueba previa y cuotas que pausan el servicio.

## Decisión

Railway Hobby, elegido por Santiago el 2026-12-28 y desplegado el mismo día (change `railway-deploy`).

- **Por qué**: con la subida cada 4 h (change `upload-every-4h`) API (102 MiB medidos) y Postgres (37 MiB) siempre prendidos quedan debajo de los USD 5 de uso incluidos, así que el costo es el piso fijo. Es lo que menos código y mantenimiento pide: ningún cambio de framework, sin servidor que mantener, con tope de gasto duro.
- **Región**: US East (Virginia), la más cercana a Córdoba de las que ofrece.
- **Un servicio**: la etapa `production` del `Dockerfile` raíz compila la API y la web; la API sirve la web estática con `WEB_ROOT`, en el mismo origen, así la cookie de ADR 0009 sigue siendo `SameSite=Strict`. Healthcheck `/health/ready`.
- **Base**: el Postgres de Railway (18.7 sobre Debian 13), referenciado con `DATABASE_URL=${{Postgres.DATABASE_URL}}`.
- **Auth**: el login propio con `AUTH_MODE=password`, `PUBLIC_HOST` y `PUBLIC_ORIGIN` (change `api-production-auth`). `dev` sigue sin arrancar en `production`.
- **Migraciones**: el runner de ADR 0007, por comando desde la Mac a través de `railway connect Postgres --tunnel-only`, una vez por cambio. No corren al arrancar ni como paso previo al deploy.
- **Gasto**: plan Hobby con tope de gasto (mínimo USD 10) y Replica Limits en la memoria de cada servicio. Uso a medir la primera semana.
- **URL**: la app del teléfono apunta a `https://fit-tracker-prod.up.railway.app` (`EXPO_PUBLIC_API_URL`, fijado al compilar).

## Alternativas descartadas

- **AWS como lo proponía el maestro**: ahorra ~USD 5/mes a cambio del mayor trabajo y de cuotas que pausan la base. La propuesta completa queda abajo por si se retoma.
- **VPS**: datos en São Paulo, pero sistema operativo, actualizaciones, TLS y respaldos quedan a nuestro cargo, y cuesta más que Railway.
- **Seguir solo en la Mac**: la sincronización depende de que la Mac esté prendida y con Tailscale.

## Consecuencias

- Los datos de salud quedan en EE. UU., en Railway. Santiago autorizó subirlos el 2026-12-28 (4.205 minutos, 7 noches, 3 entrenamientos y el perfil, iguales a la Mac).
- Hobby no crea respaldos (el programa automático y PITR piden Pro, comprobado en el panel el 2026-12-28): la única copia es un `pg_dump` fuera de Railway (`pnpm db:backup:railway`, change `railway-backups`), que además sobrevive a que se borre el proyecto o el volumen.
- El Postgres de Debian 13 no trae los alias viejos de zonas horarias (`America/Cordoba`): las cuentas guardan el nombre IANA tal cual (change `timezone-names`).
- La base de la Mac quedó como copia (contenedores detenidos, volumen conservado); ya no recibe envíos.
- Salir de Railway es `pg_dump` + otro `DATABASE_URL` + la misma imagen: el esquema, el runner y la imagen son nuestros.

## Sin verificar

- Uso real del mes en el panel de Railway (change `railway-deploy`, tarea 2.7).
- La primera corrida programada del domingo (LaunchAgent instalado y probado a mano el 2026-12-28, restauración comprobada en PostgreSQL 18). Si la Mac está apagada el domingo a las 12, esa semana no hay copia.

## Antecedente: propuesta AWS (2026-12-20, descartada)

- **Región** `us-east-1`. Amplify no tiene backend en São Paulo.
- **API**: NestJS en una Lambda Event Function arm64 con la capa Lambda Web Adapter, detrás de una Function URL con streaming de respuesta (la exportación pasa de 6 MB). Concurrencia reservada baja.
- **Base**: Amplify Gen 3 Basic, condicionada a la prueba previa (< 70 BCU-h proyectados al mes). Si no entraba: Aurora Serverless v2 con auto-pausa.
- **Migraciones**: el runner de ADR 0007 con un token de un solo uso; no la carpeta `migrations/` de Amplify (dos runners).
- **Conexión**: `@aws-amplifygen3/db-js` (dependencia nueva) para el token IAM; una conexión por pedido.
- **Auth**: el login propio con `AUTH_MODE=password`.
- **Web**: S3 + CloudFront plan Free, con `/v1/*` hacia la Function URL en el mismo origen y un encabezado secreto que la API exige.
- **IaC**: `amplify.jsonc` y una plantilla SAM. **Gasto**: AWS Budgets con avisos de USD 1/5/10.
- **Descartado dentro de AWS**: Aurora DSQL (no corre nuestras migraciones), RDS `db.t4g.micro` (siempre encendida, ≈ USD 12–15/mes), API Gateway HTTP API (sin streaming), RDS Proxy (impide la auto-pausa), Amplify Auth (sin JWKS ni React Native documentados), Cognito (rehacer el login), Amplify Hosting (la cookie no viajaría), CDK u OpenTofu (más herramientas para pocos recursos).
- **Quedó sin verificar**: si una conexión ociosa cuenta como tráfico para Amplify, cómo renueva `db-js` el token, el arranque en frío de Nest en Lambda y el gratuito vigente para una cuenta nueva.
