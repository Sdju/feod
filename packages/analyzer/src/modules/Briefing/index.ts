import fs from "node:fs";
import path from "node:path";

import { loadFeodConfig, type NormalizedRootConfig } from "@o-feod/config";

import { createIgnoreMatcher } from "../../common/ignore.js";
import { isSourceFile, toPosix } from "../../common/path.js";
import { getInventory, type InventoryModule } from "../Inventory/index.js";
import { getLayers } from "../Layers/index.js";
import { profileLayers, readProfile, type ProfileInfo } from "../Profile/index.js";
import {
  analyzeRoot,
  graphOptionsFrom,
  importKind,
  type Importer,
  type LayerEdge,
  type ModuleEdge,
  type RootReport,
} from "../Report/index.js";

export type { ProfileInfo };

export type MapOptions = {
  /** Restrict the brief to this module and include its importer files. */
  module?: string;
};

export type Finding = { severity: "error" | "warn" | "info"; code: string; message: string };

export type LayerBrief = {
  name: string;
  role: string | null;
  dir: string;
  exists: boolean;
  imports: string[];
};

export type ImporterLayers = { layer: string; count: number };

export type ModuleBrief = {
  name: string;
  path: string;
  kind: InventoryModule["kind"];
  entry: string | null;
  transit: boolean;
  submodules: string[];
  hasPages: boolean;
  hasPublicEntry: boolean;
  files: number;
  imports: string[];
  importedBy: {
    count: number;
    deep: number;
    layers: ImporterLayers[];
    files?: Importer[];
  };
};

export type RootBrief = {
  root: string;
  exists: boolean;
  aliasPrefix: string;
  aliasRoot: string;
  layers: LayerBrief[];
  modules: ModuleBrief[];
  moduleEdges: ModuleEdge[];
  moduleCycles: RootReport["moduleCycles"];
  fileCycles: RootReport["fileCycles"];
  layerEdges: LayerEdge[];
  uncovered: string[];
  flags: { modulePages: boolean; singleFileModules: boolean; transitModules: string[] };
};

export type BriefSummary = {
  modules: number;
  moduleEdges: number;
  importers: number;
  deepImports: number;
  moduleCycles: number;
  fileCycles: number;
};

export type ProjectBrief = {
  rootDir: string;
  configSource: string | null;
  profile: ProfileInfo | null;
  summary: BriefSummary;
  roots: RootBrief[];
  findings: Finding[];
};

const ENTRY_NAMES = [
  "index.ts",
  "index.tsx",
  "index.js",
  "index.jsx",
  "index.mjs",
  "index.mts",
  "index.vue",
  "index.svelte",
];

const REQUIRED_ROLES = new Set(["modules"]);

function isDirectory(target: string) {
  return fs.existsSync(target) && fs.statSync(target).isDirectory();
}

function isFile(target: string) {
  return fs.existsSync(target) && fs.statSync(target).isFile();
}

function findEntry(dir: string, publicEntries: readonly string[]): string | null {
  for (const name of [...publicEntries, ...ENTRY_NAMES]) {
    if (isFile(path.join(dir, name))) return name;
  }
  return null;
}

function entryName(module: InventoryModule, rootDir: string, publicEntries: readonly string[]): string | null {
  if (module.kind === "single-file") return path.posix.basename(module.ownerRoot);
  const direct = new Set(
    module.files.filter(file => path.posix.dirname(file) === module.ownerRoot).map(file => path.posix.basename(file)),
  );
  for (const name of [...publicEntries, ...ENTRY_NAMES]) {
    if (direct.has(name)) return name;
  }
  for (const name of direct) {
    if (name === "index" || name.startsWith("index.")) return name;
  }
  return findEntry(path.join(rootDir, module.ownerRoot), publicEntries);
}

function layerTop(srcRoot: string, layerDir: string) {
  const rel =
    layerDir === srcRoot ? "" : layerDir.startsWith(`${srcRoot}/`) ? layerDir.slice(srcRoot.length + 1) : layerDir;
  return rel.split("/")[0] ?? "";
}

function listUncovered(
  rootDir: string,
  srcRoot: string,
  layers: readonly LayerBrief[],
  isIgnored: (file: string) => boolean,
): string[] {
  const rootPath = path.join(rootDir, srcRoot);
  if (!isDirectory(rootPath)) return [];
  const layerRoots = new Set(layers.map(layer => layerTop(srcRoot, layer.dir)).filter(Boolean));
  return fs
    .readdirSync(rootPath)
    .filter(entry => !layerRoots.has(entry) && !isIgnored(path.join(rootPath, entry)))
    .sort();
}

function submoduleNames(ownerRoot: string, inventory: readonly InventoryModule[]): string[] {
  const prefix = `${ownerRoot}/modules/`;
  const names = new Set<string>();
  for (const module of inventory) {
    if (module.kind === "transit-submodule" && path.posix.dirname(module.ownerRoot) === ownerRoot) {
      names.add(path.posix.basename(module.ownerRoot));
    }
    if (!module.ownerRoot.startsWith(prefix)) continue;
    const rest = module.ownerRoot.slice(prefix.length);
    const child = rest.split("/")[0];
    if (child) names.add(child);
  }
  return [...names].sort();
}

function uniqueImporters(importers: readonly Importer[]): Importer[] {
  const seen = new Map<string, Importer>();
  for (const importer of importers) {
    const key = `${importer.fromFile}\0${importer.toFile}`;
    const existing = seen.get(key);
    if (!existing || (existing.typeOnly && !importer.typeOnly)) seen.set(key, importer);
  }
  return [...seen.values()].sort((a, b) => a.fromFile.localeCompare(b.fromFile));
}

function importerLayers(importers: readonly Importer[]): ImporterLayers[] {
  const counts = new Map<string, number>();
  for (const importer of importers) {
    const layer = importer.fromLayer ?? "?";
    counts.set(layer, (counts.get(layer) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([layer, count]) => ({ layer, count }))
    .sort((a, b) => a.layer.localeCompare(b.layer));
}

function extraFileModules(
  rootDir: string,
  modulesDir: string,
  known: ReadonlySet<string>,
  allowSingleFile: boolean,
  isIgnored: (file: string) => boolean,
): ModuleBrief[] {
  if (allowSingleFile) return [];
  const dir = path.join(rootDir, modulesDir);
  if (!isDirectory(dir)) return [];
  return fs
    .readdirSync(dir)
    .sort()
    .flatMap(name => {
      const ownerRoot = `${modulesDir}/${name}`;
      if (known.has(ownerRoot) || !isSourceFile(name)) return [];
      const full = path.join(dir, name);
      if (isIgnored(full) || !isFile(full)) return [];
      return [
        {
          name: path.posix.parse(name).name,
          path: ownerRoot,
          kind: "single-file" as const,
          entry: name,
          transit: false,
          submodules: [],
          hasPages: false,
          hasPublicEntry: true,
          files: 1,
          imports: [],
          importedBy: { count: 0, deep: 0, layers: [] },
        },
      ];
    });
}

function briefModule(
  module: InventoryModule,
  analyzed: { name: string; imports: string[]; importedBy: Importer[] } | undefined,
  inventory: readonly InventoryModule[],
  options: {
    rootDir: string;
    publicEntries?: readonly string[];
    transitModules?: string[];
  },
  extra: MapOptions,
): ModuleBrief {
  const rootDir = path.resolve(options.rootDir);
  const publicEntries = options.publicEntries ?? [];
  const transitTop = (options.transitModules ?? []).includes(module.names[0] ?? module.moduleName);
  const importers = uniqueImporters(analyzed?.importedBy ?? []);
  const importedBy: ModuleBrief["importedBy"] = {
    count: importers.length,
    deep: importers.filter(item => importKind(item) === "deep").length,
    layers: importerLayers(importers),
  };
  if (extra.module) importedBy.files = importers;
  return {
    name: analyzed?.name ?? module.names.join("/") ?? module.moduleName,
    path: module.ownerRoot,
    kind: module.kind,
    entry: entryName(module, rootDir, publicEntries),
    transit: module.kind === "transit-submodule" || (module.depth === 0 && transitTop),
    submodules: submoduleNames(module.ownerRoot, inventory),
    hasPages: isDirectory(path.join(rootDir, module.ownerRoot, "pages")),
    hasPublicEntry: module.hasPublicEntry,
    files: module.files.length,
    imports: analyzed?.imports ?? [],
    importedBy,
  };
}

function briefRoot(
  options: ReturnType<typeof graphOptionsFrom>,
  config: NormalizedRootConfig,
  extra: MapOptions,
): RootBrief {
  const rootDir = path.resolve(options.rootDir);
  const srcRoot = toPosix(options.srcRoot);
  const isIgnored = createIgnoreMatcher(options.ignore, rootDir);
  const report = analyzeRoot(options, extra);
  const inventory = getInventory(options);
  const resolved = getLayers(srcRoot, options.layerDirs, options.layers);
  const layers: LayerBrief[] = Object.keys(config.layers).map(name => {
    const found = resolved.find(layer => layer.name === name);
    const dir = found?.dir ?? path.posix.join(srcRoot, name);
    return {
      name,
      role: found?.role ?? config.layers[name]?.role ?? null,
      dir,
      exists: isDirectory(path.join(rootDir, dir)),
      imports: [...(found?.imports ?? config.layers[name]?.imports ?? [])],
    };
  });
  const analyzedByPath = new Map(report.modules.map(module => [module.path, module]));
  const known = new Set(inventory.modules.map(module => module.ownerRoot));
  const modulesLayer = layers.find(layer => layer.role === "modules");
  const fromInventory = inventory.modules
    .filter(module => !extra.module || analyzedByPath.has(module.ownerRoot))
    .map(module => briefModule(module, analyzedByPath.get(module.ownerRoot), inventory.modules, options, extra));
  const extras = modulesLayer
    ? extraFileModules(rootDir, modulesLayer.dir, known, options.singleFileModules ?? false, isIgnored).filter(
        module => !extra.module || module.name === extra.module || module.path.endsWith(`/${extra.module}`),
      )
    : [];

  return {
    root: srcRoot,
    exists: isDirectory(path.join(rootDir, srcRoot)),
    aliasPrefix: config.aliasPrefix,
    aliasRoot: config.aliasRoot,
    layers,
    modules: [...fromInventory, ...extras].sort((a, b) => a.path.localeCompare(b.path)),
    moduleEdges: report.moduleEdges,
    moduleCycles: report.moduleCycles,
    fileCycles: report.fileCycles,
    layerEdges: report.layerEdges,
    uncovered: listUncovered(rootDir, srcRoot, layers, isIgnored),
    flags: {
      modulePages: config.modulePages,
      singleFileModules: config.singleFileModules,
      transitModules: [...config.transitModules],
    },
  };
}

function summarize(roots: readonly RootBrief[]): BriefSummary {
  return {
    modules: roots.reduce((sum, root) => sum + root.modules.length, 0),
    moduleEdges: roots.reduce((sum, root) => sum + root.moduleEdges.length, 0),
    importers: roots.reduce(
      (sum, root) => sum + root.modules.reduce((count, module) => count + module.importedBy.count, 0),
      0,
    ),
    deepImports: roots.reduce(
      (sum, root) => sum + root.modules.reduce((count, module) => count + module.importedBy.deep, 0),
      0,
    ),
    moduleCycles: roots.reduce((sum, root) => sum + root.moduleCycles.length, 0),
    fileCycles: roots.reduce((sum, root) => sum + root.fileCycles.length, 0),
  };
}

type FindingsContext = {
  roots: RootBrief[];
  profile: ProfileInfo | null;
  configSource: string | null;
};

/** Drift between config, disk and profile. Never lints imports: that is the plugins' job. */
export function collectMapFindings({ roots, profile, configSource }: FindingsContext): Finding[] {
  const findings: Finding[] = [];
  const add = (severity: Finding["severity"], code: string, message: string) =>
    findings.push({ severity, code, message });

  if (!profile)
    add(
      "info",
      "profile-missing",
      "no feod.profile.md: skill defaults apply (base modification); run the skill's init flow to lock a profile",
    );
  if (!configSource)
    add(
      "info",
      "config-defaults",
      "no feod config: built-in defaults are used (srcRoot 'src', layers app/pages/modules/common/global)",
    );

  for (const root of roots) {
    if (!root.exists) {
      add("error", "root-missing", `root '${root.root}' does not exist`);
      continue;
    }
    for (const layer of root.layers) {
      if (layer.exists) continue;
      const severity = layer.role && REQUIRED_ROLES.has(layer.role) ? "warn" : "info";
      add(severity, "layer-missing", `${root.root}: layer '${layer.name}' has no directory '${layer.dir}'`);
    }
    for (const module of root.modules) {
      if (module.kind === "directory" && !module.entry && !module.transit) {
        add("warn", "module-no-entry", `${module.path}: no public entry (index file)`);
      }
      if (module.kind === "single-file" && !root.flags.singleFileModules) {
        add("warn", "single-file-module", `${module.path}: single-file module but singleFileModules is off`);
      }
    }
    for (const entry of root.uncovered) {
      add("warn", "uncovered", `${root.root}/${entry}: belongs to no layer`);
    }
  }

  const listed = profileLayers(profile);
  if (listed && roots[0]) {
    const actual = roots[0].layers.map(layer => layer.dir.split("/").pop()!);
    const missing = listed.filter(name => !actual.includes(name));
    const extra = actual.filter(name => !listed.includes(name));
    if (missing.length || extra.length) {
      add(
        "warn",
        "profile-layers",
        `profile layers differ from config: ${[
          missing.length ? `not in config: ${missing.join(", ")}` : "",
          extra.length ? `not in profile: ${extra.join(", ")}` : "",
        ]
          .filter(Boolean)
          .join("; ")}`,
      );
    }
  }
  return findings;
}

function commonIndexFinding(rootDir: string, roots: readonly RootBrief[], profile: ProfileInfo | null): Finding[] {
  const findings: Finding[] = [];
  for (const root of roots) {
    const common = root.layers.find(layer => layer.role === "common");
    if (!common?.exists) continue;
    if (!findEntry(path.join(rootDir, common.dir), [])) continue;
    if (profile?.values["common.allowIndex"] === "true") continue;
    findings.push({
      severity: "warn",
      code: "common-index",
      message: `${root.root}/${common.dir}: index file in common (profile allowIndex is not true)`,
    });
  }
  return findings;
}

/** Compact project map: layers, module cards with importer counts, edges, cycles, drift. */
export function mapProject(rootDir: string, options: MapOptions = {}): ProjectBrief {
  const loaded = loadFeodConfig({ rootDir });
  const configSource = loaded.filepath ? toPosix(path.relative(loaded.rootDir, loaded.filepath)) : null;
  const configLabel = configSource === "package.json" ? "package.json#feod" : configSource;
  const profile = readProfile(loaded.rootDir);
  const roots = Object.entries(loaded.config.roots).map(([srcRoot, config]) =>
    briefRoot(graphOptionsFrom(loaded.rootDir, srcRoot, config), config, options),
  );
  const findings = [
    ...collectMapFindings({ roots, profile, configSource: configLabel }),
    ...commonIndexFinding(loaded.rootDir, roots, profile),
  ];
  return {
    rootDir: loaded.rootDir,
    configSource: configLabel,
    profile,
    summary: summarize(roots),
    roots,
    findings,
  };
}

function formatCycle(cycle: RootReport["moduleCycles"][number]) {
  return cycle.labels.join(" -> ");
}

function formatImportedBy(module: ModuleBrief) {
  if (!module.importedBy.count) return "importedBy: 0";
  const layers = module.importedBy.layers.map(item => `${item.layer} ${item.count}`).join(", ");
  const deep = module.importedBy.deep ? `, ${module.importedBy.deep} deep` : "";
  return `importedBy: ${module.importedBy.count} (${layers}${deep})`;
}

/** Compact human-readable briefing: structure, counts, edges, findings. */
export function renderMapText(brief: ProjectBrief): string {
  const out = [`FEOD map: ${brief.rootDir}`, `config:  ${brief.configSource ?? "defaults (no feod config)"}`];
  if (brief.profile) {
    const values = Object.entries(brief.profile.values)
      .map(([key, value]) => `${key}=${value}`)
      .join(", ");
    out.push(`profile: ${brief.profile.path}${values ? ` (${values})` : ""}`);
  } else {
    out.push("profile: none");
  }
  const s = brief.summary;
  out.push(
    `summary: ${s.modules} modules, ${s.moduleEdges} edges, ${s.importers} importers, ${s.deepImports} deep, ${s.moduleCycles} module cycles, ${s.fileCycles} file cycles`,
  );

  for (const root of brief.roots) {
    out.push(
      "",
      `root ${root.root}  (alias ${root.aliasPrefix} -> ${root.aliasRoot})${root.exists ? "" : "  MISSING"}`,
    );
    for (const layer of root.layers) {
      const role = layer.role && layer.role !== layer.name ? ` [${layer.role}]` : "";
      const imports = layer.imports.length ? `  imports: ${layer.imports.join(", ")}` : "  imports: none";
      out.push(`  ${layer.exists ? "+" : " "} ${layer.name}${role}  ${layer.dir}/${imports}`);
    }
    if (!root.modules.length) {
      out.push("  modules: none");
    } else {
      out.push(`  modules (${root.modules.length}):`);
      for (const module of root.modules) {
        const notes = [
          module.kind === "single-file"
            ? "single-file"
            : (module.entry ?? (module.transit && module.kind === "directory" ? "" : "NO ENTRY")),
          module.transit ? "transit" : "",
          module.submodules.length ? `submodules: ${module.submodules.join(", ")}` : "",
          module.hasPages ? "pages" : "",
          module.imports.length ? `imports: ${module.imports.join(", ")}` : "",
          formatImportedBy(module),
        ].filter(Boolean);
        out.push(`    ${module.name}  ${notes.join("  ")}`);
        for (const importer of module.importedBy.files ?? []) {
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

  if (brief.findings.length) {
    const mark = { error: "x", warn: "!", info: "-" } as const;
    out.push("", "findings:");
    for (const finding of brief.findings) out.push(`  ${mark[finding.severity]} ${finding.code}: ${finding.message}`);
  } else {
    out.push("", "findings: none");
  }
  return `${out.join("\n")}\n`;
}
