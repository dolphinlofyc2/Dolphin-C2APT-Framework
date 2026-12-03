import { FrameworkError } from '../errors/framework-error.js';

export type Configuration = Readonly<Record<string, unknown>>;
export type ConfigurationValidator = (value: unknown) => boolean;

export class ConfigurationManager {
  readonly #values: Configuration;

  public constructor(values: Record<string, unknown>, validators: Record<string, ConfigurationValidator> = {}) {
    for (const [key, validator] of Object.entries(validators)) {
      if (!validator(values[key])) {
        throw new FrameworkError('CONFIGURATION_INVALID', `Configuração inválida ou ausente: ${key}.`);
      }
    }
    this.#values = Object.freeze({ ...values });
  }

  public get<T = unknown>(key: string): T | undefined {
    return this.#values[key] as T | undefined;
  }

  public has(key: string): boolean {
    return Object.hasOwn(this.#values, key);
  }

  public keys(): readonly string[] {
    return Object.keys(this.#values);
  }
}
