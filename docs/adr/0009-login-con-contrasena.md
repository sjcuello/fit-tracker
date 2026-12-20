# ADR 0009 — Login con usuario y contraseña, uso local

- **Estado**: aceptado (2026-12-20, plan aprobado por Santiago).
- **Contexto**: hasta ahora solo se podía entrar como Alice o Bob, sin contraseña (ADR 0008). Para guardar datos propios hace falta una cuenta por persona. El proveedor de identidad de la nube se elige en la Fase 5 (maestro §12).

## Decisión

### Cuentas

- Se crean y se cambian solo desde la terminal (`pnpm user:create`, `pnpm user:password`). No hay registro abierto ni recuperación por correo.
- Contraseña de 12 a 128 caracteres, guardada con `scrypt` de Node (N=2^17, r=8, p=1); el costo viaja con cada hash. Sin dependencias nuevas.
- Cambiar la contraseña cierra todas las sesiones de la cuenta.
- Alice y Bob siguen sin contraseña. Son cuentas de otro emisor: ese acceso no puede abrir una cuenta real.

### Sesiones

- Token aleatorio de 256 bits. El servidor guarda solo su SHA-256, así puede revocarlo, y vence a los 30 días sin uso.
- **Web**: cookie `HttpOnly`, `SameSite=Strict`, limitada a `/v1`. Los navegadores comparten las cookies entre puertos de un mismo equipo, así que además se exige que el `Origin` sea el de la propia web para escribir, entrar y salir.
- **Teléfono**: token cifrado con una clave del Android Keystore.
- Cerrar sesión revoca en el servidor. Si la API no responde, se avisa que la sesión sigue abierta.

### Intentos

5 por usuario cada 15 minutos, contados antes de verificar la contraseña. Un usuario inexistente recibe la misma respuesta y el mismo límite que uno real.

### Datos del teléfono

La base local queda ligada a la primera cuenta que la envía. Otra cuenta en el mismo teléfono no puede enviarla.

## Alternativas descartadas

- **JWT también para las cuentas reales**: no se puede revocar sin guardar estado igual.
- **Token en `localStorage`**: cualquier código de la página puede leerlo.
- **Argon2id**: es la primera opción de OWASP; `scrypt` con este costo también está recomendado y es estable en Node desde hace años.

## Consecuencias

- Solo funciona en la Mac y por USB: con la API abierta a la red las rutas de login no existen. Usarlo por Wi-Fi necesita HTTPS y la marca `Secure` en la cookie.
- Quien tenga acceso a la Mac puede bloquear una cuenta 15 minutos con intentos fallidos. Aceptable en uso local; revisar antes de publicar.
- No habilita el envío de datos reales: es una decisión aparte.
- El proveedor de la nube entra por el mismo puerto (`IdentityVerifier`).

## Actualización 2026-12-20: Tailscale (ADR 0011)

- El login con contraseña también responde por `PUBLIC_HOST`, el nombre del tailnet, que solo se alcanza por HTTPS. Por ese nombre la cookie lleva `Secure`.
