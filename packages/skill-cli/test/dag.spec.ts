import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { runDag } from "../src/commands/dag/index.js";

const dirs: string[] = [];

function project(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "feod-dag-cli-"));
  dirs.push(dir);
  for (const [name, contents] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), contents);
  }
  return dir;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("runDag", () => {
  it("prints a Mermaid flowchart with collapsed cycles", () => {
    const dir = project({
      "src/modules/A/index.ts": 'import { b } from "../B/index.ts"; export const a = b;\n',
      "src/modules/B/index.ts":
        'import { a } from "../A/index.ts"; import { c } from "../C/index.ts"; export const b = a + c;\n',
      "src/modules/C/index.ts": "export const c = 1;\n",
    });
    let output = "";
    const code = runDag(["--root", dir], text => {
      output += text;
    });
    expect(code).toBe(0);
    expect(output).toContain("flowchart LR");
    expect(output).toContain("A + B");
    expect(output).toContain("-->");
  });

  it("prints JSON and DOT formats", () => {
    const dir = project({
      "src/modules/Cart/index.ts": 'export { product } from "../Product/index.ts";\n',
      "src/modules/Product/index.ts": "export const product = 1;\n",
    });
    let json = "";
    expect(
      runDag(["--root", dir, "--json"], text => {
        json += text;
      }),
    ).toBe(0);
    const dag = JSON.parse(json);
    expect(dag.roots[0].nodes.map((node: { label: string }) => node.label)).toEqual(["Cart", "Product"]);
    expect(dag.roots[0].edges).toEqual([{ from: "src/modules/Cart", to: "src/modules/Product", count: 1 }]);

    let dot = "";
    expect(
      runDag(["--root", dir, "--format", "dot"], text => {
        dot += text;
      }),
    ).toBe(0);
    expect(dot).toContain("digraph feod");
    expect(dot).toContain("Cart");
  });

  it("returns 2 for an invalid config and 64 for an unknown format", () => {
    const dir = project({ "feod.config.json": JSON.stringify({ unknown: true }) });
    let output = "";
    expect(
      runDag(["--root", dir], text => {
        output += text;
      }),
    ).toBe(2);
    expect(output).toContain("unknown");

    output = "";
    expect(
      runDag(["--root", dir, "--format", "svg"], text => {
        output += text;
      }),
    ).toBe(64);
    expect(output).toContain("unknown DAG format");
  });
});
