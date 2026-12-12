`modules/UserManagement/users.component.ts`

```ts
import { Component, signal } from '@angular/core'
import { userApi } from './api/userApi'
import type { User } from './types/user.types'

@Component({
  selector: 'app-users',
  template: `
    @if (error()) { <p role="alert">{{ error() }}</p> }
    @if (busy()) { <p>Подождите…</p> }
    @if (users()) {
      <form (submit)="$event.preventDefault(); add(name, email)">
        <fieldset [disabled]="busy()">
          <label>Имя <input #name required /></label>
          <label>Почта <input #email type="email" required /></label>
          <button>Добавить</button>
        </fieldset>
      </form>
      <ul>@for (user of users(); track user.id) { <li>{{ user.name }}</li> }</ul>
    } @else if (!busy()) {
      <button (click)="load()">Повторить</button>
    }
  `,
})
export class UsersComponent {
  readonly users = signal<User[] | null>(null)
  readonly busy = signal(true)
  readonly error = signal('')

  ngOnInit() {
    void this.load()
  }

  async load() {
    this.busy.set(true)
    this.error.set('')
    try {
      this.users.set(await userApi.getAll())
    } catch {
      this.error.set('Не удалось загрузить список')
    } finally {
      this.busy.set(false)
    }
  }

  async add(name: HTMLInputElement, email: HTMLInputElement) {
    if (this.busy()) return
    this.busy.set(true)
    this.error.set('')
    try {
      const user = await userApi.create({ name: name.value, email: email.value, role: 'user' })
      this.users.update(list => [...(list ?? []), user])
      name.value = email.value = ''
    } catch {
      this.error.set('Не удалось сохранить')
    } finally {
      this.busy.set(false)
    }
  }
}
```
