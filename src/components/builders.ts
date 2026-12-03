import {
  ContainerBuilder,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  TextDisplayBuilder,
  UserSelectMenuBuilder,
  RoleSelectMenuBuilder,
  ChannelSelectMenuBuilder,
  MentionableSelectMenuBuilder
} from 'discord.js';

/** Helper for Discord Components V2 containers; callers must set MessageFlags.IsComponentsV2 when sending. */
export class ComponentsV2 extends ContainerBuilder {
  public addText(content: string): this {
    if (!content.trim()) throw new TypeError('O texto do componente não pode ser vazio.');
    this.addTextDisplayComponents(new TextDisplayBuilder().setContent(content));
    return this;
  }

  public addDivider(): this {
    this.addSeparatorComponents(new SeparatorBuilder());
    return this;
  }
}

export {
  StringSelectMenuBuilder as StringSelect,
  UserSelectMenuBuilder as UserSelect,
  RoleSelectMenuBuilder as RoleSelect,
  ChannelSelectMenuBuilder as ChannelSelect,
  MentionableSelectMenuBuilder as MentionableSelect
};
