// Contract of GET /v1/workouts.

import { z } from 'zod';

import { isBoundedRange, RANGE_ISSUE } from './metrics.ts';
import { instant, sourceSchema, workoutSchema } from './sync-batch.ts';

/** A workout belongs to the instant it starts at. */
export const workoutQuerySchema = z
  .strictObject({
    deviceId: z.guid(),
    /** Explicit, so simulated and measured workouts never mix. */
    source: sourceSchema,
    /** Inclusive, against the start of the workout. */
    from: instant,
    /** Exclusive. */
    to: instant,
  })
  .refine(isBoundedRange, RANGE_ISSUE);

/** As it was ingested, last revision only: an absent value was not measured, it is not a 0. */
export const workoutItemSchema = z
  .strictObject(workoutSchema.shape)
  .omit({ type: true, source: true, receivedAt: true })
  .extend({ id: z.guid() });

/** Ordered by start. */
export const workoutsSchema = z.strictObject({
  deviceId: z.guid(),
  source: sourceSchema,
  workouts: z.array(workoutItemSchema),
});

/** GET /v1/workouts/:id: the same workout as in the list, with what the list query gave. */
export const workoutDetailSchema = workoutItemSchema.extend({
  deviceId: z.guid(),
  source: sourceSchema,
});

export type WorkoutQuery = z.infer<typeof workoutQuerySchema>;
export type WorkoutItem = z.infer<typeof workoutItemSchema>;
export type Workouts = z.infer<typeof workoutsSchema>;
export type WorkoutDetail = z.infer<typeof workoutDetailSchema>;

/** Only the codes checked against the band's own summary screen; Gadgetbridge's longer list is untested on the Band 10. */
const WORKOUT_NAMES: Readonly<Record<number, string>> = {
  140: 'Levantamiento de pesas',
};

/** The name of a confirmed activity code; anything else is said to be unconfirmed, never guessed. */
export const workoutName = (code: number | undefined): string =>
  (code !== undefined && WORKOUT_NAMES[code]) || 'Tipo sin confirmar';

/** "18 min 33 s", "1 h 05 min 10 s": with seconds, as the band shows it. */
export function workoutDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h > 0
    ? `${h} h ${String(m).padStart(2, '0')} min ${s} s`
    : `${m} min ${s} s`;
}

/** "0,11 km", as the band shows it: a workout's distance comes in meters. */
export const workoutDistance = (meters: number): string =>
  `${(meters / 1000).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\u00a0km`;
