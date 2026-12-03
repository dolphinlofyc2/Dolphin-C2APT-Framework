import { createHmac, timingSafeEqual } from 'node:crypto';

export interface Product { readonly id: string; readonly name: string; readonly priceMinor: number; readonly currency: string; readonly active: boolean; }
export type OrderStatus = 'pending' | 'paid' | 'failed' | 'cancelled';
export interface Order { readonly id: string; readonly userId: string; readonly productId: string; readonly amountMinor: number; readonly currency: string; readonly status: OrderStatus; readonly checkoutUrl?: string; readonly providerReference?: string; readonly createdAt: Date; }
export interface CheckoutProvider { createCheckout(order: Order, product: Product): Promise<{ readonly url: string; readonly providerReference: string }>; }
export interface CommerceRepository {
  saveOrder(order: Order): Promise<void>;
  getOrder(id: string): Promise<Order | undefined>;
  updateOrder(order: Order): Promise<void>;
  /** Atomically deduplicates the event and applies it only to a pending order. */
  applyPaymentEvent(eventId: string, orderId: string, nextStatus: Exclude<OrderStatus, 'pending'>): Promise<boolean>;
}
export interface CommerceOptions { readonly now?: () => Date; readonly createId?: () => string; }

export class MemoryCommerceRepository implements CommerceRepository {
  readonly #orders = new Map<string, Order>();
  readonly #events = new Set<string>();
  public async saveOrder(order: Order): Promise<void> {
    if (this.#orders.has(order.id)) throw new Error(`Pedido duplicado: ${order.id}.`);
    this.#orders.set(order.id, order);
  }
  public async getOrder(id: string): Promise<Order | undefined> { return this.#orders.get(id); }
  public async updateOrder(order: Order): Promise<void> {
    if (!this.#orders.has(order.id)) throw new Error(`Pedido não encontrado: ${order.id}.`);
    this.#orders.set(order.id, order);
  }
  public async applyPaymentEvent(eventId: string, orderId: string, nextStatus: Exclude<OrderStatus, 'pending'>): Promise<boolean> {
    if (this.#events.has(eventId)) return false;
    const order = this.#orders.get(orderId);
    if (!order) throw new Error(`Pedido não encontrado: ${orderId}.`);
    this.#events.add(eventId);
    if (order.status !== 'pending') return false;
    this.#orders.set(orderId, { ...order, status: nextStatus });
    return true;
  }
}

export class CommerceService {
  readonly #provider: CheckoutProvider;
  readonly #repository: CommerceRepository;
  readonly #options: CommerceOptions;
  readonly #products = new Map<string, Product>();

  public constructor(provider: CheckoutProvider, repository: CommerceRepository = new MemoryCommerceRepository(), options: CommerceOptions = {}) {
    this.#provider = provider;
    this.#repository = repository;
    this.#options = options;
  }

  public addProduct(product: Product): void {
    if (!product.id.trim() || !product.name.trim()) throw new TypeError('Produto precisa de ID e nome.');
    if (!Number.isSafeInteger(product.priceMinor) || product.priceMinor < 0) throw new RangeError('Preço deve ser inteiro em unidade monetária mínima.');
    if (!/^[A-Z]{3}$/u.test(product.currency)) throw new TypeError('Moeda deve usar código ISO 4217 em maiúsculas.');
    if (this.#products.has(product.id)) throw new Error(`Produto duplicado: ${product.id}.`);
    this.#products.set(product.id, product);
  }

  public listProducts(): readonly Product[] { return [...this.#products.values()].filter((product) => product.active); }

  public async createOrder(userId: string, productId: string): Promise<Order> {
    if (!userId.trim()) throw new TypeError('userId é obrigatório.');
    const product = this.#products.get(productId);
    if (!product?.active) throw new Error('Produto indisponível.');
    const id = (this.#options.createId ?? (() => crypto.randomUUID()))();
    const order: Order = {
      id, userId, productId, amountMinor: product.priceMinor, currency: product.currency,
      status: 'pending', createdAt: (this.#options.now ?? (() => new Date()))()
    };
    await this.#repository.saveOrder(order);
    try {
      const checkout = await this.#provider.createCheckout(order, product);
      if (!/^https:\/\//u.test(checkout.url)) throw new Error('Checkout provider must return an HTTPS URL.');
      if (!checkout.providerReference.trim()) throw new Error('Checkout provider must return a non-empty reference.');
      const updated = { ...order, checkoutUrl: checkout.url, providerReference: checkout.providerReference };
      await this.#repository.updateOrder(updated);
      return updated;
    } catch (cause) {
      const failed: Order = { ...order, status: 'failed' };
      await this.#repository.updateOrder(failed);
      throw new Error('Não foi possível criar o checkout externo.', { cause });
    }
  }

  public async processPaymentEvent(event: { readonly id: string; readonly type: 'payment.succeeded' | 'payment.failed' | 'payment.cancelled'; readonly orderId: string }): Promise<boolean> {
    if (!event.id.trim() || !event.orderId.trim()) throw new TypeError('Evento precisa de id e orderId.');
    if (!['payment.succeeded', 'payment.failed', 'payment.cancelled'].includes(event.type)) {
      throw new TypeError('Tipo de evento de pagamento não suportado.');
    }
    const next: Exclude<OrderStatus, 'pending'> = event.type === 'payment.succeeded' ? 'paid' : event.type === 'payment.failed' ? 'failed' : 'cancelled';
    return this.#repository.applyPaymentEvent(event.id.trim(), event.orderId.trim(), next);
  }

  public async getOrder(id: string): Promise<Order | undefined> { return this.#repository.getOrder(id); }
}

/** Verify a raw webhook body with HMAC-SHA256 before parsing/processing it. */
export function verifyWebhookHmac(rawBody: string | Uint8Array, signatureHex: string, secret: string): boolean {
  if (!secret || !/^[\da-f]{64}$/iu.test(signatureHex)) return false;
  const expected = createHmac('sha256', secret).update(rawBody).digest();
  const supplied = Buffer.from(signatureHex, 'hex');
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}
