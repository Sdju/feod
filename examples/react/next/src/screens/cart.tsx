"use client";

import { useUserStore } from "@/modules/User";
import { CartView } from "@/modules/Cart";
export default function CartPage() {
  const { user } = useUserStore();
  return <CartView buyer={user.name} />;
}
