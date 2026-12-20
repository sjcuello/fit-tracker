## Decisiones

Login, red, gráficos y lectura de los datos: `docs/adr/0008-web-vista-diaria-y-login-de-desarrollo.md`.

- **Cálculos del día en funciones puras** (`day.ts`): se prueban sin navegador.
- **Un cursor por gráfico**, con puntero o flechas, expuesto como `slider`: una sola parada de tabulación en vez de 1440.
- **Un error borra los datos del día anterior**: mostrarlos bajo la fecha nueva sería falso.
