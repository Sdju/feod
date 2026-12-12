Для переменной сборки Vite добавьте в `src/globals/env.d.ts` тип и задайте значение `VITE_API_URL` при сборке.

```ts
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string
}
```

В клиентском коде адрес доступен через `import.meta.env.VITE_API_URL`.
