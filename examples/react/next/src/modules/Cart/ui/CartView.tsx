"use client";

import { useState } from "react";
import { createReceipt, OrderReceipt, type Receipt } from "../modules/Receipt";
import MainButton from "@/common/ui/MainButton";
import { useCartStore } from "../store/cart";
import CartItem from "./CartItem";
import "./CartView.scss";
export function CartView({ buyer }: { buyer: string }) {
  const [receipt, setReceipt] = useState<Receipt>();
  const cart = useCartStore();
  function checkout() {
    setReceipt(createReceipt(buyer, cart));
    cart.clearCart();
  }

  return (
    <div className="cart-view">
      <h1 className="cart-view__title">Корзина</h1>
      {cart.items.length ? (
        <div className="cart-view__content">
          <ul className="cart-items">
            {cart.items.map((item) => (
              <CartItem
                key={item.id}
                item={item}
                onQuantityChange={(quantity) => cart.updateQuantity(item.id, quantity)}
                onRemove={() => cart.removeItem(item.id)}
              />
            ))}
          </ul>
          <div className="cart-summary">
            <div className="cart-summary__total">
              <span>Итого:</span>
              <span>{cart.totalAmount} ₽</span>
            </div>
            <MainButton size="large" onClick={checkout}>
              Оформить заказ
            </MainButton>
          </div>
        </div>
      ) : (
        <div className="cart-view__empty">
          {receipt && <OrderReceipt {...receipt} />}
          <p>Ваша корзина пуста</p>
        </div>
      )}
    </div>
  );
}
