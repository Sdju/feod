Ссылку можно отрендерить в серверном компоненте.

```tsx
import Link from 'next/link'

export function ProductLink({ id }: { id: number }) {
  return <Link href={`/catalog/${id}`}>К товару</Link>
}
```
