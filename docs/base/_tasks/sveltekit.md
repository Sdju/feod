`src/lib/pages/tasks.svelte`

```svelte
<script lang="ts">
  import { onMount } from 'svelte'
  import { fetchTodos, createTodo, toggleTodo, deleteTodo, type Todo } from '$lib/modules/Todos'
  import { visible } from '$lib/modules/TodoFilters'

  let items = $state<Todo[]>([])
  let openOnly = $state(false)
  let rows = $derived(visible(items, openOnly))
  let busy = $state(true)
  let failed = $state(false)

  async function run(change?: () => Promise<unknown>) {
    busy = true
    failed = false
    try {
      await change?.()
      items = await fetchTodos()
    } catch {
      failed = true
    } finally {
      busy = false
    }
  }
  onMount(() => run())

  function add() {
    const title = prompt('Название')?.trim()
    if (title) void run(() => createTodo(title))
  }
</script>

{#if failed}<button onclick={() => run()}>Ошибка. Обновить список</button>{/if}
<fieldset disabled={busy || failed}>
  <button onclick={add}>Добавить</button>
  <label><input type="checkbox" bind:checked={openOnly} /> Только открытые</label>
  {#each rows as task (task.id)}
    <div>
      <button onclick={() => run(() => toggleTodo(task))}>{task.completed ? '✓' : '○'} {task.title}</button>
      <button onclick={() => run(() => deleteTodo(task.id))}>Удалить</button>
    </div>
  {/each}
</fieldset>
```
