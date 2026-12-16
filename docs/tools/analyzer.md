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
`generateProjectDag`, `renderDagMermaid`, `renderDagDot`, `renderDagText`,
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

## DAG модулей

`generateProjectDag(rootDir)` (или `buildProjectDag(analyzeProject(rootDir))`) сворачивает
каждую сильносвязную компоненту с циклом в один узел и возвращает ориентированный
ациклический граф. `buildRootDag(rootReport)` делает это для одного корня. Каждый узел
содержит `id`, `label`, `modules`, `paths` и `cyclic`; у свёрнутого цикла `label` — это
`A + B`, а `modules` перечисляет всех участников. Рёбра между узлами дедуплицированы и
хранят `count` исходных рёбер, `order` — топологический порядок id (для каждого ребра
`from -> to` узел `from` идёт раньше), `cycles` — исходные найденные циклы. В ациклическом
графе каждый узел содержит ровно один модуль.

```js
import { generateProjectDag, renderDagMermaid, renderDagDot, renderDagText } from "@o-feod/analyzer";

const dag = generateProjectDag(process.cwd());
console.log(renderDagMermaid(dag));
// также renderDagDot(dag) и renderDagText(dag)
```

CLI печатает Mermaid по умолчанию; формат задаётся `--format dot|text|json` или `--json`.
`--module Cart` оставляет выбранный модуль и концы его прямых рёбер. В workspace без
собственного конфига `dag` обходит вложенные проекты; `--workspaces` принудительно.

```sh
node scripts/feod.mjs dag --format mermaid
node scripts/feod.mjs dag --format dot
node scripts/feod.mjs dag --json --module Cart
```

## Связанность common

`analyzeCommonCoupling({ rootDir, srcRoot })` считает value-импорты между файлами
слоя `common`: `fanIn`, `fanOut`, `degree`, внутренние рёбра и слабосвязанные
компоненты с числом рёбер и признаком цикла. Изолированные файлы без внутренних
связей в анализ не входят. Правило `common-coupling` использует этот API.

## Запрос сущности

`inspectEntity(rootDir, query, { depth, direction })` находит модуль по имени/пути
или исходный файл по пути и возвращает метаданные и связи до указанной глубины.
Для модуля обход идёт по графу модулей (`moduleEdges`) и дополнительно перечисляет
прямых импортёров из всех слоёв; для файла — по файловому графу value-импортов.
`direction` — `both` (по умолчанию), `in` или `out`; `depth` по умолчанию `1`.
Каждая связь содержит кратчайшую `depth` и цепочку `via`. `renderEntityText`
печатает текстовый вид, а `EntityQueryError` сообщает о ненайденной или
неоднозначной сущности.

```sh
node scripts/feod.mjs entity Cart --depth 2
node scripts/feod.mjs entity src/common/format.ts --depth 2 --direction both
node scripts/feod.mjs entity format.ts --direction in --json
```

## Как читать граф

Анализатор разбирает синтаксис JavaScript и TypeScript, а в Vue и Svelte отдельно
обрабатывает каждый встроенный блок `<script>`. В файловый граф попадают импорты
значений, реэкспорты и вызовы `import()` и `require()` с литеральным путём.
Импорты только типов, в том числе `import { type User }`, в этот граф не входят.

Для каждой сильносвязной компоненты с циклом отчёт показывает один замкнутый путь
по реальным зависимостям. Устранение этого пути может выявить другой цикл в той же группе.

Вычисляемые пути и блоки, которые парсер не смог разобрать, пропускаются.
Поэтому пустой список циклов относится только к распознанным и разрешённым импортам.

## Сквозные модули и доступ к реализации

Для `transitModules: ["agents"]` карта различает контейнер `agents` и адаптеры
`agents/a`, `agents/b`. Чтобы увидеть файлы, которые импортируют конкретный
адаптер, выполните `feod map --module agents/a`. Цикл между адаптерами
отображается как `agents/a → agents/b → agents/a`.

В списке импортёров у каждого пути есть пометка.

| Пометка | Что означает |
| --- | --- |
| `public` | Импорт через публичный вход владельца файла, с учётом `modules.publicEntries`. |
| `implementation` | Доступ к реализации разрешён настройками `parentImports` или `childImportsParent`, либо адаптер обращается к ядру `_` своего контейнера. |
| `deep` | Импорт внутреннего файла без такого разрешения. |

В JSON разрешённый доступ к реализации сохраняет `viaPublicApi: false` и получает
`allowedImplementation: true`. В `deepImports` попадает только последняя категория.
Проверку видимости публичных входов и направлений между слоями выполняет линтер.
