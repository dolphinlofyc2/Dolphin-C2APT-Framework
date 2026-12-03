import { FrameworkError } from '../errors/framework-error.js';

export type DependencyGraph = ReadonlyMap<string, readonly string[]>;

export class DependencyManager {
  public sort(graph: DependencyGraph): string[] {
    const temporary = new Set<string>();
    const permanent = new Set<string>();
    const ordered: string[] = [];

    const visit = (id: string, chain: string[]): void => {
      if (permanent.has(id)) return;
      if (temporary.has(id)) {
        throw new FrameworkError(
          'MODULE_DEPENDENCY_CYCLE',
          `Dependência circular detectada: ${[...chain, id].join(' -> ')}.`
        );
      }
      if (!graph.has(id)) {
        throw new FrameworkError('MODULE_DEPENDENCY_MISSING', `Módulo requerido não registrado: ${id}.`);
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
}
