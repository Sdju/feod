# Первый модуль за 10 минут

Создадим маленькую корзину без фреймворка и проверим её границу через ESLint.
Нужны Node.js 24 и pnpm. Для готового приложения можно сразу перейти
к [FEOD Shop](/base/project-example).

## 1. Создайте проект

В Bash выполните команды ниже. Команда `npm pkg set` указывает Node.js, что файлы `.js` в этом проекте используют ES-модули.

```sh
mkdir feod-start
cd feod-start
pnpm init
npm pkg set type=module
pnpm add -D eslint @o-feod/eslint-structure-plugin
mkdir -p src/modules/Cart src/pages src/app
```

## 2. Выделите правило корзины

Цена и количество приходят из интерфейса. Расчёт принадлежит Cart.
Сначала создайте внутренний файл.

```js
// src/modules/Cart/total.js
export function total(price, quantity) {
  return price * quantity
}
```

Опубликуйте функцию через вход модуля. Здесь можно будет поменять
расположение реализации, сохранив импорты потребителей.

```js
// src/modules/Cart/index.js
export { total } from './total.js'
```

## 3. Подключите страницу

```js
// src/pages/cart.js
import { total } from '../modules/Cart/index.js'

export function cartPage() {
  return 'Итого ' + total(1000, 2) + ' ₽'
}
```

```js
// src/app/main.mjs
import { cartPage } from '../pages/cart.js'

console.log(cartPage())
```

Выполните `node src/app/main.mjs`. Ожидаемый результат — `Итого 2000 ₽`.

## 4. Проверьте архитектуру

```js
// eslint.config.mjs
import feod from '@o-feod/eslint-structure-plugin'

export default [{
  ...feod.configs.recommended,
  plugins: { 'feod-structure': feod },
  files: ['src/**/*.{js,mjs}'],
}]
```

Запустите `pnpm exec eslint src` из каталога проекта. Если проверка
прошла, замените импорт в `src/pages/cart.js` на следующий.

```js
import { total } from '../modules/Cart/total.js'
```

Снова запустите приложение и линтер. Сумма останется той же, но
[правило layer-imports](/linting/rules/layer-imports) обнаружит обращение
к реализации. Верните импорт из `index.js` и проверьте, что ошибка исчезла.

## Дальше

- [Запустить магазин](/examples/frameworks) и найти в нём такую же границу.
- [Выбрать конфигурацию](/linting/configuration) для другого корня или алиаса.
- [Перенести первый модуль](/examples/migration) из существующего приложения.
