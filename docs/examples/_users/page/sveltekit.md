```ts
// modules/UserManagement/index.ts
export { default as Users } from './Users.svelte'
```

`src/lib/pages/users.svelte`

```svelte
<script lang="ts">
  import { Users } from '$lib/modules/UserManagement'
</script>

<Users />
```

В `src/routes/users/+page.svelte` импортируйте `UsersPage` из `$lib/pages/users.svelte` и выведите `<UsersPage />`.
