# Constitución — fit-tracker

Principios innegociables. Toda spec, diseño y tarea debe cumplirlos. Derivan del maestro (`CLAUDE_CODE_HUAWEI_BAND_10_MASTER.md`); si este archivo y el maestro difieren, se corrige este archivo.

- **Evidencia física antes que suposición**: una capacidad de la Band 10 solo es `supported` con muestras propias verificables de nuestra unidad y firmware. Código comunitario, tests con datos simulados o la presencia de un sensor no alcanzan. Lo no probado queda `blocked/unverified`; nunca se simula un éxito.
- **Reutilizar antes de desarrollar**: para cada feature, usar un componente compatible tal cual → adaptar/portar una implementación probada → implementar solo el gap. Registrado en `docs/REUSE_MATRIX.md`, con procedencia y licencia en `docs/third-party.md`. Repos sin licencia: solo hallazgos y documentación, nunca copiar código. No reescribir crypto.
- **Ausente no es cero**: un dato faltante, no soportado o insuficiente se guarda y se muestra como ausente (`null`/`unavailable`/"calibrando"), nunca como 0 ni interpolado. Un dato derivado nunca se confunde con una medición; toda métrica lleva fuente, calidad y versión.
- **Ownership del lado del servidor**: el actor se deriva del token verificado, nunca de un `userId` del cliente. Cada acceso verifica dueño del recurso; toda feature con datos de usuario tiene tests de IDOR entre dos usuarios y dos dispositivos.
- **Idempotencia sin pérdida**: la sincronización tolera reintentos, respuestas perdidas y concurrencia sin duplicar ni perder datos. Nunca se borran datos pendientes de sincronizar sin decisión explícita del dueño.
- **Local primero**: todo se desarrolla y prueba en la Mac con Docker Compose, sin AWS ni credenciales reales. La nube es la Fase 5 y requiere autorización.
- **Datos de salud son sensibles**: sin secretos, PII, MACs, claves BLE ni datos reales en git, logs, fixtures o telemetría. Seeds y fixtures son sintéticos o sanitizados.
- **Autorización explícita del dueño** para: escribir/resetear/actualizar la pulsera, instalar en iPhone, usar credenciales, crear recursos AWS, desplegar, commitear o pushear.
- **La spec manda**: no se implementa nada que no esté en el maestro o en una spec OpenSpec activa (`openspec/changes/<NNN>/specs/`). Si falta una decisión mayor, se presentan evidencia, alternativas y propuesta (ADR) y se consulta; las menores y reversibles se resuelven con criterio técnico.
- **Tests como puerta, contra PostgreSQL real**: cambios de esquema o queries se validan contra el PostgreSQL de Docker Compose, no en memoria. Hardware se valida con hardware. Prohibido avanzar con tests en rojo o gates sin evidencia.
- **Simple y portable**: monolito modular, sin microservicios, colas, Redis ni Kubernetes salvo necesidad demostrada. Dominio puro sin dependencias de AWS, RN ni ORM, para poder mover API y base de proveedor sin tocarlo.
- **Idioma**: código e identificadores en inglés; documentación, ADRs y artefactos de OpenSpec en español.
