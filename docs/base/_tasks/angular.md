`src/pages/tasks.page.ts`

```ts
import { Component, computed, signal } from '@angular/core'
import { fetchTodos, createTodo, toggleTodo, deleteTodo, type Todo } from '@/modules/Todos'
import { visible } from '@/modules/TodoFilters'

@Component({
  template: `
    @if (failed()) {
      <button (click)="run()">Ошибка. Обновить список</button>
    }
    <fieldset [disabled]="busy() || failed()">
      <button (click)="add()">Добавить</button>
      <label><input #check type="checkbox" (change)="openOnly.set(check.checked)" /> Только открытые</label>
      @for (task of rows(); track task.id) {
        <div>
          <button (click)="toggle(task)">{{ task.completed ? '✓' : '○' }} {{ task.title }}</button>
          <button (click)="remove(task.id)">Удалить</button>
        </div>
      }
    </fieldset>
  `,
})
export class TasksPage {
  readonly items = signal<Todo[]>([])
  readonly openOnly = signal(false)
  readonly rows = computed(() => visible(this.items(), this.openOnly()))
  readonly busy = signal(true)
  readonly failed = signal(false)

  ngOnInit() { void this.run() }

  async run(change?: () => Promise<unknown>) {
    this.busy.set(true)
    this.failed.set(false)
    try {
      await change?.()
      this.items.set(await fetchTodos())
    } catch {
      this.failed.set(true)
    } finally {
      this.busy.set(false)
    }
  }

  add() {
    const title = prompt('Название')?.trim()
    if (title) void this.run(() => createTodo(title))
  }

  toggle(task: Todo) { void this.run(() => toggleTodo(task)) }
  remove(id: string) { void this.run(() => deleteTodo(id)) }
}
```
