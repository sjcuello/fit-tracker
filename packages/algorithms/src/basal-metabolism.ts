// Basal metabolic rate (openspec/changes/basal-metabolism): Mifflin-St Jeor 1990, the equation the Academy of Nutrition
// and Dietetics found closest in healthy adults; about ±10 % for one person. An estimate, not a measurement.

export const BASAL_VERSION = 'mifflin-st-jeor@1';

export interface Body {
  weightKg: number | null;
  heightCm: number | null;
  age: number | null;
  sex: 'female' | 'male' | null;
}

/** kcal per day at rest, or undefined when any of the four is absent. */
export function mifflinStJeor({ weightKg, heightCm, age, sex }: Body): number | undefined {
  if (weightKg === null || heightCm === null || age === null || sex === null) return undefined;
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
}
