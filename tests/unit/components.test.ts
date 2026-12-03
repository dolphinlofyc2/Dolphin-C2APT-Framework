import { describe, expect, it, vi } from 'vitest';
import { ComponentsV2 } from '../../src/components/builders.js';
import { ComponentManager } from '../../src/components/component-manager.js';
import type { Interaction } from 'discord.js';

describe('ComponentManager', () => {
  it('registra e despacha botão correspondente', async () => {
    const manager = new ComponentManager();
    const handler = vi.fn(async () => undefined);
    manager.registerButton('ping', handler);
    const interaction = {
      isButton: () => true,
      isAnySelectMenu: () => false,
      isModalSubmit: () => false,
      customId: 'ping'
    } as unknown as Interaction;
    expect(await manager.dispatch(interaction)).toBe(true);
    expect(handler).toHaveBeenCalledOnce();
  });

  it('ignora interação sem handler e rejeita ID duplicado', async () => {
    const manager = new ComponentManager();
    expect(await manager.dispatch({ isButton: () => false, isAnySelectMenu: () => false, isModalSubmit: () => false } as unknown as Interaction)).toBe(false);
    manager.registerButton('ok', () => undefined);
    expect(() => manager.registerButton('ok', () => undefined)).toThrow(/duplicado/u);
  });

  it('despacha selects e submissões de modal em rotas separadas', async () => {
    const manager = new ComponentManager();
    const selectHandler = vi.fn();
    const modalHandler = vi.fn();
    manager.registerSelect('menu', selectHandler);
    manager.registerModal('form', modalHandler);
    const select = { isButton: () => false, isAnySelectMenu: () => true, isModalSubmit: () => false, customId: 'menu' } as unknown as Interaction;
    const modal = { isButton: () => false, isAnySelectMenu: () => false, isModalSubmit: () => true, customId: 'form' } as unknown as Interaction;
    expect(await manager.dispatch(select)).toBe(true);
    expect(await manager.dispatch(modal)).toBe(true);
    expect(selectHandler).toHaveBeenCalledOnce();
    expect(modalHandler).toHaveBeenCalledOnce();
  });

  it('responde ephemeral se um handler falhar antes do acknowledgement', async () => {
    const onError = vi.fn();
    const reply = vi.fn(async () => undefined);
    const manager = new ComponentManager({ onError });
    manager.registerButton('fail', () => { throw new Error('boom'); });
    const interaction = {
      isButton: () => true,
      isAnySelectMenu: () => false,
      isModalSubmit: () => false,
      customId: 'fail', replied: false, deferred: false, reply, followUp: vi.fn()
    } as unknown as Interaction;
    expect(await manager.dispatch(interaction)).toBe(true);
    expect(onError).toHaveBeenCalledOnce();
    expect(reply).toHaveBeenCalledWith({ content: 'Não foi possível processar esta interação.', ephemeral: true });
  });

  it('ainda responde ao usuário se o callback de observabilidade também falhar', async () => {
    const reply = vi.fn(async () => undefined);
    const manager = new ComponentManager({ onError: () => { throw new Error('logger failed'); } });
    manager.registerButton('fail', () => { throw new Error('handler failed'); });
    const interaction = {
      isButton: () => true,
      isAnySelectMenu: () => false,
      isModalSubmit: () => false,
      customId: 'fail', replied: false, deferred: false, reply
    } as unknown as Interaction;
    await expect(manager.dispatch(interaction)).resolves.toBe(true);
    expect(reply).toHaveBeenCalledOnce();
  });
});

describe('ComponentsV2', () => {
  it('serializa containers de texto e separadores com API do Discord', () => {
    const json = new ComponentsV2().addText('Painel').addDivider().toJSON();
    expect(json.type).toBe(17);
    expect(json.components).toHaveLength(2);
  });
});
