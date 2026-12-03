import { Events, GatewayIntentBits } from 'discord.js';
import type {
  Client,
  ClientOptions,
  Interaction,
  Message
} from 'discord.js';
import type { Command } from '../commands/command.js';
import { CommandManager } from '../commands/command-manager.js';
import { contextFromInteraction, contextFromMessage } from '../commands/command-context.js';
import type { CommandContext, CommandInteraction, CommandKind } from '../commands/types.js';
import { DiscordJsV14Adapter } from '../adapters/discordjs-v14.js';
import { Logger } from '../logger/logger.js';
import { ActionRow, Button, Embed, Modal } from '../builders.js';
import { ComponentManager, type ComponentErrorContext } from '../components/component-manager.js';
import { ComponentsV2 } from '../components/builders.js';

export interface DolphinOptions {
  readonly token?: string;
  readonly prefix?: string;
  readonly intents?: readonly GatewayIntentBits[];
  readonly clientOptions?: Omit<ClientOptions, 'intents'>;
  readonly commandDeployment?: false | { readonly guildId?: string };
  readonly logger?: Logger;
  readonly onComponentError?: (error: unknown, context: ComponentErrorContext) => void;
  readonly onError?: (error: unknown, context: { command: string; kind: CommandKind }) => void;
}

export class Dolphin {
  public static readonly Embed = Embed;
  public static readonly ActionRow = ActionRow;
  public static readonly Button = Button;
  public static readonly Modal = Modal;
  public static readonly ComponentsV2 = ComponentsV2;
  public readonly client: Client;
  public readonly commands = new CommandManager();
  public readonly components: ComponentManager;
  public readonly adapter = new DiscordJsV14Adapter();
  public readonly logger: Logger;
  readonly #options: DolphinOptions;
  #started = false;
  #stopped = false;

  public constructor(options: DolphinOptions = {}) {
    this.#options = options;
    this.logger = options.logger ?? new Logger();
    this.components = new ComponentManager({
      onError: (error, context) => {
        this.logger.error('Falha ao executar handler de componente Discord.', {
          kind: context.kind,
          customId: context.customId,
          errorName: error instanceof Error ? error.name : 'UnknownError'
        });
        options.onComponentError?.(error, context);
      }
    });
    const intents = new Set<GatewayIntentBits>(options.intents ?? [GatewayIntentBits.Guilds]);
    if (options.prefix) {
      intents.add(GatewayIntentBits.GuildMessages);
      intents.add(GatewayIntentBits.MessageContent);
    }
    this.client = this.adapter.createClient({
      ...options.clientOptions,
      intents: [...intents]
    });
    this.client.on(Events.InteractionCreate, (interaction) => {
      void this.#handleInteraction(interaction);
    });
    if (options.prefix) {
      this.client.on(Events.MessageCreate, (message) => this.#handlePrefixMessage(message));
    }
  }

  public async start(): Promise<Client> {
    if (this.#stopped) throw new Error('Uma instância Dolphin parada não pode ser reiniciada.');
    if (this.#started) return this.client;
    const token = this.#options.token ?? process.env.DISCORD_TOKEN;
    if (!token) throw new Error('Defina o token em Dolphin({ token }) ou na variável DISCORD_TOKEN.');

    await this.adapter.login(this.client, token);
    await this.adapter.waitUntilReady(this.client);

    const deployment = this.#options.commandDeployment ?? false;
    if (deployment !== false && this.commands.size > 0) {
      await this.adapter.deployCommands(
        this.client,
        this.commands.toApplicationCommands(),
        deployment.guildId
      );
    }

    this.#started = true;
    this.logger.info('Dolphin C2APT Framework conectado ao Discord.', {
      adapter: this.adapter.id,
      commands: this.commands.size,
      deployment: deployment === false ? 'disabled' : (deployment.guildId ? 'guild' : 'global')
    });
    return this.client;
  }

  public async stop(): Promise<void> {
    if (this.#stopped) return;
    this.#stopped = true;
    await this.adapter.destroy(this.client);
    this.logger.info('Dolphin C2APT Framework desconectado.');
  }

  async #handleInteraction(interaction: Interaction): Promise<void> {
    if ((typeof interaction.isButton === 'function' && interaction.isButton())
      || (typeof interaction.isAnySelectMenu === 'function' && interaction.isAnySelectMenu())
      || (typeof interaction.isModalSubmit === 'function' && interaction.isModalSubmit())) {
      await this.components.dispatch(interaction);
      return;
    }
    if (interaction.isChatInputCommand()) {
      await this.#dispatchInteraction('chatInput', interaction);
      return;
    }
    if (interaction.isUserContextMenuCommand()) {
      await this.#dispatchInteraction('userContext', interaction);
      return;
    }
    if (interaction.isMessageContextMenuCommand()) {
      await this.#dispatchInteraction('messageContext', interaction);
    }
  }

  async #dispatchInteraction(kind: Exclude<CommandKind, 'prefix'>, interaction: CommandInteraction): Promise<void> {
    const command = this.commands.get(kind, interaction.commandName);
    if (!command) {
      await interaction.reply({ content: 'Comando indisponível.', ephemeral: true }).catch(() => undefined);
      return;
    }
    await this.#execute(command, kind, contextFromInteraction(interaction, this.client));
  }

  async #handlePrefixMessage(message: Message): Promise<void> {
    const prefix = this.#options.prefix;
    if (!prefix || message.author.bot || !message.content.startsWith(prefix)) return;
    const input = message.content.slice(prefix.length).trim();
    if (!input) return;
    const [name, ...args] = input.split(/\s+/u);
    if (!name) return;
    const command = this.commands.getPrefix(name);
    if (!command) return;
    await this.#execute(command, 'prefix', contextFromMessage(message, this.client, args));
  }

  async #execute(command: Command, kind: CommandKind, context: CommandContext): Promise<void> {
    try {
      await command.execute(context);
    } catch (error) {
      try {
        this.logger.error('Falha ao executar comando Discord.', {
          command: command.name,
          kind,
          errorName: error instanceof Error ? error.name : 'UnknownError'
        });
      } catch {
        // Um sink de log com falha não deve impedir a resposta de fallback.
      }
      try {
        this.#options.onError?.(error, { command: command.name, kind });
      } catch {
        // Um callback de observabilidade com falha não deve vazar a falha do handler.
      }
      if (context.interaction && !context.interaction.replied && !context.interaction.deferred) {
        await context.interaction.reply({ content: 'Ocorreu um erro ao executar este comando.', ephemeral: true }).catch(() => undefined);
      } else if (context.message) {
        await context.message.reply('Ocorreu um erro ao executar este comando.').catch(() => undefined);
      }
    }
  }
}
