Nitro принимает запрос каталога. Серверный вход Product остаётся в обработчике.

```ts
// src/app/server/api/products/index.get.ts
import { getProducts } from '#shop/modules/Product/server'

export default defineEventHandler(() => getProducts())
```

В `src/pages/catalog/index.vue` прочитайте данные через `await useFetch('/api/products')`. Nuxt передаст результат клиенту при гидратации.
