## Contexto

Capturas del 21/12 (1440 px, Alice, tema oscuro) muestran los problemas de la propuesta. Los tokens de color ya existen en `style.css` y vienen de `app-design` (ADR 0012); se conservan. La app móvil ya tiene la estructura Hoy / Historial / Ajustes: la web la sigue para que las dos se sientan del mismo producto.

## Estructura

```
┌──────────────────────────────────────────────────────────────────────┐
│ Fit Tracker    Hoy  Tendencias  Ajustes              Santiago ▾      │
├──────────────────────────────────────────────────────────────────────┤
│  ‹  Domingo 21 de diciembre  ›                       Hoy             │   ← Hoy: día
│                                                                      │
│ ┌─────────┐┌─────────┐┌─────────┐┌─────────┐┌─────────┐┌─────────┐  │
│ │Pasos    ││FC       ││Sueño    ││SpO2     ││Estrés   ││Calorías │  │   ← 6 indicadores,
│ │3.223    ││64 lpm   ││7 h 31   ││94–98 %  ││—        ││—        │  │     misma altura,
│ │709 min  ││52–106   ││puntaje76││15 med.  ││sin datos││sin datos│  │     unidad chica
│ └─────────┘└─────────┘└─────────┘└─────────┘└─────────┘└─────────┘  │
│ ┌──────────────────────────────┐┌──────────────────────────────┐    │
│ │Frecuencia cardíaca            ││Pasos por hora                │    │   ← grilla de 2 en
│ │~~~~~~~~/‾‾‾\~~~~              ││      ▌                        │    │     escritorio, 1 en
│ │▸ tabla                        ││▸ tabla                        │    │     teléfono
│ └──────────────────────────────┘└──────────────────────────────┘    │
│ ┌──────────────────────────────────────────────┐┌────────────────┐  │
│ │Sueño  23:37 → 07:08 · 7 h 31 · puntaje 76    ││Entrenamientos  │  │
│ │hipnograma                                     ││ninguno este día│  │
│ │HRV 39 · FC 50 · SpO2 95 · resp 15,7           ││                │  │
│ │▸ etapas, tramos y línea de base de 28 días    ││                │  │
│ └──────────────────────────────────────────────┘└────────────────┘  │
└──────────────────────────────────────────────────────────────────────┘
```

- **Hoy**: el día (hoy por defecto) con `‹ fecha ›`; el selector de fecha nativo se abre al tocar la fecha.
- **Tendencias**: control segmentado Semana | Mes y el mismo navegador; reemplaza el select "Ver".
- **Ajustes**: perfil, tema, sincronización (estado de la pulsera), exportar y borrar datos; con más de una pulsera, cuál mirar.
- **Desarrollo** (solo `AUTH_MODE=dev`, enlace al pie de Ajustes): pulsera y fuente libres (incluido el simulador), entrar como Alice/Bob, recarga manual y el aviso de datos simulados. Si la fuente elegida es el simulador, una franja fija y discreta arriba de todo lo recuerda en cualquier sección.
- Navegación por hash (`#hoy/<fecha>`, `#tendencias/<semana|mes>/<fecha>`, `#ajustes`, `#desarrollo`) para que atrás/adelante y recargar funcionen sin agregar un router.

## Decisiones

- **Recarga manual**: sale de la vista; los datos se piden al cambiar de fecha y al volver a la pestaña (`visibilitychange`). En Desarrollo queda el botón.
- **Pulsera por defecto**: la real más reciente (no la del simulador) cuando hay varias; la elección explícita vive en Ajustes/Desarrollo y se recuerda en `localStorage`.
- **Ancho**: contenedor de hasta 1200 px; grilla de indicadores `repeat(auto-fit, minmax(160px, 1fr))`, gráficos `minmax(420px, 1fr)`. Números con `font-variant-numeric: tabular-nums` y `white-space: nowrap`; la unidad en un `<span>` más chico.
- **Jerarquía**: un solo nivel de tarjeta (sin tarjetas dentro de tarjetas como hoy en Sueño); los textos explicativos largos pasan a un `title`/nota corta o al detalle plegado.
- **Sin librerías nuevas** (ni UI kit ni router): CSS propio con los tokens que ya hay.
- **Accesibilidad**: se mantiene lo de `web-accessibility-audit` (tablas alternativas, roles, foco visible, contraste); la barra de secciones es `nav` con `aria-current`.

## Riesgos

- Cambio grande en `App.tsx` y CSS: se hace por secciones (estructura → Hoy → Tendencias → Ajustes/Desarrollo → login), cada paso verificado con Playwright y los tests de `apps/web`.
- Tests que buscan textos o selects que se mueven: se actualizan junto con cada paso.

## Abierto (para Santiago)

- ¿Desarrollo solo con `AUTH_MODE=dev`, o también accesible en producción para tu cuenta?
- ¿Qué indicadores van primero en Hoy? Propuesta: Pasos, FC, Sueño, SpO2, Estrés, Calorías.
