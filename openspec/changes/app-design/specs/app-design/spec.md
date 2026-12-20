## ADDED Requirements

### Requirement: Modo oscuro opcional y recordado

La web y la app MUST ofrecer Sistema, Claro y Oscuro, aplicar la elección al instante y recordarla por usuario en todas las plataformas.

#### Scenario: Cambio en la web
- **WHEN** el usuario elige Oscuro en la web
- **THEN** la web cambia al instante y la app del mismo usuario abre en oscuro la próxima vez que lee las preferencias

#### Scenario: Sistema
- **WHEN** la preferencia es Sistema
- **THEN** cada cliente sigue el tema del sistema operativo

#### Scenario: Sin red
- **WHEN** la app arranca sin conexión
- **THEN** usa la última preferencia guardada en el teléfono, sin parpadeo

### Requirement: Lenguaje visual común

La app y la web MUST usar los tokens de `design.md`, con contraste AA en claro y oscuro, y MUST mostrar "Sin datos" distinto de un cero.

#### Scenario: Contraste
- **WHEN** se revisa texto y gráficos en los dos temas
- **THEN** el texto llega a 4,5:1 y los gráficos a 3:1

### Requirement: Inicio de la app en Hoy

Con sesión, la app MUST abrir en "Hoy", con pestañas Hoy, Historial y Ajustes, y el diagnóstico dentro de Ajustes.

#### Scenario: Apertura
- **WHEN** se abre la app con sesión guardada
- **THEN** se ve el día de hoy con pasos, FC y sueño, el botón "Actualizar" y el estado de envío

#### Scenario: Botón Atrás
- **WHEN** se toca Atrás de Android en Historial o Ajustes
- **THEN** vuelve a Hoy; en Hoy, sale de la app

#### Scenario: Sin cambios de datos
- **WHEN** se usa "Actualizar", el segundo plano o el diagnóstico
- **THEN** hacen lo mismo que antes del rediseño
