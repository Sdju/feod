# @o-feod/config

FEOD project configuration shared by `@o-feod/analyzer`, the ESLint and Oxlint plugins and tooling (for example the FEOD agent skill).

- `loadFeodConfig({ rootDir })` reads `package.json#feod`, `feod.config.json` or an executable `feod.config.{js,mjs,cjs,ts,mts,cts}` (exactly one source), validates it against the schema and returns normalized roots. ESM configs need Node.js 20.19+; TypeScript configs need native type stripping.
- `hasFeodConfig(rootDir)` / `feodConfigSource(rootDir)` report whether a directory declares a project and which source it uses.
- `normalizeFeodConfig(config, source)` does the same for an inline object.
- `feodSchema` is the JSON Schema of the configuration.
- `frontendLayers`, `backendLayers`, `libraryLayers`, `cliLayers` are the built-in layer sets.
- Policy types (`ModulePolicy`, `CyclesPolicy`, …) are re-exported by the plugins.

It has no dependency on ESLint, Oxlint or any rule implementation.
