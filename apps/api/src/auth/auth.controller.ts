import { Body, Controller, HttpCode, Inject, Post, Req, Res } from '@nestjs/common';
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

import { CONFIG, type Config } from '../config.ts';
import type { ApiRequest, ApiResponse } from '../libs/http.ts';
import { openApi, ZodPipe } from '../libs/zod.ts';
import { accessToken, Public, SESSION_COOKIE } from './auth.guard.ts';
import {
  requireKnownHost,
  requireSameOrigin,
  viaHttps,
} from './local-login.ts';
import { SessionsService } from './sessions.service.ts';

/** `Secure` only by a public name or origin: the loopback is served over http. */
const cookie = (value: string, maxAge: number, secure: boolean) =>
  `${SESSION_COOKIE}=${value}; HttpOnly; SameSite=Strict; Path=/v1; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
/** The longest a browser accepts: the session expires on the server, not here. */
const COOKIE_MAX_AGE = 400 * 24 * 3600;

@Controller('v1/auth')
export class AuthController {
  public constructor(
    private readonly sessions: SessionsService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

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
    requireKnownHost(request, this.config);
    if (transport === 'cookie') requireSameOrigin(request, this.config);
    const token = await this.sessions.open(username, password);
    if (transport === 'token') return { accessToken: token };
    const secure = viaHttps(request, this.config);
    response.setHeader('set-cookie', cookie(token, COOKIE_MAX_AGE, secure));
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
    const secure = viaHttps(request, this.config);
    response.setHeader('set-cookie', cookie('', 0, secure));
  }
}
