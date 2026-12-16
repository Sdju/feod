import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { analyzeCommonCoupling, clearGraphState, clearInventoryState } from "../src/app/index.js";

const temporary: string[] = [];

function project(files: Record<string, string>): string {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), "feod-common-coupling-analyzer-"));
  temporary.push(rootDir);
  for (const [filename, contents] of Object.entries(files)) {
    const target = path.join(rootDir, filename);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, contents);
  }
  return rootDir;
}

afterEach(() => {
  clearGraphState();
  clearInventoryState();
  temporary.splice(0).forEach(rootDir => fs.rmSync(rootDir, { recursive: true, force: true }));
});

describe("analyzeCommonCoupling", () => {
  it("measures fan-in/out, edges and components inside common", () => {
    const rootDir = project({
      "src/app/main.ts": "export const main = 1;\n",
      "src/common/a.ts": 'import { b } from "./b"; import { c } from "./c"; export const a = b + c;\n',
      "src/common/b.ts": 'import { c } from "./c"; export const b = c;\n',
      "src/common/c.ts": "export const c = 1;\n",
      "src/common/d.ts": 'import { e } from "./e"; export const d = e;\n',
      "src/common/e.ts": 'import { d } from "./d"; export const e = d;\n',
    });
    const analysis = analyzeCommonCoupling({ rootDir, srcRoot: "src" });
    expect(analysis.edges).toHaveLength(5);
    expect(analysis.nodes.find(node => node.file === "src/common/a.ts")).toEqual({
      file: "src/common/a.ts",
      fanIn: 0,
      fanOut: 2,
      degree: 2,
    });
    expect(analysis.nodes.find(node => node.file === "src/common/c.ts")).toEqual({
      file: "src/common/c.ts",
      fanIn: 2,
      fanOut: 0,
      degree: 2,
    });
    expect(analysis.components).toEqual([
      {
        files: ["src/common/a.ts", "src/common/b.ts", "src/common/c.ts"],
        edges: 3,
        cyclic: false,
      },
      {
        files: ["src/common/d.ts", "src/common/e.ts"],
        edges: 2,
        cyclic: true,
      },
    ]);
  });

  it("defaults srcRoot to src, ignores type-only imports and detects internal cycles inside cross-layer SCCs", () => {
    const rootDir = project({
      "src/app/x.ts": 'import { a } from "../common/a"; export const x = a;\n',
      "src/common/a.ts": 'import { b } from "./b"; import type { T } from "./t"; export const a: T = b;\n',
      "src/common/b.ts": 'import { a } from "./a"; import { x } from "../app/x"; export const b = a + x;\n',
      "src/common/t.ts": "export type T = number;\n",
    });
    const analysis = analyzeCommonCoupling({ rootDir });
    expect(analysis.commonDir).toBe("src/common");
    expect(analysis.edges).toEqual([
      { from: "src/common/a.ts", to: "src/common/b.ts" },
      { from: "src/common/b.ts", to: "src/common/a.ts" },
    ]);
    expect(analysis.components).toEqual([
      {
        files: ["src/common/a.ts", "src/common/b.ts"],
        edges: 2,
        cyclic: true,
      },
    ]);
  });

  it("returns empty analysis when no common layer is configured", () => {
    const rootDir = project({
      "src/app/main.ts": "export const main = 1;\n",
    });
    const analysis = analyzeCommonCoupling({
      rootDir,
      layers: { app: { role: "app", imports: [] } },
    });
    expect(analysis).toEqual({ commonDir: null, nodes: [], components: [], edges: [] });
  });
});
