import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse } from '@nestjs/swagger';
import { meSchema, type Me } from '@fit-tracker/contracts';

import { CurrentUser } from '../auth/auth.guard.ts';
import { openApi } from '../libs/zod.ts';
import { User } from './user.entity.ts';

@ApiBearerAuth()
@Controller('v1/me')
export class MeController {
  @Get()
  @ApiOkResponse({ schema: openApi(meSchema) })
  public me(@CurrentUser() user: User): Me {
    return {
      id: user.id,
      displayName: user.displayName,
      timezone: user.timezone,
    };
  }
}
