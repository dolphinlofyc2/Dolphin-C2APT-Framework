import {
  ApplicationCommandType,
  ContextMenuCommandBuilder,
  SlashCommandBuilder
} from 'discord.js';
import type { CommandDefinition, CommandKind, CommandPayload } from './types.js';

export class Command implements CommandDefinition {
  public readonly name: string;
  public readonly kind: CommandKind;
  public readonly description?: string;
  public readonly aliases: readonly string[];
  public readonly buildOptions?: CommandDefinition['buildOptions'];
  public readonly execute: CommandDefinition['execute'];

  public constructor(definition: CommandDefinition) {
    const name = definition.name.trim();
    if (name.length === 0 || name.length > 32) {
      throw new TypeError('O nome do comando deve ter entre 1 e 32 caracteres.');
    }
    this.name = name;
    this.kind = definition.kind ?? 'chatInput';
    this.aliases = Object.freeze([...(definition.aliases ?? [])]);
    this.execute = definition.execute;
    if (definition.description !== undefined) this.description = definition.description;
    if (definition.buildOptions !== undefined) this.buildOptions = definition.buildOptions;

    if (this.kind === 'chatInput') {
      if (!definition.description?.trim()) throw new TypeError('Comandos slash precisam de description.');
      if (definition.description.length > 100) throw new TypeError('A description do comando excede 100 caracteres.');
      for (const alias of this.aliases) {
        if (alias.trim().length === 0) throw new TypeError('Aliases não podem ser vazios.');
      }
    } else if (this.kind !== 'prefix' && definition.description !== undefined) {
      throw new TypeError('Menus de contexto não aceitam description na API do Discord.');
    }
  }

  public toApplicationCommand(): CommandPayload | undefined {
    if (this.kind === 'prefix') return undefined;
    if (this.kind === 'chatInput') {
      const builder = new SlashCommandBuilder()
        .setName(this.name)
        .setDescription(this.description ?? '');
      this.buildOptions?.(builder);
      return builder;
    }

    const type = this.kind === 'userContext'
      ? ApplicationCommandType.User
      : ApplicationCommandType.Message;
    return new ContextMenuCommandBuilder().setName(this.name).setType(type);
  }
}
