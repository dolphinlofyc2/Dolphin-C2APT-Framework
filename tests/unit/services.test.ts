import { describe, expect, it, vi } from 'vitest';
import { ConfigurationManager } from '../../src/core/configuration-manager.js';
import { EventManager } from '../../src/core/event-manager.js';
import { FrameworkError } from '../../src/errors/framework-error.js';
import { Logger } from '../../src/logger/logger.js';

describe('EventManager', () => {
  it('emite sequencialmente pela prioridade e remove listener once após a primeira emissão', async () => {
    const events = new EventManager();
    const seen: string[] = [];
    events.on('ready', async () => { seen.push('low'); }, { priority: 0 });
    events.once('ready', async () => { seen.push('high'); }, 10);
    await events.emit('ready', {});
    await events.emit('ready', {});
    expect(seen).toEqual(['high', 'low', 'low']);
  });

  it('suporta cancelamento, contagem e limpeza', async () => {
    const events = new EventManager();
    const handler = vi.fn();
    const off = events.on('x', handler);
    expect(events.listenerCount('x')).toBe(1);
    off();
    await events.emit('x', null);
    expect(handler).not.toHaveBeenCalled();
    events.on('y', handler);
    events.removeAll();
    expect(events.listenerCount('y')).toBe(0);
    expect(() => events.on(' ', handler)).toThrow(FrameworkError);
  });

  it('propaga falhas de listener ao chamador', async () => {
    const events = new EventManager();
    events.on('failure', () => { throw new Error('listener failed'); });
    await expect(events.emit('failure', undefined)).rejects.toThrow('listener failed');
  });
});

describe('ConfigurationManager', () => {
  it('expõe leitura e chaves sem mutar configuração', () => {
    const config = new ConfigurationManager({ prefix: '!', enabled: true }, { enabled: (value) => typeof value === 'boolean' });
    expect(config.get<string>('prefix')).toBe('!');
    expect(config.has('prefix')).toBe(true);
    expect(config.keys()).toEqual(['prefix', 'enabled']);
  });

  it('rejeita valores inválidos por meio de validadores', () => {
    expect(() => new ConfigurationManager({ port: 'oops' }, { port: (value) => typeof value === 'number' })).toThrow(/inválida/);
  });
});

describe('Logger', () => {
  it('filtra níveis e remove segredos recursivamente', () => {
    const output: Record<string, unknown>[] = [];
    const logger = new Logger({ level: 'INFO', runId: 'test-run', sink: (record) => output.push(record) });
    logger.debug('ignored');
    logger.info('started', { token: 'top-secret', nested: { apiKey: 'also-secret', ok: 1 } });
    expect(output).toHaveLength(1);
    expect(output[0]?.runId).toBe('test-run');
    expect(output[0]?.context).toEqual({ token: '[REDACTED]', nested: { apiKey: '[REDACTED]', ok: 1 } });
  });

  it('trata referências circulares no contexto', () => {
    const output: Record<string, unknown>[] = [];
    const context: Record<string, unknown> = {};
    context.self = context;
    new Logger({ sink: (record) => output.push(record) }).info('circular', context);
    expect(output[0]?.context).toEqual({ self: '[Circular]' });
  });
});


describe('caminhos adicionais de serviços', () => {
  it('executa todos os métodos de nível do logger', () => {
    const records: Record<string, unknown>[] = [];
    const logger = new Logger({ level: 'TRACE', sink: (record) => records.push(record) });
    logger.trace('trace');
    logger.debug('debug');
    logger.info('info');
    logger.warn('warn');
    logger.error('error');
    logger.fatal('fatal');
    expect(records.map((record) => record.level)).toEqual(['TRACE', 'DEBUG', 'INFO', 'WARN', 'ERROR', 'FATAL']);
  });

  it('trata eventos ou listeners inexistentes e remoção seletiva', async () => {
    const events = new EventManager();
    const handler = vi.fn();
    events.off('missing', handler);
    await events.emit('missing', {});
    events.removeAll('missing');
    events.on('present', handler);
    events.removeAll('present');
    expect(events.listenerCount('present')).toBe(0);
  });
});
