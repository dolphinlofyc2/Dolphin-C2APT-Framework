import { describe, expect, it } from 'vitest';
import { CommerceService, MemoryCommerceRepository, verifyWebhookHmac } from '../../src/commerce/commerce-service.js';
import { createHmac } from 'node:crypto';

describe('CommerceService', () => {
  it('cria checkout externo e processa evento de pagamento uma única vez', async () => {
    const repository = new MemoryCommerceRepository();
    const service = new CommerceService({ createCheckout: async () => ({ url: 'https://pay.example/checkout/1', providerReference: 'ref-1' }) }, repository, { createId: () => 'order-1' });
    service.addProduct({ id: 'p1', name: 'Produto', priceMinor: 1200, currency: 'BRL', active: true });
    const order = await service.createOrder('user-1', 'p1');
    expect(order.checkoutUrl).toBe('https://pay.example/checkout/1');
    expect(order.providerReference).toBe('ref-1');
    expect(await service.processPaymentEvent({ id: 'evt-1', type: 'payment.succeeded', orderId: order.id })).toBe(true);
    expect(await service.processPaymentEvent({ id: 'evt-1', type: 'payment.succeeded', orderId: order.id })).toBe(false);
    expect((await service.getOrder(order.id))?.status).toBe('paid');
  });

  it('não consome um ID de evento quando o pedido não existe e serializa duplicatas concorrentes', async () => {
    const repository = new MemoryCommerceRepository();
    const service = new CommerceService({ createCheckout: async () => ({ url: 'https://pay.example/checkout/1', providerReference: 'ref-1' }) }, repository, { createId: () => 'order-1' });
    service.addProduct({ id: 'p1', name: 'Produto', priceMinor: 1200, currency: 'BRL', active: true });
    await expect(service.processPaymentEvent({ id: 'evt-1', type: 'payment.succeeded', orderId: 'missing' })).rejects.toThrow(/Pedido não encontrado/u);
    await service.createOrder('user-1', 'p1');
    const results = await Promise.all([
      service.processPaymentEvent({ id: 'evt-1', type: 'payment.succeeded', orderId: 'order-1' }),
      service.processPaymentEvent({ id: 'evt-1', type: 'payment.succeeded', orderId: 'order-1' })
    ]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect((await service.getOrder('order-1'))?.status).toBe('paid');
  });

  it('rejeita valores inválidos e URL de checkout sem HTTPS', async () => {
    const service = new CommerceService({ createCheckout: async () => ({ url: 'http://unsafe', providerReference: 'x' }) }, new MemoryCommerceRepository(), { createId: () => 'o1' });
    expect(() => service.addProduct({ id: 'x', name: 'X', priceMinor: -1, currency: 'BRL', active: true })).toThrow();
    service.addProduct({ id: 'p', name: 'P', priceMinor: 1, currency: 'BRL', active: true });
    await expect(service.createOrder('u', 'p')).rejects.toThrow(/checkout externo/u);
    expect((await service.getOrder('o1'))?.status).toBe('failed');
  });

  it('verifica HMAC sem comparação de strings simples', () => {
    const signature = createHmac('sha256', 'secret').update('body').digest('hex');
    expect(verifyWebhookHmac('body', signature, 'secret')).toBe(true);
    expect(verifyWebhookHmac('body', signature, 'wrong')).toBe(false);
    expect(verifyWebhookHmac('body', 'invalid', 'secret')).toBe(false);
    expect(verifyWebhookHmac('body', signature, '')).toBe(false);
  });

  it('valida catálogo/pedido, protege estados finais e suporta failed/cancelled', async () => {
    const repository = new MemoryCommerceRepository();
    const service = new CommerceService({ createCheckout: async (_order, product) => ({ url: 'https://pay.example/' + product.id, providerReference: 'ref-' + product.id }) }, repository, { createId: (() => { let id = 0; return () => `order-${++id}`; })() });
    expect(() => service.addProduct({ id: ' ', name: 'Nome', priceMinor: 1, currency: 'BRL', active: true })).toThrow(/ID e nome/u);
    expect(() => service.addProduct({ id: 'p', name: ' ', priceMinor: 1, currency: 'BRL', active: true })).toThrow(/ID e nome/u);
    expect(() => service.addProduct({ id: 'p', name: 'Produto', priceMinor: 1, currency: 'brl', active: true })).toThrow(/ISO 4217/u);
    expect(() => service.addProduct({ id: 'p', name: 'Produto', priceMinor: 1, currency: 'BRL', active: true })).not.toThrow();
    expect(() => service.addProduct({ id: 'p', name: 'Outro', priceMinor: 1, currency: 'BRL', active: true })).toThrow(/duplicado/u);
    service.addProduct({ id: 'inactive', name: 'Inativo', priceMinor: 1, currency: 'BRL', active: false });
    expect(service.listProducts()).toHaveLength(1);
    await expect(service.createOrder(' ', 'p')).rejects.toThrow(/userId/u);
    await expect(service.createOrder('user', 'missing')).rejects.toThrow(/indisponível/u);
    await expect(service.createOrder('user', 'inactive')).rejects.toThrow(/indisponível/u);
    const failed = await service.createOrder('user', 'p');
    expect(await service.processPaymentEvent({ id: 'failed', type: 'payment.failed', orderId: failed.id })).toBe(true);
    expect(await service.processPaymentEvent({ id: 'later', type: 'payment.succeeded', orderId: failed.id })).toBe(false);
    expect((await service.getOrder(failed.id))?.status).toBe('failed');
    const cancelled = await service.createOrder('user', 'p');
    expect(await service.processPaymentEvent({ id: 'cancelled', type: 'payment.cancelled', orderId: cancelled.id })).toBe(true);
    expect((await service.getOrder(cancelled.id))?.status).toBe('cancelled');
    await expect(service.processPaymentEvent({ id: 'bad', type: 'invalid' as 'payment.succeeded', orderId: cancelled.id })).rejects.toThrow(/não suportado/u);
    await expect(repository.saveOrder(failed)).rejects.toThrow(/duplicado/u);
    await expect(repository.updateOrder({ ...failed, id: 'missing' })).rejects.toThrow(/não encontrado/u);
  });
});
