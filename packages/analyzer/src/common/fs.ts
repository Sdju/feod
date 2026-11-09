import fs from "node:fs";
import path from "node:path";

import { toPosix } from "./path.js";

/** Recursively list files under `absoluteDir` as posix paths relative to `rootDir`. */
export function listFiles(absoluteDir: string, rootDir: string, isIgnored: (file: string) => boolean): string[] {
  if (!fs.existsSync(absoluteDir)) return [];
  const out: string[] = [];
  const stack = [absoluteDir];
  while (stack.length) {
    const current = stack.pop()!;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const absolute = path.join(current, entry.name);
      if (isIgnored(absolute)) continue;
      if (entry.isSymbolicLink()) {
        let stats: fs.Stats;
        try {
          stats = fs.statSync(absolute);
        } catch {
          continue;
        }
        if (stats.isDirectory()) stack.push(absolute);
        else if (stats.isFile()) out.push(toPosix(path.relative(rootDir, absolute)));
        continue;
      }
      if (entry.isDirectory()) stack.push(absolute);
      else if (entry.isFile()) out.push(toPosix(path.relative(rootDir, absolute)));
    }
  }
  return out.sort();
}
