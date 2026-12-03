import { Client, Events } from 'discord.js';
import type { ApplicationCommandDataResolvable, ClientOptions } from 'discord.js';
import type { DiscordAdapter } from './discord-adapter.js';

export class DiscordJsV14Adapter implements DiscordAdapter {
  public readonly id = 'discord.js-v14';
  public readonly discordJsMajor = 14;

  public createClient(options: ClientOptions): Client {
    return new Client(options);
  }

  public login(client: Client, token: string): Promise<string> {
    return client.login(token);
  }

  public async waitUntilReady(client: Client): Promise<void> {
    if (client.isReady()) return;
    await new Promise<void>((resolve, reject) => {
      const onReady = () => {
        client.off(Events.Error, onError);
        resolve();
      };
      const onError = (error: Error) => {
        client.off(Events.ClientReady, onReady);
        reject(error);
      };
      client.once(Events.ClientReady, onReady);
      client.once(Events.Error, onError);
    });
  }

  public async deployCommands(
    client: Client,
    commands: readonly ApplicationCommandDataResolvable[],
    guildId?: string
  ): Promise<void> {
    if (!client.application) throw new Error('A aplicação Discord ainda não está disponível.');
    if (guildId) await client.application.commands.set([...commands], guildId);
    else await client.application.commands.set([...commands]);
  }

  public async destroy(client: Client): Promise<void> {
    client.destroy();
  }
}
