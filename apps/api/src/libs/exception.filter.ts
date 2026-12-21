import {
  Catch,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { ApiError } from '@fit-tracker/contracts';

import {
  BaseError,
  BatchConflictError,
  BatchNotFoundError,
  DeviceConflictError,
  DeviceNotFoundError,
  InvalidCredentialsError,
  RealDataRefusedError,
  RevisionConflictError,
  SleepSessionNotFoundError,
  WorkoutNotFoundError,
  TooManyAttemptsError,
  UnauthenticatedError,
  ValidationError,
} from './errors.ts';
import type { ApiRequest, ApiResponse } from './http.ts';

const STATUS = new Map<unknown, number>([
  [ValidationError, 400],
  [UnauthenticatedError, 401],
  [InvalidCredentialsError, 401],
  [RealDataRefusedError, 403],
  [DeviceNotFoundError, 404],
  [BatchNotFoundError, 404],
  [SleepSessionNotFoundError, 404],
  [WorkoutNotFoundError, 404],
  [DeviceConflictError, 409],
  [BatchConflictError, 409],
  [RevisionConflictError, 409],
  [TooManyAttemptsError, 429],
]);

/** Status of Nest's HttpException and of the body parser errors. 503 is readiness, not a failure. */
function expectedStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const { status } = error as { status?: unknown };
  return typeof status === 'number' &&
    ((status >= 400 && status < 500) || status === 503)
    ? status
    : undefined;
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('Api');

  public catch(error: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const requestId = http.getRequest<ApiRequest>().requestId;
    const reply = (status: number, body: Omit<ApiError, 'requestId'>) =>
      http
        .getResponse<ApiResponse>()
        .status(status)
        .json({ ...body, requestId });

    const known = error instanceof BaseError && STATUS.get(error.constructor);
    if (known) {
      if (error instanceof TooManyAttemptsError)
        http
          .getResponse<ApiResponse>()
          .setHeader('retry-after', error.retryAfterSeconds);
      reply(known, {
        code: error.code,
        message: error.message,
        ...(error instanceof ValidationError ? { issues: error.issues } : {}),
      });
      return;
    }
    const status = expectedStatus(error);
    if (status) {
      reply(status, {
        code: `HTTP_${status}`,
        message: 'The request could not be processed',
      });
      return;
    }
    // Neither the message nor the driver detail: both can quote the data of the request.
    const { name, code, stack } = error as Error & { code?: string };
    const frames = stack?.split('\n').filter(l => /^\s+at /.test(l));
    this.logger.error(
      `${requestId} ${name} ${code ?? ''}\n${frames?.join('\n') ?? ''}`,
    );
    reply(500, { code: 'INTERNAL', message: 'Unexpected error' });
  }
}
