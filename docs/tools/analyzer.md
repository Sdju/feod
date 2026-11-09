---
title: Analyzer
---

# Analyzer

`@o-feod/analyzer` строит граф зависимостей FEOD-проекта: inventory модулей, рёбра
между владельцами модулей, импортёры из pages/app и циклы. ESLint- и Oxlint-плагины
берут отсюда cycle-граф; skill CLI вызывает тот же API командой `feod analyze`.
Пакет можно ставить отдельно, без линтера.

Он не зависит от ESLint и Oxlint. Пути резолвятся offline-правилами FEOD (алиасы,
относительные пути, `aliasPrefix`) и не запускают import resolver проекта.

## Установка

```sh
pnpm add -D @o-feod/analyzer
```

`@o-feod/eslint-structure-plugin` и `@o-feod/oxlint-structure-plugin` подтягивают
analyzer как зависимость. Плагины реэкспортируют `analyzeProject`, `buildModuleGraph`,
`buildFileGraph` и `buildInventory`.

## Отчёт

```js
import { analyzeProject, renderAnalyzeText } from "@o-feod/analyzer";

const report = analyzeProject(process.cwd());
console.log(renderAnalyzeText(report));
```

JSON сериализуется целиком: `moduleEdges`, `importedBy` (включая pages и app),
`moduleCycles`, `fileCycles`, `layerEdges`. `analyzeProject(rootDir, { module: "Cart", files: true })`
ограничивает отчёт одним модулем и при необходимости добавляет сырой список файловых рёбер.

Skill CLI (без установки пакетов в проект):

```sh
node scripts/feod.mjs analyze --json
node scripts/feod.mjs analyze --json --module Cart
node scripts/feod.mjs analyze --workspaces --json
```

`info` — конфиг, слои и drift на диске. `analyze` — фактические импорты. Нарушения
матрицы слоёв ловят [правила линтера](/linting/).
