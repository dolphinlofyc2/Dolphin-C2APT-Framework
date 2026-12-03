export interface DolphinPlugin<Context = unknown> {
  readonly name: string;
  readonly version?: string;
  readonly dependencies?: readonly string[];
  initialize?(context: Context): void | Promise<void>;
  dispose?(context: Context): void | Promise<void>;
}

export class PluginManager<Context = unknown> {
  readonly #plugins = new Map<string, DolphinPlugin<Context>>();
  readonly #loaded: DolphinPlugin<Context>[] = [];
  #running = false;

  public register(plugin: DolphinPlugin<Context>): this {
    if (this.#running) throw new Error('Não é possível registrar plugins após start().');
    if (!plugin.name.trim()) throw new TypeError('Plugin precisa ter nome.');
    if (this.#plugins.has(plugin.name)) throw new Error(`Plugin duplicado: ${plugin.name}.`);
    this.#plugins.set(plugin.name, plugin);
    return this;
  }

  public get(name: string): DolphinPlugin<Context> | undefined {
    return this.#plugins.get(name);
  }

  public all(): readonly DolphinPlugin<Context>[] {
    return [...this.#plugins.values()];
  }

  public async start(context: Context): Promise<void> {
    if (this.#running) return;
    const ordered = this.#topologicalOrder();
    try {
      for (const plugin of ordered) {
        await plugin.initialize?.(context);
        this.#loaded.push(plugin);
      }
      this.#running = true;
    } catch (cause) {
      const rollbackErrors: unknown[] = [];
      for (const plugin of [...this.#loaded].reverse()) {
        try { await plugin.dispose?.(context); } catch (error) { rollbackErrors.push(error); }
      }
      this.#loaded.length = 0;
      if (rollbackErrors.length) {
        throw new AggregateError([cause, ...rollbackErrors], 'Falha ao iniciar plugins e ao desfazer inicializações.', { cause });
      }
      throw new Error(cause instanceof Error ? cause.message : 'Falha ao inicializar plugin.', { cause });
    }
  }

  public async stop(context: Context): Promise<void> {
    if (!this.#running && this.#loaded.length === 0) return;
    const errors: unknown[] = [];
    for (const plugin of [...this.#loaded].reverse()) {
      try { await plugin.dispose?.(context); } catch (error) { errors.push(error); }
    }
    this.#loaded.length = 0;
    this.#running = false;
    if (errors.length) throw new AggregateError(errors, 'Falha ao encerrar um ou mais plugins.');
  }

  #topologicalOrder(): DolphinPlugin<Context>[] {
    const order: DolphinPlugin<Context>[] = [];
    const visiting = new Set<string>();
    const visited = new Set<string>();
    const visit = (name: string): void => {
      if (visited.has(name)) return;
      if (visiting.has(name)) throw new Error(`Ciclo de dependências de plugins em '${name}'.`);
      const plugin = this.#plugins.get(name);
      if (!plugin) throw new Error(`Dependência de plugin não registrada: ${name}.`);
      visiting.add(name);
      for (const dependency of plugin.dependencies ?? []) visit(dependency);
      visiting.delete(name);
      visited.add(name);
      order.push(plugin);
    };
    for (const name of this.#plugins.keys()) visit(name);
    return order;
  }
}
