## 1. Implementación

- [x] 1.1 Web: botón "Mostrar"/"Ocultar" junto a la contraseña (`aria-pressed`), con estilo `.password`
- [x] 1.2 App: botón "Mostrar"/"Ocultar" junto a la contraseña (`accessibilityState.selected`)
- [x] 1.3 Web: "1 noche" en singular en el puntaje del período

## 2. Verificación

- [x] 2.1 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `openspec validate password-visibility`
- [x] 2.2 Web (Playwright) y moto g84: el botón muestra y oculta; el singular en Semana
