```ts
// modules/UserManagement/index.ts
export { default as Users } from './Users.svelte'
```

`src/pages/users.svelte`

```svelte
<script lang="ts">
  import { Users } from '@/modules/UserManagement'
</script>

<Users />
```

Добавьте обработчик `/users` в существующий экземпляр Navigo и отрисуйте страницу при совпадении.
