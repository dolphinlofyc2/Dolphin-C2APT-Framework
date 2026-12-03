import type { Client, Message, ModalBuilder } from 'discord.js';
import { describe, expect, it, vi } from 'vitest';
import { contextFromInteraction, contextFromMessage } from '../../src/commands/command-context.js';
import type { CommandInteraction } from '../../src/commands/types.js';

function makeInteraction(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    user: { id: 'user-1' },
    guildId: 'guild-1',
    deferred: false,
    replied: false,
    reply: vi.fn().mockResolvedValue('reply'),
    followUp: vi.fn().mockResolvedValue('follow-up'),
    showModal: vi.fn().mockResolvedValue(undefined),
    isUserContextMenuCommand: () => false,
    isMessageContextMenuCommand: () => false,
    ...overrides
  };
}

describe('contextFromInteraction', () => {
  it('usa reply inicial, followUp após acknowledge e encaminha modal', async () => {
    const interaction = makeInteraction();
    const context = contextFromInteraction(interaction as unknown as CommandInteraction, {} as Client);
    await expect(context.reply('Olá')).resolves.toBe('reply');
    await context.reply({ content: 'Objeto' });
    const modal = {} as ModalBuilder;
    await context.showModal?.(modal);
    expect(interaction.reply).toHaveBeenNthCalledWith(1, { content: 'Olá' });
    expect(interaction.reply).toHaveBeenNthCalledWith(2, { content: 'Objeto' });
    expect(interaction.showModal).toHaveBeenCalledWith(modal);

    const deferred = makeInteraction({ deferred: true });
    const deferredContext = contextFromInteraction(deferred as unknown as CommandInteraction, {} as Client);
    await expect(deferredContext.reply('Depois')).resolves.toBe('follow-up');
    expect(deferred.followUp).toHaveBeenCalledWith({ content: 'Depois' });
  });

  it('inclui usuário-alvo e mensagem-alvo para menus de contexto', () => {
    const targetUser = { id: 'target-user' };
    const userInteraction = makeInteraction({ isUserContextMenuCommand: () => true, targetUser });
    const userContext = contextFromInteraction(userInteraction as unknown as CommandInteraction, {} as Client);
    expect(userContext.targetUser).toBe(targetUser);

    const targetMessage = { id: 'target-message' };
    const messageInteraction = makeInteraction({ isMessageContextMenuCommand: () => true, targetMessage });
    const messageContext = contextFromInteraction(messageInteraction as unknown as CommandInteraction, {} as Client);
    expect(messageContext.targetMessage).toBe(targetMessage);
  });
});

describe('contextFromMessage', () => {
  it('preserva conteúdo, args e suporta respostas string ou objeto', async () => {
    const author = { id: 'user-2' };
    const reply = vi.fn().mockResolvedValue('message reply');
    const message = { author, guildId: 'guild-2', reply } as unknown as Message;
    const context = contextFromMessage(message, {} as Client, ['um', 'dois']);

    expect(context.user).toBe(author);
    expect(context.guildId).toBe('guild-2');
    expect(context.args).toEqual(['um', 'dois']);
    await expect(context.reply('texto')).resolves.toBe('message reply');
    await context.reply({ content: 'objeto' });
    expect(reply).toHaveBeenNthCalledWith(1, { content: 'texto' });
    expect(reply).toHaveBeenNthCalledWith(2, { content: 'objeto' });
  });
});
