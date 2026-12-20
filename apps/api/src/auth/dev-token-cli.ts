// Prints a one-hour token for a synthetic user: pnpm token:dev alice

import { loadConfig } from '../config.ts';
import { signDevToken } from './identity.ts';

const subject = process.argv[2];
if (subject !== 'alice' && subject !== 'bob') {
  console.error('Usage: token:dev <alice|bob>');
  process.exit(1);
}
console.log(await signDevToken(loadConfig(), subject));
