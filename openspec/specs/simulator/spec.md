# simulator Specification

## Purpose
Desarrollar y probar sin pulsera, sin que un dato inventado pueda pasar por medido.

## Requirements

### Requirement: Reproducible

El simulador SHALL generar los mismos datos para la misma semilla y fecha, y MUST NOT generar datos posteriores a su reloj.

#### Scenario: Segunda carga
- **WHEN** se carga la misma semilla más tarde
- **THEN** se agregan los minutos nuevos y los anteriores no cambian

### Requirement: Origen visible

El sistema MUST guardar todo dato simulado con la fuente `simulator`.

#### Scenario: Serie de la pulsera
- **WHEN** se consulta la serie de la fuente `huawei_history`
- **THEN** no aparece ningún dato simulado

### Requirement: Solo local

El comando MUST enviar datos únicamente a la API de la propia máquina.

#### Scenario: API apagada
- **WHEN** la API local no responde
- **THEN** el comando falla con un mensaje y no guarda nada

### Requirement: Datos incompletos

El simulador SHALL incluir huecos sin muestras, noches sin registro y firmware sin HRV.

#### Scenario: Pulsera cargando
- **WHEN** la pulsera simulada no está en la muñeca
- **THEN** esos minutos no existen, en vez de valer 0
