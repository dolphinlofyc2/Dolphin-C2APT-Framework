import type {
  AnySelectMenuInteraction,
  ButtonInteraction,
  Interaction,
  ModalSubmitInteraction
} from 'discord.js';

export type ComponentInteraction = ButtonInteraction | AnySelectMenuInteraction | ModalSubmitInteraction;
export type ComponentKind = 'button' | 'select' | 'modal';
export type ComponentHandler<T extends ComponentInteraction = ComponentInteraction> = (interaction: T) => unknown | Promise<unknown>;
export interface ComponentErrorContext { readonly kind: ComponentKind; readonly customId: string; }

export class ComponentManager {
  readonly #handlers = new Map<string, ComponentHandler>();
  readonly #onError: (error: unknown, context: ComponentErrorContext) => void;

  public constructor(options: { readonly onError?: (error: unknown, context: ComponentErrorContext) => void } = {}) {
    this.#onError = options.onError ?? (() => undefined);
  }

  public registerButton(customId: string, handler: ComponentHandler<ButtonInteraction>): this {
    return this.#register('button', customId, handler as ComponentHandler);
  }

  public registerSelect(customId: string, handler: ComponentHandler<AnySelectMenuInteraction>): this {
    return this.#register('select', customId, handler as ComponentHandler);
  }

  public registerModal(customId: string, handler: ComponentHandler<ModalSubmitInteraction>): this {
    return this.#register('modal', customId, handler as ComponentHandler);
  }

  public unregister(kind: ComponentKind, customId: string): boolean {
    return this.#handlers.delete(this.#key(kind, customId));
  }

  public async dispatch(interaction: Interaction): Promise<boolean> {
    const route = this.#identify(interaction);
    if (!route) return false;
    const handler = this.#handlers.get(this.#key(route.kind, route.customId));
    if (!handler) return false;
    try {
      await handler(route.interaction);
    } catch (error) {
      try {
        this.#onError(error, { kind: route.kind, customId: route.customId });
      } catch {
        // O callback de observabilidade não deve bloquear o acknowledgment de fallback.
      }
      await this.#replyWithError(route.interaction);
    }
    return true;
  }

  #register(kind: ComponentKind, customId: string, handler: ComponentHandler): this {
    if (!customId.trim()) throw new TypeError('customId não pode ser vazio.');
    if (typeof handler !== 'function') throw new TypeError('Handler precisa ser função.');
    const key = this.#key(kind, customId);
    if (this.#handlers.has(key)) throw new Error(`Handler duplicado para ${kind}/${customId}.`);
    this.#handlers.set(key, handler);
    return this;
  }

  #identify(interaction: Interaction): { kind: ComponentKind; customId: string; interaction: ComponentInteraction } | undefined {
    if (interaction.isButton()) return { kind: 'button', customId: interaction.customId, interaction };
    if (interaction.isAnySelectMenu()) return { kind: 'select', customId: interaction.customId, interaction };
    if (interaction.isModalSubmit()) return { kind: 'modal', customId: interaction.customId, interaction };
    return undefined;
  }

  async #replyWithError(interaction: ComponentInteraction): Promise<void> {
    const payload = { content: 'Não foi possível processar esta interação.', ephemeral: true } as const;
    try {
      if (interaction.replied || interaction.deferred) await interaction.followUp(payload);
      else await interaction.reply(payload);
    } catch {
      // The interaction may have expired while the handler was running.
    }
  }

  #key(kind: ComponentKind, customId: string): string {
    return `${kind}:${customId}`;
  }
}
