В Vue Router добавьте запись в массив `routes`. При смене товара роутер
может переиспользовать компонент. Передайте идентификатор через props,
чтобы страница могла реагировать на его изменение.

```ts
// src/app/router.ts
import type { RouteRecordRaw } from 'vue-router'

export const productRoute: RouteRecordRaw = {
  path: '/catalog/:id',
  component: () => import('@/pages/ProductPage.vue'),
  props: true
}
```

В `ProductPage.vue` объявите `defineProps<{ id: string }>()`. Передавайте
изменения `id` модулю Product. Для неизвестного адреса в таблицу маршрутов
можно добавить путь `/:pathMatch(.*)*`.
