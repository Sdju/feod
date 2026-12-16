import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  FeodConfigError,
  feodConfigSource,
  frontendLayers,
  hasFeodConfig,
  loadFeodConfig,
  normalizeFeodConfig,
} from "../src/app/index.js";

const dirs: string[] = [];
const project = (files: Record<string, string>) => {
  const dir = mkdtempSync(join(tmpdir(), "feod-config-"));
  dirs.push(dir);
  for (const [name, contents] of Object.entries(files)) writeFileSync(join(dir, name), contents);
  return dir;
};
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("loadFeodConfig", () => {
  it("uses defaults without any config source", () => {
    const loaded = loadFeodConfig({ rootDir: project({}) });
    expect(loaded.filepath).toBeUndefined();
    expect(Object.keys(loaded.config.roots)).toEqual(["src"]);
    expect(loaded.config.roots.src!.layerDirs.modules).toBe("modules");
  });

  it("reads package.json#feod", () => {
    const dir = project({ "package.json": JSON.stringify({ feod: { layerDirs: { global: "globals" } } }) });
    const loaded = loadFeodConfig({ rootDir: dir });
    expect(loaded.filepath).toBe(join(dir, "package.json"));
    expect(loaded.config.roots.src!.layerDirs.global).toBe("globals");
  });

  it("rejects two configuration sources", () => {
    const dir = project({ "package.json": JSON.stringify({ feod: {} }), "feod.config.json": "{}" });
    expect(() => loadFeodConfig({ rootDir: dir })).toThrow(/keep one source/);
  });

  it("reads an ES module feod.config.mjs", () => {
    const dir = project({
      "feod.config.mjs": 'export default { srcRoot: "source", layerDirs: { global: "globals" } };\n',
    });
    const loaded = loadFeodConfig({ rootDir: dir });
    expect(loaded.filepath).toBe(join(dir, "feod.config.mjs"));
    expect(loaded.config.roots.source!.layerDirs.global).toBe("globals");
  });

  it("reads feod.config.js in an ES module package", () => {
    const dir = project({
      "package.json": JSON.stringify({ type: "module" }),
      "feod.config.js": 'export default { srcRoot: "source" };\n',
    });
    const loaded = loadFeodConfig({ rootDir: dir });
    expect(loaded.filepath).toBe(join(dir, "feod.config.js"));
    expect(Object.keys(loaded.config.roots)).toEqual(["source"]);
  });

  it("reads a CommonJS feod.config.cjs", () => {
    const dir = project({ "feod.config.cjs": 'module.exports = { srcRoot: "source" };\n' });
    const loaded = loadFeodConfig({ rootDir: dir });
    expect(loaded.filepath).toBe(join(dir, "feod.config.cjs"));
    expect(Object.keys(loaded.config.roots)).toEqual(["source"]);
  });

  it("rejects two standalone config files", () => {
    const dir = project({ "feod.config.json": "{}", "feod.config.mjs": "export default {};\n" });
    expect(() => loadFeodConfig({ rootDir: dir })).toThrow(/multiple config files/);
  });

  it("rejects a standalone file and package.json#feod", () => {
    const dir = project({
      "package.json": JSON.stringify({ feod: {} }),
      "feod.config.mjs": "export default {};\n",
    });
    expect(() => loadFeodConfig({ rootDir: dir })).toThrow(/keep one source/);
  });

  it("reports a broken JS config with its path", () => {
    const dir = project({ "feod.config.mjs": 'throw new Error("boom");\n' });
    expect(() => loadFeodConfig({ rootDir: dir })).toThrow(/feod\.config\.mjs: boom/);
  });

  it("requires a default export from an ES module", () => {
    const dir = project({ "feod.config.mjs": "export const config = {};\n" });
    expect(() => loadFeodConfig({ rootDir: dir })).toThrow(/default export/);
  });

  const supportsTypeScript = typeof (process.features as { typescript?: string }).typescript === "string";
  it.skipIf(!supportsTypeScript)("reads feod.config.ts when Node strips types", () => {
    const dir = project({
      "feod.config.ts":
        'type Source = { srcRoot: string };\nconst config: Source = { srcRoot: "source" };\nexport default config;\n',
    });
    const loaded = loadFeodConfig({ rootDir: dir });
    expect(loaded.filepath).toBe(join(dir, "feod.config.ts"));
    expect(Object.keys(loaded.config.roots)).toEqual(["source"]);
  });

  it.skipIf(!supportsTypeScript)("reads feod.config.mts from a CommonJS package", () => {
    const dir = project({
      "package.json": JSON.stringify({ type: "commonjs" }),
      "feod.config.mts": 'const config: { srcRoot: string } = { srcRoot: "source" };\nexport default config;\n',
    });
    const loaded = loadFeodConfig({ rootDir: dir });
    expect(loaded.filepath).toBe(join(dir, "feod.config.mts"));
    expect(Object.keys(loaded.config.roots)).toEqual(["source"]);
  });
});

describe("feodConfigSource", () => {
  it("labels standalone JS and package.json sources", () => {
    expect(feodConfigSource(project({ "feod.config.mjs": "export default {};\n" }))).toBe("feod.config.mjs");
    expect(feodConfigSource(project({ "package.json": JSON.stringify({ feod: {} }) }))).toBe("package.json#feod");
    expect(feodConfigSource(project({}))).toBeNull();
  });

  it("detects a config without validating it", () => {
    expect(hasFeodConfig(project({ "feod.config.js": "export default { unknown: true };\n" }))).toBe(true);
    expect(hasFeodConfig(project({}))).toBe(false);
  });
});

describe("normalizeFeodConfig", () => {
  it("rejects unknown fields with a readable path", () => {
    expect(() => normalizeFeodConfig({ nope: 1 }, "inline")).toThrow(FeodConfigError);
    expect(() => normalizeFeodConfig({ nope: 1 }, "inline")).toThrow(/\/nope/);
  });

  it("falls back to the frontend layer set", () => {
    const root = normalizeFeodConfig({}, "inline").roots.src!;
    expect(Object.keys(root.layers)).toEqual(Object.keys(frontendLayers));
  });

  it("rejects a root that escapes the project", () => {
    expect(() => normalizeFeodConfig({ roots: { "../x": {} } }, "inline")).toThrow();
  });

  it("normalizes large-file block limits and a custom counter", () => {
    const count = () => 10;
    const normalized = normalizeFeodConfig(
      {
        extra: {
          largeFiles: {
            thresholds: { ".vue": 20 },
            blocks: { template: 12, style: 8 },
            count,
            files: { "src/./big.vue": { ceiling: 30, plan: "split" } },
          },
        },
      },
      "inline",
    );
    expect(normalized.roots.src!.extra.largeFiles).toEqual({
      thresholds: { default: 400, ".vue": 20 },
      blocks: { template: 12, style: 8 },
      count,
      files: { "src/big.vue": { ceiling: 30, plan: "split" } },
    });
    expect(normalizeFeodConfig({ extra: { largeFiles: {} } }, "inline").roots.src!.extra.largeFiles).toEqual({
      thresholds: { default: 400 },
      files: {},
    });
  });

  it("rejects invalid large-file blocks and non-function counters", () => {
    expect(() => normalizeFeodConfig({ extra: { largeFiles: { blocks: { Template: 10 } } } }, "inline")).toThrow(
      FeodConfigError,
    );
    expect(() => normalizeFeodConfig({ extra: { largeFiles: { blocks: { style: 0 } } } }, "inline")).toThrow(
      FeodConfigError,
    );
    expect(() => normalizeFeodConfig({ extra: { largeFiles: { count: 10 as never } } }, "inline")).toThrow(
      /extra\/largeFiles\/count: must be a function/,
    );
  });

  it("normalizes common coupling limits", () => {
    const normalized = normalizeFeodConfig(
      { extra: { commonCoupling: { maxFanIn: 2, maxFanOut: 3, maxComponentSize: 4, maxComponentEdges: 5 } } },
      "inline",
    );
    expect(normalized.roots.src!.extra.commonCoupling).toEqual({
      maxFanIn: 2,
      maxFanOut: 3,
      maxComponentSize: 4,
      maxComponentEdges: 5,
    });
  });

  it("rejects empty or invalid common coupling policies", () => {
    for (const commonCoupling of [
      {},
      { maxFanIn: -1 },
      { maxFanOut: 1.5 },
      { maxComponentSize: 0 },
      { maxComponentEdges: -1 },
      { maxFanIn: 2, unknown: 1 },
    ]) {
      expect(() => normalizeFeodConfig({ extra: { commonCoupling } }, "inline")).toThrow(FeodConfigError);
    }
  });
});
