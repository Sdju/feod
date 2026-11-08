---
title: consistent-import-paths
---

# feod-structure/consistent-import-paths

Форма локальных путей: относительные импорты внутри сущности и абсолютные между сущностями.

По умолчанию выключено в `recommended` и `strict`. Включается через
`imports.paths: "respectful"`. Поддерживает autofix в ESLint и Oxlint.

## Зачем нужно

Архитектурные правила определяют, **какой файл** можно импортировать. Это правило
дополнительно определяет, **как записать** разрешённый локальный путь:

- внутри одного слоя или ближайшего владельца-модуля — относительный путь;
- между разными слоями, модулями или FEOD-корнями — абсолютный путь или алиас.

Под абсолютным понимается project-based спецификатор вроде `@modules/Users`,
`@/modules/Users` или `src/common/utils/math`, а не путь от корня файловой системы.
Внешние пакеты не проверяются.

## Примеры

### Ошибка

```ts
// src/modules/Orders/smth.ts
import { another } from '@modules/Orders/another'; // [!code error]
import { users } from '../Users'; // [!code error]
```

```ts
// src/app/main.ts
import { math } from '../common/utils/math'; // [!code error]
```

### Корректно

```ts
// src/modules/Orders/smth.ts
import { another } from './another'; // [!code highlight]
import { users } from '@modules/Users'; // [!code highlight]
```

```ts
// src/app/main.ts
import { math } from '@common/utils/math'; // [!code highlight]
```

Внутри `common`, `app` или другого немодульного слоя файлы одного слоя используют
относительные пути. В `modules` сущностью является ближайший владелец: вложенный
и transit-подмодуль считаются отдельными сущностями. Поэтому parent → child тоже
оформляется абсолютным импортом.

## Autofix

```ts
// src/modules/Orders/smth.ts
import { another } from '@modules/Orders/another'; // [!code --]
import { another } from './another'; // [!code ++]

import { users } from '../Users'; // [!code --]
import { users } from '@modules/Users'; // [!code ++]
```

Исправление меняет только спецификатор и сохраняет query/hash и исходный стиль
расширения, включая `.js` в TypeScript-импортах. Перед заменой новый путь повторно
разрешается: autofix применяется, только если цель остаётся той же. Если подходящий
алиас не настроен, нарушение сообщается без исправления.

Правило не превращает приватный deep import в публичный entry: разрешённость цели
остаётся задачей [layer-imports](./layer-imports) и
[no-zigzag-imports](./no-zigzag-imports).

## Настройка

```js
createConfig({ imports: { paths: 'respectful' } });
```

Значение `any` сохраняет прежнее поведение и оставляет правило выключенным.
Настройка наследуется через `rootDefault` и переопределяется в отдельных корнях.

Прямые options принимают группы **пути**, **алиасы**, `layers`, `layerDirs`,
`transitModules` и `singleFileModules`. При ручном подключении правило называется
`feod-structure/consistent-import-paths`.

## Границы проверки

Проверяются статические формы импортов, общие с остальными import-правилами.
Неклассифицированные файлы и внешние пакеты пропускаются. Для неразрешённого
локального пути форма проверяется по структурному candidate, но autofix не выполняется.
`import(new URL('./file', import.meta.url).href)` пропускается: замена относительного
URL на package alias изменила бы семантику.

## Реализация

[Исходный код](https://github.com/Sdju/feod/blob/main/packages/eslint/src/rules/consistent-import-paths.ts) ·
[Тесты](https://github.com/Sdju/feod/blob/main/packages/eslint/test/consistent-import-paths.spec.ts) ·
[Все правила](./)
