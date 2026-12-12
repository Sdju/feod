**До переноса** экран читает список напрямую из `src/services/todos.ts`.

```ts
import { fetchTodos } from '#shop/services/todos'
```

**После переноса** структура выглядит так.

```text
src/pages/tasks.vue
src/modules/Todos/api.ts
src/modules/Todos/index.ts
src/modules/TodoFilters/index.ts
```

Откройте операции через публичный вход и обновите импорт на странице.

```ts
// modules/Todos/index.ts
export { fetchTodos, createTodo, toggleTodo, deleteTodo } from './api'
export type { Todo } from './api'
```

```ts
import { fetchTodos } from '#shop/modules/Todos'
```

Сохраните файл `src/pages/tasks.vue`. Если страницы раньше лежали в `src/app/pages`, перенесите каталог целиком и задайте путь относительно `srcDir`.

```ts
export default defineNuxtConfig({
  srcDir: 'src/app',
  dir: { pages: '../pages' },
})
```

Объедините эти поля с существующей конфигурацией, сохранив алиас `#shop`.
