// Run from apps/api by the db:migrate and db:seed scripts.

import { loadConfig } from '../config.ts';
import { migrate, seed } from './migrate.ts';

const { DATABASE_URL } = loadConfig();
const command = process.argv[2];
if (command === 'migrate') {
  const applied = await migrate(DATABASE_URL, '../../infra/db/migrations');
  console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Up to date');
} else if (command === 'seed') {
  await seed(DATABASE_URL, '../../infra/db/seeds');
  console.log('Synthetic users ready');
} else {
  console.error('Usage: cli <migrate|seed>');
  process.exit(1);
}
