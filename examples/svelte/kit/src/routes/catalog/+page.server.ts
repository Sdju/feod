import { getProducts } from '$lib/modules/Product/index.server'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = () => ({ products: getProducts() })
