import resolverModule from "eslint-module-utils/resolve";
import { builtinModules } from "node:module";
import fs from "node:fs";
import path from "node:path";
import type { Rule } from "eslint";
import {
  isMissingLocalImport,
  resolveExistingPath,
  resolveImportOffline,
  type ResolveOptions,
  type ResolveResult,
} from "@o-feod/analyzer";
import { rootForPath, type RuleRoots } from "./roots.js";

export { isMissingLocalImport, resolveExistingPath, resolveImportOffline };
export type { ResolveOptions, ResolveResult };

const eslintResolve =
  typeof resolverModule === "function"
    ? resolverModule
    : (resolverModule as unknown as { default: typeof resolverModule }).default;

const builtins = new Set([...builtinModules, ...builtinModules.map(name => `node:${name}`)]);

function toPosix(value: string) {
  return value.replace(/\\/g, "/");
}

function splitSpecifier(specifier: string) {
  let bare = specifier;
  let hash: string | undefined;
  if (!specifier.startsWith("#")) {
    const hashIndex = specifier.indexOf("#");
    if (hashIndex >= 0) {
      bare = specifier.slice(0, hashIndex);
      hash = specifier.slice(hashIndex);
    }
  }
  const queryIndex = bare.indexOf("?");
  if (queryIndex < 0) return { bare, hash };
  return {
    bare: bare.slice(0, queryIndex),
    query: bare.slice(queryIndex),
    hash,
  };
}

function looksLikeNodeModules(absolute: string) {
  return toPosix(absolute).split("/").includes("node_modules");
}

function canonicalPath(absolute: string) {
  try {
    return fs.realpathSync(absolute);
  } catch {
    return absolute;
  }
}

function classifyUnsupported(specifier: string): ResolveResult | null {
  if (specifier.startsWith("\0") || specifier.startsWith("virtual:")) {
    return { status: "unsupported", reason: "virtual", specifier };
  }
  if (/^https?:\/\//i.test(specifier)) {
    return { status: "unsupported", reason: "remote", specifier };
  }
  if (specifier.startsWith("data:")) {
    return { status: "unsupported", reason: "data", specifier };
  }
  return null;
}

function finishTarget(
  absolute: string,
  via: "eslint",
  parts: { bare: string; query?: string; hash?: string },
  options: ResolveOptions,
  filename: string,
  context: Rule.RuleContext,
): ResolveResult {
  if (looksLikeNodeModules(absolute)) {
    return { status: "external", via: "node_modules", path: absolute, query: parts.query, hash: parts.hash };
  }
  const roots = (context.options[0] as { roots?: RuleRoots } | undefined)?.roots;
  if (roots && !options.crossRoot) {
    const from = rootForPath(filename, options.rootDir, roots);
    const to = rootForPath(absolute, options.rootDir, roots);
    if (from && to && from !== to) {
      return {
        status: "unresolved",
        specifier: parts.bare,
        query: parts.query,
        hash: parts.hash,
      };
    }
  }

  const existing = resolveExistingPath(absolute);
  const normalized = path.normalize(existing ?? absolute);
  return {
    status: "resolved",
    path: normalized,
    canonical: existing ? canonicalPath(normalized) : normalized,
    exists: Boolean(existing),
    via,
    query: parts.query,
    hash: parts.hash,
  };
}

/**
 * Classify an import specifier into resolved / external / unresolved / unsupported.
 * Preserves user ESLint import resolvers; falls back to aliases and path candidates.
 */
export function resolveImport(
  sourceValue: unknown,
  context: Rule.RuleContext,
  filename: string,
  options: ResolveOptions,
): ResolveResult {
  if (!sourceValue || typeof sourceValue !== "string") {
    return { status: "unsupported", reason: "non-string" };
  }

  const unsupported = classifyUnsupported(sourceValue);
  if (unsupported) return unsupported;

  const parts = splitSpecifier(sourceValue);
  if (!parts.bare) {
    return { status: "unresolved", specifier: parts.bare, query: parts.query, hash: parts.hash };
  }

  if (builtins.has(parts.bare)) {
    return { status: "external", via: "builtin", query: parts.query, hash: parts.hash };
  }

  try {
    const resolved = eslintResolve(parts.bare, context);
    if (resolved) return finishTarget(resolved, "eslint", parts, options, filename, context);
  } catch {
    // fall through to FEOD fallbacks
  }

  return suppressCrossRoot(resolveImportOffline(sourceValue, filename, options), filename, options, context, parts);
}

function suppressCrossRoot(
  result: ResolveResult,
  filename: string,
  options: ResolveOptions,
  context: Rule.RuleContext,
  parts: { bare: string; query?: string; hash?: string },
): ResolveResult {
  if (options.crossRoot) return result;
  const roots = (context.options[0] as { roots?: RuleRoots } | undefined)?.roots;
  if (!roots) return result;
  const target =
    result.status === "resolved" ? result.canonical : result.status === "unresolved" ? result.candidate : undefined;
  if (!target) return result;
  const from = rootForPath(filename, options.rootDir, roots);
  const to = rootForPath(target, options.rootDir, roots);
  if (from && to && from !== to) {
    return { status: "unresolved", specifier: parts.bare, query: parts.query, hash: parts.hash };
  }
  return result;
}

/**
 * Legacy path helper for structure rules: returns a local absolute path when
 * architecture checks should run. Missing local files still yield structural candidates.
 * External / unsupported / bare packages return null.
 */
export function resolveImportPath(
  sourceValue: unknown,
  context: Rule.RuleContext,
  filename: string,
  options: ResolveOptions,
) {
  const result = resolveImport(sourceValue, context, filename, options);
  if (result.status === "resolved") return result.canonical;
  if (result.status === "unresolved" && result.candidate) return result.candidate;
  return null;
}
