```ts
// modules/UserManagement/index.ts
export { Users } from './Users'
```

`src/pages/users.tsx`

```tsx
import { Users } from '@/modules/UserManagement'

export default function UsersPage() {
  return <Users />
}
```

Добавьте компонент в дочерние маршруты layout с путём `users`. Директива `use client` нужна только при переносе в Next.
