В проекте с `@angular/ssr` задайте серверные маршруты отдельно от клиентского `app.routes.ts`.

```ts
// app/app.routes.server.ts
import { RenderMode, type ServerRoute } from '@angular/ssr'

export const serverRoutes: ServerRoute[] = [
  { path: 'catalog', renderMode: RenderMode.Server },
  { path: '**', renderMode: RenderMode.Client },
]
```

Подключите `provideServerRendering(withRoutes(serverRoutes))` из `@angular/ssr` в серверной конфигурации, объедините её с общей через `mergeApplicationConfig`. В общей конфигурации подключите `provideClientHydration()`.
