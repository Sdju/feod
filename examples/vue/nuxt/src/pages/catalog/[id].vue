<script setup lang="ts">
import { ProductDetails } from '#shop/modules/Product'

const route = useRoute('catalog-id')
const { data: product, error } = await useFetch(`/api/products/${route.params.id}`)

if (error.value) {
  const statusCode = error.value.statusCode ?? 500
  throw createError({
    statusCode,
    statusMessage: statusCode === 404 ? 'Товар не найден' : undefined,
    fatal: true
  })
}

useHead({
  title: () => product.value?.title,
  meta: [{ name: 'description', content: () => product.value?.description }],
})
</script>

<template>
  <ProductDetails
    v-if="product"
    :product="product"
  />
</template>
