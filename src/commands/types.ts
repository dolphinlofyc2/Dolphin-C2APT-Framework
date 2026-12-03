import type {
  ApplicationCommandDataResolvable,
  Client,
  ContextMenuCommandInteraction,
  Message,
  ModalBuilder,
  SlashCommandBuilder,
  User,
  ChatInputCommandInteraction
} from 'discord.js';

export type CommandKind = 'chatInput' | 'userContext' | 'messageContext' | 'prefix';
export type CommandInteraction = ChatInputCommandInteraction | ContextMenuCommandInteraction;
export type CommandBuilder = SlashCommandBuilder;
export type CommandPayload = ApplicationCommandDataResolvable;

export interface CommandContext {
  readonly client: Client;
  readonly user: User;
  readonly guildId: string | null;
  readonly message?: Message;
  readonly interaction?: CommandInteraction;
  readonly args: readonly string[];
  readonly targetUser?: User;
  readonly targetMessage?: Message;
  reply(payload: string | Record<string, unknown>): Promise<unknown>;
  showModal?(modal: ModalBuilder): Promise<void>;
}

export interface CommandDefinition {
  readonly name: string;
  readonly kind?: CommandKind;
  readonly description?: string;
  readonly aliases?: readonly string[];
  readonly buildOptions?: ((builder: SlashCommandBuilder) => void) | undefined;
  execute(context: CommandContext): unknown | Promise<unknown>;
}
