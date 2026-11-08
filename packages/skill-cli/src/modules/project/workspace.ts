import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import { feodConfigSource, hasFeodConfig } from "@o-feod/config";

import type { WorkspaceProject } from "./types.js";

const SKIP = new Set([
  "node_modules",
  ".git",
  ".hg",
  ".svn",
  "dist",
  "build",
  "out",
  "coverage",
  ".next",
  ".nuxt",
  ".output",
  ".svelte-kit",
  ".angular",
  ".vitepress",
  ".vitest-cache",
]);
const MAX_DEPTH = 6;

function readPnpmWorkspace(rootDir: string): string[] {
  const filename = join(rootDir, "pnpm-workspace.yaml");
  if (!existsSync(filename)) return [];
  let lines: string[];
  try {
    lines = readFileSync(filename, "utf8").split(/\r?\n/);
  } catch {
    return [];
  }
  const start = lines.findIndex(line => /^\s*packages:\s*(?:#.*)?$/.test(line));
  if (start === -1) return [];
  const patterns: string[] = [];
  for (let index = start + 1; index < lines.length; index++) {
    const line = lines[index]!;
    if (!line.trim() || /^\s*#/.test(line)) continue;
    const item = /^\s*-\s*(.+?)\s*$/.exec(line);
    if (!item) break;
    const value = item[1]!
      .replace(/\s+#.*$/, "")
      .replace(/^['"]|['"]$/g, "")
      .trim();
    if (value) patterns.push(value);
  }
  return patterns;
}

function readJsonWorkspaces(rootDir: string): string[] {
  try {
    const value = JSON.parse(readFileSync(join(rootDir, "package.json"), "utf8").replace(/^\uFEFF/, "")) as {
      workspaces?: string[] | { packages?: string[] };
    };
    if (Array.isArray(value.workspaces))
      return value.workspaces.filter((item): item is string => typeof item === "string");
    if (Array.isArray(value.workspaces?.packages))
      return value.workspaces.packages.filter((item): item is string => typeof item === "string");
  } catch {
    // A broken package.json is reported when the project itself is inspected.
  }
  return [];
}

function globToRegExp(pattern: string): RegExp {
  const normalized = pattern.replace(/\\/g, "/").replace(/\/+$/, "");
  let source = "";
  for (let index = 0; index < normalized.length; index++) {
    const char = normalized[index]!;
    if (char === "*") {
      if (normalized[index + 1] === "*") {
        index++;
        if (normalized[index + 1] === "/") {
          index++;
          source += "(?:.*/)?";
        } else {
          source += ".*";
        }
      } else {
        source += "[^/]*";
      }
    } else if (char === "?") {
      source += "[^/]";
    } else {
      source += char.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }
  }
  return new RegExp(`^${source}$`);
}

function staticPrefix(pattern: string): string {
  const segments = pattern.replace(/\\/g, "/").split("/");
  const index = segments.findIndex(segment => /[*?]/.test(segment));
  return index === -1 ? pattern : segments.slice(0, index).join("/");
}

function walk(dir: string, depth: number, visit: (dir: string) => void): void {
  visit(dir);
  if (depth <= 0) return;
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (!entry.isDirectory() || SKIP.has(entry.name)) continue;
    walk(join(dir, entry.name), depth - 1, visit);
  }
}

function expandPattern(rootDir: string, pattern: string): string[] {
  const normalized = pattern.replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");
  if (!normalized) return [];
  if (!/[*?]/.test(normalized)) {
    const dir = join(rootDir, normalized);
    return existsSync(dir) ? [dir] : [];
  }
  const prefix = staticPrefix(normalized);
  const base = prefix ? join(rootDir, prefix) : rootDir;
  if (!existsSync(base)) return [];
  const matcher = globToRegExp(normalized);
  const found: string[] = [];
  walk(base, MAX_DEPTH, dir => {
    const rel = relative(rootDir, dir).replace(/\\/g, "/");
    if (rel && matcher.test(rel)) found.push(dir);
  });
  return found;
}

function expandBraces(pattern: string): string[] {
  const match = /\{([^{}]+)\}/.exec(pattern);
  if (!match) return [pattern];
  return match[1]!.split(",").flatMap(part => expandBraces(pattern.replace(match[0], part.trim())));
}

/** FEOD projects declared by pnpm/npm workspaces; configs are never inherited from the root. */
export function discoverWorkspaceProjects(rootDir: string): WorkspaceProject[] {
  const patterns = [...new Set([...readPnpmWorkspace(rootDir), ...readJsonWorkspaces(rootDir)])]
    .map(pattern => pattern.trim())
    .filter(Boolean)
    .flatMap(expandBraces);
  const excludes = patterns.filter(pattern => pattern.startsWith("!")).map(pattern => globToRegExp(pattern.slice(1)));
  const projects = new Map<string, WorkspaceProject>();
  for (const pattern of patterns.filter(pattern => !pattern.startsWith("!"))) {
    for (const dir of expandPattern(rootDir, pattern)) {
      if (!hasFeodConfig(dir)) continue;
      const path = relative(rootDir, dir).replace(/\\/g, "/") || ".";
      if (excludes.some(matcher => matcher.test(path))) continue;
      if (projects.has(path)) continue;
      projects.set(path, { path, configSource: feodConfigSource(dir) });
    }
  }
  return [...projects.values()].sort((left, right) => left.path.localeCompare(right.path));
}
