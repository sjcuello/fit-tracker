import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse } from '@nestjs/swagger';
import {
  timeseriesQuerySchema,
  timeseriesSchema,
  type Timeseries,
  type TimeseriesQuery,
} from '@fit-tracker/contracts';

import { CurrentUser } from '../auth/auth.guard.ts';
import { ApiZodQuery, openApi, ZodPipe } from '../libs/zod.ts';
import { User } from '../users/user.entity.ts';
import { MetricsService } from './metrics.service.ts';

@ApiBearerAuth()
@Controller('v1/metrics')
export class MetricsController {
  public constructor(private readonly metrics: MetricsService) {}

  @Get('timeseries')
  @ApiZodQuery(timeseriesQuerySchema)
  @ApiOkResponse({ schema: openApi(timeseriesSchema) })
  public timeseries(
    @CurrentUser() user: User,
    @Query(new ZodPipe(timeseriesQuerySchema)) query: TimeseriesQuery,
  ): Promise<Timeseries> {
    return this.metrics.timeseries(user.id, query);
  }
}
