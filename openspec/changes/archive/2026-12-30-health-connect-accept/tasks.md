## 1. Cierre de la iteración 1 de Health Connect

- [x] 1.1 **Física (moto g84).** Ejercicio "Otro" en la pulsera con el teléfono bloqueado (30/12, 16:20–16:41): "Otro terminado · 20 min 14 s · 48 kcal · FC 62–90" a las 16:41:28 y 7 registros escritos en Health Connect a las 16:41:29, con la pantalla apagada (`dumpsys power`: Dozing). En Health Connect: "Entrenamiento • Otro" de 16:20 a 16:41. Dos "Actualizar" seguidos: "1 en la pulsera, 0 nuevos" y un solo entrenamiento en Health Connect. Anotado en `docs/DEVICE_CAPABILITIES.md`
- [x] 1.2 ADR 0015 de "propuesto" a "aceptado", con fecha. Verificar: `rg -n "Estado" docs/adr/0015-health-connect.md` dice "aceptado (2026-12-30)"
- [x] 1.3 `docs/PROGRESS.md` con la 1.10 hecha y el ADR aceptado. Verificar: `pnpm -s exec openspec validate health-connect-accept` pasa
