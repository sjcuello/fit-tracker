## Decisiones

- **SQL a mano detrás de un puerto**: el mismo SQL corre en `expo-sqlite` (app) y `node:sqlite` (tests, Node 24); sin ORM. Las migraciones son strings TS porque Metro no importa `.sql`.
- **STRICT + CHECK + FK**: el motor rechaza tipos y rangos inválidos (pasos negativos, FC fuera de 1–255, etapa desconocida). Los promedios del resumen de sueño son `REAL` porque la pulsera puede mandarlos como double.
- **NULL = no medido**: una muestra sin ningún valor o con error no se guarda; los campos ausentes quedan `NULL`, nunca `0`.
- **Revisión solo si cambió**: el upsert de un minuto o una noche incrementa `revision` únicamente cuando cambia un valor; `synced_revision` queda para el outbox.
- **Cursor en la misma transacción que los datos** y solo hacia adelante (`max`): un fallo a mitad de lote no deja el cursor adelantado.
- **Una sola conexión con clave**: `withExclusiveTransactionAsync` de expo abre una segunda conexión sin `PRAGMA key` (con SQLCipher fallaría), así que el adaptador hace `BEGIN IMMEDIATE` en la conexión con clave y serializa todas las llamadas con una cola JS.
- **Clave cruda** (`PRAGMA key = "x'…'"`): 32 bytes aleatorios del módulo nativo, guardados con el Keystore; sin KDF de passphrase.
- **Id local aleatorio por pulsera**: la dirección BLE queda en `local_devices.address` (base cifrada) y no se usa como identificador.
