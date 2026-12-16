# @o-feod/analyzer

Graphs, filesystem inventory, compact project briefings and JSON/text reports of a
FEOD project. The ESLint and Oxlint plugins use this package for cycle detection;
the agent skill CLI uses it for `feod map` and `feod analyze`. You can also depend
on it directly, without a linter.

It has no dependency on ESLint or Oxlint. Path resolution is the offline FEOD
fallback (aliases, relative paths, `aliasPrefix`); it does not run project
import resolvers.

## Install

```sh
pnpm add -D @o-feod/analyzer
```

Installing `@o-feod/eslint-structure-plugin` or `@o-feod/oxlint-structure-plugin`
pulls this package in as well. The plugins re-export `mapProject`, `analyzeProject`,
`generateProjectDag`, `buildModuleGraph`, `buildFileGraph` and `buildInventory`.

## Briefing

`mapProject` is the compact view for agents: layers, module cards (importer
*counts*, not every file), edges, cycles, profile and drift. Importer file lists
appear only when a module is selected.

```js
import { mapProject, renderMapText } from "@o-feod/analyzer";

const brief = mapProject(process.cwd());
console.log(renderMapText(brief));
```

`mapProject(rootDir, { module: "Cart" })` limits the brief to one module and
includes its importer files.

## Reports

```js
import { analyzeProject, renderAnalyzeText } from "@o-feod/analyzer";

const report = analyzeProject(process.cwd());
console.log(renderAnalyzeText(report));
// JSON-serializable: module edges, importers from pages/app, cycles.
```

`analyzeProject(rootDir, { module: "Cart", files: true })` limits the report to
one module and optionally includes the raw file-level edge list.

Skill CLI: `feod map` is the briefing; `info` is disk/config only; `analyze` is
the full import dump including every importer file.

## Module DAG

`generateProjectDag(rootDir, { module })` runs the analyzer and condenses every
strongly connected component with a cycle into one node, so the result is always
a directed acyclic graph. `buildProjectDag(report)` does the same for an existing
`ProjectReport`; `buildRootDag(rootReport)` works on one root.

```js
import { generateProjectDag, renderDagMermaid, renderDagDot, renderDagText } from "@o-feod/analyzer";

const dag = generateProjectDag(process.cwd());
console.log(renderDagMermaid(dag));
console.log(renderDagDot(dag));
console.log(renderDagText(dag));
```

Each `DagNode` has `id`, `label`, `modules`, `paths` and `cyclic`; a collapsed
cycle lists all member modules and is labeled `A + B`. `edges` are deduplicated
between condensed nodes with a `count` of original module edges, `order` is a
topological order of node ids, and `cycles` keeps the analyzer's original module
cycle paths. Acyclic nodes contain exactly one module.

Skill CLI: `feod dag` prints Mermaid by default; use `--format dot|text|json`
(or `--json`) and `--module <name>` to limit the DAG to a module and its direct
edge endpoints. Workspace mode works like `map`: use `--workspaces` or run in a
workspace root without its own FEOD config.

## Common coupling

`analyzeCommonCoupling(options)` measures value-import coupling between source
files in the `common` layer of one root. It returns files with `fanIn`,
`fanOut`, `degree`, internal `edges` and weakly connected `components` (with
their edge count and whether they contain a cycle). Isolated files without
internal common imports are omitted. No linter dependency is needed.

```js
import { analyzeCommonCoupling } from "@o-feod/analyzer";

const analysis = analyzeCommonCoupling({ rootDir: process.cwd(), srcRoot: "src" });
```

The ESLint/Oxlint rule `feod-structure/common-coupling` uses this API and
enforces optional `maxFanIn`, `maxFanOut`, `maxComponentSize` and
`maxComponentEdges` limits from `extra.commonCoupling`.

## Entity inspection

`inspectEntity(rootDir, query, { depth, direction })` resolves one module name
or path, or one project-relative source file path, and returns its metadata and
connections up to the requested depth. Module entities traverse the module-owner
graph (`ModuleReport.moduleEdges`) and include direct importers from all layers;
file entities traverse the file-level value-import graph. `direction` is `both`
by default, `in` or `out`; `depth` defaults to `1`. Each connection carries the
shortest `depth` and `via` id chain.

```js
import { inspectEntity, renderEntityText } from "@o-feod/analyzer";

const inspection = inspectEntity(process.cwd(), "Cart", { depth: 2 });
console.log(renderEntityText(inspection));
```

Skill CLI:

```sh
node scripts/feod.mjs entity Cart --depth 2
node scripts/feod.mjs entity src/common/format.ts --depth 2 --direction both
node scripts/feod.mjs entity format.ts --direction in --json
```

## Lower-level API

`buildInventory`, `buildModuleGraph`, `buildFileGraph`, `listDependencies`,
`extractStaticDependencies` and `resolveImportOffline` are the same functions
the linters call. `ModuleGraph.edges` is a `Map` (not JSON-safe); prefer
`analyzeProject` for serialized output.

## Graph benchmark

From the repository root, build the analyzer and run the synthetic file graph benchmark.

```sh
pnpm --filter @o-feod/analyzer... build
node scripts/bench-analyzer.mjs 5000 3
```

The arguments control file count and repetitions. Each file has two runtime dependencies
and a type-only import. Timings include file discovery, parsing, resolution and cycle
detection. Fixture creation, cleanup and graph assertions are outside the timed section.

## Import paths

Transit adapters have distinct names such as `agents/a` and `agents/b`. Pass the
full adapter name to the `module` filter to inspect its importers and edges.
An importer with `viaPublicApi: false` and `allowedImplementation: true` accesses
an implementation under the configured parent/child policy or its own transit
container's private core. These imports stay in the report and do not increase
`deepImports`. Use the linter to enforce visibility and layer permissions.
