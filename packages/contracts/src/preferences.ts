// Contract of GET and PUT /v1/me/preferences: what each user chose, the same on every client (ADR 0012).

import { z } from 'zod';

export const THEMES = ['system', 'light', 'dark'] as const;

export const preferencesSchema = z.strictObject({
  theme: z.enum(THEMES),
});

export type Preferences = z.infer<typeof preferencesSchema>;
export type Theme = Preferences['theme'];
