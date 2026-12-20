import { Body, Controller, Get, Put } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ApiBearerAuth, ApiBody, ApiOkResponse } from '@nestjs/swagger';
import {
  meSchema,
  preferencesSchema,
  type Me,
  type Preferences,
} from '@fit-tracker/contracts';
import { Repository } from 'typeorm';

import { CurrentUser } from '../auth/auth.guard.ts';
import { openApi, ZodPipe } from '../libs/zod.ts';
import { User } from './user.entity.ts';

@ApiBearerAuth()
@Controller('v1/me')
export class MeController {
  public constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  @Get()
  @ApiOkResponse({ schema: openApi(meSchema) })
  public me(@CurrentUser() user: User): Me {
    return {
      id: user.id,
      displayName: user.displayName,
      timezone: user.timezone,
    };
  }

  /** The guard loads the whole row, so this is the stored value. */
  @Get('preferences')
  @ApiOkResponse({ schema: openApi(preferencesSchema) })
  public preferences(@CurrentUser() user: User): Preferences {
    return { theme: user.theme };
  }

  /** Replaces every preference; cookie callers pass the guard's same-origin check. */
  @Put('preferences')
  @ApiBody({ schema: openApi(preferencesSchema) })
  @ApiOkResponse({ schema: openApi(preferencesSchema) })
  public async setPreferences(
    @CurrentUser() user: User,
    @Body(new ZodPipe(preferencesSchema)) preferences: Preferences,
  ): Promise<Preferences> {
    await this.users.update({ id: user.id }, preferences);
    return preferences;
  }
}
