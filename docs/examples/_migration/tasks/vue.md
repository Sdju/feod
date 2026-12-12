**До переноса** экран читает список напрямую из `src/services/todos.ts`.

```ts
import { fetchTodos } from '@/services/todos'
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
import { fetchTodos } from '@/modules/Todos'
```

В `src/app/router.ts` замените загрузку `@/views/Tasks.vue` на импорт ниже и включите `tasksRoute` в массив маршрутов.

```ts
export const tasksRoute = {
  path: '/tasks',
  component: () => import('@/pages/tasks.vue'),
}
```
