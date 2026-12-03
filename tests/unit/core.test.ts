import { describe, expect, it, vi } from 'vitest';
import { Application } from '../../src/core/application.js';
import { DependencyManager } from '../../src/core/dependency-manager.js';
import { LifecycleManager } from '../../src/core/lifecycle-manager.js';
import { ModuleManager } from '../../src/core/module-manager.js';
import { FrameworkError } from '../../src/errors/framework-error.js';
import { Logger } from '../../src/logger/logger.js';

describe('LifecycleManager', () => {
  it('permite estados válidos e registra erro terminal', () => {
    const lifecycle = new LifecycleManager();
    lifecycle.transition('INITIALIZING');
    lifecycle.transition('READY');
    lifecycle.transition('RUNNING');
    lifecycle.transition('STOPPING');
    lifecycle.transition('STOPPED');
    expect(lifecycle.state).toBe('STOPPED');
    expect(() => lifecycle.fail(new Error('late'))).toThrow(FrameworkError);
  });

  it('rejeita transição inválida e registra falha', () => {
    const lifecycle = new LifecycleManager();
    expect(() => lifecycle.transition('RUNNING')).toThrow(/inválida/);
    const error = new Error('boom');
    lifecycle.fail(error);
    expect(lifecycle.state).toBe('FAILED');
    expect(lifecycle.failure).toBe(error);
  });
});

describe('DependencyManager', () => {
  const manager = new DependencyManager();

  it('ordena dependências antes de seus consumidores', () => {
    const result = manager.sort(new Map([
      ['tickets', ['storage']],
      ['storage', []],
      ['logging', []]
    ]));
    expect(result.indexOf('storage')).toBeLessThan(result.indexOf('tickets'));
  });

  it('rejeita dependências não registradas e ciclos', () => {
    expect(() => manager.sort(new Map([['a', ['missing']]]))).toThrow(/não registrado/);
    expect(() => manager.sort(new Map([['a', ['b']], ['b', ['a']]]))).toThrow(/circular/);
  });
});

describe('ModuleManager', () => {
  it('inicializa pela ordem topológica e encerra em ordem inversa', async () => {
    const order: string[] = [];
    const manager = new ModuleManager();
    manager.register({ id: 'consumer', dependencies: ['storage'], initialize: () => { order.push('init-consumer'); }, shutdown: () => { order.push('stop-consumer'); } });
    manager.register({ id: 'storage', initialize: () => { order.push('init-storage'); }, shutdown: () => { order.push('stop-storage'); } });
    await manager.initialize({});
    await manager.shutdown({});
    expect(order).toEqual(['init-storage', 'init-consumer', 'stop-consumer', 'stop-storage']);
  });

  it('rejeita IDs duplicados e faz rollback de falha de inicialização', async () => {
    const manager = new ModuleManager();
    const shutdown = vi.fn();
    manager.register({ id: 'one', shutdown });
    manager.register({ id: 'two', dependencies: ['one'], initialize: () => { throw new Error('broken'); } });
    expect(() => manager.register({ id: 'one' })).toThrow(/já registrado/);
    await expect(manager.initialize({})).rejects.toThrow('Falha ao inicializar um módulo.');
    expect(shutdown).toHaveBeenCalledOnce();
  });

  it('preserva a falha inicial e erros de rollback no AggregateError', async () => {
    const manager = new ModuleManager();
    manager.register({ id: 'first', shutdown: () => { throw new Error('rollback failed'); } });
    manager.register({ id: 'second', dependencies: ['first'], initialize: () => { throw new Error('init failed'); } });
    const operation = manager.initialize({});
    await expect(operation).rejects.toBeInstanceOf(AggregateError);
    await operation.catch((error: unknown) => {
      expect(error).toBeInstanceOf(AggregateError);
      expect((error as AggregateError).errors).toHaveLength(2);
    });
  });

  it('coleta falhas de encerramento em vez de interromper o rollback', async () => {
    const manager = new ModuleManager();
    const later = vi.fn(() => { throw new Error('close failed'); });
    manager.register({ id: 'module', shutdown: later });
    await manager.initialize({});
    await expect(manager.shutdown({})).rejects.toBeInstanceOf(AggregateError);
    expect(later).toHaveBeenCalledOnce();
  });
});

describe('Application', () => {
  const logger = (): Logger => new Logger({ sink: vi.fn() });

  it('inicializa, inicia e encerra com segurança', async () => {
    const app = new Application({ logger: logger() });
    const close = vi.fn();
    app.registerModule({ id: 'sample', shutdown: close });
    await app.initialize();
    expect(app.lifecycle.state).toBe('READY');
    app.start();
    await app.stop();
    await app.stop();
    expect(close).toHaveBeenCalledOnce();
    expect(app.lifecycle.state).toBe('STOPPED');
  });

  it('marca falha se inicialização de módulo falhar', async () => {
    const app = new Application({ logger: logger() });
    app.registerModule({ id: 'fail', initialize: () => { throw new Error('init failed'); } });
    await expect(app.initialize()).rejects.toMatchObject({
      message: 'Falha ao inicializar um módulo.',
      cause: expect.objectContaining({ message: 'init failed' })
    });
    expect(app.lifecycle.state).toBe('FAILED');
  });

  it('impede registrar módulos após a inicialização', async () => {
    const app = new Application({ logger: logger() });
    await app.initialize();
    expect(() => app.registerModule({ id: 'late' })).toThrow(/CREATED/);
    await app.stop();
  });

  it('compartilha a promessa enquanto um encerramento está em andamento', async () => {
    const app = new Application({ logger: logger() });
    app.registerModule({ id: 'slow', shutdown: async () => { await new Promise((resolve) => setTimeout(resolve, 5)); } });
    await app.initialize();
    const firstStop = app.stop();
    const secondStop = app.stop();
    expect(secondStop).toBe(firstStop);
    await Promise.all([firstStop, secondStop]);
    expect(app.lifecycle.state).toBe('STOPPED');
  });

  it('marca falha quando um módulo não encerra com sucesso', async () => {
    const app = new Application({ logger: logger() });
    app.registerModule({ id: 'broken-close', shutdown: () => { throw new Error('close failed'); } });
    await app.initialize();
    await expect(app.stop()).rejects.toBeInstanceOf(AggregateError);
    expect(app.lifecycle.state).toBe('FAILED');
  });
});

describe('entrada pública', () => {
  it('expõe exports nomeados da fundação', async () => {
    const api = await import('../../src/index.js');
    expect(Object.keys(api)).toContain('Application');
    expect(Object.keys(api)).toContain('FrameworkError');
  });
});
