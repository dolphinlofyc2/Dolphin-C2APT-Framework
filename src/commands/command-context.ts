import type {
  Client,
  Message,
  InteractionReplyOptions,
  ModalBuilder
} from 'discord.js';
import type { CommandContext, CommandInteraction } from './types.js';

export function contextFromInteraction(interaction: CommandInteraction, client: Client): CommandContext {
  const base = {
    client,
    interaction,
    user: interaction.user,
    guildId: interaction.guildId,
    args: [] as const,
    reply: async (payload: string | Record<string, unknown>): Promise<unknown> => {
      const reply = typeof payload === 'string' ? { content: payload } : payload;
      if (interaction.deferred || interaction.replied) {
        return interaction.followUp(reply as InteractionReplyOptions);
      }
      return interaction.reply(reply as InteractionReplyOptions);
    },
    showModal: async (modal: ModalBuilder): Promise<void> => {
      await interaction.showModal(modal);
    }
  };

  if (interaction.isUserContextMenuCommand()) {
    return { ...base, targetUser: interaction.targetUser };
  }
  if (interaction.isMessageContextMenuCommand()) {
    return { ...base, targetMessage: interaction.targetMessage };
  }
  return base;
}

export function contextFromMessage(message: Message, client: Client, args: readonly string[]): CommandContext {
  return {
    client,
    user: message.author,
    guildId: message.guildId,
    message,
    args,
    reply: async (payload: string | Record<string, unknown>): Promise<unknown> => {
      return message.reply(typeof payload === 'string' ? { content: payload } : payload);
    }
  };
}
