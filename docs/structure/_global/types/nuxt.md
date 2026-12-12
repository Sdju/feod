Nuxt генерирует типы конфигурации. Для добавления данных запроса в обработчике Nitro расширьте контекст H3 в файле деклараций, подключённом к серверному проекту TypeScript.

```ts
// src/app/server/types/context.d.ts
declare module 'h3' {
  interface H3EventContext {
    requestId?: string
  }
}

export {}
```

Middleware записывает идентификатор в `event.context.requestId`.
