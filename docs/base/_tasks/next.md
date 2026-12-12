`src/screens/tasks.tsx`

```tsx
'use client'

import { useEffect, useState } from 'react'
import { fetchTodos, createTodo, toggleTodo, deleteTodo, type Todo } from '@/modules/Todos'
import { visible } from '@/modules/TodoFilters'

export default function Tasks() {
  const [items, setItems] = useState<Todo[]>([])
  const [openOnly, setOpenOnly] = useState(false)
  const [status, setStatus] = useState<'busy' | 'ready' | 'failed'>('busy')

  useEffect(() => {
    let active = true
    fetchTodos().then(list => {
      if (active) {
        setItems(list)
        setStatus('ready')
      }
    }).catch(() => { if (active) setStatus('failed') })
    return () => { active = false }
  }, [])

  async function run(change?: () => Promise<unknown>) {
    setStatus('busy')
    try {
      await change?.()
      setItems(await fetchTodos())
      setStatus('ready')
    } catch {
      setStatus('failed')
    }
  }

  function add() {
    const title = prompt('Название')?.trim()
    if (title) void run(() => createTodo(title))
  }

  return <>
    {status === 'failed' && <button onClick={() => run()}>Ошибка. Обновить список</button>}
    <fieldset disabled={status !== 'ready'}>
      <button onClick={add}>Добавить</button>
      <label><input type="checkbox" checked={openOnly}
        onChange={event => setOpenOnly(event.target.checked)} /> Только открытые</label>
      {visible(items, openOnly).map(task => <div key={task.id}>
        <button onClick={() => run(() => toggleTodo(task))}>
          {task.completed ? '✓' : '○'} {task.title}
        </button>
        <button onClick={() => run(() => deleteTodo(task.id))}>Удалить</button>
      </div>)}
    </fieldset>
  </>
}
```
