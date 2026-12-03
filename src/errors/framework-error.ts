export type FrameworkErrorCode =
  | 'INVALID_STATE_TRANSITION'
  | 'MODULE_ALREADY_REGISTERED'
  | 'MODULE_DEPENDENCY_MISSING'
  | 'MODULE_DEPENDENCY_CYCLE'
  | 'EVENT_NAME_INVALID'
  | 'CONFIGURATION_INVALID';

export class FrameworkError extends Error {
  public constructor(
    public readonly code: FrameworkErrorCode,
    message: string,
    options?: ErrorOptions
  ) {
    super(message, options);
    this.name = 'FrameworkError';
  }
}
