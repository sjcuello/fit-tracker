import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse } from '@nestjs/swagger';
import {
  workoutDetailSchema,
  workoutQuerySchema,
  workoutsSchema,
  type WorkoutDetail,
  type WorkoutQuery,
  type Workouts,
} from '@fit-tracker/contracts';

import { CurrentUser } from '../auth/auth.guard.ts';
import { ApiZodQuery, openApi, ZodPipe } from '../libs/zod.ts';
import { User } from '../users/user.entity.ts';
import { WorkoutsService } from './workouts.service.ts';

@ApiBearerAuth()
@Controller('v1/workouts')
export class WorkoutsController {
  public constructor(private readonly workouts: WorkoutsService) {}

  @Get()
  @ApiZodQuery(workoutQuerySchema)
  @ApiOkResponse({ schema: openApi(workoutsSchema) })
  public list(
    @CurrentUser() user: User,
    @Query(new ZodPipe(workoutQuerySchema)) query: WorkoutQuery,
  ): Promise<Workouts> {
    return this.workouts.list(user.id, query);
  }

  @Get(':id')
  @ApiOkResponse({ schema: openApi(workoutDetailSchema) })
  public get(
    @CurrentUser() user: User,
    @Param('id', new ZodPipe(workoutDetailSchema.shape.id)) id: string,
  ): Promise<WorkoutDetail> {
    return this.workouts.get(user.id, id);
  }
}
