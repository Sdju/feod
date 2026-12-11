interface CheckoutSummary {
  itemsCount: number
  totalAmount: number
}

export function createReceipt(buyer: string, summary: CheckoutSummary): Receipt {
  return { buyer: buyer.trim() || 'Гость', count: summary.itemsCount, total: summary.totalAmount }
}

export interface Receipt {
  buyer: string
  count: number
  total: number
}
