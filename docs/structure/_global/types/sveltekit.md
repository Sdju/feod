Для данных запроса расширьте `App.Locals` в `src/lib/globals/locals.d.ts`.

```ts
declare global {
  namespace App {
    interface Locals {
      requestId?: string
    }
  }
}

export {}
```

В серверном хуке запишите идентификатор в `event.locals.requestId`, а в `+page.server.ts` прочитайте его из `locals`.
