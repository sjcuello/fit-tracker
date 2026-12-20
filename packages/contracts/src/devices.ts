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

export const deviceSchema = deviceRegistrationSchema.extend({
  createdAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
});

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
export type Me = z.infer<typeof meSchema>;
export type ApiError = z.infer<typeof apiErrorSchema>;
