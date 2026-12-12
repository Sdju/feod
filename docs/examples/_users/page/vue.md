```ts
// modules/UserManagement/index.ts
export { default as Users } from './Users.vue'
```

`src/pages/users.vue`

```vue
<script setup lang="ts">
import { Users } from '@/modules/UserManagement'
</script>

<template><Users /></template>
```

Зарегистрируйте страницу в Vue Router по пути `/users`.
