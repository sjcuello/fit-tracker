import {
  createParamDecorator,
  Injectable,
  SetMetadata,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { UnauthenticatedError } from '../libs/errors.ts';
import type { ApiRequest } from '../libs/http.ts';
import { User } from '../users/user.entity.ts';
import { IdentityVerifier, type Identity } from './identity.ts';

const PUBLIC = 'public';
/** Opts a route out of authentication; everything else requires it. */
export const Public = () => SetMetadata(PUBLIC, true);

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
  ) {}

  public async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<ApiRequest>();
    const token = /^Bearer (\S+)$/i.exec(
      request.headers.authorization ?? '',
    )?.[1];
    if (!token) throw new UnauthenticatedError();
    let identity: Identity;
    try {
      identity = await this.verifier.verify(token);
    } catch {
      throw new UnauthenticatedError();
    }
    const user = await this.users.findOneBy({
      authIssuer: identity.issuer,
      authSubject: identity.subject,
    });
    if (!user) throw new UnauthenticatedError();
    request.user = user;
    return true;
  }
}
