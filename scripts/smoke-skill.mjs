#!/usr/bin/env node
/**
 * Smoke test of the delivered skill as a user receives it: skills/feod is copied into an empty
 * directory (spaces and non-ASCII in the path, no node_modules, no repository around it) and
 * `feod info` and `feod map` are run against a throwaway project. Run after `pnpm run skill:pack`.
 */
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const source = join(dirname(fileURLToPath(import.meta.url)), "..", "skills", "feod");
const failures = [];
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : detail ? `: ${detail}` : ""}`);
  if (!ok) failures.push(name);
};

const sandbox = mkdtempSync(join(tmpdir(), "feod smoke тест "));
const skill = join(sandbox, "skill dir", "feod");
cpSync(source, skill, { recursive: true });

const project = join(sandbox, "project");
mkdirSync(join(project, "src/modules/Cart"), { recursive: true });
writeFileSync(join(project, "src/modules/Cart/index.ts"), "export {}\n");
writeFileSync(join(project, "package.json"), JSON.stringify({ feod: { layerDirs: { global: "globals" } } }));

const script = join(skill, "scripts/feod.mjs");
const run = args => spawnSync(process.execPath, [script, ...args], { cwd: project, encoding: "utf8" });

check("SKILL.md delivered", existsSync(join(skill, "SKILL.md")));
check("references delivered", existsSync(join(skill, "references/rules.md")));

const text = run(["info"]);
check("info exits 0", text.status === 0, text.stderr);
check("info lists the module", text.stdout.includes("Cart  index.ts"), text.stdout);

const json = run(["info", "--json"]);
let parsed;
try {
  parsed = JSON.parse(json.stdout);
} catch (error) {
  check("info --json is JSON", false, String(error));
}
if (parsed) {
  check("info --json reads package.json#feod", parsed.configSource === "package.json#feod");
  check("info --json finds the module", parsed.roots[0]?.modules[0]?.name === "Cart");
}

mkdirSync(join(project, "src/pages"), { recursive: true });
writeFileSync(join(project, "src/pages/cart.ts"), 'import { Cart } from "@/modules/Cart";\nexport {}\n');
const mapped = run(["map", "--json"]);
let brief;
try {
  brief = JSON.parse(mapped.stdout);
} catch (error) {
  check("map --json is JSON", false, String(error));
}
if (brief) {
  check("map exits 0", mapped.status === 0, mapped.stderr);
  const cart = brief.roots?.[0]?.modules?.find(module => module.name === "Cart");
  check("map counts page importers", cart?.importedBy?.count >= 1, mapped.stdout);
  check("map omits importer files by default", cart?.importedBy?.files === undefined, mapped.stdout);
}
const analyze = run(["analyze", "--json"]);
let analyzed;
try {
  analyzed = JSON.parse(analyze.stdout);
} catch (error) {
  check("analyze --json is JSON", false, String(error));
}
if (analyzed) {
  check("analyze exits 0", analyze.status === 0, analyze.stderr);
  const cart = analyzed.roots?.[0]?.modules?.find(module => module.name === "Cart");
  check(
    "analyze lists page importers",
    Boolean(cart?.importedBy?.some(item => item.fromFile === "src/pages/cart.ts")),
    analyze.stdout,
  );
}
const entity = run(["entity", "Cart", "--json"]);
let inspected;
try {
  inspected = JSON.parse(entity.stdout);
} catch (error) {
  check("entity --json is JSON", false, String(error));
}
if (inspected) {
  check("entity exits 0", entity.status === 0, entity.stderr);
  check("entity resolves Cart", inspected.entity?.id === "src/modules/Cart", entity.stdout);
}

const jsProject = join(sandbox, "js project");
mkdirSync(join(jsProject, "source/modules/Cart"), { recursive: true });
writeFileSync(join(jsProject, "source/modules/Cart/index.ts"), "export {}\n");
writeFileSync(join(jsProject, "feod.config.mjs"), 'export default { srcRoot: "source" };\n');
const js = run(["info", "--root", jsProject]);
check(
  "info reads feod.config.mjs",
  js.status === 0 && js.stdout.includes("config:  feod.config.mjs"),
  js.stderr || js.stdout,
);

const workspace = join(sandbox, "workspace");
mkdirSync(join(workspace, "packages/app/src/modules/Cart"), { recursive: true });
writeFileSync(join(workspace, "pnpm-workspace.yaml"), "packages:\n  - packages/**\n");
writeFileSync(join(workspace, "packages/app/package.json"), JSON.stringify({ feod: {} }));
writeFileSync(join(workspace, "packages/app/src/modules/Cart/index.ts"), "export {}\n");
const workspaceRun = run(["info", "--root", workspace, "--workspaces", "--json"]);
let workspaceJson;
try {
  workspaceJson = JSON.parse(workspaceRun.stdout);
} catch (error) {
  check("workspace info is JSON", false, String(error));
}
if (workspaceJson) {
  check("workspace info lists the project", workspaceJson.projects[0]?.path === "packages/app");
  check(
    "workspace project reads package.json#feod",
    workspaceJson.projects[0]?.info?.configSource === "package.json#feod",
  );
}
const workspaceRoot = run(["info", "--root", workspace]);
check(
  "workspace root lists nested projects",
  workspaceRoot.status === 0 && workspaceRoot.stdout.includes("workspace (1 FEOD project)"),
  workspaceRoot.stderr || workspaceRoot.stdout,
);

check("unknown command fails", run(["nope"]).status === 64);

const links = [...readFileSync(join(skill, "SKILL.md"), "utf8").matchAll(/\]\((references\/[^)#]+)\)/g)];
for (const [, link] of links) check(`link ${link}`, existsSync(join(skill, link)));

rmSync(sandbox, { recursive: true, force: true });
if (failures.length) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log("\nskill smoke passed");
