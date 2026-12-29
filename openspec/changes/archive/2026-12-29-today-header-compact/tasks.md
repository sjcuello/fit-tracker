## 1. Encabezado

- [x] 1.1 `DayPicker.tsx`: fecha con calendario del mes y tira de la semana que se desliza, armada ya en la semana elegida (en Android, `scrollTo` antes del layout no hace nada)
- [x] 1.2 Sin los botones ‹ y › a los lados de la fecha; ⟳ sin fondo; resultado de "Actualizar" como aviso breve

## 2. Objetivos

- [x] 2.1 Donas de calorías y pasos; ejercicio y de pie fuera de Hoy

## 3. Verificación

- [x] 3.1 Typecheck, lint y tests
- [x] 3.2 Moto g84 (29/12 17:50):
  - abre en la semana actual con el 29 marcado;
  - deslizar y tocar el 25 muestra el viernes 25;
  - el calendario apaga los días antes del 19 y después del 29;
  - las donas muestran 36 de 321 kcal y 404 de 5.000 pasos.
- [x] 3.3 Aviso después de "Actualizar" a mano: se vio "Envío: 1 lote confirmado" (17:52). El aviso de la lectura dura hasta que lo reemplaza el del envío
- [ ] 3.4 TalkBack en la tira, el calendario y las donas
