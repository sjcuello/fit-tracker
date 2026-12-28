## Why

El ADR 0013 (Fase 5, maestro §13) propone AWS con Lambda y Amplify Gen 3. Eso obliga a adaptar la API a Lambda, a subir a la nube cada 1–2 h y a pasar una prueba previa. Santiago pidió comparar caminos más simples: un VPS (servidor virtual con el mismo `docker compose` de hoy) y una plataforma administrada como Railway, con precios y regiones confirmados en las páginas oficiales.

## What Changes

- `docs/research/2026-12-23-hosting.md`: comparación de VPS (DigitalOcean, Lightsail, Akamai/Linode, Hetzner, Vultr, Oracle Always Free), Railway y la propuesta de AWS del ADR 0013, con fuente oficial y fecha de lectura para cada dato, lo no verificado marcado y una recomendación.
- `docs/adr/0013-despliegue-aws.md`: suma el VPS y Railway como opciones, y apunta a la nueva investigación. Sigue en estado "Propuesta".
- Solo documentos: sin cuentas, recursos, credenciales, código ni dependencias.
- Fuera de alcance: elegir proveedor (lo decide Santiago), actualizar el maestro, crear el servidor.

## Capabilities

### New Capabilities

- `hosting-comparison`: comparación documentada de dónde alojar API, base y web fuera de la Mac.

### Modified Capabilities

- Ninguna.

## Impact

- `docs/research/2026-12-23-hosting.md` (nuevo).
- `docs/adr/0013-despliegue-aws.md` (opciones y referencia).
