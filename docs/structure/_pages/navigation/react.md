Поместите ссылку внутри RouterProvider.

```tsx
import { Link, generatePath } from 'react-router-dom'

export function ProductLink({ id }: { id: string }) {
  return <Link to={generatePath('/catalog/:id', { id })}>К товару</Link>
}
```
