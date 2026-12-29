## 1. Historial

- [x] 1.1 `Tiles` pasa de `DayScreen.tsx` a `ui.tsx`, con una tercera línea opcional y `onPress` por casilla
- [x] 1.2 Resumen: casillas de pasos, calorías y sueño; promedios de pasos y calorías solo con días terminados
- [x] 1.3 Gráfico de pasos por día: gris sin datos, hoy más claro, días en Semana y fechas extremas en Mes
- [x] 1.4 Días en dos líneas con unidades; "Hoy, en curso" y "FC incompleta" en el título; sin leyenda ni "!"
- [x] 1.5 Días sin datos al principio del período en una línea con sus fechas; el gráfico arranca en el primer día con datos
- [x] 1.6 Entrenamientos como fila "Ver en Ejercicio"

## 2. Verificación

- [x] 2.1 typecheck y lint limpios
- [x] 2.2 Moto g84 (29/12, 16:12–16:14):
  - Semana: 4.089 pasos de 6 de 6 días y 225 kcal, que coinciden con la suma a mano de los 6 días terminados;
  - Mes: "30 de noviembre a 18 de diciembre: sin datos" y un gráfico que arranca el 19;
  - el domingo 20 se abre en Hoy;
  - Hoy sigue mostrando sus casillas.
- [ ] 2.3 TalkBack: el gráfico y las filas
