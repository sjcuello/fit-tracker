## 0. Decisión

- [ ] 0.1 **decisión pendiente** — opción A o B de `design.md` y autorización para instalar la dependencia

## 1. Implementación

- [ ] 1.1 Tarea periódica que llama a la lectura y el envío existentes, con permisos comprobados sin diálogo
- [ ] 1.2 Encender/apagar y última corrida en "Mis datos"
- [ ] 1.3 Pruebas de la lógica de la corrida (motivos: sin pulsera, sin permiso, sin sesión, ok)

## 2. Verificación

- [ ] 2.1 `pnpm lint`, `pnpm typecheck`, `pnpm test`
- [ ] 2.2 Emulador: la tarea se registra, se dispara a mano (`triggerTaskWorkerForTestingAsync`) y registra "sin pulsera"
- [ ] 2.3 Moto g84: 24 h con la tarea encendida, corridas registradas, batería antes y después, sin duplicados en PostgreSQL
