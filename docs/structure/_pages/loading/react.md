Передайте загрузчик в `createBrowserRouter`. При первом входе показывается `HydrateFallback`, а при последующих переходах layout может проверять `useNavigation().state`.

```tsx
import { useLoaderData } from 'react-router-dom'
import { getProducts } from '@/modules/Product'

export const catalogRoute = {
  path: 'catalog',
  loader: getProducts,
  HydrateFallback: () => <p>Загрузка…</p>,
  ErrorBoundary: () => <a href="/catalog">Ошибка. Повторить</a>,
  Component: function Catalog() {
    const products = useLoaderData<typeof getProducts>()
    return <p>Товаров: {products.length}</p>
  },
}
```

Здесь асинхронный `getProducts()` выбрасывает ошибку при неудачном ответе.
