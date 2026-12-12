```ts
// modules/UserManagement/index.ts
export { default as Users } from './Users.vue'
```

`src/pages/users.vue`

```vue
<script setup lang="ts">
import { Users } from '#shop/modules/UserManagement'
</script>

<template><Users /></template>
```

Nuxt создаёт путь `/users` по имени файла. Запрос из `onMounted` выполнится после гидратации.
