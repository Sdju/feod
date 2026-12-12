Для SvelteKit создайте каталог `src/routes/catalog/[id]`. В магазине
файл `+page.server.ts` загружает товар на сервере через публичный
вход с суффиксом `.server`.

```ts
import { error } from '@sveltejs/kit'
import { getProduct } from '$lib/modules/Product/index.server'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = ({ params }) => {
  const product = getProduct(Number(params.id))
  if (!product) error(404, 'Товар не найден')
  return { product }
}
```

Соседний `+page.svelte` получает `data.product` и передаёт его экрану
`$lib/pages/catalog/[id].svelte`. Для ошибки Kit использует `+error.svelte`.
