import { z } from 'zod';

/** As a browser writes it in `Origin`: scheme, name and port only if not the default one. */
const origin = z
  .url({ protocol: /^https$/ })
  .refine(
    o => URL.canParse(o) && new URL(o).origin === o,
    'must be an origin, such as https://fit.example.com',
  );

const configSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']),
    /** `dev`: also the synthetic users without password, local only. `password`: only accounts. */
    AUTH_MODE: z.enum(['dev', 'password']),
    AUTH_DEV_SECRET: z.string().min(32).optional(),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    HOST: z.string().min(1).default('127.0.0.1'),
    /** The API is in a container whose port is published only on 127.0.0.1. */
    PUBLISHED_ON_LOOPBACK: z.stringbool().default(false),
    /** Name that reaches this API over HTTPS, such as the tailnet one (ADR 0011). Empty: none. */
    PUBLIC_HOST: z.string().default(''),
    /**
     * Comma-separated HTTPS origins of the web behind a proxy that changes the `Host`, such as
     * CloudFront (ADR 0013). Empty: none.
     */
    PUBLIC_ORIGIN: z
      .string()
      .default('')
      .transform(list => list.split(',').map(o => o.trim()).filter(Boolean))
      .pipe(z.array(origin)),
    /** Sync batches one user may send per minute: each band reading is its own batch (~100 a day), so a week behind fits. */
    SYNC_BATCHES_PER_MINUTE: z.coerce.number().int().min(1).default(1000),
    PORT: z.coerce.number().int().min(0).max(65535).default(3000),
    /** Folder of the built web, served on the same origin as the API (Railway). Empty: none. */
    WEB_ROOT: z.string().default(''),
  })
  .refine(c => !(c.NODE_ENV === 'production' && c.AUTH_MODE === 'dev'), {
    message: 'development authentication is not allowed in production',
    path: ['AUTH_MODE'],
  })
  .refine(c => c.AUTH_MODE !== 'dev' || c.AUTH_DEV_SECRET !== undefined, {
    message: 'required by AUTH_MODE=dev',
    path: ['AUTH_DEV_SECRET'],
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
