**До переноса** экран читает список напрямую из `src/services/todos.ts`.

```ts
import { fetchTodos } from '@/services/todos'
```

**После переноса** структура выглядит так.

```text
src/screens/tasks.tsx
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

Перенесите интерактивную часть из `src/app/tasks/page.tsx` в экран. В файле маршрута сохраните серверные метаданные и подключите экран.

```tsx
import Tasks from '@/screens/tasks'

export default function Page() {
  return <Tasks />
}
```
