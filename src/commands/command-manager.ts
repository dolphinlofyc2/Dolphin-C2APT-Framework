import { Command } from './command.js';
import type { CommandDefinition, CommandKind, CommandPayload } from './types.js';

export class CommandManager {
  readonly #commands = new Map<string, Command>();
  readonly #prefixIndex = new Map<string, Command>();

  public create(definition: CommandDefinition): Command {
    const command = new Command(definition);
    const key = `${command.kind}:${command.name.toLocaleLowerCase('en-US')}`;
    if (this.#commands.has(key)) throw new Error(`Comando duplicado: ${command.kind}/${command.name}.`);
    this.#commands.set(key, command);

    if (command.kind === 'prefix') {
      const registeredNames: string[] = [];
      for (const name of [command.name, ...command.aliases]) {
        const normalized = name.trim().toLocaleLowerCase('en-US');
        if (normalized.length === 0) throw new TypeError('Aliases não podem ser vazios.');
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

  public get(kind: CommandKind, name: string): Command | undefined {
    return this.#commands.get(`${kind}:${name.toLocaleLowerCase('en-US')}`);
  }

  public getPrefix(name: string): Command | undefined {
    return this.#prefixIndex.get(name.toLocaleLowerCase('en-US'));
  }

  public get size(): number { return this.#commands.size; }

  public all(): readonly Command[] { return [...this.#commands.values()]; }

  public toApplicationCommands(): CommandPayload[] {
    return this.all()
      .map((command) => command.toApplicationCommand())
      .filter((payload): payload is CommandPayload => payload !== undefined);
  }
}
