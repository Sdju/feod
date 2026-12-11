<script lang="ts">
  import { CartWidget } from '@/modules/Cart'
  import { UserWidget } from '@/modules/User'
</script>
<header class="app-header">
  <a data-navigo class="app-header__logo" href="/">FEOD Shop</a>
  <nav aria-label="Основная навигация">
    <a data-navigo href="/">Главная</a>
    <a data-navigo href="/catalog">Каталог</a>
    <a data-navigo href="/about">О проекте</a>
  </nav>
  <div class="app-header__widgets">
    <CartWidget />
    <UserWidget />
  </div>
</header>
