## Decisions

- **Cursor por tramo de 24 horas, del más viejo al más nuevo.** Un corte conserva lo leído y la próxima lectura sigue desde ahí. Con un solo cursor al final, un corte obligaría a empezar de nuevo.
- **Solapamiento de 2 horas.** Los últimos minutos pueden estar incompletos al leerlos. Releerlos no duplica: un minuto igual no cambia y uno distinto suma una revisión.
- **El sueño no frena los pasos.** Hoy la pulsera responde `144001`, sin significado confirmado. Se informa y se vuelve a pedir en la próxima lectura. Siempre se piden al menos los últimos 2 días, porque una noche puede completarse después.
- **Sin escanear.** Se conecta a la dirección guardada al vincular.

## Risks

- No se sabe cuánto guarda la pulsera: 7 días es un límite nuestro, sin medir.
- Un minuto ilegible se cuenta pero no se guarda, y solo se vuelve a pedir dentro del solapamiento.
- El bloqueo vale dentro de un proceso de JavaScript. Si el segundo plano corre en otro, hay que revisarlo.
