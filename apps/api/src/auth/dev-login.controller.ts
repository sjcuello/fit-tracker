import { Body, Controller, HttpCode, Inject, Post, Req } from '@nestjs/common';
import { ApiBody, ApiOkResponse } from '@nestjs/swagger';
import {
  devLoginSchema,
  devSessionSchema,
  type DevLogin,
  type DevSession,
} from '@fit-tracker/contracts';

import { CONFIG, type Config } from '../config.ts';
import { UnauthenticatedError } from '../libs/errors.ts';
import type { ApiRequest } from '../libs/http.ts';
import { openApi, ZodPipe } from '../libs/zod.ts';
import { Public } from './auth.guard.ts';
import { signDevToken } from './identity.ts';

const LOOPBACK = /^(127\.0\.0\.1|localhost)$/;

/** There is no password, so the route only exists when nobody else can reach the API. */
export const devLoginEnabled = (config: Config): boolean =>
  config.AUTH_MODE === 'dev' &&
  (LOOPBACK.test(config.HOST) || config.PUBLISHED_ON_LOOPBACK);

@Controller('v1/auth/dev/login')
export class DevLoginController {
  public constructor(@Inject(CONFIG) private readonly config: Config) {}

  @Public()
  @Post()
  @HttpCode(200)
  @ApiBody({ schema: openApi(devLoginSchema) })
  @ApiOkResponse({ schema: openApi(devSessionSchema) })
  public async login(
    @Req() request: ApiRequest,
    @Body(new ZodPipe(devLoginSchema)) { user }: DevLogin,
  ): Promise<DevSession> {
    // A web page can point its own domain to 127.0.0.1 (DNS rebinding): its name gives it away.
    const host = request.headers.host?.replace(/:\d+$/, '') ?? '';
    if (!LOOPBACK.test(host)) throw new UnauthenticatedError();
    return { accessToken: await signDevToken(this.config, user) };
  }
}
