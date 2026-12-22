// Contract of GET and PUT /v1/me/profile: each person's own data. Null is "not given", never 0.

import { z } from 'zod';

export const SEXES = ['female', 'male'] as const;

export const profileSchema = z.strictObject({
  heightCm: z.int().min(100).max(250).nullable(),
  weightKg: z.number().min(20).max(300).multipleOf(0.1).nullable(),
  // Read when parsing, so the bound moves with the calendar.
  birthYear: z.int().min(1900).refine(year => year <= new Date().getFullYear()).nullable(),
  sex: z.enum(SEXES).nullable(),
});

export type Profile = z.infer<typeof profileSchema>;

export const EMPTY_PROFILE: Profile = { heightCm: null, weightKg: null, birthYear: null, sex: null };

export type ProfileForm = Record<Exclude<keyof Profile, 'sex'>, string> & { sex: NonNullable<Profile['sex']> | '' };

/** What a form shows: empty text for what was not given, and a decimal comma as people write it here. */
export const profileForm = (profile: Profile): ProfileForm => ({
  heightCm: profile.heightCm?.toString() ?? '',
  weightKg: profile.weightKg?.toString().replace('.', ',') ?? '',
  birthYear: profile.birthYear?.toString() ?? '',
  sex: profile.sex ?? '',
});

/** Empty is null; a comma works as the decimal point. Undefined when a value is out of range. */
export function parseProfileForm(form: ProfileForm): Profile | undefined {
  const number = (text: string) => (text.trim() === '' ? null : Number(text.trim().replace(',', '.')));
  return profileSchema.safeParse({
    heightCm: number(form.heightCm),
    weightKg: number(form.weightKg),
    birthYear: number(form.birthYear),
    sex: form.sex || null,
  }).data;
}

/** What each field accepts, as the form says it under the field. */
export const PROFILE_RANGES: Record<Exclude<keyof Profile, 'sex'>, string> = {
  heightCm: 'Entre 100 y 250 cm',
  weightKg: 'Entre 20 y 300 kg, con un decimal como mucho',
  birthYear: `Desde 1900 hasta ${new Date().getFullYear()}`,
};

/** The fields of a form that are out of range, each with what it accepts; empty when the form can be saved. */
export function profileFormErrors(form: ProfileForm): Partial<Record<keyof Profile, string>> {
  const number = (text: string) => (text.trim() === '' ? null : Number(text.trim().replace(',', '.')));
  const result = profileSchema.safeParse({
    heightCm: number(form.heightCm),
    weightKg: number(form.weightKg),
    birthYear: number(form.birthYear),
    sex: form.sex || null,
  });
  const errors: Partial<Record<keyof Profile, string>> = {};
  for (const issue of result.error?.issues ?? []) {
    const key = issue.path[0] as keyof Profile;
    if (key !== 'sex') errors[key] = PROFILE_RANGES[key];
  }
  return errors;
}
