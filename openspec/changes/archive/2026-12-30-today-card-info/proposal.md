## Why

Santiago pidió (30/12) un ⓘ arriba a la derecha de cada tarjeta de Hoy con los valores saludables de cada indicador, "basado en mi IMC". Ninguno de esos rangos depende del IMC: SpO2, pulso en reposo, sueño y la escala de estrés son iguales con cualquier peso. Inventar rangos por IMC sería mostrar algo sin respaldo. Santiago eligió **referencias conocidas, ajustadas por edad donde la fuente lo hace** (30/12). Fase 4 (UX diaria, maestro §11).

## What Changes

- Un ⓘ chico (18 dp dibujado, 48 dp para tocar) arriba a la derecha de Pasos, Calorías, Sueño, Frecuencia cardíaca, Estrés y SpO2. Al tocarlo se abre o se cierra un panel dentro de la tarjeta.
- El panel tiene los rangos, la fuente y "Referencias generales, no un diagnóstico". Si no hay año de nacimiento, muestra los rangos de todas las edades.

| Tarjeta | Qué dice | Fuente |
|---|---|---|
| Pasos | Menos de 60 años: el beneficio sigue hasta 8.000–10.000 por día; 60 o más: 6.000–8.000 | Paluch y otros, Lancet Public Health 2022 |
| Calorías | No hay rango saludable de calorías de actividad; 150–300 min moderados o 75–150 vigorosos por semana | OMS 2020 |
| Sueño | 7–9 h (18–64 años), 7–8 h (65 o más) | National Sleep Foundation 2015 |
| FC | En reposo 60–100 lpm (40–60 con buen estado físico o durmiendo); la tarjeta es mínimo–máximo del día; máxima estimada 208 − 0,7 × edad, la de las zonas de Ejercicio | AHA; Tanaka 2001 |
| Estrés | Escala de 1 a 99: 1–29 relajado, 30–59 normal, 60–79 medio, 80–99 alto; no es médica | Huawei Health |
| SpO2 | Normal 95–100 %; por debajo de 90 % es bajo | OMS, manual de oximetría 2011 |

- El ⓘ queda afuera del bloque que lee el lector de pantalla, para que sea un botón propio ("Valores de referencia de pasos"), con su estado abierto o cerrado.

## Fuera de alcance

- Marcar el valor del día como dentro o fuera del rango: no se pidió, y para la FC el número del día (mínimo–máximo) no es el reposo.
- El IMC: no cambia ningún rango.

## Impact

- `apps/mobile/healthRanges.ts`: textos y reglas por edad.
- `apps/mobile/DayScreen.tsx`: `Metric` con `info` y `age`; la edad sale del año de nacimiento de Perfil.
- Spec `today-screen`: requisito nuevo. Sin API, datos ni dependencias.
