import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core'
import { RouterLink } from '@angular/router'
import { MainButtonComponent } from '@/common/ui/main-button.component'
import { BUYER_NAME } from '../buyer.token'
import { CartService } from '../store/cart.service'
import { CartItemComponent } from './cart-item.component'

@Component({
  selector: 'app-cart-view',
  imports: [CartItemComponent, MainButtonComponent, RouterLink],
  templateUrl: './cart-view.component.html',
  styleUrl: './cart-view.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CartViewComponent {
  readonly cart = inject(CartService)

  updateQuantity(itemId: number, quantity: number): void {
    this.cart.updateQuantity(itemId, quantity)
  }

  removeItem(itemId: number): void {
    this.cart.removeItem(itemId)
  }

  private readonly buyer = inject(BUYER_NAME)
  readonly receipt = signal<{ buyer: string; count: number; total: number } | null>(null)

  checkout(): void {
    this.receipt.set({
      buyer: this.buyer().trim() || 'Гость',
      count: this.cart.itemsCount(),
      total: this.cart.totalAmount(),
    })
    this.cart.clearCart()
  }
}
