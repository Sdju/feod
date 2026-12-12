Для клиентского каталога храните данные и ошибку отдельно. Здесь `getProducts()` возвращает `Promise<Product[]>` и отклоняет его при ошибке HTTP.

```vue
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { getProducts, type Product } from '@/modules/Product'

const products = ref<Product[]>([])
const pending = ref(true)
const failed = ref(false)

async function load() {
  pending.value = true
  failed.value = false
  try {
    products.value = await getProducts()
  } catch {
    failed.value = true
  } finally {
    pending.value = false
  }
}
onMounted(load)
</script>

<template>
  <p v-if="pending">Загрузка…</p>
  <button v-else-if="failed" @click="load">Ошибка. Повторить</button>
  <p v-else>Товаров: {{ products.length }}</p>
</template>
```
