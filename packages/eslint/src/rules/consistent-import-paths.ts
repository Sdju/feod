import path from "node:path";
import type { Rule } from "eslint";

import {
  getFilename,
  getLayerAliases,
  getLayerDirs,
  getLayers,
  getModuleContext,
  getTransitModuleInfo,
  importListeners,
  layerSetSchema,
  resolveImport,
  rootForPath,
  type LayerAliases,
  type LayerDirs,
  type ResolveOptions,
} from "../modules/Architecture/index.js";
import { createIgnoreMatcher } from "../common/ignore.js";
import { createPathMemoizer } from "../common/cache.js";
import type { LayerSet } from "../modules/Layers/index.js";

type Options = {
  rootDir?: string;
  srcRoot?: string;
  aliasPrefix?: string;
  aliasRoot?: string;
  layerDirs?: LayerDirs;
  layerAliases?: LayerAliases;
  layers?: LayerSet;
  transitModules?: string[];
  singleFileModules?: boolean;
  ignore?: string | string[];
  roots?: Record<string, Options>;
};

type Location = {
  root: string;
  layer: string;
  role?: string;
  owner: string;
};

type SourceNode = Rule.Node & {
  parent?: { type?: string };
};

function toPosix(value: string) {
  return value.replace(/\\/g, "/");
}

function inside(rootDir: string, filename: string) {
  const relative = path.relative(rootDir, filename);
  if (relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) return null;
  return relative;
}

function normalizeFilename(filename: string, rootDir: string) {
  if (!filename || filename.startsWith("<")) return null;
  return path.isAbsolute(filename) ? filename : path.resolve(rootDir, filename);
}

function getLayerForPath(filename: string, rootDir: string, layers: ReturnType<typeof getLayers>) {
  const relative = toPosix(path.relative(rootDir, filename));
  return layers.find(layer => {
    const dir = toPosix(layer.dir).replace(/\/$/, "");
    return relative === dir || relative.startsWith(`${dir}/`);
  });
}

function isRelativeSpecifier(source: string) {
  return source.startsWith(".");
}

function isAbsoluteSpecifier(source: string) {
  return !isRelativeSpecifier(source) && !path.isAbsolute(source) && !path.win32.isAbsolute(source);
}

const rule: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    fixable: "code",
    docs: {
      description: "Require relative imports inside entities and absolute imports between them",
    },
    schema: [
      {
        type: "object",
        properties: {
          rootDir: { type: "string" },
          srcRoot: { type: "string" },
          aliasPrefix: { type: "string" },
          aliasRoot: { type: "string" },
          layerDirs: {
            type: "object",
            properties: {
              app: { type: "string" },
              pages: { type: "string" },
              modules: { type: "string" },
              common: { type: "string" },
              global: { type: "string" },
            },
            additionalProperties: false,
          },
          layerAliases: {
            type: "object",
            additionalProperties: { type: "string" },
          },
          layers: layerSetSchema,
          transitModules: { type: "array", items: { type: "string" } },
          singleFileModules: { type: "boolean" },
          ignore: {
            oneOf: [{ type: "string" }, { type: "array", items: { type: "string" } }],
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      relativeImport: "FEOD: imports within the same {{entity}} must use a relative path.",
      absoluteImport: "FEOD: imports between layers or modules must use an absolute path or alias.",
    },
  },
  create(context) {
    const options = (context.options[0] || {}) as Options;
    const rootDir = path.resolve(options.rootDir || process.cwd());
    const srcRoot = options.srcRoot || "src";
    const aliasRoot = options.aliasRoot || srcRoot;
    const aliasPrefix = options.aliasPrefix || "@";
    const layerDirs = getLayerDirs(srcRoot, options.layerDirs, options.layers);
    const layerAliases = getLayerAliases(layerDirs, options.layerAliases);
    const filename = normalizeFilename(getFilename(context), rootDir);
    const isIgnored = createIgnoreMatcher(options.ignore, rootDir);
    const resolveOptions: ResolveOptions = {
      rootDir,
      srcRoot,
      aliasRoot,
      aliasPrefix,
      layerAliases,
      crossRoot: true,
    };
    const locationCache = createPathMemoizer(file => locate(file, options));

    function locate(file: string, scoped: Options): Location | null {
      const root = scoped.roots ? rootForPath(file, rootDir, scoped.roots) : undefined;
      const selected = root ? scoped.roots![root] : scoped;
      const selectedSrcRoot = selected.srcRoot || "src";
      const selectedLayers = getLayers(selectedSrcRoot, selected.layerDirs, selected.layers);
      const layer = getLayerForPath(file, rootDir, selectedLayers);
      if (!layer) return null;
      let owner = layer.name;
      if (layer.role === "modules") {
        const dirs = getLayerDirs(selectedSrcRoot, selected.layerDirs, selected.layers);
        const relative = toPosix(path.relative(rootDir, file));
        const transit = getTransitModuleInfo(relative, dirs.modules, new Set(selected.transitModules ?? []));
        const module = getModuleContext(file, rootDir, dirs.modules, Boolean(selected.singleFileModules));
        owner = transit?.submoduleRoot ?? transit?.privateRoot ?? module?.ownerRoot ?? owner;
      }
      return { root: root ?? "", layer: layer.name, role: layer.role, owner };
    }

    function sameEntity(from: Location, to: Location) {
      return from.root === to.root && from.layer === to.layer && (from.role !== "modules" || from.owner === to.owner);
    }

    function requestedTarget(source: string, resolved: string, suffix: string) {
      const bare = source.slice(0, source.length - suffix.length);
      const actualExtension = path.extname(resolved);
      const requestedExtension = path.posix.extname(toPosix(bare));
      let target = resolved;
      if (actualExtension && !requestedExtension) target = resolved.slice(0, -actualExtension.length);
      else if (actualExtension && requestedExtension && requestedExtension !== actualExtension)
        target = resolved.slice(0, -actualExtension.length) + requestedExtension;
      const directoryIndex = path.parse(target).name === "index" && path.posix.parse(toPosix(bare)).name !== "index";
      return { target, directoryIndex };
    }

    function replacement(
      source: string,
      resolution: Extract<ReturnType<typeof resolveImport>, { status: "resolved" }>,
      relative: boolean,
    ) {
      const suffix = `${resolution.query ?? ""}${resolution.hash ?? ""}`;
      const { target, directoryIndex } = requestedTarget(source, resolution.canonical, suffix);
      const candidates: string[] = [];
      if (relative) {
        const value = toPosix(path.relative(path.dirname(filename!), target));
        candidates.push(`${value.startsWith(".") ? value : `./${value}`}${suffix}`);
      } else {
        const aliases = [...Object.entries(layerAliases), [aliasPrefix, aliasRoot] as const].sort(
          ([, left], [, right]) => right.length - left.length,
        );
        for (const [alias, directory] of aliases) {
          const absoluteDirectory = path.resolve(rootDir, directory);
          let targetRelative = inside(absoluteDirectory, target);
          if (targetRelative === null) continue;
          if (directoryIndex) {
            targetRelative = path.dirname(targetRelative);
            if (targetRelative === ".") targetRelative = "";
          }
          const tail = toPosix(targetRelative);
          candidates.push(
            `${alias === aliasPrefix ? `${alias}/` : alias}${tail ? `${alias === aliasPrefix ? "" : "/"}${tail}` : ""}${suffix}`,
          );
        }
      }
      return candidates.find(candidate => {
        if (candidate === source) return false;
        const result = resolveImport(candidate, context, filename!, resolveOptions);
        return result.status === "resolved" && result.canonical === resolution.canonical;
      });
    }

    if (!filename || isIgnored(filename) || !locationCache.get(filename)) return {};

    function validateImport(node: unknown, source: string) {
      const sourceNode = node as SourceNode;
      if (sourceNode.parent?.type === "NewExpression") return;
      const resolution = resolveImport(source, context, filename!, resolveOptions);
      const resolved =
        resolution.status === "resolved"
          ? resolution.canonical
          : resolution.status === "unresolved"
            ? resolution.candidate
            : undefined;
      if (!resolved || isIgnored(resolved)) return;
      const from = locationCache.get(filename!);
      const to = locate(resolved, options);
      if (!from || !to) return;
      const relative = sameEntity(from, to);
      if (relative ? isRelativeSpecifier(source) : isAbsoluteSpecifier(source)) return;
      const messageId = relative ? "relativeImport" : "absoluteImport";
      const fixed = resolution.status === "resolved" ? replacement(source, resolution, relative) : undefined;
      context.report({
        node: sourceNode,
        messageId,
        data: { entity: from.role === "modules" ? "module" : "layer" },
        ...(fixed
          ? {
              fix: fixer => {
                const text = context.sourceCode.getText(sourceNode);
                const quote = text.startsWith("`") ? "`" : text.startsWith('"') ? '"' : "'";
                return fixer.replaceText(sourceNode, `${quote}${fixed}${quote}`);
              },
            }
          : {}),
      });
    }

    return importListeners(context, validateImport);
  },
};

export default rule;
