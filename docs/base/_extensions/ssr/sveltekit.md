Храните серверный импорт в загрузчике маршрута. Страница `+page.svelte` получает сериализуемые данные и передаёт их экрану в `src/lib/pages`.

```ts
// src/routes/catalog/+page.server.ts
import { getProducts } from '$lib/modules/Product/index.server'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = () => ({ products: getProducts() })
```
