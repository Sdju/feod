import path from "node:path";

import { loadFeodConfig, type NormalizedRootConfig, type SubmodulePolicy } from "@o-feod/config";

import { toPosix } from "../../common/path.js";
import {
  buildFileGraph,
  buildModuleGraph,
  listDependencies,
  type DependencyRecord,
  type GraphCycle,
  type GraphOptions,
} from "../Graph/index.js";
import { getInventory, indexOwners, type InventoryModule } from "../Inventory/index.js";
import { getLayers, layerForFile } from "../Layers/index.js";
import { moduleAccess, isPublicEntryImport } from "../Modules/index.js";

export type AnalyzeOptions = {
  /** Restrict the report to this module name or owner path fragment. */
  module?: string;
  /** Include the raw file-level edge list (can be large). */
  files?: boolean;
};

export type ModuleEdge = {
  from: string;
  to: string;
  fromName: string;
  toName: string;
};

export type FileEdge = {
  from: string;
  to: string;
  specifier: string;
  typeOnly: boolean;
  kind: DependencyRecord["kind"];
};

export type Importer = {
  fromFile: string;
  fromLayer: string | null;
  fromModule: string | null;
  toFile: string;
  viaPublicApi: boolean;
  /** True only for permitted imports of implementation files. */
  allowedImplementation?: boolean;
  specifier: string;
  typeOnly: boolean;
};

export type ModuleReport = {
  name: string;
  path: string;
  kind: InventoryModule["kind"];
  hasPublicEntry: boolean;
  imports: string[];
  importedBy: Importer[];
};

export type LayerEdge = {
  from: string;
  to: string;
  count: number;
};

export type RootReport = {
  root: string;
  modules: ModuleReport[];
  moduleEdges: ModuleEdge[];
  moduleCycles: GraphCycle[];
  fileCycles: GraphCycle[];
  layerEdges: LayerEdge[];
  fileEdges?: FileEdge[];
};

export type ProjectReport = {
  rootDir: string;
  configSource: string | null;
  roots: RootReport[];
};

type ReportOptions = GraphOptions & { submodules?: SubmodulePolicy };

export function graphOptionsFrom(rootDir: string, srcRoot: string, config: NormalizedRootConfig) {
  return {
    rootDir,
    srcRoot,
    layers: config.layers,
    submodules: config.submodules,
    layerDirs: config.layerDirs,
    ignore: config.ignore,
    singleFileModules: config.singleFileModules,
    transitModules: config.transitModules,
    publicEntries: config.modules.publicEntries,
    aliasPrefix: config.aliasPrefix,
    aliasRoot: config.aliasRoot,
    layerAliases: config.layerAliases,
    typeEdges: config.cycles.types,
  };
}

function matchesModule(filter: string | undefined, name: string, ownerRoot: string) {
  if (!filter) return true;
  return name === filter || ownerRoot === filter || ownerRoot.endsWith(`/${filter}`);
}

function serializeFileEdge(dependency: DependencyRecord): FileEdge | null {
  if (!dependency.toFile) return null;
  return {
    from: dependency.fromFile,
    to: dependency.toFile,
    specifier: dependency.specifier,
    typeOnly: dependency.typeOnly,
    kind: dependency.kind,
  };
}

function owner(module: InventoryModule) {
  const isSubmodule = module.depth > 0;
  const parentRoot = isSubmodule ? path.posix.dirname(path.posix.dirname(module.ownerRoot)) : undefined;
  return { ownerRoot: module.ownerRoot, parentRoot, isSubmodule };
}

function permitsImplementation(
  from: InventoryModule | undefined,
  to: InventoryModule,
  file: string,
  options: ReportOptions,
) {
  if (!from) return false;
  if (options.transitModules?.includes(to.moduleName)) {
    return (
      file.startsWith(`${to.ownerRoot}/_/`) &&
      to.depth === 0 &&
      from.moduleName === to.moduleName &&
      from.ownerRoot.startsWith(`${to.ownerRoot}/`) &&
      !from.ownerRoot.startsWith(`${to.ownerRoot}/modules/`)
    );
  }
  return moduleAccess(owner(from), owner(to), options.submodules) === "implementation";
}

export function importKind(importer: Importer) {
  return importer.viaPublicApi ? "public" : importer.allowedImplementation ? "implementation" : "deep";
}

/** One FEOD root: module graph, importers from every layer, cycles. */
export function analyzeRoot(options: ReportOptions, extra: AnalyzeOptions = {}): RootReport {
  const rootDir = path.resolve(options.rootDir);
  const srcRoot = toPosix(options.srcRoot);
  const layers = getLayers(srcRoot, options.layerDirs, options.layers);
  const modulesLayer = layers.find(layer => layer.role === "modules");
  const inventory = getInventory(options);
  const moduleGraph = buildModuleGraph(options);
  const fileGraph = buildFileGraph(options);
  const dependencies = listDependencies(options);
  const publicEntries = options.publicEntries ?? [];
  const { byFile, names } = indexOwners(inventory, modulesLayer?.dir ?? "");

  const moduleEdges: ModuleEdge[] = [...moduleGraph.edges.entries()].flatMap(([from, targets]) =>
    [...targets].map(to => ({
      from,
      to,
      fromName: names.get(from) ?? from,
      toName: names.get(to) ?? to,
    })),
  );

  const importsByOwner = new Map<string, Set<string>>();
  for (const edge of moduleEdges) {
    if (!importsByOwner.has(edge.from)) importsByOwner.set(edge.from, new Set());
    importsByOwner.get(edge.from)!.add(edge.toName);
  }

  const importersByOwner = new Map<string, Importer[]>();
  const layerCounts = new Map<string, number>();

  for (const dependency of dependencies) {
    if (!dependency.toFile) continue;
    const fromLayer = layerForFile(dependency.fromFile, layers);
    const toLayer = layerForFile(dependency.toFile, layers);
    if (fromLayer && toLayer && fromLayer.name !== toLayer.name) {
      const key = `${fromLayer.name}\0${toLayer.name}`;
      layerCounts.set(key, (layerCounts.get(key) ?? 0) + 1);
    }
    const to = byFile.get(dependency.toFile);
    const from = byFile.get(dependency.fromFile);
    if (!to || from?.ownerRoot === to.ownerRoot) continue;
    const viaPublicApi = isPublicEntryImport(
      path.join(rootDir, dependency.toFile),
      to.ownerRoot,
      rootDir,
      publicEntries,
    );
    const allowedImplementation = !viaPublicApi && permitsImplementation(from, to, dependency.toFile, options);
    const importer: Importer = {
      fromFile: dependency.fromFile,
      fromLayer: fromLayer?.name ?? null,
      fromModule: from ? (names.get(from.ownerRoot) ?? null) : null,
      toFile: dependency.toFile,
      viaPublicApi,
      ...(allowedImplementation ? { allowedImplementation } : {}),
      specifier: dependency.specifier,
      typeOnly: dependency.typeOnly,
    };
    if (!importersByOwner.has(to.ownerRoot)) importersByOwner.set(to.ownerRoot, []);
    importersByOwner.get(to.ownerRoot)!.push(importer);
  }

  const modules: ModuleReport[] = inventory.modules
    .filter(module => matchesModule(extra.module, names.get(module.ownerRoot) ?? module.moduleName, module.ownerRoot))
    .map(module => ({
      name: names.get(module.ownerRoot) ?? module.moduleName,
      path: module.ownerRoot,
      kind: module.kind,
      hasPublicEntry: module.hasPublicEntry,
      imports: [...(importsByOwner.get(module.ownerRoot) ?? [])].sort(),
      importedBy: (importersByOwner.get(module.ownerRoot) ?? []).sort((a, b) => a.fromFile.localeCompare(b.fromFile)),
    }));

  const filteredOwners = extra.module ? new Set(modules.map(module => module.path)) : null;

  const root: RootReport = {
    root: srcRoot,
    modules,
    moduleEdges: filteredOwners
      ? moduleEdges.filter(edge => filteredOwners.has(edge.from) || filteredOwners.has(edge.to))
      : moduleEdges,
    moduleCycles: moduleGraph.cycles,
    fileCycles: fileGraph.cycles,
    layerEdges: [...layerCounts.entries()]
      .map(([key, count]) => {
        const [from, to] = key.split("\0");
        return { from: from!, to: to!, count };
      })
      .sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to)),
  };

  if (extra.files) {
    const fileEdges = dependencies.map(serializeFileEdge).filter((edge): edge is FileEdge => edge !== null);
    root.fileEdges = extra.module
      ? fileEdges.filter(edge =>
          modules.some(
            module =>
              edge.from === module.path ||
              edge.from.startsWith(`${module.path}/`) ||
              edge.to === module.path ||
              edge.to.startsWith(`${module.path}/`),
          ),
        )
      : fileEdges;
  }

  return root;
}

/** Load the project config and analyze every FEOD root. */
export function analyzeProject(rootDir: string, options: AnalyzeOptions = {}): ProjectReport {
  const loaded = loadFeodConfig({ rootDir });
  const configSource = loaded.filepath ? toPosix(path.relative(loaded.rootDir, loaded.filepath)) : null;
  const configLabel = configSource === "package.json" ? "package.json#feod" : configSource;
  return {
    rootDir: loaded.rootDir,
    configSource: configLabel,
    roots: Object.entries(loaded.config.roots).map(([srcRoot, config]) =>
      analyzeRoot(graphOptionsFrom(loaded.rootDir, srcRoot, config), options),
    ),
  };
}

function formatCycle(cycle: GraphCycle) {
  return cycle.labels.join(" -> ");
}

/** Compact human-readable report: module edges, importers, cycles. */
export function renderAnalyzeText(report: ProjectReport): string {
  const out = [`FEOD analyze: ${report.rootDir}`, `config:  ${report.configSource ?? "defaults (no feod config)"}`];
  for (const root of report.roots) {
    out.push("", `root ${root.root}`);
    if (!root.modules.length) {
      out.push("  modules: none");
    } else {
      out.push(`  modules (${root.modules.length}):`);
      for (const module of root.modules) {
        const imports = module.imports.length ? `  imports: ${module.imports.join(", ")}` : "";
        out.push(`    ${module.name}  ${module.path}${imports}`);
        for (const importer of module.importedBy) {
          const via = importKind(importer);
          const layer = importer.fromLayer ?? "?";
          const fromModule = importer.fromModule ? ` ${importer.fromModule}` : "";
          out.push(`      <- ${importer.fromFile}  [${layer}${fromModule} ${via}]`);
        }
      }
    }
    if (root.moduleEdges.length) {
      out.push("  module edges:");
      for (const edge of root.moduleEdges) out.push(`    ${edge.fromName} -> ${edge.toName}`);
    }
    if (root.layerEdges.length) {
      out.push("  layer edges:");
      for (const edge of root.layerEdges) out.push(`    ${edge.from} -> ${edge.to}  ${edge.count}`);
    }
    out.push(
      root.moduleCycles.length
        ? `  module cycles: ${root.moduleCycles.map(formatCycle).join("; ")}`
        : "  module cycles: none",
    );
    out.push(
      root.fileCycles.length ? `  file cycles: ${root.fileCycles.map(formatCycle).join("; ")}` : "  file cycles: none",
    );
  }
  return `${out.join("\n")}\n`;
}
