import path from "node:path";

import { loadFeodConfig, type NormalizedRootConfig } from "@o-feod/config";

import { toPosix } from "../../common/path.js";
import { getFileGraph, listLayerSourceFiles, type GraphOptions } from "../Graph/index.js";
import { getInventory, indexOwners, type InventoryModule, type RootInventory } from "../Inventory/index.js";
import { getLayers, layerForFile, type Layer } from "../Layers/index.js";
import {
  analyzeRoot,
  graphOptionsFrom,
  importKind,
  type Importer,
  type ModuleReport,
  type RootReport,
} from "../Report/index.js";

export type EntityKind = "module" | "file";
export type EntityDirection = "in" | "out" | "both";
export type EntityRelationKind = "imports" | "importedBy";

export type EntityQueryOptions = {
  /** Maximum traversal depth; 0 returns no connections. Defaults to 1. */
  depth?: number;
  /** Traverse incoming, outgoing or both directions. Defaults to both. */
  direction?: EntityDirection;
};

export type EntityRef = {
  kind: EntityKind;
  /** Module owner path (`src/modules/Cart`) or project-relative file path. */
  id: string;
  name: string;
  path: string;
  root: string;
  layer: string | null;
  /** Owning module name for files inside the modules layer. */
  module: string | null;
};

export type EntityConnection = {
  entity: EntityRef;
  relation: EntityRelationKind;
  /** Shortest distance from the queried entity. */
  depth: number;
  /** Shortest entity id chain from the queried entity to this one. */
  via: string[];
};

export type ModuleEntityDetails = {
  kind: InventoryModule["kind"];
  files: number;
  hasPublicEntry: boolean;
  imports: string[];
  importedBy: Importer[];
};

export type EntityInspection = {
  rootDir: string;
  configSource: string | null;
  query: string;
  depth: number;
  direction: EntityDirection;
  entity: EntityRef;
  module?: ModuleEntityDetails;
  outgoing: EntityConnection[];
  incoming: EntityConnection[];
};

export class EntityQueryError extends Error {
  constructor(message: string) {
    super(`FEOD entity: ${message}`);
    this.name = "EntityQueryError";
  }
}

type RootContext = {
  rootDir: string;
  srcRoot: string;
  config: NormalizedRootConfig;
  options: ReturnType<typeof graphOptionsFrom>;
  layers: Layer[];
  inventory: RootInventory;
  names: Map<string, string>;
  byFile: Map<string, InventoryModule>;
  files: string[];
};

type ModuleCandidate = { context: RootContext; ownerRoot: string; name: string };
type FileCandidate = { context: RootContext; file: string };

type Visit = { depth: number; via: string[] };

function createContext(rootDir: string, srcRoot: string, config: NormalizedRootConfig): RootContext {
  const options = graphOptionsFrom(rootDir, srcRoot, config);
  const layers = getLayers(srcRoot, config.layerDirs, config.layers);
  const modulesLayer = layers.find(layer => layer.role === "modules");
  const inventory = getInventory(options);
  const { byFile, names } = indexOwners(inventory, modulesLayer?.dir ?? "");
  return {
    rootDir,
    srcRoot,
    config,
    options,
    layers,
    inventory,
    names,
    byFile,
    files: listLayerSourceFiles(options as GraphOptions),
  };
}

function normalizeQuery(value: string, rootDir: string) {
  const raw = value.trim().replace(/\\/g, "/").replace(/\/+$/, "");
  if (path.isAbsolute(raw)) {
    const relative = toPosix(path.relative(rootDir, raw));
    return relative.startsWith("..") || path.isAbsolute(relative) ? raw.replace(/^\/+/, "") : relative;
  }
  return raw.replace(/^\.\//, "");
}

function moduleRef(context: RootContext, ownerRoot: string): EntityRef {
  const layer = context.layers.find(item => item.role === "modules");
  return {
    kind: "module",
    id: ownerRoot,
    name: context.names.get(ownerRoot) ?? ownerRoot,
    path: ownerRoot,
    root: context.srcRoot,
    layer: layer?.name ?? null,
    module: null,
  };
}

function fileRef(context: RootContext, file: string): EntityRef {
  const owner = context.byFile.get(file);
  const layer = layerForFile(file, context.layers);
  return {
    kind: "file",
    id: file,
    name: path.posix.basename(file),
    path: file,
    root: context.srcRoot,
    layer: layer?.name ?? null,
    module: owner ? (context.names.get(owner.ownerRoot) ?? null) : null,
  };
}

function moduleCandidates(contexts: RootContext[], query: string): ModuleCandidate[] {
  const all: ModuleCandidate[] = [];
  for (const context of contexts) {
    for (const module of context.inventory.modules) {
      const name = context.names.get(module.ownerRoot) ?? module.moduleName;
      all.push({ context, ownerRoot: module.ownerRoot, name });
    }
  }
  const exact = all.filter(
    candidate =>
      candidate.name === query || candidate.ownerRoot === query || path.posix.basename(candidate.ownerRoot) === query,
  );
  if (exact.length) return exact;
  return all.filter(candidate => candidate.name.endsWith(`/${query}`) || candidate.ownerRoot.endsWith(`/${query}`));
}

function fileCandidates(contexts: RootContext[], query: string): FileCandidate[] {
  const all = contexts.flatMap(context => context.files.map(file => ({ context, file })));
  const exact = all.filter(candidate => candidate.file === query);
  if (exact.length) return exact;
  return all.filter(candidate => candidate.file.endsWith(`/${query}`));
}

function choose<T extends { context: RootContext; file?: string; ownerRoot?: string; name?: string }>(
  kind: EntityKind,
  query: string,
  candidates: T[],
): T {
  if (!candidates.length) throw new EntityQueryError(`no ${kind} matches '${query}'`);
  if (candidates.length === 1) return candidates[0]!;
  const labels = candidates
    .map(candidate =>
      candidate.file
        ? `${candidate.context.srcRoot}:${candidate.file}`
        : `${candidate.context.srcRoot}:${candidate.ownerRoot ?? candidate.name}`,
    )
    .sort();
  throw new EntityQueryError(`ambiguous ${kind} '${query}' matches ${labels.join(", ")}`);
}

function traverse(start: string, adjacency: Map<string, Set<string>>, maxDepth: number) {
  const result = new Map<string, Visit>();
  if (maxDepth <= 0) return result;
  const visited = new Set([start]);
  let frontier: { id: string; via: string[] }[] = [{ id: start, via: [start] }];
  for (let depth = 1; depth <= maxDepth && frontier.length; depth++) {
    const next: { id: string; via: string[] }[] = [];
    for (const current of frontier) {
      for (const neighbor of [...(adjacency.get(current.id) ?? [])].sort()) {
        if (visited.has(neighbor)) continue;
        visited.add(neighbor);
        const via = [...current.via, neighbor];
        result.set(neighbor, { depth, via });
        next.push({ id: neighbor, via });
      }
    }
    frontier = next;
  }
  return result;
}

function reverseEdges(edges: Map<string, Set<string>>) {
  const reverse = new Map<string, Set<string>>();
  for (const [from, targets] of edges) {
    for (const to of targets) {
      if (!reverse.has(to)) reverse.set(to, new Set());
      reverse.get(to)!.add(from);
    }
  }
  return reverse;
}

function toConnections(
  visits: Map<string, Visit>,
  relation: EntityRelationKind,
  ref: (id: string) => EntityRef,
): EntityConnection[] {
  return [...visits.entries()]
    .map(([id, visit]) => ({
      entity: ref(id),
      relation,
      depth: visit.depth,
      via: visit.via,
    }))
    .sort((a, b) => a.depth - b.depth || a.entity.id.localeCompare(b.entity.id));
}

/** Inspect one module or source file, including its transitive connections up to a depth. */
export function inspectEntity(rootDir: string, query: string, options: EntityQueryOptions = {}): EntityInspection {
  const depth = options.depth ?? 1;
  if (!Number.isInteger(depth) || depth < 0) {
    throw new EntityQueryError("depth must be a non-negative integer");
  }
  const direction = options.direction ?? "both";
  if (direction !== "in" && direction !== "out" && direction !== "both") {
    throw new EntityQueryError(`unknown direction '${String(direction)}' (expected in, out or both)`);
  }
  if (!query.trim()) throw new EntityQueryError("query must not be empty");

  const loaded = loadFeodConfig({ rootDir });
  const configSourceRelative = loaded.filepath ? toPosix(path.relative(loaded.rootDir, loaded.filepath)) : null;
  const configSource = configSourceRelative === "package.json" ? "package.json#feod" : configSourceRelative;
  const contexts = Object.entries(loaded.config.roots).map(([srcRoot, config]) =>
    createContext(loaded.rootDir, srcRoot, config),
  );
  const normalized = normalizeQuery(query, loaded.rootDir);

  const modules = moduleCandidates(contexts, normalized);
  const files = fileCandidates(contexts, normalized);
  const selectedModule = modules.length ? choose("module", normalized, modules) : null;
  const selectedFile = !selectedModule && files.length ? choose("file", normalized, files) : null;
  if (!selectedModule && !selectedFile) throw new EntityQueryError(`no module or source file matches '${normalized}'`);

  if (selectedModule) {
    const { context, ownerRoot } = selectedModule;
    const report: RootReport = analyzeRoot(context.options);
    const module: ModuleReport | undefined = report.modules.find(item => item.path === ownerRoot);
    const inventoryModule = context.inventory.modules.find(item => item.ownerRoot === ownerRoot);
    const outgoingEdges = new Map<string, Set<string>>();
    const reverseEdgesMap = new Map<string, Set<string>>();
    for (const edge of report.moduleEdges) {
      if (!outgoingEdges.has(edge.from)) outgoingEdges.set(edge.from, new Set());
      outgoingEdges.get(edge.from)!.add(edge.to);
      if (!reverseEdgesMap.has(edge.to)) reverseEdgesMap.set(edge.to, new Set());
      reverseEdgesMap.get(edge.to)!.add(edge.from);
    }
    const ref = (id: string) => moduleRef(context, id);
    const outgoing = direction === "in" ? [] : toConnections(traverse(ownerRoot, outgoingEdges, depth), "imports", ref);
    const incoming =
      direction === "out" ? [] : toConnections(traverse(ownerRoot, reverseEdgesMap, depth), "importedBy", ref);
    return {
      rootDir: loaded.rootDir,
      configSource,
      query,
      depth,
      direction,
      entity: ref(ownerRoot),
      module: {
        kind: module?.kind ?? inventoryModule?.kind ?? "directory",
        files: inventoryModule?.files.length ?? 0,
        hasPublicEntry: module?.hasPublicEntry ?? inventoryModule?.hasPublicEntry ?? false,
        imports: module?.imports ?? [],
        importedBy: module?.importedBy ?? [],
      },
      outgoing,
      incoming,
    };
  }

  const { context, file } = selectedFile!;
  const graph = getFileGraph({
    ...context.options,
    rootDir: loaded.rootDir,
    srcRoot: context.srcRoot,
  } as GraphOptions);
  const incomingEdges = reverseEdges(graph.edges);
  const ref = (id: string) => fileRef(context, id);
  return {
    rootDir: loaded.rootDir,
    configSource,
    query,
    depth,
    direction,
    entity: ref(file),
    outgoing: direction === "in" ? [] : toConnections(traverse(file, graph.edges, depth), "imports", ref),
    incoming: direction === "out" ? [] : toConnections(traverse(file, incomingEdges, depth), "importedBy", ref),
  };
}

function renderConnections(out: string[], connections: readonly EntityConnection[]) {
  if (!connections.length) {
    out.push("  none");
    return;
  }
  for (const connection of connections) {
    const layer = connection.entity.layer ? `  [${connection.entity.layer}]` : "";
    const owner = connection.entity.module ? `  module ${connection.entity.module}` : "";
    out.push(
      `  depth ${connection.depth}: ${connection.entity.kind} ${connection.entity.name}  ${connection.entity.path}${layer}${owner}`,
    );
    if (connection.depth > 1) {
      const arrow = connection.relation === "importedBy" ? " <- " : " -> ";
      out.push(`    via ${connection.via.join(arrow)}`);
    }
  }
}

/** Human-readable entity inspection. */
export function renderEntityText(inspection: EntityInspection): string {
  const { entity } = inspection;
  const out = [
    `FEOD entity: ${entity.kind} ${entity.name}`,
    `path:    ${entity.path}`,
    `root:    ${entity.root}`,
    `layer:   ${entity.layer ?? "-"}`,
  ];
  if (entity.module) out.push(`module:  ${entity.module}`);
  out.push(`depth:   ${inspection.depth}`, `direction: ${inspection.direction}`);
  if (inspection.module) {
    out.push(
      `kind:    ${inspection.module.kind}`,
      `files:   ${inspection.module.files}`,
      `entry:   ${inspection.module.hasPublicEntry ? "yes" : "no"}`,
      `imports: ${inspection.module.imports.length ? inspection.module.imports.join(", ") : "none"}`,
    );
    if (inspection.module.importedBy.length) {
      out.push("direct importers:");
      for (const importer of inspection.module.importedBy) {
        const via = importKind(importer);
        const layer = importer.fromLayer ?? "?";
        const fromModule = importer.fromModule ? ` ${importer.fromModule}` : "";
        out.push(`  <- ${importer.fromFile}  [${layer}${fromModule} ${via}]`);
      }
    } else {
      out.push("direct importers: none");
    }
  }
  if (inspection.direction !== "in") {
    out.push("", "outgoing (imports):");
    renderConnections(out, inspection.outgoing);
  }
  if (inspection.direction !== "out") {
    out.push("", "incoming (importedBy):");
    renderConnections(out, inspection.incoming);
  }
  return `${out.join("\n")}\n`;
}
