В Next App Router файл `src/app/catalog/[id]/page.tsx` читает параметры
на сервере. Экран лежит в `src/screens/catalog/[id].tsx`, поскольку имя
`pages` в Next зарезервировано для другого роутера.

```tsx
import { notFound } from "next/navigation"
import { getProduct } from "@/modules/Product/server"
import ProductPage from "@/screens/catalog/[id]"

export default async function Page({ params }: PageProps<"/catalog/[id]">) {
  const product = await getProduct(Number((await params).id))
  if (!product) notFound()
  return <ProductPage product={product} />
}
```

При отсутствии товара Next выбирает ближайший `not-found.tsx`. Экран
получает готовый объект и не зависит от формата параметров App Router.
