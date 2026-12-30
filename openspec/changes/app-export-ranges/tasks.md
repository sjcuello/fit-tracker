## 0. Decisiones

- [x] 0.1 Santiago responde las preguntas abiertas del proposal (30/12: sí a las opciones por defecto; la idea es llevar la carpeta a un asistente, así que se suman `leeme.txt` y el período en cada nombre)

## 1. Datos (`packages/storage`)

- [x] 1.1 Resumen por día como función pura (`day-summary.ts`, sacada de `loadDays` de `History.tsx`), probada a través del resumen diario de la exportación
- [x] 1.2 Archivos de un período (`period-export.ts`: minutos por hora, noches por fin, entrenamientos por inicio), escritos día por día, con test de la noche que cruza el período
- [x] 1.3 Escritor CSV (BOM, comillas, celda vacía para lo ausente, 0 medido como 0) con test

## 2. App

- [x] 2.1 Historial usa el resumen de 1.1 sin cambiar lo que muestra
- [x] 2.2 Adaptador `saveExport` (`exportFolder.ts`): carpeta elegida y recordada, subcarpeta (con `(2)` si existe), escritura por partes, cancelar sin error, permiso perdido vuelve a pedir
- [x] 2.3 Página Exportar datos (`ExportScreen.tsx`): períodos, dos `DayPicker` en Fechas, línea con lo que va a salir, "Guardar en el teléfono", nota de cifrado, aviso y error en el lugar
- [x] 2.4 La copia completa en JSON pasa a esa página como fila secundaria
- [x] 2.5 Typecheck, lint y tests

## 3. Verificación en el teléfono

- [x] 3.1 Elegir Descargas/fit-tracker (crear la carpeta en el selector, permitir), exportar 7 días y Hoy; los 7 archivos quedan con su período en el nombre y BOM. Abrirlos en Sheets o Excel: sin verificar
- [x] 3.2 `resumen-diario` contra Historial en Semana: pasos, kcal y sueño del 28 y el 29 coinciden; los minutos coinciden con el conteo de la página
- [ ] 3.3 Cancelar el selector; quitar el permiso de la carpeta y volver a exportar (sin verificar: la carpeta ya quedó elegida)
- [x] 3.3b Segunda exportación sin selector, y Fechas al revés deshabilita "Guardar"
- [ ] 3.4 TalkBack en la página (`blocked/unverified`)
- [x] 3.5 Anotar en `docs/PROGRESS.md`
