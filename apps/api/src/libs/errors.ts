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

export class ValidationError extends BaseError {
  public readonly code = 'VALIDATION_FAILED';
  public constructor(
    public readonly issues: { path: string; message: string }[],
  ) {
    super('The request does not match the contract');
  }
}

export class DeviceConflictError extends BaseError {
  public readonly code = 'DEVICE_CONFLICT';
  public constructor() {
    super('This device id cannot be registered');
  }
}
