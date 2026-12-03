import { EventEmitter } from 'node:events';
import { Events, GatewayIntentBits } from 'discord.js';
import type { ApplicationCommandDataResolvable, Client } from 'discord.js';
import { describe, expect, it, vi } from 'vitest';
import { DiscordJsV14Adapter } from '../../src/adapters/discordjs-v14.js';

describe('DiscordJsV14Adapter', () => {
  it('expõe a versão, cria o cliente, delega login e encerra', async () => {
    const adapter = new DiscordJsV14Adapter();
    const client = adapter.createClient({ intents: [GatewayIntentBits.Guilds] });
    const login = vi.spyOn(client, 'login').mockResolvedValue('token');
    const destroy = vi.spyOn(client, 'destroy').mockImplementation(() => undefined);

    expect(adapter.id).toBe('discord.js-v14');
    expect(adapter.discordJsMajor).toBe(14);
    await expect(adapter.login(client, 'token')).resolves.toBe('token');
    await adapter.destroy(client);
    expect(login).toHaveBeenCalledWith('token');
    expect(destroy).toHaveBeenCalledOnce();
  });

  it('resolve imediatamente se pronto e aguarda o evento ClientReady se ainda conecta', async () => {
    const adapter = new DiscordJsV14Adapter();
    const emitter = new EventEmitter();
    const client = Object.assign(emitter, { isReady: vi.fn(() => false) }) as unknown as Client;
    const readiness = adapter.waitUntilReady(client);
    emitter.emit(Events.ClientReady, client);
    await expect(readiness).resolves.toBeUndefined();

    const readyClient = Object.assign(new EventEmitter(), { isReady: vi.fn(() => true) }) as unknown as Client;
    await expect(adapter.waitUntilReady(readyClient)).resolves.toBeUndefined();
  });

  it('propaga erro do cliente enquanto aguarda readiness', async () => {
    const adapter = new DiscordJsV14Adapter();
    const emitter = new EventEmitter();
    const client = Object.assign(emitter, { isReady: vi.fn(() => false) }) as unknown as Client;
    const readiness = adapter.waitUntilReady(client);
    emitter.emit(Events.Error, new Error('gateway failed'));
    await expect(readiness).rejects.toThrow('gateway failed');
  });

  it('delega deployment ao escopo de guild ou global e rejeita application ausente', async () => {
    const adapter = new DiscordJsV14Adapter();
    const commands: ApplicationCommandDataResolvable[] = [];
    const set = vi.fn().mockResolvedValue([]);
    const client = { application: { commands: { set } } } as unknown as Client;

    await adapter.deployCommands(client, commands, 'guild-dev');
    await adapter.deployCommands(client, commands);
    expect(set).toHaveBeenNthCalledWith(1, [], 'guild-dev');
    expect(set).toHaveBeenNthCalledWith(2, []);
    await expect(adapter.deployCommands({ application: null } as unknown as Client, commands)).rejects.toThrow(/aplicação Discord/);
  });
});
