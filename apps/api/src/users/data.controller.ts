import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOkResponse } from '@nestjs/swagger';
import {
  dataDeletionResultSchema,
  dataDeletionSchema,
  type DataDeletion,
  type DataDeletionResult,
} from '@fit-tracker/contracts';
import { DataSource } from 'typeorm';

import { CurrentUser } from '../auth/auth.guard.ts';
import { openApi, ZodPipe } from '../libs/zod.ts';
import { User } from './user.entity.ts';

/** Every table with health data of a user, by its own user_id. Segments go with their session (ON DELETE CASCADE). */
const TABLES = {
  minuteMetrics: 'minute_metrics',
  sleepSessions: 'sleep_sessions',
  workouts: 'workouts',
  syncBatches: 'sync_batches',
  profiles: 'user_profiles',
} as const;

@ApiBearerAuth()
@Controller('v1/me/data')
export class DataController {
  public constructor(private readonly database: DataSource) {}

  /**
   * Deletes the health data of the actor, all or nothing. The account, its bands and its theme stay,
   * so the phone can keep sending. The body only confirms: it cannot name another user.
   */
  @Post('delete')
  @HttpCode(200)
  @ApiBody({ schema: openApi(dataDeletionSchema) })
  @ApiOkResponse({ schema: openApi(dataDeletionResultSchema) })
  public async delete(
    @CurrentUser() user: User,
    @Body(new ZodPipe(dataDeletionSchema)) _confirmed: DataDeletion,
  ): Promise<DataDeletionResult> {
    return this.database.transaction(async manager => {
      const deleted = {} as DataDeletionResult;
      for (const [key, table] of Object.entries(TABLES)) {
        // Table names come from the constant above, never from the request.
        const [, count]: [unknown, number] = await manager.query(
          `DELETE FROM ${table} WHERE user_id = $1`,
          [user.id],
        );
        deleted[key as keyof DataDeletionResult] = count;
      }
      return deleted;
    });
  }
}
