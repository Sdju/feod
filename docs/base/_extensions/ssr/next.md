В App Router файл `src/app/catalog/page.tsx` подключает серверный экран. Данные получает экран, интерактивное добавление товара выполняет клиентская кнопка.

```tsx
// src/screens/catalog.tsx
import { ProductList } from '@/modules/Product'
import { getProducts } from '@/modules/Product/server'

export default async function CatalogPage() {
  const products = await getProducts()
  return <ProductList products={products} />
}
```

Для статического каталога Next может подготовить HTML при сборке.
