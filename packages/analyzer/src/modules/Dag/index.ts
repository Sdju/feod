import { stronglyConnectedComponents, type GraphCycle } from "../Graph/cycles.js";
import { analyzeProject, type AnalyzeOptions, type ProjectReport, type RootReport } from "../Report/index.js";

export type DagOptions = Pick<AnalyzeOptions, "module">;

export type DagNode = {
  id: string;
  label: string;
  /** Member module names; one item for an acyclic node. */
  modules: string[];
  /** Member owner paths; one item for an acyclic node. */
  paths: string[];
  cyclic: boolean;
};

export type DagEdge = {
  from: string;
  to: string;
  /** Number of original module edges represented by this condensed edge. */
  count: number;
};

export type RootDag = {
  root: string;
  nodes: DagNode[];
  edges: DagEdge[];
  /** Topological order of node ids: for every edge from -> to, from comes first. */
  order: string[];
  cycles: GraphCycle[];
};

export type ProjectDag = {
  rootDir: string;
  configSource: string | null;
  roots: RootDag[];
};

type OwnerInfo = { path: string; name: string };

/** Condense one analyzer root graph into a DAG; each cyclic SCC becomes one node. */
export function buildRootDag(report: RootReport): RootDag {
  const owners = new Map<string, OwnerInfo>();
  for (const module of report.modules) {
    owners.set(module.path, { path: module.path, name: module.name });
  }
  for (const edge of report.moduleEdges) {
    if (!owners.has(edge.from)) owners.set(edge.from, { path: edge.from, name: edge.fromName });
    if (!owners.has(edge.to)) owners.set(edge.to, { path: edge.to, name: edge.toName });
  }

  const paths = [...owners.keys()].sort();
  const adjacency = new Map<string, Set<string>>(paths.map(path => [path, new Set<string>()]));
  for (const edge of report.moduleEdges) {
    if (!owners.has(edge.from) || !owners.has(edge.to)) continue;
    adjacency.get(edge.from)!.add(edge.to);
  }

  const components = stronglyConnectedComponents(paths, adjacency)
    .map(members => [...members].sort((a, b) => a.localeCompare(b)))
    .sort((a, b) => a[0]!.localeCompare(b[0]!));

  const nodes: DagNode[] = [];
  const nodeByPath = new Map<string, DagNode>();

  for (const members of components) {
    const cyclic =
      members.length > 1 || (members.length === 1 && adjacency.get(members[0]!)?.has(members[0]!) === true);
    const modules = members.map(member => owners.get(member)!.name);
    const node: DagNode = {
      id: members.length > 1 ? `cycle:${members.join("|")}` : members[0]!,
      label: modules.join(" + "),
      modules,
      paths: members,
      cyclic,
    };
    nodes.push(node);
    for (const member of members) nodeByPath.set(member, node);
  }

  const nodeIndex = new Map(nodes.map((node, index) => [node.id, index]));
  const edgeCounts = new Map<string, DagEdge>();
  for (const edge of report.moduleEdges) {
    const from = nodeByPath.get(edge.from);
    const to = nodeByPath.get(edge.to);
    if (!from || !to || from.id === to.id) continue;
    const key = `${from.id}\0${to.id}`;
    const existing = edgeCounts.get(key);
    if (existing) existing.count += 1;
    else edgeCounts.set(key, { from: from.id, to: to.id, count: 1 });
  }
  const edges = [...edgeCounts.values()].sort(
    (a, b) => nodeIndex.get(a.from)! - nodeIndex.get(b.from)! || nodeIndex.get(a.to)! - nodeIndex.get(b.to)!,
  );

  const indegree = new Map(nodes.map(node => [node.id, 0]));
  const outgoing = new Map(nodes.map(node => [node.id, [] as string[]]));
  for (const edge of edges) {
    indegree.set(edge.to, indegree.get(edge.to)! + 1);
    outgoing.get(edge.from)!.push(edge.to);
  }
  const ready = nodes
    .filter(node => indegree.get(node.id) === 0)
    .map(node => node.id)
    .sort((a, b) => nodeIndex.get(a)! - nodeIndex.get(b)!);
  const order: string[] = [];
  while (ready.length) {
    const id = ready.shift()!;
    order.push(id);
    for (const next of outgoing.get(id)!) {
      const left = indegree.get(next)! - 1;
      indegree.set(next, left);
      if (left === 0) {
        const position = ready.findIndex(candidate => nodeIndex.get(candidate)! > nodeIndex.get(next)!);
        if (position === -1) ready.push(next);
        else ready.splice(position, 0, next);
      }
    }
  }

  const cycles = report.moduleCycles.filter(cycle => cycle.nodes.every(member => nodeByPath.has(member)));

  return { root: report.root, nodes, edges, order, cycles };
}

/** Transform a project report into condensed per-root module DAGs. */
export function buildProjectDag(report: ProjectReport): ProjectDag {
  return {
    rootDir: report.rootDir,
    configSource: report.configSource,
    roots: report.roots.map(root => buildRootDag(root)),
  };
}

/** Analyze a project and return its module DAG with cyclic components collapsed. */
export function generateProjectDag(rootDir: string, options: DagOptions = {}): ProjectDag {
  return buildProjectDag(analyzeProject(rootDir, { module: options.module }));
}

function mermaidLabel(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, "#quot;").replace(/\r?\n/g, " ");
}

/** Render a project DAG as a Mermaid flowchart; cyclic nodes are labeled with all members. */
export function renderDagMermaid(dag: ProjectDag): string {
  const lines = ["flowchart LR"];
  const diagrams: { root: RootDag; refs: Map<string, string> }[] = [];
  let index = 0;

  for (const root of dag.roots) {
    if (!root.nodes.length) continue;
    const prefix = `r${index++}`;
    const refs = new Map(root.nodes.map((node, nodeIndex) => [node.id, `${prefix}n${nodeIndex}`]));
    lines.push(`  subgraph ${prefix}["${mermaidLabel(root.root)}"]`);
    for (const node of root.nodes) {
      lines.push(`    ${refs.get(node.id)}["${mermaidLabel(node.label)}"]`);
    }
    lines.push("  end");
    diagrams.push({ root, refs });
  }

  for (const { root, refs } of diagrams) {
    for (const edge of root.edges) {
      lines.push(`  ${refs.get(edge.from)} --> ${refs.get(edge.to)}`);
    }
  }

  return `${lines.join("\n")}\n`;
}

function dotLabel(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r?\n/g, "\\n");
}

/** Render a project DAG as a Graphviz DOT digraph. */
export function renderDagDot(dag: ProjectDag): string {
  const lines = ["digraph feod {", "  rankdir=LR;"];
  let index = 0;

  for (const root of dag.roots) {
    if (!root.nodes.length) continue;
    const prefix = `r${index++}`;
    const refs = new Map(root.nodes.map((node, nodeIndex) => [node.id, `${prefix}n${nodeIndex}`]));
    lines.push(`  subgraph cluster_${prefix} {`);
    lines.push(`    label="${dotLabel(root.root)}";`);
    for (const node of root.nodes) {
      const shape = node.cyclic ? "shape=box, " : "";
      lines.push(`    ${refs.get(node.id)} [${shape}label="${dotLabel(node.label)}"];`);
    }
    lines.push("  }");
    for (const edge of root.edges) {
      lines.push(`  ${refs.get(edge.from)} -> ${refs.get(edge.to)};`);
    }
  }

  lines.push("}");
  return `${lines.join("\n")}\n`;
}

/** Compact human-readable DAG: collapsed nodes, edges, topological order and original cycles. */
export function renderDagText(dag: ProjectDag): string {
  const out = [`FEOD DAG: ${dag.rootDir}`, `config:  ${dag.configSource ?? "defaults (no feod config)"}`];
  for (const root of dag.roots) {
    out.push("", `root ${root.root}`);
    if (!root.nodes.length) {
      out.push("  nodes: none");
      continue;
    }
    const labels = new Map(root.nodes.map(node => [node.id, node.label]));
    out.push(`  nodes (${root.nodes.length}):`);
    for (const node of root.nodes) {
      out.push(`    ${node.label}${node.cyclic ? "  [cycle collapsed]" : ""}`);
    }
    if (root.edges.length) {
      out.push("  edges:");
      for (const edge of root.edges) {
        const count = edge.count > 1 ? `  (${edge.count})` : "";
        out.push(`    ${labels.get(edge.from)} -> ${labels.get(edge.to)}${count}`);
      }
    } else {
      out.push("  edges: none");
    }
    if (root.order.length) {
      out.push(`  order: ${root.order.map(id => labels.get(id)).join(", ")}`);
    }
    out.push(
      root.cycles.length
        ? `  module cycles: ${root.cycles.map(cycle => cycle.labels.join(" -> ")).join("; ")}`
        : "  module cycles: none",
    );
  }
  return `${out.join("\n")}\n`;
}
