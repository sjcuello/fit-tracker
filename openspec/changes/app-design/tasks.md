## 1. Preferencias (API)

- [ ] 1.1 Migración `0004`: `users.theme text not null default 'system'` con `CHECK` de los tres valores
- [ ] 1.2 Contrato `preferencesSchema` en `packages/contracts` con prueba
- [ ] 1.3 `GET/PUT /v1/me/preferences` con el actor del token; pruebas de integración (por defecto, cambio, 400, 401, A no ve ni cambia la de B)

## 2. Web

- [ ] 2.1 Tokens nuevos en `style.css` (claro y oscuro) con contraste AA verificado
- [ ] 2.2 `data-theme` y copia en `localStorage` antes del primer cuadro; selector Sistema/Claro/Oscuro en el encabezado
- [ ] 2.3 Encabezado compacto en el teléfono; recorrido con Playwright en 320 y 1280 px, en los dos temas

## 3. App

- [ ] 3.1 Tokens y tema (`useColorScheme` + preferencia, copia en `local_settings`, lectura al entrar y al volver)
- [ ] 3.2 Pestañas Hoy / Historial / Ajustes, con Atrás de Android
- [ ] 3.3 Hoy: tarjetas de pasos, FC y sueño, "Actualizar", píldora de estado, detalle por hora
- [ ] 3.4 Historial: semana y mes desde la base local
- [ ] 3.5 Ajustes: cuenta, tema, segundo plano, datos simulados, diagnóstico
- [ ] 3.6 Login con el mismo estilo

## 4. Verificación

- [ ] 4.1 `pnpm lint`, typecheck, `pnpm test`, `pnpm test:integration`
- [ ] 4.2 Capturas en el moto g84 en claro y oscuro: Hoy, Historial, Ajustes, login; cambiar el tema en la web y verlo en la app
- [ ] 4.3 "Actualizar", segundo plano y diagnóstico funcionan igual que antes
