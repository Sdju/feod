import "./OrderReceipt.css";

import type { Receipt } from "./receipt";

export function OrderReceipt({ buyer, count, total }: Receipt) {
  return (
    <section className="receipt" role="status">
      <h2>Заказ оформлен</h2>
      <p>Покупатель: {buyer}</p>
      <p>Товаров: {count}</p>
      <strong>Сумма заказа: {total} ₽</strong>
    </section>
  );
}
