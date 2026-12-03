import { FrameworkError } from '../errors/framework-error.js';

export type LifecycleState =
  | 'CREATED'
  | 'INITIALIZING'
  | 'READY'
  | 'RUNNING'
  | 'STOPPING'
  | 'STOPPED'
  | 'FAILED';

const TRANSITIONS: Readonly<Record<LifecycleState, readonly LifecycleState[]>> = {
  CREATED: ['INITIALIZING', 'STOPPING', 'FAILED'],
  INITIALIZING: ['READY', 'STOPPING', 'FAILED'],
  READY: ['RUNNING', 'STOPPING', 'FAILED'],
  RUNNING: ['STOPPING', 'FAILED'],
  STOPPING: ['STOPPED', 'FAILED'],
  STOPPED: [],
  FAILED: ['STOPPING']
};

export class LifecycleManager {
  #state: LifecycleState = 'CREATED';
  #failure: Error | undefined;

  public get state(): LifecycleState {
    return this.#state;
  }

  public get failure(): Error | undefined {
    return this.#failure;
  }

  public transition(next: LifecycleState): void {
    if (!TRANSITIONS[this.#state].includes(next)) {
      throw new FrameworkError(
        'INVALID_STATE_TRANSITION',
        `Transição de ciclo de vida inválida: ${this.#state} -> ${next}.`
      );
    }
    this.#state = next;
  }

  public fail(error: Error): void {
    if (this.#state === 'STOPPED') {
      throw new FrameworkError('INVALID_STATE_TRANSITION', 'Uma aplicação parada não pode falhar novamente.');
    }
    this.#failure = error;
    if (this.#state !== 'FAILED') this.#state = 'FAILED';
  }
}
