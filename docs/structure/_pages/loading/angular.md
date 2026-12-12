После подключения `provideHttpClient()` в App используйте ресурс в компоненте. Для реального каталога перенесите запрос в сервис Product.

```ts
import { Component } from '@angular/core'
import { httpResource } from '@angular/common/http'

@Component({
  template: `
    @if (products.isLoading()) {
      Загрузка…
    } @else if (products.error()) {
      <button (click)="products.reload()">Ошибка. Повторить</button>
    } @else if (products.hasValue()) {
      Товаров: {{ products.value().length }}
    }
  `,
})
export class CatalogPage {
  readonly products = httpResource<{ id: number }[]>(() => '/api/products')
}
```
