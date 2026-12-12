**До переноса** экран читает список напрямую из `src/lib/services/todos.ts`.

```ts
import { fetchTodos } from '$lib/services/todos'
```

**После переноса** структура выглядит так.

```text
src/lib/pages/tasks.svelte
src/lib/modules/Todos/api.ts
src/lib/modules/Todos/index.ts
src/lib/modules/TodoFilters/index.ts
```

Откройте операции через публичный вход и обновите импорт на странице.

```ts
// modules/Todos/index.ts
export { fetchTodos, createTodo, toggleTodo, deleteTodo } from './api'
export type { Todo } from './api'
```

```ts
import { fetchTodos } from '$lib/modules/Todos'
```

Из `src/routes/tasks/+page.svelte` вынесите экран. Соседние `+page.server.ts` и `+layout.svelte` по-прежнему принадлежат маршруту.

```svelte
<script lang="ts">
  import Tasks from '$lib/pages/tasks.svelte'
</script>

<Tasks />
```
