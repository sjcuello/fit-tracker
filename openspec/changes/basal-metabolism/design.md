## Contexto

Las calorías de la pulsera se verificaron contra su pantalla (`DEVICE_CAPABILITIES.md`, 20/12), pero no se probó si incluyen el basal. Se toman como de actividad por el orden de magnitud (208 kcal en un día casi completo) y porque alimentan el anillo de movimiento. Es una inferencia, no una prueba física: si apareciera un total en la pulsera o en Huawei Health para comparar, se anota en `DEVICE_CAPABILITIES.md`.

## Decisiones

- **Fórmula**: Mifflin-St Jeor, 10 × kg + 6,25 × cm − 5 × edad + 5 (hombre) o − 161 (mujer). Es la que la Academy of Nutrition and Dietetics considera más precisa en adultos sanos; el error individual ronda ±10 %. Por eso se redondea a decenas y se escribe "unas".
- **Basal del día**: para hoy, proporcional a las horas ya pasadas (`until − from`); para un día pasado, el día entero. La actividad es la de la pulsera tal como está.
- **Edad**: año actual − año de nacimiento, igual que en las zonas de FC.
- **Perfil en el teléfono**: la clave `birthYear` pasa a `profile` con los cuatro datos; quien solo necesita la edad lee `birthYear` de ahí. Al abrir la app con sesión se lee el perfil de la API (sin borrar el guardado), así un cambio de peso hecho en la web llega sin abrir Yo y los teléfonos que tenían solo `birthYear` se completan solos.
- **Sin datos de la pulsera**: si el día no tiene calorías, no hay total (la actividad está ausente, no es cero).
