React Router сопоставляет сегмент `:id` с параметром. Зарегистрируйте
`{ path: "catalog/:id", Component: ProductPage }` среди дочерних маршрутов
общего layout. Страница берёт параметр из контекста роутера.

```tsx
// src/pages/ProductPage.tsx
import { useParams } from "react-router-dom"
import { ProductDetails } from "@/modules/Product"

export default function ProductPage() {
  const { id } = useParams<"id">()
  if (!id) return <p>Не указан товар</p>
  return <ProductDetails productId={id} />
}
```

В этом расширении модуль экспортирует компонент, который принимает
`productId` и обрабатывает отсутствие товара. Маршрут `*` отвечает
за адреса, которые не совпали ни с одной записью.
