## 1. Codec y guardado

- [x] 1.1 `goals.ts`: pedido para fijar y lectura de lo que manda la pulsera, con un test contra los bytes reales del 29/12
- [x] 1.2 La conexión permanente guarda los objetivos que llegan en `band.goals`

## 2. Pantalla

- [x] 2.1 Ajustes → Pulsera → Objetivos: valor actual o "Sin dato", campo con rango y Guardar

## 3. Verificación

- [x] 3.1 Typecheck, lint y tests
- [x] 3.2 Moto g84, 29/12 16:56: guardar 7777 pasos manda el pedido (sin respuesta, como se esperaba) y la pantalla lo muestra
- [x] 3.3 Santiago confirma en la pulsera un objetivo fijado desde la app: calorías 350 kcal (17:08). Los 7777 pasos no se pueden ver, porque la Band 10 no muestra ese objetivo
- [x] 3.4 Santiago fija sus objetivos finales desde la app y confirma cada uno en la pulsera (29/12)
