## ADDED Requirements

### Requirement: Gasto total estimado en Hoy

Con altura, peso, año de nacimiento y sexo cargados en el perfil, la tarjeta de Calorías de Hoy MUST mostrar, debajo de las kcal de la pulsera, el gasto total estimado: el metabolismo basal de Mifflin-St Jeor de las horas ya pasadas del día (el día entero si ya terminó) más las kcal de la pulsera, redondeado a decenas y presentado como estimación. Si falta alguno de los cuatro datos o el día no tiene calorías de la pulsera, MUST NOT mostrar un total. El ⓘ de Calorías MUST explicar el cálculo, su margen de error y, si falta algún dato, cuál.

#### Scenario: Perfil completo
- **WHEN** el perfil tiene 175 cm, 80 kg, nacimiento en 1994 y sexo hombre, y la pulsera lleva 208 kcal a las 12:00
- **THEN** la tarjeta dice que el gasto total estimado hasta ahora ronda las 1.080 kcal (870 de basal más 208 de actividad)

#### Scenario: Falta el peso
- **WHEN** el perfil no tiene peso
- **THEN** la tarjeta muestra solo las kcal de la pulsera y el ⓘ dice que para estimar el total hace falta cargar el peso en Yo

#### Scenario: Día sin calorías
- **WHEN** el día no tiene calorías de la pulsera
- **THEN** no se muestra ningún total, aunque el perfil esté completo
