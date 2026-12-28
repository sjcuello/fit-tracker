// pnpm user:create <username> "<display name>" [timezone]
// pnpm user:password <username>
// The password is asked for: as an argument it would stay in the shell history.

import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';

import { newPasswordSchema, usernameSchema } from '@fit-tracker/contracts';

import { loadConfig } from '../config.ts';
import { changePassword, createAccount } from './accounts.ts';

const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};

async function askPassword(): Promise<string> {
  const reader = createInterface({
    input: process.stdin,
    // Swallows the echo of what is typed.
    output: new Writable({ write: (_chunk, _encoding, done) => done() }),
    terminal: process.stdin.isTTY,
  });
  const lines = reader[Symbol.asyncIterator]();
  const ask = async (label: string) => {
    process.stdout.write(label);
    const { value } = await lines.next();
    process.stdout.write('\n');
    return (value) ?? '';
  };
  const password = await ask('Contraseña (12 a 128 caracteres): ');
  if (!newPasswordSchema.safeParse(password).success)
    fail('La contraseña tiene que tener entre 12 y 128 caracteres.');
  if ((await ask('Repetila: ')) !== password)
    fail('Las contraseñas no coinciden.');
  reader.close();
  return password;
}

const [command, username = '', displayName, timezone] = process.argv.slice(2);
if (!usernameSchema.safeParse(username).success)
  fail(
    'Falta el usuario: de 3 a 32 letras sin acento, números, punto, guion o guion bajo.',
  );
const url = loadConfig().DATABASE_URL;
try {
  if (command === 'create') {
    if (!displayName) fail('Falta el nombre para mostrar.');
    // The IANA name as written, never resolvedOptions(): ICU turns it into a legacy alias
    // (America/Cordoba) that PostgreSQL on Debian 13 (Railway) no longer knows.
    const zone = timezone ?? 'America/Argentina/Cordoba';
    new Intl.DateTimeFormat('en', { timeZone: zone }); // throws on an unknown zone
    await createAccount(
      url,
      { username, displayName: displayName!, timezone: zone },
      await askPassword(),
    );
    console.log('Cuenta creada.');
  } else if (command === 'password') {
    await changePassword(url, username, await askPassword());
    console.log('Contraseña cambiada. Se cerraron todas sus sesiones.');
  } else fail('Comando desconocido.');
} catch (error) {
  fail((error as Error).message);
}
