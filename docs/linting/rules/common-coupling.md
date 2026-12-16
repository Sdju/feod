---
title: common-coupling
---

# feod-structure/common-coupling

Ограничение внутренней связанности элементов `common`.

Выключено в `recommended` и `strict`. Включается настройками проекта. Autofix отсутствует. Поддерживается ESLint и Oxlint.

## Зачем нужно

`common` предназначен для небольших слабо связанных сущностей. Если файлы
внутри `common` начинают сильно зависеть друг от друга, это сигнал собрать
связанную группу в отдельный модуль. Правило измеряет value-импорты **внутри
`common`** и сообщает о превышении заданных лимитов.

Метрики строятся по файловому графу:

- `fanOut` — сколько разных элементов `common` импортирует файл;
- `fanIn` — сколько разных элементов `common` импортируют файл;
- компонента — слабосвязанная группа файлов `common`;
- `edges` компоненты — число направленных внутренних зависимостей в ней.

Импорты из `common` в вышележащие слои и из них в `common` в связанность
внутри `common` не входят. Явные type-only импорты и неразрешённые offline-резолвером
пути не учитываются. Изолированные файлы без внутренних связей в узлы анализа
не попадают и лимиты не нарушают.

## Примеры

```ts
// src/common/a.ts
import { b } from './b';
import { c } from './c';

// src/common/b.ts
import { c } from './c';
```

Здесь у `src/common/a.ts` `fanOut = 2`, у `src/common/c.ts` `fanIn = 2`,
а компонента `a.ts, b.ts, c.ts` содержит `3` ребра.

### Ошибка

При `maxFanOut: 1`, `maxComponentSize: 2`, `maxComponentEdges: 2`:

```text
FEOD: common element 'src/common/a.ts' imports 2 common elements, over maxFanOut=1. Extract the coupled group into a module.
FEOD: common dependency group (src/common/a.ts, src/common/b.ts, src/common/c.ts) has 3 elements, over maxComponentSize=2. Extract the group into a module.
FEOD: common dependency group (src/common/a.ts, src/common/b.ts, src/common/c.ts) has 3 internal edges, over maxComponentEdges=2. Extract the group into a module.
```

### Корректно

После вынесения связанной группы в модуль или при более высоких лимитах
внутренние метрики `common` укладываются в пороги. Например, для одиночной
зависимости `b.ts -> c.ts` при `maxComponentSize: 2` и `maxComponentEdges: 1`
нарушений нет.

## Настройка

```js
createConfig({
  extra: {
    commonCoupling: {
      maxFanIn: 3,
      maxFanOut: 3,
      maxComponentSize: 4,
      maxComponentEdges: 6,
    },
  },
});
```

| Поле `extra.commonCoupling` | Назначение |
| --- | --- |
| `maxFanIn` | Максимум разных файлов `common`, импортирующих один файл |
| `maxFanOut` | Максимум разных файлов `common`, импортируемых одним файлом |
| `maxComponentSize` | Максимум файлов в одной слабосвязанной компоненте `common` |
| `maxComponentEdges` | Максимум внутренних рёбер в одной компоненте `common` |

Объект должен содержать хотя бы одно поле. Значения `maxFanIn`, `maxFanOut`
и `maxComponentEdges` — целые неотрицательные числа; `maxComponentSize` — целое
не меньше `1`. Лимиты, которые не заданы, не проверяются. Корневое переопределение
`extra.commonCoupling` заменяет унаследованный объект целиком.

Прямые options: `commonCoupling` вместо `extra.commonCoupling`, а также группы
**пути**, **алиасы**, `layers`, `layerDirs`, `singleFileModules`, `transitModules`.
Правило проверяет только файлы слоя с ролью `common`. Диагностики по элементу
привязаны к его файлу, диагностика по компоненте — к первому проверенному файлу
этой компоненты за прогон.

## Программный анализ

`analyzeCommonCoupling({ rootDir, ...graphOptions })` возвращает полные метрики
без порогов. Функция экспортируется обоими плагинами; типы результата —
`CommonCouplingAnalysis`, `CommonCouplingNode`, `CommonCouplingEdge`,
`CommonCouplingComponent`.

```js
import { analyzeCommonCoupling } from "@o-feod/eslint-structure-plugin";

const analysis = analyzeCommonCoupling({ rootDir: process.cwd() });
for (const component of analysis.components) {
  console.log(component.files, component.edges, component.cyclic);
}
```

## Ограничения

Учитываются только статические value-импорты, которые удалось разрешить
offline-резолвером. Динамические вычисляемые пути пропускаются. Циклы внутри
`common` дополнительно ловит [no-file-cycles](./no-file-cycles).

## Реализация

[Исходный код](https://github.com/Sdju/feod/blob/main/packages/eslint/src/rules/common-coupling.ts) ·
[Тесты](https://github.com/Sdju/feod/blob/main/packages/eslint/test/common-coupling.spec.ts) ·
[Все правила](./)
