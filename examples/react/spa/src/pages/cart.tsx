import { CartView } from "@/modules/Cart";
export default function CartPage({ buyer }: { buyer: string }) {
  return <CartView buyer={buyer} />;
}
