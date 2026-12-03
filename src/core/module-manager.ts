import { FrameworkError } from '../errors/framework-error.js';
import { DependencyManager } from './dependency-manager.js';

export interface FrameworkModule<Context = unknown> {
  readonly id: string;
  readonly dependencies?: readonly string[];
  initialize?(context: Context): void | Promise<void>;
  shutdown?(context: Context): void | Promise<void>;
}

export class ModuleManager<Context = unknown> {
  readonly #modules = new Map<string, FrameworkModule<Context>>();
  readonly #initialized: FrameworkModule<Context>[] = [];
  readonly #dependencies = new DependencyManager();

  public register(module: FrameworkModule<Context>): void {
    const id = module.id.trim();
    if (id.length === 0) throw new TypeError('O identificador do módulo não pode ser vazio.');
    if (this.#modules.has(id)) {
      throw new FrameworkError('MODULE_ALREADY_REGISTERED', `Módulo já registrado: ${id}.`);
    }
    this.#modules.set(id, module);
  }

  public get registeredIds(): readonly string[] {
    return [...this.#modules.keys()];
  }

  public async initialize(context: Context): Promise<void> {
    const graph = new Map([...this.#modules].map(([id, module]) => [id, module.dependencies ?? []]));
    const ordered = this.#dependencies.sort(graph);

    try {
      for (const id of ordered) {
        const module = this.#modules.get(id);
        if (!module) continue;
        await module.initialize?.(context);
        this.#initialized.push(module);
      }
    } catch (error) {
      const rollbackErrors = await this.#shutdownInitialized(context);
      if (rollbackErrors.length > 0) {
        throw new AggregateError(
          [error, ...rollbackErrors],
          'Falha ao inicializar módulos e executar rollback.',
          { cause: error }
        );
      }
      throw new Error('Falha ao inicializar um módulo.', { cause: error });
    }
  }

  public async shutdown(context: Context): Promise<void> {
    const errors = await this.#shutdownInitialized(context);
    if (errors.length > 0) throw new AggregateError(errors, 'Um ou mais módulos falharam durante o encerramento.');
  }

  async #shutdownInitialized(context: Context): Promise<Error[]> {
    const errors: Error[] = [];
    for (const module of this.#initialized.splice(0).reverse()) {
      try {
        await module.shutdown?.(context);
      } catch (error) {
        errors.push(error instanceof Error ? error : new Error(String(error)));
      }
    }
    return errors;
  }
}
