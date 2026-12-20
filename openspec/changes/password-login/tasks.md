## 1. API

- [x] 1.1 Migración `0003`, cuentas desde la terminal, sesiones y límite de intentos
- [x] 1.2 Cookie para la web, token para el teléfono, control de `Origin`
- [x] 1.3 Pruebas de abuso contra PostgreSQL real

## 2. Web y teléfono

- [x] 2.1 Web: login, sesión que sobrevive a recargar, cierre de sesión
- [x] 2.2 Teléfono: login, sesión en el Keystore, dueño de los datos locales

## 3. Verificación

- [x] 3.1 Web recorrida con el MCP de Playwright
- [x] 3.2 Moto g84: contraseña incorrecta, sesión vencida, sin conexión, envío y cambio de cuenta; base real idéntica
- [x] 3.3 `pnpm lint`, `pnpm typecheck`, `pnpm test` (158/158) y `pnpm test:integration` (41/41)
