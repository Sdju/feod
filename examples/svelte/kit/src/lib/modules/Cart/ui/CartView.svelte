<script lang="ts">
  import MainButton from '$lib/common/ui/MainButton.svelte'
  import { useCart } from '../store/context'
  import CartItem from './CartItem.svelte'

  let { buyer }: { buyer: string } = $props()
  const cart = useCart()
  let receipt = $state<{ buyer: string; count: number; total: number }>()

  function checkout() {
    receipt = { buyer: buyer.trim() || 'Гость', count: cart.itemsCount, total: cart.totalAmount }
    cart.clearCart()
  }
</script>

<section>
  <h1>Корзина</h1>
  {#if cart.items.length}
    <ul class="cart-items">
      {#each cart.items as item (item.id)}
        <CartItem
          {item}
          onQuantity={quantity => cart.updateQuantity(item.id, quantity)}
          onRemove={() => cart.removeItem(item.id)}
        />
      {/each}
    </ul>
    <div class="cart-summary">
      <strong class="cart-summary__total">Итого: {cart.totalAmount} ₽</strong>
      <MainButton size="large" onclick={checkout}>Оформить заказ</MainButton>
      <MainButton variant="secondary" onclick={() => cart.clearCart()}>Очистить корзину</MainButton>
    </div>
  {:else}
    {#if receipt}
      <section role="status">
        <h2>Заказ оформлен</h2>
        <p>Покупатель: {receipt.buyer}</p>
        <p>Товаров: {receipt.count}</p>
        <strong>Сумма заказа: {receipt.total} ₽</strong>
      </section>
    {/if}
    <p>Ваша корзина пуста</p>
  {/if}
</section>
