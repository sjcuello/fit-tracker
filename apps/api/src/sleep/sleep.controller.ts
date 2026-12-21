import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse } from '@nestjs/swagger';
import {
  sleepNightDetailSchema,
  sleepNightsSchema,
  sleepQuerySchema,
  type SleepNightDetail,
  type SleepNights,
  type SleepQuery,
} from '@fit-tracker/contracts';

import { CurrentUser } from '../auth/auth.guard.ts';
import { ApiZodQuery, openApi, ZodPipe } from '../libs/zod.ts';
import { User } from '../users/user.entity.ts';
import { SleepService } from './sleep.service.ts';

@ApiBearerAuth()
@Controller('v1/sleep')
export class SleepController {
  public constructor(private readonly sleep: SleepService) {}

  @Get('sessions')
  @ApiZodQuery(sleepQuerySchema)
  @ApiOkResponse({ schema: openApi(sleepNightsSchema) })
  public sessions(
    @CurrentUser() user: User,
    @Query(new ZodPipe(sleepQuerySchema)) query: SleepQuery,
  ): Promise<SleepNights> {
    return this.sleep.sessions(user.id, query);
  }

  @Get('sessions/:id')
  @ApiOkResponse({ schema: openApi(sleepNightDetailSchema) })
  public session(
    @CurrentUser() user: User,
    @Param('id', new ZodPipe(sleepNightDetailSchema.shape.id)) id: string,
  ): Promise<SleepNightDetail> {
    return this.sleep.session(user.id, id);
  }
}
