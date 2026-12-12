Если клиентский скрипт передаёт версию через `window`, добавьте объявление в `src/globals/window.d.ts`.

```ts
export {}

declare global {
  interface Window {
    buildVersion?: string
  }
}
```

Читайте `window.buildVersion` после запуска в браузере.
