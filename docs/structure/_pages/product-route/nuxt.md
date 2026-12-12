Nuxt строит маршрут по файлу `src/pages/catalog/[id].vue`.
В магазине `dir.pages` указывает на этот слой. Страница получает данные
через Nitro. Обработчик на сервере обращается к публичному входу Product.

```vue
<script setup lang="ts">
import { ProductDetails } from '#shop/modules/Product'

const route = useRoute('catalog-id')
const { data, error } = await useFetch(() => `/api/products/${route.params.id}`)
if (error.value) throw createError({ statusCode: error.value.statusCode ?? 500 })
</script>

<template>
  <ProductDetails v-if="data" :product="data" />
</template>
```

При отсутствии товара обработчик возвращает 404. Если недоступен сам сервис,
сохраните код его ошибки. Состояние ошибки отображает `src/app/error.vue`.
