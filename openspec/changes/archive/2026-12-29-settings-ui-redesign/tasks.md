## 1. Ajustes

- [x] 1.1 "‹ <pantalla>" común en `Screen` (`ui.tsx`), usado por todas las subpantallas
- [x] 1.2 Ajustes como índice: tarjeta de la pulsera arriba; grupos Pulsera, Cuenta, Tus datos y Herramientas avanzadas, con filas que dicen su estado
- [x] 1.3 Subpantallas Conexión y lectura, Clima en la pulsera y Detalles y desvincular; rutas y botón atrás en `Root.tsx`
- [x] 1.4 La tarjeta de la pulsera dice si está conectada, conectando o si se conecta para cada lectura (se revisa cada 2 s)
- [x] 1.5 Mediciones automáticas como fila de Ajustes (abre la configuración existente, con el título "Mediciones automáticas")
- [x] 1.6 La fila del clima menciona las alertas oficiales vigentes

## 2. Diagnóstico

- [x] 2.1 Usa la pulsera vinculada por defecto; el escaneo pasa al desplegable "Usar otra pulsera"
- [x] 2.2 Bloques Solo lee, Escribe en la pulsera, Experimentos (plegado) y Peligroso; sin FC, SpO2 ni calibración de estrés
- [x] 2.3 El estado de la operación en curso o de la última va arriba. El escenario "Calibración en curso" de `diagnostics-screen` queda viejo: la calibración ahora está en Mediciones automáticas, y el validador no deja quitar un escenario con MODIFIED; se corrige a mano al archivar

## 3. Datos simulados

- [x] 3.1 "‹ Ajustes" arriba y una línea en vez de tarjetas vacías en un día sin datos

## 4. Verificación

- [x] 4.1 typecheck y `pnpm lint` limpios
- [x] 4.2 Recorrido en el moto g84 (29/12, 15:21–15:24): Ajustes, las tres subpantallas, Mediciones automáticas (se abrió y se volvió sin configurar), Diagnóstico y Datos simulados. La tarjeta pasa a "● Conectada" sola.
- [ ] 4.3 Probar con TalkBack: encabezados y "Volver a Ajustes"
- [ ] 4.4 Ajustes sin pulsera vinculada y sin sesión (no probado: necesitaría desvincular o cerrar sesión)
