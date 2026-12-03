import { Client } from 'discord.js';
import type { ApplicationCommandData, ClientOptions } from 'discord.js';

/** Isolated legacy adapter. It is not imported into the discord.js v14 runtime. */
export class DiscordJsV13Adapter {
  public readonly id = 'discord.js-v13';
  public readonly discordJsMajor = 13;

  public createClient(options: ClientOptions): Client {
    return new Client(options);
  }

  public login(client: Client, token: string): Promise<string> {
    return client.login(token);
  }

  public async waitUntilReady(client: Client): Promise<void> {
    if (client.readyAt) return;
    await new Promise<void>((resolve, reject) => {
      const onReady = (): void => {
        client.off('error', onError);
        resolve();
      };
      const onError = (error: Error): void => {
        client.off('ready', onReady);
        reject(error);
      };
      client.once('ready', onReady);
      client.once('error', onError);
    });
  }

  public async deployCommands(client: Client, commands: readonly ApplicationCommandData[], guildId?: string): Promise<void> {
    if (!client.application) throw new Error('A aplicação Discord v13 ainda não está disponível.');
    if (guildId) await client.application.commands.set([...commands], guildId);
    else await client.application.commands.set([...commands]);
  }

  public async destroy(client: Client): Promise<void> {
    client.destroy();
  }
}
