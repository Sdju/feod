Для неблокирующего перехода используйте ленивую загрузку. При SSR Nuxt передаст полученные данные клиенту.

```vue
<script setup lang="ts">
const { data, status, refresh } = await useLazyFetch('/api/products')
</script>

<template>
  <p v-if="status === 'pending' || status === 'idle'">Загрузка…</p>
  <button v-else-if="status === 'error'" @click="refresh()">Ошибка. Повторить</button>
  <p v-else>Товаров: {{ data?.length }}</p>
</template>
```
