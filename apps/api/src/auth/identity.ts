import { jwtVerify, SignJWT } from 'jose';

import type { Config } from '../config.ts';
import { UnauthenticatedError } from '../libs/errors.ts';
import { SESSION_PREFIX, type SessionsService } from './sessions.service.ts';

/** Who the token says it is. The local user is looked up from it. */
export interface Identity {
  issuer: string;
  subject: string;
}

/** Port: the cloud provider will be another implementation (master §12). */
export abstract class IdentityVerifier {
  /** Throws UnauthenticatedError for a token that is not valid; any other error is a failure. */
  public abstract verify(token: string): Promise<Identity>;
}

export const DEV_ISSUER = 'fit-tracker-dev';
const AUDIENCE = 'fit-tracker-api';
const MAX_AGE = '1h';
const key = ({ AUTH_DEV_SECRET: secret }: Pick<Config, 'AUTH_DEV_SECRET'>) => {
  // Never an empty key: only AUTH_MODE=dev has the secret.
  if (!secret) throw new Error('development tokens need AUTH_MODE=dev');
  return new TextEncoder().encode(secret);
};

/** Local only: the configuration refuses this mode in production. */
export class DevIdentityVerifier extends IdentityVerifier {
  public constructor(
    private readonly config: Config,
    private readonly sessions: SessionsService,
  ) {
    super();
  }

  public async verify(token: string): Promise<Identity> {
    if (token.startsWith(SESSION_PREFIX)) return this.sessions.verify(token);
    // The issuer is fixed here, so a signed token can never name an account with a password.
    const { payload } = await jwtVerify(token, key(this.config), {
      algorithms: ['HS256'],
      issuer: DEV_ISSUER,
      audience: AUDIENCE,
      requiredClaims: ['sub', 'exp', 'iat'],
      maxTokenAge: MAX_AGE,
    }).catch(() => {
      throw new UnauthenticatedError();
    });
    return { issuer: DEV_ISSUER, subject: payload.sub! };
  }
}

export const signDevToken = (
  config: Pick<Config, 'AUTH_DEV_SECRET'>,
  subject: string,
  expiresIn: string | Date = MAX_AGE,
): Promise<string> =>
  new SignJWT()
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(DEV_ISSUER)
    .setAudience(AUDIENCE)
    .setSubject(subject)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(key(config));
