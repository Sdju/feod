`src/pages/tasks.vue`

```vue
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { fetchTodos, createTodo, toggleTodo, deleteTodo, type Todo } from '#shop/modules/Todos'
import { visible } from '#shop/modules/TodoFilters'

const items = ref<Todo[]>([])
const openOnly = ref(false)
const rows = computed(() => visible(items.value, openOnly.value))
const busy = ref(true)
const failed = ref(false)

async function run(change?: () => Promise<unknown>) {
  busy.value = true
  failed.value = false
  try {
    await change?.()
    items.value = await fetchTodos()
  } catch {
    failed.value = true
  } finally {
    busy.value = false
  }
}
onMounted(() => run())

function add() {
  const title = prompt('Название')?.trim()
  if (title) void run(() => createTodo(title))
}
</script>

<template>
  <button v-if="failed" @click="run()">Ошибка. Обновить список</button>
  <fieldset :disabled="busy || failed">
    <button @click="add">Добавить</button>
    <label><input v-model="openOnly" type="checkbox" /> Только открытые</label>
    <div v-for="task in rows" :key="task.id">
      <button @click="run(() => toggleTodo(task))">{{ task.completed ? '✓' : '○' }} {{ task.title }}</button>
      <button @click="run(() => deleteTodo(task.id))">Удалить</button>
    </div>
  </fieldset>
</template>
```
