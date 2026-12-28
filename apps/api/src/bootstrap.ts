import { randomUUID } from 'node:crypto';

import { MAX_BATCH_BYTES } from '@fit-tracker/contracts';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { AppModule } from './app.module.ts';
import type { Config } from './config.ts';
import type { ApiRequest, ApiResponse } from './libs/http.ts';

/** Shared by main and the integration tests, so both run the same application. */
export async function createApp(
  config: Config,
): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.register(config),
    { logger: ['error', 'warn'], abortOnError: false },
  );
  app.disable('x-powered-by');
  app.use((request: ApiRequest, response: ApiResponse, next: () => void) => {
    request.requestId = randomUUID();
    response.setHeader('x-request-id', request.requestId);
    next();
  });
  // After the request id, so a body it refuses also gets an answer with one.
  app.useBodyParser('json', { limit: MAX_BATCH_BYTES });
  // The web routes by hash: files only, no fallback to index.html.
  if (config.WEB_ROOT) app.useStaticAssets(config.WEB_ROOT);
  if (config.NODE_ENV !== 'production')
    SwaggerModule.setup('docs', app, () => openApiDocument(app));
  app.enableShutdownHooks();
  return app;
}

export const openApiDocument = (app: NestExpressApplication) =>
  SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Fit Tracker API')
      .setVersion('1')
      .addBearerAuth()
      .build(),
  );
