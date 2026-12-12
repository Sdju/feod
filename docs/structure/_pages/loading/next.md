В `src/app/catalog/loading.tsx` задайте ожидание серверной страницы. Пустой массив обработайте в самой странице.

```tsx
export default function Loading() {
  return <p>Загрузка…</p>
}
```

В `src/app/catalog/error.tsx` добавьте клиентскую границу для исключений загрузчика. Для отсутствующего товара используйте `notFound()`.

```tsx
'use client'

export default function CatalogError({ reset }: { reset: () => void }) {
  return <button onClick={reset}>Ошибка. Повторить</button>
}
```
