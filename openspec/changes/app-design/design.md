## Contexto

Decisión transversal (preferencias en el servidor, tokens compartidos) en el ADR 0012. Hoy: la web tiene variables CSS y sigue `prefers-color-scheme`; la app usa `Button` del sistema, sin tema, y abre en el diagnóstico (`App.tsx`), con "Mis datos" en `DayScreen.tsx`.

## Dirección visual

Moderna y calma, como las apps de salud de 2026-2027: el dato primero, poco cromo, nada decorativo.

- **Superficies**: fondo neutro y tarjetas con radio 20 (app) / 16 (web), sin bordes; en oscuro, la profundidad sale del tono de la superficie, no de sombras. Negro real solo como fondo en oscuro (ahorra batería en OLED).
- **Tipografía**: la del sistema (Roboto / SF / system-ui). Cuatro tamaños: número grande 40, título 22, cuerpo 16, nota 13; cifras tabulares. Respeta el tamaño de letra del sistema.
- **Color**: grises neutros más un acento por métrica, los que ya usa la web: pasos azul, FC rojo, sueño violeta. Un solo color de acción. Error y aviso con texto, nunca solo color.
- **Espaciado**: grilla de 4, márgenes de 16 a 20, zonas táctiles de 48 dp como mínimo.
- **Movimiento**: mínimo (cambio de pestaña, aparición de datos) y apagado si el sistema pide reducir movimiento.
- **Ausente ≠ 0** también en el diseño: "Sin datos" se ve distinto de un cero.

## Tokens (fuente de verdad)

| Token | Claro | Oscuro |
|---|---|---|
| `page` | `#f6f6f4` | `#000000` |
| `surface` | `#ffffff` | `#151517` |
| `surface-2` | `#efefec` | `#222226` |
| `text` | `#18181a` | `#f2f2f3` |
| `text-2` | `#5f5f66` | `#a1a1aa` |
| `action` | `#2f5bea` | `#7c9bff` |
| `steps` | `#257de0` | `#5aa2f0` |
| `heart` | `#d93a3b` | `#f26b6b` |
| `sleep` | `#6a4ce2` | `#9b86f2` |
| `error` | `#b42324` | `#ff8a80` |
| `missing` | `#ebebe8` | `#2a2a2e` |

Radios: 20 / 12 / 999 (píldoras). Los valores se ajustan durante la implementación hasta pasar contraste AA (4,5:1 texto, 3:1 gráficos); el cambio se anota acá.

Web (2.1): los valores de la tabla pasan AA sin cambios en los dos temas. La web suma tres neutros fuera de la tabla: `grid` (`#e6e6e3` / `#2c2c30`) y `axis` (`#c2c2c0` / `#4a4a50`) para líneas de gráfico que no llevan datos, y `control` (`#76767c` / `#8a8a92`, ≥ 4,17:1) para bordes de campos. El número de las tarjetas es 32 en la web (24 en el teléfono) en vez de 40, porque la unidad va en la misma línea; una tarjeta dentro de otra usa `surface-2`.

La web los define como variables CSS y la app como un objeto TypeScript. **Duplicados a propósito**: un paquete compartido no se paga con dos consumidores y valores que casi no cambian (`ponytail:` en los dos archivos, apuntando a esta tabla).

## Tema

- Preferencia `theme`: `system` | `light` | `dark`, por defecto `system`. `system` sigue al sistema operativo (`prefers-color-scheme`, `useColorScheme`).
- Se guarda en `users.theme` y se expone en `GET/PUT /v1/me/preferences`, no en `/v1/me`, para no tocar el contrato de exportación.
- Cada cliente guarda una copia local para pintar el primer cuadro sin esperar a la red (web: `localStorage`; app: `local_settings`). Al entrar y al volver a la app se lee la del servidor y gana esa.
- Al cambiarla se aplica al instante, se guarda local y se envía; sin red, se reintenta en el próximo envío. Gana el último cambio (un solo usuario, sin conflicto real).
- Las cuentas inventadas (Alice, Bob) también tienen preferencia.

## App: estructura

- **Hoy** (inicio, si hay sesión): fecha con flechas; tres tarjetas (pasos, FC, sueño de la noche que terminó hoy) con el número grande y una línea de contexto; botón "Actualizar"; píldora de estado: "Al día · hace 3 min", "12 minutos sin enviar" o "Sin conexión con la Mac". Detalle por hora debajo.
- **Historial**: semana y mes con los mismos resúmenes de la web, leídos de la base local.
- **Ajustes**: cuenta, tema, segundo plano y última corrida, datos simulados y "Diagnóstico" (la pantalla actual, sin cambios de lógica).
- **Registro en vivo** (pedido por Santiago): uno solo para toda la app, en memoria (últimas 500 líneas), que escriben el diagnóstico, "Actualizar", los envíos y el segundo plano; se ve en Ajustes → Diagnóstico como hoy. Lleva el error crudo, que la pantalla Hoy traduce (`readableError`).
- Pestañas con estado propio de React, sin librería de navegación; el botón Atrás de Android vuelve a Hoy.
- Sin sesión: la pantalla de login, con el mismo estilo.

## Web

- Mismos tokens; `data-theme` en `<html>` pisa `prefers-color-scheme` cuando la preferencia no es `system`.
- Selector de tema en el encabezado (Sistema / Claro / Oscuro).
- Encabezado compacto en una línea en el teléfono.

## Riesgos

- Rediseño grande de la app sin pruebas de UI automáticas: se verifica con capturas en el moto g84 y el emulador, en claro y oscuro.
- Duplicar tokens puede divergir: la tabla de arriba es la referencia.
