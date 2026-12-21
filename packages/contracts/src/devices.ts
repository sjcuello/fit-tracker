// Contracts of /v1/me and /v1/devices (ADR 0007).

import { z } from 'zod';

const label = z
  .string()
  .trim()
  .max(100)
  .regex(/^[^\p{Cc}]+$/u);

/** `id` is the phone's local device id. The BLE address is not part of the contract on purpose. */
export const deviceRegistrationSchema = z.strictObject({
  id: z.guid(),
  manufacturer: label,
  model: label,
  /** Absent = unknown. */
  firmware: label.optional(),
});

const nickname = label.max(40);

export const deviceSchema = deviceRegistrationSchema.extend({
  /** The name the person gave the band; absent = none. */
  nickname: nickname.optional(),
  /** When the person unpaired it from the app; absent = paired. Its data stays. */
  unpairedAt: z.iso.datetime({ offset: true }).optional(),
  createdAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
});

/**
 * PATCH /v1/devices/:id: the nickname (master §7.3; null removes it) and the logical unpairing (master §9), at least one.
 * `paired: false` keeps the first unpairing time; `paired: true` clears it.
 */
export const deviceUpdateSchema = z
  .strictObject({ nickname: nickname.nullable().optional(), paired: z.boolean().optional() })
  .refine(change => Object.keys(change).length > 0, { message: 'nothing to change' });

export const meSchema = z.strictObject({
  id: z.guid(),
  displayName: z.string(),
  timezone: z.string(),
});

/** Body of every error. `issues` only names the fields, never their values. */
export const apiErrorSchema = z.strictObject({
  code: z.string(),
  message: z.string(),
  requestId: z.guid(),
  issues: z
    .array(z.strictObject({ path: z.string(), message: z.string() }))
    .optional(),
});

export type DeviceRegistration = z.infer<typeof deviceRegistrationSchema>;
export type Device = z.infer<typeof deviceSchema>;
export type DeviceUpdate = z.infer<typeof deviceUpdateSchema>;
export type Me = z.infer<typeof meSchema>;
export type ApiError = z.infer<typeof apiErrorSchema>;
