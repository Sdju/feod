```ts
// modules/UserManagement/index.ts
export { UsersComponent } from './users.component'
```

`src/pages/users.page.ts`

```ts
import { Component } from '@angular/core'
import { UsersComponent } from '@/modules/UserManagement'

@Component({ imports: [UsersComponent], template: '<app-users />' })
export class UsersPage {}
```

В таблице маршрутов укажите `{ path: "users", component: UsersPage }`.
