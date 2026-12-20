# ADR 0005 — Persistencia local: expo-sqlite con SQL propio y cifrado

- **Estado**: aceptado (2026-12-19, decisión de Santiago).
- **Contexto**: el maestro pide offline-first con SQLite (§1, §7.2): WAL, foreign keys, transacciones, migraciones, observación y cursor guardados de forma atómica, y un outbox de lotes inmutables (§8). Los datos de salud son sensibles (§12): minimizar, no exponer, nada a terceros. La app es Expo SDK 58 con development build (ADR 0004), Android primero con puertos para lo que varía por plataforma (ADR 0003). Ya leemos de la Band 10 pasos/FC por minuto y el resumen de sueño; falta dónde guardarlos.

## Opciones

Driver:

1. **`expo-sqlite` 58.0.19** (primera parte de Expo, candidato del maestro): trae su propio SQLite 3.53.3 (no depende del de cada Android), API async con transacciones exclusivas y SQLCipher opcional por config plugin (`useSQLCipher`).
2. `@op-engineering/op-sqlite`: más rápido (JSI), también con SQLCipher; tercero, más superficie.
3. WatermelonDB: trae su propio modelo de sync, que choca con el outbox idempotente del maestro (§8).

Acceso a datos:

- a. **SQL propio**: migraciones como archivos SQL versionados con `PRAGMA user_version`, repositorios chicos y tipados.
- b. ORM (Drizzle, TypeORM para RN): otra dependencia y otra capa para un esquema de una decena de tablas.

Cifrado en reposo:

- i. Solo el cifrado del sistema (FBE de Android) y el sandbox de la app.
- ii. **SQLCipher** con una clave aleatoria de 256 bits guardada con el almacenamiento seguro existente (`HuaweiCrypto.secureSet`, clave del Keystore).

## Decisión

**1 + a + ii**, con estas reglas:

- **Código compartido en `packages/storage`**: migraciones SQL y repositorios contra un puerto mínimo `SqlDatabase` (`exec`, `run`, `all`, `transaction`). Dos adaptadores: `expo-sqlite` en la app y `node:sqlite` de Node 24 en los tests (mismo SQL, sin dependencias). iOS usa el mismo adaptador de `expo-sqlite`.
- **Esquema**: tablas `STRICT`, `PRAGMA foreign_keys = ON`, `journal_mode = WAL`. Tiempos en epoch milisegundos UTC (`INTEGER`) más la zona IANA donde importa (sueño). Ausente es `NULL`, nunca 0 (§7.1).
- **Versión 1 del esquema** (lo que ya leemos, el resto entra con su feature): `local_devices`, `minute_metrics` (ancha, una fila por dispositivo + minuto + fuente, con `revision`), `sleep_sessions` + `sleep_segments`, `sync_cursors`, `outbox_batches`, `local_settings`. Diferidas: `raw_observations`, `workout_sessions`, `rr_windows`.
- **Atomicidad**: datos y avance del cursor en la misma transacción; si algo falla, el cursor no avanza (§7.2).
- **Sin backup en la nube**: `android.allowBackup = false` en `app.json`. El Auto Backup de Android sube los datos de la app a Google Drive. La exportación será explícita y la controla el dueño (§12).
- **SQLCipher desde el principio**: pasar de una base en claro a una cifrada después exige migrar el archivo; hacerlo ahora cuesta una línea de config y una clave en el Keystore. La clave nunca sale del almacenamiento seguro ni entra en logs.

## Consecuencias

- Dependencia nueva: `expo-sqlite` (y su config plugin con SQLCipher). Requiere rebuild nativo, no Expo Go (ya es así).
- Migraciones y consultas se prueban en Node con `node:sqlite` (3.50.4 contra 3.53.3 del teléfono: mismo dialecto; nada de funciones posteriores a 3.50 sin verificarlas en el teléfono).
- Perder la clave de SQLCipher (por ejemplo, al borrar los datos de la app) hace ilegible la base: es aceptable porque el destino de los datos es el backend; lo pendiente de sincronizar se perdería igual con la base.
- Sin ORM: cada consulta es SQL explícito; si el esquema crece mucho, se reabre la opción b.
- El protocolo del outbox (lotes, hash, ACK, estados) y el contrato con el backend van en su propio ADR/change junto a `packages/contracts`; este ADR solo fija dónde y cómo se guarda.
