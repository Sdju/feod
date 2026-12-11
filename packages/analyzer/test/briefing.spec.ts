import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { clearGraphState, clearInventoryState, mapProject, renderMapText } from "../src/app/index.js";

const temporary: string[] = [];

function tempRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "feod-map-"));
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

describe("mapProject", () => {
  it("returns compact module cards with importer counts, not file lists", () => {
    const rootDir = tempRoot();
    write(rootDir, "package.json", JSON.stringify({ feod: { layerDirs: { global: "globals" } } }));
    write(rootDir, "src/app/layout.js", 'import { Cart } from "@/modules/Cart";\n');
    write(rootDir, "src/pages/cart.js", 'import { Cart } from "@/modules/Cart";\n');
    write(rootDir, "src/modules/Cart/index.js", "export const Cart = 1;\n");
    write(rootDir, "src/modules/Product/index.js", 'export { useCart } from "@/modules/Cart";\n');

    const brief = mapProject(rootDir);
    expect(brief.configSource).toBe("package.json#feod");
    expect(brief.summary).toMatchObject({ modules: 2, moduleEdges: 1, importers: 3, deepImports: 0, moduleCycles: 0 });
    const cart = brief.roots[0]!.modules.find(module => module.name === "Cart");
    expect(cart).toMatchObject({
      entry: "index.js",
      hasPublicEntry: true,
      importedBy: { count: 3, deep: 0 },
    });
    expect(cart?.importedBy.files).toBeUndefined();
    expect(cart?.importedBy.layers).toEqual(
      expect.arrayContaining([
        { layer: "app", count: 1 },
        { layer: "pages", count: 1 },
        { layer: "modules", count: 1 },
      ]),
    );
    expect(JSON.parse(JSON.stringify(brief)).roots[0].moduleEdges).toEqual([
      expect.objectContaining({ fromName: "Product", toName: "Cart" }),
    ]);
  });

  it("includes importer files only when a module is selected", () => {
    const rootDir = tempRoot();
    write(rootDir, "src/pages/cart.js", 'import { Cart } from "@/modules/Cart";\n');
    write(rootDir, "src/modules/Cart/index.js", "export const Cart = 1;\n");
    write(rootDir, "src/modules/User/index.js", "export const User = 1;\n");

    const brief = mapProject(rootDir, { module: "Cart" });
    expect(brief.roots[0]!.modules.map(module => module.name)).toEqual(["Cart"]);
    expect(brief.roots[0]!.modules[0]!.importedBy.files?.map(item => item.fromFile)).toEqual(["src/pages/cart.js"]);
  });

  it("reports structure drift: missing entry, uncovered files, profile", () => {
    const rootDir = tempRoot();
    write(
      rootDir,
      "feod.profile.md",
      "# FEOD profile\n\n| Parameter | Value |\n|-----------|-------|\n| modification | base |\n| layers | app, pages, modules, common, globals |\n",
    );
    write(rootDir, "src/modules/Cart/api.ts", "export const api = 1;\n");
    write(rootDir, "src/utils/x.ts", "export {};\n");

    const brief = mapProject(rootDir);
    expect(brief.profile?.values).toMatchObject({ modification: "base" });
    const codes = brief.findings.map(finding => finding.code);
    expect(codes).toEqual(expect.arrayContaining(["module-no-entry", "uncovered", "profile-layers"]));
    expect(renderMapText(brief)).toContain("NO ENTRY");
  });

  it("flags a barrel in common unless the profile allows it", () => {
    const rootDir = tempRoot();
    write(rootDir, "src/common/index.ts", "export {};\n");
    write(rootDir, "src/modules/Cart/index.ts", "export {};\n");
    expect(mapProject(rootDir).findings.map(finding => finding.code)).toContain("common-index");

    write(rootDir, "feod.profile.md", "| Parameter | Value |\n|---|---|\n| common.allowIndex | true |\n");
    clearGraphState();
    clearInventoryState();
    expect(mapProject(rootDir).findings.map(finding => finding.code)).not.toContain("common-index");
  });
});
