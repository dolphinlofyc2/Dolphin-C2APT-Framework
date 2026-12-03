import { describe, expect, it } from 'vitest';
import { MemoryCache } from '../../src/cache/memory-cache.js';
import { PluginManager } from '../../src/plugins/plugin-manager.js';
import { CooldownTracker, formatDuration, pageWindow, parseDuration } from '../../src/utils/index.js';

describe('MemoryCache', () => {
  it('preserva valores falsy e expira entradas pelo relógio injetado', async () => {
    let now = 100;
    const cache = new MemoryCache({ clock: () => now });
    await cache.set('zero', 0, { ttlMs: 10 });
    expect(await cache.get('zero')).toBe(0);
    now = 110;
    expect(await cache.get('zero')).toBeNull();
    expect(await cache.has('zero')).toBe(false);
  });

  it('rejeita chaves vazias e operações depois do close', async () => {
    const cache = new MemoryCache();
    await expect(cache.set(' ', 1)).rejects.toThrow();
    await expect(cache.get(' ')).rejects.toThrow();
    await expect(cache.has(' ')).rejects.toThrow();
    await expect(cache.delete(' ')).rejects.toThrow();
    await cache.close();
    await expect(cache.get('x')).rejects.toThrow();
  });
});

describe('PluginManager', () => {
  it('rejeita plugins sem nome ou repetidos e mantém start/stop idempotentes', async () => {
    const manager = new PluginManager<object>();
    expect(() => manager.register({ name: ' ' })).toThrow(/nome/u);
    manager.register({ name: 'base' });
    expect(() => manager.register({ name: 'base' })).toThrow(/duplicado/u);
    await manager.stop({});
    await manager.start({});
    await manager.start({});
    expect(() => manager.register({ name: 'late' })).toThrow(/após start/u);
    await manager.stop({});
    await manager.stop({});
  });

  it('inicia por dependência e encerra em ordem inversa', async () => {
    const order: string[] = [];
    const manager = new PluginManager<object>();
    manager.register({ name: 'child', dependencies: ['base'], initialize: () => { order.push('start-child'); }, dispose: () => { order.push('stop-child'); } });
    manager.register({ name: 'base', initialize: () => { order.push('start-base'); }, dispose: () => { order.push('stop-base'); } });
    await manager.start({});
    await manager.stop({});
    expect(order).toEqual(['start-base', 'start-child', 'stop-child', 'stop-base']);
  });

  it('faz rollback das inicializações já concluídas se um plugin falhar', async () => {
    const order: string[] = [];
    const manager = new PluginManager<object>();
    manager.register({ name: 'ok', initialize: () => { order.push('start'); }, dispose: () => { order.push('rollback'); } });
    manager.register({ name: 'bad', initialize: () => { throw new Error('boom'); } });
    await expect(manager.start({})).rejects.toThrow('boom');
    expect(order).toEqual(['start', 'rollback']);
  });

  it('detecta dependência ausente e ciclos', async () => {
    const missing = new PluginManager<object>();
    missing.register({ name: 'a', dependencies: ['unknown'] });
    await expect(missing.start({})).rejects.toThrow(/não registrada/u);
    const cyclic = new PluginManager<object>();
    cyclic.register({ name: 'a', dependencies: ['b'] });
    cyclic.register({ name: 'b', dependencies: ['a'] });
    await expect(cyclic.start({})).rejects.toThrow(/Ciclo/u);
  });

  it('agrega erros de rollback e disposal sem deixar plugins ativos', async () => {
    const failedStart = new PluginManager<object>();
    failedStart.register({ name: 'initialized', dispose: () => { throw new Error('rollback'); } });
    failedStart.register({ name: 'failing', initialize: () => { throw 'start failed'; } });
    await expect(failedStart.start({})).rejects.toBeInstanceOf(AggregateError);

    const failedStop = new PluginManager<object>();
    failedStop.register({ name: 'bad-dispose', dispose: () => { throw new Error('dispose failed'); } });
    await failedStop.start({});
    await expect(failedStop.stop({})).rejects.toBeInstanceOf(AggregateError);
    await expect(failedStop.stop({})).resolves.toBeUndefined();
  });
});

describe('utilities', () => {
  it('normaliza janelas de paginação sem sair do intervalo', () => {
    expect(pageWindow(99, 10, 25)).toEqual({ page: 2, pageSize: 10, totalItems: 25, totalPages: 3, startIndex: 20, endIndex: 25 });
    expect(pageWindow(0, 10, 0).page).toBe(0);
    expect(() => pageWindow(Number.NaN, 10, 25)).toThrow(/finito/u);
    expect(() => pageWindow(0, 0, 25)).toThrow(/pageSize/u);
    expect(() => pageWindow(0, 10, -1)).toThrow(/totalItems/u);
  });

  it('faz parse/format de duração e rejeita unidades inválidas', () => {
    expect(parseDuration('1h 30m')).toBe(5_400_000);
    expect(formatDuration(90_000)).toBe('1m 30s');
    expect(() => parseDuration('2months')).toThrow();
    expect(() => parseDuration(' ')).toThrow(/vazia/u);
    expect(() => parseDuration('0.0001ms')).toThrow(/positiva/u);
    expect(() => parseDuration('999999999999999999999w')).toThrow(/positiva/u);
    expect(formatDuration(0)).toBe('0s');
    expect(formatDuration(90_061_000)).toBe('1d 1h 1m 1s');
    expect(() => formatDuration(-1)).toThrow(/não negativa/u);
  });

  it('aplica cooldown com relógio injetável', () => {
    let now = 0;
    const cooldown = new CooldownTracker(() => now);
    expect(cooldown.consume('user:1', 1_000)).toBe(0);
    expect(cooldown.consume('user:1', 1_000)).toBe(1_000);
    now = 1_001;
    expect(cooldown.consume('user:1', 1_000)).toBe(0);
    expect(cooldown.reset('user:1')).toBe(true);
    expect(cooldown.reset('user:1')).toBe(false);
    expect(() => cooldown.consume(' ', 1_000)).toThrow(/chave/u);
    expect(() => cooldown.consume('user:1', -1)).toThrow(/inválido/u);
    cooldown.clear();
  });
});
