# Vue и React SPA quick start

В репозитории есть два варианта одного демонстрационного магазина:
`examples/vue/spa` и `examples/react/spa`. В обоих есть главная страница,
каталог, корзина и редактируемый профиль. Данные хранятся в памяти;
«Оформить заказ» показывает подтверждение и очищает корзину, без серверных заказов и оплаты.

## Установка и запуск

Нужны Node.js 24 и pnpm из корневого `package.json`. Команды выполняются
из корня checkout репозитория:

```sh
pnpm install --frozen-lockfile

# Vue
pnpm --filter @open-feod/example-vue-spa... build
pnpm --filter @open-feod/example-vue-spa dev

# React
pnpm --filter @open-feod/example-react-spa... build
pnpm --filter @open-feod/example-react-spa dev
```

Суффикс `...` включает сборку локальных пакетов линтеров перед приложением.
Примеры используют `configFromProject` из пакетов версии `0.1.5` и новее;
в `0.1.0` его нет.

## Слои и маршруты

Оба проекта используют `src/app`, `src/pages`, `src/modules`, `src/common`
и `src/globals`. Модули `Product`, `Cart` и `User` владеют своей логикой
и экспортируют публичный API через `index.ts`. Страницы собирают интерфейс
из модулей, а `app` подключает роутер и состояние приложения.

Профилем владеет `User`. В `modules/User/routes.ts` он объявляет
`profileRoute` с ленивой загрузкой компонента из собственной папки `pages`.
В `app` маршрут импортируется через публичный API модуля.
Маршруты регистрируются вручную в `app`: добавление файла в `pages`
само по себе не создаёт URL. Алиас `@/` указывает на `src/` и настроен
отдельно для Vite и TypeScript. Точные файлы настройки приведены в README
каждого примера.

Одна секция в `package.json` задаёт настройки обоим линтерам:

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

ESLint и Oxlint загружают её через `configFromProject` с пресетом `strict`
и явно заданным корнем приложения. Подробнее — в
[контракте конфигурации](/linting/configuration).

## От профиля до подтверждения заказа {#checkout}

Сохраните новое имя в профиле. В каталоге добавьте «Продукт 1», в корзине
увеличьте количество до двух и оформите заказ. Корзина опустеет, а подтверждение
покажет новое имя, два товара и сумму 2000 ₽. При уходе со страницы подтверждение исчезнет.

Этот сценарий соединяет два приёма из статьи [«Связанные модули»](/articles/module-links).

**Передача зависимости через приложение.** Корзине для подтверждения достаточно имени.
В Vue приложение в `src/app/entry.ts` передаёт через `provide` вычисляемое
значение из Pinia. Страница корзины получает его через `inject` по ключу
`buyerKey`, который экспортирует `Cart`.
В React компонент `CartRoute` в `src/app/router.tsx` получает его из контекста.
В обоих случаях страница передаёт строку `buyer` в `CartView`. Модули `User` и
`Cart` можно менять независимо, пока сохраняется этот контракт.

**Иерархия.** Подтверждение нужно только корзине. У подмодуля `Receipt` есть
свой вход `index.ts`, а `parent-only` ограничивает доступ к нему родителем.
Перед очисткой корзины `CartView` вызывает `createReceipt(buyer, cart)`.
Функция копирует количество и сумму в отдельный объект. Компонент `OrderReceipt`
показывает эти данные даже после сброса счётчиков. Оба экспорта находятся в
`Cart/modules/Receipt/index.ts`. Подмодулю не нужен импорт хранилища родителя.

Посмотрите граф из корня репозитория:

```sh
node skills/feod/scripts/feod.mjs map --root examples/vue/spa
node skills/feod/scripts/feod.mjs map --root examples/react/spa
```

В обоих графах две связи между модулями:

```text
Product → Cart → Cart/modules/Receipt
```

Почему в цепочке нет `User`, хотя его данные видны в корзине? Карта показывает
импорты. Имя покупателя приходит через параметры компонента из слоя `app`.
Именно поэтому передачу имени дополнительно проверяет браузерный тест.

## Публичные импорты и проверки

Компоненты `Product` обращаются к корзине через публичный API:

```ts
import { useCartStore } from '@/modules/Cart'
```

Прямой импорт `@/modules/Cart/store/cart` нарушает границу модуля.
Команда `test:architecture` создаёт временные компоненты и проверяет четыре
случая в ESLint и Oxlint. После каждой проверки компонент удаляется.

| Откуда | Что импортируем | Результат |
| --- | --- | --- |
| Product | `@/modules/Cart` | Разрешено |
| Product | `@/modules/Cart/store/cart` | `layer-imports` защищает внутренний файл |
| Product | `@/modules/Cart/modules/Receipt` | `layer-imports` защищает вход подмодуля |
| Cart | `@/modules/Product` | `no-module-cycles` обнаруживает цикл Cart → Product → Cart |

После сборки выполните команды для выбранного проекта:

```sh
pnpm --filter @open-feod/example-react-spa lint
pnpm --filter @open-feod/example-react-spa lint:oxlint
pnpm --filter @open-feod/example-react-spa test:architecture
pnpm --filter @open-feod/example-react-spa exec playwright install chromium
CI=true pnpm --filter @open-feod/example-react-spa test:e2e --project=chromium
```

Для Vue замените имя пакета на `@open-feod/example-vue-spa`.
Браузерные сценарии проверяют корзину, сохранение и отмену профиля,
а также работу на ширине 390 px без горизонтального переполнения.
Запускайте архитектурную проверку отдельно от сборки и других линтеров,
чтобы временный компонент не попал в их обход файлов.
