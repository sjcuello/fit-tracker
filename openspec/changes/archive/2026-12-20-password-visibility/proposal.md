## Why

Al entrar desde el teléfono (2026-12-20) Santiago no tenía cómo ver la contraseña que estaba escribiendo: ni la web ni la app tienen un botón para mostrarla, y en un teclado de teléfono es fácil equivocarse. De paso, el resumen del período decía "Promedio de 1 noches con puntaje".

## What Changes

- Login de la web y de la app: un botón "Mostrar"/"Ocultar" al lado de la contraseña. Empieza oculta y el botón dice su estado a los lectores de pantalla.
- Web, resumen del período: "1 noche" en singular.
- Fuera de alcance: recordar la preferencia, recuperar la contraseña olvidada (sigue siendo `pnpm user:password`).

## Capabilities

### New Capabilities
- `password-visibility`: mostrar u ocultar la contraseña al entrar, en la web y en la app.

### Modified Capabilities
- Ninguna.

## Impact

- `apps/web/src/App.tsx`, `apps/web/src/style.css`, `apps/web/src/PeriodView.tsx`, `apps/mobile/Login.tsx`. Sin dependencias nuevas ni cambios en la API.
