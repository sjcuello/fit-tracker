import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOkResponse } from '@nestjs/swagger';
import {
  syncBatchAckSchema,
  syncBatchSchema,
  syncStatusSchema,
  type SyncBatch,
  type SyncBatchAck,
  type SyncStatus,
} from '@fit-tracker/contracts';

import { CurrentUser } from '../auth/auth.guard.ts';
import { openApi, ZodPipe } from '../libs/zod.ts';
import { User } from '../users/user.entity.ts';
import { SyncService } from './sync.service.ts';

@ApiBearerAuth()
@Controller('v1/sync')
export class SyncController {
  public constructor(private readonly sync: SyncService) {}

  @Post('batches')
  @HttpCode(200)
  @ApiBody({ schema: openApi(syncBatchSchema) })
  @ApiOkResponse({ schema: openApi(syncBatchAckSchema) })
  public ingest(
    @CurrentUser() user: User,
    @Body(new ZodPipe(syncBatchSchema)) batch: SyncBatch,
  ): Promise<SyncBatchAck> {
    return this.sync.ingest(user, batch);
  }

  @Get('batches/:id')
  @ApiOkResponse({ schema: openApi(syncBatchAckSchema) })
  public get(
    @CurrentUser() user: User,
    @Param('id', new ZodPipe(syncBatchSchema.shape.batchId)) id: string,
  ): Promise<SyncBatchAck> {
    return this.sync.get(user.id, id);
  }

  @Get('status')
  @ApiOkResponse({ schema: openApi(syncStatusSchema) })
  public status(@CurrentUser() user: User): Promise<SyncStatus> {
    return this.sync.status(user.id);
  }
}
