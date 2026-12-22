## Why

Ajustes creció tarjeta por tarjeta (cuenta, perfil, tema, segundo plano, pulsera, clima, más) y cada una avisa a su manera: "Guardado" que queda para siempre, errores crudos (`String(failure)`), un error de Exportar que aparece debajo de Cuenta, acciones que no avisan nada al terminar ("Leer ahora", "Desactivar", "Actualizar ubicación") y textos técnicos como "Última corrida: … Lectura: … Envío: se agrupa…". Lo que más se usa (la pulsera) está a mitad de la pantalla, detrás de un formulario de perfil siempre abierto. Maestro §11 (Mobile 5 y 6: Dispositivo, Ajustes/privacidad) pide una UI sobria, accesible y para uso diario; esto la ordena y le da un solo patrón de respuesta.

## What Changes

- Nuevo orden por frecuencia de uso: Pulsera → Sincronización → Clima en la pulsera → Cuenta (perfil, tema) → Tus datos (exportar) → Avanzado (diagnóstico, datos simulados) → Cerrar sesión al final.
- Cada sección con encabezado navegable por TalkBack y filas "etiqueta + estado en una línea"; los detalles largos (firmware, mediciones automáticas, alertas, fuentes) quedan en un desplegable.
- Un solo patrón de respuesta para todas las acciones: en curso (el botón dice qué hace y solo ese botón se deshabilita), éxito (aviso breve abajo, anunciado al lector de pantalla, solo cuando el resultado no se ve en el lugar), error (persistente en la sección que falló, con causa legible y "Reintentar"), confirmación (diálogo solo para lo que escribe en la pulsera, comparte ubicación, desvincula o cierra sesión).
- Interruptores nativos para lo que es encendido/apagado (segundo plano, clima) en vez de botones "Encender/Apagar".
- Perfil plegado en una fila con resumen; al abrirlo, validación por campo y "Guardar" activo solo con cambios.
- Textos sin jerga: tiempos relativos ("hace 5 min"), la última corrida del segundo plano en una línea humana (el detalle técnico sigue en Diagnóstico), "Cambiar" pasa a "Mediciones automáticas".
- Cerrar sesión pide confirmación.
- Sin cambios de API, contrato, base ni dependencias.

## Capabilities

### New Capabilities
- `app-settings`: organización de la pantalla Ajustes de la app, patrón único de respuesta a las acciones, confirmaciones y accesibilidad de la pantalla.

### Modified Capabilities
- `band-settings-card`: el resumen de la pulsera muestra batería y última lectura; firmware y mediciones van al desplegable y las capacidades (servicios/comandos) pasan a Diagnóstico; "Leer ahora" informa el resultado.
- `user-profile`: en la app el perfil se edita desde una fila plegada, con error por campo.

## Impact

- Código: `apps/mobile/Settings.tsx`, `Profile.tsx`, `BandCard.tsx`, `WeatherCard.tsx`, `BackgroundControl` en `DayScreen.tsx`, `ui.tsx` (aviso breve, fila, encabezado de sección), `Root.tsx` (lugar del aviso, encima de las pestañas), `App.tsx` (Diagnóstico muestra las capacidades).
- Sin cambios en `apps/api`, `packages/contracts`, migraciones ni dependencias.
- Web: su perfil/tema no cambian en este change (solo nota en `design.md`).
