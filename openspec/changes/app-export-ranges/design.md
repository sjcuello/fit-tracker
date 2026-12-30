## Contexto

- **Lo que hay:** `exportLocal` (`packages/storage/src/local-export.ts`) arma en memoria un JSON con dispositivos, minutos, noches con etapas y entrenamientos, sin rango. `ExportRow` (`apps/mobile/Settings.tsx`) lo escribe en la caché y lo comparte con `shareAsync`.
- **Datos en el teléfono:** `minute_metrics` (a lo sumo 1440 filas por día), `sleep_sessions`, `sleep_segments`, `workouts`, y en `local_settings` los objetivos con su historia y el perfil.
- **Fuente:** la base del teléfono. Funciona sin red ni cuenta, incluye lo no subido y coincide con lo que muestra la app.

## Decisiones

### Períodos
Días en la zona del teléfono (Córdoba no tiene horario de verano), de la medianoche inicial hasta ahora:

| Período | Rango |
|---|---|
| Hoy | `[hoy 00:00, ahora)` |
| Últimos 7 días | hoy y los 6 anteriores |
| Este mes | del 1 hasta ahora |
| Elegir fechas | `[desde 00:00, hasta + 1 00:00)`, con dos `DayPicker` (mismo componente que Hoy), limitados al primer dato y a hoy |

Qué entra en cada período: un minuto por su `bucket_start`; una noche por su `end_at` (el día en que se despertó), con todas sus etapas; un entrenamiento por su `start_at`, igual que Historial.

### Formato
Una carpeta por exportación, `fit-tracker AAAA-MM-DD a AAAA-MM-DD` (o una fecha para un día; `(2)` si ya existe), con un `leeme.txt` que explica todo (pensado para dárselo a un asistente junto con las planillas) y estos archivos, cada uno con el período en el nombre:

| Archivo | Una fila por | Columnas principales |
|---|---|---|
| `resumen-diario.csv` | día | fecha, dia_en_curso, pasos, kcal_actividad, kcal_basal_estimada, kcal_total_estimada, fc_min/max, fc_incompleta, estres_promedio/min/max, spo2_promedio/min/max, sueno_min (noche que terminó ese día), ejercicio_min, entrenamientos |
| `minutos.csv` | minuto medido | hora_local, utc, pasos, calorias_cal, distancia_raw, fc_lpm, spo2_pct, estres. Sin la FC de reposo de la pulsera: llega 0 cuando no midió, y escribirla rompería "vacío no es 0" |
| `noches.csv` | noche | inicio/fin local y UTC, zona, duración, puntaje, hrv_ms, fc, spo2, respiraciones |
| `etapas-sueno.csv` | tramo | noche (fin local), inicio/fin, etapa |
| `entrenamientos.csv` | entrenamiento | inicio/fin, tipo (nombre y código), duración, pasos, kcal, distancia_m, fc_min, fc_max |
| `objetivos.csv` | cambio de objetivo | fecha, objetivo, valor |

- **Formato de los CSV:** RFC 4180, UTF-8 con BOM, separador `,`, decimales con `.`.
- **Unidades:** la unidad va en el nombre de cada columna; el valor crudo y el convertido, en columnas distintas.
- **Ausente ≠ 0:** un dato ausente es una celda vacía; un 0 medido es `0`.
- **Promedios:** ponderados por medición, como en Historial.
- **El resumen diario:** sale de la misma función que Historial, que deja de vivir en `History.tsx`.

### Guardar
- **Adaptador:** uno solo, `saveExport(files)`, en `apps/mobile`. En Android usa `Directory.pickDirectoryAsync` de `expo-file-system`, que pide permiso persistente con SAF y no necesita permisos de almacenamiento.
- **Carpeta recordada:** su URI se guarda en `local_settings` (`export.folder`). Las siguientes exportaciones crean ahí la subcarpeta.
- **Si falla la carpeta:** permiso revocado o carpeta borrada vuelven a abrir el selector.
- **Cancelar el selector:** no es un error.
- **Límite de Android 11+:** no deja elegir la raíz de Descargas. La página lo explica: "Elegí o creá una carpeta, por ejemplo Descargas/fit-tracker".
- **Escritura por partes:** día por día, con `write(…, { append: true })`. Un año de minutos son unas 525.000 filas (~45 MB), y armarlo entero en memoria no escala.
- **iOS, después:** el mismo adaptador, con la hoja de compartir ("Guardar en Archivos").

### Privacidad
- La carpeta exportada queda sin cifrar, fuera de la base con SQLCipher.
- La página lo dice en una nota fija: "El archivo queda sin cifrar en la carpeta que elijas; cualquiera con acceso a ella puede leerlo". Es el consentimiento informado del maestro §12.
- No hay diálogo de confirmación: elegir la carpeta ya es la decisión.
- El registro de Diagnóstico anota solo cantidades, nunca valores.

## Riesgos

- **Excel en español** abre un CSV con `,` en una sola columna (pregunta 2 del proposal).
- **SAF con `createDirectory` y append** solo se confirma en el teléfono.
- **Período libre largo:** el conteo previo muestra el tamaño antes de escribir.
