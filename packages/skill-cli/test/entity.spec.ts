import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { runEntity } from "../src/commands/entity/index.js";

const dirs: string[] = [];

function project(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "feod-entity-cli-"));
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

const files = {
  "src/app/main.ts": 'import { cart } from "@/modules/Cart"; export const main = cart;\n',
  "src/app/use.ts": 'import { a } from "@/common/a"; export const use = a;\n',
  "src/modules/Cart/index.ts": 'import { product } from "../Product"; export const cart = product;\n',
  "src/modules/Product/index.ts": "export const product = 1;\n",
  "src/common/a.ts": 'import { b } from "./b"; import { c } from "./c"; export const a = b + c;\n',
  "src/common/b.ts": 'import { d } from "./d"; export const b = d;\n',
  "src/common/c.ts": "export const c = 1;\n",
  "src/common/d.ts": "export const d = 1;\n",
};

describe("runEntity", () => {
  it("prints module info and connections with depth as text", () => {
    const dir = project(files);
    let output = "";
    const code = runEntity(["--root", dir, "--depth", "2", "Cart"], text => {
      output += text;
    });
    expect(code).toBe(0);
    expect(output).toContain("FEOD entity: module Cart");
    expect(output).toContain("path:    src/modules/Cart");
    expect(output).toContain("depth:   2");
    expect(output).toContain("outgoing (imports):");
    expect(output).toContain("depth 1: module Product  src/modules/Product");
    expect(output).toContain("direct importers:");
  });

  it("prints file info and connections as JSON", () => {
    const dir = project(files);
    let output = "";
    const code = runEntity(["--root", dir, "--depth", "2", "--json", "common/a.ts"], text => {
      output += text;
    });
    expect(code).toBe(0);
    const inspection = JSON.parse(output);
    expect(inspection.entity).toMatchObject({ kind: "file", path: "src/common/a.ts", layer: "common" });
    expect(
      inspection.outgoing.map((item: { depth: number; entity: { path: string } }) => [item.depth, item.entity.path]),
    ).toEqual([
      [1, "src/common/b.ts"],
      [1, "src/common/c.ts"],
      [2, "src/common/d.ts"],
    ]);
    expect(
      inspection.incoming.map((item: { depth: number; entity: { path: string } }) => [item.depth, item.entity.path]),
    ).toEqual([[1, "src/app/use.ts"]]);
  });

  it("supports --direction and reports query errors", () => {
    const dir = project(files);
    let output = "";
    expect(
      runEntity(["--root", dir, "--direction", "in", "--json", "Product"], text => {
        output += text;
      }),
    ).toBe(0);
    expect(JSON.parse(output).incoming.map((item: { entity: { name: string } }) => item.entity.name)).toEqual(["Cart"]);

    output = "";
    expect(
      runEntity(["--root", dir, "Missing"], text => {
        output += text;
      }),
    ).toBe(1);
    expect(output).toContain("no module or source file matches 'Missing'");

    output = "";
    expect(
      runEntity(["--root", dir, "--depth=-1", "Cart"], text => {
        output += text;
      }),
    ).toBe(64);
    expect(output).toContain("depth must be a non-negative integer");

    output = "";
    expect(
      runEntity(["--root", dir, "--direction", "sideways", "Cart"], text => {
        output += text;
      }),
    ).toBe(64);
    expect(output).toContain("unknown direction");
  });

  it("returns 2 for an invalid config", () => {
    const dir = project({ "feod.config.json": JSON.stringify({ unknown: true }) });
    let output = "";
    expect(
      runEntity(["--root", dir, "Cart"], text => {
        output += text;
      }),
    ).toBe(2);
    expect(output).toContain("unknown");
  });
});
