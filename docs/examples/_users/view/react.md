`modules/UserManagement/Users.tsx`

```tsx
'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { userApi } from './api/userApi'
import type { User } from './types/user.types'

export function Users() {
  const [users, setUsers] = useState<User[] | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    userApi.getAll().then(
      list => { if (active) setUsers(list) },
      () => { if (active) setError('Не удалось загрузить список') },
    )
    return () => { active = false }
  }, [])

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const form = event.currentTarget
    const data = new FormData(form)
    setSaving(true)
    setError('')
    try {
      const user = await userApi.create({
        name: String(data.get('name')), email: String(data.get('email')), role: 'user',
      })
      setUsers(list => [...(list ?? []), user])
      form.reset()
    } catch {
      setError('Не удалось сохранить')
    } finally {
      setSaving(false)
    }
  }

  if (!users) return error
    ? <button onClick={() => location.reload()}>{error}. Повторить</button>
    : <p>Загрузка…</p>
  return <>
    <form onSubmit={add}>
      <fieldset disabled={saving}>
        <label>Имя <input name="name" required /></label>
        <label>Почта <input name="email" type="email" required /></label>
        <button>Добавить</button>
      </fieldset>
    </form>
    {error && <p role="alert">{error}</p>}
    <ul>{users.map(user => <li key={user.id}>{user.name}</li>)}</ul>
  </>
}
```
