import { ApplicationCommandType, Events } from 'discord.js';
import { describe, expect, it, vi } from 'vitest';
import { ActionRow, Button, Embed, Modal } from '../../src/builders.js';
import { Command } from '../../src/commands/command.js';
import { CommandManager } from '../../src/commands/command-manager.js';
import { Dolphin } from '../../src/discord/dolphin.js';
import { Logger } from '../../src/logger/logger.js';

function mockInteraction(kind: 'chatInput' | 'userContext' | 'messageContext' | 'other', commandName: string) {
  return {
    isChatInputCommand: () => kind === 'chatInput',
    isUserContextMenuCommand: () => kind === 'userContext',
    isMessageContextMenuCommand: () => kind === 'messageContext',
    commandName,
    user: { id: 'target-author' },
    targetUser: { id: 'target-user' },
    targetMessage: { id: 'target-message' },
    guildId: 'guild-1',
    deferred: false,
    replied: false,
    reply: vi.fn().mockResolvedValue(undefined),
    followUp: vi.fn().mockResolvedValue(undefined),
    showModal: vi.fn().mockResolvedValue(undefined)
  };
}

function mockMessage(content: string, bot = false) {
  return {
    author: { bot, id: 'user-1' },
    content,
    guildId: 'guild-1',
    reply: vi.fn().mockResolvedValue(undefined)
  };
}

describe('Command e CommandManager', () => {
  it('valida comandos slash e serializa descrição e opções', () => {
    expect(() => new Command({ name: '   ', description: 'Descrição', execute: vi.fn() })).toThrow(/nome/);
    expect(() => new Command({ name: 'ping', execute: vi.fn() })).toThrow(/description/);
    expect(() => new Command({ name: 'ping', description: 'x'.repeat(101), execute: vi.fn() })).toThrow(/100/);
    expect(() => new Command({
      name: 'ping',
      description: 'Ping',
      aliases: ['  '],
      execute: vi.fn()
    })).toThrow(/Aliases/);
    expect(() => new Command({
      name: 'Menu',
      kind: 'userContext',
      description: 'Não permitida',
      execute: vi.fn()
    })).toThrow(/não aceitam description/);

    const command = new Command({
      name: ' ping ',
      description: 'Verifica disponibilidade',
      buildOptions: (builder) => builder.addStringOption((option) => option.setName('alvo').setDescription('Alvo')),
      execute: vi.fn()
    });
    expect(command.toApplicationCommand()?.toJSON()).toMatchObject({
      name: 'ping',
      description: 'Verifica disponibilidade',
      options: [{ name: 'alvo', description: 'Alvo' }]
    });
  });

  it('serializa menus de contexto e omite comandos prefixados do deploy', () => {
    const manager = new CommandManager();
    const userMenu = manager.create({ name: 'Ver usuário', kind: 'userContext', execute: vi.fn() });
    manager.create({ name: 'ajuda', kind: 'prefix', aliases: ['help'], execute: vi.fn() });

    expect(userMenu.toApplicationCommand()?.toJSON()).toMatchObject({
      name: 'Ver usuário',
      type: ApplicationCommandType.User
    });
    expect(manager.toApplicationCommands()).toHaveLength(1);
    expect(manager.getPrefix('HELP')?.name).toBe('ajuda');
    expect(manager.get('userContext', 'VER USUÁRIO')).toBe(userMenu);
  });

  it('rejeita comandos e aliases duplicados', () => {
    const manager = new CommandManager();
    manager.create({ name: 'ajuda', kind: 'prefix', aliases: ['help'], execute: vi.fn() });
    expect(() => manager.create({ name: 'HELP', kind: 'prefix', execute: vi.fn() })).toThrow(/duplicado/);
    expect(() => manager.create({ name: 'ajuda', kind: 'prefix', execute: vi.fn() })).toThrow(/duplicado/);
    expect(() => manager.create({
      name: 'novo',
      kind: 'prefix',
      aliases: ['alias-livre', 'help'],
      execute: vi.fn()
    })).toThrow(/duplicado/);
    expect(manager.getPrefix('alias-livre')).toBeUndefined();
  });
});

describe('builders Discord', () => {
  it('serializa embed e botão interativo com custom_id', () => {
    expect(new Embed().setTitle('Status').setDescription('Online').toJSON()).toMatchObject({
      title: 'Status',
      description: 'Online'
    });
    expect(new Button({ id: 'confirm', label: 'Confirmar' }).toJSON()).toMatchObject({
      custom_id: 'confirm',
      label: 'Confirmar'
    });
  });

  it('valida botão link, limite de botões e campos do modal', () => {
    expect(() => new Button({ label: 'Link inválido', style: 'link' })).toThrow(/url/);
    expect(new Button({ label: 'Site', style: 'link', url: 'https://example.com' }).toJSON()).toMatchObject({
      url: 'https://example.com'
    });

    const row = new ActionRow();
    for (let i = 0; i < 5; i += 1) row.addButton({ id: `button-${i}`, label: `Botão ${i}` });
    expect(row.components).toHaveLength(5);
    expect(() => row.addButton({ id: 'overflow', label: 'Excedente' })).toThrow(/5 botões/);

    const modal = new Modal().setCustomId('feedback').setTitle('Feedback');
    for (let i = 0; i < 5; i += 1) modal.addTextInput({ id: `field-${i}`, label: `Campo ${i}` });
    expect(modal.toJSON().components).toHaveLength(5);
    expect(() => modal.addTextInput({ id: 'overflow', label: 'Excedente' })).toThrow(/5 campos/);
  });

  it('mapeia estilos e opções opcionais de botões e campos de modal', () => {
    expect(new Button({ id: 'secondary', label: 'Secundário', style: 'secondary', emoji: '✅', disabled: true }).toJSON())
      .toMatchObject({ custom_id: 'secondary', style: 2, emoji: { name: '✅' }, disabled: true });
    expect(new Button({ id: 'success', label: 'Sucesso', style: 'success' }).toJSON()).toMatchObject({ style: 3 });
    expect(new Button({ id: 'danger', label: 'Perigo', style: 'danger' }).toJSON()).toMatchObject({ style: 4 });

    const modal = new Modal().setCustomId('details').setTitle('Detalhes');
    modal.addTextInput({
      id: 'details',
      label: 'Mais informações',
      style: 'paragraph',
      required: false,
      placeholder: 'Digite aqui',
      minLength: 2,
      maxLength: 100
    });
    expect(modal.toJSON().components[0]?.components[0]).toMatchObject({
      custom_id: 'details',
      style: 2,
      required: false,
      placeholder: 'Digite aqui',
      min_length: 2,
      max_length: 100
    });
  });
});

describe('Dolphin C2APT Framework Discord runtime', () => {
  it('falha claramente quando não há token, sem iniciar conexão', async () => {
    const previousToken = process.env.DISCORD_TOKEN;
    delete process.env.DISCORD_TOKEN;
    try {
      await expect(new Dolphin().start()).rejects.toThrow(/DISCORD_TOKEN/);
    } finally {
      if (previousToken === undefined) delete process.env.DISCORD_TOKEN;
      else process.env.DISCORD_TOKEN = previousToken;
    }
  });

  it('encaminha slash commands registrados à função execute', async () => {
    const dolphin = new Dolphin({ logger: new Logger({ sink: vi.fn() }) });
    const execute = vi.fn();
    dolphin.commands.create({ name: 'ping', description: 'Verifica disponibilidade', execute });
    const interaction = {
      isChatInputCommand: () => true,
      isUserContextMenuCommand: () => false,
      isMessageContextMenuCommand: () => false,
      commandName: 'ping',
      user: { id: 'user-1' },
      guildId: 'guild-1',
      deferred: false,
      replied: false,
      reply: vi.fn().mockResolvedValue(undefined)
    };

    dolphin.client.emit(Events.InteractionCreate, interaction as never);
    await vi.waitFor(() => expect(execute).toHaveBeenCalledOnce());
    expect(execute).toHaveBeenCalledWith(expect.objectContaining({ guildId: 'guild-1', user: interaction.user }));
    await dolphin.stop();
  });

  it('encaminha menus de usuário e mensagem, responde a comando ausente e ignora outros eventos', async () => {
    const dolphin = new Dolphin({ logger: new Logger({ sink: vi.fn() }) });
    const userExecute = vi.fn();
    const messageExecute = vi.fn();
    dolphin.commands.create({ name: 'Perfil', kind: 'userContext', execute: userExecute });
    dolphin.commands.create({ name: 'Inspecionar mensagem', kind: 'messageContext', execute: messageExecute });

    const userInteraction = mockInteraction('userContext', 'Perfil');
    dolphin.client.emit(Events.InteractionCreate, userInteraction as never);
    await vi.waitFor(() => expect(userExecute).toHaveBeenCalledOnce());
    expect(userExecute).toHaveBeenCalledWith(expect.objectContaining({ targetUser: userInteraction.targetUser }));

    const messageInteraction = mockInteraction('messageContext', 'Inspecionar mensagem');
    dolphin.client.emit(Events.InteractionCreate, messageInteraction as never);
    await vi.waitFor(() => expect(messageExecute).toHaveBeenCalledOnce());
    expect(messageExecute).toHaveBeenCalledWith(expect.objectContaining({ targetMessage: messageInteraction.targetMessage }));

    const unknown = mockInteraction('chatInput', 'não-registrado');
    dolphin.client.emit(Events.InteractionCreate, unknown as never);
    await vi.waitFor(() => expect(unknown.reply).toHaveBeenCalledWith({ content: 'Comando indisponível.', ephemeral: true }));
    const other = mockInteraction('other', 'ignored');
    dolphin.client.emit(Events.InteractionCreate, other as never);
    expect(other.reply).not.toHaveBeenCalled();
    await dolphin.stop();
  });

  it('interpreta prefixo e argumentos e ignora mensagens sem comando válido', async () => {
    const dolphin = new Dolphin({ prefix: '!', logger: new Logger({ sink: vi.fn() }) });
    const execute = vi.fn();
    dolphin.commands.create({ name: 'ajuda', kind: 'prefix', aliases: ['help'], execute });

    for (const message of [
      mockMessage('texto comum'),
      mockMessage('!   '),
      mockMessage('!desconhecido'),
      mockMessage('!help ignorado', true)
    ]) {
      dolphin.client.emit(Events.MessageCreate, message as never);
    }
    expect(execute).not.toHaveBeenCalled();

    const message = mockMessage('!help primeiro segundo');
    dolphin.client.emit(Events.MessageCreate, message as never);
    await vi.waitFor(() => expect(execute).toHaveBeenCalledOnce());
    expect(execute).toHaveBeenCalledWith(expect.objectContaining({ args: ['primeiro', 'segundo'], message }));
    await dolphin.stop();
  });

  it('repassa erros ao callback e responde conforme a interaction ou mensagem', async () => {
    const failure = new Error('falha controlada');
    const onError = vi.fn();
    const dolphin = new Dolphin({ prefix: '!', onError, logger: new Logger({ sink: vi.fn() }) });
    dolphin.commands.create({ name: 'falha', kind: 'prefix', execute: () => { throw failure; } });
    dolphin.commands.create({ name: 'erro', description: 'Falha intencional', execute: () => { throw failure; } });

    const message = mockMessage('!falha');
    dolphin.client.emit(Events.MessageCreate, message as never);
    await vi.waitFor(() => expect(message.reply).toHaveBeenCalledWith('Ocorreu um erro ao executar este comando.'));
    expect(onError).toHaveBeenCalledWith(failure, { command: 'falha', kind: 'prefix' });

    const interaction = mockInteraction('chatInput', 'erro');
    dolphin.client.emit(Events.InteractionCreate, interaction as never);
    await vi.waitFor(() => expect(interaction.reply).toHaveBeenCalledWith({
      content: 'Ocorreu um erro ao executar este comando.',
      ephemeral: true
    }));
    expect(onError).toHaveBeenCalledWith(failure, { command: 'erro', kind: 'chatInput' });
    await dolphin.stop();
  });

  it('mantém o fallback de erro mesmo se o sink e o callback de erro lançarem', async () => {
    const logger = new Logger({ sink: () => { throw new Error('sink failure'); } });
    const dolphin = new Dolphin({ logger, onError: () => { throw new Error('callback failure'); } });
    dolphin.commands.create({ name: 'erro', description: 'Falha intencional', execute: () => { throw new Error('command failure'); } });
    const interaction = mockInteraction('chatInput', 'erro');
    dolphin.client.emit(Events.InteractionCreate, interaction as never);
    await vi.waitFor(() => expect(interaction.reply).toHaveBeenCalledWith({
      content: 'Ocorreu um erro ao executar este comando.',
      ephemeral: true
    }));
    await dolphin.stop();
  });

  it('não publica globalmente por padrão e só publica quando explicitamente configurado', async () => {
    const logger = new Logger({ sink: vi.fn() });
    const safe = new Dolphin({ token: 'test-token', logger });
    safe.commands.create({ name: 'ping', description: 'Verifica disponibilidade', execute: vi.fn() });
    vi.spyOn(safe.adapter, 'login').mockResolvedValue('test-token');
    vi.spyOn(safe.adapter, 'waitUntilReady').mockResolvedValue();
    const safeDeploy = vi.spyOn(safe.adapter, 'deployCommands').mockResolvedValue();
    await safe.start();
    expect(safeDeploy).not.toHaveBeenCalled();
    await safe.stop();

    const development = new Dolphin({ token: 'test-token', commandDeployment: { guildId: 'guild-dev' }, logger });
    development.commands.create({ name: 'ping', description: 'Verifica disponibilidade', execute: vi.fn() });
    vi.spyOn(development.adapter, 'login').mockResolvedValue('test-token');
    vi.spyOn(development.adapter, 'waitUntilReady').mockResolvedValue();
    const developmentDeploy = vi.spyOn(development.adapter, 'deployCommands').mockResolvedValue();
    await development.start();
    expect(developmentDeploy).toHaveBeenCalledWith(development.client, expect.any(Array), 'guild-dev');
    await development.stop();

    const global = new Dolphin({ token: 'test-token', commandDeployment: {}, logger });
    global.commands.create({ name: 'ping', description: 'Verifica disponibilidade', execute: vi.fn() });
    vi.spyOn(global.adapter, 'login').mockResolvedValue('test-token');
    vi.spyOn(global.adapter, 'waitUntilReady').mockResolvedValue();
    const globalDeploy = vi.spyOn(global.adapter, 'deployCommands').mockResolvedValue();
    await global.start();
    expect(globalDeploy).toHaveBeenCalledWith(global.client, expect.any(Array), undefined);
    await global.stop();

    const emptyGlobal = new Dolphin({ token: 'test-token', commandDeployment: {}, logger });
    vi.spyOn(emptyGlobal.adapter, 'login').mockResolvedValue('test-token');
    vi.spyOn(emptyGlobal.adapter, 'waitUntilReady').mockResolvedValue();
    const emptyDeploy = vi.spyOn(emptyGlobal.adapter, 'deployCommands').mockResolvedValue();
    await emptyGlobal.start();
    expect(emptyDeploy).not.toHaveBeenCalled();
    await emptyGlobal.stop();
  });

  it('torna start e stop idempotentes e impede reinício depois do encerramento', async () => {
    const dolphin = new Dolphin({ token: 'test-token', logger: new Logger({ sink: vi.fn() }) });
    const login = vi.spyOn(dolphin.adapter, 'login').mockResolvedValue('test-token');
    vi.spyOn(dolphin.adapter, 'waitUntilReady').mockResolvedValue();
    const destroy = vi.spyOn(dolphin.adapter, 'destroy').mockResolvedValue();
    const first = await dolphin.start();
    expect(await dolphin.start()).toBe(first);
    expect(login).toHaveBeenCalledOnce();
    await dolphin.stop();
    await dolphin.stop();
    expect(destroy).toHaveBeenCalledOnce();
    await expect(dolphin.start()).rejects.toThrow(/não pode ser reiniciada/);
  });
});
