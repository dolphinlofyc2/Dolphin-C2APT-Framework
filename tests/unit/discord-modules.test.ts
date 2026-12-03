import { describe, expect, it, vi } from 'vitest';
import { ChannelType, type Client } from 'discord.js';
import { ModerationService } from '../../src/moderation/moderation-service.js';
import { MemoryTicketRepository, TicketService } from '../../src/tickets/ticket-service.js';

function moderationClient(options: { allowed?: boolean; rank?: number; bannable?: boolean; kickable?: boolean; moderatable?: boolean } = {}): { client: Client; ban: ReturnType<typeof vi.fn>; kick: ReturnType<typeof vi.fn>; timeout: ReturnType<typeof vi.fn> } {
  const ban = vi.fn(async () => undefined);
  const kick = vi.fn(async () => undefined);
  const timeout = vi.fn(async () => undefined);
  const actor = { id: 'moderator', permissions: { has: () => options.allowed ?? true }, roles: { highest: { comparePositionTo: () => options.rank ?? 1 } } };
  const target = {
    id: 'target', permissions: { has: () => false }, roles: { highest: { comparePositionTo: () => options.rank ?? 1 } },
    bannable: options.bannable ?? true, kickable: options.kickable ?? true, moderatable: options.moderatable ?? true, ban, kick, timeout
  };
  const guild = { id: 'guild', ownerId: 'owner', members: { fetch: async (id: string) => id === 'moderator' ? actor : id === 'owner' ? { ...target, id: 'owner' } : target } };
  const client = { guilds: { fetch: async () => guild } } as unknown as Client;
  return { client, ban, kick, timeout };
}

describe('ModerationService', () => {
  it('verifica permissões/hierarquia e audita ações bem-sucedidas', async () => {
    const { client, ban } = moderationClient();
    const onAudit = vi.fn();
    const service = new ModerationService(client, { onAudit });
    await service.ban('guild', 'moderator', 'target', 'spam');
    expect(ban).toHaveBeenCalledWith({ reason: 'spam' });
    expect(onAudit).toHaveBeenCalledWith(expect.objectContaining({ action: 'ban', targetId: 'target' }));
  });

  it('nega permissão/hierarquia e limita timeout a 28 dias', async () => {
    const denied = new ModerationService(moderationClient({ allowed: false }).client);
    await expect(denied.ban('guild', 'moderator', 'target', 'reason')).rejects.toThrow(/permissão/u);
    const lowRank = new ModerationService(moderationClient({ rank: 0 }).client);
    await expect(lowRank.ban('guild', 'moderator', 'target', 'reason')).rejects.toThrow(/hierarquia/u);
    await expect(lowRank.timeout('guild', 'moderator', 'target', 29 * 24 * 60 * 60 * 1_000, 'reason')).rejects.toThrow(/28 dias/u);
  });

  it('registra, lista e limpa avisos do usuário', async () => {
    const service = new ModerationService(moderationClient().client, { now: () => new Date(0) });
    const warning = await service.warn('guild', 'moderator', 'target', 'spam');
    expect(warning.createdAt).toEqual(new Date(0));
    expect(service.warnings('guild', 'target')).toHaveLength(1);
    expect(service.clearWarnings('guild', 'target')).toBe(1);
    expect(service.warnings('guild', 'target')).toHaveLength(0);
  });

  it('executa kick/timeout, registra auditoria e bloqueia alvo próprio, dono e bot sem poder', async () => {
    const { client, kick, timeout } = moderationClient();
    const onAudit = vi.fn();
    const service = new ModerationService(client, { onAudit });
    await service.kick('guild', 'moderator', 'target', 'violação');
    await service.timeout('guild', 'moderator', 'target', 5_000, 'spam');
    expect(kick).toHaveBeenCalledWith('violação');
    expect(timeout).toHaveBeenCalledWith(5_000, 'spam');
    expect(onAudit).toHaveBeenCalledTimes(2);
    await expect(service.ban('guild', 'moderator', 'moderator', 'motivo')).rejects.toThrow(/próprio usuário/u);
    await expect(service.ban('guild', 'moderator', 'owner', 'motivo')).rejects.toThrow(/dono/u);
    await expect(new ModerationService(moderationClient({ bannable: false }).client).ban('guild', 'moderator', 'target', 'motivo')).rejects.toThrow(/não pode banir/u);
    await expect(new ModerationService(moderationClient({ kickable: false }).client).kick('guild', 'moderator', 'target', 'motivo')).rejects.toThrow(/não pode expulsar/u);
    await expect(new ModerationService(moderationClient({ moderatable: false }).client).timeout('guild', 'moderator', 'target', 5_000, 'motivo')).rejects.toThrow(/timeout/u);
    await expect(service.warn('guild', 'moderator', 'target', ' ')).rejects.toThrow(/motivo/u);
  });
});

function ticketClient(): { client: Client; create: ReturnType<typeof vi.fn>; overwrite: ReturnType<typeof vi.fn>; deleteChannel: ReturnType<typeof vi.fn> } {
  const overwrite = vi.fn(async () => undefined);
  const deleteChannel = vi.fn(async () => undefined);
  const channel = { id: 'channel-1', type: ChannelType.GuildText, permissionOverwrites: { edit: overwrite }, delete: deleteChannel };
  const create = vi.fn(async () => channel);
  const guild = {
    id: 'guild',
    channels: { create, fetch: async () => channel },
    members: { fetch: async (id: string) => ({ id, permissions: { has: () => id === 'staff' } }) }
  };
  return { client: { guilds: { fetch: async () => guild } } as unknown as Client, create, overwrite, deleteChannel };
}

describe('TicketService', () => {
  it('cria canal privado e impede ticket aberto duplicado', async () => {
    const { client, create } = ticketClient();
    const service = new TicketService(client, new MemoryTicketRepository(), { now: () => new Date(0) });
    const ticket = await service.open('guild', 'user-1', 'staff-role');
    expect(ticket.status).toBe('open');
    expect(create).toHaveBeenCalledOnce();
    await expect(service.open('guild', 'user-1', 'staff-role')).rejects.toThrow(/Já existe/u);
  });

  it('permite ao solicitante fechar o ticket bloqueando envio de mensagens', async () => {
    const { client, overwrite } = ticketClient();
    const service = new TicketService(client);
    await service.open('guild', 'user-1', 'staff-role');
    const closed = await service.close('channel-1', 'user-1');
    expect(closed.status).toBe('closed');
    expect(overwrite).toHaveBeenCalledWith('user-1', { SendMessages: false });
  });

  it('nega fechamento não autorizado e remove canal quando o repositório rejeita criação', async () => {
    const { client, deleteChannel } = ticketClient();
    const repository = new MemoryTicketRepository();
    vi.spyOn(repository, 'findOpen').mockResolvedValue(undefined);
    vi.spyOn(repository, 'saveIfNoOpen').mockResolvedValue(false);
    const service = new TicketService(client, repository);
    await expect(service.open('guild', 'user-1', 'staff-role')).rejects.toThrow(/Já existe/u);
    expect(deleteChannel).toHaveBeenCalledOnce();

    const normalService = new TicketService(client);
    await normalService.open('guild', 'user-1', 'staff-role');
    await expect(normalService.close('channel-1', 'stranger')).rejects.toThrow(/Somente/u);
  });
});
