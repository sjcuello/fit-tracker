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

/**
 * Huawei activity codes, as Gadgetbridge lists them (HuaweiWorkoutGbParser.HuaweiActivityType, b7bbf2c3b);
 * the names are ours. Checked on the Band 10 against its summary screen: 2 and 140.
 */
const WORKOUT_NAMES: Readonly<Record<number, string>> = {
  1: 'Carrera al aire libre',
  2: 'Caminata al aire libre',
  3: 'Ciclismo al aire libre',
  4: 'Montañismo',
  5: 'Carrera en interior',
  6: 'Natación en pileta',
  7: 'Ciclismo en interior',
  8: 'Natación en aguas abiertas',
  11: 'Trail running',
  13: 'Caminata en interior',
  14: 'Senderismo',
  21: 'Saltar la soga',
  22: 'Apnea libre',
  23: 'Entrenamiento de apnea',
  24: 'Prueba de apnea',
  25: 'Buceo',
  128: 'Ping-pong',
  129: 'Bádminton',
  130: 'Tenis',
  131: 'Fútbol',
  132: 'Básquet',
  133: 'Vóley',
  134: 'Elíptica',
  135: 'Remo en máquina',
  136: 'Escaladora',
  137: 'Yoga',
  138: 'Pilates',
  139: 'Aeróbic',
  140: 'Levantamiento de pesas',
  141: 'Spinning',
  142: 'Caminador aéreo',
  143: 'HIIT',
  145: 'Crossfit',
  146: 'Entrenamiento funcional',
  147: 'Entrenamiento físico',
  148: 'Taekwondo',
  149: 'Boxeo',
  150: 'Combate libre',
  151: 'Karate',
  152: 'Esgrima',
  153: 'Danza del vientre',
  154: 'Jazz',
  155: 'Baile latino',
  156: 'Ballet',
  157: 'Entrenamiento de core',
  158: 'Body combat',
  159: 'Kendo',
  160: 'Barra fija',
  161: 'Paralelas',
  162: 'Baile urbano',
  163: 'Patinaje sobre ruedas',
  164: 'Artes marciales',
  165: 'Baile en plaza',
  166: 'Taichí',
  167: 'Baile',
  168: 'Hula hoop',
  169: 'Frisbee',
  170: 'Dardos',
  171: 'Tiro con arco',
  172: 'Equitación',
  173: 'Laser tag',
  174: 'Barrilete',
  175: 'Cinchada',
  176: 'Hamaca',
  177: 'Subir escaleras',
  178: 'Carrera de obstáculos',
  179: 'Pool',
  180: 'Bowling',
  181: 'Volante',
  182: 'Handball',
  183: 'Béisbol',
  184: 'Sóftbol',
  185: 'Críquet',
  186: 'Rugby',
  187: 'Fútbol playa',
  188: 'Vóley playa',
  189: 'Gateball',
  190: 'Hockey',
  191: 'Squash',
  192: 'Sepak takraw',
  193: 'Quemado',
  194: 'Vela',
  195: 'Surf',
  196: 'Pesca',
  197: 'Rafting',
  198: 'Bote dragón',
  199: 'Canotaje',
  200: 'Remo',
  201: 'Moto de agua',
  202: 'Stand up paddle',
  203: 'Patinaje sobre hielo',
  204: 'Hockey sobre hielo',
  205: 'Curling',
  206: 'Bobsleigh',
  207: 'Trineo',
  208: 'Biatlón',
  209: 'Skate',
  210: 'Escalada',
  211: 'Bungee jumping',
  212: 'Parkour',
  213: 'BMX',
  214: 'Orientación',
  215: 'Paracaidismo',
  216: 'Automovilismo',
  223: 'Deportes electrónicos',
  224: 'Pádel',
  255: 'Otro',
};

/** The name of an activity code; one outside the table says so with its code, never a guess. */
export const workoutName = (code: number | undefined): string =>
  code === undefined
    ? 'Tipo sin dato'
    : (WORKOUT_NAMES[code] ?? `Tipo desconocido (código ${code})`);

/**
 * A platform-neutral activity kind for health stores (change health-connect-workouts): Android maps it to
 * ExerciseSessionRecord.EXERCISE_TYPE_<KIND>, iOS to an HKWorkoutActivityType. Only kinds that describe the activity;
 * the rest is `other`, and the session title still says the real name.
 */
export type HealthActivity =
  | 'running'
  | 'running_treadmill'
  | 'walking'
  | 'hiking'
  | 'biking'
  | 'biking_stationary'
  | 'swimming_pool'
  | 'swimming_open_water'
  | 'table_tennis'
  | 'badminton'
  | 'tennis'
  | 'soccer'
  | 'basketball'
  | 'volleyball'
  | 'elliptical'
  | 'rowing_machine'
  | 'stair_climbing_machine'
  | 'stair_climbing'
  | 'yoga'
  | 'pilates'
  | 'exercise_class'
  | 'strength_training'
  | 'high_intensity_interval_training'
  | 'boot_camp'
  | 'martial_arts'
  | 'boxing'
  | 'fencing'
  | 'dancing'
  | 'gymnastics'
  | 'skating'
  | 'ice_skating'
  | 'ice_hockey'
  | 'frisbee_disc'
  | 'handball'
  | 'baseball'
  | 'softball'
  | 'cricket'
  | 'rugby'
  | 'squash'
  | 'sailing'
  | 'surfing'
  | 'rowing'
  | 'paddling'
  | 'rock_climbing'
  | 'paragliding'
  | 'other';

/** Band activity code → kind; the correspondences follow Gadgetbridge's Huawei and Health Connect tables (numbers only). */
const HEALTH_ACTIVITIES: Partial<Record<number, HealthActivity>> = {
  1: 'running',
  2: 'walking',
  3: 'biking',
  4: 'hiking',
  5: 'running_treadmill',
  6: 'swimming_pool',
  7: 'biking_stationary',
  8: 'swimming_open_water',
  11: 'running',
  13: 'walking',
  14: 'hiking',
  128: 'table_tennis',
  129: 'badminton',
  130: 'tennis',
  131: 'soccer',
  132: 'basketball',
  133: 'volleyball',
  134: 'elliptical',
  135: 'rowing_machine',
  136: 'stair_climbing_machine',
  137: 'yoga',
  138: 'pilates',
  139: 'exercise_class',
  140: 'strength_training',
  141: 'biking_stationary',
  142: 'elliptical',
  143: 'high_intensity_interval_training',
  145: 'boot_camp',
  146: 'strength_training',
  147: 'strength_training',
  148: 'martial_arts',
  149: 'boxing',
  150: 'martial_arts',
  151: 'martial_arts',
  152: 'fencing',
  153: 'dancing',
  154: 'dancing',
  155: 'dancing',
  156: 'dancing',
  157: 'strength_training',
  158: 'martial_arts',
  159: 'martial_arts',
  160: 'gymnastics',
  161: 'gymnastics',
  162: 'dancing',
  163: 'skating',
  164: 'martial_arts',
  165: 'dancing',
  167: 'dancing',
  169: 'frisbee_disc',
  177: 'stair_climbing',
  181: 'badminton',
  182: 'handball',
  183: 'baseball',
  184: 'softball',
  185: 'cricket',
  186: 'rugby',
  187: 'soccer',
  188: 'volleyball',
  191: 'squash',
  194: 'sailing',
  195: 'surfing',
  197: 'rowing',
  198: 'rowing',
  199: 'rowing',
  200: 'rowing',
  202: 'paddling',
  203: 'ice_skating',
  204: 'ice_hockey',
  209: 'skating',
  210: 'rock_climbing',
  213: 'biking',
  215: 'paragliding',
};

export const healthActivity = (code: number | undefined): HealthActivity =>
  (code === undefined ? undefined : HEALTH_ACTIVITIES[code]) ?? 'other';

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
