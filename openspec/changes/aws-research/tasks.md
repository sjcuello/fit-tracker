## 1. Investigación

- [x] 1.1 Leer maestro §13, §12, §4.3 y Fase 5, ADR 0007, 0009, 0011, `docs/research/2026-12-20-https-wifi.md` y `docs/PROGRESS.md`; datos del código (config, auth, bootstrap, migraciones, límites de lote)
- [x] 1.2 Verificar en la documentación oficial (2026-12-20) Amplify Gen 3 (precios, capacidad, conexión, auth, cuotas, regiones, migraciones), Lambda (Event y Web Functions, cuotas, Function URL), API Gateway, Aurora Serverless v2 y DSQL, RDS, CloudFront, Cognito, Budgets y Free Tier
- [x] 1.3 Escribir `docs/research/2026-12-20-aws.md` con tabla de costos, riesgos, supuestos desactualizados del maestro, recomendación y plan de prueba previa

## 2. Decisión

- [x] 2.1 Escribir `docs/adr/0013-despliegue-aws.md` en estado "Propuesta (pendiente de autorización de Santiago)"
- [ ] 2.2 Santiago decide: autorizar la prueba previa, el intervalo de subida a la nube y si actualiza el maestro

## 3. Verificación

- [x] 3.1 `pnpm exec openspec validate aws-research`
- [x] 3.2 Sin código, dependencias, recursos de AWS ni credenciales tocados
