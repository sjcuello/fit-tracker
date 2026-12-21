// Contract of POST /v1/me/data/delete: the health data of the user goes; the account, its bands and its theme stay.

import { z } from 'zod';

/** Typed by the person, so a stray request deletes nothing. */
export const DELETION_PHRASE = 'borrar mis datos';

export const dataDeletionSchema = z.strictObject({
  confirm: z.literal(DELETION_PHRASE),
});

const rows = z.int().nonnegative();

/** How many rows went, per kind. */
export const dataDeletionResultSchema = z.strictObject({
  minuteMetrics: rows,
  sleepSessions: rows,
  workouts: rows,
  syncBatches: rows,
  profiles: rows,
});

export type DataDeletion = z.infer<typeof dataDeletionSchema>;
export type DataDeletionResult = z.infer<typeof dataDeletionResultSchema>;
