Decisiones y alternativas en el ADR 0009. Detalles de implementación:

- **El intento se cuenta antes de verificar**: pedidos simultáneos no superan el límite.
- **Login y cambio de contraseña a la vez**: la sesión se crea solo si el hash verificado sigue vigente (`FOR SHARE` sobre la credencial).
- **Una derivación por vez**: cada `scrypt` usa 128 MiB.
- **Una falla de la base es un 500, no un 401**: si no, el teléfono olvidaría una sesión válida.
- **El orden del envío vive en `syncDevice` (`packages/storage`)**, probado en Node: la app solo aporta la base, la sesión y los mensajes.
- **El dueño local se registra después de que el servidor aceptó la pulsera**; un 409 se informa como datos de otra cuenta.
