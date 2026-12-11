import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { ESLint } from "eslint";
import { clearGraphState, clearInventoryState } from "@o-feod/eslint-structure-plugin";

const rootDir = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(import.meta.url);
const oxlintCli = path.join(path.dirname(require.resolve("oxlint/package.json")), "bin/oxlint");
const eslint = new ESLint({ cwd: rootDir, fix: false });
// Oxlint runs with its own config even when launched from a Vite+ shell.
delete process.env.VP_VERSION;

for (const [owner, source, rule] of [
  ["Product", "@/modules/Cart", null],
  ["Product", "@/modules/Cart/store/cart", "layer-imports"],
  ["Product", "@/modules/Cart/modules/Receipt", "layer-imports"],
  ["Cart", "@/modules/Product", "no-module-cycles"],
]) {
  const shouldFail = rule !== null;
  const fixtureDir = fs.mkdtempSync(path.join(rootDir, "src/modules", owner, "boundary-check-"));
  const filename = path.join(fixtureDir, "BoundaryExample.tsx");
  try {
    clearGraphState();
    clearInventoryState();
    const code = `import '${source}'\n`;
    fs.writeFileSync(filename, code);
    const [result] = await eslint.lintFiles([filename]);
    const eslintBoundary = result.messages.filter(
      (message) => message.ruleId === `feod-structure/${rule}`,
    );
    assert.equal(eslintBoundary.length, shouldFail ? 1 : 0, JSON.stringify(result.messages));
    assert.equal(result.errorCount, shouldFail ? 1 : 0, JSON.stringify(result.messages));
    assert.equal(result.warningCount, 0, JSON.stringify(result.messages));

    const oxlint = spawnSync(
      process.execPath,
      [
        oxlintCli,
        "--config",
        "oxlint.config.ts",
        "--threads=1",
        "--no-ignore",
        "--format=json",
        filename,
      ],
      {
        cwd: rootDir,
        encoding: "utf8",
        timeout: 15_000,
      },
    );
    assert.equal(oxlint.error, undefined);
    assert.equal(oxlint.stderr, "");
    assert.equal(oxlint.status, shouldFail ? 1 : 0, oxlint.stdout);
    const diagnostics = JSON.parse(oxlint.stdout).diagnostics;
    assert.equal(diagnostics.length, shouldFail ? 1 : 0, oxlint.stdout);
    if (shouldFail) {
      assert.equal(diagnostics[0].code, `feod-structure(${rule})`);
      console.log(`ESLint: ${eslintBoundary[0].ruleId}: ${eslintBoundary[0].message}`);
      console.log(`Oxlint: ${diagnostics[0].code}: ${diagnostics[0].message}`);
    } else {
      console.log(`Public API import allowed by both linters: ${source}`);
    }
  } finally {
    fs.rmSync(fixtureDir, { recursive: true, force: true });
  }
}
