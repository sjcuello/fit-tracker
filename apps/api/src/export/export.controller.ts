import { Readable } from 'node:stream';

import { Controller, Get, StreamableFile } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse } from '@nestjs/swagger';
import { dataExportSchema } from '@fit-tracker/contracts';

import { CurrentUser } from '../auth/auth.guard.ts';
import { openApi } from '../libs/zod.ts';
import { User } from '../users/user.entity.ts';
import { ExportService } from './export.service.ts';

@ApiBearerAuth()
@Controller('v1/export')
export class ExportController {
  public constructor(private readonly exports: ExportService) {}

  /** The owner comes from the token: there is no parameter that could name another user. */
  @Get()
  @ApiOkResponse({ schema: openApi(dataExportSchema) })
  public async export(@CurrentUser() user: User): Promise<StreamableFile> {
    const json = this.exports.json(user);
    // Up to the first chunk a failure still is an ordinary 500 with its request id.
    const first = await json.next();
    // The generator itself goes to the stream: a client that leaves ends it, releasing its connection.
    const stream = Readable.from(json);
    stream.unshift(first.value);
    // Afterwards Nest cuts the connection on a failure, so a broken file never looks whole.
    return new StreamableFile(stream, {
      type: 'application/json; charset=utf-8',
      disposition: `attachment; filename="fit-tracker-${new Date().toISOString().slice(0, 10)}.json"`,
    });
  }
}
