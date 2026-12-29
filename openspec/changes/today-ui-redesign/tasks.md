## 1. Hoy

- [x] 1.1 `Screen` con `aside` a la derecha del título y `scrollRef`; `useLinkText` compartido con la tarjeta de Ajustes
- [x] 1.2 Encabezado: "● Conectada" y ⟳ junto al título; una línea de estado con el último dato, lo pendiente y "Enviar"; la batería solo si está baja
- [x] 1.3 Seis casillas que bajan a su grupo
- [x] 1.4 Grupos Actividad (pasos, calorías, ejercicios del día), Sueño y Corazón y estrés; números de tamaño normal
- [x] 1.5 Ejercicios del día leídos con `readWorkouts`; tocar uno abre Ejercicio
- [x] 1.6 "Por hora" plegada, con el texto de lo guardado adentro
- [x] 1.7 La lectura automática no marca error cuando la conexión permanente está reconectando (lee al conectarse). La pantalla no se recarga sola al terminar esa lectura: se ve al deslizar o al volver (`ponytail:`)
- [x] 1.8 "Sueño · anoche" solo en el día de hoy

## 2. Verificación

- [x] 2.1 typecheck, `pnpm lint` y `pnpm test` limpios
- [x] 2.2 Moto g84 (29/12, 15:42–15:45):
  - Hoy con datos;
  - la casilla SpO2 baja a Corazón y estrés;
  - "Por hora" se abre;
  - "Otro" abre Ejercicio;
  - el lunes 28 abierto desde Historial;
  - Datos simulados con el día vacío;
  - sin el error rojo al abrir.
- [ ] 2.3 TalkBack: casillas ("pasos: 302", "Va al detalle") y "Actualizar"
- [ ] 2.4 Batería baja en Hoy (no probado: la pulsera está al 55 %)
