# @o-feod/analyzer

Graphs, filesystem inventory and JSON/text reports of a FEOD project. The ESLint
and Oxlint plugins use this package for cycle detection; the agent skill CLI uses
it for `feod analyze`. You can also depend on it directly, without a linter.

It has no dependency on ESLint or Oxlint. Path resolution is the offline FEOD
fallback (aliases, relative paths, `aliasPrefix`); it does not run project
import resolvers.

## Install

```sh
pnpm add -D @o-feod/analyzer
```

Installing `@o-feod/eslint-structure-plugin` or `@o-feod/oxlint-structure-plugin`
pulls this package in as well.

## Reports

```js
import { analyzeProject, renderAnalyzeText } from "@o-feod/analyzer";

const report = analyzeProject(process.cwd());
console.log(renderAnalyzeText(report));
// JSON-serializable: module edges, importers from pages/app, cycles.
```

`analyzeProject(rootDir, { module: "Cart", files: true })` limits the report to
one module and optionally includes the raw file-level edge list.

`info` in the skill CLI is the disk/config inventory. `analyze` is the import
graph: who imports whom, including pages and app into modules.

## Lower-level API

`buildInventory`, `buildModuleGraph`, `buildFileGraph`, `listDependencies`,
`extractStaticDependencies` and `resolveImportOffline` are the same functions
the linters call. `ModuleGraph.edges` is a `Map` (not JSON-safe); prefer
`analyzeProject` for serialized output.
