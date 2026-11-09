import {
  getModuleContext,
  formatModuleName,
  isPublicEntryImport,
  isPublicModuleImport,
  type ModuleContext,
} from "@o-feod/analyzer";
import type { SubmodulePolicy } from "@o-feod/config";

export type { SubmodulePolicy, ModuleContext };
export { getModuleContext, formatModuleName, isPublicEntryImport, isPublicModuleImport };

export const submodulePolicySchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    visibility: { enum: ["public", "parent-only"], default: "public" },
    parentImports: { enum: ["public", "implementation"], default: "public" },
    childImportsParent: { enum: ["public", "implementation"], default: "implementation" },
  },
};

export const publicEntriesSchema = {
  type: "array",
  uniqueItems: true,
  items: { type: "string", minLength: 1, pattern: "^(?!\\.{1,2}$)[^/\\\\*?\\[\\]{}]+$" },
};

/** Access between nearest owners; transit modules retain their separate policy. */
export function moduleAccess(from: ModuleContext | null, to: ModuleContext, policy: SubmodulePolicy = {}) {
  if (from?.ownerRoot === to.ownerRoot) return "implementation";
  const parentToChild = from !== null && from.ownerRoot === to.parentRoot;
  const childToParent = from !== null && from.parentRoot === to.ownerRoot;
  if (policy.visibility === "parent-only" && to.isSubmodule && !parentToChild && !childToParent) return "forbidden";
  if (
    (parentToChild && policy.parentImports === "implementation") ||
    (childToParent && (policy.childImportsParent ?? "implementation") === "implementation")
  )
    return "implementation";
  return "public";
}

type TransitType = "submodule" | "private";

export type TransitInfo = {
  moduleName: string;
  type: TransitType;
  submoduleName?: string;
  submoduleRoot?: string;
  privateRoot?: string;
};

export function getTransitModuleInfo(
  relativePath: string,
  modulesDir: string,
  transitModules: Set<string>,
): TransitInfo | null {
  if (!transitModules.size) return null;
  if (!relativePath.startsWith(`${modulesDir}/`)) return null;
  const rest = relativePath.slice(modulesDir.length + 1);
  if (!rest) return null;
  const parts = rest.split("/");
  const moduleName = parts[0];
  if (!moduleName || !transitModules.has(moduleName)) return null;
  const second = parts[1];
  if (!second || second === "modules") return null;
  if (second === "_") {
    return {
      moduleName,
      type: "private",
      privateRoot: `${modulesDir}/${moduleName}/_`,
    };
  }
  return {
    moduleName,
    type: "submodule",
    submoduleName: second,
    submoduleRoot: `${modulesDir}/${moduleName}/${second}`,
  };
}

export function isPublicTransitSubmoduleImport(
  resolvedPath: string,
  target: TransitInfo,
  rootDir: string,
  entries?: readonly string[],
) {
  return Boolean(target.submoduleRoot && isPublicEntryImport(resolvedPath, target.submoduleRoot, rootDir, entries));
}
