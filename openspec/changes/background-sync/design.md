## Context

El maestro §6 pide "WorkManager para trabajo diferible de sincronización; no depender de timer JS preciso", y foreground service o CompanionDeviceManager solo si hace falta una conexión larga. Una lectura dura unos 12 s (`band-catch-up`, moto g84), así que alcanza con un trabajo corto.

Hechos de la documentación (consultada el 2026-12-20):
- [`expo-background-task`](https://docs.expo.dev/versions/latest/sdk/background-task/) (SDK 58, `~58.0.15`) usa WorkManager en Android y BGTaskScheduler en iOS, y corre el JavaScript con [`expo-task-manager`](https://docs.expo.dev/versions/latest/sdk/task-manager/) (`~58.0.16`). Intervalo mínimo en Android: 15 min. **Solo corre con batería suficiente o cargando, y con red disponible.** Se detiene si se fuerza el cierre de la app y vuelve al abrirla; sobrevive a reinicios del teléfono. El comportamiento varía según el fabricante. Necesita development build (la app ya lo es).
- [Android BLE en segundo plano](https://developer.android.com/develop/connectivity/bluetooth/ble/background): "no hay restricción para conectarse a un dispositivo con la app en segundo plano", pero la conexión se cierra si el proceso muere; WorkManager sirve para conectar, y para trabajo largo hay que iniciar un foreground service.

## Cómo programar la tarea (decidido: A, instalación autorizada por Santiago el 2026-12-20)

Las dos opciones agregan una dependencia; ninguna está instalada (comprobado: nada en el repo trae `androidx.work`).

| | A. `expo-background-task` + `expo-task-manager` | B. WorkManager en Kotlin en `modules/huawei-ble` |
|---|---|---|
| Dependencia | 2 paquetes de Expo (`npx expo install`) | `androidx.work:work-runtime-ktx` en Gradle |
| Código propio | una tarea JS definida al cargar el módulo | Worker en Kotlin que despierta JS (HeadlessJsTaskService) o reimplementa lectura y envío en Kotlin |
| iOS (ADR 0003) | la misma API, BGTaskScheduler | otro adaptador desde cero |
| Condición de red | impuesta: sin red no corre, tampoco la lectura | configurable |
| Control | lo que expone Expo | total |

**Recomendación: A.** Es el camino oficial de Expo, menos código y sirve para iOS. Su límite (sin red no corre) es aceptable mientras el envío dependa de la API: lo que la pulsera guarda se recupera en la próxima corrida con red o al tocar "Actualizar" (`band-catch-up`, hasta 7 días). Si se quiere leer sin red, pasar a B o sumar un foreground service; queda anotado con `ponytail:`.

## Decisions

- **Misma función que "Actualizar".** La tarea llama a la lectura y al envío existentes; no hay un segundo camino.
- **Permisos sin diálogo.** `readPairedBand` hoy los pide con `requestMultiple`, que en segundo plano no puede mostrar nada: la tarea solo los comprueba (`PermissionsAndroid.check`) y, si faltan, registra el motivo y termina.
- **Intervalo de 15 min para la prueba de 24 h**, a revisar con la batería medida; una constante con `ponytail:` hasta que la medición pida otra cosa.
- **Apagada por defecto**, se enciende desde "Mis datos". Registra hora, resultado y motivo de la última corrida en `local_settings` (`background.lastRun`), sin valores de salud.
- **Lógica de la corrida pura** en `packages/storage` (`backgroundRun`), probada en Node; la app solo le pasa los pasos del teléfono.
- **Primer envío**: la tarea no envía si la cuenta todavía no confirmó el primer envío desde la pantalla (`syncOwner`), ni con un usuario inventado.
- **Cuenta:** envía solo si ya hay sesión guardada y la regla de dueño de `syncDevice` lo permite; nunca pide login.

## Risks

- El bloqueo `inUse` de `withBand` vale dentro de un mismo runtime de JS. Si la tarea corre en otro (app cerrada) mientras la persona abre la app y toca "Actualizar", podría haber dos conexiones: confirmar en el teléfono; si pasa, mover el bloqueo al módulo nativo.
- Fabricante (Motorola) y Doze pueden demorar o saltear corridas: es lo que mide la prueba de 24 h.
- Sin red no lee la pulsera (opción A): la pulsera guarda un tiempo que todavía no medimos.
- El emulador no tiene pulsera: ahí solo se prueba que la tarea se registra, corre y deja el motivo "sin pulsera"; la lectura real queda `unverified` hasta el moto g84.

## Visto en el emulador (2026-12-20, sin pulsera)

- `expo-background-task` **no corre la tarea si la app está en primer plano**: la reprograma 15 min después ("App is in the foreground"). Con la app abierta, lo que hace falta es "Actualizar". Por eso no hay un botón para dispararla desde la app.
- Con la app cerrada a la fuerza, WorkManager la levanta sin interfaz ("headless task") y la corrida queda registrada.
- Para dispararla a mano: `adb shell cmd jobscheduler run -f -n androidx.work.systemjobscheduler com.fittracker.mobile <id>` (el id sale de `dumpsys jobscheduler`).
