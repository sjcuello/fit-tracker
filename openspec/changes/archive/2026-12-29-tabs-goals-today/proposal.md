## Why

Santiago pidió tres cosas: mejorar la pantalla de objetivos, ver los objetivos en Hoy y ordenar las pestañas como otras apps.

- **Ajustes:** la pestaña juntaba la pulsera, la cuenta y las herramientas.
- **Objetivos:** estaban tres niveles adentro (Ajustes → Pulsera → Objetivos) y no se veía cuánto faltaba para cada uno.
- **Editar:** la pantalla de objetivos tenía un campo de texto suelto por objetivo.

Santiago eligió (29/12):

- cinco pestañas, Hoy · Historial · Ejercicio · Pulsera · Yo, como Huawei Health o Samsung Health;
- los objetivos arriba en Hoy.

## What Changes

1. **Pestañas Hoy · Historial · Ejercicio · Pulsera · Yo.** Ajustes se divide en dos:
   - **Pulsera:** estado y "Leer ahora", Conexión y lectura, Clima, Mediciones automáticas, Detalles y desvincular, y Diagnóstico.
   - **Yo:** cuenta y perfil, Objetivos, tema, exportar, Datos simulados y cerrar sesión.
   - Cada subpantalla vuelve a su pestaña ("‹ Pulsera" o "‹ Yo"), y los textos que decían "Ajustes → …" pasan a nombrar la pestaña nueva.
2. **"Objetivos de hoy" arriba en Hoy**, solo en el día de hoy:
   - barras de avance de calorías y pasos ("35 de 321 kcal");
   - ejercicio y de pie muestran su objetivo con "el avance se ve en la pulsera", porque la pulsera no manda el avance de esos dos anillos;
   - tocar la tarjeta abre Objetivos, y atrás vuelve a Hoy.
3. **Pantalla Objetivos:**
   - en el orden de los anillos (calorías, ejercicio, de pie y después pasos);
   - el valor actual grande, con desde cuándo;
   - botones − y + con pasos razonables (10 kcal, 5 min, 1 h, 500 pasos), y el número también se puede escribir;
   - "Guardar 330 kcal" aparece solo cuando el valor cambió.

## Fuera de alcance

- Leer el avance de ejercicio y de pie: la pulsera no lo manda, así que no se inventa.
- Cambiar Historial y Ejercicio.

## Impact

- `apps/mobile/Root.tsx`, `Settings.tsx` (`DeviceTab`, `MeTab`), `Goals.tsx` (`GoalsSummary`), `DayScreen.tsx`
- Textos en `PairScreen.tsx`, `BandCard.tsx`, `App.tsx`, `Workouts.tsx` y `weather.ts`
- Specs: `app-design`, `settings-navigation`, `band-goals` y `today-screen`
