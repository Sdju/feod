Вынесите определения маршрутов из `createBrowserRouter` в массив `routes`. Серверный обработчик React Router запускает загрузчики для конкретного запроса.

```tsx
// app/entry.server.tsx
import { renderToString } from 'react-dom/server'
import { createStaticHandler, createStaticRouter, StaticRouterProvider } from 'react-router-dom'
import { routes } from './routes'

const handler = createStaticHandler(routes)

export async function render(request: Request) {
  const context = await handler.query(request)
  if (context instanceof Response) return context
  const router = createStaticRouter(handler.dataRoutes, context)
  const html = renderToString(<StaticRouterProvider router={router} context={context} />)
  return new Response(html, { status: context.statusCode, headers: { 'Content-Type': 'text/html' } })
}
```

В шаблоне документа поместите разметку в корневой элемент. На клиенте подключите тот же набор маршрутов через `hydrateRoot` и `RouterProvider`. Общие провайдеры должны окружать оба дерева.
