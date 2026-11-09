import path from "node:path";

export const SOURCE_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".vue",
  ".svelte",
]);

export function toPosix(value: string) {
  return value.replace(/\\/g, "/");
}

export function isSourceFile(relativePath: string) {
  const base = path.posix.basename(relativePath);
  if (base.endsWith(".d.ts") || base.endsWith(".d.mts") || base.endsWith(".d.cts")) return false;
  return SOURCE_EXTENSIONS.has(path.posix.extname(base));
}
