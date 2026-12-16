import path from "node:path";

import { cyclesFromEdges } from "../Graph/cycles.js";
import { getFileGraph, type GraphOptions } from "../Graph/index.js";
import { getLayers } from "../Layers/index.js";

export type { CommonCouplingPolicy } from "@o-feod/config";

export type CommonCouplingOptions = Pick<
  GraphOptions,
  | "rootDir"
  | "layers"
  | "layerDirs"
  | "ignore"
  | "aliasPrefix"
  | "aliasRoot"
  | "layerAliases"
  | "singleFileModules"
  | "transitModules"
> & {
  srcRoot?: string;
};

export type CommonCouplingNode = {
  file: string;
  fanIn: number;
  fanOut: number;
  degree: number;
};

export type CommonCouplingEdge = {
  from: string;
  to: string;
};

export type CommonCouplingComponent = {
  files: string[];
  edges: number;
  cyclic: boolean;
};

export type CommonCouplingAnalysis = {
  commonDir: string | null;
  /** Common files that participate in at least one internal common dependency. */
  nodes: CommonCouplingNode[];
  components: CommonCouplingComponent[];
  edges: CommonCouplingEdge[];
};

/** Common coupling policy schema used by the rule and config validation. */
export const commonCouplingSchema = {
  type: "object",
  additionalProperties: false,
  minProperties: 1,
  properties: {
    maxFanIn: { type: "integer", minimum: 0 },
    maxFanOut: { type: "integer", minimum: 0 },
    maxComponentSize: { type: "integer", minimum: 1 },
    maxComponentEdges: { type: "integer", minimum: 0 },
  },
};

/**
 * Measure value-import coupling between elements of the common layer.
 * Edges are directed importer -> imported; components are weakly connected.
 */
export function analyzeCommonCoupling(options: CommonCouplingOptions): CommonCouplingAnalysis {
  const rootDir = path.resolve(options.rootDir);
  const srcRoot = options.srcRoot ?? "src";
  const layers = getLayers(srcRoot, options.layerDirs, options.layers);
  const common = layers.find(layer => layer.role === "common");
  if (!common) return { commonDir: null, nodes: [], components: [], edges: [] };

  const graph = getFileGraph({
    rootDir,
    srcRoot,
    layers: options.layers,
    layerDirs: options.layerDirs,
    ignore: options.ignore,
    aliasPrefix: options.aliasPrefix,
    aliasRoot: options.aliasRoot,
    layerAliases: options.layerAliases,
    singleFileModules: options.singleFileModules,
    transitModules: options.transitModules,
  });
  const isCommon = (file: string) => file === common.dir || file.startsWith(`${common.dir}/`);
  const edges: CommonCouplingEdge[] = [];
  for (const [from, targets] of graph.edges) {
    if (!isCommon(from)) continue;
    for (const to of targets) {
      if (from !== to && isCommon(to)) edges.push({ from, to });
    }
  }
  edges.sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));

  const fanIn = new Map<string, number>();
  const fanOut = new Map<string, number>();
  const files = new Set<string>();
  for (const edge of edges) {
    files.add(edge.from);
    files.add(edge.to);
    fanOut.set(edge.from, (fanOut.get(edge.from) ?? 0) + 1);
    fanIn.set(edge.to, (fanIn.get(edge.to) ?? 0) + 1);
  }
  const nodes: CommonCouplingNode[] = [...files]
    .sort((a, b) => a.localeCompare(b))
    .map(file => {
      const incoming = fanIn.get(file) ?? 0;
      const outgoing = fanOut.get(file) ?? 0;
      return { file, fanIn: incoming, fanOut: outgoing, degree: incoming + outgoing };
    });

  const neighbors = new Map<string, Set<string>>([...files].map(file => [file, new Set<string>()]));
  for (const edge of edges) {
    neighbors.get(edge.from)!.add(edge.to);
    neighbors.get(edge.to)!.add(edge.from);
  }
  const visited = new Set<string>();
  const components: CommonCouplingComponent[] = [];
  for (const start of [...files].sort((a, b) => a.localeCompare(b))) {
    if (visited.has(start)) continue;
    const stack = [start];
    const members: string[] = [];
    visited.add(start);
    while (stack.length) {
      const file = stack.pop()!;
      members.push(file);
      for (const next of neighbors.get(file)!) {
        if (visited.has(next)) continue;
        visited.add(next);
        stack.push(next);
      }
    }
    members.sort((a, b) => a.localeCompare(b));
    const memberSet = new Set(members);
    const internalEdges = edges.filter(edge => memberSet.has(edge.from) && memberSet.has(edge.to));
    const internalAdj = new Map<string, Set<string>>();
    for (const edge of internalEdges) {
      if (!internalAdj.has(edge.from)) internalAdj.set(edge.from, new Set());
      internalAdj.get(edge.from)!.add(edge.to);
    }
    components.push({
      files: members,
      edges: internalEdges.length,
      cyclic: cyclesFromEdges(internalAdj).length > 0,
    });
  }
  components.sort((a, b) => a.files[0]!.localeCompare(b.files[0]!));

  return { commonDir: common.dir, nodes, components, edges };
}
