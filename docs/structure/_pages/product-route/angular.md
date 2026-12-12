В Angular Router путь задают без начального слеша. Добавьте запись перед
`**` в `src/app/app.routes.ts`. Компонент страницы загружается при переходе.

```ts
import type { Route } from '@angular/router'

export const productRoute: Route = {
  path: 'catalog/:id',
  loadComponent: () => import('@/pages/product.page')
    .then(page => page.ProductPageComponent)
}
```

В `ProductPageComponent` получите `ActivatedRoute` через `inject`.
Подпишитесь на `paramMap` через `AsyncPipe` или `toSignal`, чтобы
переход с товара 42 на 43 обновлял данные. Поиск товара оставьте сервису Product.
