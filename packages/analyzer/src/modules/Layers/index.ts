import path from "node:path";

import { frontendLayers, type LayerAliases, type LayerDirs, type LayerRole, type LayerSet } from "@o-feod/config";

export type { LayerAliases, LayerDirs, LayerSet };

export type Layer = { name: string; dir: string; imports: readonly string[]; role?: LayerRole };

const DEFAULT_LAYER_DIRS: Required<LayerDirs> = {
  app: "app",
  pages: "pages",
  modules: "modules",
  common: "common",
  global: "global",
};

export function getLayers(srcRoot: string, overrides?: LayerDirs, definitions: LayerSet = frontendLayers): Layer[] {
  return Object.entries(definitions)
    .map(([name, definition]) => ({
      name,
      role: definition.role,
      imports: definition.imports,
      dir: path.posix.join(srcRoot, (definition.role && overrides?.[definition.role]) ?? definition.dir ?? name),
    }))
    .sort((a, b) => b.dir.length - a.dir.length);
}

export function getLayerDirs(srcRoot: string, overrides?: LayerDirs, definitions: LayerSet = frontendLayers) {
  const dirs = { ...DEFAULT_LAYER_DIRS, ...overrides };
  for (const [name, definition] of Object.entries(definitions)) {
    if (definition.role) dirs[definition.role] = overrides?.[definition.role] ?? definition.dir ?? name;
  }
  return {
    app: path.posix.join(srcRoot, dirs.app),
    pages: path.posix.join(srcRoot, dirs.pages),
    modules: path.posix.join(srcRoot, dirs.modules),
    common: path.posix.join(srcRoot, dirs.common),
    global: path.posix.join(srcRoot, dirs.global),
  };
}

export function getLayerAliases(layerDirs: ReturnType<typeof getLayerDirs>, overrides?: LayerAliases) {
  const defaults: LayerAliases = {
    "@app": layerDirs.app,
    "@pages": layerDirs.pages,
    "@modules": layerDirs.modules,
    "@common": layerDirs.common,
    "@global": layerDirs.global,
  };
  return { ...defaults, ...overrides };
}

export function layerForFile(file: string, layers: readonly Layer[]): Layer | null {
  return layers.find(layer => file === layer.dir || file.startsWith(`${layer.dir}/`)) ?? null;
}
