# Plan: usar la app sin cable, con HTTPS

Fecha: 2026-12-20. Paso (4) del orden de `docs/PROGRESS.md` ("HTTPS para usarlo sin cable, y después la nube").
Solo plan: no se instaló ni se cambió nada. No se tocó el teléfono, la pulsera ni adb.

Leyenda:
- **HECHO**: verificado en un archivo del repo (ruta y línea) o en documentación oficial (link).
- **SUPUESTO**: inferencia propia o dato no verificado; cada uno tiene su paso de verificación.

## 1. Situación actual

**HECHO**
- El teléfono llama a `http://127.0.0.1:3000`, fijo en el código; `adb reverse` lo lleva a la Mac por USB (`apps/mobile/api.ts:7-8`). No hay forma de cambiar la URL sin recompilar.
- Compose publica PostgreSQL, API y web solo en `127.0.0.1` (`docker-compose.yml`: puertos `127.0.0.1:5432`, `127.0.0.1:3000`, `127.0.0.1:5173`). Dentro del contenedor la API escucha en `0.0.0.0` y `PUBLISHED_ON_LOOPBACK: 'true'` habilita el login; el comentario avisa que vale solo mientras el puerto siga en `127.0.0.1` (ADR 0007, actualización 2026-12-20: "si se abre el puerto hay que quitarlo").
- El login con contraseña y el login sin contraseña (Alice/Bob) solo existen si `localLoginEnabled` es verdadero: `AUTH_MODE=dev` y (`HOST` de loopback o `PUBLISHED_ON_LOOPBACK`) (`apps/api/src/auth/local-login.ts:8-10`, `apps/api/src/app.module.ts:52-54`).
- Los dos logins exigen además que el encabezado `Host` sea `127.0.0.1` o `localhost`, contra DNS rebinding (`local-login.ts:13-16`; `auth.controller.ts:41`; `dev-login.controller.ts:31`). Con la API alcanzada por otro nombre, **no se puede entrar**: ADR 0009 lo deja dicho ("Usarlo por Wi-Fi necesita HTTPS y la marca `Secure` en la cookie").
- La cookie de la web no lleva `Secure`, con un `ponytail:` que pide agregarla con HTTPS (`apps/api/src/auth/auth.controller.ts:21-23`). Para escribir, entrar y salir con cookie se exige `Origin` igual a `Host` (`local-login.ts:22-31`).
- No hay CORS: la web usa el proxy de Vite y queda en el mismo origen (`apps/web/vite.config.ts:12-20`). Vite escucha en `127.0.0.1` (`vite.config.ts:9`).
- Límite de intentos: 5 por usuario cada 15 minutos (`apps/api/src/auth/sessions.service.ts:17-18`). **No hay límite por IP** ni un límite general de pedidos. Sí hay tope de tamaño del cuerpo (`apps/api/src/bootstrap.ts`, `MAX_BATCH_BYTES`).
- El teléfono manda el token en `Authorization: Bearer` y `credentials: 'omit'` (`apps/mobile/api.ts:24-34`); el token vive cifrado con el Keystore (ADR 0009).
- Android: los manifiestos de `debug` y `debugOptimized` permiten texto plano (`usesCleartextTraffic="true"`). La carpeta `apps/mobile/android` está en `.gitignore` (`apps/mobile/.gitignore:41`): se regenera desde `app.json` (prebuild), así que un cambio de red en Android se hace con un config plugin, no editando `android/`.
- Desde Android 9 (API 28) el texto plano está apagado por defecto, y desde Android 7 (API 24) las apps **no confían** en las CA que instala el usuario, salvo que su `network_security_config` lo diga ([Android: Network security configuration](https://developer.android.com/privacy-and-security/security-config)).
- Maestro: el diagrama pide HTTPS entre teléfono y API (§3, líneas 120-125); §4.1 pide "excepciones HTTP sólo en debug o TLS local de confianza, nunca en release" y "preferir IP configurable sin recompilar" (línea 225); §4 dice "no abrir puertos al Internet" (línea 200); §12 exige TLS en producción (línea 553). CLAUDE.md prohíbe enviar datos de salud o claves a terceros sin autorización de Santiago.
- ADR 0010: los datos reales van solo a la API de la Mac por USB; "Envío automático, Wi-Fi y nube son decisiones aparte".

## 2. Riesgos de abrir la API a la red de casa

1. **Login sin contraseña**: si se publica el puerto en la red y no se quita `PUBLISHED_ON_LOOPBACK`, cualquiera en el Wi-Fi podría pedir un token de Alice o Bob. Hoy el control de `Host` lo frena, pero es la única barrera. Hay que quitar el flag o hacer que el login sin contraseña dependa de algo que la red no pueda falsificar.
2. **Contraseña y datos de salud en texto plano**: sin TLS, cualquiera en el mismo Wi-Fi (invitados, dispositivos IoT, un router comprometido) puede leer la contraseña, el token de 30 días y los lotes. Descartado.
3. **Cookie sin `Secure`**: si la web se abre a la red, la cookie viajaría por HTTP. Con HTTPS hay que agregar `Secure`.
4. **Bloqueo de cuentas**: con 5 intentos por usuario, cualquiera que alcance la API puede bloquear una cuenta por 15 minutos (ADR 0009 lo acepta solo para uso local). Sin límite por IP.
5. **Superficie**: `/docs` (OpenAPI) queda visible para quien llegue a la API (`bootstrap.ts`, fuera de producción).
6. **PostgreSQL**: nunca se abre. Queda en `127.0.0.1:5432` (maestro §4, línea 199).
7. **Android en texto plano**: las builds de desarrollo lo permiten para todo destino. Con HTTPS deja de hacer falta fuera del USB.

## 3. Opciones

| | A. LAN con HTTP | B. LAN con CA propia (mkcert) | C. Tailscale + `tailscale serve` | D. Túnel público (Cloudflare Tunnel, ngrok, Tailscale Funnel) | E. WireGuard propio | F. Esperar a la Fase 5 (AWS) |
|---|---|---|---|---|---|---|
| Alcance | Casa | Casa | Casa y afuera, misma URL | Internet | Casa y afuera | Internet |
| Instalar | Nada | `mkcert` en la Mac (Homebrew) | App Tailscale en la Mac y el teléfono, cuenta Tailscale | Cliente del proveedor y cuenta | WireGuard en la Mac, app en el teléfono, reenvío de puerto en el router | Recursos AWS |
| TLS | No | Certificado de una CA propia | Let's Encrypt para `*.ts.net`, emitido en la Mac | Lo termina el proveedor | WireGuard cifra; HTTPS aparte | API Gateway |
| Cambios en el teléfono | Texto plano | Config plugin con la CA y `network_security_config` | Ninguno para TLS (CA pública) | Ninguno | Texto plano dentro del túnel o CA propia | Ninguno |
| Puertos de la Mac | Abiertos al Wi-Fi | Abiertos al Wi-Fi | **Siguen en `127.0.0.1`** | Siguen cerrados | Puerto UDP al Internet | No aplica |
| Terceros | Ninguno | Ninguno | Tailscale ve metadatos (dispositivos, IPs, cuenta); el contenido va cifrado punta a punta. El nombre de la Mac queda en los registros públicos de Certificate Transparency | **El proveedor ve los datos en claro** (D con Cloudflare/ngrok) o queda expuesto a Internet (Funnel) | Ninguno | AWS |
| Costo | 0 | 0 | 0 (plan Personal) | 0 a poco | 0 | Ver maestro §13 |
| Riesgo | Alto (texto plano) | Medio: la clave de la CA en la Mac puede interceptar lo que confíe en ella; puertos abiertos al Wi-Fi | Bajo: solo dispositivos propios del tailnet; depende de un tercero | Alto: datos de salud a un tercero o API en Internet | Medio: puerto abierto a Internet; posible CGNAT | Bajo, pero es otro proyecto |
| iOS (ADR 0003) | ATS lo bloquea | Perfil con la CA y confianza manual, permiso de red local | App Tailscale para iOS; ATS conforme por CA pública | Igual | App WireGuard | Igual |
| Veredicto | Descartada | Respaldo si no se autoriza Tailscale (solo casa) | **Recomendada** | Descartada (CLAUDE.md) | Descartada: más trabajo que C sin ventaja | Sigue siendo el destino; no ahora |

Detalles por opción:

**B. mkcert en la LAN.** IP fija por reserva DHCP en el router (más fiable que un nombre `.local`, ver SUPUESTO 4). Certificado con la IP como SAN. TLS lo termina Node (`httpsOptions` de Nest, sin dependencias) o Vite (`server.https`); Caddy no hace falta. En el teléfono, la CA va **dentro de la app** con un `domain-config`/`base-config` (`<certificates src="@raw/...">` junto a `system`), en vez de instalarla en el almacén del usuario, así solo esta app confía en ella ([Android](https://developer.android.com/privacy-and-security/security-config); [mkcert](https://github.com/FiloSottile/mkcert) pide "enable user roots in the development build of your app" y advierte que `rootCA-key.pem` "gives complete power to intercept secure requests from your machine"). Compose pasaría a publicar 3000 (y 5173 si se quiere la web) en la IP de la LAN, con `PUBLISHED_ON_LOOPBACK` quitado. No funciona fuera de casa.

**C. Tailscale.** `tailscale serve` publica un puerto local solo dentro del tailnet ("Available within your tailnet"; [Serve](https://tailscale.com/kb/1312/serve)) con certificado para el nombre `*.ts.net`. El certificado lo pide la Mac a Let's Encrypt; "Tailscale never sees" las claves privadas, y todos los certificados públicos quedan en Certificate Transparency con el nombre de la máquina ([HTTPS](https://tailscale.com/kb/1153/enabling-https)). Los relés DERP no pueden descifrar el tráfico ([DERP](https://tailscale.com/kb/1232/derp-servers)). Plan Personal gratis, hasta 6 usuarios, "only suitable for non-commercial use" ([precios](https://tailscale.com/pricing)). Como Tailscale entrega el tráfico a `127.0.0.1:3000`, Compose no cambia. Requiere que la Mac esté prendida, despierta y con Docker; si no, la app guarda y reintenta (outbox, ADR 0006).

## 4. Recomendación: C, Tailscale con `tailscale serve`, solo para la API

Es la opción con menos cambios que cumple todo: un único nombre con HTTPS válido en casa y afuera, sin abrir puertos de la Mac, sin CA propia, sin config plugin de red, y sirve igual para iOS. Su costo es un tercero (Tailscale) que ve metadatos: **necesita autorización de Santiago**. Si no la da, B cubre la casa.

La web sigue en la Mac por ahora (la pide el paso 4 solo para la app). Exponerla también es un paso opcional al final.

### Cambios en el repo (en un change de OpenSpec, después de decidir)

1. **Teléfono**: la URL de la API sale de `EXPO_PUBLIC_API_URL` al compilar, con `http://127.0.0.1:3000` por defecto para seguir usando el USB. Con un nombre estable alcanza; leerla en tiempo de ejecución (maestro §4.1) queda para cuando cambie seguido.
2. **API, logins**: separar el login con contraseña del de Alice/Bob.
   - Con contraseña: aceptado si `Host` es loopback o el nombre configurado (`PUBLIC_HOST`, p. ej. `fit-mac.<tailnet>.ts.net`).
   - Sin contraseña: solo loopback **y** sin encabezados que delaten un intermediario (según lo que muestre la verificación del paso 3 de abajo). `PUBLISHED_ON_LOOPBACK` cambia de significado con un proxy en la Mac: hay que redefinirlo en el ADR 0007.
3. **API, cookie**: `Secure` cuando el pedido llega por HTTPS (resuelve el `ponytail:` de `auth.controller.ts:21`). Si la web no se expone, puede esperar.
4. **Docs**: ADR 0011 (borrador abajo), actualizar consecuencias de ADR 0007, 0009 y 0010, `PROGRESS.md`, `README.md`.
5. Sin cambios en `docker-compose.yml`, PostgreSQL ni migraciones.

Lo que no hace falta: Caddy, CORS (la app no es un navegador; la web sigue en el mismo origen), `network_security_config` (CA pública), límite por IP (solo llegan dispositivos propios; revisar en la Fase 5).

### Pasos, cada uno verificable (los ejecuta Santiago)

1. **Cuenta y Mac**: crear la cuenta Tailscale (proveedor de identidad a elección), instalar Tailscale en la Mac, renombrar la máquina a algo neutro (`fit-mac`) **antes** de pedir certificados, activar MagicDNS y HTTPS Certificates. Verificar: `tailscale status` lista la Mac.
2. **Teléfono**: instalar Tailscale en el moto g84 y entrar al mismo tailnet. Verificar: aparece en `tailscale status`; con Wi-Fi apagado, abrir `https://fit-mac.<tailnet>.ts.net/health` en el navegador del teléfono después del paso 4 da 200 y candado válido.
3. **Ver qué recibe la API detrás de Serve** (resuelve SUPUESTO 1): con la API detenida, `nc -l 3999` en la Mac, `tailscale serve --bg 3999`, pedir la URL desde el teléfono y anotar `Host`, `X-Forwarded-*` y `Tailscale-User-*`. Después `tailscale serve reset`.
4. **Publicar la API**: `tailscale serve --bg 3000`. Verificar: `lsof -nP -iTCP -sTCP:LISTEN` sigue mostrando 3000, 5173 y 5432 solo en `127.0.0.1`; desde otra máquina del Wi-Fi que **no** está en el tailnet, `curl http://<IP-de-la-Mac>:3000/health` falla.
5. **Cambios del repo** (lista de arriba), con pruebas: login con contraseña por el nombre público responde 200; el de Alice por el nombre público, 401 o 404; con `Host` falso, 401.
6. **App**: compilar con `EXPO_PUBLIC_API_URL=https://fit-mac.<tailnet>.ts.net`, instalar, entrar con la cuenta real. Verificar en el moto g84, sin cable: envío en el Wi-Fi de casa; envío con datos móviles; con Tailscale apagado, "Sin conexión con la API" y los datos quedan pendientes; al prenderlo, se envían sin duplicados (mismos conteos en el teléfono y PostgreSQL).
7. **Opcional, web**: `tailscale serve --https=8443 --bg 5173`, agregar el nombre a `server.allowedHosts` de Vite (Vite 8 rechaza nombres no listados; IPs y `localhost` pasan, [Vite](https://vite.dev/config/server-options)) y `Secure` en la cookie. Verificar el recorrido de login con Playwright y desde el teléfono.

### Decisiones para Santiago

1. Autorizar Tailscale como tercero (metadatos: dispositivos, IPs, cuenta; contenido cifrado). Si no: opción B, solo en casa.
2. Aceptar que el nombre de la Mac y del tailnet queden en los registros públicos de Certificate Transparency (con un nombre neutro no dice nada de salud).
3. Qué proveedor de identidad usar para la cuenta Tailscale.
4. Si la web también se usa por el tailnet (paso 7) o sigue solo en la Mac.
5. Si Meli entra en el mismo tailnet (paso 5 del orden) y con qué permisos (ACL).
6. Si la Mac queda despierta de noche o se acepta que lo enviado espere.
7. Si la VPN del teléfono queda "siempre activa" (Android admite una VPN a la vez).

## 5. Supuestos a verificar

1. Qué `Host` y qué encabezados entrega `tailscale serve` al backend: la documentación no lo dice ([Serve](https://tailscale.com/kb/1312/serve)). Si reescribe `Host` a `127.0.0.1`, el control actual dejaría pasar el login sin contraseña desde cualquier dispositivo del tailnet: por eso el paso 3 va antes que el 4.
2. El servidor de coordinación de Tailscale ve metadatos pero no el contenido: la doc de DERP dice que los relés no pueden descifrar; para la coordinación no lo dice explícitamente.
3. Consumo de batería de Tailscale en el moto g84: sin medir. Entra en la prueba de 24 h del paso (1).
4. Resolución de nombres `.local` (mDNS) en Android desde una app: no verificada; por eso B usa IP fija.
5. Si la app instalada es una build `debug` (texto plano permitido) o `release`: no verificado. Con HTTPS da igual; el USB por `http://127.0.0.1` sí depende de eso.
6. CGNAT del proveedor de Internet (afecta E y el camino directo de Tailscale; Tailscale funciona igual por DERP): no verificado.
7. En iOS, con Tailscale no haría falta el permiso de red local, porque el tráfico va por la interfaz VPN: sin probar (ADR 0003: iOS después).

## 6. Borrador de ADR 0011 (no creado)

```markdown
# ADR 0011 — Acceso sin cable a la API local por Tailscale

- **Estado**: propuesto (2026-12-20).
- **Contexto**: el teléfono llega a la API de la Mac solo por USB (`adb reverse`, ADR 0007). El paso 4 del orden de PROGRESS pide usarlo sin cable con HTTPS, antes de la nube. Abrir los puertos al Wi-Fi expone el login sin contraseña y, sin TLS, la contraseña, el token y los datos de salud (ADR 0009, 0010).

## Decisión

- La API se alcanza por `https://<máquina>.<tailnet>.ts.net` con `tailscale serve`, solo dentro del tailnet. Compose sigue publicando todo en `127.0.0.1`.
- El certificado es de Let's Encrypt y lo pide la Mac; Tailscale no ve las claves. El nombre de la máquina es neutro porque queda en Certificate Transparency.
- La URL de la API en el teléfono sale de `EXPO_PUBLIC_API_URL` al compilar; por defecto, el USB.
- El login con contraseña acepta el nombre público configurado. El login sin contraseña sigue solo para pedidos locales sin intermediario.
- La web sigue solo en la Mac.

## Alternativas descartadas

- **HTTP en la LAN**: datos de salud y contraseña en claro.
- **CA propia con mkcert en la LAN**: sin terceros, pero solo en casa, con puertos abiertos al Wi-Fi y un config plugin para Android. Queda como respaldo.
- **Túneles públicos (Cloudflare Tunnel, ngrok, Funnel)**: el proveedor ve los datos o la API queda en Internet.
- **WireGuard propio**: puerto abierto a Internet y más mantenimiento, sin ventaja sobre Tailscale.
- **Esperar a la Fase 5**: la nube necesita su propia autorización y proveedor de identidad.

## Consecuencias

- Tailscale es un tercero autorizado: ve metadatos (dispositivos, IPs, cuenta), no el contenido.
- Afuera de casa funciona solo si la Mac está despierta; si no, la app guarda y reintenta.
- `PUBLISHED_ON_LOOPBACK` deja de alcanzar como garantía: con un proxy en la Mac, loopback no significa "nadie más".
- iOS usa la app Tailscale y el mismo nombre; ATS queda conforme por ser una CA pública.
- Actualiza ADR 0007 (puertos y login sin contraseña), 0009 (Wi-Fi y cookie `Secure`) y 0010 (destino de los datos).
```

## Fuentes

Repo: `apps/mobile/api.ts`, `docker-compose.yml`, `apps/api/src/auth/local-login.ts`, `apps/api/src/auth/auth.controller.ts`, `apps/api/src/auth/dev-login.controller.ts`, `apps/api/src/auth/sessions.service.ts`, `apps/api/src/app.module.ts`, `apps/api/src/bootstrap.ts`, `apps/api/src/config.ts`, `apps/web/vite.config.ts`, `apps/mobile/app.json`, `apps/mobile/.gitignore`, `docs/CLAUDE_CODE_HUAWEI_BAND_10_MASTER.md` (§3, §4, §4.1, §12, §13), `docs/constitution.md`, ADR 0003, 0007, 0009 y 0010, `docs/PROGRESS.md`.

Externas (consultadas el 2026-12-20):
- Android, Network security configuration: https://developer.android.com/privacy-and-security/security-config
- Tailscale Serve: https://tailscale.com/kb/1312/serve
- Tailscale, certificados HTTPS: https://tailscale.com/kb/1153/enabling-https
- Tailscale, relés DERP: https://tailscale.com/kb/1232/derp-servers
- Tailscale, precios: https://tailscale.com/pricing
- Vite, `server.allowedHosts`: https://vite.dev/config/server-options
- mkcert: https://github.com/FiloSottile/mkcert
