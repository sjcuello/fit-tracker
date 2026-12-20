// Accounts are created and changed only from the terminal: there is no open registration.

import { randomUUID } from 'node:crypto';

import { newPasswordSchema, usernameSchema } from '@fit-tracker/contracts';

import { withClient } from '../db/migrate.ts';
import { hashPassword } from './password.ts';
import { LOCAL_ISSUER } from './sessions.service.ts';

export interface NewAccount {
  username: string;
  displayName: string;
  timezone: string;
}

export async function createAccount(
  url: string,
  account: NewAccount,
  password: string,
): Promise<void> {
  const username = usernameSchema.parse(account.username);
  const hash = await hashPassword(newPasswordSchema.parse(password));
  await withClient(url, async client => {
    const { rowCount } = await client.query(
      `WITH created AS (
         INSERT INTO users (id, auth_issuer, auth_subject, display_name, timezone)
         VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING RETURNING id)
       INSERT INTO credentials (user_id, password_hash) SELECT id, $6 FROM created`,
      [
        randomUUID(),
        LOCAL_ISSUER,
        username,
        account.displayName,
        account.timezone,
        hash,
      ],
    );
    if (!rowCount) throw new Error(`The account ${username} already exists`);
  });
}

/** Also closes every session of the account and forgets its failed attempts. */
export async function changePassword(
  url: string,
  name: string,
  password: string,
): Promise<void> {
  const username = usernameSchema.parse(name);
  const hash = await hashPassword(newPasswordSchema.parse(password));
  await withClient(url, async client => {
    await client.query('BEGIN');
    const { rows } = await client.query<{ user_id: string }>(
      `UPDATE credentials c SET password_hash = $3, updated_at = now() FROM users u
       WHERE u.id = c.user_id AND u.auth_issuer = $1 AND u.auth_subject = $2 RETURNING c.user_id`,
      [LOCAL_ISSUER, username, hash],
    );
    if (!rows[0]) throw new Error(`There is no account ${username}`);
    await client.query('DELETE FROM sessions WHERE user_id = $1', [
      rows[0].user_id,
    ]);
    await client.query('DELETE FROM login_attempts WHERE username = $1', [
      username,
    ]);
    await client.query('COMMIT');
  });
}
