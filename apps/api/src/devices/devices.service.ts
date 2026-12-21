import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Device, DeviceRegistration, DeviceUpdate } from '@fit-tracker/contracts';
import { Repository } from 'typeorm';

import { DeviceConflictError, DeviceNotFoundError } from '../libs/errors.ts';
import { DeviceEntity } from './device.entity.ts';

const toDevice = (d: DeviceEntity): Device => ({
  id: d.id,
  manufacturer: d.manufacturer,
  model: d.model,
  ...(d.firmware === null ? {} : { firmware: d.firmware }),
  ...(d.nickname === null ? {} : { nickname: d.nickname }),
  ...(d.unpairedAt === null ? {} : { unpairedAt: d.unpairedAt.toISOString() }),
  createdAt: d.createdAt.toISOString(),
  updatedAt: d.updatedAt.toISOString(),
});

@Injectable()
export class DevicesService {
  public constructor(
    @InjectRepository(DeviceEntity)
    private readonly devices: Repository<DeviceEntity>,
  ) {}

  /**
   * Idempotent: registering an own device again updates it. One statement, so two requests at once
   * cannot both insert, and the owner never changes. An absent firmware keeps the known one.
   */
  public async register(
    userId: string,
    device: DeviceRegistration,
  ): Promise<Device> {
    const rows: unknown[] = await this.devices.query(
      `INSERT INTO devices (id, user_id, manufacturer, model, firmware) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (id) DO UPDATE SET
         manufacturer = excluded.manufacturer, model = excluded.model,
         firmware = coalesce(excluded.firmware, devices.firmware), updated_at = now()
       WHERE devices.user_id = excluded.user_id
       RETURNING id`,
      [
        device.id,
        userId,
        device.manufacturer,
        device.model,
        device.firmware ?? null,
      ],
    );
    if (rows.length === 0) throw new DeviceConflictError();
    return toDevice(
      await this.devices.findOneByOrFail({ id: device.id, userId }),
    );
  }

  /** Every read of a device's data goes through here. */
  public async assertOwned(userId: string, deviceId: string): Promise<void> {
    if (!(await this.devices.existsBy({ id: deviceId, userId })))
      throw new DeviceNotFoundError();
  }

  /** Another user's device is as absent as one that does not exist. */
  public async get(userId: string, deviceId: string): Promise<Device> {
    const row = await this.devices.findOneBy({ id: deviceId, userId });
    if (!row) throw new DeviceNotFoundError();
    return toDevice(row);
  }

  /** Only the owner's device; another one is the same 404 as none. */
  public async update(
    userId: string,
    deviceId: string,
    change: DeviceUpdate,
  ): Promise<Device> {
    const { affected } = await this.devices.update(
      { id: deviceId, userId },
      {
        ...('nickname' in change ? { nickname: change.nickname } : {}),
        ...(change.paired === undefined
          ? {}
          : { unpairedAt: change.paired ? null : () => 'coalesce(unpaired_at, now())' }),
        updatedAt: () => 'now()',
      },
    );
    if (!affected) throw new DeviceNotFoundError();
    return this.get(userId, deviceId);
  }

  public async list(userId: string): Promise<Device[]> {
    const rows = await this.devices.find({
      where: { userId },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
    return rows.map(toDevice);
  }
}
