# app-health-connect Specification

## Purpose

Exportar a Health Connect, en una sola dirección y solo con el consentimiento de la persona, los datos que la Band 10 de este teléfono midió (entrenamientos, actividad del día, FC, SpO₂ y sueño), para que Google Health y otras apps que lean Health Connect los muestren, sin duplicar, sin inventar ceros y con la opción de quitarlos.

## Requirements

### Requirement: Apagado por defecto y consentimiento informado

La exportación a Health Connect MUST empezar apagada en toda instalación y MUST NOT escribir nada hasta que la persona la encienda y confirme. Al encender, la app MUST mostrar un diálogo que diga en lenguaje común:
- que los datos de la pulsera se copian a Health Connect, en este teléfono;
- que las apps que la persona autorice en Health Connect (por ejemplo Google Health o Strava), y el backup de Health Connect si está activado, pueden copiarlos a sus nubes y fuera del control de esta app;
- que apagar la exportación no borra lo ya copiado, y que "Quitar de Health Connect" borra solo lo que escribió esta app, no las copias que otras apps ya tomaron.

El diálogo MUST tener "Activar" y "Cancelar". Cancelar MUST dejar la exportación apagada sin pedir permisos.

#### Scenario: Instalación nueva
- **WHEN** Santiago abre por primera vez la pantalla de Health Connect
- **THEN** el interruptor está apagado y Health Connect no tiene ningún dato de esta app

#### Scenario: Activar y cancelar
- **WHEN** Santiago enciende el interruptor y toca "Cancelar" en el diálogo
- **THEN** el interruptor vuelve a apagado, no aparece la pantalla de permisos de Android y no se escribe nada

#### Scenario: Texto del diálogo
- **WHEN** aparece el diálogo de activación
- **THEN** dice que otras apps autorizadas pueden subir los datos a sus nubes y que apagar no borra lo ya copiado

### Requirement: Permisos de Android por tipo de dato

Después de "Activar", la app MUST pedir con la pantalla de permisos de Health Connect solo los permisos de escritura de los tipos que exporta la iteración vigente. La app MUST NOT pedir permisos de lectura. Con permisos parciales, MUST escribir solo los tipos permitidos y la pantalla MUST listar los tipos sin permiso, con un acceso para volver a pedirlos. Si la persona no concede ninguno, el interruptor MUST volver a apagado. Antes de cada escritura la app MUST comprobar los permisos, porque la persona puede quitarlos en cualquier momento desde el sistema. Health Connect MUST poder mostrar la política de privacidad de la app desde su pantalla de permisos.

#### Scenario: Permiso completo
- **WHEN** Santiago concede todos los permisos pedidos
- **THEN** el interruptor queda encendido y empieza el envío del historial

#### Scenario: Permiso parcial
- **WHEN** Santiago concede ejercicio pero no frecuencia cardíaca
- **THEN** se escriben las sesiones y las kcal y distancia, no se escribe FC, y la pantalla dice "Sin permiso: frecuencia cardíaca" con "Pedir permisos"

#### Scenario: Android ya no pregunta
- **WHEN** Santiago negó la FC una vez y toca "Pedir permisos"
- **THEN** la pantalla de permisos no aparece, la app no queda esperando y el acceso pasa a "Abrir Health Connect" con la indicación de entrar a los permisos de Fit Tracker; al volver con la FC concedida, "Sin permiso" desaparece

#### Scenario: Permiso quitado desde el sistema
- **WHEN** Santiago quita todos los permisos desde los ajustes de Health Connect y la pulsera se lee
- **THEN** la lectura termina bien, no se escribe nada en Health Connect y la pantalla dice que falta el permiso, con "Pedir permisos"

#### Scenario: Política de privacidad
- **WHEN** en la pantalla de permisos de Health Connect se toca el enlace de la política de privacidad
- **THEN** se abre la app con el texto que explica qué datos se copian y adónde pueden ir

### Requirement: Health Connect no disponible

Si Health Connect no está disponible en el teléfono o necesita una actualización, el interruptor MUST quedar deshabilitado con el motivo y, si se puede actualizar, con un acceso para hacerlo. La lectura de la pulsera MUST seguir igual.

#### Scenario: Necesita actualización
- **WHEN** el sistema dice que Health Connect necesita actualizarse
- **THEN** el interruptor está deshabilitado, dice "Health Connect necesita actualizarse" y ofrece abrir la actualización

### Requirement: Solo lo medido por la pulsera de este teléfono

La app MUST escribir en Health Connect solo los datos guardados en este teléfono con fuente `huawei_history`, leídos de la pulsera vinculada. MUST NOT escribir datos con fuente `simulator`, ni datos bajados del servidor, ni datos de otra cuenta. Cada registro MUST llevar como dispositivo de origen una pulsera (fabricante Huawei, modelo Band 10) y el método de grabación de un dispositivo, no el de entrada manual.

#### Scenario: Datos simulados
- **WHEN** el teléfono tiene días simulados y la exportación está encendida
- **THEN** Health Connect no recibe ningún dato de esos días

#### Scenario: Datos de otra persona
- **WHEN** Santiago tiene la exportación encendida en su teléfono y Meli sube sus datos a la API
- **THEN** el Health Connect de Santiago no recibe nada de Meli, porque la app solo exporta lo que leyó la pulsera de ese teléfono

#### Scenario: Origen visible
- **WHEN** Santiago abre una sesión exportada en Health Connect
- **THEN** figura como escrita por esta app y medida por una pulsera Huawei Band 10

### Requirement: Entrenamiento como sesión de ejercicio (iteración 1)

Cada entrenamiento guardado MUST escribirse como una sesión de ejercicio con:
- inicio y fin del entrenamiento (UTC, con el desfase de `America/Argentina/Cordoba` en ese instante);
- el tipo que corresponda;
- como título, el nombre en español que muestra la app.

Junto a la sesión, en la misma ventana, MUST escribirse:
- la FC por minuto guardada dentro de la ventana, en lpm, medida (`measured`), una muestra por minuto que haya;
- las kcal activas del entrenamiento (`calories_raw`, kcal, estimación del dispositivo `device_estimate`);
- la distancia (`distance_raw`, metros, `device_estimate`).

Los pasos del entrenamiento MUST NOT escribirse por separado. Los entrenamientos tienen capacidad `experimental` en `docs/DEVICE_CAPABILITIES.md`, así que esta exportación queda detrás del interruptor y hereda ese estado.

#### Scenario: Levantamiento de pesas
- **WHEN** la pulsera registró un entrenamiento de tipo 140 de 13:42:12 a 14:00:47, con 50 kcal, distancia 0 y FC por minuto entre 65 y 78
- **THEN** Health Connect tiene una sesión de entrenamiento de fuerza titulada "Levantamiento de pesas" de 13:42:12 a 14:00:47, 50 kcal activas, 0 m y las muestras de FC de cada minuto

#### Scenario: Caminata con distancia
- **WHEN** la pulsera registró una caminata (tipo 2) con 110 m
- **THEN** Health Connect tiene una sesión de caminata titulada "Caminata al aire libre" con 110 m en su ventana

### Requirement: Tipo de actividad y nombre

El código de actividad Huawei MUST convertirse al tipo de ejercicio de Health Connect con una tabla fija:
- 2 → caminata y 140 → entrenamiento de fuerza (comprobados en la Band 10);
- los demás, según la tabla de Gadgetbridge.

Un código sin tipo equivalente, desconocido o ausente MUST escribirse como "otro entrenamiento", y el título MUST conservar el nombre que muestra la app ("Pádel", "Tipo desconocido (código N)", "Tipo sin dato"). La app MUST NOT adivinar un tipo.

#### Scenario: Código sin equivalente
- **WHEN** un entrenamiento tiene el código 224 (pádel)
- **THEN** se escribe como "otro entrenamiento" con el título "Pádel"

#### Scenario: Código desconocido
- **WHEN** un entrenamiento tiene el código 250, que no está en la tabla
- **THEN** se escribe como "otro entrenamiento" con el título "Tipo desconocido (código 250)"

#### Scenario: Sin código
- **WHEN** un entrenamiento llegó sin código de actividad
- **THEN** se escribe como "otro entrenamiento" con el título "Tipo sin dato"

### Requirement: Ausente nunca se escribe como 0

Un valor que la pulsera no mandó MUST NOT escribirse. No se escribe el registro de esa métrica, nunca un 0 ni un valor interpolado. Un 0 que la pulsera sí mandó con la pulsera puesta MUST escribirse tal cual. Un minuto sin FC MUST NOT tener muestra.

#### Scenario: Entrenamiento sin kcal
- **WHEN** un entrenamiento llegó sin calorías
- **THEN** la sesión se escribe sin registro de kcal, y Health Connect no muestra 0 kcal para ella

#### Scenario: Minuto sin FC
- **WHEN** en un entrenamiento de 19 minutos hay FC en 18
- **THEN** se escriben 18 muestras de FC y ninguna para el minuto que falta

### Requirement: Escritura idempotente con revisiones

Cada registro exportado MUST llevar un identificador estable derivado de la pulsera, el tipo de dato y el inicio del dato, y una versión que crece cuando el dato cambia. Volver a enviar el mismo dato con la misma versión MUST NOT crear un duplicado ni cambiar nada. Un dato corregido por la pulsera MUST reemplazar al anterior. Una versión anterior MUST NOT pisar a una más nueva. Un envío cuya respuesta se perdió MUST poder repetirse sin duplicar.

#### Scenario: Dos lecturas seguidas
- **WHEN** la pulsera se lee dos veces sin entrenamientos nuevos
- **THEN** Health Connect tiene la misma cantidad de sesiones que después de la primera lectura

#### Scenario: La pulsera corrige un entrenamiento
- **WHEN** la pulsera vuelve a mandar un entrenamiento ya exportado con otro fin
- **THEN** Health Connect tiene una sola sesión para ese entrenamiento, con el fin nuevo

#### Scenario: Respuesta perdida
- **WHEN** la app se cierra en medio de un envío y en la lectura siguiente se reenvía la misma tanda
- **THEN** no aparece ningún registro duplicado

### Requirement: Historial completo en tandas

Al encender la exportación, al conceder un permiso nuevo y al entrar una iteración nueva, la app MUST enviar todo el historial guardado de los tipos permitidos, del más viejo al más nuevo:
- en tandas de hasta 1000 registros por llamada;
- avanzando el progreso solo después de cada tanda aceptada.

Si Health Connect limita las llamadas o la app se cierra, el envío MUST seguir desde la última tanda aceptada en la próxima lectura, sin reenviar lo aceptado. La pantalla MUST mostrar el avance mientras dure.

#### Scenario: Historial de varios meses
- **WHEN** Santiago enciende la exportación con 1.200 registros guardados
- **THEN** se envían en dos tandas (1000 y 200) y la pantalla dice "Enviando historial" con el avance hasta terminar

#### Scenario: Límite de llamadas
- **WHEN** Health Connect rechaza una tanda por límite de llamadas
- **THEN** se detiene sin perder lo aceptado, la pantalla dice que sigue en la próxima lectura y la próxima lectura continúa desde esa tanda

### Requirement: Escritura después de cada lectura

Con la exportación encendida y permisos, después de cada lectura de la pulsera que guarde datos (al tocar "Actualizar", en la conexión permanente y en la lectura en segundo plano) la app MUST escribir en Health Connect lo nuevo o lo cambiado desde el último envío aceptado. Un error de Health Connect MUST NOT hacer fallar la lectura de la pulsera ni el envío al servidor.

#### Scenario: Entrenamiento nuevo en segundo plano
- **WHEN** Santiago termina un entrenamiento y la app lo lee en segundo plano con la pantalla apagada
- **THEN** la sesión aparece en Health Connect sin abrir la app

#### Scenario: Health Connect falla
- **WHEN** Health Connect da un error durante la escritura
- **THEN** la lectura de la pulsera queda bien, los datos se suben al servidor como siempre y la pantalla de Health Connect muestra el error

### Requirement: Estado y errores en el lugar

La pantalla de Health Connect MUST mostrar en una línea:
- la hora del último envío aceptado y cuántos registros escribió, o
- "falló" con la causa en lenguaje común y "Reintentar".

Un registro que Health Connect rechace (por ejemplo, una sesión que se superpone con otra) MUST NOT frenar el resto. MUST quedar contado como rechazado en la pantalla, con el detalle en el registro de Diagnóstico. El error crudo MUST quedar en Diagnóstico y no en la pantalla.

#### Scenario: Envío bien
- **WHEN** termina un envío aceptado a las 14:30 con 12 registros
- **THEN** la pantalla dice "hoy 14:30 · 12 registros"

#### Scenario: Una sesión rechazada
- **WHEN** Health Connect rechaza una de cinco sesiones
- **THEN** las otras cuatro se escriben, la pantalla dice "1 rechazado" y Diagnóstico tiene el motivo

### Requirement: Quitar de Health Connect

La pantalla MUST ofrecer "Quitar de Health Connect", que borra de Health Connect todos los registros que escribió esta app y nada de otras apps. MUST pedir confirmación diciendo que las copias que otras apps ya tomaron no se borran. Después de quitar, la exportación MUST quedar apagada y el progreso MUST volver a cero, de modo que encenderla de nuevo vuelva a enviar todo el historial. Los datos guardados en el teléfono y en el servidor MUST NOT cambiar.

#### Scenario: Quitar
- **WHEN** Santiago toca "Quitar de Health Connect" y confirma
- **THEN** Health Connect ya no tiene registros de esta app, el interruptor queda apagado y la app sigue mostrando los mismos entrenamientos

#### Scenario: Datos de otras apps
- **WHEN** Health Connect tiene también pasos de otra app y Santiago quita los datos de esta
- **THEN** los pasos de la otra app siguen en Health Connect

### Requirement: Solo escribir

La app MUST NOT leer datos de Health Connect ni volver a escribir en Health Connect algo que vino de ahí.

#### Scenario: Datos de otra app en Health Connect
- **WHEN** Health Connect tiene entrenamientos de otra app
- **THEN** la app de la pulsera no los muestra ni los sube al servidor

### Requirement: Actividad del día sin doble conteo (iteración 2)

La app MUST escribir la actividad de todo el día en tramos de 15 min, a partir de los registros por minuto:
- pasos (medidos, sumando los deltas por minuto, nunca un acumulado);
- kcal activas (las calorías por minuto vienen en cal y se pasan a kcal, `device_estimate`);
- distancia en metros (`device_estimate`; la suma por minuto da 3 % más que el total del día de la pulsera, ver `DEVICE_CAPABILITIES.md`).

Un tramo sin ningún minuto con dato MUST NOT escribirse. Un tramo de 0 pasos MUST NOT tener registro de pasos, porque Health Connect no acepta un registro de pasos con 0; un 0 medido de kcal o de distancia sí se escribe. Desde esta iteración, kcal y distancia MUST salir solo de los tramos del día. Las kcal y la distancia por entrenamiento de la iteración 1 MUST quitarse de Health Connect, para que el total del día no cuente dos veces los minutos del entrenamiento.

#### Scenario: Pasos de un día
- **WHEN** la pulsera registró 5.570 pasos en el día
- **THEN** los pasos de ese día en Health Connect, de esta app, suman 5.570

#### Scenario: Paso de iteración 1 a 2
- **WHEN** entra la iteración 2 con entrenamientos ya exportados con sus kcal
- **THEN** las kcal del día en Health Connect son la suma de los tramos, sin sumar aparte las del entrenamiento

#### Scenario: Pulsera sin poner
- **WHEN** entre las 20:00 y las 21:00 la pulsera estuvo cargando y no hay minutos guardados
- **THEN** no hay registros de pasos, kcal ni distancia de esta app en esa hora

### Requirement: FC y SpO₂ del día (iteración 3)

La app MUST escribir la FC de todo el día en tramos de una hora, con una muestra por minuto que tenga FC (lpm, medida). MUST escribir cada medición de SpO₂ guardada como una medición puntual (%, medida). Desde esta iteración, la FC por entrenamiento de la iteración 1 MUST quitarse de Health Connect, para no repetir muestras.

#### Scenario: Hora con FC
- **WHEN** en una hora hay FC en 40 minutos
- **THEN** Health Connect tiene para esa hora 40 muestras de FC de esta app, una por minuto

#### Scenario: SpO₂ de la tarde
- **WHEN** la pulsera midió 97 % a las 15:51
- **THEN** Health Connect tiene una medición de 97 % a las 15:51

### Requirement: Sueño con etapas (iteración 4)

Cada noche guardada MUST escribirse como una sesión de sueño:
- con su inicio y fin, en la zona horaria guardada de la noche;
- con sus tramos: liviano → sueño ligero, profundo → sueño profundo, REM → REM, despierto → despierto, siesta → durmiendo, desconocido → desconocido;
- con los tramos recortados al inicio y fin de la noche: Health Connect rechaza tramos fuera de la sesión, y la pulsera agrega el rato despierto antes de dormirse.

Una noche corregida por la pulsera MUST reemplazar a la anterior.

#### Scenario: Una noche
- **WHEN** la pulsera registró una noche con 24 tramos
- **THEN** Health Connect tiene una sesión de sueño con esos 24 tramos y sus mismos inicios y fines

#### Scenario: Despierto antes de dormirse
- **WHEN** la pulsera registró una noche de 00:50 a 09:03 con un tramo despierto de 00:42 a 00:50
- **THEN** Health Connect tiene la sesión de 00:50 a 09:03 sin ese tramo

#### Scenario: Noche corregida
- **WHEN** la pulsera vuelve a mandar una noche ya exportada con un tramo más
- **THEN** Health Connect tiene una sola sesión para esa noche, con el tramo nuevo

### Requirement: Métricas que no se escriben

La app MUST NOT escribir en Health Connect:
- el estrés, porque Health Connect no tiene tipo;
- la HRV de la noche, porque no es un RMSSD propio;
- la respiración nocturna (`experimental`);
- la FC en reposo, que no tiene fila `supported` en `DEVICE_CAPABILITIES.md`;
- el puntaje de sueño, porque no hay tipo;
- el metabolismo basal o el gasto total estimado, porque son cálculos de la app y no mediciones.

Para escribir cualquiera de estas hace falta un change nuevo con su evidencia.

#### Scenario: Noche con HRV y respiración
- **WHEN** una noche exportada trae HRV y respiración en su resumen
- **THEN** Health Connect recibe la sesión de sueño y sus etapas, pero ni HRV ni respiración de esta app
