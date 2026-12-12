Имя маршрута соответствует файлу `catalog/[id].vue`.

```vue
<template>
  <NuxtLink :to="{ name: 'catalog-id', params: { id: '42' } }">Товар 42</NuxtLink>
</template>
```
