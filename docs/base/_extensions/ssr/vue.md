В `app/create-application.ts` создайте фабрику с `createSSRApp`, новым экземпляром Pinia и роутером. На сервере используйте `createMemoryHistory()`, в браузере — `createWebHistory()`.

```ts
// app/server/entry.server.ts
import { renderToString } from 'vue/server-renderer'
import { createApplication } from '../create-application'

export async function render(url: string) {
  const { app, router } = createApplication(true)
  await router.push(url)
  await router.isReady()
  return renderToString(app)
}
```

В клиентской точке входа вызовите `createApplication(false)`, дождитесь `router.isReady()` и подключите приложение через `app.mount('#app')`.
