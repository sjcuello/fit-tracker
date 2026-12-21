/** Domain errors: services throw these, only the exception filter knows about HTTP. */
export abstract class BaseError extends Error {
  public abstract readonly code: string;
}

export class UnauthenticatedError extends BaseError {
  public readonly code = 'UNAUTHENTICATED';
  public constructor() {
    super('A valid access token is required');
  }
}

/** The same answer for an unknown name and for a wrong password. */
export class InvalidCredentialsError extends BaseError {
  public readonly code = 'INVALID_CREDENTIALS';
  public constructor() {
    super('Wrong username or password');
  }
}

export class TooManyAttemptsError extends BaseError {
  public readonly code = 'TOO_MANY_ATTEMPTS';
  public constructor(public readonly retryAfterSeconds: number) {
    super('Too many attempts, try again later');
  }
}

export class ValidationError extends BaseError {
  public readonly code = 'VALIDATION_FAILED';
  public constructor(
    public readonly issues: { path: string; message: string }[],
  ) {
    super('The request does not match the contract');
  }
}

/** The same answer for a resource that does not exist and for one of another user. */
export class DeviceNotFoundError extends BaseError {
  public readonly code = 'DEVICE_NOT_FOUND';
  public constructor() {
    super('Device not found');
  }
}

/** The accounts without a password only hold simulated data. */
export class RealDataRefusedError extends BaseError {
  public readonly code = 'REAL_DATA_REFUSED';
  public constructor() {
    super('A development account only accepts simulated data');
  }
}

export class WorkoutNotFoundError extends BaseError {
  public readonly code = 'WORKOUT_NOT_FOUND';
  public constructor() {
    super('Workout not found');
  }
}

export class SleepSessionNotFoundError extends BaseError {
  public readonly code = 'SLEEP_SESSION_NOT_FOUND';
  public constructor() {
    super('Sleep session not found');
  }
}

export class BatchNotFoundError extends BaseError {
  public readonly code = 'BATCH_NOT_FOUND';
  public constructor() {
    super('Batch not found');
  }
}

export class BatchConflictError extends BaseError {
  public readonly code = 'BATCH_CONFLICT';
  public constructor() {
    super('This batch id was already used with other content');
  }
}

export class RevisionConflictError extends BaseError {
  public readonly code = 'REVISION_CONFLICT';
  public constructor() {
    super('A record has other content under a revision already stored');
  }
}

export class DeviceConflictError extends BaseError {
  public readonly code = 'DEVICE_CONFLICT';
  public constructor() {
    super('This device id cannot be registered');
  }
}
