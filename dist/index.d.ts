import { SlashCommandBuilder, Client, User, Message, ChatInputCommandInteraction, ContextMenuCommandInteraction, ModalBuilder, ApplicationCommandDataResolvable, ClientOptions, ActionRowBuilder, ButtonBuilder, EmbedBuilder, ButtonInteraction, AnySelectMenuInteraction, ModalSubmitInteraction, Interaction, ContainerBuilder, GatewayIntentBits } from 'discord.js';
export { ChannelSelectMenuBuilder as ChannelSelect, MentionableSelectMenuBuilder as MentionableSelect, RoleSelectMenuBuilder as RoleSelect, StringSelectMenuBuilder as StringSelect, UserSelectMenuBuilder as UserSelect } from 'discord.js';

type CommandKind = 'chatInput' | 'userContext' | 'messageContext' | 'prefix';
type CommandInteraction = ChatInputCommandInteraction | ContextMenuCommandInteraction;
type CommandPayload = ApplicationCommandDataResolvable;
interface CommandContext {
    readonly client: Client;
    readonly user: User;
    readonly guildId: string | null;
    readonly message?: Message;
    readonly interaction?: CommandInteraction;
    readonly args: readonly string[];
    readonly targetUser?: User;
    readonly targetMessage?: Message;
    reply(payload: string | Record<string, unknown>): Promise<unknown>;
    showModal?(modal: ModalBuilder): Promise<void>;
}
interface CommandDefinition {
    readonly name: string;
    readonly kind?: CommandKind;
    readonly description?: string;
    readonly aliases?: readonly string[];
    readonly buildOptions?: ((builder: SlashCommandBuilder) => void) | undefined;
    execute(context: CommandContext): unknown | Promise<unknown>;
}

declare class Command implements CommandDefinition {
    readonly name: string;
    readonly kind: CommandKind;
    readonly description?: string;
    readonly aliases: readonly string[];
    readonly buildOptions?: CommandDefinition['buildOptions'];
    readonly execute: CommandDefinition['execute'];
    constructor(definition: CommandDefinition);
    toApplicationCommand(): CommandPayload | undefined;
}

declare class CommandManager {
    #private;
    create(definition: CommandDefinition): Command;
    get(kind: CommandKind, name: string): Command | undefined;
    getPrefix(name: string): Command | undefined;
    get size(): number;
    all(): readonly Command[];
    toApplicationCommands(): CommandPayload[];
}

interface DiscordAdapter {
    readonly id: string;
    readonly discordJsMajor: number;
    createClient(options: ClientOptions): Client;
    login(client: Client, token: string): Promise<string>;
    waitUntilReady(client: Client): Promise<void>;
    deployCommands(client: Client, commands: readonly ApplicationCommandDataResolvable[], guildId?: string): Promise<void>;
    destroy(client: Client): Promise<void>;
}

declare class DiscordJsV14Adapter implements DiscordAdapter {
    readonly id = "discord.js-v14";
    readonly discordJsMajor = 14;
    createClient(options: ClientOptions): Client;
    login(client: Client, token: string): Promise<string>;
    waitUntilReady(client: Client): Promise<void>;
    deployCommands(client: Client, commands: readonly ApplicationCommandDataResolvable[], guildId?: string): Promise<void>;
    destroy(client: Client): Promise<void>;
}

type LogLevel = 'TRACE' | 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' | 'FATAL';
type LogContext = Readonly<Record<string, unknown>>;
type LogSink = (record: Readonly<Record<string, unknown>>) => void;
declare class Logger {
    #private;
    constructor(options?: {
        level?: LogLevel;
        runId?: string;
        sink?: LogSink;
    });
    log(level: LogLevel, message: string, context?: LogContext): void;
    trace(message: string, context?: LogContext): void;
    debug(message: string, context?: LogContext): void;
    info(message: string, context?: LogContext): void;
    warn(message: string, context?: LogContext): void;
    error(message: string, context?: LogContext): void;
    fatal(message: string, context?: LogContext): void;
}

type DolphinButtonStyle = 'primary' | 'secondary' | 'success' | 'danger' | 'link';
interface DolphinButtonOptions {
    readonly id?: string;
    readonly label: string;
    readonly style?: DolphinButtonStyle;
    readonly url?: string;
    readonly emoji?: string;
    readonly disabled?: boolean;
}
interface DolphinTextInputOptions {
    readonly id: string;
    readonly label: string;
    readonly style?: 'short' | 'paragraph';
    readonly required?: boolean;
    readonly placeholder?: string;
    readonly minLength?: number;
    readonly maxLength?: number;
}
declare class Embed extends EmbedBuilder {
}
declare class Button extends ButtonBuilder {
    constructor(options: DolphinButtonOptions);
}
declare class ActionRow extends ActionRowBuilder<ButtonBuilder> {
    addButton(options: DolphinButtonOptions): this;
}
declare class Modal extends ModalBuilder {
    addTextInput(options: DolphinTextInputOptions): this;
}

type ComponentInteraction = ButtonInteraction | AnySelectMenuInteraction | ModalSubmitInteraction;
type ComponentKind = 'button' | 'select' | 'modal';
type ComponentHandler<T extends ComponentInteraction = ComponentInteraction> = (interaction: T) => unknown | Promise<unknown>;
interface ComponentErrorContext {
    readonly kind: ComponentKind;
    readonly customId: string;
}
declare class ComponentManager {
    #private;
    constructor(options?: {
        readonly onError?: (error: unknown, context: ComponentErrorContext) => void;
    });
    registerButton(customId: string, handler: ComponentHandler<ButtonInteraction>): this;
    registerSelect(customId: string, handler: ComponentHandler<AnySelectMenuInteraction>): this;
    registerModal(customId: string, handler: ComponentHandler<ModalSubmitInteraction>): this;
    unregister(kind: ComponentKind, customId: string): boolean;
    dispatch(interaction: Interaction): Promise<boolean>;
}

/** Helper for Discord Components V2 containers; callers must set MessageFlags.IsComponentsV2 when sending. */
declare class ComponentsV2 extends ContainerBuilder {
    addText(content: string): this;
    addDivider(): this;
}

interface DolphinOptions {
    readonly token?: string;
    readonly prefix?: string;
    readonly intents?: readonly GatewayIntentBits[];
    readonly clientOptions?: Omit<ClientOptions, 'intents'>;
    readonly commandDeployment?: false | {
        readonly guildId?: string;
    };
    readonly logger?: Logger;
    readonly onComponentError?: (error: unknown, context: ComponentErrorContext) => void;
    readonly onError?: (error: unknown, context: {
        command: string;
        kind: CommandKind;
    }) => void;
}
declare class Dolphin {
    #private;
    static readonly Embed: typeof Embed;
    static readonly ActionRow: typeof ActionRow;
    static readonly Button: typeof Button;
    static readonly Modal: typeof Modal;
    static readonly ComponentsV2: typeof ComponentsV2;
    readonly client: Client;
    readonly commands: CommandManager;
    readonly components: ComponentManager;
    readonly adapter: DiscordJsV14Adapter;
    readonly logger: Logger;
    constructor(options?: DolphinOptions);
    start(): Promise<Client>;
    stop(): Promise<void>;
}

type ModerationAction = 'ban' | 'kick' | 'timeout' | 'warn';
interface WarningRecord {
    readonly guildId: string;
    readonly userId: string;
    readonly moderatorId: string;
    readonly reason: string;
    readonly createdAt: Date;
}
interface ModerationAuditEvent {
    readonly action: ModerationAction;
    readonly guildId: string;
    readonly moderatorId: string;
    readonly targetId: string;
    readonly reason: string;
}
interface ModerationOptions {
    readonly onAudit?: (event: ModerationAuditEvent) => void | Promise<void>;
    readonly now?: () => Date;
}
declare class ModerationService {
    #private;
    constructor(client: Client, options?: ModerationOptions);
    ban(guildId: string, moderatorId: string, targetId: string, reason: string): Promise<void>;
    kick(guildId: string, moderatorId: string, targetId: string, reason: string): Promise<void>;
    timeout(guildId: string, moderatorId: string, targetId: string, durationMs: number, reason: string): Promise<void>;
    warn(guildId: string, moderatorId: string, targetId: string, reason: string): Promise<WarningRecord>;
    warnings(guildId: string, userId: string): readonly WarningRecord[];
    clearWarnings(guildId: string, userId: string): number;
}

type TicketStatus = 'open' | 'closed';
interface TicketRecord {
    readonly id: string;
    readonly guildId: string;
    readonly channelId: string;
    readonly userId: string;
    readonly status: TicketStatus;
    readonly createdAt: Date;
}
interface TicketRepository {
    findOpen(guildId: string, userId: string): Promise<TicketRecord | undefined>;
    /** Atomically rejects a second open ticket for the same guild/user pair. */
    saveIfNoOpen(ticket: TicketRecord): Promise<boolean>;
    updateStatus(ticketId: string, status: TicketStatus): Promise<void>;
    findByChannel(channelId: string): Promise<TicketRecord | undefined>;
}
interface TicketOptions {
    readonly categoryId?: string;
    readonly now?: () => Date;
}
declare class MemoryTicketRepository implements TicketRepository {
    #private;
    findOpen(guildId: string, userId: string): Promise<TicketRecord | undefined>;
    saveIfNoOpen(ticket: TicketRecord): Promise<boolean>;
    updateStatus(ticketId: string, status: TicketStatus): Promise<void>;
    findByChannel(channelId: string): Promise<TicketRecord | undefined>;
}
declare class TicketService {
    #private;
    constructor(client: Client, repository?: TicketRepository, options?: TicketOptions);
    open(guildId: string, userId: string, staffRoleId: string): Promise<TicketRecord>;
    close(channelId: string, actorId: string): Promise<TicketRecord>;
}

interface Product {
    readonly id: string;
    readonly name: string;
    readonly priceMinor: number;
    readonly currency: string;
    readonly active: boolean;
}
type OrderStatus = 'pending' | 'paid' | 'failed' | 'cancelled';
interface Order {
    readonly id: string;
    readonly userId: string;
    readonly productId: string;
    readonly amountMinor: number;
    readonly currency: string;
    readonly status: OrderStatus;
    readonly checkoutUrl?: string;
    readonly providerReference?: string;
    readonly createdAt: Date;
}
interface CheckoutProvider {
    createCheckout(order: Order, product: Product): Promise<{
        readonly url: string;
        readonly providerReference: string;
    }>;
}
interface CommerceRepository {
    saveOrder(order: Order): Promise<void>;
    getOrder(id: string): Promise<Order | undefined>;
    updateOrder(order: Order): Promise<void>;
    /** Atomically deduplicates the event and applies it only to a pending order. */
    applyPaymentEvent(eventId: string, orderId: string, nextStatus: Exclude<OrderStatus, 'pending'>): Promise<boolean>;
}
interface CommerceOptions {
    readonly now?: () => Date;
    readonly createId?: () => string;
}
declare class MemoryCommerceRepository implements CommerceRepository {
    #private;
    saveOrder(order: Order): Promise<void>;
    getOrder(id: string): Promise<Order | undefined>;
    updateOrder(order: Order): Promise<void>;
    applyPaymentEvent(eventId: string, orderId: string, nextStatus: Exclude<OrderStatus, 'pending'>): Promise<boolean>;
}
declare class CommerceService {
    #private;
    constructor(provider: CheckoutProvider, repository?: CommerceRepository, options?: CommerceOptions);
    addProduct(product: Product): void;
    listProducts(): readonly Product[];
    createOrder(userId: string, productId: string): Promise<Order>;
    processPaymentEvent(event: {
        readonly id: string;
        readonly type: 'payment.succeeded' | 'payment.failed' | 'payment.cancelled';
        readonly orderId: string;
    }): Promise<boolean>;
    getOrder(id: string): Promise<Order | undefined>;
}
/** Verify a raw webhook body with HMAC-SHA256 before parsing/processing it. */
declare function verifyWebhookHmac(rawBody: string | Uint8Array, signatureHex: string, secret: string): boolean;

type SqlValue = string | number | boolean | bigint | Date | Uint8Array | null;
type SqlParameters = readonly SqlValue[] | Readonly<Record<string, SqlValue>>;
interface QueryResult<Row extends Record<string, unknown> = Record<string, unknown>> {
    readonly rows: readonly Row[];
    readonly rowCount: number;
    readonly insertId?: string | number | bigint;
}
interface DatabaseSession {
    query<Row extends Record<string, unknown> = Record<string, unknown>>(sql: string, parameters?: SqlParameters): Promise<QueryResult<Row>>;
}
interface DatabaseAdapter extends DatabaseSession {
    readonly dialect: 'sqlite' | 'mysql' | 'postgres';
    connect(): Promise<void>;
    transaction<T>(operation: (session: DatabaseSession) => Promise<T>): Promise<T>;
    close(): Promise<void>;
}

interface SQLiteRunResult {
    readonly changes?: number | bigint;
    readonly lastInsertRowid?: number | bigint;
}
interface SQLiteStatement {
    readonly reader?: boolean;
    all(...parameters: SqlValue[]): unknown;
    run(...parameters: SqlValue[]): SQLiteRunResult;
}
/** Driver facade compatible with synchronous SQLite clients such as better-sqlite3. */
interface SQLiteConnection {
    prepare(sql: string): SQLiteStatement;
    exec(sql: string): unknown;
    close(): unknown;
}
declare class SQLiteAdapter implements DatabaseAdapter {
    #private;
    readonly dialect: "sqlite";
    constructor(database: SQLiteConnection);
    connect(): Promise<void>;
    query<Row extends Record<string, unknown> = Record<string, unknown>>(sql: string, parameters?: SqlParameters): Promise<QueryResult<Row>>;
    transaction<T>(operation: (session: DatabaseSession) => Promise<T>): Promise<T>;
    close(): Promise<void>;
}

interface MySqlConnection {
    execute(sql: string, parameters?: readonly unknown[] | Readonly<Record<string, unknown>>): Promise<unknown>;
    beginTransaction(): Promise<void>;
    commit(): Promise<void>;
    rollback(): Promise<void>;
    release(): void;
}
interface MySqlPool {
    execute(sql: string, parameters?: readonly unknown[] | Readonly<Record<string, unknown>>): Promise<unknown>;
    getConnection(): Promise<MySqlConnection>;
    end(): Promise<void>;
}
declare class MySQLAdapter implements DatabaseAdapter {
    #private;
    readonly dialect: "mysql";
    constructor(pool: MySqlPool);
    connect(): Promise<void>;
    query<Row extends Record<string, unknown> = Record<string, unknown>>(sql: string, parameters?: SqlParameters): Promise<QueryResult<Row>>;
    transaction<T>(operation: (session: DatabaseSession) => Promise<T>): Promise<T>;
    close(): Promise<void>;
}

interface PostgresQueryResult {
    readonly rows: readonly Record<string, unknown>[];
    readonly rowCount: number | null;
}
interface PostgresClient {
    query(sql: string, parameters?: readonly SqlValue[]): Promise<PostgresQueryResult>;
    release(): void;
}
interface PostgresPool {
    query(sql: string, parameters?: readonly SqlValue[]): Promise<PostgresQueryResult>;
    connect(): Promise<PostgresClient>;
    end(): Promise<void>;
}
declare class PostgreSQLAdapter implements DatabaseAdapter {
    #private;
    readonly dialect: "postgres";
    constructor(pool: PostgresPool);
    connect(): Promise<void>;
    query<Row extends Record<string, unknown> = Record<string, unknown>>(sql: string, parameters?: SqlParameters): Promise<QueryResult<Row>>;
    transaction<T>(operation: (session: DatabaseSession) => Promise<T>): Promise<T>;
    close(): Promise<void>;
}

interface CacheSetOptions {
    /** Expiration in milliseconds. Omit to keep the entry until deletion/clear. */
    readonly ttlMs?: number;
}
interface CacheAdapter {
    get<T = unknown>(key: string): Promise<T | null>;
    set<T = unknown>(key: string, value: T, options?: CacheSetOptions): Promise<void>;
    delete(key: string): Promise<boolean>;
    has(key: string): Promise<boolean>;
    clear(): Promise<void>;
    close(): Promise<void>;
}

interface MemoryCacheOptions {
    readonly clock?: () => number;
}
declare class MemoryCache implements CacheAdapter {
    #private;
    constructor(options?: MemoryCacheOptions);
    get<T = unknown>(key: string): Promise<T | null>;
    set<T = unknown>(key: string, value: T, options?: CacheSetOptions): Promise<void>;
    delete(key: string): Promise<boolean>;
    has(key: string): Promise<boolean>;
    clear(): Promise<void>;
    close(): Promise<void>;
}

/** Normalized Redis surface; wrap node-redis/ioredis clients at the application boundary. */
interface RedisCacheClient {
    get(key: string): Promise<string | null>;
    set(key: string, value: string, options?: {
        readonly PX: number;
    }): Promise<unknown>;
    del(keys: readonly string[]): Promise<number>;
    scan(cursor: string, options: {
        readonly MATCH: string;
        readonly COUNT: number;
    }): Promise<readonly [string, readonly string[]]>;
    quit?(): Promise<unknown>;
    disconnect?(): void;
}
interface RedisCacheOptions {
    readonly prefix?: string;
    readonly closeClient?: boolean;
    readonly scanCount?: number;
}
declare class RedisCache implements CacheAdapter {
    #private;
    constructor(client: RedisCacheClient, options?: RedisCacheOptions);
    get<T = unknown>(key: string): Promise<T | null>;
    set<T = unknown>(key: string, value: T, options?: CacheSetOptions): Promise<void>;
    delete(key: string): Promise<boolean>;
    has(key: string): Promise<boolean>;
    clear(): Promise<void>;
    close(): Promise<void>;
}

interface DolphinPlugin<Context = unknown> {
    readonly name: string;
    readonly version?: string;
    readonly dependencies?: readonly string[];
    initialize?(context: Context): void | Promise<void>;
    dispose?(context: Context): void | Promise<void>;
}
declare class PluginManager<Context = unknown> {
    #private;
    register(plugin: DolphinPlugin<Context>): this;
    get(name: string): DolphinPlugin<Context> | undefined;
    all(): readonly DolphinPlugin<Context>[];
    start(context: Context): Promise<void>;
    stop(context: Context): Promise<void>;
}

interface PageWindow {
    readonly page: number;
    readonly pageSize: number;
    readonly totalItems: number;
    readonly totalPages: number;
    readonly startIndex: number;
    readonly endIndex: number;
}
declare function pageWindow(page: number, pageSize: number, totalItems: number): PageWindow;
declare function parseDuration(input: string): number;
declare function formatDuration(milliseconds: number): string;
declare class CooldownTracker {
    #private;
    constructor(clock?: () => number);
    /** Returns remaining milliseconds; zero means the action is available and starts its cooldown. */
    consume(key: string, durationMs: number): number;
    reset(key: string): boolean;
    clear(): void;
}

type EventHandler<Payload = unknown> = (payload: Payload) => void | Promise<void>;
interface EventOptions {
    priority?: number;
    once?: boolean;
}
declare class EventManager {
    #private;
    on<Payload>(event: string, handler: EventHandler<Payload>, options?: EventOptions): () => void;
    once<Payload>(event: string, handler: EventHandler<Payload>, priority?: number): () => void;
    off<Payload>(event: string, handler: EventHandler<Payload>): void;
    emit<Payload>(event: string, payload: Payload): Promise<void>;
    removeAll(event?: string): void;
    listenerCount(event: string): number;
}

type LifecycleState = 'CREATED' | 'INITIALIZING' | 'READY' | 'RUNNING' | 'STOPPING' | 'STOPPED' | 'FAILED';
declare class LifecycleManager {
    #private;
    get state(): LifecycleState;
    get failure(): Error | undefined;
    transition(next: LifecycleState): void;
    fail(error: Error): void;
}

interface FrameworkModule<Context = unknown> {
    readonly id: string;
    readonly dependencies?: readonly string[];
    initialize?(context: Context): void | Promise<void>;
    shutdown?(context: Context): void | Promise<void>;
}
declare class ModuleManager<Context = unknown> {
    #private;
    register(module: FrameworkModule<Context>): void;
    get registeredIds(): readonly string[];
    initialize(context: Context): Promise<void>;
    shutdown(context: Context): Promise<void>;
}

interface ApplicationContext {
    readonly events: EventManager;
    readonly logger: Logger;
}
interface ApplicationOptions {
    logger?: Logger;
}
declare class Application {
    #private;
    readonly lifecycle: LifecycleManager;
    readonly events: EventManager;
    readonly logger: Logger;
    constructor(options?: ApplicationOptions);
    registerModule(module: FrameworkModule<ApplicationContext>): void;
    initialize(): Promise<void>;
    start(): void;
    stop(): Promise<void>;
}

type Configuration = Readonly<Record<string, unknown>>;
type ConfigurationValidator = (value: unknown) => boolean;
declare class ConfigurationManager {
    #private;
    constructor(values: Record<string, unknown>, validators?: Record<string, ConfigurationValidator>);
    get<T = unknown>(key: string): T | undefined;
    has(key: string): boolean;
    keys(): readonly string[];
}

type DependencyGraph = ReadonlyMap<string, readonly string[]>;
declare class DependencyManager {
    sort(graph: DependencyGraph): string[];
}

type FrameworkErrorCode = 'INVALID_STATE_TRANSITION' | 'MODULE_ALREADY_REGISTERED' | 'MODULE_DEPENDENCY_MISSING' | 'MODULE_DEPENDENCY_CYCLE' | 'EVENT_NAME_INVALID' | 'CONFIGURATION_INVALID';
declare class FrameworkError extends Error {
    readonly code: FrameworkErrorCode;
    constructor(code: FrameworkErrorCode, message: string, options?: ErrorOptions);
}

export { ActionRow, Application, type ApplicationContext, type ApplicationOptions, Button, type CacheAdapter, type CacheSetOptions, type CheckoutProvider, Command, type CommandContext, type CommandDefinition, type CommandKind, CommandManager, type CommerceOptions, type CommerceRepository, CommerceService, type ComponentErrorContext, type ComponentHandler, type ComponentInteraction, type ComponentKind, ComponentManager, ComponentsV2, type Configuration, ConfigurationManager, type ConfigurationValidator, CooldownTracker, type DatabaseAdapter, type DatabaseSession, type DependencyGraph, DependencyManager, type DiscordAdapter, DiscordJsV14Adapter, Dolphin, type DolphinButtonOptions, type DolphinButtonStyle, type DolphinOptions, type DolphinPlugin, type DolphinTextInputOptions, Embed, type EventHandler, EventManager, type EventOptions, FrameworkError, type FrameworkErrorCode, type FrameworkModule, LifecycleManager, type LifecycleState, type LogContext, type LogLevel, type LogSink, Logger, MemoryCache, MemoryCommerceRepository, MemoryTicketRepository, Modal, type ModerationAction, type ModerationAuditEvent, type ModerationOptions, ModerationService, ModuleManager, MySQLAdapter, type MySqlConnection, type MySqlPool, type Order, type OrderStatus, type PageWindow, PluginManager, PostgreSQLAdapter, type PostgresClient, type PostgresPool, type PostgresQueryResult, type Product, type QueryResult, RedisCache, type RedisCacheClient, type RedisCacheOptions, SQLiteAdapter, type SQLiteConnection, type SQLiteRunResult, type SQLiteStatement, type SqlParameters, type SqlValue, type TicketOptions, type TicketRecord, type TicketRepository, TicketService, type TicketStatus, type WarningRecord, formatDuration, pageWindow, parseDuration, verifyWebhookHmac };
