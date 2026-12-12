Из `src/pages/orders.vue` подключите `src/pages/_orders/index.ts`. Оставьте в приватном каталоге только TypeScript и исключите его из сканирования маршрутов Nuxt, например через `ignore`. Проверьте список сгенерированных путей.

```ts
import { orderLabel } from './_orders'
```
