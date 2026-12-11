import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  analyzeProject,
  buildFileGraph,
  buildModuleGraph,
  clearGraphState,
  clearInventoryState,
  extractStaticDependencies,
  getFileGraph,
} from "../src/app/index.js";

const temporary: string[] = [];

function tempRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "feod-analyzer-"));
  temporary.push(root);
  return root;
}

function write(root: string, filename: string, contents: string) {
  const absolute = path.join(root, filename);
  fs.mkdirSync(path.dirname(absolute), { recursive: true });
  fs.writeFileSync(absolute, contents);
}

afterEach(() => {
  clearGraphState();
  clearInventoryState();
  temporary.splice(0).forEach(root => fs.rmSync(root, { recursive: true, force: true }));
});

describe("extractStaticDependencies", () => {
  it("extracts value imports and skips type-only edges", () => {
    const deps = extractStaticDependencies(`
      import type { A } from './a';
      import { b } from './b';
      export type { C } from './c';
      void import('./d');
      const x = require('./e');
      type F = typeof import('./f');
    `);
    expect(
      deps
        .filter(item => !item.typeOnly)
        .map(item => item.specifier)
        .sort(),
    ).toEqual(["./b", "./d", "./e"]);
    expect(
      deps
        .filter(item => item.typeOnly)
        .map(item => item.specifier)
        .sort(),
    ).toEqual(["./a", "./c", "./f"]);
  });
});

describe("module dependency cycles", () => {
  it("detects parent-child value cycles and ignores type-only back-edges", () => {
    const rootDir = tempRoot();
    write(rootDir, "src/app/main.js", "export {};\n");
    write(
      rootDir,
      "src/modules/Parent/index.js",
      'import { child } from "./modules/Child/index.js"; export const parent = child;\n',
    );
    write(
      rootDir,
      "src/modules/Parent/modules/Child/index.js",
      'import { parent } from "../../index.js"; export const child = parent;\n',
    );

    const cyclic = buildModuleGraph({ rootDir, srcRoot: "src" });
    expect(cyclic.cycles.map(cycle => cycle.labels.join(" -> "))).toContain("Parent -> Parent/modules/Child -> Parent");

    write(
      rootDir,
      "src/modules/Parent/modules/Child/index.js",
      'import type { parent } from "../../index.js"; export const child = "ok";\n',
    );
    clearGraphState();
    clearInventoryState();
    const acyclic = buildModuleGraph({ rootDir, srcRoot: "src" });
    expect(acyclic.cycles).toEqual([]);
  });

  it("counts type-only module edges only when types are included, except into an ancestor", () => {
    const rootDir = tempRoot();
    write(rootDir, "src/app/main.js", "export {};\n");
    write(rootDir, "src/modules/A/index.js", 'import { b } from "../B/index.js"; export const a = b;\n');
    write(rootDir, "src/modules/B/index.js", 'import type { a } from "../A/index.js"; export const b = 1;\n');
    write(rootDir, "src/modules/Parent/index.js", "export const parent = 1;\n");
    write(
      rootDir,
      "src/modules/Parent/modules/Child/index.js",
      'import type { parent } from "../../index.js"; export const child = 1;\n',
    );
    write(
      rootDir,
      "src/modules/Parent/other.js",
      'import { child } from "./modules/Child/index.js"; export const other = child;\n',
    );

    expect(buildModuleGraph({ rootDir, srcRoot: "src" }).cycles).toEqual([]);
    clearGraphState();
    clearInventoryState();
    const included = buildModuleGraph({ rootDir, srcRoot: "src", typeEdges: "include" });
    expect(included.cycles.map(cycle => cycle.labels.join(" -> "))).toEqual(["A -> B -> A"]);
  });
});

describe("file dependency cycles", () => {
  it("resolves compact alias imports and refreshes file edges between runs", () => {
    const rootDir = tempRoot();
    const options = { rootDir, srcRoot: "src" };
    write(rootDir, "src/common/a.ts", "import{b}from '@/common/b'; export const a = 1;");
    write(rootDir, "src/common/b.ts", "import {a} from './a'; export const b = 1;");
    expect(getFileGraph(options).cycles).toHaveLength(1);
    expect(getFileGraph({ ...options, aliasPrefix: "~" }).cycles).toEqual([]);
    expect(getFileGraph(options).cycles).toHaveLength(1);

    write(rootDir, "src/common/a.ts", `const sample = "import {b} from './b'"; export const a = 1;`);
    clearGraphState();
    expect(getFileGraph(options).cycles).toEqual([]);
  });

  it("detects file-level cycles that stay inside one module owner", () => {
    const rootDir = tempRoot();
    write(rootDir, "src/app/main.js", "export {};\n");
    write(rootDir, "src/modules/User/a.js", 'import { b } from "./b.js"; export const a = b;\n');
    write(rootDir, "src/modules/User/b.js", 'import { a } from "./a.js"; export const b = a;\n');
    write(rootDir, "src/modules/User/index.js", 'export { a } from "./a.js";\n');

    const moduleGraph = buildModuleGraph({ rootDir, srcRoot: "src" });
    expect(moduleGraph.cycles).toEqual([]);

    const fileGraph = buildFileGraph({ rootDir, srcRoot: "src" });
    expect(fileGraph.cycles.map(cycle => cycle.labels.join(" -> "))).toEqual([
      "src/modules/User/a.js -> src/modules/User/b.js -> src/modules/User/a.js",
    ]);
  });
});

describe("analyzeProject", () => {
  it("reports module edges and page/app importers as JSON", () => {
    const rootDir = tempRoot();
    write(rootDir, "package.json", JSON.stringify({ feod: { layerDirs: { global: "globals" } } }));
    write(rootDir, "src/app/layout.js", 'import { Cart } from "@/modules/Cart";\n');
    write(rootDir, "src/pages/cart.js", 'import { Cart } from "@/modules/Cart";\n');
    write(rootDir, "src/modules/Cart/index.js", "export const Cart = 1;\n");
    write(rootDir, "src/modules/Product/index.js", 'export { useCart } from "@/modules/Cart";\n');
    write(rootDir, "src/modules/Product/ui.js", 'import { useCart } from "@/modules/Cart/index.js";\n');

    const report = analyzeProject(rootDir);
    expect(report.configSource).toBe("package.json#feod");
    expect(JSON.parse(JSON.stringify(report)).roots[0].moduleEdges).toEqual([
      expect.objectContaining({ fromName: "Product", toName: "Cart" }),
    ]);
    const cart = report.roots[0]!.modules.find(module => module.name === "Cart");
    expect(cart?.importedBy.map(item => item.fromFile).sort()).toEqual([
      "src/app/layout.js",
      "src/modules/Product/index.js",
      "src/modules/Product/ui.js",
      "src/pages/cart.js",
    ]);
    expect(cart?.importedBy.find(item => item.fromFile === "src/pages/cart.js")).toMatchObject({
      fromLayer: "pages",
      viaPublicApi: true,
    });
    expect(cart?.importedBy.find(item => item.fromFile === "src/modules/Product/ui.js")).toMatchObject({
      viaPublicApi: true,
    });
  });
});
