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

describe("multi-root architecture", () => {
  function project(config: Record<string, unknown>) {
    const dir = tempRoot();
    write(
      dir,
      "package.json",
      JSON.stringify({ feod: { rootDefault: config, roots: { "packages/server": {}, "packages/core": {} } } }),
    );
    return dir;
  }

  it("assigns imports, module filters and cycles to individual transit adapters", () => {
    const dir = project({ transitModules: ["agents"], submodules: { visibility: "parent-only" } });
    write(dir, "packages/server/app/main.ts", "import '../modules/agents/a/index.ts'");
    write(dir, "packages/server/modules/agents/a/index.ts", "import '../b'; import '../_/shared'");
    write(dir, "packages/server/modules/agents/b/index.ts", "import '../a'");
    write(dir, "packages/server/modules/agents/_/shared.ts", "export {}");
    write(dir, "packages/server/modules/other/index.ts", "import '../agents/_/shared'; import '../agents/b/private'");
    write(dir, "packages/server/modules/agents/b/private.ts", "export {}");
    const brief = mapProject(dir);
    const server = brief.roots.find(r => r.root === "packages/server")!;
    expect(server.modules.find(m => m.name === "agents")?.submodules).toEqual(["a", "b"]);
    expect(server.moduleCycles.map(c => c.labels)).toEqual([["agents/a", "agents/b", "agents/a"]]);
    expect(brief.summary.deepImports).toBe(2);
    const selected = mapProject(dir, { module: "agents/a" });
    const modules = selected.roots.flatMap(r => r.modules);
    expect(modules.map(m => m.name)).toEqual(["agents/a"]);
    expect(modules[0]!.importedBy).toMatchObject({ count: 2, deep: 0 });
    expect(modules[0]!.importedBy.files?.every(item => item.viaPublicApi)).toBe(true);
    expect(renderMapText(brief)).not.toContain("agents  NO ENTRY");
  });

  it("keeps adapter internals private with custom entries, including imports from another adapter", () => {
    const dir = project({ transitModules: ["agents"], modules: { publicEntries: ["api.ts"] } });
    write(dir, "packages/server/modules/agents/a/api.ts", "import '../b/api'; import '../b/index'");
    write(dir, "packages/server/modules/agents/b/api.ts", "export {}");
    write(dir, "packages/server/modules/agents/b/index.ts", "export {}");
    write(dir, "packages/server/modules/agents/README.md", "notes");
    const brief = mapProject(dir, { module: "agents/b" });
    const adapter = brief.roots.flatMap(r => r.modules)[0]!;
    expect(adapter.entry).toBe("api.ts");
    expect(adapter.importedBy).toMatchObject({ count: 2, deep: 1 });
    expect(adapter.importedBy.files?.map(i => i.fromModule)).toEqual(["agents/a", "agents/a"]);
    expect(mapProject(dir).summary.modules).toBe(3);
  });

  it.each([
    ["implementation", "public", 1],
    ["public", "implementation", 1],
    ["public", "public", 2],
    ["implementation", "implementation", 0],
  ])("honors childImportsParent=%s and parentImports=%s", (childImportsParent, parentImports, deep) => {
    const dir = project({ submodules: { childImportsParent, parentImports } });
    write(dir, "packages/core/modules/os/index.ts", "import './modules/linux/internal'");
    write(dir, "packages/core/modules/os/contract.ts", "export type T = string");
    write(dir, "packages/core/modules/os/modules/linux/index.ts", "import type {T} from '../../contract'");
    write(dir, "packages/core/modules/os/modules/linux/internal.ts", "export {}");
    const brief = mapProject(dir);
    expect(brief.summary.deepImports).toBe(deep);
    const selected = mapProject(dir, { module: "os" });
    const importer = selected.roots.flatMap(r => r.modules)[0]!.importedBy.files![0]!;
    expect(importer.viaPublicApi).toBe(false);
    expect(renderMapText(selected)).toContain(
      childImportsParent === "implementation" ? "os/modules/linux implementation]" : "os/modules/linux deep]",
    );
  });

  it("applies root ignore patterns to uncovered entries and loose module files", () => {
    const dir = project({ ignore: ["**/node_modules/**", "**/package.json", "**/generated.ts"] });
    for (const file of [
      "node_modules/x/index.ts",
      "package.json",
      "modules/generated.ts",
      "modules/loose.ts",
      "outside.ts",
    ]) {
      write(dir, "packages/server/" + file, "{}");
    }
    const server = mapProject(dir).roots.find(r => r.root === "packages/server")!;
    expect(server.uncovered).toEqual(["outside.ts"]);
    expect(server.modules.map(m => m.name)).toEqual(["loose"]);
  });
});
