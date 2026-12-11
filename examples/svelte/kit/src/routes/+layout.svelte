<script lang="ts">
  import type { Snippet } from 'svelte'
  import { provideCart } from '$lib/modules/Cart'
  import { provideUser } from '$lib/modules/User'
  import AppFooter from './_components/AppFooter.svelte'
  import AppHeader from './_components/AppHeader.svelte'
  import '$lib/common/styles/main.css'

  let { children }: { children: Snippet } = $props()

  provideCart()
  provideUser()
</script>

<div class="layout">
  <AppHeader />
  <main>{@render children()}</main>
  <AppFooter />
</div>
