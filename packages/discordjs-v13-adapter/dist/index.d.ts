import { Client } from 'discord.js';
import type { ApplicationCommandData, ClientOptions } from 'discord.js';
/** Isolated legacy adapter. It is not imported into the discord.js v14 runtime. */
export declare class DiscordJsV13Adapter {
    readonly id = "discord.js-v13";
    readonly discordJsMajor = 13;
    createClient(options: ClientOptions): Client;
    login(client: Client, token: string): Promise<string>;
    waitUntilReady(client: Client): Promise<void>;
    deployCommands(client: Client, commands: readonly ApplicationCommandData[], guildId?: string): Promise<void>;
    destroy(client: Client): Promise<void>;
}
//# sourceMappingURL=index.d.ts.map