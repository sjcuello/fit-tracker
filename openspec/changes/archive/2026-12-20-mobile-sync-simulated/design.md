## Decisiones

- **La función de envío no recibe la base**: abre `simulator.db` ella misma y verifica la fuente. Enviar lo medido exige escribir otro código, no pasar otro parámetro.
- **`adb reverse` por USB**: la API sigue publicada solo en loopback y el login de desarrollo no se expone a la red.
- **Encolar antes de usar la red**: sin conexión, los lotes ya quedan armados.
- **Un lote en vuelo al cerrar la app conserva su reserva de 5 minutos.** Liberarla al abrir sería más rápido, pero con envío en segundo plano habría dos envíos del mismo lote.
- **Compilación debug con el código incluido**: abre sin la Mac, usa Metro si está disponible y conserva la firma, así se instala encima sin perder datos. No es una versión para distribuir.
