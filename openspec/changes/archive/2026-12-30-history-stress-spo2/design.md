## Decisiones

- **Promedios ponderados**: el promedio de un día, de una semana o del período es la suma de las mediciones sobre su cantidad, nunca el promedio de los promedios diarios. Por eso `readHours` agrega `sum(stress)` y `sum(spo2)` por hora.
- **Estrés en barras desde 0**: la escala de la pulsera va de 1 a 99 y un valor absoluto se lee bien desde 0.
- **SpO2 en rango**: un promedio diario de SpO2 casi no varía (96–98 %), y lo que interesa son las bajas. Cada columna va de la mínima a la máxima, con la escala entre la mínima y la máxima del período (con un punto de margen), como el gráfico de SpO2 de Hoy. Se dibuja con el mismo `ByDay`, que acepta un valor bajo opcional por columna.
- **Hoy en los gráficos**: entra, más claro, como en pasos. Un promedio no se arrastra hacia abajo por un día a medias como un total.
- **Sin datos**: un día o una semana sin mediciones se ve gris, nunca como 0. La SpO2 es `experimental` en `DEVICE_CAPABILITIES.md`; Historial muestra lo mismo que Hoy.
