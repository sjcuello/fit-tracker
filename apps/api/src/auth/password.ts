import {
  randomBytes,
  scrypt,
  timingSafeEqual,
  type ScryptOptions,
} from 'node:crypto';
import { promisify } from 'node:util';

const KEY_BYTES = 32;
const COST = { N: 2 ** 17, r: 8, p: 1 };
const derive = promisify<string, Buffer, number, ScryptOptions, Buffer>(scrypt);

// ponytail: one derivation at a time (128 MiB each); a small pool if logins ever queue up.
let queue: Promise<unknown> = Promise.resolve();
function key(password: string, salt: Buffer, { N, r, p } = COST) {
  const result = queue.then(() =>
    // The same password typed on two keyboards can arrive composed in different ways.
    derive(password.normalize('NFKC'), salt, KEY_BYTES, {
      N,
      r,
      p,
      maxmem: 256 * N * r,
    }),
  );
  queue = result.catch(() => undefined);
  return result;
}

/** `scrypt$N$r$p$salt$key`: the cost travels with the hash, so raising it keeps the old ones valid. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const { N, r, p } = COST;
  const derived = await key(password, salt);
  return `scrypt$${N}$${r}$${p}$${salt.toString('base64url')}$${derived.toString('base64url')}`;
}

/** Without a stored hash it does the same work and fails, so the time does not tell them apart. */
export async function verifyPassword(
  password: string,
  stored: string | undefined,
): Promise<boolean> {
  if (stored === undefined) {
    await key(password, randomBytes(16));
    return false;
  }
  const [, N, r, p, salt, expected] = stored.split('$');
  const derived = await key(password, Buffer.from(salt!, 'base64url'), {
    N: Number(N),
    r: Number(r),
    p: Number(p),
  });
  return timingSafeEqual(derived, Buffer.from(expected!, 'base64url'));
}
