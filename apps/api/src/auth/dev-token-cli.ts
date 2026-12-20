// Prints a one-hour token for a synthetic user: pnpm token:dev alice

import { loadConfig } from '../config.ts';
import { signDevToken } from './identity.ts';

const subject = process.argv[2];
if (subject !== 'alice' && subject !== 'bob') {
  console.error('Usage: token:dev <alice|bob>');
  process.exit(1);
}
const config = loadConfig();
if (config.AUTH_MODE !== 'dev') {
  console.error('token:dev needs AUTH_MODE=dev');
  process.exit(1);
}
console.log(await signDevToken(config, subject));
