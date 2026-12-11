import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { runMap } from "../src/commands/map/index.js";

const dirs: string[] = [];

function project(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "feod-map-cli-"));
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

describe("runMap", () => {
  it("prints a compact JSON briefing without importer file lists", () => {
    const dir = project({
      "src/app/layout.ts": 'import { Cart } from "@/modules/Cart";\n',
      "src/pages/cart.ts": 'import { Cart } from "@/modules/Cart";\n',
      "src/modules/Cart/index.ts": "export const Cart = 1;\n",
      "src/modules/Product/index.ts": 'export { Cart } from "@/modules/Cart";\n',
    });
    let output = "";
    const code = runMap(["--root", dir, "--json"], text => {
      output += text;
    });
    expect(code).toBe(0);
    const brief = JSON.parse(output);
    expect(brief.summary.moduleEdges).toBe(1);
    const cart = brief.roots[0].modules.find((module: { name: string }) => module.name === "Cart");
    expect(cart.importedBy.count).toBe(3);
    expect(cart.importedBy.files).toBeUndefined();
  });

  it("includes importer files with --module", () => {
    const dir = project({
      "src/modules/Cart/index.ts": "export const Cart = 1;\n",
      "src/modules/User/index.ts": "export const User = 1;\n",
      "src/pages/cart.ts": 'import { Cart } from "@/modules/Cart";\n',
    });
    let output = "";
    runMap(["--root", dir, "--json", "--module", "Cart"], text => {
      output += text;
    });
    const names = JSON.parse(output).roots[0].modules.map((module: { name: string }) => module.name);
    expect(names).toEqual(["Cart"]);
    expect(JSON.parse(output).roots[0].modules[0].importedBy.files[0].fromFile).toBe("src/pages/cart.ts");
  });

  it("maps nested workspace projects without --workspaces when the root has no config", () => {
    const dir = project({
      "pnpm-workspace.yaml": "packages:\n  - packages/**\n",
      "packages/app/package.json": JSON.stringify({ feod: {} }),
      "packages/app/src/modules/Cart/index.ts": "export {};\n",
    });
    let output = "";
    const code = runMap(["--root", dir, "--json"], text => {
      output += text;
    });
    expect(code).toBe(0);
    const parsed = JSON.parse(output);
    expect(parsed.projects.map((item: { path: string }) => item.path)).toEqual(["packages/app"]);
    expect(parsed.summary.modules).toBe(1);
    expect(parsed.projects[0].brief.roots[0].modules[0].name).toBe("Cart");
  });

  it("returns 2 for an invalid config", () => {
    const dir = project({ "feod.config.json": JSON.stringify({ unknown: true }) });
    let output = "";
    expect(
      runMap(["--root", dir], text => {
        output += text;
      }),
    ).toBe(2);
    expect(output).toContain("unknown");
  });
});
