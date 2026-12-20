import { jwtVerify, SignJWT } from 'jose';

import type { Config } from '../config.ts';

/** Who the token says it is. The local user is looked up from it. */
export interface Identity {
  issuer: string;
  subject: string;
}

/** Port: the cloud provider will be another implementation (master §12). */
export abstract class IdentityVerifier {
  /** Resolves only for a token with a valid signature, issuer, audience and expiry. */
  public abstract verify(token: string): Promise<Identity>;
}

export const DEV_ISSUER = 'fit-tracker-dev';
const AUDIENCE = 'fit-tracker-api';
const MAX_AGE = '1h';
const key = (config: Pick<Config, 'AUTH_DEV_SECRET'>) =>
  new TextEncoder().encode(config.AUTH_DEV_SECRET);

/** Local only: the configuration refuses this mode in production. */
export class DevIdentityVerifier extends IdentityVerifier {
  public constructor(private readonly config: Config) {
    super();
  }

  public async verify(token: string): Promise<Identity> {
    const { payload } = await jwtVerify(token, key(this.config), {
      algorithms: ['HS256'],
      issuer: DEV_ISSUER,
      audience: AUDIENCE,
      requiredClaims: ['sub', 'exp', 'iat'],
      maxTokenAge: MAX_AGE,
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
