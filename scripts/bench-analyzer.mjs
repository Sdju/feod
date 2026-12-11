import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildFileGraph } from "../packages/analyzer/dist/index.mjs";

const size = Number(process.argv[2] ?? 5000);
const runs = Number(process.argv[3] ?? 3);
if (!Number.isSafeInteger(size) || size < 3 || !Number.isSafeInteger(runs) || runs < 1) {
  throw new Error("Usage: node scripts/bench-analyzer.mjs [files >= 3] [runs >= 1]");
}

const rootDir = mkdtempSync(join(tmpdir(), "feod-bench-"));
try {
  const dir = join(rootDir, "src/common");
  mkdirSync(dir, { recursive: true });
  const name = i => String(i % size).padStart(String(size).length, "0");
  for (let i = 0; i < size; i++) {
    writeFileSync(
      join(dir, name(i) + ".ts"),
      [
        `import{a as b}from './${name(i + 1)}';`,
        `export {a as c} from './${name(i + 2)}';`,
        `import {type T} from './${name(i + 3)}';`,
        "export const a = () => b;",
      ].join("\n"),
    );
  }
  const timings = [];
  for (let i = 0; i < runs; i++) {
    const start = performance.now();
    const graph = buildFileGraph({ rootDir, srcRoot: "src" });
    timings.push(Math.round(performance.now() - start));
    assert.equal(graph.edges.size, size);
    assert.equal(graph.dependencies.length, 2 * size);
    assert.equal(graph.cycles.length, 1);
    const { nodes } = graph.cycles[0];
    assert.equal(nodes[0], nodes.at(-1));
    for (let j = 1; j < nodes.length; j++) assert.ok(graph.edges.get(nodes[j - 1]).has(nodes[j]));
  }
  console.log({ files: size, edges: 2 * size, timingsMs: timings });
} finally {
  rmSync(rootDir, { recursive: true, force: true });
}
