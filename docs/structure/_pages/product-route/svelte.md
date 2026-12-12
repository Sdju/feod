В Svelte SPA маршруты обрабатывает Navigo. Для динамического сегмента
зарегистрируйте обработчик рядом со статическими маршрутами в `App.svelte`.
Параметр приходит в данных совпадения.

```svelte
<script lang="ts">
  import { onMount } from 'svelte'
  import Navigo from 'navigo'
  import ProductPage from '@/pages/ProductPage.svelte'

  let id = $state<string>()
  onMount(() => {
    const router = new Navigo('/')
    router.on('/catalog/:id', match => { id = match?.data?.id })
    router.resolve()
    return () => router.destroy()
  })
</script>

{#if id}
  <ProductPage {id} />
{/if}
```

Здесь показан минимальный корневой компонент с одним маршрутом. В магазине
используйте существующий экземпляр Navigo и сбрасывайте `id` при выборе
другой страницы. Для неизвестного пути уже есть обработчик `notFound`.
