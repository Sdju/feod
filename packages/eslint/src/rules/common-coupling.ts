import { createIgnoreMatcher } from "../common/ignore.js";
import path from "node:path";
import type { Rule } from "eslint";

import {
  analyzeCommonCoupling,
  commonCouplingSchema,
  getFilename,
  getLayers,
  layerSetSchema,
  reportInventoryOnce,
  type CommonCouplingPolicy,
  type LayerDirs,
} from "../modules/Architecture/index.js";

import type { LayerSet } from "../modules/Layers/index.js";

type Options = {
  enabled?: boolean;
  commonCoupling?: CommonCouplingPolicy;
  rootDir?: string;
  srcRoot?: string;
  ignore?: string | string[];
  layers?: LayerSet;
  layerDirs?: LayerDirs;
  aliasPrefix?: string;
  aliasRoot?: string;
  layerAliases?: Record<string, string>;
  singleFileModules?: boolean;
  transitModules?: string[];
};

function toPosix(value: string) {
  return value.replace(/\\/g, "/");
}

const rule: Rule.RuleModule = {
  meta: {
    type: "problem",
    docs: { description: "Limit internal dependency coupling inside the common layer" },
    schema: [
      {
        type: "object",
        additionalProperties: false,
        properties: {
          enabled: { type: "boolean" },
          commonCoupling: commonCouplingSchema,
          rootDir: { type: "string" },
          srcRoot: { type: "string" },
          ignore: { oneOf: [{ type: "string" }, { type: "array", items: { type: "string" } }] },
          layers: layerSetSchema,
          layerDirs: {
            type: "object",
            additionalProperties: false,
            properties: {
              app: { type: "string" },
              pages: { type: "string" },
              modules: { type: "string" },
              common: { type: "string" },
              global: { type: "string" },
            },
          },
          aliasPrefix: { type: "string" },
          aliasRoot: { type: "string" },
          layerAliases: { type: "object", additionalProperties: { type: "string" } },
          singleFileModules: { type: "boolean" },
          transitModules: { type: "array", items: { type: "string" } },
        },
      },
    ],
    messages: {
      commonFanOut:
        "FEOD: common element '{{file}}' imports {{count}} common elements, over maxFanOut={{max}}. Extract the coupled group into a module.",
      commonFanIn:
        "FEOD: common element '{{file}}' is imported by {{count}} common elements, over maxFanIn={{max}}. Extract the coupled group into a module.",
      commonComponentSize:
        "FEOD: common dependency group ({{files}}) has {{count}} elements, over maxComponentSize={{max}}. Extract the group into a module.",
      commonComponentEdges:
        "FEOD: common dependency group ({{files}}) has {{count}} internal edges, over maxComponentEdges={{max}}. Extract the group into a module.",
    },
  },
  create(context) {
    const options = (context.options[0] ?? {}) as Options;
    if (options.enabled === false || !options.commonCoupling) return {};
    const filename = getFilename(context);
    if (!filename || filename.startsWith("<")) return {};
    const rootDir = path.resolve(options.rootDir ?? process.cwd());
    const absolute = path.resolve(rootDir, filename);
    if (createIgnoreMatcher(options.ignore, rootDir)(absolute)) return {};

    const srcRoot = options.srcRoot ?? "src";
    const common = getLayers(srcRoot, options.layerDirs, options.layers).find(layer => layer.role === "common");
    if (!common) return {};
    const relative = toPosix(path.relative(rootDir, absolute));
    if (relative !== common.dir && !relative.startsWith(`${common.dir}/`)) return {};

    const analysis = analyzeCommonCoupling({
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
    const policy = options.commonCoupling;
    const current = analysis.nodes.find(node => node.file === relative);
    const components = analysis.components.filter(component => component.files.includes(relative));

    return {
      Program(node) {
        if (current) {
          if (policy.maxFanOut !== undefined && current.fanOut > policy.maxFanOut) {
            context.report({
              node,
              messageId: "commonFanOut",
              data: {
                file: relative,
                count: String(current.fanOut),
                max: String(policy.maxFanOut),
              },
            });
          }
          if (policy.maxFanIn !== undefined && current.fanIn > policy.maxFanIn) {
            context.report({
              node,
              messageId: "commonFanIn",
              data: {
                file: relative,
                count: String(current.fanIn),
                max: String(policy.maxFanIn),
              },
            });
          }
        }
        for (const component of components) {
          const files = component.files.join(", ");
          if (policy.maxComponentSize !== undefined && component.files.length > policy.maxComponentSize) {
            reportInventoryOnce(
              `common-coupling:component-size:${rootDir}:${srcRoot}:${component.files.join("\0")}:${policy.maxComponentSize}`,
              () => {
                context.report({
                  node,
                  messageId: "commonComponentSize",
                  data: {
                    files,
                    count: String(component.files.length),
                    max: String(policy.maxComponentSize),
                  },
                });
              },
            );
          }
          if (policy.maxComponentEdges !== undefined && component.edges > policy.maxComponentEdges) {
            reportInventoryOnce(
              `common-coupling:component-edges:${rootDir}:${srcRoot}:${component.files.join("\0")}:${policy.maxComponentEdges}`,
              () => {
                context.report({
                  node,
                  messageId: "commonComponentEdges",
                  data: {
                    files,
                    count: String(component.edges),
                    max: String(policy.maxComponentEdges),
                  },
                });
              },
            );
          }
        }
      },
    };
  },
};

export default rule;
