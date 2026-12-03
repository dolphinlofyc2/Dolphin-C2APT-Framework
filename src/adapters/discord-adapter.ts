import type { ApplicationCommandDataResolvable, Client, ClientOptions } from 'discord.js';

export interface DiscordAdapter {
  readonly id: string;
  readonly discordJsMajor: number;
  createClient(options: ClientOptions): Client;
  login(client: Client, token: string): Promise<string>;
  waitUntilReady(client: Client): Promise<void>;
  deployCommands(client: Client, commands: readonly ApplicationCommandDataResolvable[], guildId?: string): Promise<void>;
  destroy(client: Client): Promise<void>;
}
