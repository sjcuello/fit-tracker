import {
  createParamDecorator,
  Inject,
  Injectable,
  SetMetadata,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { CONFIG, type Config } from '../config.ts';
import { UnauthenticatedError } from '../libs/errors.ts';
import type { ApiRequest } from '../libs/http.ts';
import { User } from '../users/user.entity.ts';
import { IdentityVerifier } from './identity.ts';
import { requireSameOrigin } from './local-login.ts';

const PUBLIC = 'public';
/** Opts a route out of authentication; everything else requires it. */
export const Public = () => SetMetadata(PUBLIC, true);

export const SESSION_COOKIE = 'fit_session';
const cookieToken = (request: ApiRequest) =>
  new RegExp(`(?:^|; *)${SESSION_COOKIE}=([^; ]+)`).exec(
    request.headers.cookie ?? '',
  )?.[1];

/** An explicit token wins over the cookie the browser adds on its own. */
export const accessToken = (request: ApiRequest): string | undefined =>
  request.headers.authorization === undefined
    ? cookieToken(request)
    : /^Bearer (\S+)$/i.exec(request.headers.authorization)?.[1];

/** The actor, always from the verified token. */
export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext): User => {
    const { user } = context.switchToHttp().getRequest<ApiRequest>();
    if (!user) throw new UnauthenticatedError();
    return user;
  },
);

@Injectable()
export class AuthGuard implements CanActivate {
  public constructor(
    private readonly reflector: Reflector,
    private readonly verifier: IdentityVerifier,
    @InjectRepository(User) private readonly users: Repository<User>,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  public async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<ApiRequest>();
    const token = accessToken(request);
    if (!token) throw new UnauthenticatedError();
    if (
      request.headers.authorization === undefined &&
      !['GET', 'HEAD'].includes(request.method!)
    )
      requireSameOrigin(request, this.config);
    const identity = await this.verifier.verify(token);
    const user = await this.users.findOneBy({
      authIssuer: identity.issuer,
      authSubject: identity.subject,
    });
    if (!user) throw new UnauthenticatedError();
    request.user = user;
    return true;
  }
}
