<script setup lang="ts">
import { CartView } from '#shop/modules/Cart'
import { useUserStore } from '#shop/modules/User'

const user = useUserStore()
useHead({ title: 'Корзина' })
</script>

<template>
  <CartView :buyer="user.user.name" />
</template>
