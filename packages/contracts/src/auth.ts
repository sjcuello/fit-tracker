// Contract of the login with username and password (ADR 0009).

import { z } from 'zod';

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9._-]{2,31}$/);

/** Only for a new password: a login answers the same for a short one as for a wrong one. */
export const newPasswordSchema = z.string().min(12).max(128);

export const loginSchema = z.strictObject({
  username: usernameSchema,
  password: z.string().min(1).max(128),
  /** A browser gets a cookie its scripts cannot read; the phone keeps the token in its Keystore. */
  transport: z.enum(['cookie', 'token']),
});

/** `accessToken` only with the `token` transport. */
export const loginResultSchema = z.strictObject({
  accessToken: z.string().optional(),
});

export type Login = z.infer<typeof loginSchema>;
export type LoginResult = z.infer<typeof loginResultSchema>;
