import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { Linter } from "eslint";

import {
  checkLargeFile,
  checkLargeFileBlocks,
  createConfig,
  FeodConfigError,
  largeFilesRows,
  parseVueBlocks,
  renderLargeFilesMarkdown,
  type FeodRootConfig,
} from "../src/app/index.js";
import { clearInventoryState } from "../src/modules/Architecture/index.js";

const temporary: string[] = [];
afterEach(() => {
  clearInventoryState();
  temporary.splice(0).forEach(root => fs.rmSync(root, { recursive: true, force: true }));
});

const body = (lines: number) => "x;\n".repeat(lines);

function project(files: string[] = []) {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), "feod-large-"));
  temporary.push(rootDir);
  for (const file of files) {
    fs.mkdirSync(path.dirname(path.join(rootDir, file)), { recursive: true });
    fs.writeFileSync(path.join(rootDir, file), "");
  }
  return rootDir;
}

function lintSource(rootDir: string, file: string, code: string, root: FeodRootConfig, patterns = ["**/*.ts"]) {
  const config = createConfig({ roots: { src: root } }, { rootDir });
  return new Linter({ cwd: rootDir })
    .verify(code, [{ ...config, files: patterns }], {
      filename: path.join(rootDir, file),
    })
    .filter(message => message.ruleId === "feod-structure/large-files")
    .map(message => message.message);
}

function lint(rootDir: string, file: string, lines: number, root: FeodRootConfig) {
  return lintSource(rootDir, file, body(lines), root);
}

const vueSource = [
  "<template>",
  '  <div v-if="ok">',
  '    <template v-if="nested">',
  "      <span>hi</span>",
  "    </template>",
  "  </div>",
  "</template>",
  "",
  "<!-- comment -->",
  '<script setup lang="ts">',
  "// comment",
  'const marker = "</template>";',
  "</script>",
  '<style scoped lang="scss">',
  ".a { color: red; }",
  ".b { color: blue; }",
  "</style>",
  "",
].join("\n");

const registry = (files: Record<string, { ceiling: number; plan: string }> = {}) => ({
  extra: { largeFiles: { thresholds: { default: 10, ".vue": 20 }, files } },
});

describe("checkLargeFile", () => {
  const policy = { thresholds: { default: 10, ".vue": 20 }, files: { "src/big.ts": { ceiling: 30, plan: "split" } } };

  it("applies extension thresholds", () => {
    expect(checkLargeFile("src/a.ts", 10, policy)).toBeUndefined();
    expect(checkLargeFile("src/a.ts", 11, policy)).toEqual({ id: "needsEntry", limit: 10 });
    expect(checkLargeFile("src/a.vue", 20, policy)).toBeUndefined();
    expect(checkLargeFile("src/a.vue", 21, policy)).toEqual({ id: "needsEntry", limit: 20 });
  });

  it("ratchets the registered ceiling down", () => {
    expect(checkLargeFile("src/big.ts", 31, policy)).toEqual({ id: "grew", ceiling: 30 });
    expect(checkLargeFile("src/big.ts", 30, policy)).toBeUndefined();
    expect(checkLargeFile("src/big.ts", 25, policy)).toEqual({ id: "shrank", ceiling: 30 });
    expect(checkLargeFile("src/big.ts", 10, policy)).toEqual({ id: "withinLimit", limit: 10 });
  });

  it("falls back to 400 lines without thresholds", () => {
    expect(checkLargeFile("a.ts", 400, {})).toBeUndefined();
    expect(checkLargeFile("a.ts", 401, {})).toEqual({ id: "needsEntry", limit: 400 });
  });

  it("checks per-block limits with block names, lines and limits", () => {
    const blocks = parseVueBlocks(vueSource);
    expect(checkLargeFileBlocks(blocks, { blocks: { template: 4, style: 1, script: 10 } })).toEqual([
      { id: "blockTooLarge", block: "template", line: 1, limit: 4, lines: 5 },
      { id: "blockTooLarge", block: "style", line: 14, limit: 1, lines: 2 },
    ]);
    expect(checkLargeFileBlocks(blocks, { blocks: { template: 5, style: 2, script: 2 } })).toEqual([]);
    expect(checkLargeFileBlocks(blocks, {})).toEqual([]);
  });
});

describe("parseVueBlocks", () => {
  it("parses template with nested templates, script and style attributes", () => {
    const blocks = parseVueBlocks(vueSource);
    expect(
      blocks.map(block => ({
        name: block.name,
        attributes: block.attributes,
        lines: block.lines,
        startLine: block.startLine,
        endLine: block.endLine,
      })),
    ).toEqual([
      { name: "template", attributes: "", lines: 5, startLine: 1, endLine: 7 },
      { name: "script", attributes: 'setup lang="ts"', lines: 2, startLine: 10, endLine: 13 },
      { name: "style", attributes: 'scoped lang="scss"', lines: 2, startLine: 14, endLine: 17 },
    ]);
    expect(blocks[0]!.content).toContain('<template v-if="nested">');
    expect(blocks[1]!.content).toContain('const marker = "</template>";');
  });

  it("supports custom blocks, CRLF and self-closing blocks; ignores malformed tails", () => {
    const blocks = parseVueBlocks(
      '<i18n lang="json">\r\n{\r\n  "a": 1\r\n}\r\n</i18n>\r\n<docs />\r\n<template>\n<div>unclosed',
    );
    expect(blocks.map(block => [block.name, block.lines, block.startLine, block.endLine])).toEqual([
      ["i18n", 3, 1, 5],
      ["docs", 0, 6, 6],
    ]);
    expect(parseVueBlocks("const value = 1;\n")).toEqual([]);
  });

  it("ignores same-named tags inside attributes and counts blank lines consistently", () => {
    const attrBlocks = parseVueBlocks('<template>\n  <div title="<template>">hi</div>\n</template>\n');
    expect(attrBlocks).toHaveLength(1);
    expect(attrBlocks[0]).toMatchObject({ name: "template", lines: 1, startLine: 1, endLine: 3 });
    expect(parseVueBlocks("<template>\n</template>\n")[0]!.lines).toBe(0);
    expect(parseVueBlocks("<template>\n\n</template>\n")[0]!.lines).toBe(1);
    expect(parseVueBlocks("<template>\n\n\n</template>\n")[0]!.lines).toBe(2);
  });
});

describe("large-files rule", () => {
  it("offers the split-or-register fork for an unregistered file", () => {
    const [message, ...rest] = lint(project(), "src/a.ts", 11, registry());
    expect(rest).toEqual([]);
    expect(message).toContain("src/a.ts has 11 lines, over the 10 limit");
    expect(message).toContain("Split it, or register it in extra.largeFiles.files");
  });

  it("stays quiet within the limit and for an exact ceiling", () => {
    const entry = { "src/big.ts": { ceiling: 15, plan: "split" } };
    expect(lint(project(["src/big.ts"]), "src/a.ts", 10, registry(entry))).toEqual([]);
    expect(lint(project(["src/big.ts"]), "src/big.ts", 15, registry(entry))).toEqual([]);
  });

  it("reports growth, shrinkage and a no-longer-needed entry", () => {
    const entry = { "src/big.ts": { ceiling: 15, plan: "split" } };
    const rootDir = project(["src/big.ts"]);
    expect(lint(rootDir, "src/big.ts", 16, registry(entry))[0]).toContain(
      "grew to 16 lines, past its registry ceiling of 15",
    );
    expect(lint(rootDir, "src/big.ts", 12, registry(entry))[0]).toContain(
      "Lower its ceiling in extra.largeFiles.files from 15 to 12",
    );
    expect(lint(rootDir, "src/big.ts", 9, registry(entry))[0]).toContain("Remove it from extra.largeFiles.files");
  });

  it("reports registered files that no longer exist once per run", () => {
    const entry = { "src/gone.ts": { ceiling: 15, plan: "split" } };
    const rootDir = project();
    expect(lint(rootDir, "src/a.ts", 1, registry(entry))).toEqual([
      expect.stringContaining("'src/gone.ts' is registered"),
    ]);
    expect(lint(rootDir, "src/b.ts", 1, registry(entry))).toEqual([]);
  });

  it("is off without extra.largeFiles and honors ignore", () => {
    const rootDir = project();
    expect(createConfig({ roots: { src: {} } }, { rootDir }).rules["feod-structure/large-files"]).toBe("off");
    expect(lint(rootDir, "src/a.ts", 999, {})).toEqual([]);
    expect(lint(rootDir, "src/gen/a.ts", 999, { ...registry(), ignore: ["src/gen/**"] })).toEqual([]);
  });

  it("counts and parses the full .vue file when the linter supplies only a script block", () => {
    const rootDir = project();
    fs.mkdirSync(path.join(rootDir, "src"));
    fs.writeFileSync(path.join(rootDir, "src/a.vue"), vueSource);
    const config: FeodRootConfig = { extra: { largeFiles: { thresholds: { default: 100, ".vue": 10 } } } };
    const messages = lintSource(rootDir, "src/a.vue", "const marker = 1;\n", config, ["**/*.vue"]);
    expect(messages).toEqual([expect.stringContaining("src/a.vue has 17 lines, over the 10 limit")]);
  });

  it("reports oversized .vue blocks and enforces per-block limits separately", () => {
    const rootDir = project();
    fs.mkdirSync(path.join(rootDir, "src"));
    fs.writeFileSync(path.join(rootDir, "src/a.vue"), vueSource);
    const config: FeodRootConfig = {
      extra: {
        largeFiles: {
          thresholds: { default: 100, ".vue": 20 },
          blocks: { template: 4, style: 1, script: 2 },
        },
      },
    };
    const messages = lintSource(rootDir, "src/a.vue", "const marker = 1;\n", config, ["**/*.vue"]);
    expect(messages).toEqual([
      expect.stringContaining("src/a.vue template block at line 1 has 5 lines, over the 4 limit"),
      expect.stringContaining("src/a.vue style block at line 14 has 2 lines, over the 1 limit"),
    ]);
  });

  it("uses a custom counter over the parsed blocks for effective file lines", () => {
    const rootDir = project();
    fs.mkdirSync(path.join(rootDir, "src"));
    fs.writeFileSync(path.join(rootDir, "src/a.vue"), vueSource);
    const config: FeodRootConfig = {
      extra: {
        largeFiles: {
          thresholds: { default: 100, ".vue": 7 },
          count: ({ blocks }) =>
            blocks.filter(block => block.name !== "style").reduce((total, block) => total + block.lines, 0),
        },
      },
    };
    expect(lintSource(rootDir, "src/a.vue", "const marker = 1;\n", config, ["**/*.vue"])).toEqual([]);
    const styleWeight = 0.5;
    const reduced: FeodRootConfig = {
      extra: {
        largeFiles: {
          thresholds: { default: 100, ".vue": 7 },
          count: ({ blocks }) =>
            blocks.reduce((total, block) => total + block.lines * (block.name === "style" ? styleWeight : 1), 0),
        },
      },
    };
    const messages = lintSource(rootDir, "src/a.vue", "const marker = 1;\n", reduced, ["**/*.vue"]);
    expect(messages).toEqual([expect.stringContaining("src/a.vue has 8 lines, over the 7 limit")]);
  });

  it("rejects an invalid custom counter result", () => {
    const rootDir = project();
    fs.mkdirSync(path.join(rootDir, "src"));
    fs.writeFileSync(path.join(rootDir, "src/a.vue"), vueSource);
    const config: FeodRootConfig = {
      extra: { largeFiles: { thresholds: { default: 100, ".vue": 20 }, count: () => Number.NaN } },
    };
    expect(() => lintSource(rootDir, "src/a.vue", "const marker = 1;\n", config, ["**/*.vue"])).toThrow(
      /extra\.largeFiles\.count for src\/a\.vue returned NaN/,
    );
  });

  it("reads the full .vue file from disk even when script text contains HTML strings", () => {
    const rootDir = project();
    fs.mkdirSync(path.join(rootDir, "src"));
    fs.writeFileSync(path.join(rootDir, "src/a.vue"), vueSource);
    const config: FeodRootConfig = {
      extra: { largeFiles: { thresholds: { default: 100, ".vue": 10 }, blocks: { template: 4 } } },
    };
    const messages = lintSource(rootDir, "src/a.vue", 'const html = "<br /><div>hi</div>";\n', config, ["**/*.vue"]);
    expect(messages).toEqual([
      expect.stringContaining("src/a.vue has 17 lines, over the 10 limit"),
      expect.stringContaining("src/a.vue template block at line 1 has 5 lines, over the 4 limit"),
    ]);
  });

  it("restores shorthand-method counters without relying on the in-process registry", () => {
    const rootDir = project();
    fs.mkdirSync(path.join(rootDir, "src"));
    fs.writeFileSync(path.join(rootDir, "src/a.vue"), vueSource);
    const shorthand = {
      count({ blocks }: { blocks: { name: string; lines: number }[] }) {
        return blocks.filter(block => block.name !== "style").reduce((sum, block) => sum + block.lines, 0);
      },
    };
    const token = `feod-large-files-count:${JSON.stringify({ id: "unregistered", source: shorthand.count.toString() })}`;
    const config = createConfig(
      { roots: { src: { extra: { largeFiles: { thresholds: { default: 100, ".vue": 6 } } } } } },
      { rootDir },
    );
    const [, ruleOptions] = config.rules["feod-structure/large-files"] as [
      string,
      { roots: { src: { largeFiles: { count?: string } } } },
    ];
    ruleOptions.roots.src.largeFiles.count = token;
    const messages = new Linter({ cwd: rootDir })
      .verify("const marker = 1;\n", [{ ...config, files: ["**/*.vue"] }], {
        filename: path.join(rootDir, "src/a.vue"),
      })
      .filter(message => message.ruleId === "feod-structure/large-files")
      .map(message => message.message);
    expect(messages).toEqual([expect.stringContaining("src/a.vue has 7 lines, over the 6 limit")]);
  });
});

describe("extra.largeFiles configuration", () => {
  const build = (largeFiles: unknown) => () => createConfig({ roots: { src: { extra: { largeFiles } as never } } });

  it("requires a ceiling and a plan and valid thresholds", () => {
    expect(build({ files: { "a.ts": { ceiling: 10 } } })).toThrow(FeodConfigError);
    expect(build({ files: { "a.ts": { ceiling: 10, plan: "" } } })).toThrow(FeodConfigError);
    expect(build({ thresholds: { ts: 10 } })).toThrow(FeodConfigError);
    expect(build({ thresholds: { default: 0 } })).toThrow(FeodConfigError);
  });

  it("replaces the registry per root", () => {
    const config = createConfig({
      rootDefault: registry({ "a.ts": { ceiling: 20, plan: "split" } }),
      roots: { src: {}, core: { extra: { largeFiles: { files: {} } } } },
    });
    const roots = (
      config.rules["feod-structure/large-files"] as [
        string,
        { roots: Record<string, { largeFiles: { files: object } }> },
      ]
    )[1].roots;
    expect(Object.keys(roots.src!.largeFiles.files)).toEqual(["a.ts"]);
    expect(Object.keys(roots.core!.largeFiles.files)).toEqual([]);
  });
});

describe("large-files report", () => {
  const registered = {
    "src/small.ts": { ceiling: 50, plan: "keep | trim" },
    "src/big.vue": { ceiling: 90, plan: "split\ninto parts" },
    "src/gone.ts": { ceiling: 70, plan: "removed" },
  };

  it("lists registered files with current sizes, biggest ceiling first", () => {
    const rootDir = project();
    fs.mkdirSync(path.join(rootDir, "src"));
    fs.writeFileSync(path.join(rootDir, "src/small.ts"), body(12));
    fs.writeFileSync(path.join(rootDir, "src/big.vue"), body(80));
    const rows = largeFilesRows({ rootDir, policy: { thresholds: { default: 10, ".vue": 20 }, files: registered } });
    expect(rows).toEqual([
      { file: "src/big.vue", lines: 80, ceiling: 90, plan: "split\ninto parts", limit: 20 },
      { file: "src/gone.ts", lines: null, ceiling: 70, plan: "removed", limit: 10 },
      { file: "src/small.ts", lines: 12, ceiling: 50, plan: "keep | trim", limit: 10 },
    ]);
  });

  it("counts lines the way the rule does", () => {
    const rootDir = project(["a.ts"]);
    fs.writeFileSync(path.join(rootDir, "a.ts"), body(401));
    const [row] = largeFilesRows({ rootDir, policy: { files: { "a.ts": { ceiling: 450, plan: "x" } } } });
    expect(row).toMatchObject({ lines: 401, limit: 400 });
    expect(checkLargeFile("a.ts", row!.lines!, { files: { "a.ts": { ceiling: 450, plan: "x" } } })?.id).toBe("shrank");
  });

  it("uses the custom counter on block files in the report", () => {
    const rootDir = project();
    fs.mkdirSync(path.join(rootDir, "src"));
    fs.writeFileSync(path.join(rootDir, "src/a.vue"), vueSource);
    const [row] = largeFilesRows({
      rootDir,
      policy: {
        thresholds: { default: 10, ".vue": 20 },
        count: ({ blocks }) => blocks.filter(block => block.name !== "style").reduce((n, block) => n + block.lines, 0),
        files: { "src/a.vue": { ceiling: 30, plan: "split" } },
      },
    });
    expect(row).toMatchObject({ file: "src/a.vue", lines: 7, ceiling: 30, limit: 20 });
  });

  it("renders a table with caller-provided wording and escaped cells", () => {
    const rows = [
      { file: "src/a.ts", lines: 80, ceiling: 90, plan: "keep | trim\nlater", limit: 10 },
      { file: "src/gone.ts", lines: null, ceiling: 70, plan: "x", limit: 10 },
    ];
    expect(renderLargeFilesMarkdown(rows)).toBe(
      [
        "# Large files",
        "",
        "| File | Lines | Ceiling | Split plan |",
        "| --- | ---: | ---: | --- |",
        "| `src/a.ts` | 80 | 90 | keep \\| trim later |",
        "| `src/gone.ts` | — | 70 | x |",
        "",
      ].join("\n"),
    );
    expect(
      renderLargeFilesMarkdown(rows.slice(0, 1), {
        title: "Реестр",
        intro: "Вводный текст.",
        columns: { file: "Файл", lines: "Строк", ceiling: "Потолок", plan: "План" },
        missing: "нет",
      }),
    ).toBe(
      [
        "# Реестр",
        "",
        "Вводный текст.",
        "",
        "| Файл | Строк | Потолок | План |",
        "| --- | ---: | ---: | --- |",
        "| `src/a.ts` | 80 | 90 | keep \\| trim later |",
        "",
      ].join("\n"),
    );
    expect(renderLargeFilesMarkdown([])).toBe(
      "# Large files\n\n| File | Lines | Ceiling | Split plan |\n| --- | ---: | ---: | --- |\n",
    );
  });
});
