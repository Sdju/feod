В клиентском приложении храните текущий промис. При повторе блок `await` следит за новым запросом. Функция `getProducts()` возвращает промис массива и отклоняет его при ошибке.

```svelte
<script lang="ts">
  import { getProducts } from '@/modules/Product'
  let request = $state(getProducts())
</script>

{#await request}
  <p>Загрузка…</p>
{:then products}
  <p>Товаров: {products.length}</p>
{:catch}
  <button onclick={() => request = getProducts()}>Ошибка. Повторить</button>
{/await}
```
