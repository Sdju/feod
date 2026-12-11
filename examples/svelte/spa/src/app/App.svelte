<script lang="ts">
  import Navigo from 'navigo'
  import { onMount, tick } from 'svelte'
  import { provideCart } from '@/modules/Cart'
  import { provideUser } from '@/modules/User'
  import About from '@/pages/about.svelte'
  import Cart from '@/pages/cart.svelte'
  import Catalog from '@/pages/catalog.svelte'
  import Home from '@/pages/home.svelte'
  import Profile from '@/pages/profile.svelte'
  import Layout from './layout/Layout.svelte'

  const routes = {
    '/': { title: 'Главная', page: Home },
    '/catalog': { title: 'Каталог', page: Catalog },
    '/cart': { title: 'Корзина', page: Cart },
    '/profile': { title: 'Профиль', page: Profile },
    '/about': { title: 'О проекте', page: About },
  }

  provideCart()
  provideUser()

  type Route = (typeof routes)[keyof typeof routes]
  let current = $state.raw<Route>()

  onMount(() => {
    const router = new Navigo('/')
    function show(route?: Route) {
      current = route
      // New links exist only after Svelte has rendered the destination.
      void tick().then(() => router.updatePageLinks())
    }
    for (const [path, route] of Object.entries(routes)) {
      router.on(path, () => show(route))
    }
    router.notFound(() => show())
    router.resolve()
    return () => router.destroy()
  })
</script>

<svelte:head><title>{current?.title ?? 'Страница не найдена'} - FEOD Shop</title></svelte:head>

<Layout>
  {#if current}
    <current.page />
  {:else}
    <section>
      <h1>Страница не найдена</h1>
      <a data-navigo href="/">На главную</a>
    </section>
  {/if}
</Layout>
