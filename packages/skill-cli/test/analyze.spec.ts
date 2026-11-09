import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { runAnalyze } from "../src/commands/analyze/index.js";

const dirs: string[] = [];

function project(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "feod-analyze-"));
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

describe("runAnalyze", () => {
  it("prints JSON module edges and page importers", () => {
    const dir = project({
      "src/app/layout.ts": 'import { Cart } from "@/modules/Cart";\n',
      "src/pages/cart.ts": 'import { Cart } from "@/modules/Cart";\n',
      "src/modules/Cart/index.ts": "export const Cart = 1;\n",
      "src/modules/Product/index.ts": 'export { Cart } from "@/modules/Cart";\n',
    });
    let output = "";
    const code = runAnalyze(["--root", dir, "--json"], text => {
      output += text;
    });
    expect(code).toBe(0);
    const report = JSON.parse(output);
    expect(report.roots[0].moduleEdges).toEqual([expect.objectContaining({ fromName: "Product", toName: "Cart" })]);
    const cart = report.roots[0].modules.find((module: { name: string }) => module.name === "Cart");
    expect(cart.importedBy.map((item: { fromFile: string }) => item.fromFile).sort()).toEqual([
      "src/app/layout.ts",
      "src/modules/Product/index.ts",
      "src/pages/cart.ts",
    ]);
  });

  it("filters by --module", () => {
    const dir = project({
      "src/modules/Cart/index.ts": "export const Cart = 1;\n",
      "src/modules/User/index.ts": "export const User = 1;\n",
    });
    let output = "";
    runAnalyze(["--root", dir, "--json", "--module", "Cart"], text => {
      output += text;
    });
    const names = JSON.parse(output).roots[0].modules.map((module: { name: string }) => module.name);
    expect(names).toEqual(["Cart"]);
  });

  it("returns 2 for an invalid config", () => {
    const dir = project({ "feod.config.json": JSON.stringify({ unknown: true }) });
    let output = "";
    expect(
      runAnalyze(["--root", dir], text => {
        output += text;
      }),
    ).toBe(2);
    expect(output).toContain("unknown");
  });
});
