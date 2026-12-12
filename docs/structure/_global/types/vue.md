Расширение метаданных маршрута в `src/globals/vue-router.d.ts`

```ts
declare module 'vue-router' {
  interface RouteMeta {
    layout?: string
  }
}

export {}
```
