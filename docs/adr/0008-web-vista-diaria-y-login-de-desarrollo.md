# ADR 0008 — Web: vista diaria y login de desarrollo

- **Estado**: aceptado (2026-12-20, plan aprobado por Santiago). El ADR 0009 agrega el login con contraseña; el de desarrollo queda solo para los usuarios sintéticos.
- **Contexto**: la Fase 1 (maestro §15) pide un gráfico temporal de datos propios, con login dev y huecos. El maestro fija React + Vite (§3.2) y deja elegir la librería de gráficos.

## Decisión

### Login de desarrollo

- `POST /v1/auth/dev/login` entrega un token de 1 hora para Alice o Bob, sin contraseña. La ruta solo se registra con `AUTH_MODE=dev` y la API escuchando en loopback; además rechaza un `Host` que no sea local (DNS rebinding).
- El token vive en memoria: nada en `localStorage`, `sessionStorage` ni cookies. Recargar la página pide el usuario otra vez.
- La sesión web de producción (cookie HttpOnly o flujo del proveedor, maestro §12) se decide en la Fase 5.

### Red

Vite escucha en `127.0.0.1:5173` y reenvía `/v1` a la API: mismo origen, sin CORS. **Se aparta del maestro §4.1**, que propone `0.0.0.0`: mientras el login no tenga contraseña, abrirlo a la red daría acceso a cualquiera. La web no se puede abrir desde el celular.

### Gráficos

SVG propio, sin librería: un día son hasta 1440 puntos (1500 con cambio de hora) y lo importante es controlar huecos y accesibilidad. Si hacen falta zoom o meses por minuto, evaluar uPlot.

### Lectura de los datos

- El día es el de la zona horaria del usuario, no la del navegador; puede tener 23 o 25 horas.
- Un hueco es más de 5 minutos sin datos: la línea se corta y la zona se sombrea. El umbral es un supuesto: falta medir cada cuánto registra FC la Band 10.
- Sin datos se dice "Sin datos", nunca 0.
- Los datos simulados llevan un aviso fijo; la fuente se elige, nunca se mezclan.

## Consecuencias

- Semana y mes quedan para la Fase 4: necesitan agregados calculados en el servidor.
- Se consulta solo al cambiar un filtro o tocar Actualizar, sin polling (maestro §11).
