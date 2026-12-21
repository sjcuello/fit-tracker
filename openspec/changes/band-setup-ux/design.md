## Contexto

Hoy la pulsera se vincula y se configura desde Diagnóstico (`App.tsx`), una pantalla de pruebas con un botón por escritura y un registro técnico. Las funciones de esa pantalla (`authenticateAndRead`, `writeStress`) viven dentro del componente. `band.ts` ya tiene `withBand`, `openSession(link, address, bind)` y `readAndStore`. Ajustes (`BandCard.tsx`) muestra la pulsera vinculada y permite desvincular, pero sin pulsera solo dice "Se vincula desde Diagnóstico".

Lo que se ve en la pulsera no se puede leer de vuelta: no hay un comando conocido que diga si la FC o el SpO2 automáticos están activos. Lo único confiable es lo que esta app escribió y la pulsera aceptó.

## Recorrido propuesto

Un flujo nuevo, "Vincular la pulsera", que se abre desde Ajustes cuando no hay pulsera vinculada. Cinco pasos en una sola pantalla, con el paso actual a la vista y los anteriores resumidos arriba (✓).

### 1. Preparar

> **Vincular la pulsera**
> Para vincularla con esta app, la pulsera tiene que estar recién restablecida.
> 1. En la pulsera: Ajustes → Sistema → Restablecer. Se borra lo que tenga sin leer.
> 2. Esperá a que muestre la pantalla de inicio y dejala cerca del teléfono.
>
> [Buscar la pulsera]

### 2. Elegir

Escanea 10 s y muestra solo los equipos que se anuncian como Huawei Band, una fila grande por equipo: nombre, los últimos 4 caracteres de la dirección y "cerca" / "lejos" según la señal. Sin "Mostrar todos los equipos" (eso queda en Diagnóstico).

> Buscando… (10 s)
> **HUAWEI Band 10 · D9E3** — cerca
>
> ¿No aparece? Revisá que el Bluetooth esté prendido y que la pulsera tenga batería. [Buscar de nuevo]

Tocar la fila pasa directo al paso 3 (sin diálogo extra: el paso 1 ya explicó qué pasa).

### 3. Aceptar en la pulsera

> **Aceptá el pedido en la pantalla de la pulsera**
> Tenés 30 segundos. ⏳ 27 s

Éxito: "✓ Vinculada". Falla: el motivo en palabras ("La pulsera no respondió a tiempo", "La pulsera rechazó el pedido: ¿está restablecida?") y [Intentar de nuevo].

### 4. Configurar

Una lista para elegir qué activar. Todo viene marcado; cada fila dice qué cambia en la pulsera.

> **Configurar la pulsera**
> ☑ Hora y zona horaria — *necesario para que los datos tengan la hora correcta*
> ☑ Frecuencia cardíaca automática — *mide todo el día; gasta algo más de batería*
> ☑ Oxígeno en sangre (SpO2) automático — *mide durante el día y la noche; gasta algo más de batería*
> ☑ Estrés automático — *necesita 1 minuto sentado y quieto para calibrarse*
>
> [Configurar]

"Hora y zona horaria" es la configuración inicial actual (hora, acuerdos y fin del emparejamiento) y no se puede desmarcar. Al tocar [Configurar] corre cada escritura en orden y cada fila pasa a: *escribiendo…*, ✓ *activada*, *la pulsera no la admite* (comando no declarado, no se escribió nada) o ✗ *no se pudo* con [Reintentar].

### 5. Calibrar el estrés (si quedó marcado)

> **Sentate y quedate quieto 1 minuto**
> Con la pulsera ajustada a la muñeca. Si la pulsera pregunta algo, aceptalo.
> [Empezar] → ⏳ 0:42
>
> Resultado: **puntaje 43, nivel 2** (1 relajado a 4 alto)
> [Activar estrés] [Omitir]

Con poca señal: "No alcanzó la señal para calibrar. Ajustá la pulsera y probá de nuevo." con [Reintentar] y [Omitir].

### 6. Primera lectura y listo

Corre la lectura normal (`readAndStore`) y el envío.

> **✓ Listo**
> Batería 55 % · Firmware 5.0.0.167
> Activas: frecuencia cardíaca, SpO2 y estrés
> El sueño y el estrés aparecen después de la primera noche y la primera medición (cada ~30 min).
> [Ir a Hoy]

## Ajustes con la pulsera vinculada

La tarjeta de la pulsera suma "Mediciones automáticas", con lo que esta app escribió y la pulsera aceptó:

> Frecuencia cardíaca: activada el 21/12
> SpO2: activado el 21/12
> Estrés: calibrado el 21/12 (puntaje 43)
> [Cambiar]

[Cambiar] abre el paso 4 con la pulsera ya vinculada. Una medición activada antes de este change se muestra como "sin registro en esta app", nunca como apagada: no lo sabemos.

## Mensajes

Una tabla de rechazos conocidos pasa a texto de persona, sin rojo, con el detalle técnico plegado:

| Hoy | Propuesto |
|---|---|
| `Sueño sin leer: File download refused with status 144001` | "Todavía no hay sueño registrado en la pulsera." |
| `Estrés sin leer: File download refused with status 144001` | "Todavía no hay mediciones de estrés en la pulsera." |
| `Error: GATT status …` / sin conexión | "No se pudo conectar con la pulsera. Acercala al teléfono y revisá que tenga batería." |

El rojo queda para lo que pide hacer algo.

## Diagnóstico

Sigue siendo la herramienta de pruebas, con todas sus escrituras. Dos arreglos:

- Justo encima del registro, junto a los botones, una línea con la operación en curso o la última (una línea fija arriba quedaba fuera de la vista al bajar): "En curso: Calibrar estrés (0:42)" / "Terminó bien: FC automática, 12:23" / "Falló: …". Así no parece colgada.
- Los botones en gris dicen por qué: "Esperá a que termine Calibrar estrés".

## Decisiones

- La lógica de vincular, configurar y calibrar sale de `App.tsx` a `band.ts` (`bindBand`, `configureBand`, `calibrateStress`), y Diagnóstico y el flujo nuevo la usan igual. Las escrituras son las mismas que ya se probaron en el moto g84; no hay comandos nuevos.
- Lo que se activó se guarda en `local_settings` (`band_automatic`: medición, fecha, puntaje de estrés), como la batería.
- Una conexión por paso, igual que hoy: el paso 3 vincula y cierra, el 4 abre otra sesión. Es más lento, pero ya está probado así.
- El flujo no ofrece restablecer la pulsera: eso solo desde su menú.

## Riesgos

- Probar el flujo completo necesita otro reset de la pulsera, que borra lo que tenga sin leer: con OK de Santiago y después de leerla.
- La calibración de estrés depende de que la persona esté quieta. El texto lo pide, pero la app no puede comprobarlo.
