import { z } from 'zod';

const configSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']),
    AUTH_MODE: z.enum(['dev']),
    AUTH_DEV_SECRET: z.string().min(32),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    HOST: z.string().min(1).default('127.0.0.1'),
    /** The API is in a container whose port is published only on 127.0.0.1. */
    PUBLISHED_ON_LOOPBACK: z.stringbool().default(false),
    /** Name that reaches this API over HTTPS, such as the tailnet one (ADR 0011). Empty: none. */
    PUBLIC_HOST: z.string().default(''),
    PORT: z.coerce.number().int().min(0).max(65535).default(3000),
  })
  .refine(c => !(c.NODE_ENV === 'production' && c.AUTH_MODE === 'dev'), {
    message: 'development authentication is not allowed in production',
    path: ['AUTH_MODE'],
  });

export type Config = z.infer<typeof configSchema>;
export const CONFIG = Symbol('CONFIG');

/** The only reader of the environment. Fails naming the variables, never their values. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = configSchema.safeParse(env);
  if (parsed.success) return parsed.data;
  const problems = parsed.error.issues.map(
    i => `${i.path.join('.')}: ${i.message}`,
  );
  throw new Error(`Invalid configuration\n  ${problems.join('\n  ')}`);
}
