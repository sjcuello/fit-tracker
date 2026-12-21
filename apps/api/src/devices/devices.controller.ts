import { Body, Controller, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOkResponse } from '@nestjs/swagger';
import {
  deviceRegistrationSchema,
  deviceSchema,
  deviceUpdateSchema,
  type Device,
  type DeviceRegistration,
  type DeviceUpdate,
} from '@fit-tracker/contracts';

import { CurrentUser } from '../auth/auth.guard.ts';
import { openApi, ZodPipe } from '../libs/zod.ts';
import { User } from '../users/user.entity.ts';
import { DevicesService } from './devices.service.ts';

@ApiBearerAuth()
@Controller('v1/devices')
export class DevicesController {
  public constructor(private readonly devices: DevicesService) {}

  /** 200 both for a new device and for one already registered: the call is idempotent. */
  @Post()
  @HttpCode(200)
  @ApiBody({ schema: openApi(deviceRegistrationSchema) })
  @ApiOkResponse({ schema: openApi(deviceSchema) })
  public register(
    @CurrentUser() user: User,
    @Body(new ZodPipe(deviceRegistrationSchema)) device: DeviceRegistration,
  ): Promise<Device> {
    return this.devices.register(user.id, device);
  }

  @Get()
  @ApiOkResponse({ schema: openApi(deviceSchema.array()) })
  public list(@CurrentUser() user: User): Promise<Device[]> {
    return this.devices.list(user.id);
  }

  @Get(':id')
  @ApiOkResponse({ schema: openApi(deviceSchema) })
  public get(
    @CurrentUser() user: User,
    @Param('id', new ZodPipe(deviceSchema.shape.id)) id: string,
  ): Promise<Device> {
    return this.devices.get(user.id, id);
  }

  @Patch(':id')
  @ApiBody({ schema: openApi(deviceUpdateSchema) })
  @ApiOkResponse({ schema: openApi(deviceSchema) })
  public update(
    @CurrentUser() user: User,
    @Param('id', new ZodPipe(deviceSchema.shape.id)) id: string,
    @Body(new ZodPipe(deviceUpdateSchema)) change: DeviceUpdate,
  ): Promise<Device> {
    return this.devices.update(user.id, id, change);
  }
}
