// Reference ranges behind the ⓘ of each card in Hoy (openspec/changes/today-card-info): general references, adjusted by
// age where the source does it; none depends on the body mass index. Not a diagnosis.

import { tanakaMaxHeartRate } from '@fit-tracker/algorithms';

export type RangeKind = 'steps' | 'calories' | 'sleep' | 'heart' | 'stress' | 'spo2';

export interface RangeInfo {
  lines: string[];
  source: string;
}

/** The basal metabolism behind the calories ⓘ: its kcal per day, or the profile fields it still needs. */
export type Basal = { kcal: number } | { missing: string[] };

/** "peso, altura y sexo". */
const listed = (items: string[]) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} y ${items.at(-1)}` : (items[0] ?? ''));

/** kcal rounded to tens, as an estimate within ±10 % is written: "1.740". */
export const roundedKcal = (value: number) => (Math.round(value / 10) * 10).toLocaleString('es-AR');

/** `age` from the birth year in Perfil; without it, the ranges for every age. */
export function healthRange(kind: RangeKind, age?: number, basal?: Basal): RangeInfo {
  switch (kind) {
    case 'steps':
      return {
        lines: [
          age === undefined
            ? 'El beneficio para la salud sigue subiendo hasta unos 8.000 a 10.000 pasos por día antes de los 60 años, y hasta 6.000 a 8.000 desde los 60.'
            : `Para tu edad (${age}), el beneficio para la salud sigue subiendo hasta unos ${age < 60 ? '8.000 a 10.000' : '6.000 a 8.000'} pasos por día.`,
          'Cualquier aumento suma, aunque no llegues a esa cifra.',
        ],
        source: 'Paluch y otros, The Lancet Public Health, 2022 (15 estudios).',
      };
    case 'calories':
      return {
        lines: [
          'No hay un rango saludable de calorías de actividad: dependen del cuerpo y de cuánto te movés. Acá se comparan con tu objetivo del anillo de movimiento.',
          'La recomendación es de 150 a 300 minutos de actividad moderada por semana, o de 75 a 150 de vigorosa.',
          ...(basal === undefined
            ? []
            : 'kcal' in basal
              ? [
                  `Tu metabolismo basal estimado, lo que gasta el cuerpo en reposo, es de unas ${roundedKcal(basal.kcal)} kcal por día (ecuación de Mifflin-St Jeor con tu peso, altura, edad y sexo).`,
                  'El gasto total estimado suma el basal de las horas ya pasadas y las calorías de actividad de la pulsera. Puede errar un 10 % para arriba o para abajo.',
                ]
              : [`Para estimar tu gasto total hace falta cargar en Yo: ${listed(basal.missing)}.`]),
        ],
        source: 'OMS, directrices sobre actividad física, 2020; Mifflin y otros, American Journal of Clinical Nutrition, 1990.',
      };
    case 'sleep':
      return {
        lines: [
          age === undefined
            ? 'De 7 a 9 horas por noche entre los 18 y los 64 años; de 7 a 8 desde los 65.'
            : `Para tu edad (${age}): de ${age >= 65 ? '7 a 8' : '7 a 9'} horas por noche.`,
        ],
        source: 'National Sleep Foundation, 2015.',
      };
    case 'heart':
      return {
        lines: [
          'En reposo, de 60 a 100 lpm. Con buen estado físico o durmiendo puede bajar a 40–60.',
          'Esta tarjeta muestra el mínimo y el máximo del día, no el reposo.',
          age === undefined
            ? 'La máxima se estima con la edad: cargá tu año de nacimiento en Perfil.'
            : `Máxima estimada para tu edad: ${tanakaMaxHeartRate(age)} lpm (208 − 0,7 × edad). De ahí salen las zonas de Ejercicio.`,
        ],
        source: 'American Heart Association; Tanaka y otros, 2001.',
      };
    case 'stress':
      return {
        lines: [
          'Es la escala de la pulsera, de 1 a 99: de 1 a 29 relajado, de 30 a 59 normal, de 60 a 79 medio y de 80 a 99 alto.',
          'Sale de la variabilidad del pulso; no es una medida médica.',
        ],
        source: 'Huawei Health.',
      };
    case 'spo2':
      return {
        lines: ['Normal: de 95 a 100 %. Durmiendo puede bajar un poco.', 'Por debajo de 90 % se considera bajo.'],
        source: 'OMS, manual de oximetría de pulso, 2011.',
      };
  }
}
