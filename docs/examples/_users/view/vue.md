`modules/UserManagement/Users.vue`

```vue
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { userApi } from './api/userApi'
import type { User } from './types/user.types'

const users = ref<User[]>([])
const name = ref('')
const email = ref('')
const busy = ref(true)
const loaded = ref(false)
const error = ref('')

async function load() {
  busy.value = true
  error.value = ''
  try {
    users.value = await userApi.getAll()
    loaded.value = true
  } catch {
    error.value = 'Не удалось загрузить список'
  } finally {
    busy.value = false
  }
}
onMounted(load)

async function add() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const user = await userApi.create({ name: name.value, email: email.value, role: 'user' })
    users.value.push(user)
    name.value = email.value = ''
  } catch {
    error.value = 'Не удалось сохранить'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <p v-if="error" role="alert">{{ error }}</p>
  <p v-if="busy">Подождите…</p>
  <button v-if="!loaded && !busy" @click="load">Повторить</button>
  <form v-if="loaded" @submit.prevent="add">
    <fieldset :disabled="busy">
      <label>Имя <input v-model="name" required /></label>
      <label>Почта <input v-model="email" type="email" required /></label>
      <button>Добавить</button>
    </fieldset>
  </form>
  <ul><li v-for="user in users" :key="user.id">{{ user.name }}</li></ul>
</template>
```
