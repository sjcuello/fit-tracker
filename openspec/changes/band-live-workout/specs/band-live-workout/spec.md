## Purpose

Avisar en el teléfono, también con la pantalla bloqueada, el ejercicio que se hace con la pulsera: que empezó, con el tiempo corriendo, y su resumen cuando termina. La pulsera no informa el ejercicio en curso; solo avisa el inicio y el fin.

## ADDED Requirements

### Requirement: Ejercicio en curso
La pulsera avisa su estado de uso: "sin poner" al sacársela y "puesta" al ponérsela, y repite "puesta" al empezar un ejercicio. Con la conexión permanente activa, un "puesta" con la pulsera ya puesta MUST mostrar una notificación fija "Ejercicio en curso", con la hora de inicio y el tiempo transcurrido corriendo, también con la pantalla bloqueada y la app en segundo plano. El tiempo MUST correr aunque la app no se ejecute. Un "puesta" justo después de un "sin poner" MUST solo anotarse ("Pulsera: puesta, sin ejercicio"). Un "sin poner" MUST quitar el "Ejercicio en curso" si está a la vista, sin tocar un aviso de terminado. Otro valor MUST solo anotarse en el registro de Diagnóstico, sin notificación.

#### Scenario: Empieza un ejercicio con el teléfono bloqueado
- **WHEN** Santiago empieza "Otro" en la pulsera a las 16:20 con el teléfono bloqueado y la pantalla apagada
- **THEN** aparece "Ejercicio en curso · Desde las 16:20" con el tiempo corriendo, sin abrir la app

#### Scenario: Ponerse la pulsera sin ejercicio
- **WHEN** Santiago se saca la pulsera a las 18:03 y se la vuelve a poner a las 18:07, sin empezar un ejercicio
- **THEN** no aparece "Ejercicio en curso", y el registro dice que se la sacó y que se la puso

#### Scenario: Sacarse la pulsera con un "en curso" a la vista
- **WHEN** hay un "Ejercicio en curso" en el teléfono y Santiago se saca la pulsera
- **THEN** la notificación desaparece y el registro dice "ejercicio en curso quitado"

#### Scenario: Otro aviso de estado de uso
- **WHEN** la pulsera manda el aviso de estado de uso con un valor que no es el de inicio
- **THEN** el registro de Diagnóstico lo anota y no aparece ninguna notificación

### Requirement: Aviso de ejercicio terminado
Cuando la pulsera avisa que hay datos nuevos de actividad, y en cada lectura, la app MUST leer los entrenamientos y avisar los que terminaron en los últimos 15 minutos, del más viejo al más nuevo. El aviso MUST decir el tipo ("Otro terminado") y, en una línea, la duración, las kcal y la frecuencia cardíaca mínima–máxima. Lo que la pulsera no mande MUST decirse "sin dato", nunca 0; una frecuencia fuera de 1–254 no se muestra. El aviso MUST reemplazar a "Ejercicio en curso" y poder descartarse.

#### Scenario: Termina un ejercicio corto
- **WHEN** Santiago termina un ejercicio de 2 min 38 s con 9 kcal y FC entre 68 y 85
- **THEN** aparece "Otro terminado" con "2 min 38 s · 9 kcal · FC 68–85" en lugar de "Ejercicio en curso"

#### Scenario: Entrenamiento viejo
- **WHEN** la lectura encuentra un entrenamiento que terminó hace 20 minutos y no se avisó
- **THEN** no se avisa

#### Scenario: Sin permiso de notificaciones
- **WHEN** termina un ejercicio y Android no permite notificaciones a la app
- **THEN** el registro de Diagnóstico dice "Ejercicio terminado: sin permiso de notificaciones" y el entrenamiento queda sin marcar como avisado

### Requirement: Un aviso por entrenamiento
Cada entrenamiento terminado MUST avisarse una sola vez, aunque se lea de nuevo, se toque "Actualizar" o la app se cierre y se abra dentro de los 15 minutos. Lo avisado MUST recordarse en el teléfono.

#### Scenario: Lectura después del aviso
- **WHEN** a las 17:48 se avisó "Otro terminado" y a las 17:49 "Actualizar" lee el mismo entrenamiento
- **THEN** no aparece un segundo aviso

#### Scenario: La app se reinicia
- **WHEN** se fuerza el cierre de la app 5 minutos después del aviso y se abre de nuevo
- **THEN** la lectura al reconectar no vuelve a avisarlo

### Requirement: Un entrenamiento rechazado no corta la lectura
Si la pulsera rechaza los totales de un entrenamiento (por ejemplo, uno que todavía está en curso), la app MUST anotarlo en el registro de Diagnóstico, saltarlo y seguir con los demás; la lectura siguiente lo MUST volver a pedir. Un tiempo vencido o la conexión caída MUST cortar la lectura de entrenamientos sin afectar lo ya guardado.

#### Scenario: Ejercicio en curso durante una lectura
- **WHEN** la pulsera lista los entrenamientos 3 y 4 y rechaza los totales del 4, que está en curso
- **THEN** el registro dice "Entrenamiento 4 sin leer", el 3 se guarda, y al terminar el ejercicio una lectura guarda y avisa el 4

### Requirement: Solo escucha
El aviso de ejercicio MUST usar solo lo que la pulsera manda por su cuenta y las lecturas de entrenamientos; no MUST escribir nada nuevo en la pulsera.

#### Scenario: Un ejercicio completo
- **WHEN** se hace un ejercicio de principio a fin con la conexión permanente
- **THEN** la app no manda a la pulsera ningún comando distinto de los de una lectura normal
