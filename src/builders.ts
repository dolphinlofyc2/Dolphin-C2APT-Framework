import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle
} from 'discord.js';

export type DolphinButtonStyle = 'primary' | 'secondary' | 'success' | 'danger' | 'link';

export interface DolphinButtonOptions {
  readonly id?: string;
  readonly label: string;
  readonly style?: DolphinButtonStyle;
  readonly url?: string;
  readonly emoji?: string;
  readonly disabled?: boolean;
}

export interface DolphinTextInputOptions {
  readonly id: string;
  readonly label: string;
  readonly style?: 'short' | 'paragraph';
  readonly required?: boolean;
  readonly placeholder?: string;
  readonly minLength?: number;
  readonly maxLength?: number;
}

export class Embed extends EmbedBuilder {}

export class Button extends ButtonBuilder {
  public constructor(options: DolphinButtonOptions) {
    super();
    const style = options.style ?? 'primary';
    const mapped: Record<DolphinButtonStyle, ButtonStyle> = {
      primary: ButtonStyle.Primary,
      secondary: ButtonStyle.Secondary,
      success: ButtonStyle.Success,
      danger: ButtonStyle.Danger,
      link: ButtonStyle.Link
    };
    this.setLabel(options.label).setStyle(mapped[style]);
    if (options.emoji) this.setEmoji(options.emoji);
    if (options.disabled !== undefined) this.setDisabled(options.disabled);
    if (style === 'link') {
      if (!options.url) throw new TypeError('Botões link precisam de url e não geram interação.');
      this.setURL(options.url);
    } else {
      if (!options.id) throw new TypeError('Botões interativos precisam de id/custom_id.');
      this.setCustomId(options.id);
    }
  }
}

export class ActionRow extends ActionRowBuilder<ButtonBuilder> {
  public addButton(options: DolphinButtonOptions): this {
    if (this.components.length >= 5) throw new RangeError('Uma Action Row aceita no máximo 5 botões.');
    this.addComponents(new Button(options));
    return this;
  }
}

export class Modal extends ModalBuilder {
  public addTextInput(options: DolphinTextInputOptions): this {
    if (this.components.length >= 5) throw new RangeError('Um modal aceita de 1 a 5 campos.');
    const input = new TextInputBuilder()
      .setCustomId(options.id)
      .setLabel(options.label)
      .setStyle(options.style === 'paragraph' ? TextInputStyle.Paragraph : TextInputStyle.Short)
      .setRequired(options.required ?? true);
    if (options.placeholder !== undefined) input.setPlaceholder(options.placeholder);
    if (options.minLength !== undefined) input.setMinLength(options.minLength);
    if (options.maxLength !== undefined) input.setMaxLength(options.maxLength);
    this.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input));
    return this;
  }
}
