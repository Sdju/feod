<script setup lang="ts">
import { ProductList } from '#shop/modules/Product'

const { data: products, error } = await useFetch('/api/products', { default: () => [] })

if (error.value) {
  throw createError({ statusCode: error.value.statusCode ?? 500, fatal: true })
}

useHead({ title: 'Каталог' })
</script>

<template>
  <ProductList :products="products" />
</template>
