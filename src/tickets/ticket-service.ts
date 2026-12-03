import { ChannelType, PermissionFlagsBits, type Client, type TextChannel } from 'discord.js';

export type TicketStatus = 'open' | 'closed';
export interface TicketRecord { readonly id: string; readonly guildId: string; readonly channelId: string; readonly userId: string; readonly status: TicketStatus; readonly createdAt: Date; }
export interface TicketRepository {
  findOpen(guildId: string, userId: string): Promise<TicketRecord | undefined>;
  /** Atomically rejects a second open ticket for the same guild/user pair. */
  saveIfNoOpen(ticket: TicketRecord): Promise<boolean>;
  updateStatus(ticketId: string, status: TicketStatus): Promise<void>;
  findByChannel(channelId: string): Promise<TicketRecord | undefined>;
}
export interface TicketOptions { readonly categoryId?: string; readonly now?: () => Date; }

export class MemoryTicketRepository implements TicketRepository {
  readonly #tickets = new Map<string, TicketRecord>();
  public async findOpen(guildId: string, userId: string): Promise<TicketRecord | undefined> {
    return [...this.#tickets.values()].find((ticket) => ticket.guildId === guildId && ticket.userId === userId && ticket.status === 'open');
  }
  public async saveIfNoOpen(ticket: TicketRecord): Promise<boolean> {
    const existing = [...this.#tickets.values()].some((saved) =>
      saved.guildId === ticket.guildId && saved.userId === ticket.userId && saved.status === 'open'
    );
    if (existing) return false;
    this.#tickets.set(ticket.id, ticket);
    return true;
  }
  public async updateStatus(ticketId: string, status: TicketStatus): Promise<void> {
    const ticket = this.#tickets.get(ticketId);
    if (!ticket) throw new Error(`Ticket não encontrado: ${ticketId}.`);
    this.#tickets.set(ticketId, { ...ticket, status });
  }
  public async findByChannel(channelId: string): Promise<TicketRecord | undefined> {
    return [...this.#tickets.values()].find((ticket) => ticket.channelId === channelId);
  }
}

export class TicketService {
  readonly #client: Client;
  readonly #repository: TicketRepository;
  readonly #options: TicketOptions;
  #sequence = 0;

  public constructor(client: Client, repository: TicketRepository = new MemoryTicketRepository(), options: TicketOptions = {}) {
    this.#client = client;
    this.#repository = repository;
    this.#options = options;
  }

  public async open(guildId: string, userId: string, staffRoleId: string): Promise<TicketRecord> {
    if (!guildId.trim() || !userId.trim() || !staffRoleId.trim()) throw new TypeError('guildId, userId e staffRoleId são obrigatórios.');
    const existing = await this.#repository.findOpen(guildId, userId);
    if (existing) throw new Error(`Já existe ticket aberto: ${existing.channelId}.`);
    const guild = await this.#client.guilds.fetch(guildId);
    const safeUser = userId.replace(/[^a-zA-Z0-9]/gu, '').slice(-12) || 'user';
    const channel = await guild.channels.create({
      name: `ticket-${safeUser}-${++this.#sequence}`,
      type: ChannelType.GuildText,
      ...(this.#options.categoryId ? { parent: this.#options.categoryId } : {}),
      permissionOverwrites: [
        { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
        { id: userId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
        { id: staffRoleId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] }
      ],
      reason: 'Criação de ticket privado pelo Dolphin C2APT Framework'
    });
    const ticket: TicketRecord = {
      id: `${guildId}:${channel.id}`, guildId, channelId: channel.id, userId,
      status: 'open', createdAt: (this.#options.now ?? (() => new Date()))()
    };
    try {
      if (!await this.#repository.saveIfNoOpen(ticket)) throw new Error(`Já existe ticket aberto: ${ticket.channelId}.`);
    } catch (cause) {
      await channel.delete('Rollback de ticket não persistido').catch(() => undefined);
      throw cause;
    }
    return ticket;
  }

  public async close(channelId: string, actorId: string): Promise<TicketRecord> {
    const ticket = await this.#repository.findByChannel(channelId);
    if (!ticket) throw new Error('Este canal não está associado a um ticket.');
    if (ticket.status !== 'open') throw new Error('O ticket já está fechado.');
    const guild = await this.#client.guilds.fetch(ticket.guildId);
    const member = await guild.members.fetch(actorId);
    if (actorId !== ticket.userId && !member.permissions.has(PermissionFlagsBits.ManageChannels)) {
      throw new Error('Somente o solicitante ou um moderador com ManageChannels pode fechar o ticket.');
    }
    const channel = await guild.channels.fetch(channelId);
    if (!channel || channel.type !== ChannelType.GuildText) throw new Error('Canal do ticket não encontrado ou incompatível.');
    await (channel as TextChannel).permissionOverwrites.edit(ticket.userId, { SendMessages: false });
    await this.#repository.updateStatus(ticket.id, 'closed');
    return { ...ticket, status: 'closed' };
  }
}
