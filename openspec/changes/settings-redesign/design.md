## Context

Motivo en `proposal.md`. Fase: uso diario (maestro §11, Mobile 5 "Dispositivo" y 6 "Ajustes/privacidad"): "interfaz original, sobria y accesible; no copiar Huawei Health/Whoop". Tokens y piezas visuales en `ui.tsx` (change `app-design`): `Screen`, `Card`, `Label`, `Action`, `Pill`, `Segmented`; tocables de 48 dp. Navegación sin librería: `Root.tsx` cambia `screen` por estado, así que una pantalla nueva cuesta un caso en el `switch` y una entrada en `BACK`.

### Qué hay hoy (inventario)

| Sección | Muestra | Acciones | Cómo responde hoy |
|---|---|---|---|
| Cuenta (`Settings.tsx`) | nombre o "Sin cuenta: lo leído queda en el teléfono" | Cerrar sesión / Entrar | sin confirmación; error crudo debajo; `busy` compartido con Exportar |
| Perfil (`Profile.tsx`) | formulario siempre abierto: altura, peso, año, sexo | Guardar | "Guardado" queda fijo; un solo mensaje de rango para los tres campos; si falla la lectura no hay formulario ni "Reintentar" |
| Tema | Sistema/Claro/Oscuro | elegir | inmediato; si no se guarda en la cuenta solo va al registro |
| Segundo plano (`BackgroundControl` en `DayScreen.tsx`) | "Lee cada 15 min o más; sube cada 2 h, con red; próximo envío 16:00", "Última corrida: 22/12/2026 14:30. Lectura: … Envío: se agrupa, el próximo a las 16:00" | Encender/Apagar (botón) | error como `String(failure)`; "Android no lo permite para esta app" sin camino para resolverlo |
| Pulsera (`BandCard.tsx`) | batería, última lectura, firmware, "Capacidades: N servicios, M comandos", 3 mediciones automáticas | Cambiar, Leer ahora, Desvincular | "Leyendo…" en el botón; éxito silencioso; desvincular con diálogo pero `unpairBand().then(load)` sin `catch` (falla en silencio) |
| Clima (`WeatherCard.tsx`) | estado, ubicación, último envío, alertas oficiales en rojo, créditos | Activar/Desactivar (botón), Actualizar ubicación, Permitir notificaciones, Buscar alertas ahora | activar con diálogo; desactivar y ubicación sin aviso de éxito; `run()` de alertas sin `catch` (error perdido); créditos como texto de 13 px con `hitSlop` 8 (≈34 dp, menos de 48) |
| Más | — | Exportar datos del teléfono, Datos simulados, Diagnóstico y registro en vivo | Exportar: botón deshabilitado y el error aparece en **Cuenta** |

### Problemas concretos

1. **Respuesta inconsistente**: cinco formas de avisar ("Guardado" fijo, error rojo en la tarjeta, texto del botón, diálogo, nada). Prefijos distintos ("No se pudo leer:", "No se guardó:", `String(failure)`).
2. **Errores en el lugar equivocado o perdidos**: Exportar escribe en el error de Cuenta; Buscar alertas y Desvincular no capturan su error.
3. **Éxito invisible**: Leer ahora, Desactivar clima, Actualizar ubicación, Apagar segundo plano: el único indicio es que cambia una línea gris.
4. **Jerga y textos largos**: "Última corrida", "Lectura: … Envío: se agrupa", "Capacidades: 41 servicios, 210 comandos", "sin registro en esta app", fechas absolutas en tres formatos distintos.
5. **Orden**: la pulsera (lo más usado) queda debajo de un formulario de perfil de 5 controles; Diagnóstico y Datos simulados (herramientas de desarrollo, maestro §11.7 "no público por defecto") al mismo nivel que Exportar.
6. **Controles**: encendido/apagado con botones "Encender/Apagar" cuyo texto cambia (la etiqueta describe la acción, no el estado); "Cambiar" es una etiqueta genérica.
7. **Destructivas**: Cerrar sesión sin confirmación (Desvincular sí la tiene).
8. **Ocupado compartido**: un `busy` por tarjeta deshabilita botones que no tienen nada que ver (Exportar apaga Cerrar sesión).
9. **Accesibilidad**: los títulos de sección son `Label` sin `accessibilityRole="header"` (TalkBack no salta por secciones); los mensajes nuevos no se anuncian; los enlaces de créditos no llegan a 48 dp; las líneas de estado se leen una por una.
10. **Estados vacíos/sin red**: Perfil sin red queda vacío sin explicación ni reintento; Cerrar sesión sin red falla con texto técnico.

## Goals / Non-Goals

**Goals:**
- Una pantalla escaneable en un vistazo: cada sección dice su estado en una línea.
- Un único patrón de respuesta, implementado una vez en `ui.tsx`.
- Cero errores perdidos; el error aparece donde se tocó.
- TalkBack: navegar por secciones, oír los avisos.

**Non-Goals:**
- Cambiar qué hace cada acción (leer, enviar, desvincular, clima, alertas) ni sus datos.
- Subpantallas nuevas o librería de navegación.
- Web (ver nota al final).
- Borrar datos propios (maestro §11.6): es otro change.

## Investigación: qué tomar de otras apps

| App / guía | Qué hace | Idea que tomamos |
|---|---|---|
| Android, guía de ajustes (developer.android.com) | Agrupar en secciones con encabezado; texto secundario = **estado**, no descripción; interruptor para on/off; dependencias debajo de su padre con por qué está deshabilitada; nada de "Cambiar/Editar/Usar" como etiqueta; explicaciones largas en segundo nivel; >15 ajustes → subpantallas | Filas "etiqueta + estado"; `Switch` nativo; "Mediciones automáticas" en vez de "Cambiar"; alertas debajo de Clima y deshabilitadas con motivo; con ~10 ajustes alcanza una sola pantalla con desplegables |
| Material 3 snackbar y diálogos | Aviso breve, no bloqueante, uno a la vez, 4–10 s; diálogos para decisiones de alto riesgo | Aviso breve para éxito; diálogo solo para lo destructivo/privacidad |
| Apple HIG, alertas | Alertas solo para lo crítico; botones con verbo ("Desvincular") y "Cancelar"; estilo destructivo | Títulos de diálogo como pregunta, botones con verbo; Meli usa iPhone |
| Fitbit / Google Health | Página del dispositivo: batería, firmware y "última sincronización" debajo del equipo; "Sincronizar ahora" | Resumen de la pulsera arriba: batería + "leída hace X" + una sola acción principal |
| Huawei Health | Dispositivos → detalle; "Desvincular" escondido en el menú de arriba a la derecha | Desvincular al final del desplegable de la pulsera, con estilo de texto destructivo, no como botón grande |
| Garmin Connect | Ajustes del equipo agrupados (Power Manager, Auto-sync); avisa que un cambio llega al reloj en la próxima sincronización | Decir cuándo un ajuste escribe en la pulsera y cuándo se aplica ("se envía en la próxima lectura") |
| Gadgetbridge (`.research/gadgetbridge`, `res/xml/preferences.xml`) | Preferencias por categorías (General, Idioma, Unidades, Ubicación, Acerca de vos, Interfaz); ajustes por dispositivo aparte; depuración en pantallas `debug_preferences_*`; ~950 `Toast` en el código | Categorías cortas y depuración separada. Lección negativa: un toast para todo es ruido; el aviso breve es solo para éxitos que no se ven |
| Huawhoop (`.research/huawhoop/dashboard/index.html`, vista "Settings & Device") | Tarjetas con título y la acción principal a la derecha ("Push to Band", "Save"); expone latitud/longitud y URL del puente | Acción principal en la fila de la sección. Lección negativa: nada de coordenadas ni datos técnicos en Ajustes (ya lo evitamos: las capturas se comparten) |
| WCAG 2.2 (4.1.3 mensajes de estado, 2.2.1 tiempo) y React Native accessibility | Los mensajes de estado se anuncian sin mover el foco; lo que se va solo no puede ser la única vía para un error | `accessibilityLiveRegion` + `AccessibilityInfo.announceForAccessibility`; los errores nunca van solo en el aviso que desaparece |

No se copió código ni recursos de ninguna de estas fuentes; la UI sigue siendo la propia (`app-design`).

## Decisions

### D1. Disposición: una sola pantalla, secciones con fila de estado y desplegable

```
Ajustes
─────────────────────────────────────────
PULSERA                                  (encabezado)
┌───────────────────────────────────────┐
│ Huawei Band 10                        │
│ Batería 80 % · leída hace 5 min       │
│ [        Leer ahora        ]          │
│ Detalles                           ▼  │
│   Firmware 1.0.2.30                   │
│   Mediciones automáticas           ›  │  (abre configure)
│     FC: activada el 3/12 · SpO2: …    │
│   Desvincular la pulsera              │  (texto rojo, con diálogo)
└───────────────────────────────────────┘
SINCRONIZACIÓN
┌───────────────────────────────────────┐
│ Lectura en segundo plano       [●──]  │
│ Cada 15 min · envía cada 2 h          │
│ Última: hoy 14:30, bien               │
│   (o: "Última: falló, la pulsera no   │
│    respondió · Ver diagnóstico")      │
└───────────────────────────────────────┘
CLIMA EN LA PULSERA
┌───────────────────────────────────────┐
│ Clima en la pulsera            [──○]  │
│ Enviado hace 12 min · ubicación hoy   │
│ Actualizar ubicación               ›  │
│ Alertas oficiales                  ▼  │
│   Sin alertas vigentes (SMN)          │
│   Buscar ahora · Permitir avisos      │
│   Fuentes: Open-Meteo, SMN            │
└───────────────────────────────────────┘
CUENTA
┌───────────────────────────────────────┐
│ Santiago                              │
│ Perfil   178 cm · 74,5 kg · 1990   ▼  │
│ Tema  [Sistema|Claro|Oscuro]          │
└───────────────────────────────────────┘
TUS DATOS
┌───────────────────────────────────────┐
│ Exportar datos del teléfono        ›  │
│ Archivo JSON para guardar o compartir │
└───────────────────────────────────────┘
AVANZADO
┌───────────────────────────────────────┐
│ Diagnóstico y registro en vivo     ›  │
│ Datos simulados                    ›  │
└───────────────────────────────────────┘
[        Cerrar sesión        ]          (secundario, con diálogo)
          ┌──────────────────────────┐
          │ ✓ Pulsera leída          │   (aviso breve, encima
          └──────────────────────────┘    de las pestañas)
 Hoy   Historial   Ejercicio   Ajustes
```

Sin pulsera, la sección Pulsera muestra "No hay una pulsera vinculada" y el botón "Vincular la pulsera"; el resto no cambia. Sin cuenta, Cuenta muestra "Sin cuenta: lo leído queda en el teléfono" y "Entrar"; Perfil no aparece.

Alternativa descartada: resumen + subpantallas (patrón de Android para >15 ajustes). Son ~10 ajustes y cada subpantalla suma estado en `Root.tsx` y un caso de Atrás; el desplegable ya existe en `Workouts.tsx` (`accessibilityState={{ expanded }}`) y se reutiliza.

### D2. Patrón único de respuesta

| Estado | Dónde | Cómo | Ejemplo |
|---|---|---|---|
| En curso | el propio botón | texto en gerundio + deshabilitado **solo ese botón** (ocupado por acción, no por tarjeta) | "Leyendo…", "Exportando…", "Buscando…" |
| Éxito con resultado visible en el lugar | la fila | el estado de la fila cambia; sin aviso extra | interruptor de clima, tema, segundo plano |
| Éxito sin resultado visible | aviso breve abajo, encima de las pestañas | 4 s, uno a la vez (el nuevo reemplaza al anterior), anunciado con `announceForAccessibility` | "Pulsera leída", "Perfil guardado", "Ubicación actualizada", "Sin alertas nuevas" |
| Error | dentro de la sección que falló, debajo de la acción | persistente hasta el próximo intento; "No se pudo <acción>. <causa legible>." + "Reintentar" si aplica; anunciado; el error crudo va al registro (Diagnóstico) | "No se pudo leer la pulsera. Está ocupada o lejos. [Reintentar]" |
| Necesita confirmación | diálogo nativo (`Alert.alert`) | título como pregunta, cuerpo de 1–2 frases con la consecuencia, botones con verbo + "Cancelar", estilo destructivo cuando corresponde; después del sí, sigue el patrón de arriba | "¿Desvincular la pulsera?" [Cancelar] [Desvincular] |

Qué pide confirmación: lo que escribe en la pulsera por primera vez o comparte ubicación (activar clima), lo que corta la lectura (desvincular) y cerrar sesión. No pide: apagar segundo plano o clima (reversible al instante), tema, exportar (el sistema ya muestra su hoja de compartir), leer ahora.

Las causas legibles salen de `errorText` y de lo que ya cubre `readable-band-errors`; no se escriben mapeos nuevos de errores salvo para `String(failure)` del segundo plano, que pasa a `errorText`.

Implementación: en `ui.tsx`, un `Notice` (aviso breve) con su proveedor en `Root.tsx` y un `useNotice()`; un `InlineError` (texto de error + "Reintentar" opcional, `accessibilityLiveRegion="polite"`); un `SectionHeader` con `accessibilityRole="header"`; una `Row` (etiqueta, estado, control a la derecha, 48 dp, un solo elemento accesible). Sin dependencias.

### D3. Interruptores nativos

`Switch` de React Native para segundo plano y clima, con `accessibilityLabel` = la etiqueta de la fila. Activar clima abre el diálogo de privacidad antes de cambiar; si se cancela, el interruptor queda apagado. Segundo plano no disponible: interruptor deshabilitado y debajo "Android no lo permite para esta app. [Abrir ajustes de batería]" (`Linking.openSettings()`).

### D4. Textos

- Tiempos relativos con un solo helper: "hace 5 min", "hoy 14:30", "ayer 22:10", "3 dic". Hoy hay tres formatos (`when`, `day`, `time`).
- Segundo plano: "Última: hoy 14:30, bien" o "Última: hoy 14:30, falló: <causa legible>"; el `detail` completo queda en el registro.
- "Sin registro en esta app" → "no activada desde esta app".
- Capacidades (servicios/comandos) salen de Ajustes; Diagnóstico ya las escribe en el registro al leer.
- Una sola nota por sección, como máximo; la de privacidad del perfil ("Solo en tu cuenta: no se manda a la pulsera") queda dentro del desplegable.

### D5. Perfil plegado

Fila con resumen ("178 cm · 74,5 kg · 1990 · Hombre", o "Sin cargar"). Al abrir: campos con su error debajo ("Entre 100 y 250 cm"), "Guardar" activo solo si cambió algo; al guardar bien, aviso "Perfil guardado" y se pliega. Si no se pudo leer: error en la fila con "Reintentar".

### D6. Accesibilidad

Encabezados de sección con rol `header`; cada fila de estado es un elemento accesible con su texto completo; enlaces de fuentes y filas con 48 dp mínimos; desplegables con `expanded`; los avisos y errores se anuncian. Contraste AA de los tokens actuales (ya verificado en `app-design`).

## Risks / Trade-offs

- [El aviso breve tapa contenido del final] → se ubica encima de las pestañas y desaparece a los 4 s; nunca lleva un error como única vía.
- [Mover capacidades a Diagnóstico cambia `band-settings-card`] → delta MODIFIED; el dato sigue a un toque.
- [Desplegables esconden información] → el estado de cada sección queda siempre visible en su fila; solo se pliega el detalle.
- [`announceForAccessibility` y `accessibilityLiveRegion` se comportan distinto en iOS] → probar con VoiceOver cuando se instale en el iPhone de Meli (requiere autorización); hasta entonces `not_tested_on_platform`.
- [`Linking.openSettings()` abre los ajustes de la app, no directamente los de batería] → texto "Abrir ajustes de la app"; aceptable.

## Migration Plan

Sin datos ni API: se reemplazan las tarjetas. Volver atrás = revertir el commit.

## Decisiones abiertas para Santiago (con valor por defecto recomendado)

1. **Aviso breve propio o `ToastAndroid`.** `ToastAndroid` es nativo y no suma código, pero no existe en iOS ni sigue el tema. **Recomendado: propio en `ui.tsx`** (~40 líneas), sirve para Meli.
2. **Cerrar sesión sin red.** Hoy falla ("la sesión sigue abierta") porque primero cierra en el servidor. Opción: ofrecer "Cerrar solo en este teléfono" (el token sigue válido en el servidor hasta vencer). **Recomendado: dejarlo como está** (más seguro), con mensaje claro y "Reintentar".
3. **Diagnóstico y Datos simulados visibles.** El maestro §11.7 dice "no público por defecto". **Recomendado: visibles en "Avanzado" al final**; son dos usuarios y Santiago los usa a diario. Esconderlos detrás de un gesto se puede hacer después.
4. **Capacidades (servicios/comandos) fuera de Ajustes.** **Recomendado: sí, a Diagnóstico** (es jerga para el uso diario).
5. **Alertas oficiales vigentes.** Hoy solo se ven en Ajustes. **Recomendado: mantenerlas acá en este change** y abrir otro para mostrarlas en Hoy.
6. **Perfil inline o subpantalla.** **Recomendado: inline plegado** (D5).

## Nota: web

La web tiene su propio perfil y tema; si se quiere el mismo patrón (aviso breve, error en el lugar, confirmación para cerrar sesión) va en otro change sobre `apps/web`.

## Fuentes

- Android, App settings: https://developer.android.com/design/ui/mobile/guides/patterns/settings
- Material 3 Snackbar: https://m3.material.io/components/snackbar/guidelines (y resumen de Material Components Android: https://github.com/material-components/material-components-android/blob/master/docs/components/Snackbar.md)
- Apple HIG, Alerts: https://developer.apple.com/design/human-interface-guidelines/alerts
- Fitbit / Google Health, ver batería, firmware y última sincronización: https://support.google.com/fitbit/answer/14237221
- Huawei, desvincular un reloj o pulsera: https://consumer.huawei.com/en/support/content/en-us01057371
- Garmin Connect, ajustes del dispositivo: https://www8.garmin.com/manuals/webhelp/vivoactive3music/EN-US/GUID-4B0DDFE2-0543-4305-B839-7EC3746203E6.html
- WCAG 2.2, 4.1.3 Status Messages: https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html
- React Native, Accessibility: https://reactnative.dev/docs/accessibility
- Locales (leídos, sin copiar): `.research/gadgetbridge/app/src/main/res/xml/preferences.xml`, `.research/huawhoop/dashboard/index.html`
