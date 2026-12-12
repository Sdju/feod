Пока выполняется `+page.server.ts`, текущий layout остаётся на экране. Добавьте в него индикатор перехода.

```svelte
<script lang="ts">
  import { navigating } from '$app/state'
</script>

{#if navigating.to}<p>Загрузка…</p>{/if}
```

В `src/routes/catalog/+error.svelte` покажите статус ошибки и предложите выполнить запрос заново. Пустой массив остаётся успешным результатом `load`.

```svelte
<script lang="ts">
  import { page } from '$app/state'
</script>

<p role="alert">Ошибка {page.status}</p>
<button onclick={() => location.reload()}>Повторить</button>
```
