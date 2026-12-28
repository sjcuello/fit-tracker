## 1. Investigación

- [x] 1.1 Leer en las páginas oficiales (2026-12-23) precios, regiones y respaldos de DigitalOcean, Lightsail, Akamai, Hetzner, Vultr, Oracle Always Free y Railway
- [x] 1.2 Escribir `docs/research/2026-12-23-hosting.md` con tabla por camino, costos, lo no verificado y recomendación
- [x] 1.3 Sumar el VPS y Railway como opciones en `docs/adr/0013-despliegue-aws.md`

## 2. Decisión

- [x] 2.1 Medir con `docker stats` la memoria de API y Postgres en la Mac (2026-12-28) y rehacer la recomendación con la subida cada 4 h
- [x] 2.2 Santiago elige camino (VPS, Railway o AWS), proveedor y región, y autoriza alojar los datos de salud: Railway Hobby, US East (Virginia), datos autorizados el 2026-12-28 (change `railway-deploy`)

## 3. Verificación

- [x] 3.1 `pnpm exec openspec validate hosting-comparison`
- [x] 3.2 Sin código, dependencias, cuentas, recursos ni credenciales tocados
