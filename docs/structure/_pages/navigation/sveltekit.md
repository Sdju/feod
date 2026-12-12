Функция `resolve` учитывает базовый путь приложения.

```svelte
<script lang="ts">
  import { resolve } from '$app/paths'
</script>

<a href={resolve('/catalog/[id]', { id: '42' })}>Товар 42</a>
```
