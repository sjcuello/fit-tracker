import { Body, Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiNoContentResponse,
  ApiOkResponse,
} from '@nestjs/swagger';
import {
  loginResultSchema,
  loginSchema,
  type Login,
  type LoginResult,
} from '@fit-tracker/contracts';

import type { ApiRequest, ApiResponse } from '../libs/http.ts';
import { openApi, ZodPipe } from '../libs/zod.ts';
import { accessToken, Public, SESSION_COOKIE } from './auth.guard.ts';
import { requireLoopbackHost, requireSameOrigin } from './local-login.ts';
import { SessionsService } from './sessions.service.ts';

// ponytail: no `Secure`, because it is served over http on the loopback; add it with HTTPS.
const cookie = (value: string, maxAge: number) =>
  `${SESSION_COOKIE}=${value}; HttpOnly; SameSite=Strict; Path=/v1; Max-Age=${maxAge}`;
/** The longest a browser accepts: the session expires on the server, not here. */
const COOKIE_MAX_AGE = 400 * 24 * 3600;

@Controller('v1/auth')
export class AuthController {
  public constructor(private readonly sessions: SessionsService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  @ApiBody({ schema: openApi(loginSchema) })
  @ApiOkResponse({ schema: openApi(loginResultSchema) })
  public async login(
    @Req() request: ApiRequest,
    @Res({ passthrough: true }) response: ApiResponse,
    @Body(new ZodPipe(loginSchema)) { username, password, transport }: Login,
  ): Promise<LoginResult> {
    requireLoopbackHost(request);
    if (transport === 'cookie') requireSameOrigin(request);
    const token = await this.sessions.open(username, password);
    if (transport === 'token') return { accessToken: token };
    response.setHeader('set-cookie', cookie(token, COOKIE_MAX_AGE));
    return {};
  }

  @Post('logout')
  @HttpCode(204)
  @ApiBearerAuth()
  @ApiNoContentResponse()
  public async logout(
    @Req() request: ApiRequest,
    @Res({ passthrough: true }) response: ApiResponse,
  ): Promise<void> {
    await this.sessions.close(accessToken(request)!);
    response.setHeader('set-cookie', cookie('', 0));
  }
}
