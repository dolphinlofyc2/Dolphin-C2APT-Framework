import { EventManager } from './event-manager.js';
import { LifecycleManager } from './lifecycle-manager.js';
import { ModuleManager, type FrameworkModule } from './module-manager.js';
import { Logger } from '../logger/logger.js';

export interface ApplicationContext {
  readonly events: EventManager;
  readonly logger: Logger;
}

export interface ApplicationOptions {
  logger?: Logger;
}

export class Application {
  readonly lifecycle = new LifecycleManager();
  readonly events = new EventManager();
  readonly logger: Logger;
  readonly #modules = new ModuleManager<ApplicationContext>();
  readonly #context: ApplicationContext;
  #stopPromise: Promise<void> | undefined;

  public constructor(options: ApplicationOptions = {}) {
    this.logger = options.logger ?? new Logger();
    this.#context = Object.freeze({ events: this.events, logger: this.logger });
  }

  public registerModule(module: FrameworkModule<ApplicationContext>): void {
    if (this.lifecycle.state !== 'CREATED') {
      throw new Error('Módulos só podem ser registrados enquanto a aplicação está em CREATED.');
    }
    this.#modules.register(module);
  }

  public async initialize(): Promise<void> {
    this.lifecycle.transition('INITIALIZING');
    try {
      await this.#modules.initialize(this.#context);
      this.lifecycle.transition('READY');
      this.logger.info('Aplicação inicializada.', { moduleCount: this.#modules.registeredIds.length });
    } catch (error) {
      const normalized = error instanceof Error ? error : new Error(String(error));
      this.lifecycle.fail(normalized);
      this.logger.error('Falha durante a inicialização.', { errorName: normalized.name });
      throw normalized;
    }
  }

  public start(): void {
    this.lifecycle.transition('RUNNING');
    this.logger.info('Aplicação em execução.');
  }

  public stop(): Promise<void> {
    if (this.lifecycle.state === 'STOPPED') return Promise.resolve();
    if (this.#stopPromise) return this.#stopPromise;
    this.#stopPromise = this.#performStop();
    return this.#stopPromise;
  }

  async #performStop(): Promise<void> {
    this.lifecycle.transition('STOPPING');
    this.events.removeAll();
    try {
      await this.#modules.shutdown(this.#context);
      this.lifecycle.transition('STOPPED');
      this.logger.info('Aplicação encerrada com segurança.');
    } catch (error) {
      const normalized = error instanceof Error ? error : new Error(String(error));
      this.lifecycle.fail(normalized);
      throw normalized;
    }
  }
}
