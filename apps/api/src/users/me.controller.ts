import { Body, Controller, Get, Put } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ApiBearerAuth, ApiBody, ApiOkResponse } from '@nestjs/swagger';
import {
  EMPTY_PROFILE,
  meSchema,
  preferencesSchema,
  profileSchema,
  type Me,
  type Preferences,
  type Profile,
} from '@fit-tracker/contracts';
import { Repository } from 'typeorm';

import { CurrentUser } from '../auth/auth.guard.ts';
import { openApi, ZodPipe } from '../libs/zod.ts';
import { UserProfile } from './user-profile.entity.ts';
import { User } from './user.entity.ts';

@ApiBearerAuth()
@Controller('v1/me')
export class MeController {
  public constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(UserProfile)
    private readonly profiles: Repository<UserProfile>,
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

  /** Only the actor's own row; without one, nothing was given yet. */
  @Get('profile')
  @ApiOkResponse({ schema: openApi(profileSchema) })
  public async profile(@CurrentUser() user: User): Promise<Profile> {
    const row = await this.profiles.findOneBy({ userId: user.id });
    if (!row) return EMPTY_PROFILE;
    const { heightCm, weightKg, birthYear, sex } = row;
    return { heightCm, weightKg, birthYear, sex };
  }

  /** Replaces the whole profile: a value left out of the form is stored as null. */
  @Put('profile')
  @ApiBody({ schema: openApi(profileSchema) })
  @ApiOkResponse({ schema: openApi(profileSchema) })
  public async setProfile(
    @CurrentUser() user: User,
    @Body(new ZodPipe(profileSchema)) profile: Profile,
  ): Promise<Profile> {
    await this.profiles.upsert({ userId: user.id, ...profile }, ['userId']);
    return profile;
  }
}
