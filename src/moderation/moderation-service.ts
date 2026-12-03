import { PermissionFlagsBits, type Client, type Guild, type GuildMember } from 'discord.js';

export type ModerationAction = 'ban' | 'kick' | 'timeout' | 'warn';
export interface WarningRecord { readonly guildId: string; readonly userId: string; readonly moderatorId: string; readonly reason: string; readonly createdAt: Date; }
export interface ModerationAuditEvent { readonly action: ModerationAction; readonly guildId: string; readonly moderatorId: string; readonly targetId: string; readonly reason: string; }
export interface ModerationOptions {
  readonly onAudit?: (event: ModerationAuditEvent) => void | Promise<void>;
  readonly now?: () => Date;
}

export class ModerationService {
  readonly #client: Client;
  readonly #onAudit: (event: ModerationAuditEvent) => void | Promise<void>;
  readonly #now: () => Date;
  readonly #warnings: WarningRecord[] = [];

  public constructor(client: Client, options: ModerationOptions = {}) {
    this.#client = client;
    this.#onAudit = options.onAudit ?? (() => undefined);
    this.#now = options.now ?? (() => new Date());
  }

  public async ban(guildId: string, moderatorId: string, targetId: string, reason: string): Promise<void> {
    const { guild, target } = await this.#authorize(guildId, moderatorId, targetId, PermissionFlagsBits.BanMembers);
    if (!target.bannable) throw new Error('O bot não pode banir este membro; verifique permissões e hierarquia.');
    await target.ban({ reason: this.#reason(reason) });
    await this.#audit('ban', guild.id, moderatorId, targetId, reason);
  }

  public async kick(guildId: string, moderatorId: string, targetId: string, reason: string): Promise<void> {
    const { guild, target } = await this.#authorize(guildId, moderatorId, targetId, PermissionFlagsBits.KickMembers);
    if (!target.kickable) throw new Error('O bot não pode expulsar este membro; verifique permissões e hierarquia.');
    await target.kick(this.#reason(reason));
    await this.#audit('kick', guild.id, moderatorId, targetId, reason);
  }

  public async timeout(guildId: string, moderatorId: string, targetId: string, durationMs: number, reason: string): Promise<void> {
    if (!Number.isFinite(durationMs) || durationMs < 1 || durationMs > 28 * 24 * 60 * 60 * 1_000) {
      throw new RangeError('Timeout deve ser maior que zero e não pode exceder 28 dias.');
    }
    const { guild, target } = await this.#authorize(guildId, moderatorId, targetId, PermissionFlagsBits.ModerateMembers);
    if (!target.moderatable) throw new Error('O bot não pode aplicar timeout neste membro; verifique permissões e hierarquia.');
    await target.timeout(durationMs, this.#reason(reason));
    await this.#audit('timeout', guild.id, moderatorId, targetId, reason);
  }

  public async warn(guildId: string, moderatorId: string, targetId: string, reason: string): Promise<WarningRecord> {
    const { guild } = await this.#authorize(guildId, moderatorId, targetId, PermissionFlagsBits.ModerateMembers);
    const warning: WarningRecord = { guildId: guild.id, userId: targetId, moderatorId, reason: this.#reason(reason), createdAt: this.#now() };
    this.#warnings.push(warning);
    await this.#audit('warn', guild.id, moderatorId, targetId, warning.reason);
    return warning;
  }

  public warnings(guildId: string, userId: string): readonly WarningRecord[] {
    return this.#warnings.filter((warning) => warning.guildId === guildId && warning.userId === userId);
  }

  public clearWarnings(guildId: string, userId: string): number {
    const before = this.#warnings.length;
    for (let index = this.#warnings.length - 1; index >= 0; index -= 1) {
      if (this.#warnings[index]?.guildId === guildId && this.#warnings[index]?.userId === userId) this.#warnings.splice(index, 1);
    }
    return before - this.#warnings.length;
  }

  async #authorize(guildId: string, moderatorId: string, targetId: string, permission: bigint): Promise<{ guild: Guild; target: GuildMember }> {
    const guild = await this.#client.guilds.fetch(guildId);
    const moderator = await guild.members.fetch(moderatorId);
    const target = await guild.members.fetch(targetId);
    if (!moderator.permissions.has(permission)) throw new Error('O moderador não possui a permissão Discord necessária.');
    if (target.id === moderator.id || target.id === guild.ownerId) throw new Error('Não é permitido moderar o próprio usuário ou o dono do servidor.');
    if (moderator.id !== guild.ownerId && moderator.roles.highest.comparePositionTo(target.roles.highest) <= 0) {
      throw new Error('A hierarquia de cargos não permite moderar este membro.');
    }
    return { guild, target };
  }

  async #audit(action: ModerationAction, guildId: string, moderatorId: string, targetId: string, reason: string): Promise<void> {
    await this.#onAudit({ action, guildId, moderatorId, targetId, reason: this.#reason(reason) });
  }

  #reason(reason: string): string {
    const normalized = reason.trim();
    if (!normalized) throw new TypeError('É obrigatório informar o motivo da ação de moderação.');
    return normalized.slice(0, 512);
  }
}
