// Run from apps/api by the db:migrate and db:seed scripts.

import { loadConfig } from '../config.ts';
import { migrate, seed } from './migrate.ts';

const { DATABASE_URL, AUTH_MODE } = loadConfig();
const command = process.argv[2];
if (command === 'migrate') {
  const applied = await migrate(DATABASE_URL, '../../infra/db/migrations');
  console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Up to date');
} else if (command === 'seed' && AUTH_MODE !== 'dev') {
  // The synthetic users only exist where their login without password does.
  console.error('seed needs AUTH_MODE=dev');
  process.exit(1);
} else if (command === 'seed') {
  await seed(DATABASE_URL, '../../infra/db/seeds');
  console.log('Synthetic users ready');
} else {
  console.error('Usage: cli <migrate|seed>');
  process.exit(1);
}
