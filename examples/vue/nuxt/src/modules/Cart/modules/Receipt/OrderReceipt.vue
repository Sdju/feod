<script setup lang="ts">
import type { Receipt } from './receipt'

defineProps<Receipt>()
</script>

<template>
  <section
    class="receipt"
    role="status"
  >
    <h2>Заказ оформлен</h2>
    <p>Покупатель: {{ buyer }}</p>
    <p>Товаров: {{ count }}</p>
    <strong>Сумма заказа: {{ total }} ₽</strong>
  </section>
</template>

<style scoped>
.receipt {
  margin: 0 auto 24px;
  max-width: 480px;
  padding: 24px;
  text-align: left;
  overflow-wrap: anywhere;
  border: 1px solid #b7dfcd;
  border-radius: 12px;
  background: #f0faf5;
  color: #164936;
}

.receipt h2 {
  margin: 0 0 12px;
  font-size: 22px;
}

.receipt p {
  margin: 6px 0;
}

.receipt strong {
  display: block;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px dashed #9ac9b4;
  font-size: 18px;
}
</style>
