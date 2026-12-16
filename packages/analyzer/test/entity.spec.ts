import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  clearGraphState,
  clearInventoryState,
  EntityQueryError,
  inspectEntity,
  renderEntityText,
} from "../src/app/index.js";

const temporary: string[] = [];

function project(files: Record<string, string>): string {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), "feod-entity-"));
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

const files = {
  "src/app/main.ts": 'import { cart } from "@/modules/Cart"; export const main = cart;\n',
  "src/pages/cart.ts": 'import { cart } from "@/modules/Cart"; export const page = cart;\n',
  "src/modules/Cart/index.ts": 'import { product } from "../Product"; export const cart = product;\n',
  "src/modules/Product/index.ts": 'import { user } from "../User"; export const product = user;\n',
  "src/modules/User/index.ts": "export const user = 1;\n",
  "src/app/use.ts": 'import { a } from "@/common/a"; export const use = a;\n',
  "src/common/a.ts": 'import { b } from "./b"; import { c } from "./c"; export const a = b + c;\n',
  "src/common/b.ts": 'import { d } from "./d"; export const b = d;\n',
  "src/common/c.ts": "export const c = 1;\n",
  "src/common/d.ts": "export const d = 1;\n",
};

describe("inspectEntity", () => {
  it("inspects a module with module-level connections up to depth", () => {
    const rootDir = project(files);
    const inspection = inspectEntity(rootDir, "Cart", { depth: 2 });
    expect(inspection).toMatchObject({
      configSource: null,
      depth: 2,
      direction: "both",
      entity: {
        kind: "module",
        id: "src/modules/Cart",
        name: "Cart",
        path: "src/modules/Cart",
        root: "src",
        layer: "modules",
        module: null,
      },
      module: {
        kind: "directory",
        files: 1,
        hasPublicEntry: true,
        imports: ["Product"],
      },
    });
    expect(inspection.module?.importedBy.map(importer => importer.fromFile)).toEqual([
      "src/app/main.ts",
      "src/pages/cart.ts",
    ]);
    expect(inspection.outgoing).toEqual([
      {
        entity: expect.objectContaining({ kind: "module", id: "src/modules/Product", name: "Product" }),
        relation: "imports",
        depth: 1,
        via: ["src/modules/Cart", "src/modules/Product"],
      },
      {
        entity: expect.objectContaining({ kind: "module", id: "src/modules/User", name: "User" }),
        relation: "imports",
        depth: 2,
        via: ["src/modules/Cart", "src/modules/Product", "src/modules/User"],
      },
    ]);
    expect(inspection.incoming).toEqual([]);
  });

  it("filters direction and depth for modules", () => {
    const rootDir = project(files);
    const out = inspectEntity(rootDir, "Cart", { depth: 1, direction: "out" });
    expect(out.outgoing.map(connection => connection.entity.name)).toEqual(["Product"]);
    expect(out.incoming).toEqual([]);
    const incoming = inspectEntity(rootDir, "User", { depth: 2, direction: "in" });
    expect(incoming.outgoing).toEqual([]);
    expect(incoming.incoming.map(connection => [connection.depth, connection.entity.name])).toEqual([
      [1, "Product"],
      [2, "Cart"],
    ]);
    expect(renderEntityText(incoming)).toContain("via src/modules/User <- src/modules/Product <- src/modules/Cart");
    expect(inspectEntity(rootDir, "src/modules/Cart/", { depth: 1 }).entity.id).toBe("src/modules/Cart");
  });

  it("inspects a common file with file-level connections and depth", () => {
    const rootDir = project(files);
    const inspection = inspectEntity(rootDir, "common/a.ts", { depth: 2 });
    expect(inspection.entity).toEqual({
      kind: "file",
      id: "src/common/a.ts",
      name: "a.ts",
      path: "src/common/a.ts",
      root: "src",
      layer: "common",
      module: null,
    });
    expect(inspection.outgoing.map(connection => [connection.depth, connection.entity.path])).toEqual([
      [1, "src/common/b.ts"],
      [1, "src/common/c.ts"],
      [2, "src/common/d.ts"],
    ]);
    expect(inspection.outgoing[2]).toMatchObject({
      relation: "imports",
      via: ["src/common/a.ts", "src/common/b.ts", "src/common/d.ts"],
    });
    expect(inspection.incoming.map(connection => [connection.depth, connection.entity.path])).toEqual([
      [1, "src/app/use.ts"],
    ]);
  });

  it("reports module ownership for module files and renders text", () => {
    const rootDir = project(files);
    const inspection = inspectEntity(rootDir, "src/modules/Cart/index.ts", { depth: 1 });
    expect(inspection.entity).toMatchObject({
      kind: "file",
      layer: "modules",
      module: "Cart",
    });
    const text = renderEntityText(inspection);
    expect(text).toContain("FEOD entity: file index.ts");
    expect(text).toContain("module:  Cart");
    expect(text).toContain("outgoing (imports):");
    expect(text).toContain("depth 1: file index.ts  src/modules/Product/index.ts  [modules]  module Product");
  });

  it("rejects missing, ambiguous and invalid queries", () => {
    const rootDir = project(files);
    expect(() => inspectEntity(rootDir, "Missing")).toThrow(EntityQueryError);
    expect(() => inspectEntity(rootDir, "index.ts")).toThrow(/ambiguous file/);
    expect(() => inspectEntity(rootDir, "Cart", { depth: -1 })).toThrow(/non-negative integer/);
    expect(() => inspectEntity(rootDir, "Cart", { direction: "sideways" as never })).toThrow(/unknown direction/);
    expect(() => inspectEntity(rootDir, "  ")).toThrow(/must not be empty/);
  });
});
