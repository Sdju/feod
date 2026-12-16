import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { Linter } from "eslint";

import {
  analyzeCommonCoupling,
  clearGraphState,
  clearInventoryState,
  createConfig,
  type FeodConfig,
} from "../src/app/index.js";

const temporary: string[] = [];

function project(files: Record<string, string>): string {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), "feod-common-coupling-"));
  temporary.push(rootDir);
  for (const [filename, contents] of Object.entries(files)) {
    const target = path.join(rootDir, filename);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, contents);
  }
  return rootDir;
}

function lint(rootDir: string, config: FeodConfig, filename: string, code: string) {
  return new Linter({ cwd: rootDir }).verify(code, [{ ...createConfig(config, { rootDir }), files: ["**/*.ts"] }], {
    filename: path.join(rootDir, filename),
  });
}

afterEach(() => {
  clearGraphState();
  clearInventoryState();
  temporary.splice(0).forEach(rootDir => fs.rmSync(rootDir, { recursive: true, force: true }));
});

const graphFiles = {
  "src/app/main.ts": "export const main = 1;\n",
  "src/common/a.ts": 'import { b } from "./b"; import { c } from "./c"; export const a = b + c;\n',
  "src/common/b.ts": 'import { c } from "./c"; export const b = c;\n',
  "src/common/c.ts": "export const c = 1;\n",
  "src/common/d.ts": 'import { e } from "./e"; export const d = e;\n',
  "src/common/e.ts": 'import { d } from "./d"; export const e = d;\n',
};

describe("analyzeCommonCoupling", () => {
  it("measures fan-in, fan-out, internal edges and weak components in common", () => {
    const rootDir = project(graphFiles);
    const analysis = analyzeCommonCoupling({ rootDir, srcRoot: "src" });
    expect(analysis.commonDir).toBe("src/common");
    expect(analysis.edges).toEqual([
      { from: "src/common/a.ts", to: "src/common/b.ts" },
      { from: "src/common/a.ts", to: "src/common/c.ts" },
      { from: "src/common/b.ts", to: "src/common/c.ts" },
      { from: "src/common/d.ts", to: "src/common/e.ts" },
      { from: "src/common/e.ts", to: "src/common/d.ts" },
    ]);
    expect(analysis.nodes).toEqual([
      { file: "src/common/a.ts", fanIn: 0, fanOut: 2, degree: 2 },
      { file: "src/common/b.ts", fanIn: 1, fanOut: 1, degree: 2 },
      { file: "src/common/c.ts", fanIn: 2, fanOut: 0, degree: 2 },
      { file: "src/common/d.ts", fanIn: 1, fanOut: 1, degree: 2 },
      { file: "src/common/e.ts", fanIn: 1, fanOut: 1, degree: 2 },
    ]);
    expect(analysis.components).toEqual([
      {
        files: ["src/common/a.ts", "src/common/b.ts", "src/common/c.ts"],
        edges: 3,
        cyclic: false,
      },
      {
        files: ["src/common/d.ts", "src/common/e.ts"],
        edges: 2,
        cyclic: true,
      },
    ]);
  });

  it("uses configured layer directories and ignores outer-layer imports", () => {
    const rootDir = project({
      "src/app/main.ts": "export {};\n",
      "src/shared/a.ts": 'import { b } from "./b"; import { app } from "../app/main"; export const a = b + app;\n',
      "src/shared/b.ts": "export const b = 1;\n",
    });
    const analysis = analyzeCommonCoupling({ rootDir, srcRoot: "src", layerDirs: { common: "shared" } });
    expect(analysis.commonDir).toBe("src/shared");
    expect(analysis.edges).toEqual([{ from: "src/shared/a.ts", to: "src/shared/b.ts" }]);
    expect(analysis.nodes).toEqual([
      { file: "src/shared/a.ts", fanIn: 0, fanOut: 1, degree: 1 },
      { file: "src/shared/b.ts", fanIn: 1, fanOut: 0, degree: 1 },
    ]);
  });
});

describe("common-coupling rule", () => {
  const policy: FeodConfig = {
    extra: {
      commonCoupling: {
        maxFanOut: 1,
        maxFanIn: 1,
        maxComponentSize: 2,
        maxComponentEdges: 2,
      },
    },
  };

  it("reports element and component limits on common files", () => {
    const rootDir = project(graphFiles);
    const messages = lint(rootDir, policy, "src/common/a.ts", graphFiles["src/common/a.ts"]);
    expect(messages.map(message => message.ruleId)).toEqual([
      "feod-structure/common-coupling",
      "feod-structure/common-coupling",
      "feod-structure/common-coupling",
    ]);
    expect(messages.map(message => message.messageId)).toEqual([
      "commonFanOut",
      "commonComponentSize",
      "commonComponentEdges",
    ]);
    expect(messages[0]!.message).toContain("'src/common/a.ts' imports 2 common elements, over maxFanOut=1");
    expect(messages[1]!.message).toContain("has 3 elements, over maxComponentSize=2");
    expect(messages[2]!.message).toContain("has 3 internal edges, over maxComponentEdges=2");
  });

  it("deduplicates component diagnostics and reports fan-in/fan-out on every lint of the element", () => {
    const rootDir = project(graphFiles);
    const first = lint(rootDir, policy, "src/common/a.ts", graphFiles["src/common/a.ts"]);
    expect(first).toHaveLength(3);
    const repeat = lint(rootDir, policy, "src/common/a.ts", graphFiles["src/common/a.ts"]);
    expect(repeat.map(message => message.messageId)).toEqual(["commonFanOut"]);
    const second = lint(rootDir, policy, "src/common/c.ts", graphFiles["src/common/c.ts"]);
    expect(second.map(message => message.messageId)).toEqual(["commonFanIn"]);
    expect(second[0]!.message).toContain("is imported by 2 common elements, over maxFanIn=1");
  });

  it("replaces inherited rootDefault extra.commonCoupling in root overrides", () => {
    const rootDir = project(graphFiles);
    const config: FeodConfig = {
      rootDefault: { extra: { commonCoupling: { maxFanOut: 1, maxComponentSize: 2 } } },
      roots: { src: { extra: { commonCoupling: { maxFanOut: 5 } } } },
    };
    expect(lint(rootDir, config, "src/common/a.ts", graphFiles["src/common/a.ts"])).toEqual([]);
  });

  it("is off by default and only checks files inside the common layer", () => {
    const rootDir = project(graphFiles);
    expect(createConfig(policy, { rootDir }).rules["feod-structure/common-coupling"]).toEqual([
      "error",
      expect.objectContaining({ roots: expect.objectContaining({ src: expect.objectContaining({ enabled: true }) }) }),
    ]);
    expect(createConfig({}, { rootDir }).rules["feod-structure/common-coupling"]).toBe("off");
    expect(lint(rootDir, policy, "src/app/main.ts", graphFiles["src/app/main.ts"])).toEqual([]);
  });
});
