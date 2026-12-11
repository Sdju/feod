# React SPA — FEOD Shop

> ⚠️ **Пример сгенерирован AI** и может содержать неидиоматичный код, устаревшие приёмы и ошибки. Если вы знаете React, приглашаем помочь: откройте issue или pull request с исправлениями, чтобы пример соответствовал практикам фреймворка и правилам FEOD (см. [CONTRIBUTING](../../../CONTRIBUTING.md)).

Запускаемый React + TypeScript + Vite пример с теми же страницами, товарами и оформлением, что и [Vue SPA](../../vue/spa/README.md). Показывает разделение app/pages/modules/common/globals, публичные API модулей и проверку границ двумя линтерами.

Корзина и профиль хранятся в памяти: перезагрузка страницы сбрасывает данные. При оформлении корзина показывает подтверждение заказа и очищает список товаров. Здесь нет сервера, авторизации, реальных заказов или платежей; тексты о доставке и ассортименте демонстрационные.

Маршрут `/profile` принадлежит модулю `User`. В `src/modules/User/routes.ts` он объявляет `profileRoute` с ленивой загрузкой страницы из `User/pages`. Приложение подключает маршрут через публичный API модуля.

## Как проследить связи модулей

Измените имя в профиле, добавьте товар из каталога и оформите заказ.
В подтверждении останутся сохранённое имя, количество и сумма до очистки корзины.

1. `src/app/router.tsx` берёт имя из публичного API `User` и передаёт его странице корзины.
2. Страница передаёт `buyer` в `CartView`. Корзина ничего не знает о хранилище профиля.
3. `CartView` показывает подтверждение через `Cart/modules/Receipt/index.ts`.
   Этот вход доступен родителю. Прямой импорт из `Product` запрещён.
4. `test:architecture` временно добавляет обратный импорт из `Cart` в `Product`.
   Оба линтера должны обнаружить цикл `Cart → Product → Cart`.

## Запуск из чистого checkout

Нужны Node.js 24 и pnpm из `packageManager` корневого package.json. Все команды ниже выполняются **из корня репозитория**:

```sh
pnpm install --frozen-lockfile
pnpm --filter @open-feod/example-react-spa... build
pnpm --filter @open-feod/example-react-spa dev
```

Открыть http://localhost:5175. Порт занят — команда завершится ошибкой. Preview использует отдельный порт 4175:

```sh
pnpm --filter @open-feod/example-react-spa preview
```

Сначала собираются workspace-плагины, затем проверяются типы и собирается приложение. Пример использует новые `configFromProject` API из исходников: опубликованная npm-версия плагинов 0.1.0 их ещё не содержит. Для отдельных приложений эти API будут доступны после следующего релиза пакетов.

## Структура

```text
src/
  app/       # entry, явная таблица маршрутов, layout и подключение providers
  pages/     # home, catalog, cart, about
  modules/
    Product/ # каталог и карточки товаров
    Cart/    # состояние корзины, CartProvider, useCartStore, CartView/CartWidget
    User/    # состояние профиля, UserProvider, useUserStore, UserProfile/UserWidget
  common/    # универсальная кнопка и изображения
  globals/   # глобальные декларации типов
```

React Context и useState находятся внутри Cart и User; провайдеры подключает `app/entry.tsx`. Страницы и layout импортируют модули только через `index.ts`. Product использует публичный `useCartStore` из Cart. Обратной зависимости Cart → Product нет: Cart владеет собственным типом CartItem. Универсальный common не хранит состояние бизнеса.

Маршруты `/`, `/catalog`, `/cart`, `/profile`, `/about` заданы вручную в `src/app/router.tsx` через React Router, без генерации из файлов. Link и NavLink поддерживают обычные ссылки и историю назад/вперёд. Неизвестный путь показывает «Страница не найдена». Для размещения на статическом хостинге требуется перенаправление SPA-маршрутов на index.html. Vite dev/preview уже поддерживают прямой вход по этим адресам.

Алиас `@/` указывает на src и согласован в tsconfig.json и vite.config.ts. Стили страницы подключает сама страница (`home.tsx` → `home.scss`), правило `layer-imports` разрешает странице импортировать собственные стили. Внутренние SCSS модулей находятся рядом с компонентами.

## Одна конфигурация FEOD для ESLint и Oxlint

```json
{
  "feod": {
    "srcRoot": "src",
    "modules": { "requirePublicEntry": true },
    "submodules": { "visibility": "parent-only" },
    "cycles": { "modules": true, "files": true },
    "layerDirs": { "global": "globals" }
  }
}
```

Оба конфига используют `configFromProject({ rootDir, preset: 'strict' })` с явно заданным корнем примера. TypeScript/JSX и React Hooks проверяет ESLint; FEOD правила применяются только к src. Oxlint использует те же правила границ и ту же секцию feod. Конфиги сборки и e2e не объявляются слоями приложения.

```sh
pnpm --filter @open-feod/example-react-spa lint
pnpm --filter @open-feod/example-react-spa lint:oxlint
pnpm --filter @open-feod/example-react-spa test:architecture
```

`lint` ничего не меняет; исправления запускаются отдельно через `lint:fix`. Проверка архитектуры создаёт временный TSX файл внутри Product, запускает настоящие ESLint и Oxlint и удаляет файл в finally. Запускайте её последовательно с остальными проверками, чтобы временный файл не попал в сборку.

```ts
// Разрешено: публичный API другого модуля.
import { useCartStore } from "@/modules/Cart";
// Оба линтера отклоняют: приватная реализация другого модуля.
import { useCartStore } from "@/modules/Cart/store/cart";
```

## Проверка в Chromium

После сборки установите Chromium и запустите тесты:

```sh
pnpm --filter @open-feod/example-react-spa exec playwright install chromium
CI=true pnpm --filter @open-feod/example-react-spa test:e2e --project=chromium
```

Playwright запускает отдельный headless Chromium и собственный preview на свободном 4175. Проверяются добавление/количество/удаление/очистка корзины, сохранение и отмена профиля с обновлением виджета, навигация, прямые URL и история браузера, отсутствие горизонтального скролла на 390px и ошибок страницы. Браузер тестов запускается в отдельном профиле; разные порты позволяют проверять примеры независимо.

Workflow `.github/workflows/test-react-example.yml` собирает плагины и приложение, запускает оба линтера, проверку границ и Chromium. При ошибке сохраняются playwright-report и test-results.
