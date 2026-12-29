## Why

Ajustes, Diagnóstico y Datos simulados crecieron de a una función por vez y hoy se leen como una lista suelta:

- **Ajustes** es un scroll largo de tarjetas con textos de estado de dos o tres líneas. Tiene un botón grande "Leer ahora" en medio de la configuración. Mezcla conexión, lectura en segundo plano, clima, perfil y tema sin jerarquía. Las herramientas avanzadas quedan al fondo.
- **Diagnóstico** obliga a escanear y elegir la pulsera antes de habilitar cualquier botón, aunque ya esté vinculada. Pone 12 acciones que escriben en la pulsera en una sola lista. Ahí conviven ajustes útiles (FC y SpO2 automáticos, estrés, clima) con experimentos viejos (RRI, acelerómetro x3) y con acciones peligrosas ("Vincular, solo recién reseteada"). Para volver hay un link "‹ Volver" y no un encabezado.
- **Datos simulados** no tiene botón para volver: la pestaña Ajustes queda marcada. Un día vacío muestra seis tarjetas "Sin datos" y 24 filas "Sin datos".

## What Changes

**1. Ajustes: un resumen arriba y grupos con filas de una línea que abren su detalle.**

```
Ajustes
┌──────────────────────────────────────────┐
│ Huawei Band 10            ● Conectada    │
│ Batería 55 % · leída hace 12 min         │
│ [ Leer ahora ]                           │
└──────────────────────────────────────────┘
PULSERA
  Conexión y lectura     Permanente · 15 min ›
  Clima en la pulsera    Encendido · 29 min  ›
  Mediciones automáticas FC · SpO2 · estrés  ›
  Detalles y desvincular                     ›
CUENTA
  Santiago
  Perfil                 175 cm · 80 kg      ▼
  Tema            [Sistema | Claro | Oscuro]
TUS DATOS
  Exportar datos del teléfono                ›
HERRAMIENTAS AVANZADAS
  Diagnóstico y registro                     ›
  Datos simulados                            ›
[ Cerrar sesión ]
```

Cada fila abre una subpantalla con el encabezado común "‹ Ajustes · Título":

- **Conexión y lectura**: los dos switches (conexión permanente y lectura en segundo plano), cada uno con una línea de explicación. El estado detallado (último envío, próximo envío) va abajo, en texto chico.
- **Clima en la pulsera**: el switch, "Actualizar ubicación", alertas oficiales y la atribución a Open-Meteo. Es la WeatherCard de hoy, sin cambios de lógica.
- **Mediciones automáticas**: FC automática, SpO2 automático y estrés. Hoy están en Diagnóstico; se mueven acá con las mismas confirmaciones. Usan la pulsera vinculada y no piden escanear.
- **Detalles y desvincular**: lo que hoy está en "Detalles" de la BandCard.
- **Perfil**: queda como desplegable dentro de Cuenta, que ya muestra el resumen (175 cm · 80 kg…). Una subpantalla para un formulario corto agregaba un toque sin ordenar nada.

**2. Diagnóstico: ordenado por riesgo y sin escaneo previo.**

```
‹ Ajustes · Diagnóstico
PULSERA     Huawei Band 10 (vinculada) · Cambiar ›
SOLO LEE
  Reconectar y leer · LinkParams · Autoprueba cripto
ESCRIBE EN LA PULSERA            [escribe]
  Enviar clima ahora · Configuración inicial
EXPERIMENTOS ▸ (cerrado)
  RRI 5 min · RRI 30 min · acelerómetro x3
PELIGROSO                        [rojo]
  Vincular (solo recién reseteada)
REGISTRO                         Limpiar
  …
```

- Por defecto usa la pulsera vinculada. El escaneo queda detrás de "Cambiar".
- Los experimentos van en un bloque desplegable, cerrado al abrir.

**3. Datos simulados**

- Tiene el encabezado "‹ Ajustes · Datos simulados".
- Un día sin datos muestra un estado vacío ("No hay datos simulados para este día" + "Generar hasta ahora") en vez de seis tarjetas y 24 filas vacías.

**Fuera de alcance**

- Hoy, Historial, Ejercicio y la web: van en changes siguientes.
- Cambios en la lógica de la pulsera, la sincronización o el clima. Este change solo mueve y reagrupa la interfaz.

## Capabilities

### New Capabilities
- `settings-navigation`: Ajustes como índice de grupos con subpantallas y un encabezado común para volver.

### Modified Capabilities
- `app-settings`: organización de las secciones de Ajustes y lugar de cada control.
- `diagnostics-screen`: usa la pulsera vinculada por defecto, y separa las acciones por riesgo, con los experimentos plegados.
- `band-settings-card`: los detalles y la desvinculación pasan a su subpantalla.
- `mobile-simulated-day`: encabezado para volver y estado vacío.

## Impact

- **Código**: `apps/mobile` solamente.
  - Archivos que cambian: `Settings.tsx`, `App.tsx` (Diagnóstico), `BandCard.tsx`, `PairScreen.tsx` (título y volver), `DayScreen.tsx` (simulados), `Root.tsx` (pantallas nuevas y `BACK`), `ui.tsx` (encabezado con volver) y `band.ts` (`isLinked`, para saber si la pulsera está conectada).
  - Sin dependencias nuevas, sin cambios nativos, sin API ni migraciones.
- **Pulsera**: ninguna acción nueva. Las mediciones automáticas mantienen sus confirmaciones actuales. Se prueba en el moto g84.
