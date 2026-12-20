import { createHash, randomBytes } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

import {
  InvalidCredentialsError,
  TooManyAttemptsError,
  UnauthenticatedError,
} from '../libs/errors.ts';
import type { Identity } from './identity.ts';
import { verifyPassword } from './password.ts';

export const LOCAL_ISSUER = 'fit-tracker-local';
/** Tells a session from a signed token without trying both. */
export const SESSION_PREFIX = 'fts_';
const MAX_ATTEMPTS = 5;
const ATTEMPT_WINDOW = '15 minutes';
/** Without use. Renewed at most once a day, so reading does not write every time. */
const LIFETIME = '30 days';
const RENEW_BELOW = '29 days';

const hash = (token: string) => createHash('sha256').update(token).digest();

@Injectable()
export class SessionsService {
  public constructor(private readonly database: DataSource) {}

  /** Returns the token of a new session. An unknown name costs and answers like a wrong password. */
  public async open(username: string, password: string): Promise<string> {
    await this.countAttempt(username);
    const [account] = await this.database.query<
      { user_id: string; password_hash: string }[]
    >(
      `SELECT c.user_id, c.password_hash FROM credentials c JOIN users u ON u.id = c.user_id
       WHERE u.auth_issuer = $1 AND u.auth_subject = $2`,
      [LOCAL_ISSUER, username],
    );
    if (!(await verifyPassword(password, account?.password_hash)) || !account)
      throw new InvalidCredentialsError();

    const token = SESSION_PREFIX + randomBytes(32).toString('base64url');
    await this.database.query('DELETE FROM sessions WHERE expires_at <= now()');
    // FOR SHARE waits for a password change in progress, which then leaves no row to insert.
    const opened = await this.database.query<unknown[]>(
      `INSERT INTO sessions (token_hash, user_id, expires_at)
       SELECT $1, user_id, now() + $4::interval FROM credentials
       WHERE user_id = $2 AND password_hash = $3 FOR SHARE
       RETURNING user_id`,
      [hash(token), account.user_id, account.password_hash, LIFETIME],
    );
    if (opened.length === 0) throw new InvalidCredentialsError();
    await this.database.query(
      'DELETE FROM login_attempts WHERE username = $1',
      [username],
    );
    return token;
  }

  public async verify(token: string): Promise<Identity> {
    const [session] = await this.database.query<
      { subject: string; renew: boolean }[]
    >(
      `SELECT u.auth_subject AS subject, s.expires_at < now() + $2::interval AS renew
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1 AND s.expires_at > now()`,
      [hash(token), RENEW_BELOW],
    );
    if (!session) throw new UnauthenticatedError();
    if (session.renew)
      await this.database.query(
        'UPDATE sessions SET expires_at = now() + $2::interval WHERE token_hash = $1',
        [hash(token), LIFETIME],
      );
    return { issuer: LOCAL_ISSUER, subject: session.subject };
  }

  public async close(token: string): Promise<void> {
    await this.database.query('DELETE FROM sessions WHERE token_hash = $1', [
      hash(token),
    ]);
  }

  /** Counted before checking the password, so guesses sent at once do not get past the limit. */
  private async countAttempt(username: string): Promise<void> {
    await this.database.query(
      'DELETE FROM login_attempts WHERE window_start <= now() - $1::interval',
      [ATTEMPT_WINDOW],
    );
    const [row] = await this.database.query<
      { attempts: number; retry_after: number }[]
    >(
      `INSERT INTO login_attempts AS a (username, attempts) VALUES ($1, 1)
       ON CONFLICT (username) DO UPDATE SET attempts = least(a.attempts + 1, $3)
       RETURNING attempts,
         greatest(1, ceil(extract(epoch FROM window_start + $2::interval - now())))::int AS retry_after`,
      [username, ATTEMPT_WINDOW, MAX_ATTEMPTS + 1],
    );
    if (row!.attempts > MAX_ATTEMPTS)
      throw new TooManyAttemptsError(row!.retry_after);
  }
}
