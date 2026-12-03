"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  ActionRow: () => ActionRow,
  Application: () => Application,
  Button: () => Button,
  ChannelSelect: () => import_discord4.ChannelSelectMenuBuilder,
  Command: () => Command,
  CommandManager: () => CommandManager,
  CommerceService: () => CommerceService,
  ComponentManager: () => ComponentManager,
  ComponentsV2: () => ComponentsV2,
  ConfigurationManager: () => ConfigurationManager,
  CooldownTracker: () => CooldownTracker,
  DependencyManager: () => DependencyManager,
  DiscordJsV14Adapter: () => DiscordJsV14Adapter,
  Dolphin: () => Dolphin,
  Embed: () => Embed,
  EventManager: () => EventManager,
  FrameworkError: () => FrameworkError,
  LifecycleManager: () => LifecycleManager,
  Logger: () => Logger,
  MemoryCache: () => MemoryCache,
  MemoryCommerceRepository: () => MemoryCommerceRepository,
  MemoryTicketRepository: () => MemoryTicketRepository,
  MentionableSelect: () => import_discord4.MentionableSelectMenuBuilder,
  Modal: () => Modal,
  ModerationService: () => ModerationService,
  ModuleManager: () => ModuleManager,
  MySQLAdapter: () => MySQLAdapter,
  PluginManager: () => PluginManager,
  PostgreSQLAdapter: () => PostgreSQLAdapter,
  RedisCache: () => RedisCache,
  RoleSelect: () => import_discord4.RoleSelectMenuBuilder,
  SQLiteAdapter: () => SQLiteAdapter,
  StringSelect: () => import_discord4.StringSelectMenuBuilder,
  TicketService: () => TicketService,
  UserSelect: () => import_discord4.UserSelectMenuBuilder,
  formatDuration: () => formatDuration,
  pageWindow: () => pageWindow,
  parseDuration: () => parseDuration,
  verifyWebhookHmac: () => verifyWebhookHmac
});
module.exports = __toCommonJS(index_exports);

// src/discord/dolphin.ts
var import_discord5 = require("discord.js");

// src/commands/command.ts
var import_discord = require("discord.js");
var Command = class {
  name;
  kind;
  description;
  aliases;
  buildOptions;
  execute;
  constructor(definition) {
    const name = definition.name.trim();
    if (name.length === 0 || name.length > 32) {
      throw new TypeError("O nome do comando deve ter entre 1 e 32 caracteres.");
    }
    this.name = name;
    this.kind = definition.kind ?? "chatInput";
    this.aliases = Object.freeze([...definition.aliases ?? []]);
    this.execute = definition.execute;
    if (definition.description !== void 0) this.description = definition.description;
    if (definition.buildOptions !== void 0) this.buildOptions = definition.buildOptions;
    if (this.kind === "chatInput") {
      if (!definition.description?.trim()) throw new TypeError("Comandos slash precisam de description.");
      if (definition.description.length > 100) throw new TypeError("A description do comando excede 100 caracteres.");
      for (const alias of this.aliases) {
        if (alias.trim().length === 0) throw new TypeError("Aliases n\xE3o podem ser vazios.");
      }
    } else if (this.kind !== "prefix" && definition.description !== void 0) {
      throw new TypeError("Menus de contexto n\xE3o aceitam description na API do Discord.");
    }
  }
  toApplicationCommand() {
    if (this.kind === "prefix") return void 0;
    if (this.kind === "chatInput") {
      const builder = new import_discord.SlashCommandBuilder().setName(this.name).setDescription(this.description ?? "");
      this.buildOptions?.(builder);
      return builder;
    }
    const type = this.kind === "userContext" ? import_discord.ApplicationCommandType.User : import_discord.ApplicationCommandType.Message;
    return new import_discord.ContextMenuCommandBuilder().setName(this.name).setType(type);
  }
};

// src/commands/command-manager.ts
var CommandManager = class {
  #commands = /* @__PURE__ */ new Map();
  #prefixIndex = /* @__PURE__ */ new Map();
  create(definition) {
    const command = new Command(definition);
    const key = `${command.kind}:${command.name.toLocaleLowerCase("en-US")}`;
    if (this.#commands.has(key)) throw new Error(`Comando duplicado: ${command.kind}/${command.name}.`);
    this.#commands.set(key, command);
    if (command.kind === "prefix") {
      const registeredNames = [];
      for (const name of [command.name, ...command.aliases]) {
        const normalized = name.trim().toLocaleLowerCase("en-US");
        if (normalized.length === 0) throw new TypeError("Aliases n\xE3o podem ser vazios.");
        if (this.#prefixIndex.has(normalized)) {
          this.#commands.delete(key);
          for (const registeredName of registeredNames) this.#prefixIndex.delete(registeredName);
          throw new Error(`Comando prefixado ou alias duplicado: ${name}.`);
        }
        this.#prefixIndex.set(normalized, command);
        registeredNames.push(normalized);
      }
    }
    return command;
  }
  get(kind, name) {
    return this.#commands.get(`${kind}:${name.toLocaleLowerCase("en-US")}`);
  }
  getPrefix(name) {
    return this.#prefixIndex.get(name.toLocaleLowerCase("en-US"));
  }
  get size() {
    return this.#commands.size;
  }
  all() {
    return [...this.#commands.values()];
  }
  toApplicationCommands() {
    return this.all().map((command) => command.toApplicationCommand()).filter((payload) => payload !== void 0);
  }
};

// src/commands/command-context.ts
function contextFromInteraction(interaction, client) {
  const base = {
    client,
    interaction,
    user: interaction.user,
    guildId: interaction.guildId,
    args: [],
    reply: async (payload) => {
      const reply = typeof payload === "string" ? { content: payload } : payload;
      if (interaction.deferred || interaction.replied) {
        return interaction.followUp(reply);
      }
      return interaction.reply(reply);
    },
    showModal: async (modal) => {
      await interaction.showModal(modal);
    }
  };
  if (interaction.isUserContextMenuCommand()) {
    return { ...base, targetUser: interaction.targetUser };
  }
  if (interaction.isMessageContextMenuCommand()) {
    return { ...base, targetMessage: interaction.targetMessage };
  }
  return base;
}
function contextFromMessage(message, client, args) {
  return {
    client,
    user: message.author,
    guildId: message.guildId,
    message,
    args,
    reply: async (payload) => {
      return message.reply(typeof payload === "string" ? { content: payload } : payload);
    }
  };
}

// src/adapters/discordjs-v14.ts
var import_discord2 = require("discord.js");
var DiscordJsV14Adapter = class {
  id = "discord.js-v14";
  discordJsMajor = 14;
  createClient(options) {
    return new import_discord2.Client(options);
  }
  login(client, token) {
    return client.login(token);
  }
  async waitUntilReady(client) {
    if (client.isReady()) return;
    await new Promise((resolve, reject) => {
      const onReady = () => {
        client.off(import_discord2.Events.Error, onError);
        resolve();
      };
      const onError = (error) => {
        client.off(import_discord2.Events.ClientReady, onReady);
        reject(error);
      };
      client.once(import_discord2.Events.ClientReady, onReady);
      client.once(import_discord2.Events.Error, onError);
    });
  }
  async deployCommands(client, commands, guildId) {
    if (!client.application) throw new Error("A aplica\xE7\xE3o Discord ainda n\xE3o est\xE1 dispon\xEDvel.");
    if (guildId) await client.application.commands.set([...commands], guildId);
    else await client.application.commands.set([...commands]);
  }
  async destroy(client) {
    client.destroy();
  }
};

// src/logger/logger.ts
var ORDER = {
  TRACE: 10,
  DEBUG: 20,
  INFO: 30,
  WARN: 40,
  ERROR: 50,
  FATAL: 60
};
var SECRET_KEY = /(token|secret|password|passwd|authorization|api[_-]?key|client[_-]?secret)/i;
function redact(value, key = "", seen = /* @__PURE__ */ new WeakSet()) {
  if (SECRET_KEY.test(key)) return "[REDACTED]";
  if (Array.isArray(value)) return value.map((item) => redact(item, "", seen));
  if (value !== null && typeof value === "object") {
    if (seen.has(value)) return "[Circular]";
    seen.add(value);
    const result = {};
    for (const [childKey, childValue] of Object.entries(value)) {
      result[childKey] = redact(childValue, childKey, seen);
    }
    seen.delete(value);
    return result;
  }
  return value;
}
var Logger = class {
  #threshold;
  #sink;
  #runId;
  constructor(options = {}) {
    this.#threshold = ORDER[options.level ?? "INFO"];
    this.#runId = options.runId ?? "local";
    this.#sink = options.sink ?? ((record) => console.log(JSON.stringify(record)));
  }
  log(level, message, context = {}) {
    if (ORDER[level] < this.#threshold) return;
    try {
      this.#sink({
        timestamp: (/* @__PURE__ */ new Date()).toISOString(),
        level,
        message,
        runId: this.#runId,
        context: redact(context)
      });
    } catch {
    }
  }
  trace(message, context) {
    this.log("TRACE", message, context);
  }
  debug(message, context) {
    this.log("DEBUG", message, context);
  }
  info(message, context) {
    this.log("INFO", message, context);
  }
  warn(message, context) {
    this.log("WARN", message, context);
  }
  error(message, context) {
    this.log("ERROR", message, context);
  }
  fatal(message, context) {
    this.log("FATAL", message, context);
  }
};

// src/builders.ts
var import_discord3 = require("discord.js");
var Embed = class extends import_discord3.EmbedBuilder {
};
var Button = class extends import_discord3.ButtonBuilder {
  constructor(options) {
    super();
    const style = options.style ?? "primary";
    const mapped = {
      primary: import_discord3.ButtonStyle.Primary,
      secondary: import_discord3.ButtonStyle.Secondary,
      success: import_discord3.ButtonStyle.Success,
      danger: import_discord3.ButtonStyle.Danger,
      link: import_discord3.ButtonStyle.Link
    };
    this.setLabel(options.label).setStyle(mapped[style]);
    if (options.emoji) this.setEmoji(options.emoji);
    if (options.disabled !== void 0) this.setDisabled(options.disabled);
    if (style === "link") {
      if (!options.url) throw new TypeError("Bot\xF5es link precisam de url e n\xE3o geram intera\xE7\xE3o.");
      this.setURL(options.url);
    } else {
      if (!options.id) throw new TypeError("Bot\xF5es interativos precisam de id/custom_id.");
      this.setCustomId(options.id);
    }
  }
};
var ActionRow = class extends import_discord3.ActionRowBuilder {
  addButton(options) {
    if (this.components.length >= 5) throw new RangeError("Uma Action Row aceita no m\xE1ximo 5 bot\xF5es.");
    this.addComponents(new Button(options));
    return this;
  }
};
var Modal = class extends import_discord3.ModalBuilder {
  addTextInput(options) {
    if (this.components.length >= 5) throw new RangeError("Um modal aceita de 1 a 5 campos.");
    const input = new import_discord3.TextInputBuilder().setCustomId(options.id).setLabel(options.label).setStyle(options.style === "paragraph" ? import_discord3.TextInputStyle.Paragraph : import_discord3.TextInputStyle.Short).setRequired(options.required ?? true);
    if (options.placeholder !== void 0) input.setPlaceholder(options.placeholder);
    if (options.minLength !== void 0) input.setMinLength(options.minLength);
    if (options.maxLength !== void 0) input.setMaxLength(options.maxLength);
    this.addComponents(new import_discord3.ActionRowBuilder().addComponents(input));
    return this;
  }
};

// src/components/component-manager.ts
var ComponentManager = class {
  #handlers = /* @__PURE__ */ new Map();
  #onError;
  constructor(options = {}) {
    this.#onError = options.onError ?? (() => void 0);
  }
  registerButton(customId, handler) {
    return this.#register("button", customId, handler);
  }
  registerSelect(customId, handler) {
    return this.#register("select", customId, handler);
  }
  registerModal(customId, handler) {
    return this.#register("modal", customId, handler);
  }
  unregister(kind, customId) {
    return this.#handlers.delete(this.#key(kind, customId));
  }
  async dispatch(interaction) {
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
      }
      await this.#replyWithError(route.interaction);
    }
    return true;
  }
  #register(kind, customId, handler) {
    if (!customId.trim()) throw new TypeError("customId n\xE3o pode ser vazio.");
    if (typeof handler !== "function") throw new TypeError("Handler precisa ser fun\xE7\xE3o.");
    const key = this.#key(kind, customId);
    if (this.#handlers.has(key)) throw new Error(`Handler duplicado para ${kind}/${customId}.`);
    this.#handlers.set(key, handler);
    return this;
  }
  #identify(interaction) {
    if (interaction.isButton()) return { kind: "button", customId: interaction.customId, interaction };
    if (interaction.isAnySelectMenu()) return { kind: "select", customId: interaction.customId, interaction };
    if (interaction.isModalSubmit()) return { kind: "modal", customId: interaction.customId, interaction };
    return void 0;
  }
  async #replyWithError(interaction) {
    const payload = { content: "N\xE3o foi poss\xEDvel processar esta intera\xE7\xE3o.", ephemeral: true };
    try {
      if (interaction.replied || interaction.deferred) await interaction.followUp(payload);
      else await interaction.reply(payload);
    } catch {
    }
  }
  #key(kind, customId) {
    return `${kind}:${customId}`;
  }
};

// src/components/builders.ts
var import_discord4 = require("discord.js");
var ComponentsV2 = class extends import_discord4.ContainerBuilder {
  addText(content) {
    if (!content.trim()) throw new TypeError("O texto do componente n\xE3o pode ser vazio.");
    this.addTextDisplayComponents(new import_discord4.TextDisplayBuilder().setContent(content));
    return this;
  }
  addDivider() {
    this.addSeparatorComponents(new import_discord4.SeparatorBuilder());
    return this;
  }
};

// src/discord/dolphin.ts
var Dolphin = class {
  static Embed = Embed;
  static ActionRow = ActionRow;
  static Button = Button;
  static Modal = Modal;
  static ComponentsV2 = ComponentsV2;
  client;
  commands = new CommandManager();
  components;
  adapter = new DiscordJsV14Adapter();
  logger;
  #options;
  #started = false;
  #stopped = false;
  constructor(options = {}) {
    this.#options = options;
    this.logger = options.logger ?? new Logger();
    this.components = new ComponentManager({
      onError: (error, context) => {
        this.logger.error("Falha ao executar handler de componente Discord.", {
          kind: context.kind,
          customId: context.customId,
          errorName: error instanceof Error ? error.name : "UnknownError"
        });
        options.onComponentError?.(error, context);
      }
    });
    const intents = new Set(options.intents ?? [import_discord5.GatewayIntentBits.Guilds]);
    if (options.prefix) {
      intents.add(import_discord5.GatewayIntentBits.GuildMessages);
      intents.add(import_discord5.GatewayIntentBits.MessageContent);
    }
    this.client = this.adapter.createClient({
      ...options.clientOptions,
      intents: [...intents]
    });
    this.client.on(import_discord5.Events.InteractionCreate, (interaction) => {
      void this.#handleInteraction(interaction);
    });
    if (options.prefix) {
      this.client.on(import_discord5.Events.MessageCreate, (message) => this.#handlePrefixMessage(message));
    }
  }
  async start() {
    if (this.#stopped) throw new Error("Uma inst\xE2ncia Dolphin parada n\xE3o pode ser reiniciada.");
    if (this.#started) return this.client;
    const token = this.#options.token ?? process.env.DISCORD_TOKEN;
    if (!token) throw new Error("Defina o token em Dolphin({ token }) ou na vari\xE1vel DISCORD_TOKEN.");
    await this.adapter.login(this.client, token);
    await this.adapter.waitUntilReady(this.client);
    const deployment = this.#options.commandDeployment ?? false;
    if (deployment !== false && this.commands.size > 0) {
      await this.adapter.deployCommands(
        this.client,
        this.commands.toApplicationCommands(),
        deployment.guildId
      );
    }
    this.#started = true;
    this.logger.info("Dolphin C2APT Framework conectado ao Discord.", {
      adapter: this.adapter.id,
      commands: this.commands.size,
      deployment: deployment === false ? "disabled" : deployment.guildId ? "guild" : "global"
    });
    return this.client;
  }
  async stop() {
    if (this.#stopped) return;
    this.#stopped = true;
    await this.adapter.destroy(this.client);
    this.logger.info("Dolphin C2APT Framework desconectado.");
  }
  async #handleInteraction(interaction) {
    if (typeof interaction.isButton === "function" && interaction.isButton() || typeof interaction.isAnySelectMenu === "function" && interaction.isAnySelectMenu() || typeof interaction.isModalSubmit === "function" && interaction.isModalSubmit()) {
      await this.components.dispatch(interaction);
      return;
    }
    if (interaction.isChatInputCommand()) {
      await this.#dispatchInteraction("chatInput", interaction);
      return;
    }
    if (interaction.isUserContextMenuCommand()) {
      await this.#dispatchInteraction("userContext", interaction);
      return;
    }
    if (interaction.isMessageContextMenuCommand()) {
      await this.#dispatchInteraction("messageContext", interaction);
    }
  }
  async #dispatchInteraction(kind, interaction) {
    const command = this.commands.get(kind, interaction.commandName);
    if (!command) {
      await interaction.reply({ content: "Comando indispon\xEDvel.", ephemeral: true }).catch(() => void 0);
      return;
    }
    await this.#execute(command, kind, contextFromInteraction(interaction, this.client));
  }
  async #handlePrefixMessage(message) {
    const prefix = this.#options.prefix;
    if (!prefix || message.author.bot || !message.content.startsWith(prefix)) return;
    const input = message.content.slice(prefix.length).trim();
    if (!input) return;
    const [name, ...args] = input.split(/\s+/u);
    if (!name) return;
    const command = this.commands.getPrefix(name);
    if (!command) return;
    await this.#execute(command, "prefix", contextFromMessage(message, this.client, args));
  }
  async #execute(command, kind, context) {
    try {
      await command.execute(context);
    } catch (error) {
      try {
        this.logger.error("Falha ao executar comando Discord.", {
          command: command.name,
          kind,
          errorName: error instanceof Error ? error.name : "UnknownError"
        });
      } catch {
      }
      try {
        this.#options.onError?.(error, { command: command.name, kind });
      } catch {
      }
      if (context.interaction && !context.interaction.replied && !context.interaction.deferred) {
        await context.interaction.reply({ content: "Ocorreu um erro ao executar este comando.", ephemeral: true }).catch(() => void 0);
      } else if (context.message) {
        await context.message.reply("Ocorreu um erro ao executar este comando.").catch(() => void 0);
      }
    }
  }
};

// src/moderation/moderation-service.ts
var import_discord6 = require("discord.js");
var ModerationService = class {
  #client;
  #onAudit;
  #now;
  #warnings = [];
  constructor(client, options = {}) {
    this.#client = client;
    this.#onAudit = options.onAudit ?? (() => void 0);
    this.#now = options.now ?? (() => /* @__PURE__ */ new Date());
  }
  async ban(guildId, moderatorId, targetId, reason) {
    const { guild, target } = await this.#authorize(guildId, moderatorId, targetId, import_discord6.PermissionFlagsBits.BanMembers);
    if (!target.bannable) throw new Error("O bot n\xE3o pode banir este membro; verifique permiss\xF5es e hierarquia.");
    await target.ban({ reason: this.#reason(reason) });
    await this.#audit("ban", guild.id, moderatorId, targetId, reason);
  }
  async kick(guildId, moderatorId, targetId, reason) {
    const { guild, target } = await this.#authorize(guildId, moderatorId, targetId, import_discord6.PermissionFlagsBits.KickMembers);
    if (!target.kickable) throw new Error("O bot n\xE3o pode expulsar este membro; verifique permiss\xF5es e hierarquia.");
    await target.kick(this.#reason(reason));
    await this.#audit("kick", guild.id, moderatorId, targetId, reason);
  }
  async timeout(guildId, moderatorId, targetId, durationMs, reason) {
    if (!Number.isFinite(durationMs) || durationMs < 1 || durationMs > 28 * 24 * 60 * 60 * 1e3) {
      throw new RangeError("Timeout deve ser maior que zero e n\xE3o pode exceder 28 dias.");
    }
    const { guild, target } = await this.#authorize(guildId, moderatorId, targetId, import_discord6.PermissionFlagsBits.ModerateMembers);
    if (!target.moderatable) throw new Error("O bot n\xE3o pode aplicar timeout neste membro; verifique permiss\xF5es e hierarquia.");
    await target.timeout(durationMs, this.#reason(reason));
    await this.#audit("timeout", guild.id, moderatorId, targetId, reason);
  }
  async warn(guildId, moderatorId, targetId, reason) {
    const { guild } = await this.#authorize(guildId, moderatorId, targetId, import_discord6.PermissionFlagsBits.ModerateMembers);
    const warning = { guildId: guild.id, userId: targetId, moderatorId, reason: this.#reason(reason), createdAt: this.#now() };
    this.#warnings.push(warning);
    await this.#audit("warn", guild.id, moderatorId, targetId, warning.reason);
    return warning;
  }
  warnings(guildId, userId) {
    return this.#warnings.filter((warning) => warning.guildId === guildId && warning.userId === userId);
  }
  clearWarnings(guildId, userId) {
    const before = this.#warnings.length;
    for (let index = this.#warnings.length - 1; index >= 0; index -= 1) {
      if (this.#warnings[index]?.guildId === guildId && this.#warnings[index]?.userId === userId) this.#warnings.splice(index, 1);
    }
    return before - this.#warnings.length;
  }
  async #authorize(guildId, moderatorId, targetId, permission) {
    const guild = await this.#client.guilds.fetch(guildId);
    const moderator = await guild.members.fetch(moderatorId);
    const target = await guild.members.fetch(targetId);
    if (!moderator.permissions.has(permission)) throw new Error("O moderador n\xE3o possui a permiss\xE3o Discord necess\xE1ria.");
    if (target.id === moderator.id || target.id === guild.ownerId) throw new Error("N\xE3o \xE9 permitido moderar o pr\xF3prio usu\xE1rio ou o dono do servidor.");
    if (moderator.id !== guild.ownerId && moderator.roles.highest.comparePositionTo(target.roles.highest) <= 0) {
      throw new Error("A hierarquia de cargos n\xE3o permite moderar este membro.");
    }
    return { guild, target };
  }
  async #audit(action, guildId, moderatorId, targetId, reason) {
    await this.#onAudit({ action, guildId, moderatorId, targetId, reason: this.#reason(reason) });
  }
  #reason(reason) {
    const normalized = reason.trim();
    if (!normalized) throw new TypeError("\xC9 obrigat\xF3rio informar o motivo da a\xE7\xE3o de modera\xE7\xE3o.");
    return normalized.slice(0, 512);
  }
};

// src/tickets/ticket-service.ts
var import_discord7 = require("discord.js");
var MemoryTicketRepository = class {
  #tickets = /* @__PURE__ */ new Map();
  async findOpen(guildId, userId) {
    return [...this.#tickets.values()].find((ticket) => ticket.guildId === guildId && ticket.userId === userId && ticket.status === "open");
  }
  async saveIfNoOpen(ticket) {
    const existing = [...this.#tickets.values()].some(
      (saved) => saved.guildId === ticket.guildId && saved.userId === ticket.userId && saved.status === "open"
    );
    if (existing) return false;
    this.#tickets.set(ticket.id, ticket);
    return true;
  }
  async updateStatus(ticketId, status) {
    const ticket = this.#tickets.get(ticketId);
    if (!ticket) throw new Error(`Ticket n\xE3o encontrado: ${ticketId}.`);
    this.#tickets.set(ticketId, { ...ticket, status });
  }
  async findByChannel(channelId) {
    return [...this.#tickets.values()].find((ticket) => ticket.channelId === channelId);
  }
};
var TicketService = class {
  #client;
  #repository;
  #options;
  #sequence = 0;
  constructor(client, repository = new MemoryTicketRepository(), options = {}) {
    this.#client = client;
    this.#repository = repository;
    this.#options = options;
  }
  async open(guildId, userId, staffRoleId) {
    if (!guildId.trim() || !userId.trim() || !staffRoleId.trim()) throw new TypeError("guildId, userId e staffRoleId s\xE3o obrigat\xF3rios.");
    const existing = await this.#repository.findOpen(guildId, userId);
    if (existing) throw new Error(`J\xE1 existe ticket aberto: ${existing.channelId}.`);
    const guild = await this.#client.guilds.fetch(guildId);
    const safeUser = userId.replace(/[^a-zA-Z0-9]/gu, "").slice(-12) || "user";
    const channel = await guild.channels.create({
      name: `ticket-${safeUser}-${++this.#sequence}`,
      type: import_discord7.ChannelType.GuildText,
      ...this.#options.categoryId ? { parent: this.#options.categoryId } : {},
      permissionOverwrites: [
        { id: guild.id, deny: [import_discord7.PermissionFlagsBits.ViewChannel] },
        { id: userId, allow: [import_discord7.PermissionFlagsBits.ViewChannel, import_discord7.PermissionFlagsBits.SendMessages, import_discord7.PermissionFlagsBits.ReadMessageHistory] },
        { id: staffRoleId, allow: [import_discord7.PermissionFlagsBits.ViewChannel, import_discord7.PermissionFlagsBits.SendMessages, import_discord7.PermissionFlagsBits.ReadMessageHistory] }
      ],
      reason: "Cria\xE7\xE3o de ticket privado pelo Dolphin C2APT Framework"
    });
    const ticket = {
      id: `${guildId}:${channel.id}`,
      guildId,
      channelId: channel.id,
      userId,
      status: "open",
      createdAt: (this.#options.now ?? (() => /* @__PURE__ */ new Date()))()
    };
    try {
      if (!await this.#repository.saveIfNoOpen(ticket)) throw new Error(`J\xE1 existe ticket aberto: ${ticket.channelId}.`);
    } catch (cause) {
      await channel.delete("Rollback de ticket n\xE3o persistido").catch(() => void 0);
      throw cause;
    }
    return ticket;
  }
  async close(channelId, actorId) {
    const ticket = await this.#repository.findByChannel(channelId);
    if (!ticket) throw new Error("Este canal n\xE3o est\xE1 associado a um ticket.");
    if (ticket.status !== "open") throw new Error("O ticket j\xE1 est\xE1 fechado.");
    const guild = await this.#client.guilds.fetch(ticket.guildId);
    const member = await guild.members.fetch(actorId);
    if (actorId !== ticket.userId && !member.permissions.has(import_discord7.PermissionFlagsBits.ManageChannels)) {
      throw new Error("Somente o solicitante ou um moderador com ManageChannels pode fechar o ticket.");
    }
    const channel = await guild.channels.fetch(channelId);
    if (!channel || channel.type !== import_discord7.ChannelType.GuildText) throw new Error("Canal do ticket n\xE3o encontrado ou incompat\xEDvel.");
    await channel.permissionOverwrites.edit(ticket.userId, { SendMessages: false });
    await this.#repository.updateStatus(ticket.id, "closed");
    return { ...ticket, status: "closed" };
  }
};

// src/commerce/commerce-service.ts
var import_node_crypto = require("crypto");
var MemoryCommerceRepository = class {
  #orders = /* @__PURE__ */ new Map();
  #events = /* @__PURE__ */ new Set();
  async saveOrder(order) {
    if (this.#orders.has(order.id)) throw new Error(`Pedido duplicado: ${order.id}.`);
    this.#orders.set(order.id, order);
  }
  async getOrder(id) {
    return this.#orders.get(id);
  }
  async updateOrder(order) {
    if (!this.#orders.has(order.id)) throw new Error(`Pedido n\xE3o encontrado: ${order.id}.`);
    this.#orders.set(order.id, order);
  }
  async applyPaymentEvent(eventId, orderId, nextStatus) {
    if (this.#events.has(eventId)) return false;
    const order = this.#orders.get(orderId);
    if (!order) throw new Error(`Pedido n\xE3o encontrado: ${orderId}.`);
    this.#events.add(eventId);
    if (order.status !== "pending") return false;
    this.#orders.set(orderId, { ...order, status: nextStatus });
    return true;
  }
};
var CommerceService = class {
  #provider;
  #repository;
  #options;
  #products = /* @__PURE__ */ new Map();
  constructor(provider, repository = new MemoryCommerceRepository(), options = {}) {
    this.#provider = provider;
    this.#repository = repository;
    this.#options = options;
  }
  addProduct(product) {
    if (!product.id.trim() || !product.name.trim()) throw new TypeError("Produto precisa de ID e nome.");
    if (!Number.isSafeInteger(product.priceMinor) || product.priceMinor < 0) throw new RangeError("Pre\xE7o deve ser inteiro em unidade monet\xE1ria m\xEDnima.");
    if (!/^[A-Z]{3}$/u.test(product.currency)) throw new TypeError("Moeda deve usar c\xF3digo ISO 4217 em mai\xFAsculas.");
    if (this.#products.has(product.id)) throw new Error(`Produto duplicado: ${product.id}.`);
    this.#products.set(product.id, product);
  }
  listProducts() {
    return [...this.#products.values()].filter((product) => product.active);
  }
  async createOrder(userId, productId) {
    if (!userId.trim()) throw new TypeError("userId \xE9 obrigat\xF3rio.");
    const product = this.#products.get(productId);
    if (!product?.active) throw new Error("Produto indispon\xEDvel.");
    const id = (this.#options.createId ?? (() => crypto.randomUUID()))();
    const order = {
      id,
      userId,
      productId,
      amountMinor: product.priceMinor,
      currency: product.currency,
      status: "pending",
      createdAt: (this.#options.now ?? (() => /* @__PURE__ */ new Date()))()
    };
    await this.#repository.saveOrder(order);
    try {
      const checkout = await this.#provider.createCheckout(order, product);
      if (!/^https:\/\//u.test(checkout.url)) throw new Error("Checkout provider must return an HTTPS URL.");
      if (!checkout.providerReference.trim()) throw new Error("Checkout provider must return a non-empty reference.");
      const updated = { ...order, checkoutUrl: checkout.url, providerReference: checkout.providerReference };
      await this.#repository.updateOrder(updated);
      return updated;
    } catch (cause) {
      const failed = { ...order, status: "failed" };
      await this.#repository.updateOrder(failed);
      throw new Error("N\xE3o foi poss\xEDvel criar o checkout externo.", { cause });
    }
  }
  async processPaymentEvent(event) {
    if (!event.id.trim() || !event.orderId.trim()) throw new TypeError("Evento precisa de id e orderId.");
    if (!["payment.succeeded", "payment.failed", "payment.cancelled"].includes(event.type)) {
      throw new TypeError("Tipo de evento de pagamento n\xE3o suportado.");
    }
    const next = event.type === "payment.succeeded" ? "paid" : event.type === "payment.failed" ? "failed" : "cancelled";
    return this.#repository.applyPaymentEvent(event.id.trim(), event.orderId.trim(), next);
  }
  async getOrder(id) {
    return this.#repository.getOrder(id);
  }
};
function verifyWebhookHmac(rawBody, signatureHex, secret) {
  if (!secret || !/^[\da-f]{64}$/iu.test(signatureHex)) return false;
  const expected = (0, import_node_crypto.createHmac)("sha256", secret).update(rawBody).digest();
  const supplied = Buffer.from(signatureHex, "hex");
  return supplied.length === expected.length && (0, import_node_crypto.timingSafeEqual)(supplied, expected);
}

// src/storage/sqlite-adapter.ts
function positional(parameters) {
  if (parameters === void 0) return [];
  if (!Array.isArray(parameters)) throw new TypeError("SQLite aceita apenas par\xE2metros posicionais.");
  return [...parameters];
}
function records(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => typeof item === "object" && item !== null && !Array.isArray(item));
}
var SQLiteAdapter = class {
  dialect = "sqlite";
  #database;
  #connected = false;
  #closed = false;
  constructor(database) {
    this.#database = database;
  }
  async connect() {
    this.#assertNotClosed();
    this.#connected = true;
  }
  async query(sql, parameters) {
    this.#assertConnected();
    return this.#queryWith(this.#database, sql, parameters);
  }
  async transaction(operation) {
    this.#assertConnected();
    this.#database.exec("BEGIN IMMEDIATE");
    try {
      const session = {
        query: async (sql, parameters) => this.#queryWith(this.#database, sql, parameters)
      };
      const result = await operation(session);
      this.#database.exec("COMMIT");
      return result;
    } catch (cause) {
      try {
        this.#database.exec("ROLLBACK");
      } catch (rollbackError) {
        const detail = rollbackError instanceof Error ? rollbackError.message : String(rollbackError);
        const original = cause instanceof Error ? cause.message : String(cause);
        throw new Error(`Transa\xE7\xE3o SQLite falhou: ${original}; rollback: ${detail}`, { cause: rollbackError });
      }
      throw new Error(cause instanceof Error ? cause.message : "Transa\xE7\xE3o SQLite falhou.", { cause });
    }
  }
  async close() {
    if (this.#closed) return;
    this.#database.close();
    this.#connected = false;
    this.#closed = true;
  }
  #queryWith(database, sql, parameters) {
    const statement = database.prepare(sql);
    const args = positional(parameters);
    if (statement.reader === true) {
      const rows = records(statement.all(...args));
      return { rows, rowCount: rows.length };
    }
    const result = statement.run(...args);
    return {
      rows: [],
      rowCount: Number(result.changes ?? 0),
      ...result.lastInsertRowid === void 0 ? {} : { insertId: result.lastInsertRowid }
    };
  }
  #assertNotClosed() {
    if (this.#closed) throw new Error("Adapter SQLite fechado.");
  }
  #assertConnected() {
    this.#assertNotClosed();
    if (!this.#connected) throw new Error("Chame connect() antes de executar consultas SQLite.");
  }
};

// src/storage/mysql-adapter.ts
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function rowList(value) {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}
function decodeResult(raw) {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (Array.isArray(value)) {
    const rows = rowList(value);
    return { rows, rowCount: rows.length };
  }
  const result = isRecord(value) ? value : {};
  const affected = Number(result.affectedRows ?? result.changedRows ?? 0);
  const insertId = typeof result.insertId === "number" || typeof result.insertId === "string" || typeof result.insertId === "bigint" ? result.insertId : void 0;
  return { rows: [], rowCount: Number.isFinite(affected) ? affected : 0, ...insertId === void 0 ? {} : { insertId } };
}
var MySQLAdapter = class {
  dialect = "mysql";
  #pool;
  #connected = false;
  #closed = false;
  constructor(pool) {
    this.#pool = pool;
  }
  async connect() {
    this.#assertNotClosed();
    this.#connected = true;
  }
  async query(sql, parameters) {
    this.#assertConnected();
    return decodeResult(await this.#pool.execute(sql, parameters));
  }
  async transaction(operation) {
    this.#assertConnected();
    const connection = await this.#pool.getConnection();
    let transactionStarted = false;
    try {
      await connection.beginTransaction();
      transactionStarted = true;
      const session = {
        query: async (sql, parameters) => decodeResult(await connection.execute(sql, parameters))
      };
      const result = await operation(session);
      await connection.commit();
      transactionStarted = false;
      return result;
    } catch (cause) {
      if (transactionStarted) {
        try {
          await connection.rollback();
        } catch (rollbackError) {
          const detail = rollbackError instanceof Error ? rollbackError.message : String(rollbackError);
          const original = cause instanceof Error ? cause.message : String(cause);
          throw new Error(`Transa\xE7\xE3o MySQL falhou: ${original}; rollback: ${detail}`, { cause: rollbackError });
        }
      }
      throw new Error(cause instanceof Error ? cause.message : "Transa\xE7\xE3o MySQL falhou.", { cause });
    } finally {
      connection.release();
    }
  }
  async close() {
    if (this.#closed) return;
    this.#closed = true;
    this.#connected = false;
    await this.#pool.end();
  }
  #assertNotClosed() {
    if (this.#closed) throw new Error("Adapter MySQL fechado.");
  }
  #assertConnected() {
    this.#assertNotClosed();
    if (!this.#connected) throw new Error("Chame connect() antes de executar consultas MySQL.");
  }
};

// src/storage/postgres-adapter.ts
function positional2(parameters) {
  if (parameters === void 0) return void 0;
  if (!Array.isArray(parameters)) throw new TypeError("PostgreSQL aceita apenas par\xE2metros posicionais.");
  return parameters;
}
function mapResult(result) {
  return { rows: [...result.rows], rowCount: result.rowCount ?? result.rows.length };
}
var PostgreSQLAdapter = class {
  dialect = "postgres";
  #pool;
  #connected = false;
  #closed = false;
  constructor(pool) {
    this.#pool = pool;
  }
  async connect() {
    this.#assertNotClosed();
    this.#connected = true;
  }
  async query(sql, parameters) {
    this.#assertConnected();
    return mapResult(await this.#pool.query(sql, positional2(parameters)));
  }
  async transaction(operation) {
    this.#assertConnected();
    const client = await this.#pool.connect();
    try {
      await client.query("BEGIN");
      const session = {
        query: async (sql, parameters) => mapResult(await client.query(sql, positional2(parameters)))
      };
      const result = await operation(session);
      await client.query("COMMIT");
      return result;
    } catch (cause) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        const detail = rollbackError instanceof Error ? rollbackError.message : String(rollbackError);
        const original = cause instanceof Error ? cause.message : String(cause);
        throw new Error(`Transa\xE7\xE3o PostgreSQL falhou: ${original}; rollback: ${detail}`, { cause: rollbackError });
      }
      throw new Error(cause instanceof Error ? cause.message : "Transa\xE7\xE3o PostgreSQL falhou.", { cause });
    } finally {
      client.release();
    }
  }
  async close() {
    if (this.#closed) return;
    this.#closed = true;
    this.#connected = false;
    await this.#pool.end();
  }
  #assertNotClosed() {
    if (this.#closed) throw new Error("Adapter PostgreSQL fechado.");
  }
  #assertConnected() {
    this.#assertNotClosed();
    if (!this.#connected) throw new Error("Chame connect() antes de executar consultas PostgreSQL.");
  }
};

// src/cache/memory-cache.ts
var MemoryCache = class {
  #entries = /* @__PURE__ */ new Map();
  #clock;
  #closed = false;
  constructor(options = {}) {
    this.#clock = options.clock ?? Date.now;
  }
  async get(key) {
    this.#assertOpen();
    const entry = this.#read(key);
    return entry ? entry.value : null;
  }
  async set(key, value, options = {}) {
    this.#assertOpen();
    this.#validateKey(key);
    const ttl = options.ttlMs;
    if (ttl !== void 0 && (!Number.isFinite(ttl) || ttl < 0)) {
      throw new RangeError("ttlMs precisa ser um n\xFAmero finito maior ou igual a zero.");
    }
    this.#entries.set(key, {
      value,
      ...ttl === void 0 ? {} : { expiresAt: this.#clock() + ttl }
    });
  }
  async delete(key) {
    this.#assertOpen();
    this.#validateKey(key);
    return this.#entries.delete(key);
  }
  async has(key) {
    this.#assertOpen();
    return this.#read(key) !== void 0;
  }
  async clear() {
    this.#assertOpen();
    this.#entries.clear();
  }
  async close() {
    this.#entries.clear();
    this.#closed = true;
  }
  #read(key) {
    this.#validateKey(key);
    const entry = this.#entries.get(key);
    if (entry?.expiresAt !== void 0 && entry.expiresAt <= this.#clock()) {
      this.#entries.delete(key);
      return void 0;
    }
    return entry;
  }
  #validateKey(key) {
    if (!key.trim()) throw new TypeError("A chave do cache n\xE3o pode ser vazia.");
  }
  #assertOpen() {
    if (this.#closed) throw new Error("O cache j\xE1 foi fechado.");
  }
};

// src/cache/redis-cache.ts
var RedisCache = class {
  #client;
  #prefix;
  #closeClient;
  #scanCount;
  #closed = false;
  constructor(client, options = {}) {
    this.#client = client;
    this.#prefix = options.prefix ?? "dolphin:";
    if (!this.#prefix.trim()) throw new TypeError("O prefixo Redis n\xE3o pode ser vazio.");
    if ([..."\\*?[]"].some((character) => this.#prefix.includes(character))) {
      throw new TypeError("O prefixo Redis n\xE3o pode conter curingas de pattern.");
    }
    this.#closeClient = options.closeClient ?? false;
    this.#scanCount = options.scanCount ?? 100;
    if (!Number.isInteger(this.#scanCount) || this.#scanCount < 1) {
      throw new RangeError("scanCount precisa ser um inteiro positivo.");
    }
  }
  async get(key) {
    this.#assertOpen();
    const value = await this.#client.get(this.#key(key));
    if (value === null) return null;
    try {
      return JSON.parse(value);
    } catch (error) {
      throw new Error(`Valor inv\xE1lido no Redis para a chave '${key}'.`, { cause: error });
    }
  }
  async set(key, value, options = {}) {
    this.#assertOpen();
    const ttl = options.ttlMs;
    if (ttl !== void 0 && (!Number.isFinite(ttl) || ttl < 1)) {
      throw new RangeError("ttlMs precisa ser um n\xFAmero finito maior que zero.");
    }
    const serialized = JSON.stringify(value);
    if (serialized === void 0) throw new TypeError("O valor n\xE3o pode ser serializado como JSON.");
    await this.#client.set(this.#key(key), serialized, ttl === void 0 ? void 0 : { PX: Math.ceil(ttl) });
  }
  async delete(key) {
    this.#assertOpen();
    return await this.#client.del([this.#key(key)]) > 0;
  }
  async has(key) {
    return await this.get(key) !== null;
  }
  async clear() {
    this.#assertOpen();
    let cursor = "0";
    do {
      const [next, keys] = await this.#client.scan(cursor, {
        MATCH: `${this.#prefix}*`,
        COUNT: this.#scanCount
      });
      cursor = next;
      if (keys.length) await this.#client.del(keys);
    } while (cursor !== "0");
  }
  async close() {
    if (this.#closed) return;
    this.#closed = true;
    if (this.#closeClient) {
      if (this.#client.quit) await this.#client.quit();
      else this.#client.disconnect?.();
    }
  }
  #key(key) {
    this.#assertOpen();
    if (!key.trim()) throw new TypeError("A chave do cache n\xE3o pode ser vazia.");
    return `${this.#prefix}${key}`;
  }
  #assertOpen() {
    if (this.#closed) throw new Error("O cache Redis j\xE1 foi fechado.");
  }
};

// src/plugins/plugin-manager.ts
var PluginManager = class {
  #plugins = /* @__PURE__ */ new Map();
  #loaded = [];
  #running = false;
  register(plugin) {
    if (this.#running) throw new Error("N\xE3o \xE9 poss\xEDvel registrar plugins ap\xF3s start().");
    if (!plugin.name.trim()) throw new TypeError("Plugin precisa ter nome.");
    if (this.#plugins.has(plugin.name)) throw new Error(`Plugin duplicado: ${plugin.name}.`);
    this.#plugins.set(plugin.name, plugin);
    return this;
  }
  get(name) {
    return this.#plugins.get(name);
  }
  all() {
    return [...this.#plugins.values()];
  }
  async start(context) {
    if (this.#running) return;
    const ordered = this.#topologicalOrder();
    try {
      for (const plugin of ordered) {
        await plugin.initialize?.(context);
        this.#loaded.push(plugin);
      }
      this.#running = true;
    } catch (cause) {
      const rollbackErrors = [];
      for (const plugin of [...this.#loaded].reverse()) {
        try {
          await plugin.dispose?.(context);
        } catch (error) {
          rollbackErrors.push(error);
        }
      }
      this.#loaded.length = 0;
      if (rollbackErrors.length) {
        throw new AggregateError([cause, ...rollbackErrors], "Falha ao iniciar plugins e ao desfazer inicializa\xE7\xF5es.", { cause });
      }
      throw new Error(cause instanceof Error ? cause.message : "Falha ao inicializar plugin.", { cause });
    }
  }
  async stop(context) {
    if (!this.#running && this.#loaded.length === 0) return;
    const errors = [];
    for (const plugin of [...this.#loaded].reverse()) {
      try {
        await plugin.dispose?.(context);
      } catch (error) {
        errors.push(error);
      }
    }
    this.#loaded.length = 0;
    this.#running = false;
    if (errors.length) throw new AggregateError(errors, "Falha ao encerrar um ou mais plugins.");
  }
  #topologicalOrder() {
    const order = [];
    const visiting = /* @__PURE__ */ new Set();
    const visited = /* @__PURE__ */ new Set();
    const visit = (name) => {
      if (visited.has(name)) return;
      if (visiting.has(name)) throw new Error(`Ciclo de depend\xEAncias de plugins em '${name}'.`);
      const plugin = this.#plugins.get(name);
      if (!plugin) throw new Error(`Depend\xEAncia de plugin n\xE3o registrada: ${name}.`);
      visiting.add(name);
      for (const dependency of plugin.dependencies ?? []) visit(dependency);
      visiting.delete(name);
      visited.add(name);
      order.push(plugin);
    };
    for (const name of this.#plugins.keys()) visit(name);
    return order;
  }
};

// src/utils/index.ts
function pageWindow(page, pageSize, totalItems) {
  if (!Number.isFinite(page)) throw new RangeError("page precisa ser um n\xFAmero finito.");
  if (!Number.isInteger(pageSize) || pageSize < 1) throw new RangeError("pageSize precisa ser inteiro positivo.");
  if (!Number.isInteger(totalItems) || totalItems < 0) throw new RangeError("totalItems precisa ser inteiro n\xE3o negativo.");
  const totalPages = Math.ceil(totalItems / pageSize);
  const normalizedPage = totalPages === 0 ? 0 : Math.min(Math.max(Math.trunc(page), 0), totalPages - 1);
  const startIndex = normalizedPage === 0 ? 0 : normalizedPage * pageSize;
  return {
    page: normalizedPage,
    pageSize,
    totalItems,
    totalPages,
    startIndex,
    endIndex: Math.min(startIndex + pageSize, totalItems)
  };
}
var DURATION_UNITS = {
  ms: 1,
  s: 1e3,
  sec: 1e3,
  m: 6e4,
  min: 6e4,
  h: 36e5,
  d: 864e5,
  w: 6048e5
};
function parseDuration(input) {
  const normalized = input.trim().toLowerCase();
  if (!normalized) throw new TypeError("Dura\xE7\xE3o vazia.");
  let total = 0;
  let offset = 0;
  const pattern = /\s*(\d+(?:\.\d+)?)\s*(ms|sec|min|s|m|h|d|w)/gy;
  while (offset < normalized.length) {
    pattern.lastIndex = offset;
    const match = pattern.exec(normalized);
    if (!match) throw new TypeError(`Dura\xE7\xE3o inv\xE1lida perto de '${normalized.slice(offset)}'.`);
    const amount = Number(match[1]);
    const unit = match[2];
    if (!unit || !Number.isFinite(amount)) throw new TypeError("Dura\xE7\xE3o inv\xE1lida.");
    total += amount * (DURATION_UNITS[unit] ?? 0);
    offset = pattern.lastIndex;
  }
  const rounded = Math.round(total);
  if (offset !== normalized.length || total <= 0 || rounded < 1 || !Number.isSafeInteger(rounded)) {
    throw new TypeError("Informe uma dura\xE7\xE3o positiva, como 30s, 5m ou 2h.");
  }
  return rounded;
}
function formatDuration(milliseconds) {
  if (!Number.isFinite(milliseconds) || milliseconds < 0) throw new RangeError("Dura\xE7\xE3o precisa ser finita e n\xE3o negativa.");
  let remaining = Math.floor(milliseconds / 1e3);
  const days = Math.floor(remaining / 86400);
  remaining %= 86400;
  const hours = Math.floor(remaining / 3600);
  remaining %= 3600;
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const parts = [];
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (minutes) parts.push(`${minutes}m`);
  if (seconds || parts.length === 0) parts.push(`${seconds}s`);
  return parts.join(" ");
}
var CooldownTracker = class {
  #expiresAt = /* @__PURE__ */ new Map();
  #clock;
  constructor(clock = Date.now) {
    this.#clock = clock;
  }
  /** Returns remaining milliseconds; zero means the action is available and starts its cooldown. */
  consume(key, durationMs) {
    if (!key.trim()) throw new TypeError("A chave do cooldown n\xE3o pode ser vazia.");
    if (!Number.isFinite(durationMs) || durationMs < 0) throw new RangeError("Cooldown inv\xE1lido.");
    const now = this.#clock();
    const expires = this.#expiresAt.get(key) ?? 0;
    if (expires > now) return expires - now;
    this.#expiresAt.set(key, now + durationMs);
    return 0;
  }
  reset(key) {
    return this.#expiresAt.delete(key);
  }
  clear() {
    this.#expiresAt.clear();
  }
};

// src/errors/framework-error.ts
var FrameworkError = class extends Error {
  constructor(code, message, options) {
    super(message, options);
    this.code = code;
    this.name = "FrameworkError";
  }
};

// src/core/event-manager.ts
var EventManager = class {
  #listeners = /* @__PURE__ */ new Map();
  #sequence = 0;
  on(event, handler, options = {}) {
    const name = event.trim();
    if (name.length === 0) throw new FrameworkError("EVENT_NAME_INVALID", "O nome do evento n\xE3o pode ser vazio.");
    const listener = {
      handler,
      priority: options.priority ?? 0,
      once: options.once ?? false,
      sequence: this.#sequence++
    };
    const entries = this.#listeners.get(name) ?? [];
    entries.push(listener);
    entries.sort((left, right) => right.priority - left.priority || left.sequence - right.sequence);
    this.#listeners.set(name, entries);
    return () => this.off(name, handler);
  }
  once(event, handler, priority = 0) {
    return this.on(event, handler, { once: true, priority });
  }
  off(event, handler) {
    const entries = this.#listeners.get(event);
    if (!entries) return;
    const filtered = entries.filter((entry) => entry.handler !== handler);
    if (filtered.length === 0) this.#listeners.delete(event);
    else this.#listeners.set(event, filtered);
  }
  async emit(event, payload) {
    const entries = this.#listeners.get(event);
    if (!entries) return;
    for (const entry of [...entries]) {
      if (entry.once) this.#removeListener(event, entry);
      await entry.handler(payload);
    }
  }
  removeAll(event) {
    if (event === void 0) this.#listeners.clear();
    else this.#listeners.delete(event);
  }
  listenerCount(event) {
    return this.#listeners.get(event)?.length ?? 0;
  }
  #removeListener(event, target) {
    const entries = this.#listeners.get(event);
    if (!entries) return;
    const filtered = entries.filter((entry) => entry !== target);
    if (filtered.length === 0) this.#listeners.delete(event);
    else this.#listeners.set(event, filtered);
  }
};

// src/core/lifecycle-manager.ts
var TRANSITIONS = {
  CREATED: ["INITIALIZING", "STOPPING", "FAILED"],
  INITIALIZING: ["READY", "STOPPING", "FAILED"],
  READY: ["RUNNING", "STOPPING", "FAILED"],
  RUNNING: ["STOPPING", "FAILED"],
  STOPPING: ["STOPPED", "FAILED"],
  STOPPED: [],
  FAILED: ["STOPPING"]
};
var LifecycleManager = class {
  #state = "CREATED";
  #failure;
  get state() {
    return this.#state;
  }
  get failure() {
    return this.#failure;
  }
  transition(next) {
    if (!TRANSITIONS[this.#state].includes(next)) {
      throw new FrameworkError(
        "INVALID_STATE_TRANSITION",
        `Transi\xE7\xE3o de ciclo de vida inv\xE1lida: ${this.#state} -> ${next}.`
      );
    }
    this.#state = next;
  }
  fail(error) {
    if (this.#state === "STOPPED") {
      throw new FrameworkError("INVALID_STATE_TRANSITION", "Uma aplica\xE7\xE3o parada n\xE3o pode falhar novamente.");
    }
    this.#failure = error;
    if (this.#state !== "FAILED") this.#state = "FAILED";
  }
};

// src/core/dependency-manager.ts
var DependencyManager = class {
  sort(graph) {
    const temporary = /* @__PURE__ */ new Set();
    const permanent = /* @__PURE__ */ new Set();
    const ordered = [];
    const visit = (id, chain) => {
      if (permanent.has(id)) return;
      if (temporary.has(id)) {
        throw new FrameworkError(
          "MODULE_DEPENDENCY_CYCLE",
          `Depend\xEAncia circular detectada: ${[...chain, id].join(" -> ")}.`
        );
      }
      if (!graph.has(id)) {
        throw new FrameworkError("MODULE_DEPENDENCY_MISSING", `M\xF3dulo requerido n\xE3o registrado: ${id}.`);
      }
      temporary.add(id);
      for (const dependency of graph.get(id) ?? []) visit(dependency, [...chain, id]);
      temporary.delete(id);
      permanent.add(id);
      ordered.push(id);
    };
    for (const id of graph.keys()) visit(id, []);
    return ordered;
  }
};

// src/core/module-manager.ts
var ModuleManager = class {
  #modules = /* @__PURE__ */ new Map();
  #initialized = [];
  #dependencies = new DependencyManager();
  register(module2) {
    const id = module2.id.trim();
    if (id.length === 0) throw new TypeError("O identificador do m\xF3dulo n\xE3o pode ser vazio.");
    if (this.#modules.has(id)) {
      throw new FrameworkError("MODULE_ALREADY_REGISTERED", `M\xF3dulo j\xE1 registrado: ${id}.`);
    }
    this.#modules.set(id, module2);
  }
  get registeredIds() {
    return [...this.#modules.keys()];
  }
  async initialize(context) {
    const graph = new Map([...this.#modules].map(([id, module2]) => [id, module2.dependencies ?? []]));
    const ordered = this.#dependencies.sort(graph);
    try {
      for (const id of ordered) {
        const module2 = this.#modules.get(id);
        if (!module2) continue;
        await module2.initialize?.(context);
        this.#initialized.push(module2);
      }
    } catch (error) {
      const rollbackErrors = await this.#shutdownInitialized(context);
      if (rollbackErrors.length > 0) {
        throw new AggregateError(
          [error, ...rollbackErrors],
          "Falha ao inicializar m\xF3dulos e executar rollback.",
          { cause: error }
        );
      }
      throw new Error("Falha ao inicializar um m\xF3dulo.", { cause: error });
    }
  }
  async shutdown(context) {
    const errors = await this.#shutdownInitialized(context);
    if (errors.length > 0) throw new AggregateError(errors, "Um ou mais m\xF3dulos falharam durante o encerramento.");
  }
  async #shutdownInitialized(context) {
    const errors = [];
    for (const module2 of this.#initialized.splice(0).reverse()) {
      try {
        await module2.shutdown?.(context);
      } catch (error) {
        errors.push(error instanceof Error ? error : new Error(String(error)));
      }
    }
    return errors;
  }
};

// src/core/application.ts
var Application = class {
  lifecycle = new LifecycleManager();
  events = new EventManager();
  logger;
  #modules = new ModuleManager();
  #context;
  #stopPromise;
  constructor(options = {}) {
    this.logger = options.logger ?? new Logger();
    this.#context = Object.freeze({ events: this.events, logger: this.logger });
  }
  registerModule(module2) {
    if (this.lifecycle.state !== "CREATED") {
      throw new Error("M\xF3dulos s\xF3 podem ser registrados enquanto a aplica\xE7\xE3o est\xE1 em CREATED.");
    }
    this.#modules.register(module2);
  }
  async initialize() {
    this.lifecycle.transition("INITIALIZING");
    try {
      await this.#modules.initialize(this.#context);
      this.lifecycle.transition("READY");
      this.logger.info("Aplica\xE7\xE3o inicializada.", { moduleCount: this.#modules.registeredIds.length });
    } catch (error) {
      const normalized = error instanceof Error ? error : new Error(String(error));
      this.lifecycle.fail(normalized);
      this.logger.error("Falha durante a inicializa\xE7\xE3o.", { errorName: normalized.name });
      throw normalized;
    }
  }
  start() {
    this.lifecycle.transition("RUNNING");
    this.logger.info("Aplica\xE7\xE3o em execu\xE7\xE3o.");
  }
  stop() {
    if (this.lifecycle.state === "STOPPED") return Promise.resolve();
    if (this.#stopPromise) return this.#stopPromise;
    this.#stopPromise = this.#performStop();
    return this.#stopPromise;
  }
  async #performStop() {
    this.lifecycle.transition("STOPPING");
    this.events.removeAll();
    try {
      await this.#modules.shutdown(this.#context);
      this.lifecycle.transition("STOPPED");
      this.logger.info("Aplica\xE7\xE3o encerrada com seguran\xE7a.");
    } catch (error) {
      const normalized = error instanceof Error ? error : new Error(String(error));
      this.lifecycle.fail(normalized);
      throw normalized;
    }
  }
};

// src/core/configuration-manager.ts
var ConfigurationManager = class {
  #values;
  constructor(values, validators = {}) {
    for (const [key, validator] of Object.entries(validators)) {
      if (!validator(values[key])) {
        throw new FrameworkError("CONFIGURATION_INVALID", `Configura\xE7\xE3o inv\xE1lida ou ausente: ${key}.`);
      }
    }
    this.#values = Object.freeze({ ...values });
  }
  get(key) {
    return this.#values[key];
  }
  has(key) {
    return Object.hasOwn(this.#values, key);
  }
  keys() {
    return Object.keys(this.#values);
  }
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  ActionRow,
  Application,
  Button,
  ChannelSelect,
  Command,
  CommandManager,
  CommerceService,
  ComponentManager,
  ComponentsV2,
  ConfigurationManager,
  CooldownTracker,
  DependencyManager,
  DiscordJsV14Adapter,
  Dolphin,
  Embed,
  EventManager,
  FrameworkError,
  LifecycleManager,
  Logger,
  MemoryCache,
  MemoryCommerceRepository,
  MemoryTicketRepository,
  MentionableSelect,
  Modal,
  ModerationService,
  ModuleManager,
  MySQLAdapter,
  PluginManager,
  PostgreSQLAdapter,
  RedisCache,
  RoleSelect,
  SQLiteAdapter,
  StringSelect,
  TicketService,
  UserSelect,
  formatDuration,
  pageWindow,
  parseDuration,
  verifyWebhookHmac
});
