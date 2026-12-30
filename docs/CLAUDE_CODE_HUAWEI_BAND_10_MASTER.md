# Prompt maestro y plan de implementación — Huawei Band 10

**Prompt autocontenido para Claude Code** · v2.0 · 19/12/2026 · Proyecto personal, no comercial

## 0. Prompt maestro — instrucciones de ejecución

Actuá como un arquitecto de software y desarrollador mobile/backend senior. Leé este documento completo antes de escribir código. El objetivo es construir una plataforma personal de salud y actividad, inspirada en el tipo de métricas que ofrecen los wearables modernos, pero con software, datos, fórmulas e interfaz propios. No copiar aplicaciones comerciales ni asumir que todas las métricas de sus productos son replicables.

El proyecto es exclusivamente personal, para Santiago y Meli, sin objetivo comercial ni requisito de mantener el código propietario. El producto empieza desde cero (si existe un repositorio, inspeccionarlo y preservar lo existente), pero el protocolo y las soluciones comunitarias NO se investigarán desde cero. El dueño del proyecto es Santiago, desarrollador TypeScript/React/NestJS, con una Mac para desarrollo local, teléfono Android y una pareja que utiliza iPhone. Ya compró una Huawei Band 10 por ARS 56.000. Se aspira a utilizar dos dispositivos y dos cuentas; no se presupone que la segunda pulsera ya esté comprada.

**Prioridad crítica:** resolver la comunicación real con la Band 10 y validar las capacidades particulares de su firmware. No confundir una función implementada en un repositorio comunitario, un test con datos simulados o la presencia física de un sensor con una capacidad disponible en nuestra unidad. No implementar todo el producto a ciegas antes de hacer las pruebas BLE.

**Criterio rector: reutilizar antes de desarrollar.** Investigar activamente Gadgetbridge, Huawhoop, Gadgetbridge Huawei SAA y Band Health Sync. Priorizar las soluciones ya probadas para autenticación, tramas BLE, reconexión, parsers, históricos, HRV/RRI, streaming y sincronización. Si hay una implementación compatible, adoptarla o portarla y testearla, conservando atribuciones y condiciones aplicables. Si una licencia copyleft requiere publicar/ofrecer código en un supuesto determinado, no descartar el proyecto por ese motivo: podemos elegir una licencia compatible porque esto es personal. No convertir la elección de una licencia propietaria en una restricción del diseño. Reservar ingeniería nueva para diferencias de plataforma, capacidades no resueltas y features propias.

Trabajar por etapas con resultados verificables. Ante cualquier decisión de arquitectura relevante, documentar un ADR corto (contexto, opciones, decisión, consecuencias). Si un paso necesita conectar el hardware, instalar en un iPhone, aceptar términos que requieran una decisión del titular, cambiar firmware, resetear la pulsera, utilizar credenciales o crear recursos de AWS, pedir intervención o autorización explícita al dueño. No inventar resultados de pruebas físicas, no publicar ni desplegar automáticamente, no enviar datos de salud o claves a terceros y no hacer commits/pushes sin indicación expresa. Mantener los tests y un registro de progreso actualizado.

**Primera instrucción operativa:** crear `docs/PROGRESS.md` con el estado de cada fase, `docs/DEVICE_CAPABILITIES.md` (matriz de hardware y pruebas), `docs/REUSE_MATRIX.md` (inventario de soluciones comunitarias) y `docs/adr/`. Revisar las fuentes de la sección 19, obtener copias de referencia locales cuando sea viable y fijar revisiones (commit/tag, fecha, URL, licencia, archivos relevantes). Proponer el plan de fase 0 antes de realizar cambios mayores. Comenzar en local. No habilitar operaciones de escritura riesgosas al dispositivo.

Este archivo es la única especificación inicial requerida: leer las secciones 1–19 como contexto, requisitos, decisiones y criterios de aceptación. No solicitar al usuario que reexplique lo documentado. Resolver decisiones menores reversibles con criterio técnico; para decisiones mayores, mostrar evidencia, alternativas y propuesta, y consultar cuando sea necesario. No crear otro plan prácticamente idéntico: convertirlo en trabajo verificable por fases.

---

## 1. Contexto, objetivo y alcance

### 1.1 Objetivo

Construir una app multiplataforma que obtenga datos directamente de una pulsera mediante Bluetooth Low Energy (BLE), sin requerir Huawei Health en el flujo normal cuando el protocolo lo permita; los conserve localmente y los sincronice de forma asíncrona a un backend propio. Proveer métricas y análisis longitudinales en mobile y web, incluyendo sueño, frecuencia cardíaca, actividad física, recuperación y tendencias. Permitir evolución hacia otros fabricantes sin reescribir el dominio.

### 1.2 Requisitos ya acordados

- Proyecto personal, no comercial; aprovechar al máximo el conocimiento y las implementaciones existentes, sin requisito de código cerrado.
- App para Android e iOS; ambos teléfonos podrán funcionar de manera independiente con su propia pulsera y cuenta.
- Backend propio NestJS, modular, REST; no acceder directamente desde mobile/web a PostgreSQL.
- PostgreSQL remoto. Decidido (ADR 0013, 2026-12-28): Railway Hobby para PostgreSQL, API y web; AWS Amplify Gen 3 + Lambda, el candidato inicial, quedó descartado. Mantener portabilidad.
- Desarrollo en Mac completamente local con Docker Compose, base persistente, migraciones, seeds, tests y dashboard. La nube no es requisito para desarrollar.
- Offline-first: capturar y persistir localmente con SQLite, agregar cuando corresponda y subir lotes aproximadamente cada dos horas (configurable a una hora u otras ventanas).
- Distinguir frecuencia de medición, lectura desde la banda, agregación y subida a la nube. Reducir peticiones/volumen de transmisión sin eliminar datos innecesariamente.
- Preferir software de bajo costo de operación; objetivo inicial cercano a USD 0/mes, no promesa. Presupuesto sujeto a límites de AWS y al uso medido.
- Desarrollo con datos sintéticos y reproducción de capturas anonimizadas, además de pruebas reales.
- La aplicación oficial Huawei Health existe para Android/iOS; se puede usar mientras construimos. La convivencia simultánea con nuestra app no está confirmada; si no es viable, nuestra app debe poder sustituirla para las funciones soportadas o tener un modo alternativo de importación.

### 1.3 MVP y después

| Prioridad | Incluye | Aceptación |
|---|---|---|
| P0 — laboratorio | Identificar modelo/firmware, scan BLE, handshake, lectura básica, historial, capacidades, capturas redacted | Evidencia reproducible con la Band 10 real |
| P0 — vertical slice | Android: band → app → SQLite → batch → NestJS → PostgreSQL → gráfico web | Funciona en LAN; reintento sin duplicación e historial persistente |
| P0 — multiplataforma | iOS: misma interfaz de dispositivo y pipeline; pruebas de segundo plano | Captura/recuperación de historial real en iPhone, limitaciones documentadas |
| P1 — experiencia cotidiana | Sueño, pasos, FC, SpO2 y HRV cuando esté disponible; métricas diarias; perfil y estado de sincronización | Datos contrastados con pulsera/app oficial; no mostrar ausentes como cero |
| P1 — despliegue | API, DB, Auth, web en nube, backups, monitoreo y observación de costo | Smoke test real y recuperación probada |
| P2 — experimentación | RR en vivo, acelerómetro/giroscopio, PPG si se demuestra, algoritmos personalizados, exportación y servicios adicionales | Feature flags, pruebas físicas, medición de batería y fiabilidad |

Fuera de MVP: custom firmware, flasheo, watchfaces/apps de terceros, ECG, diagnósticos médicos, IA/LLM, gamificación, notificaciones avanzadas, integración con Strava como destino (Health Connect y HealthKit como destino entran a alcance por `docs/adr/0015-health-connect.md`), microservicios, Kubernetes, Redis, Kafka, colas externas y pipelines de streaming masivo. Agregar solo si hay necesidad real.

---

## 2. Evidencias de la comunidad y matriz de capacidades

### 2.1 Repositorios a investigar primero

1. **Gadgetbridge, fuente upstream:** https://codeberg.org/Freeyourgadget/Gadgetbridge — documentación https://gadgetbridge.org/gadgets/wearables/huawei-honor/ ; soporte inicial de Band 10 indicado como PR #4670; upstream la clasifica como mayormente soportada y admite emparejamiento sin app oficial. Usar preferentemente Codeberg, no el espejo GitHub archivado.
2. **Huawhoop:** https://github.com/Kuberwastaken/Huawhoop — caso específico Band 10. Investigar `connect.py`, `band_daemon.py`, `analytics.py`, `FINDINGS.md`, `AUDIT.md`, `README.md`, `BRIDGE.md`, `CROSS_DEVICE.md`, referencias a cap bits y dumps. Su implementación documenta un proceso Python/PC con una sesión BLE autenticada, no una app nativa iOS. Hay evidencia de HRV nocturna y calibración RRI activa; no implica acceso continuo a toda señal cruda ni funcionamiento en todos los firmwares.
3. **Gadgetbridge Huawei SAA:** https://github.com/SyriusM/Gadgetbridge-huawei-saa ; https://github.com/SyriusM/Gadgetbridge-huawei-saa/releases — experimentos DvLite para Sleep as Android. Acelerómetro alrededor de 100 Hz y otros ensayos reportados principalmente en Band 9; Band 10 es hipótesis a ensayar, no confirmar por analogía.
4. **Band Health Sync:** https://github.com/xiaoyou5602/band-health-sync — fork con sincronización periódica de datos históricos a infraestructura propia; útil como referencia sobre cadencia, historiales y backend. No prueba acceso a señales crudas.

**Reutilización y licencias:** Gadgetbridge es AGPLv3, con excepciones específicas por archivo. Como el proyecto es personal y no comercial, no existe una restricción de mantener código propietario: adoptar una licencia compatible cuando sea necesario y respetar las obligaciones aplicables (incluidas las de acceso al código fuente si correspondiera). Conservar `LICENSE`, avisos y atribución; una revisión breve de compatibilidad por componente es suficiente para decidir la vía de uso habitual, sin bloquear innecesariamente la investigación. No tratar la publicación de un repositorio sin licencia como autorización para copiar su código: en ese caso usar hallazgos, documentación y pruebas observables para una implementación original o solicitar permiso. No distribuir APKs decompiladas ni material propietario de Huawei, ni extraer credenciales ajenas. Mantener `docs/third-party.md` con procedencia, licencia, decisión de uso y atribución.

**Método de trabajo community-first:**

1. Obtener y fijar una revisión de cada referencia relevante en una carpeta de investigación externa al producto (por ejemplo, `.research/` excluida de Git). No incorporar cuatro repositorios completos indiscriminadamente al monorepo.
2. Identificar por feature qué está realmente implementado y en qué dispositivo/firmware fue probado. Buscar tests, fixtures, reglas de pairing, vectores de bytes, catálogos de comandos, rutas de código, issues, PRs y releases. Un README no sustituye la lectura del código y la evidencia.
3. Mantener `docs/REUSE_MATRIX.md` con: feature, proyecto, revisión, archivo/clase, evidencia, plataforma/modelo, licencia, decisión (usar/adaptar/portar/reimplementar/investigar), dependencia y test de equivalencia. Registrar por qué se escribe código nuevo si ya existe una solución aplicable.
4. Para cada feature elegir, en orden: usar un componente compatible tal cual; adaptar/portar una implementación probada al stack compartido; implementar sólo el gap que quede. Comparar usar un bridge/fork Android como herramienta de referencia o pieza reusable frente a un módulo RN multiplataforma. Evitar que una dependencia de escritorio se convierta accidentalmente en requisito del producto móvil.
5. Reusar casos de prueba, estructuras de mensajes y comportamiento comprobado cuando esté permitido. Validar el port con fixtures sanitizados, tests diferenciales y resultados físicos. No reescribir crypto por comodidad ni copiar automáticamente código sin entender su state machine.
6. Realizar ingeniería inversa nueva únicamente donde la comunidad no haya resuelto el caso o donde nuestra versión de firmware muestre diferencias. El ahorro de tiempo y la fiabilidad importan más que desarrollar todo desde cero.

### 2.2 Estado de conocimiento (no pruebas propias)

| Métrica/función | Evidencia previa | Prioridad/consideración |
|---|---|---|
| Modelo, firmware, batería, emparejamiento | Gadgetbridge y Huawhoop | P0; primera lectura no destructiva |
| FC histórica y en vivo (BPM) | Comunidad Band 10 | P0/P1; verificar cadencia real y duración de stream |
| Pasos, actividad, calorías del dispositivo | Historial comunitario | P0/P1; calorías son estimaciones del dispositivo |
| Sueño, etapas y duración | TruSleep/diccionarios de Band 10 | P1; validar timestamps, etapas y si requiere activar TruSleep |
| HRV nocturna (avgHrv y baseline) | Huawhoop: `sequence_data/SLEEP_DETAILS` | P1; conservar método declarado por fabricante, no asumir que equivale a RMSSD |
| Respiración nocturna y SpO2 histórica | Huawhoop reporta resúmenes/historial | P1; conservar granularidad real, fuentes y unidades |
| Estrés del dispositivo | Huawhoop describe calibración y archivo histórico | P1/P2; primero lectura, activación solo consentida |
| RRI / intervalos ópticos entre latidos y SQI | Huawhoop documenta una ventana de ~1 min exitosa tras reset/reconexión; otros intentos sin muestras | P2; experimental, no equivalente a ECG ni garantizado 24/7 |
| Acelerómetro RAW ~100 Hz | Fork SAA reporta Band 9 | P2; probar específicamente Band 10, medir frecuencia real |
| Giroscopio / magnetómetro RAW | Sensores físicos declarados; streaming a terceros no validado | P2; capability discovery primero |
| PPG RAW (onda óptica) | Sin prueba fiable localizada para Band 10 | P2; no prometer ni inventar muestras |
| ECG | Huawhoop informa ausencia de ruta/capacidad en firmware analizado | Excluido; no inferir ECG a partir de PPG |

Fuente oficial de hardware: https://consumer.huawei.com/ar/wearables/band10/specs/ . La presencia de IMU de 9 ejes no garantiza que las muestras crudas sean accesibles por BLE.

### 2.3 Pistas de protocolo (no contratos universales)

Extraídas de la documentación pública de la comunidad para orientar investigación; **confirmar con el código upstream fijado y la unidad propia antes de enviar comandos**.

- Transporte observado en Band 10: Huawei LPv2; GATT write `0000fe01-0000-1000-8000-00805f9b34fb`, notify/read `0000fe02-0000-1000-8000-00805f9b34fb`. Descubrir servicios reales y propiedades, no hardcodear sin verificación.
- Tramas con cabecera, longitud, segmentación, servicio/comando, campos TLV y CRC; autenticación HiChain en variantes de Huawei. Revisar modos de encriptación, handshake, secuencias, fragmentación/MTU y pérdida de paquetes. No sustituir crypto con implementaciones inventadas; utilizar primitivas auditadas y vectores de prueba.
- Huawhoop distingue tres vías de HRV: resúmenes de sueño por diccionario (`sequence_data/SLEEP_DETAILS`, servicio `0x2C` en el reporte); prueba activa RR (`0x19`, con notificaciones de intervalos `0x05`); diccionario independiente HRV `500044`, reportado no disponible en su firmware. No tratar las tres fuentes como idénticas.
- Para FC en vivo, revisar ruta `0x19/0x03`; para RRI, estudiar `HrRriTest`, `HuaweiStressCalibration`, inicio/cierre y SQI; solo pruebas acotadas con autorización. DvLite (`0x30` en investigaciones de otra banda) es línea experimental, no habilitar por defecto.
- Identificar archivos de catálogo de servicios, paquetes, `HuaweiLECoordinator`/coordinator de Band 10, `HuaweiState`, clases de autenticación, manager de sincronización y parsers de fitness, workouts, sueño, HR/SpO2 y stress en upstream. Registrar las rutas exactas descubiertas, no asumir los nombres de clases actuales.

### 2.4 Registro de capacidades obligatorio

Por cada prueba registrar modelo comercial y nombre BLE, versión de firmware, OS/teléfono, versión de app, commit de referencia, sesión/estado de pairing, modo (foreground/background), servicio/comando, respuesta, unidad, frecuencia observada, N de muestras, cobertura, timestamps y limitaciones. Usar IDs pseudonimizados y trazas sin PII ni claves. Estados: `unknown`, `supported`, `unsupported`, `experimental`, `failed_on_current_firmware`, `not_tested_on_platform`. No promover a soportado hasta tener muestras propias verificables. Los resultados simulados deben quedar separados.

---

## 3. Arquitectura objetivo

```mermaid
flowchart TB
  A[Huawei Band 10 Android] -->|BLE| M[Android React Native]
  B[Huawei Band 10 iOS] -->|BLE| I[iOS React Native]
  M --> S1[(SQLite local + outbox)]
  I --> S2[(SQLite local + outbox)]
  S1 -->|HTTPS batch oportunista| API[NestJS REST API]
  S2 -->|HTTPS batch oportunista| API
  API --> DB[(PostgreSQL 17)]
  API --> AL[Algoritmos / read models]
  AL --> DB
  W[React + Vite Dashboard] -->|HTTPS| API
  AUTH[Proveedor Auth] -->|identidad verificada| API
```

### 3.1 Principios

- Monolito modular. Funciones puras de dominio no importan AWS, React Native o TypeORM.
- Capas: dominio y contratos → casos de uso → puertos/adaptadores → infraestructura. No inventar un framework de abstracciones genéricas; aislar puntos reales de variación: dispositivo, repositorio, auth, clock y transporte.
- Interfaz BLE nativa desacoplada de codecs Huawei. Un solo propietario/controlador de conexión por pulsera en la app. Serializar operaciones GATT y evitar listeners duplicados.
- Backend stateless; el estado durable vive en PostgreSQL. Nada de datos esenciales en memoria de Lambda o en archivos temporales del contenedor.
- API única para web/mobile. Validación server-side y autorización por propietario de cada registro. Auth separada de credencial BLE.
- Datos procesados por dispositivo vs estimados por nuestra app, y observaciones locales vs sincronizadas claramente identificados. No prometer datos médicos/precisión clínica. No mostrar resultados de inferencia sin fuente.

### 3.2 Stack acordado/propuesto

| Capa | Herramienta inicial |
|---|---|
| Workspace | pnpm + Turborepo (o pnpm scripts si Turbo no agrega valor; documentar) |
| Mobile | React Native/TypeScript, build nativa o Expo prebuild + development build; NO Expo Go para módulos BLE nativos |
| BLE | `react-native-ble-plx` como candidato; validar compatibilidad, restauración y permisos. Usar módulo Swift/Kotlin nativo si la captura en JS no es confiable |
| Local DB | SQLite con driver mantenido compatible con RN (candidato `expo-sqlite` si se usa Expo/Dev Client), migraciones y transacciones |
| API | NestJS + TypeScript, REST versionada `/v1`, OpenAPI/Swagger, DTO validation |
| ORM | TypeORM, PostgreSQL 17; `synchronize=false`, migraciones reproducibles |
| Web | React + Vite, UI responsive; elegir librería de gráficos y UI después de evaluar compatibilidad/accesibilidad |
| Auth | Login propio con contraseña (ADR 0009, `AUTH_MODE=password` en la nube). Entorno dev local, sin bypass en prod |
| Infra local | Docker Compose; Postgres, NestJS, Vite; dev native fuera de Docker |
| Infra nube | **Decidido (2026-12-28, ADR 0013): Railway Hobby**, un servicio con la imagen Docker del repo (API + web estática) y su Postgres. Lo de AWS Amplify Gen 3 + Lambda que sigue en este documento quedó como antecedente descartado |
| Calidad | TypeScript strict, ESLint, formatter, unit/integration/e2e; versiones fijadas en lockfile |

Elegir versiones estables compatibles con Xcode, Android SDK y arquitectura Apple Silicon presentes en la Mac. No asumir versiones de paquetes, flags de SDK o disponibilidad regional sin comprobar documentación vigente. No requerir Next.js.

### 3.3 Monorepo

```text
wearable/
├── apps/
│   ├── mobile/                # navegación, UI, BLE, almacenamiento, outbox
│   ├── api/                   # NestJS: HTTP, auth, use cases, repositorios
│   └── web/                   # React + Vite
├── packages/
│   ├── contracts/             # schemas, DTO wire/types, units, API contracts
│   ├── protocols/             # codecs y state machine puros + adapter Huawei
│   ├── algorithms/            # cálculos deterministas y versionados
│   └── simulator/             # generador determinista + replay de fixtures
├── infra/
│   ├── db/migrations/         # SQL canónico versionado; una sola fuente
│   ├── db/seeds/              # SINTÉTICOS, no salud de personas reales
│   └── aws/                   # IaC, config Amplify, Lambda, API Gateway
├── docs/
│   ├── adr/
│   ├── DEVICE_CAPABILITIES.md
│   ├── REUSE_MATRIX.md
│   ├── PROGRESS.md
│   ├── BLE_PROTOCOL.md
│   ├── third-party.md
│   ├── TEST_MATRIX.md
│   └── RUNBOOK.md
├── docker-compose.yml
├── .env.example
├── .gitignore
├── pnpm-workspace.yaml
├── turbo.json
├── README.md
└── CLAUDE.md                  # reglas breves; remitir al plan y ADRs
```

No duplicar modelos de negocio en frontend y backend. `contracts` no depende de Node; DTO Nest puede adaptar el schema compartido. Mantener los codecs puros y testeables fuera de RN. El simulador jamás escribirá datos en producción salvo entorno de pruebas explícito y aislado. No incluir fixtures reales identificables en el repositorio.

---

## 4. Desarrollo local en Mac

### 4.1 Docker Compose

- `postgres`: imagen oficial `postgres:17` fijada a tag/digest revisado; volumen persistente, `healthcheck` con `pg_isready`, credenciales sólo de desarrollo; no exponer DB a LAN (bind `127.0.0.1` si se necesita psql desde la Mac).
- `api`: Dockerfile multi-stage (target dev y build reproducible), `pnpm`, bind mount controlado, hot reload, escucha `0.0.0.0:3000`, conexión `postgres:5432`, espera de DB sana, migraciones por comando explícito, no auto seed destructivo. Proteger acceso LAN con auth dev de usuarios sintéticos y firewall local; no abrir puertos al Internet.
- `web`: Vite dev server `0.0.0.0:5173`; API base desde configuración (proxy dev si corresponde), restringir orígenes CORS.
- Herramienta DB opcional como perfil de Compose, no obligatoria. No crear servicios auxiliares por anticipado.
- `docker compose up -d --build`, `docker compose ps`, `docker compose logs -f api`, `docker compose down`. Nunca `down -v` sin confirmar que se pueden perder datos. Documentar backup local.
- Dockerfile debe funcionar en arquitectura Apple Silicon; probar compilación target de Lambda que se elija (arm64/x86_64 según soporte). No montar `node_modules` de arquitecturas diferentes.

### 4.2 Comandos deseados (scripts a implementar, no afirmar que ya existen)

```bash
pnpm install --frozen-lockfile
# copiar .env.example -> .env.local como indique README, sin secretos reales
docker compose up -d --build
pnpm db:migrate:local
pnpm db:seed:local
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration
pnpm test:e2e
pnpm mobile:android
pnpm mobile:ios
```

- Inicialización idempotente después del primer install. El README incluye comandos exactos reales, prerequisitos, URL Swagger, ejemplo de request, limpieza no destructiva y diagnóstico.
- App mobile y Metro se ejecutan en macOS, **no dentro de Docker**. Android SDK/adb, Xcode/CocoaPods o herramientas nativas según RN elegido. Compilación native/dev client desde la Mac. iOS físico necesita signing/provisioning; comprobar límites de la cuenta Apple y método de distribución personal (Xcode o TestFlight/Developer Program si corresponde), no asumir instalación permanente gratuita.
- Teléfonos en mismo Wi-Fi que la Mac; API de desarrollo en `http(s)://<IP-LAN-MAC>:3000`. `localhost` del teléfono es el teléfono, no la Mac. Android `adb reverse tcp:3000 tcp:3000` como alternativa con USB. Android emulator usualmente `10.0.2.2`; iOS simulator puede usar host local según configuración. Preferir IP configurable sin recompilar. Validar permisos Local Network de iOS, ATS y Android network security config; excepciones HTTP sólo en debug o TLS local de confianza, nunca en release.
- No confiar en simuladores de teléfono para afirmar BLE real. Los emuladores permiten validar UI/contratos y fixture replay; hardware físico para Bluetooth y background.

### 4.3 Paridad de entornos y estrategia de migraciones

| Elemento | Local | Nube |
|---|---|---|
| DB | Postgres 17 Compose | Postgres de Railway (ADR 0013) |
| API | Nest HTTP | mismo Nest HTTP en la imagen `production` |
| Auth | proveedor de desarrollo aislado | login propio, `AUTH_MODE=password` (ADR 0009) |
| Web | Vite dev server | estático servido por la API, mismo origen |
| BLE | mock/replay/real | real |

Amplify ofrece además `aws amplifygen3 local run` con Postgres/Auth/API en Docker o Finch. Usarlo como **perfil de integración opcional** para validar interoperabilidad de Auth y conector DB, no levantar dos DBs como fuentes de verdad simultáneamente. Mantener su puerto administrativo en loopback: el entorno local no es un servicio seguro para exponer a la red. Solo la API Nest se ofrece a los teléfonos. Si Nest corre en contenedor, resolver conectividad host de forma segura sin exponer el stack admin; para ese perfil se puede correr Nest en host.

**Migraciones:** SQL canónico bajo `infra/db/migrations`, versionado y probado tanto en local como cloud. TypeORM mapeará entidades, sin autogeneración/aplicación paralela de esquema. Elegir en ADR un mecanismo para ejecutar exactamente esas migraciones una vez por entorno (por ejemplo runner SQL local y staging/producción mediante mecanismo Amplify, si cumple compatibilidad; no ejecutar el mismo cambio con dos runners). Migraciones transaccionales donde proceda, ledger/versionado y lock, `synchronize=false`. No aplicar migraciones al iniciar cada Lambda. Probar forward y recuperación ante error y exportar DB antes de cambios destructivos. Usar seeds únicamente para local/test.

---

## 5. Laboratorio BLE: protocolo y descubrimiento

### 5.1 Prueba inicial segura (antes de construir UI completa)

1. Conectar/cargar Band 10, registrar modelo exacto, OS Android/iOS, firmware, versión de Huawei Health si existe y estado de vinculación. No actualizar firmware ni resetear por defecto: puede cambiar los resultados o borrar datos. Exportar cualquier historial relevante antes de intervenciones que afecten pairing.
2. Usar primero scan BLE y descubrimiento GATT en teléfono físico o script de diagnóstico desde Mac con Bleak/CoreBluetooth. Identificar publicidad/servicios/características, sin volcar MAC/identificadores al repositorio. El identificador de iOS puede no ser MAC; usar ID local opaco junto a registro de dispositivo, no derivarlo de MAC.
3. Instalar Gadgetbridge en Android si el dueño acepta. Verificar soporte exacto de Band 10 y documentar pares/versiones. Probar lectura de batería e historial. Una vez comprobado, revisar logs locales y formatos de muestra sin enviar datos reales fuera del equipo.
4. Explorar emparejamiento según https://gadgetbridge.org/basics/pairing/huawei-honor-pairing/ . Existe pairing sin app oficial y un procedimiento comunitario para reconectar después de usar la app oficial sin reset en ciertos casos (Huawei account ID de 17 dígitos según docs). Eso **no equivale** a una clave reutilizable universal ni prueba conexión simultánea. Verificar procedimiento específico de unidad/firmware; no inventar secretos, no intentar autenticarse en dispositivos ajenos.
5. Usar Huawhoop como referencia para protocolo y, si se dispone de entorno compatible y licencia, diagnóstico local acotado; está orientado a PC y no garantiza funcionamiento en macOS. Si se usa sólo para referencia, leer hallazgos y reconstruir vectores sanitizados. No usar como backend de producción ni depender de una PC encendida.
6. Implementar prototipo de conexión/auth/reconexión, confirmar lectura no destructiva (batería/metadata) y guardar evidencia. Crear página `DEVICE_CAPABILITIES.md` con resultados propios.
7. Leer histórico de 1–2 métricas, comparar durante una ventana con pantalla/app oficial sin forzar simultaneidad. Verificar unidades y timestamps. Luego priorizar histórico de sueño e HRV.

### 5.2 Convivencia con Huawei Health (ensayo explícito)

Realizar de forma separada y con consentimiento: (A) Huawei Health sola, (B) nuestra app sola, (C) ambos procesos instalados y app oficial desconectada, (D) ambas intentando conexión, sólo si se puede ensayar sin perder pairing o historial. Registrar si el firmware permite una o varias sesiones y qué sucede con reconexión, notificaciones y registros. No intentar mantener dos sesiones autenticadas simultáneas por defecto. Si hay conflicto, modo exclusivo con onboarding guiado, instrucciones de retorno y exportación previa. No eliminar perfiles o resetear automáticamente.

Ruta alternativa por sistema operativo: evaluar HealthKit en iOS / Health Connect en Android únicamente para métricas que Huawei Health realmente publique y que el usuario autorice. Verificar catálogo en la práctica; puede faltar HRV, etapas, datos crudos o detalle. Es una fuente de datos procesados, no reemplaza al protocolo propio. No exigirla si la app BLE funciona independientemente. Como destino, Health Connect (y después HealthKit) recibe lo que lee la app propia, con opt-in por teléfono (ADR 0015, change `health-connect-workouts`).

### 5.3 Interfaces de software

```ts
// Ejemplos conceptuales, no implementación definitiva.
interface BleTransport {
  scan(options: ScanOptions): AsyncIterable<DiscoveredDevice>;
  connect(id: string): Promise<void>;
  discover(): Promise<GattCatalog>;
  write(characteristic: string, payload: Uint8Array): Promise<void>;
  subscribe(characteristic: string, handler: (bytes: Uint8Array) => void): Unsubscribe;
  disconnect(): Promise<void>;
}

interface WearableAdapter {
  identify(): Promise<DeviceDescriptor>;
  pair(input: PairingInput): Promise<PairingResult>;
  capabilities(): Promise<DeviceCapabilities>;
  syncHistory(cursor: HistoryCursor): AsyncIterable<CanonicalObservation>;
  startLiveStream(opts: StreamOptions): AsyncIterable<CanonicalObservation>;
  stopLiveStream(): Promise<void>;
  disconnect(): Promise<void>;
}
```

- `protocols/huawei`: frame codec, fragment reassembler, checksums, TLV codec, crypto wrapper, auth state machine, command router, capability map, parsers. Bytes puros; no imports RN/DB; límites de longitud y validación estricta. Test de malformed/truncated, CRC inválido, segmentación, duplicate/unknown tags, error, timeout y reconnect.
- `mobile/ble`: implementación Android/iOS; estados `idle → scanning → connecting → discovering → authenticating → ready → syncing/streaming → disconnected/error`, con cancelación, retry exponencial+jitter (máximo acotado), guardar cursor, y distinguir errores transitorios de pairing requerido. Restaurar suscripciones tras cambio de estado.
- Requests/response correlacionados por servicio/comando/secuencia cuando exista; comandos secuenciales salvo evidencia contraria. Manejar notificaciones no solicitadas, ACK y timeouts. No volver a enviar writes irreversibles automáticamente.
- Credencial de sesión Bluetooth persistente en iOS Keychain / Android Keystore vía mecanismo seguro; no en SQLite plano, backend, `.env`, logs o fixtures. Re-pair explícito cuando expire/cambie. Nunca subir a AWS.
- Para RRI/RAW, feature flags por modelo + firmware, opt-in diagnóstico, ventanas cortas, stop en finally, límites de frecuencia y batería. No activar streams experimentales durante sueño/uso cotidiano hasta medir estabilidad. Si no hay muestras, mostrar no disponible.

---

## 6. Background y experiencia iOS/Android

Es un riesgo principal. BLE background no es lo mismo que sincronización HTTP en background. No garantizar recolectar cada segundo sin importar estado del sistema. El reloj puede registrar histórico de ciertas métricas aun sin conexión; usarlo para catch-up cuando sea posible. Los sensores live no se deben rellenar artificialmente al recuperar.

### Android

- Solicitar `BLUETOOTH_SCAN` y `BLUETOOTH_CONNECT` en versiones correspondientes, permisos de ubicación solo cuando necesarios según versión/uso, notificaciones y tipos/permisos de foreground service aplicables al SDK elegido. Explicar al usuario por qué, manejar denegación.
- Si se necesita una conexión de larga duración, evaluar foreground service `connectedDevice` con notificación persistente o CompanionDeviceManager/CompanionDeviceService. No iniciar servicio desde background fuera de excepciones del OS. WorkManager para trabajo diferible de sincronización; no depender de timer JS preciso.
- Validar killed process, Doze, restricciones de fabricante, reinicio, BT apagado, app force-stop, revocación de permisos, pérdida de señal; no prometer captura tras force-stop. Recuperar al reabrir/reconectar.

### iOS

- CoreBluetooth central, Info.plist con propósito Bluetooth apropiado, background mode `bluetooth-central` y state preservation/restoration si librería lo soporta. Identificador de restauración estable; persistir muestras/cursor con rapidez en callbacks; no hacer cálculos largos en despertar BLE.
- BackgroundTasks / `BGAppRefreshTask` / `BGProcessingTask` según caso; el sistema decide cuándo ejecutarlas, incluso si se solicita earliestBeginDate. Para transferencias diferidas más robustas evaluar background URLSession con lotes persistidos. No abusar de mapas, audio, ubicación ni otros modos para mantener el proceso vivo.
- No confiar en timers JS ni asumir que el runtime RN vive 24 h. Si la librería no persiste confiablemente callbacks durante suspensión/restauración, desarrollar módulo Swift nativo mínimo que capture/persista antes de entregar al bridge JS; misma API de dominio.
- Cerrar app por gesto/force quit, proceso terminado por OS y bloqueo de pantalla son casos distintos. No garantizar relanzamiento tras force quit. Retomar al abrir y recuperar historial disponible.
- Prueba práctica con iPhone físico, sin debugger conectado para validar background real, pantalla apagada, Low Power Mode, varias horas y sueño; medición de batería y gaps. Usar build de prueba; no depender de ejecución permanente de Xcode.

### Métrica de fiabilidad

Distinguir `last_ble_event_at`, `last_band_history_sync_at`, `last_backend_ack_at`, cola pendiente, ventana temporal de cobertura y gaps conocidos, y motivo de desconexión. Objetivos iniciales de ingeniería (no afirmaciones): 24 h de uso real en cada plataforma sin pérdidas de históricos recuperables y sin duplicados; medir porcentaje de cobertura para live y duración de batería. Establecer umbrales después del baseline, no fabricar un SLA. La UI avisa al usuario si requiere abrir la app.

---
## 7. Modelo de datos canónico y SQLite

### 7.1 Principios de normalización

- UTC en persistencia (ISO 8601 con offset explícito en API; `timestamptz` en PostgreSQL; epoch ms o ISO UTC coherente en SQLite). Conservar `source_time`, offset de origen si existe, zona IANA (`America/Argentina/Cordoba` inicial) y precisión/reloj del dispositivo; no convertir dos veces. Para sueño que cruza medianoche, asociar noche a fecha de despertar en zona elegida, conservar inicio/fin.
- Guardar `recordedAt` (dispositivo), `receivedAt` (teléfono), `ingestedAt` (servidor) por separado; diferenciar tiempo de medición, intervalo representado y tiempo de recepción. Revisar clock drift y desfase por viajes, DST o cambio manual; no reescribir originales sin evidencia.
- IDs independientes por usuario/dispositivo, versionado del schema (`schemaVersion`), protocolo/firmware y fuente (`huawei_history`, `huawei_live`, `healthkit`, `health_connect`, `simulator`, `derived`). Diferenciar `measured`, `device_estimate`, `computed`, `missing` y calidad.
- Unidades explícitas: BPM, ms, %, sec, pasos, kcal (estimación), m/s² o unidad original con escala validada, deg/s. No normalizar acelerómetro con factor inventado.
- `null`/ausente ≠ cero. Un dato no soportado no se guarda como 0, no extrapolar un hueco en serie como medición. Una observación derivada no puede confundirse con una medición.
- Preferir ID estable del dispositivo; si no existe, clave natural/hash determinista por dispositivo+tipo+fuente+ventana/slot lógico+identificador de segmento (si necesario). No usar valor mutable en identidad; nuevas revisiones de histórico conservan identidad. Para live de alta frecuencia sin ID estable, session ID + índice persistido, y evitar mezclar con histórico. Verificar colisiones antes de elegir clave definitiva.

### 7.2 SQL local (entidades mínimas)

| Tabla | Responsabilidad |
|---|---|
| `local_devices` | UUID interno, fabricante/modelo, firmware, metadatos y capabilities, usuario local, pairing state sin secreto |
| `raw_observations` | Observaciones normalizadas previas a agregación y metadatos de origen; no guardar todas las tramas BLE sin límite |
| `minute_aggregates` | Registros compactos por dispositivo/ventana (o esquema métrico si existe justificación) |
| `sleep_sessions`, `sleep_segments` | Sesión original y tramos con intervalos, tipo raw/normalizado, confianza si existe |
| `workout_sessions` | Sesiones de actividad, metadata, duración y fuente |
| `sync_cursors` | Último marcador histórico confirmado por tipo y dispositivo |
| `outbox_batches` | `batch_id`, `payload_hash`, lista/relación de registros, status, retries, fecha creó/intento/ACK, tipo de error |
| `sync_watermarks` | Último ACK local por entidad/tipo, estado y conteos |
| `local_settings` | intervalo de sync, preferencias, policy de retención, zona, sin secretos |

SQLite con WAL si driver lo permite, foreign keys, índices selectivos, transacciones y migraciones. Insertar observación+marca/cursor local de manera atómica; no avanzar cursor si el registro no quedó durablemente persistido. Para HFR (alta frecuencia) agrupar bloques binarios comprimidos en archivos privados o blobs controlados si el volumen lo exige; SQLite por muestra a 100 Hz puede ser ineficiente. Medir antes de decidir. Los datos de salud locales estarán protegidos por almacenamiento privado del OS y se evaluará cifrado a nivel DB/archivos con claves en Keychain/Keystore; no afirmar que SQLite estándar cifra por sí mismo.

### 7.3 Esquema remoto (MVP)

Elegir modelo ancho para métricas por minuto habituales, por su espacio/consulta para dos usuarios, y tablas especializadas para sueño/workouts. No usar un EAV gigantesco ni guardar cada payload BLE en PostgreSQL. Campos sugeridos:

| Tabla | Campos esenciales / constraints |
|---|---|
| `users` | id UUID, `auth_subject` unique (con issuer si aplica), display name, zona IANA, timestamps, estado |
| `devices` | id UUID, `user_id` FK, fabricante, modelo, firmware, nickname, capacidades JSONB acotadas, estado, last_seen; propiedad inmutable salvo flujo explícito autorizado |
| `minute_metrics` | `device_id`, `user_id` o FK ownership coherente, `bucket_start timestamptz`, `source`, `revision`, `schema_version`; `hr_avg/min/max/count`, `steps_delta`, `spo2_avg/min/count`, `stress_avg/count`, `active_seconds`, `kcal_estimate`, `coverage_seconds`, `quality_flags`, source metadata mínima; unique (device_id, bucket_start, source), o equivalente validado |
| `sleep_sessions` | `id`, `device_id`, `source_record_id`, `start_at`, `end_at`, `source`, `revision`, métricas proveedor (HRV avg, baseline, HR, respiración, SpO2, sleep score) nullable, timezone, flags; identity estable incluso si corrige fin |
| `sleep_segments` | session FK, source segment ID o sequence, `start_at`, `end_at`, etapa enumerada/unknown, original code, calidad; unique dentro de sesión |
| `workout_sessions` | `id`, device FK, identidad fuente estable, tipo original/normalizado, `start_at`, `end_at`, distancia/FC/kcal nullable, revisión |
| `rr_windows` | id, device, `start_at/end_at`, muestras válidas/total, método, SQI, `rmssd_ms`, sample coverage, versión; inicialmente sólo sesiones explícitas, no stream crudo permanente |
| `daily_metrics` | user/device o política consolidada explícita, `local_date`, `timezone`, métricas procesadas, versión/revision, procedencia, cobertura |
| `algorithm_results` | user id, fecha/ventana, `metric_type`, `algorithm_version`, resultado nullable, confidence, `input_digest`, `computed_at`, unique por versión e input |
| `sync_batches` | user/device, batch id UUID, hash, schema version, `status`, counts, `created_at/committed_at`, resultado de ACK; unique(user/device, batch_id) |
| `device_sync_state` | device, último ACK, última revisión/ventana recibida, estado agregado |

Índices mínimos: `(device_id, bucket_start)` si no cubierto por unique, `(user_id, bucket_start)` si se usa user en tabla, sueño/workout por ownership y start_at, `algorithm_results` por usuario/fecha/tipo/versión. Uso de FKs y constraints: fin > inicio, timestamps válidos, counts no negativos, rangos de unidades físicos razonables sin rechazar automáticamente outliers útiles; invalidar con códigos. Si se denormaliza `user_id`, FK compuesta o constraint de ownership para impedir dispositivos de otro usuario. El API verifica owner en cada acceso. No usar particionamiento antes de justificarlo; observar `pg_total_relation_size` con índices, latencia y VACUUM.

### 7.4 Agregación y retención

- Una ventana UTC [t, t+60s) puede contener N observaciones; conservar `count`, suma (o avg ponderable por N), min/max, cobertura, calidad, datos ausentes. Media de medias sin ponderación es incorrecta. SpO2/FC/estrés se resumen respetando cadencia original, no interpolarlos.
- Pasos: determinar si el dispositivo emite contador acumulado, delta por período o ambas cosas; no sumar acumulados. Manejar rollover/reset medianoche, cambios de zona y correcciones de historial. No combinar live e histórico sin regla de reconciliación. Calorías idem.
- Sueño y workouts se conservan como sesiones/tramos, no convertirlos exclusivamente a minutos. RRI experimental conserva ventanas a nivel local y estadísticas válidas con método/calidad; no derive HRV de un promedio BPM.
- Una hora o dos horas de lote no significa un único promedio horario. Conservar resolución útil de un minuto y compactar payload. Opcional roll-up diario/semanal de datos antiguos sólo si el dueño autoriza pérdida de detalle; exportar primero.
- Retención: propuesta 7–30 días de crudos locales, configurable según tamaño y finalidad. Nunca purgar el único ejemplar de un dato pendiente de sincronizar sin advertir y obtener decisión; los datos que no se suben por diseño tendrán política visible. Usar presupuesto de disco y advertencia. Restringir RAW HFR a sesiones acotadas; si interesa archivo histórico, definir exportación cifrada o almacenamiento de objetos aparte, no resuelto en Basic gratuito.
- Datos locales de diagnóstico con TTL corto, consentimiento y selector de exportación redacted. Separar los datos reales de fixtures y de seeds.

---

## 8. Protocolo de sincronización offline-first

### 8.1 Tres relojes independientes

1. **Adquisición band → teléfono:** histórico de corta/mediana cadencia + live cuando solicitado, soporte y recursos lo permiten. Recuperación incremental al volver a conectar. El dispositivo tiene capacidad de historial finita: medir duración y priorizar backfill antes de que sobreescriba.
2. **Persistencia/agregación teléfono:** inmediata o en transacciones pequeñas y durables. Reconciliar datos tardíos y cerrar/actualizar ventanas. Revisión aumenta con cambio real de una observación lógica, no por enviar otra vez.
3. **Subida teléfono → servidor:** objetivo cada 2 h, configurable. Puede ocurrir antes (manual/foreground) o mucho después según el OS, red, batería y estado de app. No sincronizar con backend por cada callback BLE. Reintentos conservan batch ID y hash. Dashboard puede funcionar con cache y última actualización.

### 8.2 Flujo de estados

```mermaid
sequenceDiagram
  participant B as Band
  participant L as SQLite móvil
  participant O as Outbox
  participant A as NestJS
  participant P as PostgreSQL
  B->>L: histórico / muestras disponibles
  L->>L: persistencia + cursor atómicos
  L->>L: agregación y revisión
  L->>O: crear lote inmutable
  O->>A: POST /v1/sync/batches + bearer
  A->>A: auth + ownership + contract
  A->>P: transacción: idempotencia + upserts + ACK
  P-->>A: commit
  A-->>O: ACK durable
  O->>L: marcar revisiones confirmadas
  Note over O,L: fallo/red perdida: reintentar mismo lote y hash
```

Estados: `pending`, `in_flight` (lease/fecha; recuperar stale al reiniciar), `acked`, `retryable_error`, `blocked` (auth/schema/ownership), `dead_letter` local con explicación y opción de corregir/exportar, nunca borrar automáticamente. Al crear un lote fijar exactamente qué revisiones contiene; si se actualiza un dato durante el envío queda una revisión pendiente posterior. No marcar toda la ventana como enviada si contiene nuevos registros después del snapshot.

### 8.3 Contrato REST conceptual (ajustar en Phase 1)

`POST /v1/sync/batches` — autenticado. Payload ejemplo sintético:

```json
{
  "schemaVersion": 1,
  "batchId": "4b6abf75-84be-46d3-ac33-62be0f44d99a",
  "deviceId": "3ad7f2c1-19ab-4f10-813f-2e5fcff65b2a",
  "generatedAt": "2026-12-19T20:00:00Z",
  "records": [
    {
      "type": "minute_metrics",
      "recordId": "generated-stable-id",
      "revision": 1,
      "source": "huawei_history",
      "startAt": "2026-12-19T18:05:00Z",
      "endAt": "2026-12-19T18:06:00Z",
      "heartRate": {"avgBpm": 72, "minBpm": 70, "maxBpm": 75, "count": 3},
      "stepsDelta": 15,
      "coverageSeconds": 30,
      "qualityFlags": []
    }
  ]
}
```

Los valores sólo ilustran la forma, no corresponden a una medición. Payload tipado por unión discriminada; validar estructura, unidades, UUID, revisión, origen, longitud, formato temporal, tamaño máximo y cantidad de elementos. El actor se deriva de token verificado, **no se acepta `userId` del cliente como identidad/ownership**. `deviceId` pertenece a actor. `payload_hash` calculado en servidor mediante canonicalización determinista documentada; el mismo batch ID + payload semántico devuelve resultado original; mismo ID con payload diferente: 409, no overwrite. Unique key y transacción deben resistir requests concurrentes.

Respuesta ejemplo (commit completo):

```json
{
  "batchId": "4b6abf75-84be-46d3-ac33-62be0f44d99a",
  "status": "committed",
  "inserted": 1,
  "updated": 0,
  "duplicateOrOlder": 0,
  "committedAt": "2026-12-19T20:00:01Z"
}
```

- MVP: lote atómico, all-or-nothing; no ACK parcial ambiguo. Registros repetidos de igual revisión/contenido son noop; revisión anterior no sobrescribe nueva; igual revisión con contenido incompatible genera conflicto explícito y se investiga; nueva revisión válida actualiza. Comparar fuentes, no sobrescribir históricos con estimaciones live accidentalmente. La FK y unique de cada entidad cubren replay entre lotes distintos.
- Si el servidor confirma el commit pero la respuesta no llega, cliente reenvía idéntico lote; la DB devuelve mismo ACK sin duplicar. No depender de memoria Lambda ni de una cache efímera para idempotencia.
- Límites iniciales propuestos: máximo 500 registros y 512 KiB de JSON sin comprimir por batch (evaluar con tamaños de sueño/workout y límites reales de HTTP API/Lambda). Cortar lote ordenado por chunks inmutables antes de enviar, no truncar silenciosamente. Si 413, reconstruir lotes más chicos con nuevos IDs de forma controlada. Compresión opcional tras benchmark y con límite de tamaño descomprimido.
- Retry: exponential backoff+jitter, honrar Retry-After; intentos acotados por ciclo, cola durable para próximo ciclo. Para timeout, offline, 429 o 5xx transitorio reintentar. 401 refrescar una vez mediante proveedor, luego requerir login sin perder outbox. 403 bloquear y explicar. 400/422 no reintentar infinito; aislar payload inválido y diagnosticar. 409 recuperar ACK/reconciliar, no mutar batch ID existente. Manejar 503 de DB dormida/pausada sin perder registros.
- Detección de gaps: permitir ventanas superpuestas de histórico y reprocesar con upsert, recuperar datos tardíos. No tratar `last_sync_at` como prueba de integridad histórica. Cursores por tipo de dato y origen. Separar `last_seen` y last ACK.
- No crear requests vacíos periódicos ni polling constante del dashboard. Backoff si no hay nada nuevo. Si backend está en reposo y no hay trabajos, no hacer keepalive cloud.

---

## 9. Backend NestJS

### 9.1 Módulos

| Módulo | Función |
|---|---|
| `AuthModule` / `IdentityModule` | Validar identidad externa, mapping de issuer/sub a usuario local, guards, roles mínimos |
| `UsersModule` | Perfil, zona, preferencias, privacidad/consentimientos |
| `DevicesModule` | Registro, ownership, modelo, capabilities, revocación/desvinculación lógica |
| `SyncModule` | Ingesta, límites, schema version, idempotencia, transacciones, ACK y errores |
| `MetricsModule` | Historial y rollups de actividad, FC, SpO2, estrés; consultas con paginación |
| `SleepModule` | Sesiones, stages, resúmenes nocturnos y correcciones |
| `WorkoutsModule` | Sesiones/series disponibles, resúmenes y consulta |
| `AnalyticsModule` | Cálculos deterministas, modelos diarios, versionado y recomputación |
| `ExportModule` | Exportación autenticada de datos propios/solicitud de borrado |
| `HealthModule` | Liveness/readiness para local/deploy; no usar DB readiness como heartbeat continuo |

Separar controllers/DTOs → servicios/casos de uso → repositorios TypeORM. Compartir contratos sin importar entidades ORM al cliente. `ValidationPipe` con whitelist/forbidNonWhitelisted cuando apropiado; class/schema validation también para payload anidado. Errores estructurados ({code,message,requestId}), sin stack trace ni contenido de salud en prod.

### 9.2 Endpoints prioritarios

| Método y ruta | Propósito |
|---|---|
| GET `/health/live` | Up sin tocar DB |
| GET `/health/ready` | Verificación DB on-demand (no polling frecuente cloud) |
| GET/PATCH `/v1/me` | Perfil y preferencias |
| POST/GET `/v1/devices` | Registrar/listar propios |
| GET/PATCH `/v1/devices/:id` | Metadatos, estado y capacidades propias |
| POST `/v1/sync/batches` | Ingesta idempotente |
| GET `/v1/sync/batches/:id` | Consultar ACK del propio batch |
| GET `/v1/sync/status` | Estado de recepción por dispositivo, no falsear estado BLE |
| GET `/v1/metrics/timeseries` | `deviceId`, `from/to`, `metric`, `resolution`, cursor; allowlist; límites absolutos de ventana y pageSize |
| GET `/v1/metrics/daily` | Resúmenes por fecha y zona elegida |
| GET `/v1/sleep/sessions` | Sesiones con filtro de fecha/cursor |
| GET `/v1/sleep/sessions/:id` | Tramos, estadísticas, calidad |
| GET `/v1/workouts` | Sesiones propias, cursor |
| GET `/v1/analytics/recovery` | Resultados y versión, explicaciones y cobertura |
| POST `/v1/analytics/recompute` | Recalcular período propio acotado con versión; límite anti-abuso |
| GET `/v1/export` | Exportar datos propios (stream/paginado según plataforma y tamaño) |

Rutas exactas sujetas a ADR; no exponer endpoints experimentales antes de usarlos. Auth endpoints dependen del proveedor elegido: nunca aceptar JWT sin firma validada, token expirado o audience/issuer incorrectos. Swagger en dev; restringir en prod. Error handling consistente; pruebas contractuales OpenAPI. Endpoints de series nunca retornan todos los datos de por vida en una única request; paginar y reducir según zoom.

### 9.3 Procesamiento de analytics

MVP puede recalcular durante ingestión/bajo demanda sólo días/ventanas afectadas con límite de tiempo, sin cron constante. Mantener resultados persistidos con `input_digest`, fuente y versión. Si falla un cálculo derivado, no perder observación primaria: guardar marca durable `dirty` o pendiente en DB y recomputar en siguiente request apropiada. No introducir SQS/cron/Lambda extra sin evidencia de necesidad; no hacer un poll cada minuto que consuma BCU. Si crece, extraer worker usando el mismo paquete de algoritmos y estado durable.

---

## 10. Algoritmos e interpretación

Objetivo: estadísticas de bienestar/entrenamiento personales, no uso médico ni promesas de precisión. Fórmulas propias documentadas con referencias, tests y versión. Cada salida distingue datos del dispositivo y derivados. Muestra insuficiente: `unavailable`, no puntaje arbitrario. No imitar fórmula cerrada de Whoop, Garmin, Huawei ni mostrar equivalencia no demostrada.

### Fase inicial

- HR tendencia por minuto/día (media ponderada, mínimo, máximo, cobertura). FC reposo preferir campo de dispositivo o estimación explícita de ventanas de reposo de calidad; no confundir mínimo diario con RHR.
- Actividad: pasos/deltas válidos, segundos activos, carga por FC registrada en workouts (sólo si cobertura suficiente); estimaciones de calorías de banda se etiquetan como estimaciones y se guardan aparte de una eventual fórmula propia.
- Sueño: duración por etapas, duración total, ventana de descanso, consistencia de horario, tiempo despierto si se identifica. No garantizar precisión de etapas; respetar etapa unknown. Si hay siestas, tratarlas por separado y evitar doble conteo de sesiones solapadas.
- HRV: `avgHrv` nocturna del dispositivo como serie según fuente, no asumir equivalencia con RMSSD propio. RR/PPG intervalos ópticos pueden ser afectados por artefactos; no usar BPM agregado para fabricar RR.
- Para ventana experimental con intervalos válidos, `RMSSD = sqrt(mean((RR[i+1]-RR[i])^2))`, en ms. Filtrar por SQI validado, guardar N total/válido, no calcular diferencias atravesando gaps o muestras descartadas que no eran adyacentes. Umbral de cobertura y método de filtro en ADR, versión y unit tests (incluye serie constante, huecos, NaN, muestras insuficientes). No diagnosticar arritmias.
- Carga de entrenamiento: proxy transparente inicial (duración e intensidad por zonas sólo si FC y parámetros suficientes); documentar supuestos, no hacer recomendaciones clínicas. No usar una FC máxima inferida como verdad.

### Índice experimental de recuperación propio (P1/P2)

- Requiere un baseline individual de 14–28 noches válidas (propuesta, no estándar clínico), zona y fuentes estables; periodos con poca data se muestran como calibrando.
- Componentes candidatos: desviación relativa de HRV nocturna frente al baseline, FC reposo, duración/consistencia del sueño y carga reciente. Escala 0–100 opcional, ponderaciones explícitas documentadas en `docs/ALGORITHMS.md`, no inventar pesos como si fueran validados. No mezclar métodos de HRV sin calibración.
- Usar medianas/percentiles o métodos robustos a outliers; si falta componente crítico, mostrar parcial/insuficiente. Exponer versión, ventana, cobertura, explicación de cada componente y tendencia; no cambiar fórmula retrospectivamente sin versionar/recalcular bajo demanda. No generar consejos médicos o prescribir entrenamiento, descanso o dietas por un puntaje.
- Tests con fixtures sintéticos deterministas, valores límite, cambios de timezone y falta de datos. Comparar con datos reales manualmente, no con score propietario como ground truth.

---

## 11. UX móvil y dashboard web

Interfaz original, sobria y accesible. No copiar Huawei Health/Whoop. Diseño para uso diario y pantallas pequeñas. MVP prioriza confiabilidad sobre estética compleja.

### Mobile (navegación sugerida)

1. **Hoy:** últimas métricas disponibles, fecha de medición, fuente, cobertura, estado `sin sincronizar` cuando corresponda. Tendencias pequeñas de FC/actividad/sueño. No usar un 0 de fallback si no hay data.
2. **Historial:** selector día/semana/mes, chart FC y pasos, zoom/paginación, filtros por dispositivo. Indicadores claros de gaps y muestras parciales; UTC → zona de vista.
3. **Sueño y recuperación:** sesiones/noches, etapas, HRV, línea histórica y componentes del índice propio; indicador calibrando/experimental.
4. **Entrenamiento:** sesiones detectadas/registradas, FC y duración si disponibles; live HR opcional separado e identificado.
5. **Dispositivo:** onboarding BLE guiado, estado, último evento, batería y firmware, capacidades detectadas, conexión/reconexión manual, sincronizar ahora, instrucciones si Huawei Health está usando la pulsera. El botón de desvincular requiere confirmar consecuencias.
6. **Ajustes/privacidad:** perfil, intervalo sync, red/batería, estado cola, exportar datos, borrar datos propios y cerrar sesión; mostrar permisos; experimentos desactivados por defecto.
7. **Diagnóstico dev (no público por defecto):** esquema/firmware/capabilities, trazas redacted y contadores, replay; jamás mostrar secretos BLE ni PII en logs compartidos.

### Web

- Login, dashboard por usuario, gráficas de fecha/semana/mes, sueño/actividad/FC y tendencias; detalle de sesión, recovery y estado de sincronización. React + Vite; API client válido según OpenAPI.
- Mostrar timestamp última actualización y distinguir huecos. Consultas a demanda, no refresco continuo; cache/stale windows para evitar despertar DB cada minuto. Vista de carga, empty, error, backend pausado, offline. Accesibilidad (contraste, etiquetas, navegación teclado y alternativas textuales a gráficos).
- Dos cuentas independientes, cada una con su propia pulsera. Compartir métricas entre pareja es una feature posterior **opt-in por ambos**, granular/revocable. Nunca permitir acceso por cambiar un `userId` en URL. No se necesita una cuenta compartida.

---

## 12. Seguridad, privacidad y operación

- Datos de salud son sensibles. Minimizar almacenamiento y exposición, pedir consentimiento informado para recolectar/exportar/compartir. En desarrollo usar seeds sintéticos; capturas reales privadas y sanitizadas. El dueño controla cuándo se sincroniza y puede desactivar nube. No registrar raw request body, tokens, auth keys, email, nombre, MAC ni payload de salud en telemetry.
- TLS HTTPS obligatorio en prod (BLE con autenticación/encriptación según protocolo comprobado). No construir crypto nueva. Credenciales BLE sólo en teléfono, independiente de identidad backend. Token de sesión/refresh en almacenamiento seguro; para web preferir manejo de sesión seguro (cookie HttpOnly/SameSite/Secure o flujo oficial del proveedor, no exponer token persistentemente sin evaluación). XSS/CSRF según modo de auth.
- API valida firma, issuer, audiencia, expiración y revocación si el proveedor lo permite; no confiar en headers/userId proporcionados por frontend. Autorización por ownership en repositorios y casos de uso; tests de IDOR entre dos usuarios y dos dispositivos.
- Si se usa Amplify DB mediante conexión administrativa, puede hacer bypass de RLS: no asumir RLS como única barrera. Usar roles mínimos si quedan disponibles/viables y grants restrictivos; probar policies y denegar Data API directa a `anon`/`authenticated` para tablas de salud si se decidió API Nest única. No exponer service-role, IAM keys o password DB en bundles JS. Si no se puede cerrar acceso directo y aislar usuarios, rechazar esa configuración.
- Identidad de desarrollo: `AUTH_MODE=dev` sólo ambiente local explícito, tokens/test fixtures de corto alcance y cuentas sintéticas. El artefacto de prod debe negarse a arrancar con dev auth habilitado. No utilizar bypass `userId` de header ni credenciales reales en test. Perfil de integración con Amplify local para pruebas del proveedor real.
- Auth proveedor nube: validar cómo obtener token o sesión legítima para mobile/web y verificar desde Nest (JWT firmado si el SDK/proveedor lo permite, o introspección oficial; no inventar JWKS). Validar logout, refresh, revocación, audiencia y CORS. Si Amplify Gen 3 Auth no encaja con Lambda/React Native, ADR para opción alternativa (por ejemplo Cognito o un proveedor estándar compatible), sin eliminar NestJS ni debilitar seguridad. Registro sólo por invitación/provisión manual al inicio.
- Protección ingest: body limits, validation, rate limiting por identidad/IP según plataforma, control de payload y timeout, no ejecutar SQL dinámico con inputs (params). Mínimos scopes IAM, ningún access key permanente en repositorio. Secrets AWS role / secret manager sólo si se necesita; considerar costo. Config por ambiente con fail-fast schemas.
- Borrado/retención: procedimiento de desconexión de dispositivo, exportar propios datos, borrar cuenta remota y datos móviles bajo confirmación, manejo de backups y retención. Borrado no elimina automáticamente datos de la Band ni Huawei Health; informarlo. Logout no elimina outbox sin confirmación del usuario; separar datos por cuenta y nunca subir pendientes del usuario anterior con cuenta nueva.
- Backups: export DB mediante mecanismo oficial (`aws amplifygen3 db dump` o pg_dump autorizado según compatibilidad) y almacenamiento cifrado bajo control del dueño. Basic no incluye recuperación point-in-time según documentación vigente: establecer export periódico/antes de migraciones, cifrado y política de retención, probar restauración a instancia local sin datos en repo. No meter credenciales en archivo de backup.
- Observabilidad: JSON logs con requestId/batchId pseudonimizado, latencia, errores, cantidad/tamaño de batches, métricas de ACK/cola; crash reports sólo opt-in y redacted. En nube evitar log excesivo/CloudWatch costo y limitar retención. Alertar cuando cola crece, DB se acerca al límite o auth falla; para uso personal un resumen local y CLI on-demand puede bastar al inicio.

---

## 13. Despliegue AWS y control de costos

> **Decidido 2026-12-28 (ADR 0013): Railway Hobby**, desplegado en el change `railway-deploy` (imagen `production` del `Dockerfile`, Postgres de Railway, migraciones con el runner propio por túnel, subida desde el teléfono cada 4 h). Comparación en `docs/research/2026-12-23-hosting.md`. El diseño AWS de esta sección quedó como antecedente descartado; sus reglas de costo, respaldo y portabilidad siguen valiendo.

### 13.1 Diseño cloud propuesto (NO desplegar aún)

- Frontend React Vite estático en Amplify Gen 3 Hosting.
- Backend NestJS compilado y montado en Lambda detrás de API Gateway HTTP API con HTTPS. Usar adaptador Lambda compatible con Nest y runtime elegido (revisar documentación actual; no ejecutar servidor permanente dentro de Lambda). Inicializar una vez por cold container; reutilizar con límites. Timeout suficiente para cold start + DB wake, request acotada. Limitar concurrencia inicial para no saturar DB; roles IAM mínimos.
- PostgreSQL 17 AWS Amplify Gen 3 Basic (candidato) y Auth administrado si validado. Conexión de servidor con conector `@aws-amplifygen3/db-js` o mecanismo oficial actual, usando IAM y tokens temporales. Según docs, conexiones nuevas y sesiones tienen límites de tiempo alrededor de una hora; manejar refresh, pool reducido, recreación de conexión y errores/reintento sin repetir writes no idempotentes. No asumir `DATABASE_URL` estática. Probar TypeORM/pool y ejecución Lambda específicamente fuera del hosting Amplify; documentar TLS, región, permisos (`signin:CreateOAuth2Token`, `amplifygen3:Connect`, `amplifygen3:GetBranch` según docs y mínimo scope) y credenciales. No guardar tokens temporales ni imprimirlos.
- Entornos `preview`/`production` separados con DB/Auth y datos distintos; un deploy local no debe copiar usuarios ni registros reales de ejemplo. IaC para Lambda/API IAM y configuración de entorno/secretos. Usar SAM/CDK o herramienta elegida por ADR, no tres a la vez.
- Prueba previa obligatoria: Lambda + DB + auth en entorno disposable autorizado, aplicar migración, crear dato sintético, leer y verificar auth/ownership, esperar reposo de 5 min y reconectar, hacer reintentos concurrentes, validar expiración de token/connection. Confirmar disponibilidad regional y precios al momento de crear recursos. Si no funciona de forma fiable o económica, conservar API Nest y Postgres estándar compatible (evaluar proveedor alternativo con precio actualizado y autorización). No forzar Amplify solo por el plan gratuito.

### 13.2 Estimación de uso (2 usuarios, 30 días)

| Supuesto | Estimación |
|---|---:|
| Agregados de un minuto, 2 dispositivos, cobertura 24 h/día | 2.880 filas/día |
| Agregados al mes | 86.400 filas |
| Agregados al año de 365 días | 1.051.200 filas |
| 1 lote por teléfono cada 2 h | 720 solicitudes POST/mes |
| 1 lote por teléfono cada 1 h | 1.440 solicitudes POST/mes |
| 100 Hz * 3 ejes * int16, continuo, sin timestamps ni overhead | 51,84 MB/día/dispositivo |
| Acelerómetro crudo 2 dispositivos * 30 días (mismo supuesto) | 3,11 GB/mes sólo payload teórico |

No confundir filas y requests. Reintentos, fragmentos, auth y consultas web aumentan requests; cobertura real puede ser menor. Ahorro de almacenamiento viene de agregación/retención, no sólo de lotes. Tamaño DB total requiere benchmark real (`pg_total_relation_size`, índices, metadata, bloat y otras tablas). Insertar datos sintéticos de 1/3/12 meses y observar antes de prometer años gratuitos. No enviar stream 100 Hz completo a DB cloud Basic. Si se quiere archivarlo, evaluar archivos binarios/comprimidos y almacenamiento de objetos con costo/retención aparte; no introducirlo automáticamente.

### 13.3 Restricciones reales de Amplify Gen 3 Basic (consultadas dic 2026)

- Plan mensual anunciado USD 0, 100 BCU-horas por backend, almacenamiento limitado a 1 GiB por DB/branch, 100 GB de transferencia (incluida cuota del plan) y 1 millón de solicitudes CDN; planes/cupos/regiones pueden cambiar. Backend Basic se pausa si supera asignación de compute o tamaño de DB; también puede pausarse por 7 días sin uso, con reanudación manual. Tras 5 min sin tráfico entra en reposo y puede despertar con siguiente uso; al pausarse por cuota/inactividad no es el mismo estado que idle. No confundir cuotas de CDN con las solicitudes de API Gateway.
- **Cómputo puede ser el cuello de botella:** con 1 BCU, 720 ventanas independientes de aproximadamente 5 minutos al mes implican ~60 BCU-horas sólo por ventana idle previa, más duración efectiva de queries/despertares, auth y dashboard. Es un modelo ilustrativo, no facturación garantizada; ventanas simultáneas se superponen, retries y otras acciones suman, consumo real medido puede diferir. Una sincronización cada hora con dos teléfonos y ventanas no solapadas daría ~120 horas-equivalentes sólo de idle, potencialmente excesivo. Preferir 2h de objetivo inicialmente con batch, sin polling/keepalive, y medir una semana. No forzar periodicidad que el sistema operativo no permite.
- Lambda anuncia free tier de 1 M solicitudes y 400.000 GB-s/mes para funciones según condiciones vigentes. API Gateway, CloudWatch, almacenamiento adicional, transferencia y otros servicios pueden tener sus propias tarifas, límites y créditos temporales. AWS Free Tier de nueva cuenta/créditos no equivale al plan Basic; no depender de créditos para continuidad. Revisar precios reales, región y el estado de la cuenta.
- Antes de deploy: estimación por recurso, budget alert (por ejemplo USD 1/5/10, propuesto; alertas no son un hard cap), cuota de requests/tamaño/rate limit, límites de concurrency y logs; evitar activar overages o servicios de pago sin autorización. Observar BCU/storage con métricas/CLI on-demand. Alertas operativas cuando llegue a 70–80% de cuota; si se pausa, outbox local continúa y aviso UI con retry programado. No borrar datos para liberar espacio sin confirmación y backup.
- Probar restore y mecanismos de export porque el plan Basic no tiene PITR. La plataforma debe poder migrar PostgreSQL a otro proveedor y mover API Nest a Docker tradicional sin cambiar app/dominio. Costos de Apple Developer Program, dominio, SMS/email de autenticación o servicio externo no incluidos; validar si se requieren.

---

## 14. Estrategia de tests y criterios de aceptación

### 14.1 Software sin hardware

- Unit: codecs BLE/TLV/fragmentos/CRC/crypto wrapper con vectores conocidos y entradas invalidas; state machine de pairing/reconnect; transformación de muestras; timestamps; pasos acumulados/delta; algoritmos; idempotency keys; cálculo ventanas/revisiones.
- Simulator: PRNG de seed fijo, clock virtual, escenarios reproducibles (un día, semana, sueño que cruza medianoche, pasos reset, sesión workout, faltantes, desorden, duplicados, firmware marcado sin HRV, múltiples dispositivos, 100 Hz sólo simulación). Cada dato `source=simulator`, entorno separado.
- Replay fixtures: binarios/textos sanitizados con documentación de entradas/salidas esperadas. Nunca inferir capacidad real por éxito de mock. Proteger datos reales de fixtures y no usar claves del usuario.
- Integration: PostgreSQL real en Docker (migrations fresh y upgrade, FK, constraints, unique, transaction), Nest + auth dev segura, ownership, schema incompatibilidad, batch duplicado, carreras, rollback, partial state, queries/paginación, rango, sleep timezone y export. Tests de dos usuarios: A no puede consultar/modificar device/metrics/batch/export de B.
- E2E: levantar Compose limpio, cargar seed o simulator, consumir desde app/emulador/mock, guardar SQLite, desconectar red, acumular datos, matar app/proceso o reiniciar, volver a conectar, retry con respuesta perdida después de commit, revisar DB y dashboard. Conteo esperado vs recibido, cero duplicados, sin data cruzada. Probar revocación/refresh y datos pendientes tras logout/cambio de cuenta.
- Stress: batch grande/413, red intermitente, duplicación concurrente, datos tardíos, sleeps solapados, cambio de zona, límites 1/3/12 meses y medición DB. Reproducir error en mitad de transacción y simular 429/503. Medir tiempo cold start y DB idle, no introducir load tests cloud masivos sin permiso.

### 14.2 Matriz física mínima

| Escenario | Android | iOS | Resultado exigido |
|---|---|---|---|
| Scan, pair autorizado, batería y metadata | Sí | Sí | Evidencia propia, firmware anotado |
| Reconnect tras BT off/on y alejamiento 5–15 min | Sí | Sí | Reconnect/catch-up o bloqueo explicado; no doble listeners |
| FC actual/histórica y pasos, 15–30 min reales | Sí | Sí | Comparación de muestras/tiempo con referencia; no prometer exactitud médica |
| Sleep histórico de una noche | Sí | Sí | Sesión completa disponible según firmware; mostrar gaps/ausencias |
| Pantalla apagada 2 h y 8 h, app background | Sí | Sí | Medir eventos, historial y cola; documentar limitaciones |
| Proceso terminado por OS / app force quit | Sí | Sí | No prometer ejecución; catch-up al reabrir donde sea posible |
| Modo ahorro de energía, red off durante 2 h | Sí | Sí | Persistencia durable, reintento y ACK al recuperar red |
| Permisos denegados/revocados, cambio de usuario | Sí | Sí | UI explica, no sube datos de otra cuenta |
| Coexistencia Huawei Health | Sí | Sí | Ensayo controlado, no asumir coexistencia |
| 24 h de uso cotidiano (sin debugger) | Sí | Sí | Registrar uso batería, gaps, total histórico, errores, duplicados |
| RAW/RRI opt-in | según capacidad | según capacidad | Ventana pequeña, evidencia, frecuencia/SQI y apagado seguro |

Para cada caso anotar esperado, real, fecha, build/OS, firmware, snapshot redacted, estado pass/fail/blocked. No marcar casos de hardware como pass con test unitario. Establecer criterios numéricos de consumo/cobertura después del primer benchmark, reportar discrepancias y no esconderlas.

---

## 15. Roadmap con gates (orden recomendado)

Los esfuerzos se expresan en entregables, no en tiempos prometidos: hardware, signing, documentación y disponibilidad pueden cambiar duración. Trabajar en ramas/local según política del dueño. Revisar estado y próxima acción al final de cada fase.

### Fase 0 — Spike de hardware y validación de arquitectura

- [ ] Inventario físico, firmware, teléfono, batería, pairing y backups antes de cambios.
- [ ] Leer/fijar repos y docs; mapear implementaciones, comandos, tests, issues y evidencia por modelo; completar REUSE_MATRIX.md y ADR de protocolo. Identificar primero código existente reutilizable y justificar los gaps que requieren implementación propia.
- [ ] Validar BLE real desde herramienta de diagnóstico (Android + Mac si aporta utilidad), sin reset ni update automático.
- [ ] Confirmar método de auth/reconnect y batería/metadata. Estudiar primera lectura de histórico de FC/pasos.
- [ ] Validar capacidad de instalar app de dev en iPhone, permisos y plan de signing. Evaluar librería RN y prueba mínima iOS de discover/connect/notify.
- [ ] Registrar modo de convivencia y restricciones, y si se necesita acceso al dueño (PIN, pairing confirmado).
- [ ] Documentar si el acceso directo no es viable y ruta alternativa.

**Gate:** no dar por aprobado el protocolo hasta tener una lectura real autenticada con la unidad. Si falta hardware o iPhone, avanzar con el vertical slice simulado, marcar bloqueado y no atribuir éxito real. No abordar RAW ni algoritmos de score todavía.

### Fase 1 — Fundaciones locales + vertical slice sintético

- [ ] Monorepo pnpm, tsconfig strict, scripts, lint/format/tests, README y Compose.
- [ ] Modelos canónicos, SQLite migraciones, PostgreSQL migraciones, seed 2 usuarios/dispositivos sintéticos.
- [ ] API Nest devices/me/sync/batches/metrics, auth dev explícita y contract tests.
- [ ] Simulator con serie determinista de FC y pasos; pipeline local con outbox y retry.
- [ ] Mobile muestra estado y datos de simulador; web gráfico temporal de datos propios, con login dev y gaps.
- [ ] E2E: simulador → SQLite → API → DB → dashboard, reintento tras respuesta perdida y cero duplicados. Ejecutar todo con servicios local-only.

**Gate:** `docker compose up` reproducible, comandos documentados, lint/typecheck/test/integration pasan; un usuario A no accede a B. Evidencia de extremo a extremo, con datos exclusivamente sintéticos.

### Fase 2 — Android real

- [ ] Implementar adaptador Huawei, BLE library, codecs/auth segura y reconnection aprovechando/portando las implementaciones existentes que el spike verificó. Testear su equivalencia y documentar sólo las diferencias necesarias.
- [ ] Read battery/firmware/capabilities, histórico FC/pasos, guardar timestamps y procedencia; activar modo real sin simulador.
- [ ] Conectar con pipeline offline-first. Histórico convergente y correcciones. Comparar resultados reales con reloj/Huawei Health en ventanas separadas.
- [ ] Foreground service/companion approach cuando necesario, permisos, historial backlog; probar background 24 h y desconexiones. Medir consumo.

**Gate:** pruebas físicas mínimas Android y vertical slice real. Muestras y métricas sin datos inventados en PostgreSQL local. No exigir continuous live si API o sistema no lo permite; explicitar huecos recuperables/no recuperables.

### Fase 3 — iOS real

- [ ] Build dev física Xcode, permisos y state restoration. Reutilizar protocolos puros, sólo adaptar native transport/captura en background.
- [ ] Validar pairing, historial, FC/pasos, reconexión y funcionamiento LAN. Si JS pierde notificaciones, módulo Swift local mínimo.
- [ ] Background tests con pantalla bloqueada, app suspendida/terminada, sin debugger; verificar catch-up. Documentar limitaciones y UX para apertura manual si corresponde.
- [ ] Dos cuentas y dos dispositivos o pruebas consecutivas si aún no se compró segunda banda. No inventar prueba simultánea.

**Gate:** captura/recuperación demostrada en iPhone físico, con limitaciones de iOS explícitas y sin pérdida de outbox.

### Fase 4 — Métricas de salud/actividad y UX diaria

- [ ] Histórico de sueño, stages, SpO2, HRV nocturna, respiración, estrés y workouts según capacidad detectada. No introducir escrituras de settings sin autorización.
- [ ] Agregados diarios, rangos, calidad, timezone, gráficos y sesiones.
- [ ] Reporte de métricas y baseline, después índice recovery versión inicial si datos suficientes. Exportación de datos propios y controles de privacidad.
- [ ] Test fixtures y comparación manual varias noches/sesiones; estimaciones etiquetadas.

**Gate:** app usable con datos suficientes y calidad visible; métrica ausente no es cero; baseline insuficiente claramente identificado.

### Fase 5 — AWS (sólo tras autorización)

> Resuelta con Railway en vez de AWS (ADR 0013, change `railway-deploy`). Las casillas siguientes son el plan AWS original; el gate se evalúa sobre Railway.

- [ ] Spike Amplify, PostgreSQL/IAM connector TypeORM en Lambda y Auth desde mobile/web/Nest; pricing/región/cuenta.
- [ ] ADR de despliegue y decisión de fallback si falla, IaC versionada, entorno preview aislado, budget alerts, DB size benchmark.
- [ ] Migraciones/roles/grants exclusivos, TLS, no public DB Data API. Auth prod y tests de ownership; `AUTH_MODE=dev` inválido en release.
- [ ] Preview smoke tests, restore backup, cold start, 503/pausa, reinicio y expiración de conexión. Asegurar que no hay PII en logs.
- [ ] Sólo con autorización, deploy prod del backend, DB y web; mobile apuntará a HTTPS prod. Entrega de build/test signing según método aprobado.

**Gate:** deploy reproducible, smoke real, monitoreo de uso, recuperación ensayada, límites/costos conocidos, rollback documentado. Si Basic no alcanza, no activar pago sin aprobación.

### Fase 6 — Laboratorio de señales crudas y algoritmos extendidos

- [ ] RRI ventana activa / SQI (Huawhoop); revisar ruta y capacidad exacta, pruebas opt-in acotadas, medir artefactos y batería. Distinguir PRV/RRI óptico de ECG y fuente HRV nocturna.
- [ ] DvLite raw acelerómetro Band 10 (referencia Band 9), verificar frecuencia y escala; giroscopio/magnetómetro/PPG sólo si existe evidencia: no adivinar la trama ni insistir si capability no está disponible.
- [ ] Almacenamiento crudo local acotado, exportación, benchmark RAM/disco/batería. No cargar toda señal en nube automáticamente.
- [ ] Algoritmos específicos (consistencia de actividad, tendencias recuperación, repeticiones sólo si interesa al usuario, nuevos adaptadores). Cada nuevo algoritmo tiene input, fuente, versión, cobertura, tests y explicación.

**Gate:** feature flag experimental, evidencia de capacidad propia, resultados explícitos por firmware, no interferencia con MVP y opt-in de usuario.

---

## 16. Definition of Done (por tarea)

- Cambio pequeño, compila, lint/typecheck y tests pertinentes ejecutados; detallar comandos y resultados reales. Sin warnings ignorados sin justificación ni dependencias innecesarias.
- No secretos/PII ni dumps de APK en git; schemas/migrations/docs actualizados, tests de error y seguridad cuando corresponda.
- Si afecta hardware: prueba física documentada o estado `blocked/unverified`, nunca simular éxito. Feature flag si experimental.
- Aplicación local utilizable sin AWS y sin acceso a credenciales reales. Si un cambio necesita cloud, también documentar cómo testear local y rollback.
- No comprometer datos existentes. Documentar cambios reversibles/irreversibles, migración, impacto en costo/batería.
- Reporte a Santiago: implementado, archivos tocados, cómo correr, qué verificaste, qué no, bloqueos, siguiente paso recomendado. No hacer commit/push/deploy sin pedido.

## 17. Riesgos y decisiones pendientes

| Riesgo | Mitigación / prueba |
|---|---|
| Auth/protocolo depende de firmware | Spike real primero, registro de versiones, adaptador, verificar upstream, no update/reset automático |
| Huawei Health y app propia compiten | Ensayo; modo exclusivo o import HealthKit/Health Connect si se valida |
| iOS suspende app/JS | State restoration y captura nativa si necesaria; backfill histórico; sync oportunista |
| Dataset RAW enorme / batería | Ventanas acotadas, compresión/retención, flags; no subir RAW a Basic por defecto |
| Timestamps y duplicados | UTC + fuente + IDs/revisión estable + transacciones/idempotencia |
| Amplify 100 BCU-h y 1 GiB | Sync 2h, no polling, benchmark, monitor y export/migración antes de superar cuota |
| IAM token temporario/TypeORM Lambda | Spike de conexión/refresh/pooling y modelo portador; alternativa Postgres gestionado neutral |
| Auth managed no interoperable con RN/Nest | Validar flujo completo; proveedor alternativo elegido por ADR, no auth insegura |
| Reutilización y licencia de proyectos externos | Preferir incorporar/portar soluciones ya existentes; conservar avisos y adoptar licencia compatible cuando corresponda. Usar documentación/observaciones cuando no exista autorización de reutilización |
| Exposición de datos personales | Dueño validado, aislamiento, TLS, cifrado/secure storage, logs redacted, backups cifrados |
| iOS distribución/costos | Elegir signing personal/TestFlight tras verificar políticas y cuenta; no prometer distribución gratuita indefinida |
| Precisión de métricas propietarias | Etiquetar fuente/calidad, no uso médico; no inferencias clínicas ni fabricación de muestras |

Decisiones por ADR: workflow RN (Expo prebuild vs bare), library BLE y fallback nativo, auth proveedor/validación, formato de identidad de registros, estrategia de migraciones SQL, algoritmo de rollup y retención, destino cloud final y presupuesto. Estas son propuestas razonables, no elecciones ya confirmadas por Santiago más allá de los requisitos de §1.2.

---

## 18. Arranque y entrega por fases

Abrir Claude Code en la raíz del repositorio y darle este documento como prompt maestro completo. La sección 0 contiene las instrucciones operativas; las secciones 1–17 definen el trabajo y las pruebas; la sección 19 reúne las referencias. No hay un segundo prompt ni un anexo obligatorio. Se puede guardar el archivo en `docs/IMPLEMENTATION_PLAN.md` o dejarlo en la raíz.

**Primera respuesta esperada:** inventario del repo y Mac, matriz inicial de referencias comunitarias y licencias compatibles, propuesta concreta de reutilización, pasos de prueba real de fase 0, qué puede ejecutar Claude Code y qué necesita que haga Santiago con el dispositivo. Distinguir claramente hechos, hipótesis y bloqueos. No desplegar AWS, hacer commits/pushes ni modificar firmware/pairing de forma destructiva.

**Entregas siguientes:** implementar en etapas, ejecutar tests reales, actualizar docs/PROGRESS.md y REUSE_MATRIX.md, mostrar evidencia de los gates y próximos pasos. No reemplazar el objetivo por una demo que sólo simula la banda.

---

## 19. Fuentes de referencia para verificación técnica

Consultadas en la investigación previa y/o al preparar este documento (diciembre 2026). En implementación, verificar documentación vigente, commits, licencias y resultados físicos; no usar este listado como prueba de compatibilidad universal.

### Dispositivo / comunidad

- Huawei Argentina, Band 10 specs: https://consumer.huawei.com/ar/wearables/band10/specs/ ; producto: https://consumer.huawei.com/ar/wearables/band10/
- Huawei Health App Store Argentina: https://apps.apple.com/ar/app/huawei-health/id1325481372
- Gadgetbridge upstream: https://codeberg.org/Freeyourgadget/Gadgetbridge ; matriz Huawei/Honor: https://gadgetbridge.org/gadgets/wearables/huawei-honor/ ; pairing: https://gadgetbridge.org/basics/pairing/huawei-honor-pairing/ ; licencias (espejo histórico): https://github.com/Freeyourgadget/Gadgetbridge
- Huawhoop: https://github.com/Kuberwastaken/Huawhoop ; hallazgos: https://github.com/Kuberwastaken/Huawhoop/blob/main/FINDINGS.md ; audit: https://github.com/Kuberwastaken/Huawhoop/blob/main/AUDIT.md ; README: https://github.com/Kuberwastaken/Huawhoop/blob/main/README.md
- DvLite experimental: https://github.com/SyriusM/Gadgetbridge-huawei-saa ; releases: https://github.com/SyriusM/Gadgetbridge-huawei-saa/releases
- Sincronización a servidor propio: https://github.com/xiaoyou5602/band-health-sync

### Plataformas y herramientas

- Android BLE background: https://developer.android.com/develop/connectivity/bluetooth/ble/background
- Apple CoreBluetooth background/restoration: https://developer.apple.com/library/archive/documentation/NetworkingInternetWeb/Conceptual/CoreBluetooth_concepts/CoreBluetoothBackgroundProcessingForIOSApps/PerformingTasksWhileYourAppIsInTheBackground.html
- Apple BackgroundTasks, earliestBeginDate: https://developer.apple.com/documentation/backgroundtasks/bgtaskrequest/earliestbegindate
- React Native BLE PLX: https://github.com/dotintent/react-native-ble-plx ; background iOS: https://github.com/dotintent/react-native-ble-plx/wiki/Background-mode-%28iOS%29
- NestJS (docs a verificar al configurar): https://docs.nestjs.com/
- TypeORM: https://typeorm.io/ ; PostgreSQL: https://www.postgresql.org/docs/17/

### AWS (candidato, validar justo antes del deploy)

- Amplify precios: https://aws.amazon.com/amplify/pricing/ ; límites y pausas: https://docs.aws.amazon.com/amplify/latest/userguide/pricing.html
- Gen 3 backend: https://docs.aws.amazon.com/amplify/latest/userguide/deploy-backend.html ; conexión DB/IAM: https://docs.aws.amazon.com/amplify/latest/userguide/backend-database-connect.html
- Amplify local: https://docs.aws.amazon.com/amplify/latest/userguide/backend-local.html ; seguridad IAM local: https://docs.aws.amazon.com/amplify/latest/userguide/security_iam_backend.html
- Auth config: https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-config.html ; seguridad datos y Data API: https://docs.aws.amazon.com/amplify/latest/userguide/backend-data-api.html
- Lambda pricing: https://aws.amazon.com/lambda/pricing/ ; API Gateway: https://aws.amazon.com/api-gateway/pricing/ ; AWS Free Tier: https://aws.amazon.com/free/

**Estado al entregar:** especificación y estrategia de investigación/desarrollo; no se ha construido código de producto, ni conectado la pulsera del dueño, ni probado un deploy. El objetivo de costo cero, sensores crudos, convivencia de apps, integración TypeORM–Amplify y background iOS siguen sujetos a validación. El éxito de este proyecto empieza por resolver esos gates con evidencia, conservando el resto de la arquitectura simple y portable.
