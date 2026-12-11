import type { ComputedRef, InjectionKey } from 'vue'

export const buyerKey: InjectionKey<ComputedRef<string>> = Symbol('buyer')
