**До переноса** экран читает список напрямую из `src/services/todos.ts`.

```ts
import { fetchTodos } from '@/services/todos'
```

**После переноса** структура выглядит так.

```text
src/pages/tasks.svelte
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

В `App.svelte` замените импорт `@/views/Tasks.svelte` и добавьте запись в существующую таблицу Navigo.

```ts
import Tasks from '@/pages/tasks.svelte'

const tasksRoute = { '/tasks': { title: 'Задачи', page: Tasks } }
```

Включите `...tasksRoute` в объект `routes` до регистрации обработчиков.
