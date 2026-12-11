interface CheckoutSummary {
  itemsCount: number;
  totalAmount: number;
}

export function createReceipt(buyer: string, summary: CheckoutSummary) {
  return { buyer: buyer.trim() || "Гость", count: summary.itemsCount, total: summary.totalAmount };
}

export type Receipt = ReturnType<typeof createReceipt>;
