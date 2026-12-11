---
title: Analyzer
---

# Analyzer

`@o-feod/analyzer` строит граф зависимостей FEOD-проекта: inventory модулей, рёбра
между владельцами модулей, импортёры из pages/app и циклы. Для агентов есть компактный
брифинг `mapProject`: слои, карточки модулей со счётчиками, drift профиля. ESLint- и
Oxlint-плагины берут отсюда cycle-граф; skill CLI вызывает тот же API командами
`feod map` и `feod analyze`. Пакет можно ставить отдельно, без линтера.

Он не зависит от ESLint и Oxlint. Пути резолвятся offline-правилами FEOD (алиасы,
относительные пути, `aliasPrefix`) и не запускают import resolver проекта.

## Установка

```sh
pnpm add -D @o-feod/analyzer
```

`@o-feod/eslint-structure-plugin` и `@o-feod/oxlint-structure-plugin` подтягивают
analyzer как зависимость. Плагины реэкспортируют `mapProject`, `analyzeProject`,
`buildModuleGraph`, `buildFileGraph` и `buildInventory`.

## Отчёт

```js
import { mapProject, renderMapText, analyzeProject, renderAnalyzeText } from "@o-feod/analyzer";

const brief = mapProject(process.cwd());
console.log(renderMapText(brief));
```

`mapProject` сериализуется целиком: слои, карточки модулей (`importedBy.count` и слои,
без списка файлов), `moduleEdges`, циклы, `findings`. Список импортёров появляется
только в `mapProject(rootDir, { module: "Cart" })`. Полный дамп рёбер — `analyzeProject`;
`{ files: true }` добавляет сырой файловый граф.

Skill CLI (без установки пакетов в проект):

```sh
node scripts/feod.mjs map --json
node scripts/feod.mjs map --json --module Cart
node scripts/feod.mjs map --workspaces --json
```

В корне workspace без собственного FEOD-конфига `map` сам обходит вложенные проекты.
`info` — только конфиг, слои и drift на диске. `analyze` — каждый файл-импортёр.
Нарушения матрицы слоёв ловят [правила линтера](/linting/).
