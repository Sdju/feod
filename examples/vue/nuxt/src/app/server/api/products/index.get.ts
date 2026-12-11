import { getProducts } from '#shop/modules/Product/server'

export default defineEventHandler(() => getProducts())
