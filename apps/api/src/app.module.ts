import { Module, type DynamicModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthController } from './auth/auth.controller.ts';
import { AuthGuard } from './auth/auth.guard.ts';
import { DevLoginController } from './auth/dev-login.controller.ts';
import { DevIdentityVerifier, IdentityVerifier } from './auth/identity.ts';
import { localLoginEnabled } from './auth/local-login.ts';
import { SessionsService } from './auth/sessions.service.ts';
import { CONFIG, type Config } from './config.ts';
import { DeviceEntity } from './devices/device.entity.ts';
import { DevicesController } from './devices/devices.controller.ts';
import { DevicesService } from './devices/devices.service.ts';
import { ExportController } from './export/export.controller.ts';
import { ExportService } from './export/export.service.ts';
import { HealthController } from './health/health.controller.ts';
import { ApiExceptionFilter } from './libs/exception.filter.ts';
import { MetricsController } from './metrics/metrics.controller.ts';
import { MetricsService } from './metrics/metrics.service.ts';
import { SleepController } from './sleep/sleep.controller.ts';
import { SleepService } from './sleep/sleep.service.ts';
import { SyncController } from './sync/sync.controller.ts';
import { SyncService } from './sync/sync.service.ts';
import { DataController } from './users/data.controller.ts';
import { WorkoutsController } from './workouts/workouts.controller.ts';
import { WorkoutsService } from './workouts/workouts.service.ts';
import { MeController } from './users/me.controller.ts';
import { UserProfile } from './users/user-profile.entity.ts';
import { User } from './users/user.entity.ts';

@Module({})
export class AppModule {
  public static register(config: Config): DynamicModule {
    const entities = [User, DeviceEntity, UserProfile];
    return {
      module: AppModule,
      imports: [
        TypeOrmModule.forRoot({
          type: 'postgres',
          url: config.DATABASE_URL,
          entities,
          // The schema belongs to infra/db/migrations (ADR 0007).
          synchronize: false,
          logging: false,
          retryAttempts: 3,
          retryDelay: 1000,
        }),
        TypeOrmModule.forFeature(entities),
      ],
      controllers: [
        HealthController,
        MeController,
        DataController,
        DevicesController,
        SyncController,
        MetricsController,
        SleepController,
        WorkoutsController,
        ExportController,
        // `password`: the logins of the synthetic users are not even mounted.
        ...(config.AUTH_MODE === 'password'
          ? [AuthController]
          : localLoginEnabled(config)
            ? [AuthController, DevLoginController]
            : []),
      ],
      providers: [
        { provide: CONFIG, useValue: config },
        DevicesService,
        SyncService,
        MetricsService,
        SleepService,
        WorkoutsService,
        ExportService,
        SessionsService,
        {
          provide: IdentityVerifier,
          // `password`: only sessions; a signed development token is refused.
          useFactory: (sessions: SessionsService): IdentityVerifier =>
            config.AUTH_MODE === 'dev'
              ? new DevIdentityVerifier(config, sessions)
              : sessions,
          inject: [SessionsService],
        },
        { provide: APP_GUARD, useClass: AuthGuard },
        { provide: APP_FILTER, useClass: ApiExceptionFilter },
      ],
    };
  }
}
