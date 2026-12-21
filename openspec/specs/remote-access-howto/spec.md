# remote-access-howto Specification

## Purpose
TBD - created by archiving change remote-access-howto. Update Purpose after archive.

## Requirements

### Requirement: Guía de uso sin cable en el README

El README MUST explicar cómo usar la API y la web por Tailscale: preparación única (Mac y teléfono en el mismo tailnet, MagicDNS, certificados HTTPS y Serve), `PUBLIC_HOST` en `.env`, `EXPO_PUBLIC_API_URL` en `apps/mobile/.env.local` antes de instalar la app, cómo prender, apagar y revisar `tailscale serve`, y qué pasa si la Mac está dormida. MUST NOT incluir el nombre real del tailnet.

#### Scenario: Primera vez sin cable
- **WHEN** alguien sigue la sección del README con Tailscale ya instalado
- **THEN** abre la web por `https://<mac>.<tailnet>.ts.net` y la app envía a `https://<mac>.<tailnet>.ts.net:8443` sin USB

#### Scenario: Mac dormida
- **WHEN** el teléfono actualiza y la Mac no responde
- **THEN** el README dice que los datos quedan en el teléfono y se envían después

### Requirement: Variables de ejemplo sin ambigüedad

`.env.example` de la raíz MUST indicar qué variables van en `.env` (Compose) y cuáles en `.env.local` (pulsera), y `apps/mobile/.env.example` MUST documentar `EXPO_PUBLIC_API_URL` y que vacía significa USB.

#### Scenario: Sin EXPO_PUBLIC_API_URL
- **WHEN** se instala la app sin definir `EXPO_PUBLIC_API_URL`
- **THEN** la documentación indica usar `adb reverse tcp:3000 tcp:3000`

### Requirement: Atajos para tailscale serve

El `package.json` de la raíz MUST ofrecer `remote:up`, `remote:down` y `remote:status`, que usen `tailscale` del `PATH` o, si no está, el de `/Applications/Tailscale.app`.

#### Scenario: App de Tailscale de macOS
- **WHEN** se corre `pnpm remote:up` en una Mac sin `tailscale` en el `PATH`
- **THEN** publica la web en el 443 y la API en el 8443 con el binario de la app
