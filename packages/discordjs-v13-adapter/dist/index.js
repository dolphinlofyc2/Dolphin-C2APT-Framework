import { Client } from 'discord.js';
/** Isolated legacy adapter. It is not imported into the discord.js v14 runtime. */
export class DiscordJsV13Adapter {
    id = 'discord.js-v13';
    discordJsMajor = 13;
    createClient(options) {
        return new Client(options);
    }
    login(client, token) {
        return client.login(token);
    }
    async waitUntilReady(client) {
        if (client.readyAt)
            return;
        await new Promise((resolve, reject) => {
            const onReady = () => {
                client.off('error', onError);
                resolve();
            };
            const onError = (error) => {
                client.off('ready', onReady);
                reject(error);
            };
            client.once('ready', onReady);
            client.once('error', onError);
        });
    }
    async deployCommands(client, commands, guildId) {
        if (!client.application)
            throw new Error('A aplicação Discord v13 ainda não está disponível.');
        if (guildId)
            await client.application.commands.set([...commands], guildId);
        else
            await client.application.commands.set([...commands]);
    }
    async destroy(client) {
        client.destroy();
    }
}
//# sourceMappingURL=index.js.map