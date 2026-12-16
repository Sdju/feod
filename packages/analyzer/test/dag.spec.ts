import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  clearGraphState,
  clearInventoryState,
  generateProjectDag,
  renderDagDot,
  renderDagMermaid,
  renderDagText,
} from "../src/app/index.js";

const temporary: string[] = [];

function tempRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "feod-dag-"));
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

describe("module DAG", () => {
  it("builds topological order, condensed edges and Mermaid/DOT/text renderings", () => {
    const rootDir = tempRoot();
    write(rootDir, "src/modules/Cart/index.js", 'export { product } from "../Product/index.js";\n');
    write(rootDir, "src/modules/Product/index.js", "export const product = 1;\n");
    write(rootDir, "src/modules/User/index.js", "export const user = 1;\n");

    const dag = generateProjectDag(rootDir);
    const root = dag.roots[0]!;
    expect(root.nodes.map(node => node.label)).toEqual(["Cart", "Product", "User"]);
    expect(root.nodes.every(node => !node.cyclic)).toBe(true);
    expect(root.edges).toEqual([{ from: "src/modules/Cart", to: "src/modules/Product", count: 1 }]);
    expect(root.order).toHaveLength(3);
    expect(root.order.indexOf("src/modules/Cart")).toBeLessThan(root.order.indexOf("src/modules/Product"));
    expect(root.cycles).toEqual([]);

    const mermaid = renderDagMermaid(dag);
    expect(mermaid).toContain("flowchart LR");
    expect(mermaid).toContain('"Cart"');
    expect(mermaid).toContain("-->");
    expect(renderDagDot(dag)).toContain("digraph feod");
    expect(renderDagDot(dag)).toContain("->");
    expect(renderDagText(dag)).toContain("Cart -> Product");
  });

  it("collapses cyclic SCCs into DAG nodes and keeps external edges", () => {
    const rootDir = tempRoot();
    write(rootDir, "src/modules/A/index.js", 'import { b } from "../B/index.js"; export const a = b;\n');
    write(
      rootDir,
      "src/modules/B/index.js",
      'import { a } from "../A/index.js"; import { c } from "../C/index.js"; export const b = a + c;\n',
    );
    write(rootDir, "src/modules/C/index.js", "export const c = 1;\n");

    const dag = generateProjectDag(rootDir);
    const root = dag.roots[0]!;
    expect(root.nodes).toHaveLength(2);
    const cycle = root.nodes.find(node => node.cyclic)!;
    expect(cycle).toMatchObject({
      label: "A + B",
      modules: ["A", "B"],
      paths: ["src/modules/A", "src/modules/B"],
    });
    expect(root.edges).toEqual([{ from: cycle.id, to: "src/modules/C", count: 1 }]);
    expect(root.order).toEqual([cycle.id, "src/modules/C"]);
    expect(root.cycles.map(item => item.labels.join(" -> "))).toEqual(["A -> B -> A"]);

    expect(renderDagMermaid(dag)).toContain('"A + B"');
    expect(renderDagText(dag)).toContain("A + B  [cycle collapsed]");
    expect(renderDagText(dag)).toContain("order: A + B, C");
  });

  it("limits the DAG to a selected module and includes endpoints of its edges", () => {
    const rootDir = tempRoot();
    write(rootDir, "src/modules/Cart/index.js", 'export { product } from "../Product/index.js";\n');
    write(rootDir, "src/modules/Product/index.js", "export const product = 1;\n");
    write(rootDir, "src/modules/User/index.js", "export const user = 1;\n");

    const root = generateProjectDag(rootDir, { module: "Cart" }).roots[0]!;
    expect(root.nodes.map(node => node.label)).toEqual(["Cart", "Product"]);
    expect(root.edges).toEqual([{ from: "src/modules/Cart", to: "src/modules/Product", count: 1 }]);
  });
});
