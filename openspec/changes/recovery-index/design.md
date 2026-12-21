## Contexto

Fase 4 (maestro §15) pide un índice de recuperación inicial "si hay datos suficientes"; el maestro §10 fija las reglas: baseline individual de 14–28 noches válidas, métodos robustos (medianas), pesos explícitos que no se presentan como validados, "calibrando" con poca data, versión y cobertura expuestas, sin consejos médicos ni equivalencia con scores de Huawei/Whoop/Oura. Las líneas de base de la web (`apps/web/src/sleep.ts`: mediana de 28 días, mínimo 7 noches, una noche por día) ya existen y este diseño reutiliza su criterio de "noche principal".

Este es un índice de bienestar personal, **no** un indicador médico. Todo lo que sigue marcado como *elección de producto* es una decisión nuestra sin validación; lo marcado como *evidencia* tiene una fuente pública.

## Entradas

| Entrada | De dónde sale | Estado en la Band 10 (`DEVICE_CAPABILITIES.md`) |
|---|---|---|
| HRV nocturna | `avgHrvMs` de la sesión de sueño (resumen) | **unknown**: llega en el simulador, sin verificar en la pulsera real |
| FC de reposo nocturna | estimada de las muestras de FC (`heartRateBpm`) dentro de la noche principal | FC histórica verificada, muestras cada 5–10 min |
| Duración del sueño | noche principal (`startAt`/`endAt` menos tramos `awake`) | sueño verificado (una noche) |
| Eficiencia del sueño | minutos no `awake` / minutos de la sesión; solo si hay tramos | verificado (24 tramos en una noche) |
| Carga del día anterior | pasos del día local anterior (`steps.total` de `/v1/metrics/daily`) | pasos verificados |

No se usan: `restingHeartRateBpm` del dispositivo (definición desconocida y llega como `0` sin medir; mezclarlo con la estimación propia sería mezclar métodos), `sleepScore` de Huawei (fórmula cerrada; no es entrada ni ground truth), `minHrvBaselineMs`/`maxHrvBaselineMs` (baseline del vendedor), SpO2, respiración y estrés (sin muestras verificadas), calorías (la pulsera da totales, no activas). Si alguno se verifica, entra en una versión nueva.

**FC de reposo nocturna** (*elección de producto*): percentil 10 de las muestras de FC entre `startAt` y `endAt` de la noche principal, excluyendo las que caen en tramos `awake`; exige al menos 24 muestras (≈2–4 h de cobertura con la cadencia actual). No es el mínimo de la noche (un solo artefacto lo hundiría) ni el mínimo diario (maestro §10).

**Ausente ≠ 0**: una entrada que falta queda ausente; nunca se pone 0, nunca se interpola ni se arrastra el valor de otra noche. Un día con pasos incompletos (menos de `INCOMPLETE_DAY_HOURS` horas con FC) deja la carga ausente.

## Método (versión `recovery-index@1`)

1. **Noche del día**: la noche principal que termina ese día local en la zona del usuario (sueño asociado a la fecha de despertar). Siestas no cuentan.
2. **Baseline por componente**: las noches válidas de los 28 días **anteriores** al día evaluado (sin incluirlo, para no diluir la desviación). Centro = mediana; dispersión = MAD × 1,4826. Para HRV se trabaja en `ln(avgHrvMs)`, como en la literatura de HRV (*evidencia*: Plews et al. 2012, 2013; Buchheit 2014).
3. **Desviación**: `z = (x − mediana) / max(dispersión, piso)`, recortada a [−2, 2]. Pisos (*elección de producto*, para que una serie casi constante no explote): ln HRV 0,05; FC 1 lpm; duración 15 min; eficiencia 2 puntos; pasos 1.000. El umbral de cambio relevante ≈0,5 desvío viene de la práctica de "smallest worthwhile change" (*evidencia*: Plews et al. 2012; Buchheit 2014), y la explicación lo usa para decir "dentro de lo habitual" cuando |z| < 0,5.
4. **Puntaje por componente**: `50 + 25·z` (0–100), con signo invertido donde "más" es peor (FC de reposo, carga). HRV más alta que lo habitual y FC de reposo más baja se asocian con mejor estado de recuperación (*evidencia*: Kiviniemi et al. 2007; Buchheit 2014; Altini & Plews 2021), pero ninguno de esos estudios usa el `avgHrv` de Huawei.
5. **Combinación**: media ponderada de los componentes presentes. Pesos (*elección de producto*, no validados, se documentan en `docs/ALGORITHMS.md` en la 1.3): HRV 0,40; FC reposo 0,25; duración 0,15; eficiencia 0,10; carga 0,10. El orden (HRV y FC primero) sigue lo que describen públicamente los índices comerciales de "readiness/recovery" (Oura, WHOOP: HRV, FC de reposo, sueño, actividad previa) sin copiar ninguna fórmula ni pesos.
6. **Salida**: puntaje entero 0–100 o ausente, estado, cobertura (suma de pesos presentes), y por componente: valor, mediana del baseline, noches del baseline, z y una frase ("HRV 12 % sobre tu mediana de 28 días"). Siempre etiquetado "estimación experimental".

## Datos mínimos y estados

- **`calibrating`**: la HRV o la FC de reposo tienen menos de 14 noches válidas en la ventana. Sin número; muestra "calibrando: N/14 noches".
- **`insufficient`**: el baseline está, pero a la noche del día le falta HRV o FC de reposo (componentes críticos), o la cobertura es < 0,65. Sin número; dice qué falta.
- **`partial`**: hay número pero falta algún componente no crítico (duración, eficiencia o carga); los pesos presentes se renormalizan y la cobertura se muestra.
- **`ok`**: todos los componentes.

Si la HRV termina `unsupported` en la Band 10, este índice queda en `calibrating` para siempre y lo que corresponde es un algoritmo distinto (otro id), no bajar el umbral.

## Versión, entradas y recálculo

- Cada resultado lleva `algorithm: "recovery-index"`, `version: 1`, la ventana (`from`/`to` del baseline), la fuente (`band`/`simulator`, nunca mezcladas) y un `inputDigest` = SHA-256 del JSON canónico (`packages/contracts/src/canonical-json.ts`) de las entradas usadas (ids y `revision` de las noches, valores, pasos).
- **v1 se calcula bajo demanda** en `GET /v1/analytics/recovery` (maestro §9): el cálculo es puro y determinista, así que mismas entradas + versión = mismo resultado. Persistir en `algorithm_results` (maestro §8, único por versión e `input_digest`) necesita migración y OK de Santiago; se hace cuando el cálculo bajo demanda pese. Mientras tanto no hay nada que invalidar.
- Cambiar fórmula, pesos, pisos o umbrales = versión nueva. Nunca se reescribe un resultado de otra versión; la web muestra la versión vigente y la dice.
- Una revisión nueva de una noche cambia el `inputDigest` y, con persistencia, marca el día y los 28 siguientes (cuyo baseline la incluye) para recalcular.

## Dónde corre

- `packages/algorithms` (nuevo, maestro §3): funciones puras en TypeScript sin dependencias de RN/TypeORM/Nest; entrada = noches y resúmenes diarios ya contratados, salida = resultado tipado. Constantes (ventana, mínimos, pesos, pisos) exportadas y nombradas.
- Contrato de la respuesta en `packages/contracts` (`recovery.ts`). La API solo junta datos con ownership verificado y llama al paquete; ninguna fórmula en servicios ni en la web.
- La mediana/"noche principal" de `apps/web/src/sleep.ts` pasa a importarse desde `packages/algorithms` si al implementar resulta idéntica (evitar dos medianas).

## Validación

- **Unitarias (1.3)** con fixtures sintéticos deterministas: serie constante (piso de dispersión), 13 vs 14 noches, HRV ausente → `insufficient`, carga ausente → `partial`, noche con outlier (la mediana no se mueve), dos sesiones el mismo día (cuenta solo la principal), noche que cruza medianoche y cambio de zona horaria, orden de entrada irrelevante, mismo input → mismo digest.
- **Simulador**: `packages/simulator` ya genera HRV, FC y sueño, y `hrv: false` simula firmware sin HRV. Con 42 días: los primeros 14 en `calibrating`, después número en 0–100; con `hrv: false`, siempre `calibrating`.
- **Datos reales (bloqueado por 1.1)**: tras varias semanas de Santiago, revisión manual de cada componente contra cómo se sintió y contra eventos conocidos (mala noche, entrenamiento fuerte, alcohol, enfermedad). No se compara con el score de Huawei como verdad. Hasta entonces el índice queda `blocked/unverified` en datos reales.

## Riesgos y limitaciones

- `avgHrvMs` es una métrica del vendedor de definición desconocida (¿RMSSD?, ¿qué ventana?, ¿qué filtrado?); la literatura citada usa RMSSD de ECG o banda de pecho por la mañana. Solo se compara la serie consigo misma, nunca con valores de otros dispositivos ni con un RMSSD propio.
- La FC de muñeca tiene ruido y la cadencia de 5–10 min da pocas muestras; un cambio de cadencia de firmware puede mover el percentil 10.
- El sueño puede detectarse mal (despierto quieto contado como sueño, noche partida en dos); afecta duración, eficiencia y la ventana de FC.
- Cambio de firmware o de pulsera = posible cambio de método: se registra en `DEVICE_CAPABILITIES.md` y puede exigir reiniciar el baseline.
- Los pesos y la escala no están validados: el número sirve para ver tendencias propias, no para decidir entrenar, descansar ni nada clínico.

## Fuentes

- Plews DJ, Laursen PB, Kilding AE, Buchheit M. Heart rate variability in elite triathletes, is variation in variability the key to effective training? *Eur J Appl Physiol* 2012;112:3729–41.
- Plews DJ, Laursen PB, Stanley J, Kilding AE, Buchheit M. Training adaptation and heart rate variability in elite endurance athletes: opening the door to effective monitoring. *Sports Med* 2013;43:773–81.
- Buchheit M. Monitoring training status with HR measures: do all roads lead to Rome? *Front Physiol* 2014;5:73.
- Kiviniemi AM, Hautala AJ, Kinnunen H, Tulppo MP. Endurance training guided individually by daily heart rate variability measurements. *Eur J Appl Physiol* 2007;101:743–51.
- Altini M, Plews D. What is behind changes in resting heart rate and heart rate variability? A large-scale analysis of longitudinal measurements acquired in free-living. *Sensors* 2021;21:7932.
- Leys C et al. Detecting outliers: do not use standard deviation around the mean, use absolute deviation around the median. *J Exp Soc Psychol* 2013;49:764–6 (MAD × 1,4826).
- Documentación pública de Oura (Readiness contributors) y WHOOP (Recovery): solo para elegir qué componentes considerar; sus fórmulas son cerradas y no se imitan.
