import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOkResponse } from '@nestjs/swagger';
import {
  syncBatchAckSchema,
  syncBatchSchema,
  type SyncBatch,
  type SyncBatchAck,
} from '@fit-tracker/contracts';

import { CurrentUser } from '../auth/auth.guard.ts';
import { openApi, ZodPipe } from '../libs/zod.ts';
import { User } from '../users/user.entity.ts';
import { SyncService } from './sync.service.ts';

@ApiBearerAuth()
@Controller('v1/sync/batches')
export class SyncController {
  public constructor(private readonly sync: SyncService) {}

  @Post()
  @HttpCode(200)
  @ApiBody({ schema: openApi(syncBatchSchema) })
  @ApiOkResponse({ schema: openApi(syncBatchAckSchema) })
  public ingest(
    @CurrentUser() user: User,
    @Body(new ZodPipe(syncBatchSchema)) batch: SyncBatch,
  ): Promise<SyncBatchAck> {
    return this.sync.ingest(user.id, batch);
  }

  @Get(':id')
  @ApiOkResponse({ schema: openApi(syncBatchAckSchema) })
  public get(
    @CurrentUser() user: User,
    @Param('id', new ZodPipe(syncBatchSchema.shape.batchId)) id: string,
  ): Promise<SyncBatchAck> {
    return this.sync.get(user.id, id);
  }
}
