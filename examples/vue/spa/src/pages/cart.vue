<script setup lang="ts">
import { CartView } from '@/modules/Cart'

defineProps<{ buyer: string }>()
</script>

<template>
  <CartView :buyer="buyer" />
</template>
