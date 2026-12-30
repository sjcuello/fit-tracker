## Por qué

Hoy "Exportar datos del teléfono" arma un JSON con toda la historia y lo ofrece en la hoja de compartir: no se puede elegir un período, el archivo no queda guardado en el teléfono y un JSON no se lee sin herramientas. Santiago quiere exportar todo lo que se pueda (ejercicio, calorías, sueño, FC, SpO2, estrés, etc.) de hoy, de la última semana, del mes actual o de un rango de fechas, en un archivo guardado en la memoria del teléfono.

## Qué cambia

- Una página nueva, **Exportar datos**, en Yo → Tus datos, con el período (Hoy, Últimos 7 días, Este mes, Elegir fechas), lo que va a salir contado antes de escribir y "Guardar en el teléfono".
- La exportación es una carpeta con planillas CSV que se abren en Sheets, Excel o LibreOffice:
  - `resumen-diario.csv`: un día por fila, con los mismos números que Historial.
  - `minutos.csv`, `noches.csv`, `etapas-sueno.csv`, `entrenamientos.csv` y `objetivos.csv`.
  - `leeme.txt`, que explica el período, las reglas y cada columna, para llevar la carpeta a un asistente (ChatGPT o similar) que la analice.
  - Cada archivo lleva el período en su nombre.
- La carpeta se elige una vez con el selector del sistema (por ejemplo, `Descargas/fit-tracker`) y queda recordada; si se pierde el permiso, se vuelve a pedir.
- La copia completa en JSON para compartir sigue, como fila secundaria de la misma página.
- El resumen por día que hoy calcula Historial pasa a `packages/storage` como función pura con su test, para que Historial y la exportación den lo mismo.

## Fuera de alcance

- La exportación de la API y la web (`GET /v1/export`): sigue igual.
- Un solo archivo ZIP o XLSX: necesitaría una dependencia nueva (ver Preguntas).
- iOS: queda detrás del mismo adaptador, para después.

## Preguntas (respondidas el 30/12: sí a las cinco opciones por defecto)

1. "Última semana": **últimos 7 días (hoy y los 6 anteriores)**; las alternativas son esta semana de lunes a hoy (un lunes sería igual a Hoy) o la semana pasada completa.
2. Separador: **`,` con UTF-8 y BOM** (Sheets y LibreOffice lo detectan); si se abre en Excel en español, `;` lo abre en columnas sin importar.
3. **El JSON completo queda** como copia para compartir.
4. **Objetivos sí; perfil solo como `kcal_basal_estimada`** del resumen (peso, altura y año de nacimiento no salen como columnas).
5. **Carpeta con 6 CSV**, sin dependencias nuevas; un solo archivo pide zip o XLSX y la aprobación de una dependencia.

## Capacidades

### Modificadas
- `app-export`: exportación por período en CSV guardada en una carpeta; el JSON queda para compartir.
- `app-settings`: el error de exportar aparece en la página Exportar datos.

## Impacto

- `packages/storage`: resumen por día (sacado de `apps/mobile/History.tsx`), filas por tabla para un rango y escritor CSV, con tests.
- `apps/mobile`: página nueva (`Settings.tsx`, `Root.tsx`), adaptador para guardar en la carpeta, Historial usando el resumen compartido.
- Dependencias: ninguna nueva (`expo-file-system` y `expo-sharing` ya están aprobadas e instaladas).
