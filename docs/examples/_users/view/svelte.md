`modules/UserManagement/Users.svelte`

```svelte
<script lang="ts">
  import { onMount } from 'svelte'
  import { userApi } from './api/userApi'
  import type { User } from './types/user.types'

  let users = $state<User[]>([])
  let name = $state('')
  let email = $state('')
  let busy = $state(true)
  let loaded = $state(false)
  let error = $state('')

  async function load() {
    busy = true
    error = ''
    try {
      users = await userApi.getAll()
      loaded = true
    } catch {
      error = 'Не удалось загрузить список'
    } finally {
      busy = false
    }
  }
  onMount(load)

  async function add(event: SubmitEvent) {
    event.preventDefault()
    if (busy) return
    busy = true
    error = ''
    try {
      users.push(await userApi.create({ name, email, role: 'user' }))
      name = email = ''
    } catch {
      error = 'Не удалось сохранить'
    } finally {
      busy = false
    }
  }
</script>

{#if error}<p role="alert">{error}</p>{/if}
{#if busy}<p>Подождите…</p>{/if}
{#if loaded}
  <form onsubmit={add}>
    <fieldset disabled={busy}>
      <label>Имя <input bind:value={name} required /></label>
      <label>Почта <input type="email" bind:value={email} required /></label>
      <button>Добавить</button>
    </fieldset>
  </form>
{:else if !busy}
  <button onclick={load}>Повторить</button>
{/if}
<ul>{#each users as user (user.id)}<li>{user.name}</li>{/each}</ul>
```
