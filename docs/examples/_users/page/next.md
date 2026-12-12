```ts
// modules/UserManagement/index.ts
export { Users } from './Users'
```

`src/screens/users.tsx`

```tsx
import { Users } from '@/modules/UserManagement'

export default function UsersPage() {
  return <Users />
}
```

В `src/app/users/page.tsx` экспортируйте `export { default } from "@/screens/users"`. Экран остаётся серверным, директива `use client` принадлежит интерактивному компоненту.
