import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import { version } from 'discord.js';
import { DiscordJsV13Adapter } from '../dist/index.js';

test('usa discord.js 13.16.0 e cria um cliente sem conectar', () => {
  assert.equal(version, '13.16.0');
  const adapter = new DiscordJsV13Adapter();
  const client = adapter.createClient({ intents: [] });
  assert.equal(adapter.discordJsMajor, 13);
  assert.equal(client.constructor.name, 'Client');
  client.destroy();
});

test('aguarda ready e publica comandos no escopo informado', async () => {
  const adapter = new DiscordJsV13Adapter();
  const client = new EventEmitter();
  client.readyAt = null;
  const ready = adapter.waitUntilReady(client);
  client.emit('ready');
  await ready;

  const set = async (...args) => { client.deployArgs = args; };
  client.application = { commands: { set } };
  await adapter.deployCommands(client, [{ name: 'ping', description: 'Pong' }], 'guild-dev');
  assert.equal(client.deployArgs[1], 'guild-dev');
  assert.deepEqual(client.deployArgs[0], [{ name: 'ping', description: 'Pong' }]);
});

test('encerra cliente pelo método do adapter', async () => {
  const adapter = new DiscordJsV13Adapter();
  const client = { destroyed: false, destroy() { this.destroyed = true; } };
  await adapter.destroy(client);
  assert.equal(client.destroyed, true);
});
