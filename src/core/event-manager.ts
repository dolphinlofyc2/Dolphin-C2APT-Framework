import { FrameworkError } from '../errors/framework-error.js';

export type EventHandler<Payload = unknown> = (payload: Payload) => void | Promise<void>;
export interface EventOptions { priority?: number; once?: boolean; }
interface Listener { handler: EventHandler<unknown>; priority: number; once: boolean; sequence: number; }

export class EventManager {
  readonly #listeners = new Map<string, Listener[]>();
  #sequence = 0;

  public on<Payload>(event: string, handler: EventHandler<Payload>, options: EventOptions = {}): () => void {
    const name = event.trim();
    if (name.length === 0) throw new FrameworkError('EVENT_NAME_INVALID', 'O nome do evento não pode ser vazio.');
    const listener: Listener = {
      handler: handler as EventHandler<unknown>,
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

  public once<Payload>(event: string, handler: EventHandler<Payload>, priority = 0): () => void {
    return this.on(event, handler, { once: true, priority });
  }

  public off<Payload>(event: string, handler: EventHandler<Payload>): void {
    const entries = this.#listeners.get(event);
    if (!entries) return;
    const filtered = entries.filter((entry) => entry.handler !== handler);
    if (filtered.length === 0) this.#listeners.delete(event);
    else this.#listeners.set(event, filtered);
  }

  public async emit<Payload>(event: string, payload: Payload): Promise<void> {
    const entries = this.#listeners.get(event);
    if (!entries) return;
    for (const entry of [...entries]) {
      if (entry.once) this.#removeListener(event, entry);
      await entry.handler(payload);
    }
  }

  public removeAll(event?: string): void {
    if (event === undefined) this.#listeners.clear();
    else this.#listeners.delete(event);
  }

  public listenerCount(event: string): number {
    return this.#listeners.get(event)?.length ?? 0;
  }

  #removeListener(event: string, target: Listener): void {
    const entries = this.#listeners.get(event);
    if (!entries) return;
    const filtered = entries.filter((entry) => entry !== target);
    if (filtered.length === 0) this.#listeners.delete(event);
    else this.#listeners.set(event, filtered);
  }
}
