// Contract of POST /v1/auth/dev/login: development only, not part of the production API.

import { z } from 'zod';

/** The synthetic accounts of infra/db/seeds. */
export const devUserSchema = z.enum(['alice', 'bob']);
export const devLoginSchema = z.strictObject({ user: devUserSchema });
export const devSessionSchema = z.strictObject({ accessToken: z.string() });

export type DevUser = z.infer<typeof devUserSchema>;
export type DevLogin = z.infer<typeof devLoginSchema>;
export type DevSession = z.infer<typeof devSessionSchema>;
