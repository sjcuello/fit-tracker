# Código y conocimiento de terceros

Procedencia, licencia, decisión de uso y atribución (maestro §2.1). Las copias de referencia viven en `.research/` (gitignoreado) y nunca forman parte del producto. Revisiones fijadas el 2026-12-19.

| Proyecto | URL | Revisión fijada | Licencia | Decisión de uso |
|---|---|---|---|---|
| Gadgetbridge (upstream) | https://codeberg.org/Freeyourgadget/Gadgetbridge | `master` @ `b7bbf2c3b58bac46f7403ffbac421506d2b4428c` (2026-12-19) | AGPLv3 (excepciones por archivo a revisar al portar) | Fuente principal para portar protocolo Huawei. Ver `REUSE_MATRIX.md`. |
| Gadgetbridge Huawei SAA | https://github.com/SyriusM/Gadgetbridge-huawei-saa | `huawei-saa-accelerometer` @ `bbee6dbbc64717b4302a90092217c5e14d028d2c` (2026-10-24) | AGPLv3 | Referencia para RRI y acelerómetro RAW (Fase 6). |
| Band Health Sync | https://github.com/xiaoyou5602/band-health-sync | `master` @ `e7e6883fef8ee258093dfe4327a1e515da132527` (2026-11-27) | AGPLv3 | Referencia de cadencia de historial, TruSleep y subida a servidor propio. |
| Huawhoop | https://github.com/Kuberwastaken/Huawhoop | `main` @ `b14531b68bbaa4ae5f22eeaedc4a908fdf121837` (2026-05-27) | **Sin licencia** | Solo hallazgos y documentación (`FINDINGS.md`, `AUDIT.md`, etc.). **No se copia código.** Lo que se implemente a partir de sus hallazgos es una implementación original. |
| Jetpack Health Connect (`androidx.health.connect:connect-client`) | https://developer.android.com/jetpack/androidx/releases/health-connect | `1.1.0` (Maven) | Apache-2.0 | Dependencia del módulo `apps/mobile/modules/health-connect`: escribe en Health Connect (ADR 0015). |
| react-native-health-connect | https://github.com/matinzd/react-native-health-connect | — (solo lectura de su documentación y su plugin) | MIT | Patrón del config plugin de la política de privacidad; no se usa la librería ni se copia su código. |

## Notas

- **Licencia del producto**: si se porta código de Gadgetbridge, el paquete que lo contenga (previsiblemente `packages/protocols`) queda bajo AGPLv3 y conserva avisos y atribución. Pendiente de ADR junto con la decisión de protocolo; el maestro permite adoptar una licencia compatible porque el proyecto es personal.
- **Datos de terceros (change `band-weather`)**: el pronóstico viene de Open-Meteo (https://open-meteo.com), gratis para uso no comercial y con datos bajo CC BY 4.0. La app muestra el crédito "Datos del clima: Open-Meteo.com" en Ajustes. Recibe solo la ubicación redondeada a 2 decimales (unos 1 km): no recibe datos de salud ni la identidad.
- **Alertas oficiales (change `weather-alerts`)**: SMN de Argentina (`https://ssl.smn.gob.ar/CAP/AR.php`, CC BY 4.0) e INMET de Brasil (`https://apiprevmet3.inmet.gov.br/avisos/rss`, reutilizable citando la fuente). El teléfono baja los feeds públicos y cruza la ubicación localmente: los servicios no reciben la ubicación ni datos de salud. Ajustes muestra el crédito de cada servicio que cubre la ubicación. Los tests usan feeds reales del 21/12 en `packages/storage/src/fixtures` (el de INMET con la lista de municipios recortada).
- **Tipos de entrenamiento (change `workout-types`)**: de Gadgetbridge (`HuaweiWorkoutGbParser.HuaweiActivityType`, revisión fijada arriba) se toma solo la correspondencia código → deporte, un hecho del protocolo; no se copia código y los nombres en español son propios.
- **Material excluido**: el repo de Huawhoop incluye `Huawei-Health-Decompiled/` (APK decompilada de Huawei Health). No se lee, no se usa y no se distribuye (maestro §2.1).
- **Atribución**: todo archivo portado lleva en su encabezado el origen (proyecto, ruta, commit) y la licencia original.
