## Why

El acceso sin cable por Tailscale ya funciona (ADR 0011, change `remote-access`), pero los pasos viven solo en el ADR y en el chat: el README no los menciona, `.env.example` de la raíz dice "copiar a `.env.local`" aunque `PUBLIC_HOST` va en `.env`, y no hay ejemplo para `EXPO_PUBLIC_API_URL` de la app. En macOS con la app de Tailscale, además, el comando `tailscale` no está en el `PATH`.

## What Changes

- README: sección "Usar sin cable (Tailscale)" con la preparación única, las variables, cómo prender, apagar y revisar `tailscale serve`, qué pasa si la Mac duerme y la vuelta al USB.
- `.env.example` de la raíz: separa lo que va en `.env` (Compose) de lo que va en `.env.local` (identificadores de la pulsera), sin renombrar variables.
- `apps/mobile/.env.example` nuevo con `EXPO_PUBLIC_API_URL`.
- Scripts `remote:up`, `remote:down` y `remote:status` en el `package.json` de la raíz, con la ruta de la app de macOS si `tailscale` no está en el `PATH`.
- Fuera de alcance: cambios de código en la API, la web o la app; la cuenta de Meli.

## Capabilities

### New Capabilities

- `remote-access-howto`: documentación y atajos para usar la API y la web por Tailscale.

### Modified Capabilities

- Ninguna.

## Impact

- `README.md`, `.env.example`, `apps/mobile/.env.example`, `package.json` (solo scripts).
- Sin dependencias nuevas ni migraciones. Referencia: ADR 0011.
