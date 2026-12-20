import { Body, Controller, HttpCode, Inject, Post, Req } from '@nestjs/common';
import { ApiBody, ApiOkResponse } from '@nestjs/swagger';
import {
  devLoginSchema,
  devSessionSchema,
  type DevLogin,
  type DevSession,
} from '@fit-tracker/contracts';

import { CONFIG, type Config } from '../config.ts';
import type { ApiRequest } from '../libs/http.ts';
import { openApi, ZodPipe } from '../libs/zod.ts';
import { Public } from './auth.guard.ts';
import { signDevToken } from './identity.ts';
import { requireLoopbackHost } from './local-login.ts';

/** Without a password, and only for the synthetic accounts. */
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
    requireLoopbackHost(request);
    return { accessToken: await signDevToken(this.config, user) };
  }
}
