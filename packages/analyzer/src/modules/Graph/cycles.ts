export type GraphCycle = {
  nodes: string[];
  labels: string[];
};

/** Strongly connected components of a directed graph; isolated nodes are included. */
export function stronglyConnectedComponents(nodes: string[], edges: Map<string, Set<string>>): string[][] {
  let index = 0;
  const stack: string[] = [];
  const onStack = new Set<string>();
  const indices = new Map<string, number>();
  const lowlinks = new Map<string, number>();
  const components: string[][] = [];

  // Iterative Tarjan traversal. Each frame resumes after its child has finished.
  const frames: { node: string; neighbors: Iterator<string> }[] = [];
  function enter(node: string) {
    indices.set(node, index);
    lowlinks.set(node, index++);
    stack.push(node);
    onStack.add(node);
    frames.push({ node, neighbors: (edges.get(node) ?? [])[Symbol.iterator]() });
  }

  for (const root of nodes) {
    if (indices.has(root)) continue;
    enter(root);
    while (frames.length) {
      const { node, neighbors } = frames[frames.length - 1]!;
      const next = neighbors.next();
      if (!next.done) {
        if (!indices.has(next.value)) enter(next.value);
        else if (onStack.has(next.value)) {
          lowlinks.set(node, Math.min(lowlinks.get(node)!, indices.get(next.value)!));
        }
        continue;
      }

      frames.pop();
      const parent = frames[frames.length - 1];
      if (parent) lowlinks.set(parent.node, Math.min(lowlinks.get(parent.node)!, lowlinks.get(node)!));
      if (lowlinks.get(node) !== indices.get(node)) continue;
      const component: string[] = [];
      let current: string;
      do {
        current = stack.pop()!;
        onStack.delete(current);
        component.push(current);
      } while (current !== node);
      components.push(component);
    }
  }
  return components;
}

function cycleFromComponent(nodes: string[], edges: Map<string, Set<string>>): string[] | null {
  if (nodes.length === 1) {
    const sole = nodes[0]!;
    return edges.get(sole)?.has(sole) ? [sole, sole] : null;
  }
  const set = new Set(nodes);
  const start = [...nodes].sort()[0]!;
  // Find a shortest return path to start, keeping only actual graph edges.
  const queue = [start];
  const parent = new Map<string, string>();
  for (const node of queue) {
    for (const next of [...(edges.get(node) ?? [])].sort()) {
      if (!set.has(next)) continue;
      if (next === start) {
        const route = [start, node];
        while (route[route.length - 1] !== start) route.push(parent.get(route[route.length - 1]!)!);
        return route.reverse();
      }
      if (parent.has(next)) continue;
      parent.set(next, node);
      queue.push(next);
    }
  }
  return null;
}

export function cyclesFromEdges(edges: Map<string, Set<string>>, label = (node: string) => node): GraphCycle[] {
  const nodes = [...new Set([...edges.keys(), ...[...edges.values()].flatMap(set => [...set])])].sort();
  const cycles: GraphCycle[] = [];
  for (const component of stronglyConnectedComponents(nodes, edges)) {
    const route = cycleFromComponent(component, edges);
    if (!route) continue;
    cycles.push({
      nodes: route,
      labels: route.map(label),
    });
  }
  cycles.sort((a, b) => a.nodes.join("\0").localeCompare(b.nodes.join("\0")));
  return cycles;
}
