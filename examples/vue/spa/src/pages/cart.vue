<script setup lang="ts">
import { inject } from 'vue'
import { buyerKey, CartView } from '@/modules/Cart'

const buyer = inject(buyerKey)
if (!buyer) throw new Error('Buyer provider is missing')
</script>

<template>
  <CartView :buyer="buyer" />
</template>
