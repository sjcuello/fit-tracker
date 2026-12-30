## 1. Investigación

- [x] 1.1 Causa del "sin conexión", el aviso de conectar el teléfono y la música: conexión de ~1 min cada 15 min; la pulsera declara `0x01/0x35` y `0x25` (`02`, `0e`) (2026-12-29)
- [x] 1.2 Clima: se manda cada 30 min dentro de una lectura; no tras vincular
- [x] 1.3 Santiago decide (2026-12-29): prototipo de conexión permanente para medir antes de decidir

## 2. Prototipo de conexión permanente

- [x] 2.1 Servicio en primer plano `connectedDevice` (`BandLinkService.kt`) con notificación fija; `startKeepAlive`/`stopKeepAlive` en el módulo nativo
- [x] 2.2 `startHolding`/`stopHolding` en `band.ts`: conecta, autentica, manda `0x01/0x35`, el clima si toca, contesta lo que pide la pulsera, espera el corte y reconecta a los 30 s. Diagnóstico → "Conexión permanente (prueba)"
- [x] 2.3 typecheck y lint; instalado en el moto g84
- [x] 2.3b Respuestas como Gadgetbridge: con solo el OK, la pulsera repitió en 9 min 3.342 pedidos de música (`25/01`) y 2.032 de clima (`0f/04`); contestando "no suena nada" (`25/02`) y el clima completo, como mucho una vez por minuto cada uno, en 3 min no repitió ninguno (2026-12-29 10:36 y 10:47)
- [x] 2.4 Con la app en pantalla: la pulsera muestra "conectado" y deja de pedir el teléfono. 10:36: conectada 9 min; en el panel rápido de la pulsera se ve un ícono de teléfono junto a la batería. Santiago lo confirmó: con la conexión sostenida ~1 min el teléfono deja de verse tachado (2026-12-29)
- [x] 2.4b (Resuelto en 2.4d–2.4f.) Música (2026-12-29 11:21–11:50, Spotify sonando): "siguiente" (botón 4) y el volumen llegan y funcionan en el teléfono; play/pausa no, porque la pulsera cree que no suena nada y manda siempre "play" (botón 1). La pulsera rechaza con `7f:000186a4` (100004) cada estado `25/02` y cada OK a `25/03`, con tema y artista vacíos o con texto, con el OK cifrado igual que el botón. Tras cada botón muestra "Conectando…" y el cartel de abrir Salud de Huawei. En Gadgetbridge 100004 es la respuesta a un formato que la pulsera no espera; la Band 10 declara `25/0e`, que Gadgetbridge no implementa: probablemente usa un formato de música más nuevo, sin documentar. `blocked/unverified`
- [x] 2.4c (Tenido en cuenta en ADR 0014: cronómetro y estado de la música con temporizadores nativos; la reconexión la despierta la tarea de 15 min.) Hallazgo: con la app en segundo plano los temporizadores de JS se congelan (un `setTimeout` de 100 ms corrió 4 min 36 s tarde, 11:34:44 → 11:39:20). Los mensajes de la pulsera sí se atienden al momento. Afecta la reconexión a los 30 s (`setTimeout`): verificarlo en 2.5
- [x] 2.4d Pedidos de música repetidos: en 9 min con la conexión sostenida (2026-12-29 13:05–13:14) la pulsera mandó `25/01` 4.974 veces (~9 por segundo). Causa: solo mandábamos `0x01/0x35`; ~25 s después de conectar la pulsera pedía un permiso (`01/38`) y desde ahí rechazaba todo con 100004, también el estado de la música, y volvía a preguntar. Arreglo: la configuración de Gadgetbridge (`setupDevice`: hora, cuenta, acuerdos, estado de configuración y de conexión) en cada conexión, como hace Gadgetbridge. Verificado 13:19 y 13:23: la pulsera la acepta, no pide el permiso, 0 pedidos de música en 2 min, y una lectura de entrenamientos al minuto funciona. Nuevo: `1a/03` `01:01` (servicio de cuenta, sin implementar en Gadgetbridge) 3 veces cada 10 s y para
- [x] 2.4e Música con la pulsera ya sin rechazos (2026-12-29 13:28–13:30, Santiago): play/pausa, siguiente y volumen funcionan; la pulsera acepta cada estado (`7f:000186a0`). Quedan: "Conectando…" en la pulsera al tocar (funciona igual) y el ícono de play/pausa a veces desfasado
- [x] 2.4f Desfase de play/pausa: la pulsera solo se enteraba al preguntar o al tocar. Ahora, con la conexión sostenida, `AudioPlaybackCallback` (sin permisos) avisa cuando la música empieza o para en el teléfono y se le manda el estado; se mira 1 s después con un temporizador nativo porque `isMusicActive` tarda (la pausa se desvanece). Verificado 13:47: pausa y play de Spotify desde el teléfono → "paró" y "suena". Santiago confirmó que el ícono de play/pausa de la pulsera cambia solo al pausar o reanudar desde el teléfono. El ícono del teléfono en la pulsera se puso azul con la música sonando (significado sin confirmar)
- [ ] 2.4g "Conectando…" al tocar un botón: sin título de tema (haría falta acceso a notificaciones); sin investigar
- [ ] 2.5 Con la app en segundo plano y la pantalla apagada, unas horas: sigue conectada, reconecta sola tras alejarse, y el temporizador de reconexión corre
- [ ] 2.6 Batería del teléfono (desenchufado) y de la pulsera, antes y después
- [ ] 2.7 Con la app cerrada desde recientes: qué pasa con la conexión
- [x] 2.8 Decidido por Santiago (2026-12-29): queda, por defecto, con un interruptor en Ajustes para volver a la conexión por lectura (ADR 0014). 2.5–2.7 se miden con la versión real (sección 4)

## 3. Clima tras vincular (aprobado por Santiago el 30/12)

- [x] 3.1 Mandar el clima al final de "Vincular la pulsera". `bindBand` olvida el último envío (`forgetWeatherPush`) antes de soltar la pulsera, así la primera lectura que sigue lo manda aunque el último envío sea reciente (si el clima está encendido). `blocked/unverified` en el teléfono: se ve al vincular la pulsera de Meli (`band-setup-ux` 3.2), buscando "Clima enviado" en el registro después de "Vincular la pulsera"

## 4. Conexión permanente por defecto (ADR 0014)

- [x] 4.1 ADR 0014: conexión permanente por defecto, interruptor en Ajustes, lecturas por la misma conexión
- [x] 4.2 Lecturas por la conexión abierta: la tarea de 15 min y "Actualizar" leen por ella (`readHeld`, una a la vez); si está reconectando, la despiertan y la conexión lee al volver. Cada (re)conexión lee lo pendiente, con el clima si toca. El fin de un ejercicio (`07/0f`) dispara una lectura completa, y toda lectura avisa los entrenamientos terminados en los últimos 15 min (también en el modo por lectura)
- [x] 4.3 `withBand` pausa la conexión permanente y la reanuda al terminar: vincular, configurar, calibrar y diagnóstico no chocan con ella; después de vincular arranca sola
- [x] 4.4 Arranca al abrir la app y al volver a ella si está encendida, hay pulsera vinculada y permiso de Bluetooth; un solo arranque a la vez (abrir la app disparaba dos y el segundo fallaba con "ya se está usando", visto 13:56)
- [x] 4.5 Interruptor "Conexión permanente con la pulsera" en Ajustes → Sincronización, encendido por defecto; se quita el botón de prueba de Diagnóstico; la notificación dice "Conectada a la pulsera · Música, clima y ejercicio en curso"
- [x] 4.6 Se quita el registro de diagnóstico "Pulsera envió…" (cumplió en band-live-workout)
- [x] 4.7 typecheck, lint y `pnpm test` (281 tests, 0 fallas); instalado en el moto g84. Verificado 13:56: al abrir la app la conexión arranca sola, la pulsera acepta la configuración y la lectura al conectar trae estrés y entrenamientos
- [x] 4.8 Verificado en el moto g84 (2026-12-29 14:41–14:44): al reabrir la app arranca una sola vez; el interruptor apaga (se va la notificación, "Apagada…") y enciende (reconecta y lee); "Actualizar" lee por la conexión abierta en ~4 s, sin "ya se está usando", y envía (1 lote confirmado)
- [ ] 4.8b Sin probar: que vincular, configurar, calibrar o "Reconectar y leer" de Diagnóstico pausen la conexión y la reanuden
- [ ] 4.9 Prueba larga con la versión real: 2.5 (segundo plano, pantalla apagada, reconexión), 2.6 (batería desenchufado) y 2.7 (cerrar desde recientes)

