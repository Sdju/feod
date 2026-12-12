**До переноса** экран читает список напрямую из `src/services/todos.ts`.

```ts
import { fetchTodos } from '@/services/todos'
```

**После переноса** структура выглядит так.

```text
src/pages/tasks.page.ts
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

В `src/app/app.routes.ts` перенаправьте загрузку из `views` на standalone-компонент. Сохраните провайдеры маршрута.

```ts
export const tasksRoute = {
  path: 'tasks',
  loadComponent: () => import('@/pages/tasks.page').then(page => page.TasksPage),
}
```
