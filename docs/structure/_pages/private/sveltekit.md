Из `src/lib/pages/orders.svelte` подключите `src/lib/pages/_orders/index.ts`. Маршрут `src/routes/orders/+page.svelte` подключает экран из `$lib/pages`.

```ts
import { orderLabel } from './_orders'
```
