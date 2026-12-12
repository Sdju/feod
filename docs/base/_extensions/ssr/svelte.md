Сервер может отрендерить статический экран без Navigo. Подготовьте компонент `pages/About.svelte` без обращений к DOM во время инициализации.

```ts
// app/entry.server.ts
import { render } from 'svelte/server'
import About from '@/pages/About.svelte'

export function renderAbout() {
  return render(About)
}
```

Поместите `head` в заголовок документа, `body` в корневой элемент. В браузере вызовите `hydrate(About, { target })` из `svelte` с тем же элементом. Для нескольких URL серверу и клиенту понадобится общий выбор начального экрана. Navigo запускайте в `onMount`.
